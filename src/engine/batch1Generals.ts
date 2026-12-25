import { PIECE_META } from './types';
import type { BoardState, EquipSlot, GeneralId, GeneralSkillId, PieceKind, SgsCard } from './types';
import {
  executeExpansionSkill,
  getExpansionCombatBonus,
  getExpansionHandLimitDelta,
  hasExpansionImmunity,
  initExpansionMarkers,
  onDrawPhaseExpansion,
  onEquipLostExpansion,
  onPieceLostExpansion,
  onTurnEndExpansion,
  onTurnStartExpansion,
  resolveExpansionPindianCallback,
  resolveExpansionSacrificeCallback,
  scoreExpansionBenchGeneral,
} from './expansionRunner';

/**
 * Minimal structural interface satisfied by BOTH 4P and 2P PlayerState.
 */
export interface B1Player {
  seat: number;
  team: number;
  eliminated: boolean;
  isBot: boolean;
  isManaged?: boolean;
  generalId: GeneralId;
  secondaryGeneralId?: GeneralId;
  zuociAvatarGeneralId?: GeneralId;
  handLimit: number;
  fallenPieces: PieceKind[];
  chained: boolean;
  equipment: Record<EquipSlot, SgsCard | null>;
  delayTricks: SgsCard[];
  mainHand: SgsCard[];
  unoStack: number;
  usedSkillThisTurn: boolean;
  usedSkillsThisTurn?: string[];
  markerPiles?: Record<string, SgsCard[]>;
  usedLimitedSkills?: string[];
  awakenedSkills?: string[];
  turnCombatBonus?: number;
  conversionState?: Record<string, 'yang' | 'yin'>;
  missionState?: Record<string, 'active' | 'succeeded' | 'failed'>;
  abolishedEquipSlots?: EquipSlot[];
  abolishedJudgeZone?: boolean;
  extraTurnsQueued?: number;
  skillState?: Record<string, unknown>;
}

/**
 * Minimal structural interface satisfied by BOTH 4P and 2P GameState.
 */
export interface B1State<P extends B1Player = B1Player> {
  phase: 'playing' | 'ended';
  turn: number;
  currentSeat: number;
  enableGenerals: boolean;
  skipSeats: number[];
  board: BoardState;
  players: P[];
  mainDeck: SgsCard[];
  mainDiscard: SgsCard[];
  turnFlags: {
    movedPiece: boolean;
    extraMovesRemaining: number;
    playedShaCount: number;
    caocaoExtraFreeSha?: number;
  };
  pendingPrompt: any;
  nextLogId: number;
}

export interface B1Hooks<S extends B1State<any>> {
  hasGeneral: (state: S, player: any, id: GeneralId) => boolean;
  isEnemy: (a: number, b: number) => boolean;
  seatShort: (seat: number) => string;
  formatCard: (card: SgsCard) => string;
  addLog: (state: S, category: 'general' | 'sgs' | 'chess' | 'system' | 'uno', text: string) => void;
  drawMainCards: (state: S, seat: any, count: number) => SgsCard[];
  drawTopJudgeCard: (state: S) => SgsCard | null;
  removeCardFromHand: (player: any, cardId: string) => SgsCard | null;
  syncUnoCalledFlag: (player: any) => void;
  inflictPieceLoss: (
    state: S,
    targetSeat: any,
    sourceSeat: any,
    rawCount: number,
    element?: 'fire' | 'thunder',
    allowChain?: boolean,
    reason?: string,
    campProtected?: boolean,
    damageSource?: { cards?: SgsCard[]; isCardlessSha?: boolean }
  ) => void;
  requestOrReviveFallenPiece: (state: S, pickerSeat: any, targetSeat: any, reason: string) => boolean;
  getTrickEligibleTargets: (board: BoardState, seat: any) => string[];
  executeSingleTargetTrick: (
    state: S,
    casterSeat: any,
    targetSeat: any,
    trickCard: SgsCard,
    isUnoReverse?: boolean
  ) => void;
  applyTrickZonePick: (
    state: S,
    casterSeat: any,
    targetSeat: any,
    trickName: '过河拆桥' | '顺手牵羊' | '寒冰剑' | '反馈',
    zone: 'hand' | 'weapon' | 'armor' | 'horsePlus' | 'horseMinus' | 'delay',
    delayCardId?: string,
    reversed?: boolean,
    handIndex?: number
  ) => void;
  emitEffect: (
    state: S,
    kind: any,
    fromSeat: any,
    toSeat: any,
    label: string,
    extra?: {
      cards?: Array<{ seatLabel: string; suit: string; rank: string; name: string; isRed: boolean; winner?: boolean }>;
      subTitle?: string;
      outcomeText?: string;
    }
  ) => void;
  randNext: (state: S) => number;
  getEffectiveHandLimit: (player: any) => number;
}

export const ALL_EQUIP_SLOTS: EquipSlot[] = ['weapon', 'armor', 'horsePlus', 'horseMinus'];

export const EQUIP_SLOT_LABEL: Record<EquipSlot, string> = {
  weapon: '武器',
  armor: '防具',
  horsePlus: '+1马',
  horseMinus: '-1马',
};

export function isRedCardB1(card: SgsCard): boolean {
  if (card.suit === 'heart' || card.suit === 'diamond') return true;
  if (card.suit === 'uno') return card.unoColor === 'red' || card.unoColor === 'yellow';
  return false;
}

export function isBlackCardB1(card: SgsCard): boolean {
  if (card.suit === 'spade' || card.suit === 'club') return true;
  if (card.suit === 'uno') return card.unoColor === 'blue' || card.unoColor === 'green';
  return false;
}

export function getSkillFlag<T = any>(p: B1Player, key: string, fallback: T): T {
  const val = p.skillState?.[key];
  return val === undefined ? fallback : (val as T);
}

export function setSkillFlag(p: B1Player, key: string, value: unknown): void {
  if (!p.skillState) p.skillState = {};
  p.skillState[key] = value;
}

export function getConversion(p: B1Player, key: string): 'yang' | 'yin' {
  return p.conversionState?.[key] ?? 'yang';
}

export function flipConversion(p: B1Player, key: string): 'yang' | 'yin' {
  if (!p.conversionState) p.conversionState = {};
  const next: 'yang' | 'yin' = getConversion(p, key) === 'yang' ? 'yin' : 'yang';
  p.conversionState[key] = next;
  return next;
}

export function addMarkerCard(p: B1Player, key: string, card: SgsCard): void {
  if (!p.markerPiles) p.markerPiles = {};
  if (!p.markerPiles[key]) p.markerPiles[key] = [];
  p.markerPiles[key].push(card);
}

export function popMarkerCard(p: B1Player, key: string): SgsCard | null {
  const pile = p.markerPiles?.[key];
  if (!pile || pile.length === 0) return null;
  return pile.pop() ?? null;
}

export function markerCount(p: B1Player, key: string): number {
  return p.markerPiles?.[key]?.length ?? 0;
}

function makeVirtualMarker(state: B1State<any>, name: string, suit: SgsCard['suit'] = 'spade'): SgsCard {
  return {
    id: `mk_${name}_${state.nextLogId++}`,
    name,
    suit,
    rank: 0,
    category: 'basic',
    unoColor: 'wild',
    description: `${name}标记`,
  };
}

function markLimitedB1(p: B1Player, key: string): void {
  if (!p.usedLimitedSkills) p.usedLimitedSkills = [];
  if (!p.usedLimitedSkills.includes(key)) p.usedLimitedSkills.push(key);
}

function hasLimitedB1(p: B1Player, key: string): boolean {
  return Boolean(p.usedLimitedSkills?.includes(key));
}

function markAwakenedB1(p: B1Player, key: string): void {
  if (!p.awakenedSkills) p.awakenedSkills = [];
  if (!p.awakenedSkills.includes(key)) p.awakenedSkills.push(key);
}

function hasAwakenedB1(p: B1Player, key: string): boolean {
  return Boolean(p.awakenedSkills?.includes(key));
}

export function isEquipSlotAbolished(p: B1Player, slot: EquipSlot): boolean {
  return Boolean(p.abolishedEquipSlots?.includes(slot));
}

export function abolishEquipSlot<S extends B1State<any>>(
  state: S,
  p: B1Player,
  slot: EquipSlot,
  hooks: B1Hooks<S>
): boolean {
  if (!p.abolishedEquipSlots) p.abolishedEquipSlots = [];
  if (p.abolishedEquipSlots.includes(slot)) return false;
  p.abolishedEquipSlots.push(slot);
  const existing = p.equipment[slot];
  if (existing) {
    p.equipment[slot] = null;
    state.mainDiscard.push(existing);
    onEquipmentLostB1(state, p, existing, hooks);
  }
  hooks.addLog(state, 'general', `🚫 ${hooks.seatShort(p.seat)}军废除了【${EQUIP_SLOT_LABEL[slot]}】装备栏！`);
  return true;
}

export function restoreOneEquipSlot<S extends B1State<any>>(
  state: S,
  p: B1Player,
  hooks: B1Hooks<S>
): boolean {
  if (!p.abolishedEquipSlots || p.abolishedEquipSlots.length === 0) return false;
  const restored = p.abolishedEquipSlots.shift()!;
  hooks.addLog(state, 'general', `✨ ${hooks.seatShort(p.seat)}军恢复了【${EQUIP_SLOT_LABEL[restored]}】装备栏！`);
  return true;
}

export function onEquipmentLostB1<S extends B1State<any>>(
  state: S,
  owner: B1Player,
  _lostCard: SgsCard,
  hooks: B1Hooks<S>
): void {
  if (state.phase === 'ended' || state.turn <= 0 || owner.eliminated) return;
  if (hooks.hasGeneral(state, owner, 'sunshangxiang')) {
    hooks.drawMainCards(state, owner.seat, 2);
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(owner.seat)}军·孙尚香【枭姬】失去装备，摸 2 张主牌！`);
  }
  onEquipLostExpansion(state, owner, hooks);
}

export function flipPlayerOverB1<S extends B1State<any>>(
  state: S,
  targetSeat: number,
  reason: string,
  hooks: B1Hooks<S>
): void {
  const target = state.players[targetSeat];
  if (!target || target.eliminated) return;
  state.skipSeats.push(targetSeat);
  hooks.addLog(state, 'uno', `🔄 ${hooks.seatShort(targetSeat)}军因【${reason}】翻面，跳过下回合（延时锦囊保留）！`);
}

// ===== Self-Piece Sacrifice (includes camp pieces!) =====
export function getOwnSacrificeEligibleNodes(board: BoardState, seat: number): string[] {
  return Object.entries(board)
    .filter(([, pc]) => pc && pc.owner === seat && pc.kind !== 'flag')
    .map(([id]) => id);
}

export function requestOrSacrificeOwnPiece<S extends B1State<any>>(
  state: S,
  seat: number,
  count: number,
  reason: string,
  callback:
    | { type: 'kurou' }
    | { type: 'yili'; targetSeat?: number }
    | { type: 'longnu' }
    | { type: 'yeyan_big'; targetSeat: number }
    | { type: 'wumou' }
    | { type: 'exp_skill'; skillId: string; targetSeat?: number },
  hooks: B1Hooks<S>
): boolean {
  const eligible = getOwnSacrificeEligibleNodes(state.board, seat);
  if (eligible.length < count) {
    hooks.addLog(state, 'system', `⚠ ${hooks.seatShort(seat)}军己方非军旗棋子不足 ${count} 枚，无法发动【${reason}】！`);
    return false;
  }
  state.pendingPrompt = {
    kind: 'SACRIFICE_PIECE_PICK',
    seat,
    remainingCount: count,
    reason,
    callback,
  };
  hooks.addLog(state, 'general', `🩸 ${hooks.seatShort(seat)}军发动【${reason}】：请选择 ${count} 枚己方非军旗棋子自损牺牲（行营内亦可）！`);
  return true;
}

export function handlePickSacrificePiece<S extends B1State<any>>(
  state: S,
  seat: number,
  targetNodeId: string,
  hooks: B1Hooks<S>
): boolean {
  const prompt = state.pendingPrompt;
  if (!prompt || prompt.kind !== 'SACRIFICE_PIECE_PICK' || prompt.seat !== seat) return false;
  const piece = state.board[targetNodeId];
  if (!piece || piece.owner !== seat || piece.kind === 'flag') return false;
  const p = state.players[seat];
  state.board[targetNodeId] = null;
  p.fallenPieces.push(piece.kind);
  hooks.addLog(state, 'chess', `🩸 ${hooks.seatShort(seat)}军自损牺牲【${PIECE_META[piece.kind].label}】（${prompt.reason}）`);

  const nextRemaining = prompt.remainingCount - 1;
  if (nextRemaining > 0 && getOwnSacrificeEligibleNodes(state.board, seat).length > 0) {
    prompt.remainingCount = nextRemaining;
    return true;
  }

  const cb = prompt.callback;
  state.pendingPrompt = null;
  resolveSacrificeCallback(state, seat, cb, hooks);
  return true;
}

function resolveSacrificeCallback<S extends B1State<any>>(
  state: S,
  seat: number,
  cb: { type: 'kurou' } | { type: 'yili'; targetSeat?: number } | { type: 'longnu' } | { type: 'yeyan_big'; targetSeat: number } | { type: 'wumou' } | { type: 'exp_skill'; skillId: string; targetSeat?: number },
  hooks: B1Hooks<S>
): void {
  if (cb.type === 'exp_skill') {
    resolveExpansionSacrificeCallback(state, seat, cb.skillId, cb.targetSeat, hooks);
    return;
  }
  const p = state.players[seat];
  if (cb.type === 'kurou') {
    hooks.drawMainCards(state, seat, 2);
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·黄盖【苦肉】摸 2 张主牌！`);
  } else if (cb.type === 'yili') {
    const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== seat && !hooks.isEnemy(seat, x.seat));
    if (ally) {
      addMarkerCard(ally, '橘', makeVirtualMarker(state, '橘', 'heart'));
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陆绩【遗礼】令队友 ${hooks.seatShort(ally.seat)}军获得 1 枚「橘」！`);
    } else {
      hooks.drawMainCards(state, seat, 2);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陆绩【遗礼】摸 2 张主牌！`);
    }
  } else if (cb.type === 'longnu') {
    hooks.drawMainCards(state, seat, 1);
    p.turnCombatBonus = (p.turnCombatBonus ?? 0) + 1;
    setSkillFlag(p, 'longnuMode', 'fire_sha');
    if (!p.conversionState) p.conversionState = {};
    p.conversionState.longnu = 'yin';
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神刘备【龙怒·阳】摸 1 张，红色牌当火【杀】且本回合战力 +1！`);
  } else if (cb.type === 'yeyan_big') {
    const targetSeat = cb.targetSeat;
    if (state.players[targetSeat] && !state.players[targetSeat].eliminated) {
      hooks.emitEffect(state, 'fire_sha', seat, targetSeat, `🔥 神周瑜·业炎`);
      hooks.inflictPieceLoss(state, targetSeat, seat, 3, 'fire', true, '神周瑜·业炎(大)', true);
    }
  }
}

// ===== Full Interactive Pindian =====
export function pickBestPindianCard(p: B1Player): SgsCard | null {
  if (p.mainHand.length === 0) return null;
  let best = p.mainHand[0];
  for (const c of p.mainHand) {
    if ((c.rank || 0) > (best.rank || 0)) best = c;
  }
  return best;
}

export function startPindianB1<S extends B1State<any>>(
  state: S,
  initiatorSeat: number,
  targetSeat: number,
  skillName: string,
  callback:
    | { type: 'quhu'; initiatorSeat: number; targetSeat: number }
    | { type: 'tianyi'; initiatorSeat: number; targetSeat: number }
    | { type: 'lieren'; initiatorSeat: number; targetSeat: number }
    | { type: 'zhiti'; initiatorSeat: number; targetSeat: number }
    | { type: 'exp_pindian'; skillId: string; initiatorSeat: number; targetSeat: number; onWin: 'damage' | 'steal' | 'buff' | 'draw2'; onLose?: 'self_damage' | 'none' },
  hooks: B1Hooks<S>,
  preferredInitiatorCardId?: string
): boolean | 'pending' {
  const initP = state.players[initiatorSeat];
  const tgtP = state.players[targetSeat];
  if (!initP || !tgtP || initP.eliminated || tgtP.eliminated) return false;
  if (hooks.hasGeneral(state, tgtP, 'lukang') || hasExpansionImmunity(state, tgtP, 'pindian', hooks.hasGeneral)) {
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(targetSeat)}军·陆抗【谦节】免疫拼点！`);
    return false;
  }
  if (initP.mainHand.length === 0 || tgtP.mainHand.length === 0) return false;

  const initBot = initP.isBot || Boolean(initP.isManaged);
  const tgtBot = tgtP.isBot || Boolean(tgtP.isManaged);

  let cardA: SgsCard | null = null;
  if (preferredInitiatorCardId) {
    const found = initP.mainHand.find((c: SgsCard) => c.id === preferredInitiatorCardId);
    if (found) cardA = hooks.removeCardFromHand(initP, found.id);
  }

  // If initiator still needs to choose (human without preselected card)
  if (!cardA && !initBot && !state.pendingPrompt) {
    state.pendingPrompt = {
      kind: 'PINDIAN_PICK',
      initiatorSeat,
      targetSeat,
      skillName,
      step: 'initiator',
      callback,
    };
    hooks.addLog(state, 'general', `⚔ 【${skillName}·拼点】请 ${hooks.seatShort(initiatorSeat)}军选择 1 张手牌发起拼点！`);
    return 'pending';
  }

  if (!cardA) {
    const bestA = pickBestPindianCard(initP);
    if (!bestA) return false;
    cardA = hooks.removeCardFromHand(initP, bestA.id);
  }
  if (!cardA) return false;

  // If target is human and no pending prompt yet, let target pick!
  if (!tgtBot && !state.pendingPrompt) {
    state.pendingPrompt = {
      kind: 'PINDIAN_PICK',
      initiatorSeat,
      targetSeat,
      skillName,
      step: 'target',
      initiatorCard: cardA,
      callback,
    };
    hooks.addLog(state, 'general', `⚔ 【${skillName}·拼点】等待 ${hooks.seatShort(targetSeat)}军选择 1 张手牌回应拼点！`);
    return 'pending';
  }

  const bestB = pickBestPindianCard(tgtP);
  if (!bestB) {
    initP.mainHand.push(cardA);
    return false;
  }
  const cardB = hooks.removeCardFromHand(tgtP, bestB.id)!;
  return finalizePindianB1(state, initiatorSeat, targetSeat, skillName, cardA, cardB, callback, hooks);
}

export function handleRespondPindian<S extends B1State<any>>(
  state: S,
  seat: number,
  cardId: string,
  hooks: B1Hooks<S>
): boolean {
  const prompt = state.pendingPrompt;
  if (!prompt || prompt.kind !== 'PINDIAN_PICK') return false;
  if (prompt.step === 'initiator' && prompt.initiatorSeat === seat) {
    const initP = state.players[seat];
    const cardA = hooks.removeCardFromHand(initP, cardId);
    if (!cardA) return false;
    const tgtP = state.players[prompt.targetSeat];
    if (tgtP.mainHand.length === 0) {
      initP.mainHand.push(cardA);
      state.pendingPrompt = null;
      return true;
    }
    const tgtBot = tgtP.isBot || Boolean(tgtP.isManaged);
    if (tgtBot) {
      const bestB = pickBestPindianCard(tgtP)!;
      const cardB = hooks.removeCardFromHand(tgtP, bestB.id)!;
      state.pendingPrompt = null;
      finalizePindianB1(state, prompt.initiatorSeat, prompt.targetSeat, prompt.skillName, cardA, cardB, prompt.callback, hooks);
      return true;
    }
    prompt.step = 'target';
    prompt.initiatorCard = cardA;
    hooks.addLog(state, 'general', `⚔ 【${prompt.skillName}·拼点】${hooks.seatShort(seat)}军已亮牌，等待 ${hooks.seatShort(prompt.targetSeat)}军选牌！`);
    return true;
  }
  if (prompt.step === 'target' && prompt.targetSeat === seat && prompt.initiatorCard) {
    const tgtP = state.players[seat];
    const cardB = hooks.removeCardFromHand(tgtP, cardId);
    if (!cardB) return false;
    const cardA = prompt.initiatorCard;
    state.pendingPrompt = null;
    finalizePindianB1(state, prompt.initiatorSeat, prompt.targetSeat, prompt.skillName, cardA, cardB, prompt.callback, hooks);
    return true;
  }
  return false;
}

function cardToEffectMini(seatLabel: string, card: SgsCard, winner?: boolean) {
  const suitMap: Record<string, string> = {
    spade: '♠',
    heart: '♥',
    club: '♣',
    diamond: '♦',
    joker: '🃏',
    uno: '🌈',
  };
  const r = card.rank || 0;
  const rankStr = r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : r === 14 ? 'A' : r === 15 ? '2' : r > 0 ? String(r) : '★';
  const isRed = card.suit === 'heart' || card.suit === 'diamond' || (card.suit === 'uno' && (card.unoColor === 'red' || card.unoColor === 'yellow'));
  return {
    seatLabel,
    suit: suitMap[card.suit] ?? '★',
    rank: rankStr,
    name: card.name,
    isRed,
    winner,
  };
}

function finalizePindianB1<S extends B1State<any>>(
  state: S,
  seatA: number,
  seatB: number,
  skillName: string,
  cardA: SgsCard,
  cardB: SgsCard,
  cb:
    | { type: 'quhu' | 'tianyi' | 'lieren' | 'zhiti'; initiatorSeat: number; targetSeat: number }
    | { type: 'exp_pindian'; skillId: string; initiatorSeat: number; targetSeat: number; onWin: 'damage' | 'steal' | 'buff' | 'draw2'; onLose?: 'self_damage' | 'none' },
  hooks: B1Hooks<S>
): boolean {
  const a = state.players[seatA];
  const b = state.players[seatB];
  state.mainDiscard.push(cardA, cardB);
  hooks.syncUnoCalledFlag(a);
  hooks.syncUnoCalledFlag(b);
  const rankA = cardA.rank || 0;
  const rankB = cardB.rank || 0;
  const win = rankA > rankB;
  hooks.addLog(
    state,
    'general',
    `⚔ 【${skillName}·拼点】${hooks.seatShort(seatA)}军 ${hooks.formatCard(cardA)}(${rankA}) vs ${hooks.seatShort(seatB)}军 ${hooks.formatCard(cardB)}(${rankB}) → ${win ? `${hooks.seatShort(seatA)}军胜！` : `${hooks.seatShort(seatB)}军胜/平！`}`
  );
  hooks.emitEffect(
    state,
    'pindian',
    seatA,
    seatB,
    `⚔ ${skillName}·拼点 ${rankA}:${rankB}`,
    {
      subTitle: `${skillName}·拼点`,
      outcomeText: win
        ? `${hooks.seatShort(seatA)}军 胜出！（${rankA} > ${rankB}）`
        : `${hooks.seatShort(seatB)}军 胜/平（${rankA} ≤ ${rankB}）`,
      cards: [
        cardToEffectMini(`${hooks.seatShort(seatA)}军`, cardA, win),
        cardToEffectMini(`${hooks.seatShort(seatB)}军`, cardB, !win),
      ],
    }
  );

  // 神张辽【止啼】拼点胜出恢复 1 个装备栏
  if (win && hooks.hasGeneral(state, a, 'shengzhangliao')) {
    restoreOneEquipSlot(state, a, hooks);
  }
  if (!win && hooks.hasGeneral(state, b, 'shengzhangliao')) {
    restoreOneEquipSlot(state, b, hooks);
  }

  if (cb.type === 'quhu') {
    if (win && hooks.getTrickEligibleTargets(state.board, seatB).length > 0) {
      hooks.inflictPieceLoss(state, seatB, seatA, 1, undefined, true, '荀彧·驱虎');
    } else if (!win && hooks.getTrickEligibleTargets(state.board, seatA).length > 0) {
      hooks.inflictPieceLoss(state, seatA, seatB, 1, undefined, true, '荀彧·驱虎反噬');
    }
  } else if (cb.type === 'tianyi') {
    if (win) {
      state.turnFlags.extraMovesRemaining += 1;
      state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 1;
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seatA)}军·太史慈【天义】胜出：+1 进攻移动与 +1 免费【杀】！`);
    } else {
      setSkillFlag(a, 'tianyiBlocked', true);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seatA)}军·太史慈【天义】未胜，本回合不能再出额外【杀】`);
    }
  } else if (cb.type === 'lieren') {
    if (win && b.mainHand.length > 0) {
      const idx = Math.floor(hooks.randNext(state) * b.mainHand.length);
      const stolen = b.mainHand.splice(idx, 1)[0];
      a.mainHand.push(stolen);
      hooks.syncUnoCalledFlag(a);
      hooks.syncUnoCalledFlag(b);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seatA)}军·祝融【烈刃】拼点胜出，夺得 ${hooks.formatCard(stolen)}！`);
    }
  } else if (cb.type === 'exp_pindian') {
    resolveExpansionPindianCallback(state, seatA, seatB, win, cb, hooks);
  }
  return win;
}

// ===== Hand Limit & Combat Bonuses =====
export function getBatch1HandLimitDelta<S extends B1State<any>>(p: B1Player, allPlayers?: B1Player[]): number {
  let delta = 0;
  delta += markerCount(p, '权');
  delta += markerCount(p, '田');
  if (p.generalId === 'shengzhaoyun' || p.secondaryGeneralId === 'shengzhaoyun') delta += 2;
  if (p.chained && allPlayers?.some((x) => !x.eliminated && (x.generalId === 'shengliubei' || x.secondaryGeneralId === 'shengliubei'))) {
    delta += 2;
  }
  if (markerCount(p, '营') > 0) delta += 1;
  if (getSkillFlag<boolean>(p, 'jueyanArmorBonus', false)) delta += 3;
  if (getSkillFlag<boolean>(p, 'yuanshuLimitMinus', false)) delta -= 1;
  if (p.fallenPieces.length > 0 && allPlayers?.some((x) => !x.eliminated && x.team !== p.team && (x.generalId === 'shengzhangliao' || x.secondaryGeneralId === 'shengzhangliao'))) {
    delta -= 1;
  }
  delta += getExpansionHandLimitDelta(p);
  return delta;
}

export function getBatch1CombatBonus<S extends B1State<any>>(
  state: S,
  atk: B1Player,
  def: B1Player,
  element: 'fire' | 'thunder' | undefined,
  hooks: B1Hooks<S>
): { bonus: number; notes: string[] } {
  let bonus = atk.turnCombatBonus ?? 0;
  const notes: string[] = [];
  if (bonus !== 0) notes.push(`战力+${bonus}`);
  if (hooks.hasGeneral(state, atk, 'machao')) {
    bonus += 1;
    notes.push('马超马术+1');
  }
  if (hooks.hasGeneral(state, atk, 'shengguanyu') && element === 'fire') {
    bonus += 1;
    notes.push('武神+1');
  }
  if (hooks.hasGeneral(state, def, 'shengcaocao')) {
    bonus -= 1;
    notes.push('神曹操飞影-1');
  }
  if (getSkillFlag<boolean>(def, 'kuangfengMarked', false)) {
    bonus += 1;
    notes.push('狂风+1');
  }
  const expB = getExpansionCombatBonus(state, atk, def, hooks);
  if (expB.bonus !== 0) {
    bonus += expB.bonus;
    notes.push(...expB.notes);
  }
  return { bonus, notes };
}

// ===== Lifecycle Hooks =====
export function initBatch1GameMarkers<S extends B1State<any>>(state: S, hooks: B1Hooks<S>): void {
  if (!state.enableGenerals) return;
  for (const p of state.players) {
    if (p.eliminated) continue;
    if (hooks.hasGeneral(state, p, 'luji') && markerCount(p, '橘') === 0) {
      for (let i = 0; i < 3; i++) addMarkerCard(p, '橘', makeVirtualMarker(state, '橘', 'heart'));
    }
    if (hooks.hasGeneral(state, p, 'luzhi') && markerCount(p, '任') === 0) {
      const c = state.mainDeck.pop();
      if (c) addMarkerCard(p, '任', c);
    }
    if (hooks.hasGeneral(state, p, 'shengzhugeliang') && markerCount(p, '星') === 0) {
      for (let i = 0; i < 7; i++) {
        const c = state.mainDeck.pop();
        if (c) addMarkerCard(p, '星', c);
      }
    }
    if (hooks.hasGeneral(state, p, 'shenglvbu') && markerCount(p, '暴怒') === 0) {
      for (let i = 0; i < 2; i++) addMarkerCard(p, '暴怒', makeVirtualMarker(state, '暴怒', 'spade'));
    }
    if (hooks.hasGeneral(state, p, 'shengliubei')) {
      p.chained = true;
    }
    if (hooks.hasGeneral(state, p, 'shengganning') && markerCount(p, '营') === 0) {
      addMarkerCard(p, '营', makeVirtualMarker(state, '营', 'diamond'));
      setSkillFlag(p, 'yingOwnerSeat', p.seat);
    }
  }
  initExpansionMarkers(state, hooks);
}

export function onTurnStartBatch1<S extends B1State<any>>(state: S, cur: number, hooks: B1Hooks<S>): void {
  if (!state.enableGenerals) return;
  const p = state.players[cur];
  if (!p || p.eliminated) return;
  // Reset per-turn bonuses & transient flags
  p.turnCombatBonus = 0;
  setSkillFlag(p, 'wanglieActive', false);
  setSkillFlag(p, 'wanglieLocked', false);
  setSkillFlag(p, 'tianyiBlocked', false);
  setSkillFlag(p, 'wuqianActive', false);
  setSkillFlag(p, 'jueyanArmorBonus', false);
  setSkillFlag(p, 'jueyanJizhi', false);
  setSkillFlag(p, 'qizhiCount', 0);
  setSkillFlag(p, 'shicaiUsedCats', []);
  setSkillFlag(p, 'damageDealtThisTurn', 0);
  setSkillFlag(p, 'killedEnemyPieceThisTurn', false);
  setSkillFlag(p, 'xiongluanTarget', undefined);
  setSkillFlag(p, 'dawuProtected', false);
  setSkillFlag(p, 'kuangfengMarked', false);
  setSkillFlag(p, 'fuyinUsed', false);
  setSkillFlag(p, 'liuliUsed', false);
  setSkillFlag(p, 'juzhanBlocked', []);
  setSkillFlag(p, 'guixinUsed', false);
  setSkillFlag(p, 'longnuMode', null);
  setSkillFlag(p, 'yuanshuLimitMinus', false);
  if (getSkillFlag<number>(p, 'duoruiSilencedUntilTurn', -1) <= state.turn) {
    setSkillFlag(p, 'duoruiSilencedUntilTurn', undefined);
  }

  // Lazy marker initialization (for 排兵布阵 swaps or mid-game Zuoci)
  if (hooks.hasGeneral(state, p, 'luji') && markerCount(p, '橘') === 0) {
    addMarkerCard(p, '橘', makeVirtualMarker(state, '橘', 'heart'));
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·陆绩【整论】补获 1 枚「橘」！`);
  }
  if (hooks.hasGeneral(state, p, 'luzhi') && markerCount(p, '任') === 0) {
    const c = state.mainDeck.pop();
    if (c) addMarkerCard(p, '任', c);
  }
  if (hooks.hasGeneral(state, p, 'shengzhugeliang') && markerCount(p, '星') === 0) {
    for (let i = 0; i < 7; i++) {
      const c = state.mainDeck.pop();
      if (c) addMarkerCard(p, '星', c);
    }
  }
  if (hooks.hasGeneral(state, p, 'shengliubei')) p.chained = true;

  // 甄姬【洛神】判定（最多5次，黑牌入手）
  if (hooks.hasGeneral(state, p, 'zhenji')) {
    const gained: SgsCard[] = [];
    for (let i = 0; i < 5; i++) {
      const jc = hooks.drawTopJudgeCard(state);
      if (!jc) break;
      if (isBlackCardB1(jc)) {
        const idx = state.mainDiscard.findIndex((c: SgsCard) => c.id === jc.id);
        if (idx !== -1) state.mainDiscard.splice(idx, 1);
        p.mainHand.push(jc);
        gained.push(jc);
      } else {
        break;
      }
    }
    if (gained.length > 0) {
      hooks.syncUnoCalledFlag(p);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·甄姬【洛神】连判入手 ${gained.length} 张黑色牌！`);
    }
  }

  // Awakening checks for 阴/雷/神
  if (hooks.hasGeneral(state, p, 'guanqiujian') && !hasAwakenedB1(p, 'hongju') && markerCount(p, '荣') >= 3) {
    markAwakenedB1(p, 'hongju');
    hooks.drawMainCards(state, cur, 2);
    hooks.addLog(state, 'general', `👑⚡ ${hooks.seatShort(cur)}军·毌丘俭「荣」达 3 枚，觉醒【鸿举】！摸 2 张并解锁【清侧】！`);
  }
  if (hooks.hasGeneral(state, p, 'lukang') && !hasAwakenedB1(p, 'poshi') && (p.abolishedEquipSlots?.length ?? 0) >= 4) {
    markAwakenedB1(p, 'poshi');
    const need = Math.max(0, hooks.getEffectiveHandLimit(p) - p.mainHand.length);
    if (need > 0) hooks.drawMainCards(state, cur, need);
    hooks.addLog(state, 'general', `👑⚡ ${hooks.seatShort(cur)}军·陆抗装备栏全废，觉醒【破势】！补满手牌并解锁【怀柔】！`);
  }
  if (hooks.hasGeneral(state, p, 'shengsimayi') && !hasAwakenedB1(p, 'baiyin') && markerCount(p, '忍') >= 4) {
    markAwakenedB1(p, 'baiyin');
    hooks.addLog(state, 'general', `👑⚡ ${hooks.seatShort(cur)}军·神司马懿「忍」达 4 枚，觉醒【拜印】！解锁【极略】！`);
  }
  onTurnStartExpansion(state, cur, hooks);
}

export function onDrawPhaseBatch1<S extends B1State<any>>(
  state: S,
  cur: number,
  baseDrawCount: number,
  hooks: B1Hooks<S>
): { handled: boolean; drawDelta: number } {
  if (!state.enableGenerals) return { handled: false, drawDelta: 0 };
  const p = state.players[cur];
  let drawDelta = 0;

  // 神吕蒙【涉猎】：亮出5张，各花色取1张
  if (hooks.hasGeneral(state, p, 'shenglumeng')) {
    const shown: SgsCard[] = [];
    for (let i = 0; i < 5; i++) {
      if (state.mainDeck.length === 0) break;
      shown.push(state.mainDeck.pop()!);
    }
    const seenSuits = new Set<string>();
    const kept: SgsCard[] = [];
    const disc: SgsCard[] = [];
    for (const c of shown) {
      if (!seenSuits.has(c.suit)) {
        seenSuits.add(c.suit);
        kept.push(c);
      } else {
        disc.push(c);
      }
    }
    p.mainHand.push(...kept);
    state.mainDiscard.push(...disc);
    hooks.syncUnoCalledFlag(p);
    hooks.emitEffect(state, 'card_clash', cur, cur, '神吕蒙·涉猎', {
      subTitle: '神吕蒙·涉猎',
      outcomeText: `亮 ${shown.length} 张 · 取 ${kept.length} 张异花色牌`,
      cards: shown.map((c) => cardToEffectMini(kept.includes(c) ? '收入' : '弃置', c, kept.includes(c))),
    });
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·神吕蒙【涉猎】亮 ${shown.length} 取 ${kept.length} 张异花色牌！`);
    return { handled: true, drawDelta: 0 };
  }

  // 许攸【寸目】：从牌堆底摸牌
  if (hooks.hasGeneral(state, p, 'xuyou')) {
    const count = Math.max(1, baseDrawCount);
    const drawn: SgsCard[] = [];
    for (let i = 0; i < count; i++) {
      const c = state.mainDeck.shift();
      if (!c) break;
      p.mainHand.push(c);
      drawn.push(c);
    }
    hooks.syncUnoCalledFlag(p);
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·许攸【寸目】从牌堆底摸 ${drawn.length} 张牌！`);
    return { handled: true, drawDelta: 0 };
  }

  if (hooks.hasGeneral(state, p, 'zhouyu')) {
    drawDelta += 1;
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·周瑜【英姿】额外摸 1 张！`);
  }
  if (hooks.hasGeneral(state, p, 'yuanshu')) {
    drawDelta += 2;
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·袁术【庸肆】额外摸 2 张！`);
  }
  if (markerCount(p, '橘') > 0) {
    drawDelta += 1;
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军「橘」额外摸 1 张！`);
  }
  if (markerCount(p, '营') > 0) {
    drawDelta += 1;
    state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 1;
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军「营」额外摸 1 张且 +1 免费【杀】！`);
  }
  if (hooks.hasGeneral(state, p, 'shengzhaoyun')) {
    const extra = Math.min(3, p.fallenPieces.length);
    if (extra > 0) {
      drawDelta += extra;
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·神赵云【绝境】额外摸 ${extra} 张！`);
    }
  }
  drawDelta += onDrawPhaseExpansion(state, cur, hooks);
  return { handled: false, drawDelta };
}

export function onTurnEndBatch1<S extends B1State<any>>(state: S, cur: number, hooks: B1Hooks<S>): void {
  if (!state.enableGenerals) return;
  const p = state.players[cur];
  if (!p || p.eliminated) return;

  if (hooks.hasGeneral(state, p, 'diaochan')) {
    hooks.drawMainCards(state, cur, 1);
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·貂蝉【闭月】回合结束摸 1 张！`);
  }
  if (hooks.hasGeneral(state, p, 'wangji')) {
    hooks.drawMainCards(state, cur, 2);
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·王基【进趋】回合结束摸 2 张！`);
  }
  if (hooks.hasGeneral(state, p, 'haozhao')) {
    const enemies = state.players.filter((x: B1Player) => !x.eliminated && hooks.isEnemy(cur, x.seat));
    if (enemies.length > 0) {
      const richest = enemies.sort((a: B1Player, b: B1Player) => b.mainHand.length - a.mainHand.length)[0];
      const delta = p.mainHand.length - richest.mainHand.length;
      if (delta < 0) {
        const dropCount = Math.min(4, Math.abs(delta));
        const dropped = richest.mainHand.splice(0, dropCount);
        state.mainDiscard.push(...dropped);
        hooks.syncUnoCalledFlag(richest);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·郝昭【镇骨】令 ${hooks.seatShort(richest.seat)}军弃置 ${dropped.length} 张牌！`);
      }
    }
  }
  if (hooks.hasGeneral(state, p, 'zhoufei') && markerCount(p, '箜') > 0) {
    const pile = p.markerPiles!['箜'];
    p.markerPiles!['箜'] = [];
    let equipCount = 0;
    for (const c of pile) {
      if ((c.category === 'weapon' || c.category === 'armor' || c.category === 'horse_plus' || c.category === 'horse_minus')) {
        const slot: EquipSlot = c.category === 'horse_plus' ? 'horsePlus' : c.category === 'horse_minus' ? 'horseMinus' : c.category;
        if (!isEquipSlotAbolished(p, slot) && !p.equipment[slot]) {
          p.equipment[slot] = c;
          equipCount++;
          continue;
        }
      }
      p.mainHand.push(c);
    }
    hooks.syncUnoCalledFlag(p);
    const enemy = state.players.find((x: B1Player) => !x.eliminated && hooks.isEnemy(cur, x.seat) && x.mainHand.length > 0);
    if (enemy) {
      const drop = enemy.mainHand.pop()!;
      state.mainDiscard.push(drop);
      hooks.syncUnoCalledFlag(enemy);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·周妃【箜声/良姻】收回 ${pile.length} 张牌（装备 ${equipCount} 件），令 ${hooks.seatShort(enemy.seat)}军弃 1 张！`);
    }
  }
  if (hooks.hasGeneral(state, p, 'yuanshu')) {
    const dmg = getSkillFlag<number>(p, 'damageDealtThisTurn', 0);
    if (dmg === 0) {
      hooks.drawMainCards(state, cur, 1);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·袁术【庸肆】本回合未造成棋损，额外摸 1 张！`);
    } else if (dmg >= 2) {
      setSkillFlag(p, 'yuanshuLimitMinus', true);
    }
  }
  if (hooks.hasGeneral(state, p, 'shengliubei')) {
    const enemy = state.players.find((x: B1Player) => !x.eliminated && hooks.isEnemy(cur, x.seat) && !x.chained);
    if (enemy) {
      enemy.chained = true;
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军·神刘备【结营】将 ${hooks.seatShort(enemy.seat)}军横置！`);
    }
  }
  // 神甘宁【劫营】回收
  const yingOwner = getSkillFlag<number | undefined>(p, 'yingOwnerSeat', undefined);
  if (markerCount(p, '营') > 0 && yingOwner !== undefined && yingOwner !== cur) {
    const gn = state.players[yingOwner];
    if (gn && !gn.eliminated) {
      const yingCard = popMarkerCard(p, '营');
      if (yingCard) addMarkerCard(gn, '营', yingCard);
      const takeCount = Math.min(3, p.mainHand.length);
      if (takeCount > 0) {
        const stolen = p.mainHand.splice(0, takeCount);
        gn.mainHand.push(...stolen);
        hooks.syncUnoCalledFlag(p);
        hooks.syncUnoCalledFlag(gn);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(yingOwner)}军·神甘宁【劫营】收回「营」并夺取 ${hooks.seatShort(cur)}军 ${takeCount} 张手牌！`);
      }
      setSkillFlag(p, 'yingOwnerSeat', undefined);
    }
  }
  // 神司马懿【连破】额外回合（禁止无限套娃）
  if (
    hooks.hasGeneral(state, p, 'shengsimayi') &&
    getSkillFlag<boolean>(p, 'killedEnemyPieceThisTurn', false) &&
    !getSkillFlag<boolean>(p, 'isExtraTurn', false)
  ) {
    p.extraTurnsQueued = (p.extraTurnsQueued ?? 0) + 1;
    hooks.addLog(state, 'general', `👑⚡ ${hooks.seatShort(cur)}军·神司马懿【连破】击杀过敌子，获得 1 个额外回合！`);
  }
  onTurnEndExpansion(state, cur, hooks);
}

export function onPieceLostBatch1<S extends B1State<any>>(
  state: S,
  owner: B1Player,
  killerSeat: number | undefined,
  hooks: B1Hooks<S>
): void {
  if (!state.enableGenerals || owner.eliminated) return;
  const killer = killerSeat !== undefined && killerSeat !== owner.seat ? state.players[killerSeat] : undefined;

  if (killer && !killer.eliminated) {
    setSkillFlag(killer, 'killedEnemyPieceThisTurn', true);
    setSkillFlag(killer, 'damageDealtThisTurn', getSkillFlag<number>(killer, 'damageDealtThisTurn', 0) + 1);
    if (hooks.hasGeneral(state, killer, 'shenglvbu')) {
      addMarkerCard(killer, '暴怒', makeVirtualMarker(state, '暴怒', 'spade'));
    }
    if (hooks.hasGeneral(state, killer, 'shengluxun')) {
      addMarkerCard(killer, '军略', makeVirtualMarker(state, '军略', 'spade'));
    }
    if (hooks.hasGeneral(state, killer, 'guanqiujian') && killer.mainHand.length > 0 && killer.mainHand.length < owner.mainHand.length && owner.mainHand.length > 0) {
      const taken = owner.mainHand.pop()!;
      addMarkerCard(killer, '荣', taken);
      hooks.syncUnoCalledFlag(owner);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(killer.seat)}军·毌丘俭【征荣】获得 1 枚「荣」（当前 ${markerCount(killer, '荣')}）！`);
    }
  }

  // 夏侯惇【刚烈】
  if (hooks.hasGeneral(state, owner, 'xiahoudun') && killer && !killer.eliminated) {
    const jc = hooks.drawTopJudgeCard(state);
    if (jc && jc.suit !== 'heart') {
      if (killer.mainHand.length >= 2) {
        const dropped = killer.mainHand.splice(0, 2);
        state.mainDiscard.push(...dropped);
        hooks.syncUnoCalledFlag(killer);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(owner.seat)}军·夏侯惇【刚烈】判定非红桃(${hooks.formatCard(jc)})，令 ${hooks.seatShort(killer.seat)}军弃置 2 张手牌！`);
      } else if (hooks.getTrickEligibleTargets(state.board, killer.seat).length > 0) {
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(owner.seat)}军·夏侯惇【刚烈】判定非红桃，打击 ${hooks.seatShort(killer.seat)}军！`);
        hooks.inflictPieceLoss(state, killer.seat, owner.seat, 1, undefined, true, '夏侯惇·刚烈');
      }
    }
  }
  // 蒯良蒯越【审时·阴】
  if (hooks.hasGeneral(state, owner, 'kuailiangkuaiyue') && getConversion(owner, 'shenshi') === 'yin') {
    const need = Math.max(0, 4 - owner.mainHand.length);
    if (need > 0) hooks.drawMainCards(state, owner.seat, need);
    flipConversion(owner, 'shenshi');
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(owner.seat)}军·蒯良蒯越【审时·阴】摸至 4 张牌，转为阳！`);
  }
  // 神关羽【武魂】梦魇标记
  if (hooks.hasGeneral(state, owner, 'shengguanyu') && killer && !killer.eliminated) {
    addMarkerCard(killer, '梦魇', makeVirtualMarker(state, '梦魇', 'spade'));
  }
  // 神曹操【归心】
  if (hooks.hasGeneral(state, owner, 'shengcaocao') && !getSkillFlag<boolean>(owner, 'guixinUsed', false)) {
    setSkillFlag(owner, 'guixinUsed', true);
    let stole = 0;
    for (const pl of state.players) {
      if (pl.eliminated || pl.seat === owner.seat || pl.mainHand.length === 0) continue;
      const idx = Math.floor(hooks.randNext(state) * pl.mainHand.length);
      const card = pl.mainHand.splice(idx, 1)[0];
      owner.mainHand.push(card);
      hooks.syncUnoCalledFlag(pl);
      stole++;
    }
    if (stole > 0) {
      hooks.syncUnoCalledFlag(owner);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(owner.seat)}军·神曹操【归心】夺取全场共 ${stole} 张手牌并翻面！`);
      flipPlayerOverB1(state, owner.seat, '神曹操·归心', hooks);
    }
  }
  // 神吕布【狂暴】/ 神司马懿【忍戒】/ 神陆逊【军略】
  if (hooks.hasGeneral(state, owner, 'shenglvbu')) addMarkerCard(owner, '暴怒', makeVirtualMarker(state, '暴怒', 'spade'));
  if (hooks.hasGeneral(state, owner, 'shengsimayi')) addMarkerCard(owner, '忍', makeVirtualMarker(state, '忍', 'spade'));
  if (hooks.hasGeneral(state, owner, 'shengluxun')) addMarkerCard(owner, '军略', makeVirtualMarker(state, '军略', 'spade'));
  onPieceLostExpansion(state, owner, killerSeat, hooks);
}

export function onDiscardPhaseBatch1<S extends B1State<any>>(
  state: S,
  p: B1Player,
  droppedCards: SgsCard[],
  hooks: B1Hooks<S>
): void {
  if (!state.enableGenerals || droppedCards.length === 0) return;
  if (hooks.hasGeneral(state, p, 'shengsimayi')) {
    for (const c of droppedCards) addMarkerCard(p, '忍', c);
    hooks.addLog(state, 'general', `👑 ${hooks.seatShort(p.seat)}军·神司马懿【忍戒】弃牌获 ${droppedCards.length} 枚「忍」！`);
  }
  if (hooks.hasGeneral(state, p, 'shengzhouyu') && droppedCards.length >= 2) {
    if (p.fallenPieces.length > 0 && hooks.requestOrReviveFallenPiece(state, p.seat, p.seat, '神周瑜·琴音')) {
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(p.seat)}军·神周瑜【琴音】弃牌 ≥2，复活 1 枚棋子！`);
    } else {
      for (const ep of state.players) {
        if (ep.eliminated || !hooks.isEnemy(p.seat, ep.seat)) continue;
        if (hooks.getTrickEligibleTargets(state.board, ep.seat).length > 0) {
          hooks.inflictPieceLoss(state, ep.seat, p.seat, 1, undefined, true, '神周瑜·琴音');
        }
      }
    }
  }
  if (hooks.hasGeneral(state, p, 'yuanshu')) {
    const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== p.seat && !hooks.isEnemy(p.seat, x.seat));
    if (ally) {
      let moved = 0;
      for (const c of droppedCards) {
        const idx = state.mainDiscard.findIndex((d: SgsCard) => d.id === c.id);
        if (idx !== -1) {
          const [taken] = state.mainDiscard.splice(idx, 1);
          ally.mainHand.push(taken);
          moved++;
        }
      }
      if (moved > 0) {
        hooks.syncUnoCalledFlag(ally);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(p.seat)}军·袁术【伪帝】将弃置的 ${moved} 张牌交给队友 ${hooks.seatShort(ally.seat)}军！`);
      }
    }
  }
}

export function tryLujiNegatePieceLoss<S extends B1State<any>>(
  state: S,
  target: B1Player,
  hooks: B1Hooks<S>
): boolean {
  if (!state.enableGenerals || target.eliminated) return false;
  if (markerCount(target, '橘') > 0) {
    popMarkerCard(target, '橘');
    hooks.addLog(state, 'general', `🍊 ${hooks.seatShort(target.seat)}军消耗 1 枚「橘」抵消了本次棋子损失（剩余 ${markerCount(target, '橘')}）！`);
    return true;
  }
  return false;
}

export function tryShengzhugeliangDawu<S extends B1State<any>>(
  state: S,
  target: B1Player,
  element: 'fire' | 'thunder' | undefined,
  hooks: B1Hooks<S>
): boolean {
  if (element !== 'thunder' && getSkillFlag<boolean>(target, 'dawuProtected', false)) {
    setSkillFlag(target, 'dawuProtected', false);
    hooks.addLog(state, 'general', `🌫 ${hooks.seatShort(target.seat)}军·神诸葛亮【大雾】防止了此次非雷电棋损！`);
    return true;
  }
  return false;
}

export function onShengguanyuFlagDead<S extends B1State<any>>(
  state: S,
  dyingSeat: number,
  hooks: B1Hooks<S>
): void {
  const dying = state.players[dyingSeat];
  if (!dying || !hooks.hasGeneral(state, dying, 'shengguanyu')) return;
  const enemies = state.players.filter((x: B1Player) => !x.eliminated && hooks.isEnemy(dyingSeat, x.seat) && markerCount(x, '梦魇') > 0);
  if (enemies.length === 0) return;
  enemies.sort((a: B1Player, b: B1Player) => markerCount(b, '梦魇') - markerCount(a, '梦魇'));
  const target = enemies[0];
  const jc = hooks.drawTopJudgeCard(state);
  if (jc && jc.name !== '桃' && jc.name !== '桃园结义') {
    hooks.addLog(state, 'general', `👑💀 神关羽【武魂】复仇！${hooks.seatShort(target.seat)}军判定 ${hooks.formatCard(jc)} 非桃，承受 3 次武魂索命打击！`);
    hooks.inflictPieceLoss(state, target.seat, dyingSeat, 3, undefined, true, '神关羽·武魂', true);
  }
}

// ===== Batch 1 Active General Skills Execution =====
export function executeBatch1GeneralSkill<S extends B1State<any>>(
  state: S,
  p: B1Player,
  skill: GeneralSkillId,
  cardIds: string[] | undefined,
  targetSeat: number | undefined,
  secondTargetSeat: number | undefined,
  usedSet: string[],
  hooks: B1Hooks<S>
): 'handled' | 'not_batch1' | 'rejected' {
  const seat = p.seat;
  // 神张辽【夺锐】沉默校验
  if (getSkillFlag<number>(p, 'duoruiSilencedUntilTurn', -1) > state.turn) {
    hooks.addLog(state, 'general', `🚫 ${hooks.seatShort(seat)}军主动技能被【夺锐】封印中！`);
    return 'rejected';
  }
  const validEnemy = (s?: number): number | undefined => {
    if (s !== undefined && s !== seat && hooks.isEnemy(seat, s) && state.players[s] && !state.players[s].eliminated) return s;
    return state.players.find((x: B1Player) => !x.eliminated && hooks.isEnemy(seat, x.seat))?.seat;
  };
  const enemySeat = validEnemy(targetSeat);
  const markUsed = () => {
    p.usedSkillThisTurn = true;
    p.usedSkillsThisTurn = [...usedSet, skill];
  };

  switch (skill) {
    // ----- 标准补全 -----
    case 'luoyi': {
      if (!hooks.hasGeneral(state, p, 'xuchu') || p.mainHand.length === 0) return 'rejected';
      const cid = cardIds?.[0] ?? p.mainHand[0].id;
      const drop = hooks.removeCardFromHand(p, cid);
      if (!drop) return 'rejected';
      state.mainDiscard.push(drop);
      p.turnCombatBonus = (p.turnCombatBonus ?? 0) + 1;
      state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 1;
      setSkillFlag(p, 'luoyiActive', true);
      markUsed();
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·许褚【裸衣】弃 ${hooks.formatCard(drop)}，本回合战力 +1 且 +1 免费【杀】！`);
      return 'handled';
    }
    case 'qixi': {
      if (!hooks.hasGeneral(state, p, 'ganning') || enemySeat === undefined) return 'rejected';
      const qCount = getSkillFlag<number>(p, 'qixiCount', 0);
      if (qCount >= 2) return 'rejected';
      const black = cardIds?.[0] ? p.mainHand.find((c: SgsCard) => c.id === cardIds[0]) : p.mainHand.find(isBlackCardB1);
      if (!black || !isBlackCardB1(black)) return 'rejected';
      hooks.removeCardFromHand(p, black.id);
      state.mainDiscard.push(black);
      setSkillFlag(p, 'qixiCount', qCount + 1);
      p.usedSkillThisTurn = true;
      if (qCount + 1 >= 2) p.usedSkillsThisTurn = [...usedSet, skill];
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·甘宁【奇袭】以 ${hooks.formatCard(black)} 当【过河拆桥】！`);
      hooks.executeSingleTargetTrick(state, seat, enemySeat, { ...black, name: '过河拆桥', category: 'trick' }, false);
      return 'handled';
    }
    case 'kurou': {
      if (!hooks.hasGeneral(state, p, 'huanggai')) return 'rejected';
      return requestOrSacrificeOwnPiece(state, seat, 1, '黄盖·苦肉', { type: 'kurou' }, hooks) ? 'handled' : 'rejected';
    }
    case 'fanjian': {
      if (!hooks.hasGeneral(state, p, 'zhouyu') || enemySeat === undefined || p.mainHand.length === 0) return 'rejected';
      const cid = cardIds?.[0] ?? p.mainHand[0].id;
      const given = hooks.removeCardFromHand(p, cid);
      if (!given) return 'rejected';
      const ep = state.players[enemySeat];
      ep.mainHand.push(given);
      hooks.syncUnoCalledFlag(ep);
      markUsed();
      const suits: SgsCard['suit'][] = ['spade', 'heart', 'club', 'diamond'];
      const guess = suits[Math.floor(hooks.randNext(state) * 4)];
      const guessHit = guess === given.suit;
      const suitZh: Record<string, string> = { spade: '黑桃', heart: '红桃', club: '梅花', diamond: '方片' };
      hooks.emitEffect(state, 'card_clash', seat, enemySeat, `周瑜·反间`, {
        subTitle: '周瑜·反间',
        outcomeText: guessHit
          ? `${hooks.seatShort(enemySeat)}军 猜中【${suitZh[guess] ?? guess}】获牌`
          : `${hooks.seatShort(enemySeat)}军 猜错（猜${suitZh[guess] ?? guess}）失 1 子！`,
        cards: [cardToEffectMini(`${hooks.seatShort(seat)}军赠`, given, !guessHit)],
      });
      if (!guessHit && hooks.getTrickEligibleTargets(state.board, enemySeat).length > 0) {
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·周瑜【反间】成功！${hooks.seatShort(enemySeat)}军猜错花色，失 1 枚营外棋子！`);
        hooks.inflictPieceLoss(state, enemySeat, seat, 1, undefined, true, '周瑜·反间');
      } else {
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·周瑜【反间】：${hooks.seatShort(enemySeat)}军猜中花色并获得该牌`);
      }
      return 'handled';
    }
    case 'guose': {
      if (!hooks.hasGeneral(state, p, 'daqiao') || enemySeat === undefined) return 'rejected';
      const ep = state.players[enemySeat];
      if (hooks.hasGeneral(state, ep, 'luxun') || hooks.hasGeneral(state, ep, 'lukang') || ep.abolishedJudgeZone) return 'rejected';
      if (ep.delayTricks.some((d: SgsCard) => d.name === '乐不思蜀')) return 'rejected';
      const dia = cardIds?.[0] ? p.mainHand.find((c: SgsCard) => c.id === cardIds[0]) : p.mainHand.find((c: SgsCard) => c.suit === 'diamond');
      if (!dia || dia.suit !== 'diamond') return 'rejected';
      hooks.removeCardFromHand(p, dia.id);
      ep.delayTricks.push({ ...dia, name: '乐不思蜀', category: 'delay', description: '大乔国色转化乐不思蜀' });
      markUsed();
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·大乔【国色】以 ${hooks.formatCard(dia)} 贴置【乐不思蜀】予 ${hooks.seatShort(enemySeat)}军！`);
      return 'handled';
    }
    case 'jieyin': {
      if (!hooks.hasGeneral(state, p, 'sunshangxiang') || p.mainHand.length < 2) return 'rejected';
      const picks = (cardIds && cardIds.length >= 2 ? cardIds.slice(0, 2) : [p.mainHand[0].id, p.mainHand[1].id]);
      for (const id of picks) {
        const c = hooks.removeCardFromHand(p, id);
        if (c) state.mainDiscard.push(c);
      }
      markUsed();
      const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== seat && !hooks.isEnemy(seat, x.seat));
      hooks.requestOrReviveFallenPiece(state, seat, seat, '孙尚香·结姻');
      if (ally && ally.fallenPieces.length > 0 && !state.pendingPrompt) {
        hooks.requestOrReviveFallenPiece(state, seat, ally.seat, '孙尚香·结姻');
      }
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·孙尚香【结姻】弃 2 张牌复活己方棋子！`);
      return 'handled';
    }
    case 'qingnang': {
      if (!hooks.hasGeneral(state, p, 'huatuo') || p.mainHand.length < 1) return 'rejected';
      const cid = cardIds?.[0] ?? p.mainHand[0].id;
      const drop = hooks.removeCardFromHand(p, cid);
      if (!drop) return 'rejected';
      state.mainDiscard.push(drop);
      const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== seat && !hooks.isEnemy(seat, x.seat) && x.fallenPieces.length > 0);
      const revTarget = p.fallenPieces.length > 0 ? seat : (ally?.seat ?? seat);
      markUsed();
      hooks.requestOrReviveFallenPiece(state, seat, revTarget, '华佗·青囊');
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·华佗【青囊】弃 ${hooks.formatCard(drop)} 为 ${hooks.seatShort(revTarget)}军疗伤复活！`);
      return 'handled';
    }
    case 'lijian': {
      // 貂蝉【离间】：允许指定自己作为目标（1v1 & 2v2 均可用！）
      if (!hooks.hasGeneral(state, p, 'diaochan') || p.mainHand.length < 1) return 'rejected';
      const cid = cardIds?.[0] ?? p.mainHand[0].id;
      const drop = hooks.removeCardFromHand(p, cid);
      if (!drop) return 'rejected';
      state.mainDiscard.push(drop);
      const liveOthers = state.players.filter((x: B1Player) => !x.eliminated && x.seat !== seat);
      if (liveOthers.length === 0) return 'rejected';
      const t1 = targetSeat !== undefined && state.players[targetSeat] && !state.players[targetSeat].eliminated ? targetSeat : seat;
      const t2Candidates = state.players.filter((x: B1Player) => !x.eliminated && x.seat !== t1);
      const t2 = secondTargetSeat !== undefined && secondTargetSeat !== t1 && state.players[secondTargetSeat] && !state.players[secondTargetSeat].eliminated
        ? secondTargetSeat
        : (t2Candidates.find((x: B1Player) => hooks.isEnemy(seat, x.seat))?.seat ?? t2Candidates[0].seat);
      markUsed();
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·貂蝉【离间】弃 ${hooks.formatCard(drop)}，令 ${hooks.seatShort(t1)}军 与 ${hooks.seatShort(t2)}军【决斗】！`);
      hooks.executeSingleTargetTrick(state, t1, t2, {
        id: `lj_${state.nextLogId++}`,
        name: '决斗',
        suit: drop.suit,
        rank: drop.rank,
        category: 'trick',
        unoColor: 'wild',
        description: '貂蝉离间决斗',
      }, false);
      return 'handled';
    }
    case 'jijiang': {
      // 刘备【主公技·激将】2v2队友联动
      if (!hooks.hasGeneral(state, p, 'liubei')) return 'rejected';
      const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== seat && !hooks.isEnemy(seat, x.seat));
      if (!ally) return 'rejected';
      const shaIdx = ally.mainHand.findIndex((c: SgsCard) => c.name === '杀' || c.name === '火杀' || c.name === '雷杀');
      if (shaIdx === -1) return 'rejected';
      const [sha] = ally.mainHand.splice(shaIdx, 1);
      state.mainDiscard.push(sha);
      hooks.syncUnoCalledFlag(ally);
      state.turnFlags.extraMovesRemaining += 1;
      state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 1;
      markUsed();
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·刘备【护驾/激将】获队友 ${hooks.seatShort(ally.seat)}军献出 ${hooks.formatCard(sha)}，获 +1 移动与 +1 免费杀！`);
      return 'handled';
    }

    // ----- 阴包 -----
    case 'shenshi': {
      if (!hooks.hasGeneral(state, p, 'kuailiangkuaiyue') || getConversion(p, 'shenshi') !== 'yang' || p.mainHand.length < 1) return 'rejected';
      const enemies = state.players.filter((x: B1Player) => !x.eliminated && hooks.isEnemy(seat, x.seat));
      if (enemies.length === 0) return 'rejected';
      const richest = enemies.sort((a: B1Player, b: B1Player) => b.mainHand.length - a.mainHand.length)[0];
      const cid = cardIds?.[0] ?? p.mainHand[0].id;
      const given = hooks.removeCardFromHand(p, cid);
      if (!given) return 'rejected';
      richest.mainHand.push(given);
      hooks.syncUnoCalledFlag(richest);
      flipConversion(p, 'shenshi');
      markUsed();
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·蒯良蒯越【审时·阳】交给 ${hooks.seatShort(richest.seat)}军 1 牌并打击其 1 子，转为阴！`);
      hooks.inflictPieceLoss(state, richest.seat, seat, 1, undefined, true, '蒯良蒯越·审时');
      return 'handled';
    }
    case 'feijun': {
      if (!hooks.hasGeneral(state, p, 'wangping') || enemySeat === undefined || p.mainHand.length < 1) return 'rejected';
      const drop = hooks.removeCardFromHand(p, cardIds?.[0] ?? p.mainHand[0].id);
      if (!drop) return 'rejected';
      state.mainDiscard.push(drop);
      const ep = state.players[enemySeat];
      const hitList = getSkillFlag<number[]>(p, 'feijunTargets', []);
      const firstTime = !hitList.includes(enemySeat);
      if (firstTime) setSkillFlag(p, 'feijunTargets', [...hitList, enemySeat]);
      markUsed();
      if (ep.mainHand.length > p.mainHand.length) {
        const stolen = ep.mainHand.pop()!;
        p.mainHand.push(stolen);
        hooks.syncUnoCalledFlag(ep);
        hooks.syncUnoCalledFlag(p);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·王平【飞军】从 ${hooks.seatShort(enemySeat)}军夺得 ${hooks.formatCard(stolen)}！`);
      } else {
        const eqSlot = ALL_EQUIP_SLOTS.find((s) => ep.equipment[s]);
        if (eqSlot && ep.equipment[eqSlot]) {
          const eq = ep.equipment[eqSlot]!;
          ep.equipment[eqSlot] = null;
          state.mainDiscard.push(eq);
          onEquipmentLostB1(state, ep, eq, hooks);
          hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·王平【飞军】弃置 ${hooks.seatShort(enemySeat)}军装备【${eq.name}】！`);
        }
      }
      if (firstTime) {
        hooks.drawMainCards(state, seat, 2);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·王平【兵略】首次飞军该目标，额外摸 2 张！`);
      }
      return 'handled';
    }
    case 'yili': {
      if (!hooks.hasGeneral(state, p, 'luji')) return 'rejected';
      markUsed();
      if (markerCount(p, '橘') > 0) {
        popMarkerCard(p, '橘');
        const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== seat && !hooks.isEnemy(seat, x.seat));
        if (ally) {
          addMarkerCard(ally, '橘', makeVirtualMarker(state, '橘', 'heart'));
          hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陆绩【遗礼】弃 1「橘」赠予队友 ${hooks.seatShort(ally.seat)}军！`);
        } else {
          hooks.drawMainCards(state, seat, 2);
          hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陆绩【遗礼】弃 1「橘」摸 2 张！`);
        }
        return 'handled';
      }
      return requestOrSacrificeOwnPiece(state, seat, 1, '陆绩·遗礼', { type: 'yili' }, hooks) ? 'handled' : 'rejected';
    }
    case 'chenglue': {
      if (!hooks.hasGeneral(state, p, 'xuyou')) return 'rejected';
      const st = getConversion(p, 'chenglue');
      if (st === 'yang') {
        hooks.drawMainCards(state, seat, 1);
        const disc = p.mainHand.splice(0, Math.min(2, p.mainHand.length));
        state.mainDiscard.push(...disc);
        hooks.syncUnoCalledFlag(p);
      } else {
        hooks.drawMainCards(state, seat, 2);
        const disc = p.mainHand.splice(0, Math.min(1, p.mainHand.length));
        state.mainDiscard.push(...disc);
        hooks.syncUnoCalledFlag(p);
      }
      flipConversion(p, 'chenglue');
      state.turnFlags.extraMovesRemaining += 1;
      state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 1;
      markUsed();
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·许攸【成略·${st === 'yang' ? '阳' : '阴'}】获 +1 移动与 +1 免费【杀】！`);
      return 'handled';
    }
    case 'zhenliang': {
      if (!hooks.hasGeneral(state, p, 'luzhi') || enemySeat === undefined || getConversion(p, 'zhenliang') !== 'yang' || p.mainHand.length < 1) return 'rejected';
      const renCard = p.markerPiles?.['任']?.[0];
      const needRed = renCard ? isRedCardB1(renCard) : true;
      const match = cardIds?.[0] ? p.mainHand.find((c: SgsCard) => c.id === cardIds[0]) : p.mainHand.find((c: SgsCard) => (needRed ? isRedCardB1(c) : isBlackCardB1(c)));
      if (!match) return 'rejected';
      hooks.removeCardFromHand(p, match.id);
      state.mainDiscard.push(match);
      flipConversion(p, 'zhenliang');
      markUsed();
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·卢植【贞良·阳】弃 ${hooks.formatCard(match)} 打击 ${hooks.seatShort(enemySeat)}军，转为阴！`);
      hooks.inflictPieceLoss(state, enemySeat, seat, 1, undefined, true, '卢植·贞良');
      return 'handled';
    }

    // ----- 雷包 -----
    case 'qingce': {
      if (!hooks.hasGeneral(state, p, 'guanqiujian') || !hasAwakenedB1(p, 'hongju') || enemySeat === undefined) return 'rejected';
      const rong = popMarkerCard(p, '荣');
      if (!rong) return 'rejected';
      state.mainDiscard.push(rong);
      const ep = state.players[enemySeat];
      if (ep.mainHand.length > 0) {
        hooks.applyTrickZonePick(state, seat, enemySeat, '过河拆桥', 'hand');
      } else {
        const eqSlot = ALL_EQUIP_SLOTS.find((s) => ep.equipment[s]);
        if (eqSlot) hooks.applyTrickZonePick(state, seat, enemySeat, '过河拆桥', eqSlot);
      }
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·毌丘俭【清侧】移去 1「荣」拆置敌牌！`);
      return 'handled';
    }
    case 'wanglie': {
      if (!hooks.hasGeneral(state, p, 'chendao')) return 'rejected';
      p.turnCombatBonus = (p.turnCombatBonus ?? 0) + 1;
      setSkillFlag(p, 'wanglieActive', true);
      markUsed();
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陈到【往烈】本回合战力 +1，下次进攻不可被响应！`);
      return 'handled';
    }
    case 'zuilun': {
      if (!hooks.hasGeneral(state, p, 'zhugezhan') || enemySeat === undefined) return 'rejected';
      const ep = state.players[enemySeat];
      if (ep.mainHand.length > 0) {
        const stolen = ep.mainHand.pop()!;
        p.mainHand.push(stolen);
        hooks.syncUnoCalledFlag(p);
        hooks.syncUnoCalledFlag(ep);
        hooks.drawMainCards(state, enemySeat, 1);
        markUsed();
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·诸葛瞻【罪论】夺取 ${hooks.seatShort(enemySeat)}军 1 张手牌并令其摸 1 张！`);
        return 'handled';
      }
      return 'rejected';
    }
    case 'jueyan': {
      if (!hooks.hasGeneral(state, p, 'lukang')) return 'rejected';
      const nextSlot = ALL_EQUIP_SLOTS.find((s) => !isEquipSlotAbolished(p, s));
      if (!nextSlot) return 'rejected';
      abolishEquipSlot(state, p, nextSlot, hooks);
      markUsed();
      if (nextSlot === 'weapon') {
        state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 2;
        state.turnFlags.extraMovesRemaining += 1;
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陆抗【决堰·武器】+2 免费杀、+1 移动！`);
      } else if (nextSlot === 'armor') {
        hooks.drawMainCards(state, seat, 3);
        setSkillFlag(p, 'jueyanArmorBonus', true);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陆抗【决堰·防具】摸 3 张且本回合上限 +3！`);
      } else {
        p.turnCombatBonus = (p.turnCombatBonus ?? 0) + 2;
        setSkillFlag(p, 'jueyanJizhi', true);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陆抗【决堰·坐骑】本回合战力 +2！`);
      }
      return 'handled';
    }
    case 'huairou': {
      if (!hooks.hasGeneral(state, p, 'lukang') || !hasAwakenedB1(p, 'poshi')) return 'rejected';
      const eq = cardIds?.[0]
        ? p.mainHand.find((c: SgsCard) => c.id === cardIds[0])
        : p.mainHand.find((c: SgsCard) => c.category === 'weapon' || c.category === 'armor' || c.category === 'horse_plus' || c.category === 'horse_minus');
      if (!eq) return 'rejected';
      hooks.removeCardFromHand(p, eq.id);
      state.mainDiscard.push(eq);
      hooks.drawMainCards(state, seat, 1);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·陆抗【怀柔】重铸装备摸 1 张！`);
      return 'handled';
    }
    case 'kongsheng': {
      if (!hooks.hasGeneral(state, p, 'zhoufei') || p.mainHand.length < 1) return 'rejected';
      const picks = (cardIds && cardIds.length > 0 ? cardIds.slice(0, 2) : [p.mainHand[0].id]);
      let count = 0;
      for (const id of picks) {
        const c = hooks.removeCardFromHand(p, id);
        if (c) {
          addMarkerCard(p, '箜', c);
          count++;
        }
      }
      if (count === 0) return 'rejected';
      markUsed();
      hooks.drawMainCards(state, seat, 1);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·周妃【箜声/良姻】置入 ${count} 张「箜」并摸 1 张！`);
      return 'handled';
    }
    case 'xiongluan': {
      if (!hooks.hasGeneral(state, p, 'zhangxiu') || hasLimitedB1(p, 'xiongluan') || enemySeat === undefined) return 'rejected';
      markLimitedB1(p, 'xiongluan');
      for (const s of ALL_EQUIP_SLOTS) abolishEquipSlot(state, p, s, hooks);
      p.abolishedJudgeZone = true;
      state.turnFlags.extraMovesRemaining += 2;
      state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 2;
      setSkillFlag(p, 'xiongluanTarget', enemySeat);
      markUsed();
      hooks.emitEffect(state, 'duel', seat, enemySeat, `⚔ 张绣·雄乱`);
      hooks.addLog(state, 'general', `👑✨ ${hooks.seatShort(seat)}军·张绣发动【限定技·雄乱】！废除全部装备栏与判定区，锁定 ${hooks.seatShort(enemySeat)}军获 +2 杀 +2 移动！`);
      return 'handled';
    }

    // ----- 神将 -----
    case 'gongxin': {
      if (!hooks.hasGeneral(state, p, 'shenglumeng') || enemySeat === undefined) return 'rejected';
      const ep = state.players[enemySeat];
      const hIdx = ep.mainHand.findIndex((c: SgsCard) => c.suit === 'heart');
      markUsed();
      if (hIdx !== -1) {
        const previewBefore = ep.mainHand.filter((_: SgsCard, i: number) => i !== hIdx).slice(0, 3);
        const [dropped] = ep.mainHand.splice(hIdx, 1);
        state.mainDiscard.push(dropped);
        hooks.syncUnoCalledFlag(ep);
        hooks.emitEffect(state, 'card_clash', seat, enemySeat, '神吕蒙·攻心', {
          subTitle: '神吕蒙·攻心',
          outcomeText: `看破敌手并弃置红桃 ${dropped.name}！`,
          cards: [
            cardToEffectMini('弃红桃', dropped, false),
            ...previewBefore.map((c: SgsCard) => cardToEffectMini(`${hooks.seatShort(enemySeat)}军`, c)),
          ],
        });
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神吕蒙【攻心】弃置 ${hooks.seatShort(enemySeat)}军红桃 ${hooks.formatCard(dropped)}！`);
      } else if (ep.mainHand.length > 0) {
        const top = ep.mainHand.pop()!;
        const previewRest = ep.mainHand.slice(0, 3);
        state.mainDeck.push(top);
        hooks.syncUnoCalledFlag(ep);
        hooks.emitEffect(state, 'card_clash', seat, enemySeat, '神吕蒙·攻心', {
          subTitle: '神吕蒙·攻心',
          outcomeText: `检视敌手，将 ${top.name} 置牌堆顶`,
          cards: [
            cardToEffectMini('置堆顶', top, true),
            ...previewRest.map((c: SgsCard) => cardToEffectMini(`${hooks.seatShort(enemySeat)}军`, c)),
          ],
        });
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神吕蒙【攻心】将 ${hooks.seatShort(enemySeat)}军 1 张牌控至牌堆顶！`);
      } else {
        hooks.emitEffect(state, 'card_clash', seat, enemySeat, '神吕蒙·攻心', {
          subTitle: '神吕蒙·攻心',
          outcomeText: `${hooks.seatShort(enemySeat)}军当前无手牌`,
        });
      }
      return 'handled';
    }
    case 'yeyan': {
      if (!hooks.hasGeneral(state, p, 'shengzhouyu') || hasLimitedB1(p, 'yeyan') || enemySeat === undefined) return 'rejected';
      const suits = new Map<string, SgsCard>();
      for (const c of p.mainHand) {
        if (!suits.has(c.suit) && c.suit !== 'joker') suits.set(c.suit, c);
      }
      markLimitedB1(p, 'yeyan');
      markUsed();
      if (suits.size >= 4 && getOwnSacrificeEligibleNodes(state.board, seat).length >= 2) {
        const dropped: SgsCard[] = [];
        let k = 0;
        for (const c of suits.values()) {
          if (k++ >= 4) break;
          hooks.removeCardFromHand(p, c.id);
          state.mainDiscard.push(c);
          dropped.push(c);
        }
        hooks.addLog(state, 'general', `👑🔥 ${hooks.seatShort(seat)}军·神周瑜发动【大业炎】弃 4 花色并自损 2 枚棋子！`);
        requestOrSacrificeOwnPiece(state, seat, 2, '神周瑜·业炎', { type: 'yeyan_big', targetSeat: enemySeat }, hooks);
      } else {
        hooks.emitEffect(state, 'fire_sha', seat, enemySeat, `🔥 神周瑜·业炎`);
        hooks.addLog(state, 'general', `👑🔥 ${hooks.seatShort(seat)}军·神周瑜发动【限定技·业炎】造成 2 次火焰打击！`);
        hooks.inflictPieceLoss(state, enemySeat, seat, 2, 'fire', true, '神周瑜·业炎');
      }
      return 'handled';
    }
    case 'qixing': {
      if (!hooks.hasGeneral(state, p, 'shengzhugeliang') || markerCount(p, '星') === 0 || p.mainHand.length === 0) return 'rejected';
      const count = Math.min(cardIds && cardIds.length > 0 ? cardIds.length : 1, markerCount(p, '星'), p.mainHand.length);
      const fromHand: SgsCard[] = [];
      const fromStar: SgsCard[] = [];
      for (let i = 0; i < count; i++) {
        const cid = cardIds?.[i] ?? p.mainHand[0].id;
        const hc = hooks.removeCardFromHand(p, cid);
        const sc = popMarkerCard(p, '星');
        if (hc && sc) {
          fromHand.push(hc);
          fromStar.push(sc);
        }
      }
      for (const c of fromHand) addMarkerCard(p, '星', c);
      p.mainHand.push(...fromStar);
      hooks.syncUnoCalledFlag(p);
      markUsed();
      hooks.emitEffect(state, 'card_clash', seat, seat, '神诸葛亮·七星', {
        subTitle: '神诸葛亮·七星',
        outcomeText: `互换 ${fromStar.length} 张星牌`,
        cards: fromStar.slice(0, 4).map((c) => cardToEffectMini('星牌', c, true)),
      });
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神诸葛亮【七星】互换了 ${fromStar.length} 张星牌！`);
      return 'handled';
    }
    case 'kuangfeng': {
      if (!hooks.hasGeneral(state, p, 'shengzhugeliang') || enemySeat === undefined || markerCount(p, '星') === 0) return 'rejected';
      const sc = popMarkerCard(p, '星');
      if (!sc) return 'rejected';
      state.mainDiscard.push(sc);
      setSkillFlag(state.players[enemySeat], 'kuangfengMarked', true);
      markUsed();
      hooks.emitEffect(state, 'card_clash', seat, enemySeat, '神诸葛亮·狂风', {
        subTitle: '神诸葛亮·狂风',
        outcomeText: `${hooks.seatShort(enemySeat)}军 火焰易伤`,
        cards: [cardToEffectMini('星', sc, true)],
      });
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神诸葛亮【狂风】移 1「星」，标记 ${hooks.seatShort(enemySeat)}军火焰易伤！`);
      return 'handled';
    }
    case 'dawu': {
      if (!hooks.hasGeneral(state, p, 'shengzhugeliang') || markerCount(p, '星') === 0) return 'rejected';
      const sc = popMarkerCard(p, '星');
      if (!sc) return 'rejected';
      state.mainDiscard.push(sc);
      setSkillFlag(p, 'dawuProtected', true);
      markUsed();
      hooks.emitEffect(state, 'card_clash', seat, seat, '神诸葛亮·大雾', {
        subTitle: '神诸葛亮·大雾',
        outcomeText: '免疫下次非雷电棋损',
        cards: [cardToEffectMini('星', sc, true)],
      });
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神诸葛亮【大雾】移 1「星」，免疫下次非雷电棋损！`);
      return 'handled';
    }
    case 'wuqian': {
      if (!hooks.hasGeneral(state, p, 'shenglvbu') || markerCount(p, '暴怒') < 2) return 'rejected';
      popMarkerCard(p, '暴怒');
      popMarkerCard(p, '暴怒');
      setSkillFlag(p, 'wuqianActive', true);
      markUsed();
      hooks.emitEffect(state, 'duel', seat, seat, `🔥 神吕布·无前`);
      hooks.addLog(state, 'general', `👑🔥 ${hooks.seatShort(seat)}军·神吕布【无前】耗 2「暴怒」，本回合获【无双】且无视防具！`);
      return 'handled';
    }
    case 'shenfen': {
      if (!hooks.hasGeneral(state, p, 'shenglvbu') || markerCount(p, '暴怒') < 6) return 'rejected';
      for (let i = 0; i < 6; i++) popMarkerCard(p, '暴怒');
      markUsed();
      hooks.emitEffect(state, 'fire_sha', seat, seat, `💀 神吕布·神愤！全敌重创`);
      hooks.addLog(state, 'general', `👑💀 ${hooks.seatShort(seat)}军·神吕布发动【神愤】！全敌方损 1 子+卸装备+弃 4 牌，随后翻面！`);
      for (const ep of state.players) {
        if (ep.eliminated || !hooks.isEnemy(seat, ep.seat)) continue;
        for (const sl of ALL_EQUIP_SLOTS) {
          const eq = ep.equipment[sl];
          if (eq) {
            ep.equipment[sl] = null;
            state.mainDiscard.push(eq);
            onEquipmentLostB1(state, ep, eq, hooks);
          }
        }
        const drop = ep.mainHand.splice(0, Math.min(4, ep.mainHand.length));
        state.mainDiscard.push(...drop);
        hooks.syncUnoCalledFlag(ep);
        if (hooks.getTrickEligibleTargets(state.board, ep.seat).length > 0) {
          hooks.inflictPieceLoss(state, ep.seat, seat, 1, undefined, true, '神吕布·神愤');
        }
      }
      flipPlayerOverB1(state, seat, '神吕布·神愤', hooks);
      return 'handled';
    }
    case 'jilue': {
      if (!hooks.hasGeneral(state, p, 'shengsimayi') || !hasAwakenedB1(p, 'baiyin') || markerCount(p, '忍') === 0) return 'rejected';
      popMarkerCard(p, '忍');
      hooks.drawMainCards(state, seat, 2);
      if (enemySeat !== undefined) flipPlayerOverB1(state, enemySeat, '神司马懿·极略放逐', hooks);
      hooks.emitEffect(state, 'card_clash', seat, enemySeat ?? seat, '神司马懿·极略', {
        subTitle: '神司马懿·极略',
        outcomeText: '耗「忍」摸 2 张并放逐敌方',
      });
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神司马懿【极略】耗 1「忍」摸 2 张并放逐敌方！`);
      return 'handled';
    }
    case 'longnu': {
      if (!hooks.hasGeneral(state, p, 'shengliubei')) return 'rejected';
      markUsed();
      if (getConversion(p, 'longnu') === 'yang') {
        return requestOrSacrificeOwnPiece(state, seat, 1, '神刘备·龙怒', { type: 'longnu' }, hooks) ? 'handled' : 'rejected';
      }
      hooks.drawMainCards(state, seat, 1);
      state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 1;
      setSkillFlag(p, 'longnuMode', 'thunder_sha');
      if (!p.conversionState) p.conversionState = {};
      p.conversionState.longnu = 'yang';
      hooks.emitEffect(state, 'thunder_sha', seat, seat, `⚡ 神刘备·龙怒(阴)`);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神刘备【龙怒·阴】摸 1 张，锦囊当雷【杀】且 +1 免费【杀】！`);
      return 'handled';
    }
    case 'cuike': {
      if (!hooks.hasGeneral(state, p, 'shengluxun') || markerCount(p, '军略') === 0 || enemySeat === undefined) return 'rejected';
      const cnt = markerCount(p, '军略');
      markUsed();
      if (cnt >= 5) {
        p.markerPiles!['军略'] = [];
        hooks.emitEffect(state, 'fire_sha', seat, enemySeat, `🔥 神陆逊·摧克群伤`);
        hooks.addLog(state, 'general', `👑🔥 ${hooks.seatShort(seat)}军·神陆逊【摧克】清光 ${cnt} 枚「军略」群伤全敌！`);
        for (const ep of state.players) {
          if (ep.eliminated || !hooks.isEnemy(seat, ep.seat)) continue;
          if (hooks.getTrickEligibleTargets(state.board, ep.seat).length > 0) {
            hooks.inflictPieceLoss(state, ep.seat, seat, 1, undefined, true, '神陆逊·摧克');
          }
        }
      } else if (cnt % 2 === 1) {
        popMarkerCard(p, '军略');
        hooks.emitEffect(state, 'sha', seat, enemySeat, `⚔ 神陆逊·摧克`);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神陆逊【摧克·奇】打击 ${hooks.seatShort(enemySeat)}军！`);
        hooks.inflictPieceLoss(state, enemySeat, seat, 1, undefined, true, '神陆逊·摧克');
      } else {
        popMarkerCard(p, '军略');
        const ep = state.players[enemySeat];
        ep.chained = true;
        if (ep.mainHand.length > 0) {
          const drop = ep.mainHand.pop()!;
          state.mainDiscard.push(drop);
          hooks.syncUnoCalledFlag(ep);
        }
        hooks.emitEffect(state, 'trick', seat, enemySeat, `🔗 神陆逊·摧克`);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神陆逊【摧克·偶】横置并弃置 ${hooks.seatShort(enemySeat)}军 1 张牌！`);
      }
      return 'handled';
    }
    case 'zhanhuo': {
      if (!hooks.hasGeneral(state, p, 'shengluxun') || hasLimitedB1(p, 'zhanhuo') || markerCount(p, '军略') === 0) return 'rejected';
      p.markerPiles!['军略'] = [];
      markLimitedB1(p, 'zhanhuo');
      markUsed();
      hooks.emitEffect(state, 'fire_sha', seat, seat, `🔥 神陆逊·绽火`);
      hooks.addLog(state, 'general', `👑🔥 ${hooks.seatShort(seat)}军·神陆逊发动【限定技·绽火】！清光「军略」灼烧所有横置敌方！`);
      for (const ep of state.players) {
        if (ep.eliminated || !hooks.isEnemy(seat, ep.seat) || !ep.chained) continue;
        for (const sl of ALL_EQUIP_SLOTS) {
          const eq = ep.equipment[sl];
          if (eq) {
            ep.equipment[sl] = null;
            state.mainDiscard.push(eq);
            onEquipmentLostB1(state, ep, eq, hooks);
          }
        }
        if (hooks.getTrickEligibleTargets(state.board, ep.seat).length > 0) {
          hooks.inflictPieceLoss(state, ep.seat, seat, 1, 'fire', true, '神陆逊·绽火');
        }
      }
      return 'handled';
    }
    case 'duorui': {
      if (!hooks.hasGeneral(state, p, 'shengzhangliao') || enemySeat === undefined) return 'rejected';
      const nextSlot = ALL_EQUIP_SLOTS.find((s) => !isEquipSlotAbolished(p, s));
      if (!nextSlot) return 'rejected';
      abolishEquipSlot(state, p, nextSlot, hooks);
      setSkillFlag(state.players[enemySeat], 'duoruiSilencedUntilTurn', state.turn + 5);
      hooks.drawMainCards(state, seat, 2);
      markUsed();
      hooks.emitEffect(state, 'card_clash', seat, enemySeat, '神张辽·夺锐', {
        subTitle: '神张辽·夺锐',
        outcomeText: '废除装备栏 · 封印敌方技能并摸 2',
      });
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神张辽【夺锐】封印 ${hooks.seatShort(enemySeat)}军主动技能并摸 2 张！`);
      return 'handled';
    }
    case 'poxi': {
      if (!hooks.hasGeneral(state, p, 'shengganning') || enemySeat === undefined) return 'rejected';
      const ep = state.players[enemySeat];
      const usedSuits = new Set<string>();
      let droppedEnemy = 0;
      let droppedSelf = 0;
      const droppedCards: Array<{ seatLabel: string; suit: string; rank: string; name: string; isRed: boolean; winner?: boolean }> = [];
      for (let i = ep.mainHand.length - 1; i >= 0 && usedSuits.size < 4; i--) {
        const c = ep.mainHand[i];
        if (!usedSuits.has(c.suit) && c.suit !== 'joker') {
          usedSuits.add(c.suit);
          ep.mainHand.splice(i, 1);
          state.mainDiscard.push(c);
          droppedCards.push(cardToEffectMini(`弃${hooks.seatShort(enemySeat)}`, c, false));
          droppedEnemy++;
        }
      }
      for (let i = p.mainHand.length - 1; i >= 0 && usedSuits.size < 4; i--) {
        const c = p.mainHand[i];
        if (!usedSuits.has(c.suit) && c.suit !== 'joker') {
          usedSuits.add(c.suit);
          p.mainHand.splice(i, 1);
          state.mainDiscard.push(c);
          droppedCards.push(cardToEffectMini('自弃', c, false));
          droppedSelf++;
        }
      }
      hooks.syncUnoCalledFlag(ep);
      hooks.syncUnoCalledFlag(p);
      markUsed();
      if (droppedSelf === 4) {
        hooks.drawMainCards(state, seat, 4);
      } else if (droppedSelf === 3 && p.fallenPieces.length > 0) {
        hooks.requestOrReviveFallenPiece(state, seat, seat, '神甘宁·魄袭');
      }
      hooks.emitEffect(state, 'card_clash', seat, enemySeat, '神甘宁·魄袭', {
        subTitle: '神甘宁·魄袭',
        outcomeText: `弃敌 ${droppedEnemy} 张 · 自弃 ${droppedSelf} 张`,
        cards: droppedCards.slice(0, 4),
      });
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神甘宁【魄袭】弃敌 ${droppedEnemy} 张 + 自弃 ${droppedSelf} 张！`);
      return 'handled';
    }
    case 'jieying': {
      if (!hooks.hasGeneral(state, p, 'shengganning') || enemySeat === undefined || markerCount(p, '营') === 0) return 'rejected';
      const ying = popMarkerCard(p, '营');
      if (!ying) return 'rejected';
      const ep = state.players[enemySeat];
      addMarkerCard(ep, '营', ying);
      setSkillFlag(ep, 'yingOwnerSeat', seat);
      markUsed();
      hooks.emitEffect(state, 'card_clash', seat, enemySeat, '神甘宁·劫营', {
        subTitle: '神甘宁·劫营',
        outcomeText: `将「营」交予 ${hooks.seatShort(enemySeat)}军`,
        cards: [cardToEffectMini('营', ying, true)],
      });
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军·神甘宁【劫营】将「营」交予 ${hooks.seatShort(enemySeat)}军，其回合结束收回并夺牌！`);
      return 'handled';
    }
    default: {
      const expRes = executeExpansionSkill(state, p, skill, cardIds, targetSeat, secondTargetSeat, usedSet, hooks);
      if (expRes === 'handled') return 'handled';
      if (expRes === 'rejected') return 'rejected';
      return 'not_batch1';
    }
  }
}

/**
 * Shared bench scoring for all 40 new Batch 1 generals so 排兵布阵 AI auto-pick evaluates all 85 generals cleanly.
 */
export function scoreBatch1BenchGeneral(gId: GeneralId, isMyTurn: boolean): number | null {
  switch (gId) {
    // 标准补全
    case 'xiahoudun': return !isMyTurn ? 80 : 48;
    case 'xuchu': return isMyTurn ? 82 : 40;
    case 'zhenji': return isMyTurn ? 88 : 82;
    case 'machao': return isMyTurn ? 88 : 42;
    case 'ganning': return isMyTurn ? 85 : 44;
    case 'huanggai': return isMyTurn ? 74 : 36;
    case 'zhouyu': return isMyTurn ? 90 : 45;
    case 'daqiao': return isMyTurn ? 82 : 68;
    case 'luxun': return 78;
    case 'sunshangxiang': return isMyTurn ? 80 : 72;
    case 'huatuo': return !isMyTurn ? 88 : 74;
    case 'lvbu': return isMyTurn ? 90 : 52;
    case 'diaochan': return isMyTurn ? 88 : 54;
    // 阴
    case 'wangji': return isMyTurn ? 90 : 48;
    case 'kuailiangkuaiyue': return 80;
    case 'wangping': return isMyTurn ? 84 : 44;
    case 'yanyan': return 78;
    case 'luji': return 88;
    case 'xuyou': return isMyTurn ? 92 : 48;
    case 'luzhi': return 80;
    // 雷
    case 'haozhao': return isMyTurn ? 82 : 52;
    case 'guanqiujian': return 80;
    case 'chendao': return isMyTurn ? 86 : 45;
    case 'zhugezhan': return !isMyTurn ? 88 : 74;
    case 'lukang': return 90;
    case 'zhoufei': return isMyTurn ? 80 : 56;
    case 'yuanshu': return isMyTurn ? 86 : 44;
    case 'zhangxiu': return isMyTurn ? 92 : 58;
    // 神
    case 'shengguanyu': return isMyTurn ? 94 : 92;
    case 'shenglumeng': return isMyTurn ? 95 : 58;
    case 'shengzhouyu': return isMyTurn ? 96 : 64;
    case 'shengzhugeliang': return 96;
    case 'shengcaocao': return !isMyTurn ? 95 : 70;
    case 'shenglvbu': return isMyTurn ? 97 : 84;
    case 'shengzhaoyun': return 96;
    case 'shengsimayi': return isMyTurn ? 96 : 90;
    case 'shengliubei': return isMyTurn ? 96 : 74;
    case 'shengluxun': return isMyTurn ? 96 : 72;
    case 'shengzhangliao': return isMyTurn ? 94 : 78;
    case 'shengganning': return isMyTurn ? 96 : 68;
    default: return scoreExpansionBenchGeneral(gId, isMyTurn);
  }
}
