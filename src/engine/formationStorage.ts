import { FULL_PIECE_LIST, PieceKind } from './types';
import { campLocalToGlobal as camp4P, nodeId as nodeId4P } from './boardTopology';
import { campLocalToGlobal as camp2P, nodeId as nodeId2P } from '../mode2p/engine/boardTopology';

export interface SavedFormationEntry {
  id: string;
  name: string;
  savedAt: number;
  cells: Record<string, PieceKind>; // local keys "lr,lc" where lr in 0..5, lc in 0..4
}

const STORAGE_KEY = 'ft_saved_formations_v1';

const isCampLocal = (lr: number, lc: number) =>
  (lr === 1 && lc === 1) ||
  (lr === 1 && lc === 3) ||
  (lr === 2 && lc === 2) ||
  (lr === 3 && lc === 1) ||
  (lr === 3 && lc === 3);

const isHqLocal = (lr: number, lc: number) => lr === 5 && (lc === 1 || lc === 3);

const VALID_KINDS = new Set<string>(FULL_PIECE_LIST);

export function formationToLocal(
  formation: Record<string, PieceKind>,
  seat: number,
  mode: '4p' | '2p'
): Record<string, PieceKind> {
  const cells: Record<string, PieceKind> = {};
  for (let lr = 0; lr < 6; lr++) {
    for (let lc = 0; lc < 5; lc++) {
      if (isCampLocal(lr, lc)) continue;
      const gId =
        mode === '4p'
          ? nodeId4P(...camp4P(seat as 0 | 1 | 2 | 3, lr, lc))
          : nodeId2P(...camp2P(seat as 0 | 1, lr, lc));
      const kind = formation[gId];
      if (kind && VALID_KINDS.has(kind)) {
        cells[`${lr},${lc}`] = kind;
      }
    }
  }
  return cells;
}

export function localToFormation(
  cells: Record<string, PieceKind>,
  seat: number,
  mode: '4p' | '2p'
): Record<string, PieceKind> {
  const out: Record<string, PieceKind> = {};
  for (let lr = 0; lr < 6; lr++) {
    for (let lc = 0; lc < 5; lc++) {
      if (isCampLocal(lr, lc)) continue;
      const kind = cells[`${lr},${lc}`];
      if (!kind) continue;
      const gId =
        mode === '4p'
          ? nodeId4P(...camp4P(seat as 0 | 1 | 2 | 3, lr, lc))
          : nodeId2P(...camp2P(seat as 0 | 1, lr, lc));
      out[gId] = kind;
    }
  }
  return out;
}

export function validateLocalFormation(cells: Record<string, PieceKind>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const counts: Record<string, number> = {};
  for (const k of FULL_PIECE_LIST) counts[k] = 0;

  let total = 0;
  for (const [key, kind] of Object.entries(cells)) {
    const [lrStr, lcStr] = key.split(',');
    const lr = Number(lrStr);
    const lc = Number(lcStr);
    if (!Number.isInteger(lr) || !Number.isInteger(lc) || lr < 0 || lr > 5 || lc < 0 || lc > 4) {
      errors.push(`存在越界坐标：${key}`);
      continue;
    }
    if (isCampLocal(lr, lc)) {
      errors.push(`行营 (${lr + 1},${lc + 1}) 不可放置棋子`);
      continue;
    }
    if (!VALID_KINDS.has(kind)) {
      errors.push(`未知棋子类型：${String(kind)}`);
      continue;
    }
    counts[kind] = (counts[kind] ?? 0) + 1;
    total += 1;
    if (kind === 'flag' && !isHqLocal(lr, lc)) {
      errors.push('军旗必须放在大本营');
    }
    if (kind === 'mine' && lr < 4) {
      errors.push('地雷必须放在最后两排');
    }
    if (kind === 'bomb' && lr === 0) {
      errors.push('炸弹不可放在第一排');
    }
  }

  if (total !== FULL_PIECE_LIST.length) {
    errors.push(`棋子总数须为 ${FULL_PIECE_LIST.length} 枚（当前 ${total} 枚）`);
  }
  const expected: Record<string, number> = {};
  for (const k of FULL_PIECE_LIST) expected[k] = (expected[k] ?? 0) + 1;
  for (const [k, exp] of Object.entries(expected)) {
    if ((counts[k] ?? 0) !== exp) {
      errors.push(`棋子数量不匹配：${k}（应有 ${exp}，当前 ${counts[k] ?? 0}）`);
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}

export function loadSavedFormations(): SavedFormationEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedFormationEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.cells === 'object' &&
        item.cells !== null
    );
  } catch {
    return [];
  }
}

export function saveFormationPreset(name: string, cells: Record<string, PieceKind>): SavedFormationEntry[] {
  const cleanName = name.trim() || `自定义阵型 ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`;
  const list = loadSavedFormations();
  const entry: SavedFormationEntry = {
    id: `fm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    savedAt: Date.now(),
    cells: { ...cells },
  };
  const next = [entry, ...list.filter((x) => x.name !== cleanName)].slice(0, 20);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function deleteFormationPreset(id: string): SavedFormationEntry[] {
  const next = loadSavedFormations().filter((x) => x.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function serializeFormationForExport(name: string, cells: Record<string, PieceKind>): string {
  return JSON.stringify(
    {
      version: 1,
      type: 'fusion-tabletop-formation',
      name: name.trim() || '自定义军棋布局',
      cells,
    },
    null,
    2
  );
}

export function parseImportedFormation(
  raw: string
): { ok: true; name: string; cells: Record<string, PieceKind> } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw.trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'JSON 格式无效，需要对象格式' };
    }
    const name =
      typeof parsed.name === 'string' && parsed.name.trim()
        ? parsed.name.trim()
        : '导入的自定义布局';
    const cells =
      parsed.cells && typeof parsed.cells === 'object' && !Array.isArray(parsed.cells)
        ? (parsed.cells as Record<string, PieceKind>)
        : (parsed as Record<string, PieceKind>);
    const v = validateLocalFormation(cells);
    if (!v.valid) {
      return { ok: false, error: `阵型校验未通过：${v.errors[0]}` };
    }
    return { ok: true, name, cells: { ...cells } };
  } catch {
    return { ok: false, error: '无法解析 JSON，请检查文件内容或粘贴文本' };
  }
}
