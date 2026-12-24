import Peer, { DataConnection } from 'peerjs';
import {
  FormationStyle,
  GameAction,
  GameState,
  GeneralId,
  PieceKind,
  SEAT_SHORT,
  Seat,
} from '../engine/types';

export type RoomPresetKey = '1h3ai' | '2h2ai_coop' | '2h2ai_vs' | '3h1ai' | '4h';

export const ROOM_PRESET_LABELS: Record<RoomPresetKey, { label: string; desc: string }> = {
  '1h3ai': { label: '1人 + 3AI', desc: '单人带 AI 队友 vs 2 AI' },
  '2h2ai_coop': { label: '2人同队 vs 2AI', desc: '南+北(真人) vs 东+西(AI)' },
  '2h2ai_vs': { label: '2人各带1AI', desc: '南(真人)+北(AI) vs 东(真人)+西(AI)' },
  '3h1ai': { label: '3人 + 1AI', desc: '3 位真人 + 1 位 AI 补位' },
  '4h': { label: '4人全真人', desc: '4 位真人自由组队' },
};

export interface RoomSeatSlot {
  seat: Seat;
  kind: 'empty' | 'human' | 'ai';
  name: string;
  peerId?: string;
  formationStyle: FormationStyle;
  formation?: Record<string, PieceKind>;
  generalId: GeneralId;
  connected: boolean;
}

export interface RoomLobbyState {
  roomCode: string;
  roomName: string;
  isPublic: boolean;
  preset: RoomPresetKey;
  enableGenerals: boolean;
  slots: [RoomSeatSlot, RoomSeatSlot, RoomSeatSlot, RoomSeatSlot];
  started: boolean;
}

export type P2PMessage =
  | { type: 'JOIN_HELLO'; name: string }
  | { type: 'CLAIM_SEAT'; seat: Seat; name: string }
  | { type: 'UPDATE_MY_SETUP'; seat: Seat; formation: Record<string, PieceKind>; generalId: GeneralId }
  | { type: 'LOBBY_SYNC'; lobby: RoomLobbyState; yourSeat?: Seat | null }
  | { type: 'GAME_STATE_SYNC'; state: GameState }
  | { type: 'CLIENT_ACTION'; action: GameAction }
  | { type: 'ERROR_MSG'; message: string };

const PEER_PREFIX = 'ft4p-';
const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const DEFAULT_GENERALS: [GeneralId, GeneralId, GeneralId, GeneralId] = [
  'zhangfei',
  'guanyu',
  'zhaoyun',
  'simayi',
];

const DEFAULT_STYLES: [FormationStyle, FormationStyle, FormationStyle, FormationStyle] = [
  'balanced',
  'aggressive',
  'balanced',
  'defensive',
];

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '4'; // Prefix '4' = 4P 2v2 mode
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function createPresetSlots(
  hostName: string,
  hostPeerId: string,
  preset: RoomPresetKey
): [RoomSeatSlot, RoomSeatSlot, RoomSeatSlot, RoomSeatSlot] {
  const emptyBase: [RoomSeatSlot, RoomSeatSlot, RoomSeatSlot, RoomSeatSlot] = [
    {
      seat: 0,
      kind: 'human',
      name: hostName || '房主(南军)',
      peerId: hostPeerId,
      formationStyle: DEFAULT_STYLES[0],
      generalId: DEFAULT_GENERALS[0],
      connected: true,
    },
    {
      seat: 1,
      kind: 'empty',
      name: '空位(东军)',
      formationStyle: DEFAULT_STYLES[1],
      generalId: DEFAULT_GENERALS[1],
      connected: false,
    },
    {
      seat: 2,
      kind: 'empty',
      name: '空位(北军)',
      formationStyle: DEFAULT_STYLES[2],
      generalId: DEFAULT_GENERALS[2],
      connected: false,
    },
    {
      seat: 3,
      kind: 'empty',
      name: '空位(西军)',
      formationStyle: DEFAULT_STYLES[3],
      generalId: DEFAULT_GENERALS[3],
      connected: false,
    },
  ];
  return applyRoomPreset(emptyBase, preset, hostPeerId);
}

/**
 * Configure seat slots according to the chosen team/AI preset, keeping the host
 * and already-connected guests in place whenever possible.
 */
export function applyRoomPreset(
  prevSlots: [RoomSeatSlot, RoomSeatSlot, RoomSeatSlot, RoomSeatSlot],
  preset: RoomPresetKey,
  hostPeerId: string
): [RoomSeatSlot, RoomSeatSlot, RoomSeatSlot, RoomSeatSlot] {
  const wantedKind: Record<Seat, 'empty' | 'ai'> =
    preset === '1h3ai'
      ? { 0: 'empty', 1: 'ai', 2: 'ai', 3: 'ai' }
      : preset === '2h2ai_coop'
        ? { 0: 'empty', 1: 'ai', 2: 'empty', 3: 'ai' }
        : preset === '2h2ai_vs'
          ? { 0: 'empty', 1: 'empty', 2: 'ai', 3: 'ai' }
          : preset === '3h1ai'
            ? { 0: 'empty', 1: 'empty', 2: 'empty', 3: 'ai' }
            : { 0: 'empty', 1: 'empty', 2: 'empty', 3: 'empty' };

  return prevSlots.map((slot) => {
    // Keep host & already-connected human guests seated
    if (slot.kind === 'human' && (slot.peerId === hostPeerId || slot.connected)) {
      return { ...slot };
    }
    const target = wantedKind[slot.seat];
    if (target === 'ai') {
      return {
        ...slot,
        kind: 'ai',
        name: `AI ${SEAT_SHORT[slot.seat]}军`,
        peerId: undefined,
        formation: undefined,
        connected: true,
      };
    }
    return {
      ...slot,
      kind: 'empty',
      name: `空位(${SEAT_SHORT[slot.seat]}军)`,
      peerId: undefined,
      formation: undefined,
      connected: false,
    };
  }) as [RoomSeatSlot, RoomSeatSlot, RoomSeatSlot, RoomSeatSlot];
}

export function detectPresetFromSlots(
  slots: [RoomSeatSlot, RoomSeatSlot, RoomSeatSlot, RoomSeatSlot]
): RoomPresetKey {
  const isAi = (s: Seat) => slots[s].kind === 'ai';
  const aiCount = slots.filter((x) => x.kind === 'ai').length;
  if (aiCount === 0) return '4h';
  if (aiCount === 1) return '3h1ai';
  if (aiCount === 3) return '1h3ai';
  if (aiCount === 2) {
    if (isAi(1) && isAi(3)) return '2h2ai_coop';
    if (isAi(0) && isAi(2)) return '2h2ai_coop';
    return '2h2ai_vs';
  }
  return '4h';
}

export interface HostCallbacks {
  onReady: (peerId: string, roomCode: string) => void;
  onClientMessage: (peerId: string, msg: P2PMessage) => void;
  onPeerDisconnected: (peerId: string) => void;
  onError: (err: string) => void;
}

export interface GuestCallbacks {
  onConnected: (myPeerId: string) => void;
  onMessage: (msg: P2PMessage) => void;
  onDisconnected: () => void;
  onError: (err: string) => void;
}

export class P2PHostSession {
  peer: Peer;
  roomCode: string;
  conns = new Map<string, DataConnection>();

  constructor(roomCode: string, cb: HostCallbacks) {
    this.roomCode = roomCode.toUpperCase();
    this.peer = new Peer(`${PEER_PREFIX}${this.roomCode}`, { config: ICE_SERVERS });

    this.peer.on('open', (id) => {
      cb.onReady(id, this.roomCode);
    });

    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
        this.conns.set(conn.peer, conn);
      });
      conn.on('data', (data) => {
        cb.onClientMessage(conn.peer, data as P2PMessage);
      });
      conn.on('close', () => {
        this.conns.delete(conn.peer);
        cb.onPeerDisconnected(conn.peer);
      });
      conn.on('error', () => {
        this.conns.delete(conn.peer);
        cb.onPeerDisconnected(conn.peer);
      });
    });

    this.peer.on('error', (err) => {
      cb.onError(err?.message || '创建联机房间失败');
    });
  }

  sendTo(peerId: string, msg: P2PMessage): void {
    const conn = this.conns.get(peerId);
    if (conn && conn.open) conn.send(msg);
  }

  broadcast(msg: P2PMessage): void {
    for (const conn of this.conns.values()) {
      if (conn.open) conn.send(msg);
    }
  }

  destroy(): void {
    for (const conn of this.conns.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    this.conns.clear();
    try { this.peer.destroy(); } catch { /* ignore */ }
  }
}

export class P2PGuestSession {
  peer: Peer;
  conn: DataConnection | null = null;

  constructor(roomCode: string, guestName: string, cb: GuestCallbacks) {
    const code = roomCode.trim().toUpperCase();
    this.peer = new Peer({ config: ICE_SERVERS });

    this.peer.on('open', (myPeerId) => {
      const conn = this.peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
      this.conn = conn;

      conn.on('open', () => {
        cb.onConnected(myPeerId);
        conn.send({ type: 'JOIN_HELLO', name: guestName || '访客玩家' } satisfies P2PMessage);
      });
      conn.on('data', (data) => {
        cb.onMessage(data as P2PMessage);
      });
      conn.on('close', () => {
        cb.onDisconnected();
      });
      conn.on('error', (err) => {
        cb.onError(err?.message || '连接房主失败');
      });
    });

    this.peer.on('error', (err) => {
      cb.onError(err?.message || '加入房间失败，请检查房间码');
    });
  }

  send(msg: P2PMessage): void {
    if (this.conn && this.conn.open) {
      this.conn.send(msg);
    }
  }

  destroy(): void {
    try { this.conn?.close(); } catch { /* ignore */ }
    try { this.peer.destroy(); } catch { /* ignore */ }
  }
}
