import { detectRelayMode } from './relayTransport';

export interface SavedMatchMeta {
  code: string;
  gameMode: '2p' | '4p';
  roomName: string;
  hostName: string;
  turn: number;
  savedAt: number;
  storage: 'server' | 'local';
}

export interface SavedMatchRecord extends SavedMatchMeta {
  state: unknown;
}

const LOCAL_SAVES_KEY = 'ft_saved_matches_v1';
const MAX_LOCAL_SAVES = 15;

function generateLocalSaveCode(gameMode: '2p' | '4p'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = gameMode === '2p' ? 'S2' : 'S4';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function readLocalSaves(): SavedMatchRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SAVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedMatchRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSaves(list: SavedMatchRecord[]): void {
  try {
    localStorage.setItem(LOCAL_SAVES_KEY, JSON.stringify(list.slice(0, MAX_LOCAL_SAVES)));
  } catch {
    /* ignore quota errors */
  }
}

export async function saveGameMatch(params: {
  code?: string;
  gameMode: '2p' | '4p';
  roomName?: string;
  hostName?: string;
  state: { turn?: number } & Record<string, any>;
}): Promise<
  | { ok: true; code: string; turn: number; savedAt: number; storage: 'server' | 'local' }
  | { ok: false; error: string }
> {
  const mode = await detectRelayMode();
  const cleanCode = params.code?.trim().toUpperCase();
  const roomName = (params.roomName || '未命名对局').trim().slice(0, 24);
  const hostName = (params.hostName || '房主').trim().slice(0, 16);

  if (mode === 'self-host') {
    try {
      const res = await fetch('/api/saves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          gameMode: params.gameMode,
          roomName,
          hostName,
          state: params.state,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        turn?: number;
        savedAt?: number;
        error?: string;
      };
      if (res.ok && data.ok && data.code) {
        return {
          ok: true,
          code: data.code,
          turn: data.turn ?? params.state.turn ?? 0,
          savedAt: data.savedAt ?? Date.now(),
          storage: 'server',
        };
      }
      return { ok: false, error: data.error || '服务器保存失败' };
    } catch {
      /* fall through to local save if request failed */
    }
  }

  const code = cleanCode && /^[A-Z0-9]{4,12}$/.test(cleanCode)
    ? cleanCode
    : generateLocalSaveCode(params.gameMode);
  const savedAt = Date.now();
  const record: SavedMatchRecord = {
    code,
    gameMode: params.gameMode,
    roomName,
    hostName,
    turn: params.state.turn ?? 0,
    savedAt,
    storage: 'local',
    state: params.state,
  };
  const rest = readLocalSaves().filter((item) => item.code !== code);
  writeLocalSaves([record, ...rest]);
  return { ok: true, code, turn: record.turn, savedAt, storage: 'local' };
}

export async function loadGameMatch(
  rawCode: string
): Promise<{ ok: true; save: SavedMatchRecord } | { ok: false; error: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(code)) {
    return { ok: false, error: '对局序号格式不正确（应为 4～12 位字母数字）' };
  }
  const mode = await detectRelayMode();
  if (mode === 'self-host') {
    try {
      const res = await fetch(`/api/saves/${encodeURIComponent(code)}`, { cache: 'no-store' });
      const data = (await res.json()) as { ok?: boolean; save?: SavedMatchRecord; error?: string };
      if (res.ok && data.ok && data.save) {
        return { ok: true, save: { ...data.save, storage: 'server' } };
      }
    } catch {
      /* fallback to local */
    }
  }

  const localHit = readLocalSaves().find((item) => item.code === code);
  if (localHit) {
    return { ok: true, save: { ...localHit, storage: 'local' } };
  }
  return { ok: false, error: `未找到对局序号 #${code} 对应的存档` };
}

export async function listSavedMatches(): Promise<SavedMatchMeta[]> {
  const map = new Map<string, SavedMatchMeta>();
  for (const l of readLocalSaves()) {
    const { state: _ignored, ...meta } = l;
    map.set(l.code, { ...meta, storage: 'local' });
  }
  const mode = await detectRelayMode();
  if (mode === 'self-host') {
    try {
      const res = await fetch('/api/saves', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; saves?: SavedMatchMeta[] };
        if (data.ok && Array.isArray(data.saves)) {
          for (const s of data.saves) {
            map.set(s.code, { ...s, storage: 'server' });
          }
        }
      }
    } catch {
      /* ignore */
    }
  }
  return Array.from(map.values())
    .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
    .slice(0, 12);
}
