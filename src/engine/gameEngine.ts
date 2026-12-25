import {
  DdzChainState,
  EffectCardMini,
  EffectKind,
  GameAction,
  GameConfig,
  GameState,
  GeneralId,
  LogCategory,
  MahjongClaimOption,
  MahjongTile,
  OpeningGeneralSession,
  OutsidePickItem,
  PendingPrompt,
  PIECE_META,
  PieceKind,
  PlayerState,
  SEAT_NAMES,
  SEAT_SHORT,
  Seat,
  SgsCard,
  SgsResponsePrompt,
  UnoActiveColor,
  getTeam,
  getTeammate,
  isEnemy,
  nextSeat,
} from './types';
import {
  createInitialBoard,
  findFlagNodeId,
  findReviveNodeId,
  getReviveEligibleNodeIds,
  getLegalMoves,
  getMissileEligibleTargets,
  getMobileNonFlagNodes,
  getMoveRetreatNode,
  getNonFlagNodes,
  getOutsideCampNonFlagNodes,
  getTrickEligibleTargets,
  hasAnyLegalMove,
  resolvePieceCombat,
  TOPOLOGY,
} from './boardTopology';
import { createMainDeck, rankLabel, suitSymbol } from './junzhengDeck';
import {
  canPlayAsUno,
  chooseBestUnoColor,
  getReversedTrickHint,
  isReversibleSingleTargetTrick,
  isUnoPlayableCard,
  UNO_COLOR_LABEL,
} from './uno';
import { analyzeCombo, canBeatCombo, findBeatingCombos, isAirplaneCombo } from './doudizhu';
import {
  chooseBestDingque,
  createMahjongWall,
  formatTile,
  formatTileKey,
  getDiscardClaims,
  getSelfActions,
  MAHJONG_INITIAL_HAND_SIZE,
  sortMahjongHand,
  SUIT_LABEL,
  tileKey,
} from './mahjong';
import { ALL_GENERAL_PACKS, GENERALS, getEnabledGeneralIds } from './generals';
import {
  B1Hooks,
  executeBatch1GeneralSkill,
  flipPlayerOverB1,
  getBatch1CombatBonus,
  getBatch1HandLimitDelta,
  getSkillFlag,
  handlePickSacrificePiece,
  handleRespondPindian,
  initBatch1GameMarkers,
  isEquipSlotAbolished,
  onDiscardPhaseBatch1,
  onDrawPhaseBatch1,
  onEquipmentLostB1,
  onPieceLostBatch1,
  onShengguanyuFlagDead,
  onTurnEndBatch1,
  onTurnStartBatch1,
  restoreOneEquipSlot,
  scoreBatch1BenchGeneral,
  setSkillFlag,
  startPindianB1,
  tryLujiNegatePieceLoss,
  tryShengzhugeliangDawu,
} from './batch1Generals';
import { SKILL_OWNER_MAP } from './generalSkillsMeta';
import {
  canExpansionCardAs,
  hasExpansionImmunity,
  isExpansionUnblockable,
  isExpansionWushuang,
  onPlayCardExpansion,
} from './expansionRunner';

// ===== Pure Deterministic RNG & Clone =====
function randNext(state: GameState): number {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 0x100000000;
}

function shuffleInPlace<T>(arr: T[], state: GameState): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(randNext(state) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

function addLog(state: GameState, category: LogCategory, text: string): void {
  state.logs.unshift({
    id: state.nextLogId++,
    turn: state.turn,
    category,
    text,
  });
  if (state.logs.length > 150) {
    state.logs.length = 150;
  }
}

function toEffectCardMini(seatLabel: string, card: SgsCard, winner?: boolean): EffectCardMini {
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
  return { seatLabel, suit: suitMap[card.suit] ?? '★', rank: rankStr, name: card.name, isRed, winner };
}

function emitEffect(
  state: GameState,
  kind: EffectKind,
  fromSeat: Seat,
  toSeat: Seat,
  label: string,
  fromNodeId?: string,
  toNodeId?: string,
  extra?: { cards?: EffectCardMini[]; subTitle?: string; outcomeText?: string }
): void {
  state.lastEffect = {
    id: state.nextLogId++,
    kind,
    fromSeat,
    toSeat,
    label,
    fromNodeId,
    toNodeId,
    ...(extra ?? {}),
    timestamp: Date.now(),
  };
}

function formatCardShort(card: SgsCard): string {
  if (card.category === 'uno') {
    const col = card.unoColor === 'wild' ? '万能' : UNO_COLOR_LABEL[card.unoColor].slice(0, 1);
    return `[${col}·${card.name}]`;
  }
  if (card.category === 'joker') return `[${card.name}]`;
  if (card.category === 'poker') return `[${suitSymbol(card.suit)}${rankLabel(card.rank)}扑克]`;
  return `[${suitSymbol(card.suit)}${rankLabel(card.rank)}·${card.name}]`;
}

// ===== SGS Base Rule Helpers (Exported for UI & AI) =====
export function hasPendingGeneral(state: GameState, player: PlayerState, id: GeneralId): boolean {
  if (!state.enableGenerals || !state.formationMode || id === 'none') return false;
  if (player.pendingGeneralId === id) return true;
  if (state.dualGenerals && player.pendingSecondaryGeneralId === id) return true;
  return false;
}

export function isPlayableUnoReverse(state: GameState, card: SgsCard): boolean {
  return (
    card.category === 'uno' &&
    card.unoAction === 'reverse' &&
    canPlayAsUno(card, state.unoTopCard, state.unoActiveColor)
  );
}

/**
 * 排兵布阵模式：当需要使用预备武将技能时立即触发更换。
 * 规则：在自己的回合外（player.seat !== state.currentSeat）每轮限触发 1 次（下个己方回合开始重置）。
 */
function activatePendingGeneralIfMatches(
  state: GameState,
  player: PlayerState,
  id: GeneralId,
  reason: string
): boolean {
  if (!hasPendingGeneral(state, player, id)) return false;
  const isOffTurn = player.seat !== state.currentSeat;
  if (isOffTurn && player.offTurnSwapUsed) return false;
  let swapped = false;
  if (player.pendingGeneralId === id) {
    player.generalId = id;
    player.pendingGeneralId = null;
    swapped = true;
  } else if (state.dualGenerals && player.pendingSecondaryGeneralId === id) {
    player.secondaryGeneralId = id;
    player.pendingSecondaryGeneralId = null;
    swapped = true;
  }
  if (!swapped) return false;
  if (isOffTurn) player.offTurnSwapUsed = true;
  player.handLimit = computeGeneralHandLimit(state, player);
  addLog(
    state,
    'general',
    `👑⚡ 【排兵布阵·${isOffTurn ? '回合外即刻切将(限1次)' : '即刻切将'}】${SEAT_SHORT[player.seat]}军触发预备武将【${GENERALS[id].name}】${reason}，立即完成换将！`
  );
  return true;
}

export function hasGeneral(state: GameState, player: PlayerState, id: GeneralId): boolean {
  if (!state.enableGenerals || id === 'none') return false;
  if (player.generalId === id) return true;
  if (state.dualGenerals && player.secondaryGeneralId === id) return true;
  if (
    id !== 'zuoci' &&
    player.zuociAvatarGeneralId === id &&
    (player.generalId === 'zuoci' || (Boolean(state.dualGenerals) && player.secondaryGeneralId === 'zuoci'))
  ) {
    return true;
  }
  return false;
}

export function hasAwakened(p: PlayerState, key: string): boolean {
  return Boolean(p.awakenedSkills?.includes(key));
}

function markAwakened(p: PlayerState, key: string): void {
  if (!p.awakenedSkills) p.awakenedSkills = [];
  if (!p.awakenedSkills.includes(key)) p.awakenedSkills.push(key);
}

export function hasUsedLimited(p: PlayerState, key: string): boolean {
  return Boolean(p.usedLimitedSkills?.includes(key));
}

function markLimitedUsed(p: PlayerState, key: string): void {
  if (!p.usedLimitedSkills) p.usedLimitedSkills = [];
  if (!p.usedLimitedSkills.includes(key)) p.usedLimitedSkills.push(key);
}

function addCardToMarkerPile(p: PlayerState, key: string, card: SgsCard): void {
  if (!p.markerPiles) p.markerPiles = {};
  if (!p.markerPiles[key]) p.markerPiles[key] = [];
  p.markerPiles[key].push(card);
}

function popCardFromMarkerPile(p: PlayerState, key: string): SgsCard | null {
  const pile = p.markerPiles?.[key];
  if (!pile || pile.length === 0) return null;
  return pile.pop() ?? null;
}

function getEffectiveSuit(state: GameState, player: PlayerState, card: SgsCard): SgsCard['suit'] {
  if (card.suit === 'spade' && hasGeneral(state, player, 'xiaoqiao')) return 'heart';
  return card.suit;
}

function isRedCardForPlayer(state: GameState, player: PlayerState, card: SgsCard): boolean {
  const suit = getEffectiveSuit(state, player, card);
  if (suit === 'heart' || suit === 'diamond') return true;
  if (suit === 'uno') return card.unoColor === 'red' || card.unoColor === 'yellow';
  return false;
}

export function hasEffectiveBagua(state: GameState, player: PlayerState): boolean {
  if (player.equipment.armor?.name === '八卦阵') return true;
  return !player.equipment.armor && hasGeneral(state, player, 'wolong');
}

export function canCardBeWuxie(state: GameState, player: PlayerState, card: SgsCard): boolean {
  if (card.name === '无懈可击') return true;
  if (hasGeneral(state, player, 'wolong') && isBlackCard(card)) return true;
  if (hasGeneral(state, player, 'shengzhaoyun') && card.suit === 'spade') return true;
  if (canExpansionCardAs(state, player, card, 'wuxie', hasGeneral)) return true;
  return false;
}

function drawTopCardsForGuanxing(state: GameState, count = 5): SgsCard[] {
  const out: SgsCard[] = [];
  for (let i = 0; i < count; i++) {
    if (state.mainDeck.length === 0) {
      if (state.mainDiscard.length === 0) break;
      state.mainDeck = [...state.mainDiscard];
      state.mainDiscard = [];
      shuffleInPlace(state.mainDeck, state);
      addLog(state, 'system', '主牌堆已耗尽，弃牌堆洗牌重组！');
    }
    const c = state.mainDeck.pop();
    if (!c) break;
    out.push(c);
  }
  return out;
}

function runPindian(state: GameState, seatA: Seat, seatB: Seat, preferredCardAId?: string): boolean {
  const res = startPindianB1(
    state,
    seatA,
    seatB,
    '拼点',
    { type: 'lieren', initiatorSeat: seatA, targetSeat: seatB },
    B1_HOOKS,
    preferredCardAId
  );
  return res === true;
}

export const B1_HOOKS: B1Hooks<GameState> = {
  hasGeneral: (state, player, id) => hasGeneral(state, player, id),
  isEnemy: (a, b) => isEnemy(a as Seat, b as Seat),
  seatShort: (seat) => SEAT_SHORT[seat as Seat] ?? String(seat),
  formatCard: (card) => formatCardShort(card),
  addLog: (state, category, text) => addLog(state, category, text),
  drawMainCards: (state, seat, count) => drawMainCards(state, seat as Seat, count),
  drawTopJudgeCard: (state) => drawTopJudgeCard(state),
  removeCardFromHand: (player, cardId) => removeCardFromHand(player, cardId),
  syncUnoCalledFlag: (player) => syncUnoCalledFlag(player),
  inflictPieceLoss: (state, targetSeat, sourceSeat, rawCount, element, allowChain, reason, campProtected, damageSource) =>
    inflictPieceLoss(state, targetSeat as Seat, sourceSeat as Seat, rawCount, element, allowChain, reason, campProtected, damageSource),
  requestOrReviveFallenPiece: (state, pickerSeat, targetSeat, reason) =>
    requestOrReviveFallenPiece(state, pickerSeat as Seat, targetSeat as Seat, reason),
  getTrickEligibleTargets: (board, seat) => getTrickEligibleTargets(board, seat as Seat),
  executeSingleTargetTrick: (state, casterSeat, targetSeat, trickCard, isUnoReverse) =>
    executeSingleTargetTrick(state, casterSeat as Seat, targetSeat as Seat, trickCard, Boolean(isUnoReverse)),
  applyTrickZonePick: (state, casterSeat, targetSeat, trickName, zone, delayCardId, reversed, handIndex) =>
    applyTrickZonePick(state, casterSeat as Seat, targetSeat as Seat, trickName, zone, delayCardId, reversed, handIndex),
  emitEffect: (state, kind, fromSeat, toSeat, label, extra) =>
    emitEffect(state, kind, fromSeat as Seat, toSeat as Seat, label, undefined, undefined, extra),
  randNext: (state) => randNext(state),
  getEffectiveHandLimit: (player) => getEffectiveHandLimit(player),
};

function triggerZhangjiaoLeiji(state: GameState, zjSeat: Seat): void {
  const zj = state.players[zjSeat];
  if (!hasGeneral(state, zj, 'zhangjiao') || zj.eliminated || state.phase === 'ended') return;
  const enemy = state.players.find((x) => !x.eliminated && isEnemy(zjSeat, x.seat) && getTrickEligibleTargets(state.board, x.seat).length > 0);
  if (!enemy) return;
  const judge = drawTopJudgeCard(state);
  if (!judge) return;
  const hit = isBlackCard(judge);
  emitJudgeEvent(state, enemy.seat, '闪电', judge, hit, hit ? '黑色！张角【雷击】落雷！' : '非黑色，雷击未命中');
  if (hit) {
    addLog(state, 'general', `⚡ 张角【雷击】判定 ${formatCardShort(judge)} 为黑色！雷劈 ${SEAT_SHORT[enemy.seat]}军！`);
    inflictPieceLoss(state, enemy.seat, zjSeat, 1, 'thunder', true, '张角·雷击', true, { cards: [judge] });
  } else {
    addLog(state, 'general', `⚡ 张角【雷击】判定 ${formatCardShort(judge)} 非黑色，未触发落雷`);
  }
}

function triggerGuzheng(state: GameState, discardingSeat: Seat, discardedCards: SgsCard[]): void {
  if (discardedCards.length === 0 || !state.enableGenerals) return;
  const erzhang = state.players.find(
    (x) => !x.eliminated && x.seat !== discardingSeat && isEnemy(discardingSeat, x.seat) && hasGeneral(state, x, 'zhangzhaozhanghong')
  );
  if (!erzhang) return;
  for (const dc of discardedCards) {
    const idx = state.mainDiscard.findIndex((c) => c.id === dc.id);
    if (idx !== -1) {
      const [taken] = state.mainDiscard.splice(idx, 1);
      erzhang.mainHand.push(taken);
      syncUnoCalledFlag(erzhang);
      addLog(state, 'general', `👑 ${SEAT_SHORT[erzhang.seat]}军·张昭张纮【固政】回收弃牌 ${formatCardShort(taken)}！`);
      return;
    }
  }
}

export function computeGeneralHandLimit(state: GameState, player: PlayerState): number {
  if (!state.enableGenerals) return 8;
  const h1 = GENERALS[player.generalId]?.handLimit ?? 8;
  if (state.dualGenerals && player.secondaryGeneralId && player.secondaryGeneralId !== 'none') {
    const h2 = GENERALS[player.secondaryGeneralId]?.handLimit ?? 8;
    return Math.max(h1, h2);
  }
  return h1;
}

function scoreBenchGeneralForTurn(state: GameState, p: PlayerState, gId: GeneralId, isMyTurn: boolean): number {
  const hand = p.mainHand;
  const redCount = hand.filter((c) => c.suit === 'heart' || c.suit === 'diamond').length;
  const shaCount = hand.filter((c) => c.name === '杀' || c.name === '火杀' || c.name === '雷杀').length;
  const shanCount = hand.filter((c) => c.name === '闪').length;
  const trickCount = hand.filter((c) => c.category === 'trick').length;
  const guicaiCount = hand.filter(isGuicaiCard).length;
  const anyDelay = state.players.some((pl) => !pl.eliminated && pl.delayTricks.length > 0);
  switch (gId) {
    case 'zhangliao': return isMyTurn ? 96 : 35;
    case 'zhugeliang': return isMyTurn ? 98 : (hand.length === 0 ? 122 : 52);
    case 'huangyueying': return isMyTurn ? 62 + trickCount * 22 : 30;
    case 'sunquan': return isMyTurn ? 70 + Math.min(30, hand.length * 4) : 45;
    case 'zhangfei': return isMyTurn ? 58 + shaCount * 24 : 30;
    case 'guanyu': return isMyTurn ? 55 + redCount * 16 : 42;
    case 'zhaoyun': return (isMyTurn ? 58 : 78) + (shaCount + shanCount) * 8;
    case 'liubei': return isMyTurn ? (p.fallenPieces.length > 0 && hand.length >= 2 ? 98 : 48) : 40;
    case 'lumeng': return isMyTurn ? (hand.length > p.handLimit ? 86 : 42) : 35;
    case 'simayi': return (!isMyTurn ? 90 : 58) + (anyDelay ? 25 : 0) + Math.min(18, guicaiCount * 4);
    case 'caocao': return (!isMyTurn ? 92 : 55);
    case 'guojia': return (!isMyTurn ? 88 : 52);
    case 'zhonghui': return (!isMyTurn ? 95 : ((p.markerPiles?.['权']?.length ?? 0) >= 3 ? 96 : 58));
    case 'dengai': return (!isMyTurn ? 92 : ((p.markerPiles?.['田']?.length ?? 0) >= 3 ? 92 : 56));
    case 'zhangjiao': return (!isMyTurn ? 86 + shanCount * 10 : 52);
    case 'wolong': return (!isMyTurn ? 88 : 74);
    case 'pangtong': return (!isMyTurn && !hasUsedLimited(p, 'niepan') ? 94 : 62);
    case 'zhoutai': return (!isMyTurn ? 90 : 48);
    case 'jiaxu': return (!isMyTurn ? 84 : (!hasUsedLimited(p, 'luanwu') ? 95 : 54));
    case 'lusu': return isMyTurn ? 92 : 42;
    case 'huangzhong': return isMyTurn ? 82 + shaCount * 10 : 35;
    case 'weiyan': return isMyTurn ? 78 : 40;
    case 'dianwei': return isMyTurn ? 76 : 40;
    case 'yuanshao': return isMyTurn ? 78 + Math.min(20, hand.length * 2) : 40;
    case 'xiahouyuan': return isMyTurn ? 80 : 36;
    case 'caopi': return !isMyTurn ? 84 : 50;
    case 'sunce': return hasAwakened(p, 'hunzi') ? 90 : 66;
    case 'jiangwei': return hasAwakened(p, 'zhiji') ? 92 : 70;
    case 'zuoci': return 78;
    default: {
      const b1 = scoreBatch1BenchGeneral(gId, isMyTurn);
      return b1 !== null ? b1 : 55;
    }
  }
}

export function pickBestGeneralForSeat(
  state: GameState,
  seat: Seat,
  candidates: GeneralId[],
  isMyTurn = true
): GeneralId {
  if (candidates.length === 0) return 'none';
  const pl = state.players[seat];
  if (!pl) return candidates[0];
  let best = candidates[0];
  let bestScore = scoreBenchGeneralForTurn(state, pl, best, isMyTurn);
  for (let i = 1; i < candidates.length; i++) {
    const gid = candidates[i];
    const s = scoreBenchGeneralForTurn(state, pl, gid, isMyTurn);
    if (s > bestScore) {
      bestScore = s;
      best = gid;
    }
  }
  return best;
}

export function queueAiBestBenchGenerals(
  state: GameState,
  pl: PlayerState,
  isUpcoming: boolean
): boolean {
  const bench = pl.generalBench;
  if (!bench || bench.length < 2) return false;
  const ranked = [...bench].sort(
    (a, b) => scoreBenchGeneralForTurn(state, pl, b, isUpcoming) - scoreBenchGeneralForTurn(state, pl, a, isUpcoming)
  );
  let queued = false;
  if (ranked[0] && ranked[0] !== pl.generalId && !(state.dualGenerals && ranked[0] === pl.secondaryGeneralId)) {
    pl.pendingGeneralId = ranked[0];
    queued = true;
  }
  if (state.dualGenerals) {
    const effP = pl.pendingGeneralId ?? pl.generalId;
    const bestSec = ranked.find((id) => id !== effP);
    if (bestSec && bestSec !== pl.secondaryGeneralId) {
      pl.pendingSecondaryGeneralId = bestSec;
      queued = true;
    }
  }
  return queued;
}

function applyPendingGeneralSwaps(
  state: GameState,
  upcomingSeat: Seat,
  stage: '回合开始' | '回合结束' = '回合开始'
): void {
  if (!state.enableGenerals) return;
  if (state.formationMode) {
    for (const pl of state.players) {
      if (pl.eliminated) continue;
      const shouldAuto = Boolean(pl.autoSwapGenerals || (state.enemyAutoSwap && pl.seat !== 0 && pl.isBot));
      if (!shouldAuto) continue;
      if (stage === '回合结束' && pl.seat !== state.currentSeat) continue;
      if (pl.pendingGeneralId || pl.pendingSecondaryGeneralId) continue;
      const isUpcoming = stage === '回合开始' && upcomingSeat === pl.seat;
      queueAiBestBenchGenerals(state, pl, isUpcoming);
    }
  }
  for (const pl of state.players) {
    if (pl.eliminated) continue;
    let changed = false;
    if (pl.pendingGeneralId && pl.pendingGeneralId !== pl.generalId) {
      pl.generalId = pl.pendingGeneralId;
      pl.pendingGeneralId = null;
      changed = true;
      addLog(
        state,
        'general',
        `👑 【排兵布阵·${stage}生效】${SEAT_SHORT[pl.seat]}军主将切换为【${GENERALS[pl.generalId].name}】（${GENERALS[pl.generalId].skillNames.join('·')}）！`
      );
    } else if (pl.pendingGeneralId === pl.generalId) {
      pl.pendingGeneralId = null;
    }
    if (state.dualGenerals && pl.pendingSecondaryGeneralId && pl.pendingSecondaryGeneralId !== pl.secondaryGeneralId) {
      pl.secondaryGeneralId = pl.pendingSecondaryGeneralId;
      pl.pendingSecondaryGeneralId = null;
      changed = true;
      addLog(
        state,
        'general',
        `👑 【排兵布阵·${stage}生效】${SEAT_SHORT[pl.seat]}军副将切换为【${GENERALS[pl.secondaryGeneralId].name}】（${GENERALS[pl.secondaryGeneralId].skillNames.join('·')}）！`
      );
    } else if (pl.pendingSecondaryGeneralId === pl.secondaryGeneralId) {
      pl.pendingSecondaryGeneralId = null;
    }
    if (changed) {
      pl.handLimit = computeGeneralHandLimit(state, pl);
    }
  }
}

export function isCardUsableAsSha(state: GameState, seat: Seat, card: SgsCard): boolean {
  if (card.category === 'uno' || card.category === 'joker' || card.category === 'poker') {
    // 关羽【武圣】对红心/方块扑克也生效（标准“红色牌”规则）
    if (
      hasGeneral(state, state.players[seat], 'guanyu') &&
      (card.suit === 'heart' || card.suit === 'diamond')
    ) {
      return true;
    }
    return false;
  }
  if (card.name === '杀' || card.name === '火杀' || card.name === '雷杀') return true;
  if (!state.enableGenerals) return false;
  const pl = state.players[seat];
  if (hasGeneral(state, pl, 'guanyu') && (card.suit === 'heart' || card.suit === 'diamond')) return true;
  if (hasGeneral(state, pl, 'shengguanyu') && card.suit === 'heart') return true;
  if (hasGeneral(state, pl, 'zhaoyun') && card.name === '闪') return true;
  if (hasGeneral(state, pl, 'shengzhaoyun') && card.suit === 'diamond') return true;
  if (hasGeneral(state, pl, 'shengliubei') && getSkillFlag(pl, 'longnuMode', null) === 'fire_sha' && isRedCard(card)) return true;
  if (hasGeneral(state, pl, 'shengliubei') && getSkillFlag(pl, 'longnuMode', null) === 'thunder_sha' && card.category === 'trick') return true;
  if (canExpansionCardAs(state, pl, card, 'sha', hasGeneral)) return true;
  return false;
}

export function hasZhangbaSha(state: GameState, seat: Seat): boolean {
  const p = state.players[seat];
  return p.equipment.weapon?.name === '丈八蛇矛' && p.mainHand.length >= 2;
}

function isRedCard(card: SgsCard): boolean {
  if (card.suit === 'heart' || card.suit === 'diamond') return true;
  if (card.suit === 'uno') return card.unoColor === 'red' || card.unoColor === 'yellow';
  return false;
}

function isBlackCard(card: SgsCard): boolean {
  if (card.suit === 'spade' || card.suit === 'club') return true;
  if (card.suit === 'uno') return card.unoColor === 'blue' || card.unoColor === 'green';
  return false;
}

function makeZhangbaVirtualSha(c1: SgsCard, c2: SgsCard): SgsCard {
  const bothRed = isRedCard(c1) && isRedCard(c2);
  const bothBlack = isBlackCard(c1) && isBlackCard(c2);
  return {
    id: `zb_${c1.id}_${c2.id}`,
    name: '杀',
    suit: bothRed ? 'heart' : bothBlack ? 'spade' : 'joker',
    rank: 0,
    category: 'basic',
    unoColor: bothRed ? 'red' : bothBlack ? 'blue' : 'wild',
    description: '丈八蛇矛两牌合杀',
  };
}

export function isGuicaiCard(card: SgsCard): boolean {
  return card.suit !== 'uno' && card.suit !== 'joker';
}

export function getEffectiveHandLimit(p: PlayerState): number {
  return Math.max(
    1,
    p.handLimit +
      p.unoStack +
      getBatch1HandLimitDelta(p) +
      (p.jushouHandBonus ?? 0)
  );
}

function findGuicaiModifier(state: GameState): { seat: Seat; kind: 'guicai' | 'guidao' } | null {
  if (!state.enableGenerals) return null;
  for (const p of state.players) {
    if (!p.eliminated && (hasGeneral(state, p, 'simayi') || hasPendingGeneral(state, p, 'simayi')) && p.mainHand.some(isGuicaiCard)) {
      if (hasGeneral(state, p, 'simayi') || activatePendingGeneralIfMatches(state, p, 'simayi', '【鬼才】')) {
        return { seat: p.seat, kind: 'guicai' };
      }
    }
  }
  for (const p of state.players) {
    if (!p.eliminated && (hasGeneral(state, p, 'zhangjiao') || hasPendingGeneral(state, p, 'zhangjiao')) && p.mainHand.some((c) => isGuicaiCard(c) && isBlackCard(c))) {
      if (hasGeneral(state, p, 'zhangjiao') || activatePendingGeneralIfMatches(state, p, 'zhangjiao', '【鬼道】')) {
        return { seat: p.seat, kind: 'guidao' };
      }
    }
  }
  return null;
}

function findGuicaiSimayi(state: GameState): Seat | null {
  return findGuicaiModifier(state)?.seat ?? null;
}

function drawTopJudgeCard(state: GameState): SgsCard | null {
  if (state.mainDeck.length === 0 && state.mainDiscard.length > 0) {
    state.mainDeck = [...state.mainDiscard];
    state.mainDiscard = [];
    shuffleInPlace(state.mainDeck, state);
    addLog(state, 'system', '主牌堆已耗尽，弃牌堆洗牌重组！');
  }
  if (state.mainDeck.length === 0) return null;
  const judge = state.mainDeck.pop()!;
  state.mainDiscard.push(judge);
  return judge;
}

function emitJudgeEvent(
  state: GameState,
  targetSeat: Seat,
  trickName: '闪电' | '乐不思蜀' | '兵粮寸断' | '八卦阵',
  judgeCard: SgsCard,
  hit: boolean,
  resultText: string,
  replacedBySeat?: Seat,
  replacedCard?: SgsCard
): void {
  state.lastJudge = {
    id: state.nextLogId++,
    targetSeat,
    trickName,
    judgeCard,
    replacedBySeat,
    replacedCard,
    hit,
    resultText,
    timestamp: Date.now(),
  };
}

function judgeBaguaArray(state: GameState, seat: Seat): { judgeCard: SgsCard | null; hit: boolean } {
  const judge = drawTopJudgeCard(state);
  if (!judge) return { judgeCard: null, hit: false };
  const hit = isRedCardForPlayer(state, state.players[seat], judge);
  return { judgeCard: judge, hit };
}

function countGuanshiDiscardable(p: PlayerState): number {
  let count = p.mainHand.length;
  if (p.equipment.armor) count += 1;
  if (p.equipment.horsePlus) count += 1;
  if (p.equipment.horseMinus) count += 1;
  return count;
}

function triggerQilinBow(state: GameState, attackerSeat: Seat, defenderSeat: Seat): void {
  const atk = state.players[attackerSeat];
  const def = state.players[defenderSeat];
  if (state.phase === 'ended' || def.eliminated) return;
  if (atk.equipment.weapon?.name !== '麒麟弓') return;
  const hasPlus = Boolean(def.equipment.horsePlus);
  const hasMinus = Boolean(def.equipment.horseMinus);
  if (!hasPlus && !hasMinus) return;

  if (hasPlus && hasMinus && !atk.isBot && !state.pendingPrompt) {
    state.pendingPrompt = {
      kind: 'QILIN_HORSE_PICK',
      attackerSeat,
      targetSeat: defenderSeat,
    };
    addLog(state, 'sgs', `🏹 ${SEAT_SHORT[attackerSeat]}军【麒麟弓】触发，请选择射落 ${SEAT_SHORT[defenderSeat]}军哪一匹坐骑！`);
    return;
  }

  const slot = hasPlus ? 'horsePlus' : 'horseMinus';
  const h = def.equipment[slot]!;
  def.equipment[slot] = null;
  state.mainDiscard.push(h);
  addLog(state, 'sgs', `🏹 ${SEAT_SHORT[attackerSeat]}军【麒麟弓】射落 ${SEAT_SHORT[defenderSeat]}军坐骑【${h.name}】！`);
}

function getPickEligibleNodes(
  state: GameState,
  pickerSeat: Seat,
  targetSeat: Seat | 'any_enemy'
): string[] {
  if (targetSeat === 'any_enemy') {
    const out: string[] = [];
    for (const pl of state.players) {
      if (!pl.eliminated && isEnemy(pickerSeat, pl.seat)) {
        out.push(...getTrickEligibleTargets(state.board, pl.seat));
      }
    }
    return out;
  }
  if (state.players[targetSeat].eliminated) return [];
  return getTrickEligibleTargets(state.board, targetSeat);
}

interface DamageSourceMeta {
  cards?: SgsCard[];
  isCardlessSha?: boolean;
}

function startOrQueueOutsidePicks(
  state: GameState,
  picks: OutsidePickItem[],
  resumeSgsPrompt?: SgsResponsePrompt
): boolean {
  if (state.phase === 'ended') return false;
  const runnable = picks.filter(
    (item) => item.count > 0 && getPickEligibleNodes(state, item.pickerSeat, item.targetSeat).length > 0
  );
  if (runnable.length === 0) {
    if (resumeSgsPrompt) {
      if (!state.players[resumeSgsPrompt.targetSeat].eliminated) {
        state.pendingPrompt = resumeSgsPrompt;
      } else {
        const aliveRest = (resumeSgsPrompt.remainingTargets ?? []).filter((s) => !state.players[s].eliminated);
        state.pendingPrompt = aliveRest.length > 0
          ? { ...resumeSgsPrompt, targetSeat: aliveRest[0], remainingTargets: aliveRest.slice(1) }
          : null;
      }
    } else {
      state.pendingPrompt = null;
    }
    return false;
  }
  const [first, ...rest] = runnable;
  state.pendingPrompt = {
    kind: 'PICK_OUTSIDE_PIECE',
    pickerSeat: first.pickerSeat,
    targetSeat: first.targetSeat,
    remainingCount: first.count,
    reason: first.reason,
    element: first.element,
    allowChain: false,
    damageCards: first.damageCards,
    isCardlessSha: first.isCardlessSha,
    nextPicks: rest.length > 0 ? rest : undefined,
    resumeSgsPrompt,
  };
  return true;
}

function collectChainPicks(
  state: GameState,
  triggeredOwner: Seat,
  pickerSeat: Seat,
  element: 'fire' | 'thunder',
  reason: string,
  damageSource?: DamageSourceMeta
): OutsidePickItem[] {
  const target = state.players[triggeredOwner];
  if (!target.chained) return [];
  target.chained = false;
  addLog(state, 'sgs', `⛓ ${SEAT_SHORT[triggeredOwner]}军铁索连环触发属性传导！`);
  const picks: OutsidePickItem[] = [];
  const others = state.players.filter(
    (p) => p.seat !== triggeredOwner && !p.eliminated && p.chained
  );
  for (const other of others) {
    other.chained = false;
    const rawCount = other.equipment.armor?.name === '藤甲' && element === 'fire' ? 2 : 1;
    const count = other.equipment.armor?.name === '白银狮子' && rawCount > 1 ? 1 : rawCount;
    if (getTrickEligibleTargets(state.board, other.seat).length > 0) {
      picks.push({
        pickerSeat,
        targetSeat: other.seat,
        count,
        reason,
        element,
        damageCards: damageSource?.cards,
        isCardlessSha: damageSource?.isCardlessSha,
      });
    } else {
      addLog(state, 'chess', `🏰 ${SEAT_SHORT[other.seat]}军前线营外无目标（行营与后两排受保护），免疫本次【${reason}】！`);
    }
  }
  return picks;
}

function triggerFangtianSweep(
  state: GameState,
  attackerSeat: Seat,
  primaryTargetSeat: Seat,
  element?: 'fire' | 'thunder',
  damageSource?: DamageSourceMeta
): void {
  if (state.phase === 'ended' || state.pendingPrompt?.kind === 'FLAG_DYING_RESCUE') return;
  const other = state.players.find(
    (x) => !x.eliminated && x.seat !== primaryTargetSeat && isEnemy(attackerSeat, x.seat)
  );
  if (!other) return;
  if (hasGeneral(state, other, 'zhugeliang') && other.mainHand.length === 0) return;
  if (other.equipment.armor?.name === '藤甲' && !element) {
    addLog(state, 'sgs', `🛡 ${SEAT_SHORT[other.seat]}军【藤甲】格挡【方天画戟】横扫！`);
    return;
  }
  emitEffect(
    state,
    element === 'fire' ? 'fire_sha' : element === 'thunder' ? 'thunder_sha' : 'sha',
    attackerSeat,
    other.seat,
    `🔱 方天画戟横扫 ➔ ${SEAT_SHORT[other.seat]}军`
  );
  addLog(state, 'sgs', `🔱 ${SEAT_SHORT[attackerSeat]}军【方天画戟】最后一张手牌出【杀】，额外横扫 ${SEAT_SHORT[other.seat]}军！`);
  const sweepCount =
    other.equipment.armor?.name === '藤甲' && element === 'fire' ? 2 : 1;
  const item: OutsidePickItem = {
    pickerSeat: attackerSeat,
    targetSeat: other.seat,
    count: other.equipment.armor?.name === '白银狮子' && sweepCount > 1 ? 1 : sweepCount,
    reason: '方天画戟横扫',
    element,
    damageCards: damageSource?.cards,
    isCardlessSha: damageSource?.isCardlessSha,
  };
  if (getPickEligibleNodes(state, attackerSeat, other.seat).length === 0) {
    addLog(state, 'chess', `🏰 ${SEAT_SHORT[other.seat]}军前线营外无目标（行营与后两排受保护），免疫本次【方天画戟横扫】！`);
    return;
  }
  if (!state.pendingPrompt) {
    startOrQueueOutsidePicks(state, [item]);
  } else if (state.pendingPrompt.kind === 'PICK_OUTSIDE_PIECE') {
    state.pendingPrompt.nextPicks = [...(state.pendingPrompt.nextPicks ?? []), item];
  } else if (state.pendingPrompt.kind === 'SGS_RESPONSE') {
    state.pendingPrompt.postPicks = [...(state.pendingPrompt.postPicks ?? []), item];
  } else if (state.pendingPrompt.kind === 'CIXIONG_CHOICE' && state.pendingPrompt.resumePrompt) {
    state.pendingPrompt.resumePrompt.postPicks = [
      ...(state.pendingPrompt.resumePrompt.postPicks ?? []),
      item,
    ];
  } else {
    inflictPieceLoss(state, other.seat, attackerSeat, item.count, element, true, '方天画戟横扫', true, damageSource);
  }
}

function applyCixiongImmediateForBot(state: GameState, attackerSeat: Seat, targetSeat: Seat): void {
  const atk = state.players[attackerSeat];
  const tgt = state.players[targetSeat];
  if (tgt.mainHand.length === 0) {
    drawMainCards(state, attackerSeat, 1);
    addLog(state, 'sgs', `⚔ ${SEAT_SHORT[attackerSeat]}军【雌雄双股剑】触发：${SEAT_SHORT[targetSeat]}军空手牌，${SEAT_SHORT[attackerSeat]}军摸 1 张！`);
  } else if (tgt.mainHand.length >= 2) {
    const drop = tgt.mainHand.splice(Math.floor(randNext(state) * tgt.mainHand.length), 1)[0];
    state.mainDiscard.push(drop);
    addLog(state, 'sgs', `⚔ 【雌雄双股剑】：${SEAT_SHORT[targetSeat]}军弃置 1 张主牌`);
  } else {
    drawMainCards(state, attackerSeat, 1);
    addLog(state, 'sgs', `⚔ 【雌雄双股剑】：${SEAT_SHORT[targetSeat]}军选择让 ${SEAT_SHORT[attackerSeat]}军摸 1 张主牌`);
  }
  void atk;
}

export function getShaCardsInHand(state: GameState, seat: Seat): SgsCard[] {
  return state.players[seat].mainHand.filter((c) => isCardUsableAsSha(state, seat, c));
}

export function hasUnlimitedSha(state: GameState, seat: Seat): boolean {
  const p = state.players[seat];
  return p.equipment.weapon?.name === '诸葛连弩' || hasGeneral(state, p, 'zhangfei');
}

export function getAvailableShaCount(state: GameState, seat: Seat): number {
  const p = state.players[seat];
  if (seat === state.currentSeat && p.leBuSiShuActive) return 0;
  const direct = getShaCardsInHand(state, seat).length;
  if (p.equipment.weapon?.name === '丈八蛇矛') {
    return direct + Math.floor(Math.max(0, p.mainHand.length - direct) / 2);
  }
  return direct;
}

export function getTurnBaseMoveBudget(_state: GameState, _seat: Seat): number {
  // Strict rule: every player gets exactly 1 base movement point per turn!
  // Extra attack-only moves come from 张飞【咆哮】/【诸葛连弩】 when playing extra 【杀】 cards.
  return 1;
}

export function getRemainingChessMoves(state: GameState, seat: Seat): number {
  if (seat === state.currentSeat && state.players[seat]?.leBuSiShuActive) return 0;
  return Math.max(0, getTurnBaseMoveBudget(state, seat) - state.turnFlags.baseMovesUsed) + state.turnFlags.extraMovesRemaining;
}

function consumeChessMoveQuota(state: GameState, seat: Seat): void {
  const budget = getTurnBaseMoveBudget(state, seat);
  if (state.turnFlags.baseMovesUsed < budget) {
    state.turnFlags.baseMovesUsed += 1;
    state.turnFlags.movedPiece = true;
  } else if (state.turnFlags.extraMovesRemaining > 0) {
    state.turnFlags.extraMovesRemaining -= 1;
    state.turnFlags.movedPiece = true;
  } else {
    state.turnFlags.movedPiece = true;
  }
}

function triggerQinglongChase(state: GameState, attackerSeat: Seat): void {
  const atk = state.players[attackerSeat];
  if (attackerSeat !== state.currentSeat || atk.leBuSiShuActive) return;
  if (atk.equipment.weapon?.name !== '青龙偃月刀') return;
  if (getShaCardsInHand(state, attackerSeat).length === 0) return;
  state.turnFlags.playedShaCount = Math.max(0, state.turnFlags.playedShaCount - 1);
  state.turnFlags.extraMovesRemaining += 1;
  addLog(state, 'sgs', `🐉 青龙偃月刀触发追击！${SEAT_SHORT[attackerSeat]}军返还【杀】次数并获得 +1 军棋追击移动！`);
}

export function canUseShaThisTurn(state: GameState, seat: Seat): boolean {
  const p = state.players[seat];
  if (seat === state.currentSeat && p.leBuSiShuActive) return false;
  const caocaoExtra = seat === state.currentSeat ? (state.turnFlags.caocaoExtraFreeSha ?? 0) : 0;
  if (state.turnFlags.playedShaCount < 1 || caocaoExtra > 0 || p.extraBasicBonus >= 1) return true;
  if (hasUnlimitedSha(state, seat)) return true;
  return false;
}

export function hasAnyEmptyLegalMove(state: GameState, seat: Seat): boolean {
  const buff = state.players[seat].engineerBuffRounds > 0;
  for (const [id, piece] of Object.entries(state.board)) {
    if (!piece || piece.owner !== seat) continue;
    const moves = getLegalMoves(state.board, id, seat, buff);
    if (moves.some((toId) => !state.board[toId])) return true;
  }
  return false;
}

/** True when seat can attack with chess: 1 free 【杀】/turn, 曹操【奸雄】extra 杀, 1+ Dou Dizhu stack, or real 【杀】 card / 丈八蛇矛! */
export function canAttackWithChess(state: GameState, seat: Seat): boolean {
  const p = state.players[seat];
  if (seat === state.currentSeat && p.leBuSiShuActive) return false;
  const caocaoExtra = seat === state.currentSeat ? (state.turnFlags.caocaoExtraFreeSha ?? 0) : 0;
  if (state.turnFlags.playedShaCount === 0 && getRemainingChessMoves(state, seat) > 0) return true;
  if (caocaoExtra > 0 || p.extraBasicBonus >= 1) return true;
  return canUseShaThisTurn(state, seat) && (getShaCardsInHand(state, seat).length > 0 || hasZhangbaSha(state, seat));
}

/** Attack-only bonus moves granted to 张飞【咆哮】/【诸葛连弩】 (when holding playable 【杀】) or 曹操【奸雄】 extra 杀! */
export function canBonusAttackWithChess(state: GameState, seat: Seat): boolean {
  const p = state.players[seat];
  if (seat === state.currentSeat && p.leBuSiShuActive) return false;
  const caocaoExtra = seat === state.currentSeat ? (state.turnFlags.caocaoExtraFreeSha ?? 0) : 0;
  if (caocaoExtra > 0) return true;
  if (!hasUnlimitedSha(state, seat)) return false;
  return getAvailableShaCount(state, seat) > 0 || p.extraBasicBonus > 0;
}

function retreatAttacker(state: GameState, fromId: string, retreatId: string): void {
  if (retreatId !== fromId && !state.board[retreatId] && state.board[fromId]) {
    const piece = state.board[fromId]!;
    state.board[fromId] = null;
    state.board[retreatId] = piece;
    state.lastCombatNodeId = retreatId;
  } else {
    state.lastCombatNodeId = fromId;
  }
}

// ===== Deck Drawing Helpers =====
function drawMainCards(state: GameState, seat: Seat, count: number): SgsCard[] {
  const player = state.players[seat];
  const drawn: SgsCard[] = [];
  for (let i = 0; i < count; i++) {
    if (state.mainDeck.length === 0) {
      if (state.mainDiscard.length === 0) break;
      state.mainDeck = [...state.mainDiscard];
      state.mainDiscard = [];
      shuffleInPlace(state.mainDeck, state);
      addLog(state, 'system', '主牌堆已耗尽，弃牌堆洗牌重组！');
    }
    const card = state.mainDeck.pop()!;
    player.mainHand.push(card);
    drawn.push(card);
  }
  if (player.mainHand.length > 1) {
    player.unoCalled = false;
  }
  return drawn;
}

function resetMahjongRoundOnWallEmpty(state: GameState, drawingSeat: Seat): void {
  state.mahjongRound = (state.mahjongRound ?? 1) + 1;
  state.mahjongDrawCount = 0;
  state.mahjongDiscardCount = 0;
  state.mahjongWall = createMahjongWall();
  shuffleInPlace(state.mahjongWall, state);
  for (const pl of state.players) {
    pl.mahjongHand = [];
    pl.mahjongMelds = [];
    pl.mahjongRiver = [];
    pl.huTiles = [];
    pl.lastDrawnMahjongTileId = null;
    pl.hasHu = false;
  }
  for (const pl of state.players) {
    if (pl.eliminated) continue;
    for (let i = 0; i < MAHJONG_INITIAL_HAND_SIZE; i++) {
      const t = state.mahjongWall.pop();
      if (!t) break;
      pl.mahjongHand.push(t);
    }
    if (!pl.dingque) {
      pl.dingque = chooseBestDingque(pl.mahjongHand);
    }
    pl.mahjongHand = sortMahjongHand(pl.mahjongHand, pl.dingque);
  }
  // Parity guard: if another player drew the last wall tile mid-turn (e.g. ming_gang), keep currentSeat at handSize + 1
  if (
    state.turn > 0 &&
    !state.turnFlags.discardedMahjong &&
    drawingSeat !== state.currentSeat &&
    !state.players[state.currentSeat].eliminated &&
    state.mahjongWall.length > 0
  ) {
    const extra = state.mahjongWall.pop()!;
    const curPl = state.players[state.currentSeat];
    curPl.mahjongHand.push(extra);
    curPl.lastDrawnMahjongTileId = extra.id;
    curPl.mahjongHand = sortMahjongHand(curPl.mahjongHand, curPl.dingque);
  }
  state.turnFlags.gangKaiPending = false;
  addLog(
    state,
    'mahjong',
    `🀄 麻将牌墙已摸空，本局流局！进入第 ${state.mahjongRound} 局：全员重新发牌（每人 ${MAHJONG_INITIAL_HAND_SIZE} 张），摸牌计数已重置！`
  );
}

function drawMahjongTile(state: GameState, seat: Seat, countAsDraw = true): MahjongTile | null {
  if (state.mahjongWall.length === 0) {
    resetMahjongRoundOnWallEmpty(state, seat);
  }
  if (state.mahjongWall.length === 0) return null;
  const tile = state.mahjongWall.pop()!;
  const p = state.players[seat];
  p.mahjongHand.push(tile);
  p.lastDrawnMahjongTileId = tile.id;
  p.mahjongHand = sortMahjongHand(p.mahjongHand, p.dingque);
  if (countAsDraw) {
    state.mahjongDrawCount = (state.mahjongDrawCount ?? 0) + 1;
  }
  return tile;
}

function removeCardFromHand(player: PlayerState, cardId: string): SgsCard | null {
  const idx = player.mainHand.findIndex((c) => c.id === cardId);
  if (idx === -1) return null;
  return player.mainHand.splice(idx, 1)[0];
}

function removeTileFromHand(player: PlayerState, tileId: string): MahjongTile | null {
  const idx = player.mahjongHand.findIndex((t) => t.id === tileId);
  if (idx === -1) return null;
  return player.mahjongHand.splice(idx, 1)[0];
}

// ===== Victory, Piece Loss & Revival (NO HP!) =====
function checkVictory(state: GameState): void {
  if (state.phase === 'ended') return;
  const team0Alive = !state.players[0].eliminated || !state.players[2].eliminated;
  const team1Alive = !state.players[1].eliminated || !state.players[3].eliminated;
  if (!team1Alive) {
    state.phase = 'ended';
    state.winnerTeam = 0;
    state.winReason = '敌方东西两军军旗全部失守，我方（南/北）大获全胜！';
    state.pendingPrompt = null;
    addLog(state, 'system', `🏆 ${state.winReason}`);
  } else if (!team0Alive) {
    state.phase = 'ended';
    state.winnerTeam = 1;
    state.winReason = '我方南北两军军旗全部失守，敌方（东/西）获胜！';
    state.pendingPrompt = null;
    addLog(state, 'system', `🏁 ${state.winReason}`);
  }
}

function handlePieceKilled(
  state: GameState,
  owner: Seat,
  kind: PieceKind,
  killerSeat?: Seat,
  damageSource?: DamageSourceMeta
): void {
  const p = state.players[owner];
  if (kind !== 'flag') {
    p.fallenPieces.push(kind);

    // Optional general death skills (NO HP!) — independent blocks so dual generals stack cleanly!
    if (state.enableGenerals && !p.eliminated) {
      if (hasGeneral(state, p, 'caocao') || activatePendingGeneralIfMatches(state, p, 'caocao', '【奸雄】')) {
        if (damageSource?.cards && damageSource.cards.length > 0) {
          const taken: SgsCard[] = [];
          for (const card of damageSource.cards) {
            const idx = state.mainDiscard.findIndex((c) => c.id === card.id);
            if (idx !== -1) {
              const [removed] = state.mainDiscard.splice(idx, 1);
              p.mainHand.push(removed);
              taken.push(removed);
            }
          }
          if (taken.length > 0) {
            syncUnoCalledFlag(p);
            addLog(
              state,
              'general',
              `👑 ${SEAT_SHORT[owner]}军·曹操【奸雄】获得造成伤害的牌：${taken.map(formatCardShort).join('、')}！`
            );
          }
        } else if (damageSource?.isCardlessSha) {
          p.caocaoBonusSha = (p.caocaoBonusSha ?? 0) + 1;
          addLog(
            state,
            'general',
            `👑 ${SEAT_SHORT[owner]}军·曹操【奸雄】受无牌之【杀】受损：到己方回合可额外出 1 张【杀】（当前蓄杀 ×${p.caocaoBonusSha}）！`
          );
        }
      }
      if (hasGeneral(state, p, 'guojia') || activatePendingGeneralIfMatches(state, p, 'guojia', '【遗计】')) {
        drawMainCards(state, owner, 2);
        addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·郭嘉【遗计】阵亡棋子摸 2 张主牌！`);
      }
      if (killerSeat !== undefined && killerSeat !== owner && (hasGeneral(state, p, 'simayi') || activatePendingGeneralIfMatches(state, p, 'simayi', '【反馈】'))) {
        const src = state.players[killerSeat];
        if (src.mainHand.length > 0) {
          if (!p.isBot && !state.pendingPrompt && src.mainHand.length > 1) {
            state.pendingPrompt = {
              kind: 'TRICK_ZONE_PICK',
              casterSeat: owner,
              targetSeat: killerSeat,
              trickName: '反馈',
              handOnly: true,
            };
          } else {
            applyTrickZonePick(state, owner, killerSeat, '反馈', 'hand', undefined, false, src.mainHand.length === 1 ? 0 : undefined);
          }
        }
      }
      // 钟会【权计】
      if (hasGeneral(state, p, 'zhonghui') || activatePendingGeneralIfMatches(state, p, 'zhonghui', '【权计】')) {
        const drawn = drawMainCards(state, owner, 1);
        if (drawn.length > 0) {
          const moved = removeCardFromHand(p, drawn[0].id);
          if (moved) {
            addCardToMarkerPile(p, '权', moved);
            addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·钟会【权计】摸牌并叠置 ${formatCardShort(moved)} 为「权」（当前 ${p.markerPiles?.['权']?.length ?? 0} 张，上限 +${p.markerPiles?.['权']?.length ?? 0}）！`);
          }
        }
      }
      // 邓艾【屯田】
      if (owner !== state.currentSeat && (hasGeneral(state, p, 'dengai') || activatePendingGeneralIfMatches(state, p, 'dengai', '【屯田】'))) {
        const judge = drawTopJudgeCard(state);
        if (judge) {
          if (getEffectiveSuit(state, p, judge) !== 'heart') {
            const idx = state.mainDiscard.findIndex((c) => c.id === judge.id);
            if (idx !== -1) state.mainDiscard.splice(idx, 1);
            addCardToMarkerPile(p, '田', judge);
            addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·邓艾【屯田】判定 ${formatCardShort(judge)} 非红桃，叠置为「田」（当前 ${p.markerPiles?.['田']?.length ?? 0} 张）！`);
          } else {
            addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·邓艾【屯田】判定 ${formatCardShort(judge)} 为红桃，未叠「田」`);
          }
        }
      }
      // 荀彧【节命】
      if (hasGeneral(state, p, 'xunyu')) {
        const tgt = state.players[owner];
        const drawN = Math.max(0, Math.min(5, getEffectiveHandLimit(tgt)) - tgt.mainHand.length);
        if (drawN > 0) {
          drawMainCards(state, owner, drawN);
          addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·荀彧【节命】将手牌补至 ${tgt.mainHand.length} 张！`);
        }
      }
      // 曹丕【放逐】
      if (hasGeneral(state, p, 'caopi') && killerSeat !== undefined && killerSeat !== owner) {
        const kp = state.players[killerSeat];
        if (!kp.eliminated) {
          drawMainCards(state, killerSeat, 1);
          state.skipSeats.push(killerSeat);
          addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·曹丕【放逐】令 ${SEAT_SHORT[killerSeat]}军摸 1 张并跳过下回合！`);
        }
      }
      // 小乔【天香】
      if (hasGeneral(state, p, 'xiaoqiao') && !p.tianxiangUsedThisTurn) {
        const heartIdx = p.mainHand.findIndex((c) => getEffectiveSuit(state, p, c) === 'heart');
        if (heartIdx !== -1 && killerSeat !== undefined && killerSeat !== owner && getTrickEligibleTargets(state.board, killerSeat).length > 0) {
          p.tianxiangUsedThisTurn = true;
          const [hc] = p.mainHand.splice(heartIdx, 1);
          state.mainDiscard.push(hc);
          syncUnoCalledFlag(p);
          addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·小乔【天香】弃红桃 ${formatCardShort(hc)}，转移伤害予 ${SEAT_SHORT[killerSeat]}军！`);
          inflictPieceLoss(state, killerSeat, owner, 1, undefined, true, '小乔·天香');
        }
      }
      // 左慈【新生】
      if (hasGeneral(state, p, 'zuoci')) {
        const pool = getEnabledGeneralIds(state.enabledPacks).filter((id) => id !== 'zuoci' && id !== p.zuociAvatarGeneralId);
        const picked = pool[Math.floor(randNext(state) * pool.length)];
        p.zuociAvatarGeneralId = picked;
        addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·左慈【新生】化身切换为【${GENERALS[picked].name}】！`);
      }
      // 蔡文姬【悲歌】
      if (hasGeneral(state, p, 'caiwenji') && !p.beigeUsedThisTurn && p.mainHand.length > 0) {
        p.beigeUsedThisTurn = true;
        const drop = p.mainHand.pop()!;
        state.mainDiscard.push(drop);
        syncUnoCalledFlag(p);
        const judge = drawTopJudgeCard(state);
        if (judge && judge.suit === 'diamond') {
          drawMainCards(state, owner, 2);
          addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·蔡文姬【悲歌】判定方块 ${formatCardShort(judge)}，摸 2 张！`);
        } else if (judge && judge.suit === 'spade' && killerSeat !== undefined && killerSeat !== owner) {
          state.skipSeats.push(killerSeat);
          addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·蔡文姬【悲歌】判定黑桃 ${formatCardShort(judge)}，令攻击者下回合跳过！`);
        } else if (judge && judge.suit === 'club' && killerSeat !== undefined && killerSeat !== owner && state.players[killerSeat].mainHand.length > 0) {
          const kp = state.players[killerSeat];
          const lost = kp.mainHand.splice(0, Math.min(2, kp.mainHand.length));
          state.mainDiscard.push(...lost);
          syncUnoCalledFlag(kp);
          addLog(state, 'general', `👑 ${SEAT_SHORT[owner]}军·蔡文姬【悲歌】判定梅花 ${formatCardShort(judge)}，令攻击者弃 ${lost.length} 张牌！`);
        }
      }
      // 曹丕【行殇】
      if (killerSeat !== undefined && killerSeat !== owner) {
        const kp = state.players[killerSeat];
        if (!kp.eliminated && hasGeneral(state, kp, 'caopi') && (kp.xingshangCountThisTurn ?? 0) < 2) {
          kp.xingshangCountThisTurn = (kp.xingshangCountThisTurn ?? 0) + 1;
          drawMainCards(state, killerSeat, 1);
          addLog(state, 'general', `👑 ${SEAT_SHORT[killerSeat]}军·曹丕【行殇】摸 1 张主牌！`);
        }
      }
      // Batch 1 piece-loss hooks (夏侯惇/蒯良蒯越/毌丘俭/神关羽/神曹操/神吕布/神司马懿/神陆逊)
      onPieceLostBatch1(state, p, killerSeat, B1_HOOKS);
    }
  }

  if (kind === 'commander' && !p.flagRevealed) {
    p.flagRevealed = true;
    const flagId = findFlagNodeId(state.board, owner);
    if (flagId && state.board[flagId]) {
      state.board[flagId]!.revealed = true;
    }
    addLog(state, 'chess', `⚠ ${SEAT_SHORT[owner]}军司令阵亡！军旗已强制明示！`);
  }
  if (kind === 'flag' && !p.eliminated) {
    p.eliminated = true;
    for (const id of Object.keys(state.board)) {
      if (state.board[id]?.owner === owner) {
        state.board[id] = null;
      }
    }
    addLog(state, 'chess', `🚩 ${SEAT_SHORT[owner]}军军旗被毁，退出棋局！`);
    onShengguanyuFlagDead(state, owner, B1_HOOKS);
    checkVictory(state);
  }
}

function syncUnoCalledFlag(player: PlayerState): void {
  if (player.mainHand.length > 1) {
    player.unoCalled = false;
  }
}

function revivePriority(kind: PieceKind): number {
  const rank = PIECE_META[kind].rank;
  if (rank > 0) return rank * 10;
  if (kind === 'bomb') return 5;
  if (kind === 'mine') return 2;
  return 0;
}

export function getRevivablePieceKinds(state: GameState, seat: Seat): PieceKind[] {
  const p = state.players[seat];
  if (p.eliminated || p.fallenPieces.length === 0) return [];
  if (getReviveEligibleNodeIds(state.board, seat).length === 0) return [];
  const unique = Array.from(new Set(p.fallenPieces));
  return unique
    .filter((kind) => getReviveEligibleNodeIds(state.board, seat, kind).length > 0)
    .sort((a, b) => revivePriority(b) - revivePriority(a));
}

function reviveFallenPiece(
  state: GameState,
  seat: Seat,
  chosenKind?: PieceKind,
  chosenNodeId?: string
): boolean {
  const p = state.players[seat];
  if (p.eliminated || p.fallenPieces.length === 0) return false;
  let kind: PieceKind | undefined = chosenKind;
  if (!kind) {
    const revivable = getRevivablePieceKinds(state, seat);
    if (revivable.length === 0) return false;
    kind = revivable[0];
  }
  const idx = p.fallenPieces.indexOf(kind);
  if (idx === -1) return false;
  const eligibleNodes = getReviveEligibleNodeIds(state.board, seat, kind);
  const nodeId = chosenNodeId
    ? (eligibleNodes.includes(chosenNodeId) ? chosenNodeId : null)
    : findReviveNodeId(state.board, seat, kind);
  if (!nodeId) return false;

  p.fallenPieces.splice(idx, 1);
  state.board[nodeId] = {
    id: `rev_${seat}_${state.nextLogId++}`,
    owner: seat,
    kind,
    revealed: true,
  };
  const isCamp = TOPOLOGY.nodes[nodeId]?.kind === 'camp';
  addLog(state, 'chess', `✨ ${SEAT_SHORT[seat]}军复活阵亡棋子【${PIECE_META[kind].label}】至${isCamp ? '行营' : '本方阵地'}！`);
  // 孙权【主公技·救援】2v2复活时额外摸1张（每回合1次）
  if (state.enableGenerals && hasGeneral(state, p, 'sunquan') && !getSkillFlag<boolean>(p, 'jiuyuanUsed', false)) {
    const ally = state.players.find((x) => !x.eliminated && x.seat !== seat && !isEnemy(seat, x.seat));
    if (ally) {
      setSkillFlag(p, 'jiuyuanUsed', true);
      drawMainCards(state, seat, 1);
      addLog(state, 'general', `👑 ${SEAT_SHORT[seat]}军·孙权【救援】与队友联动，复活额外摸 1 张！`);
    }
  }
  return true;
}

function requestOrReviveFallenPiece(
  state: GameState,
  pickerSeat: Seat,
  targetSeat: Seat,
  reason: string
): boolean {
  const options = getRevivablePieceKinds(state, targetSeat);
  if (options.length === 0) {
    if (getReviveEligibleNodeIds(state.board, targetSeat).length === 0) {
      addLog(state, 'chess', `⚠ ${SEAT_SHORT[targetSeat]}军本方棋盘位置已全部占满，无法复活棋子！`);
    }
    return false;
  }
  const picker = state.players[pickerSeat];
  if (!picker.isBot && !state.pendingPrompt) {
    if (options.length > 1) {
      state.pendingPrompt = {
        kind: 'REVIVE_PIECE_PICK',
        pickerSeat,
        targetSeat,
        reason,
        options,
      };
      addLog(
        state,
        'chess',
        `✨ ${SEAT_SHORT[pickerSeat]}军【${reason}】：请选择要复活 ${SEAT_SHORT[targetSeat]}军的哪一枚阵亡棋子！`
      );
      return true;
    }
    state.pendingPrompt = {
      kind: 'REVIVE_NODE_PICK',
      pickerSeat,
      targetSeat,
      pieceKind: options[0],
      reason,
    };
    addLog(
      state,
      'chess',
      `✨ ${SEAT_SHORT[pickerSeat]}军【${reason}】：请在 ${SEAT_SHORT[targetSeat]}军本方棋盘（含行营）点击一个空位复活【${PIECE_META[options[0]].label}】！`
    );
    return true;
  }
  return reviveFallenPiece(state, targetSeat, options[0]);
}

export function getFlagRescueOptions(
  state: GameState,
  responderSeat: Seat,
  dyingSeat: Seat
): {
  peachCards: SgsCard[];
  wineCards: SgsCard[];
  canDdzStack: boolean;
  canUnoStack: boolean;
  hasAny: boolean;
} {
  const p = state.players[responderSeat];
  if (p.eliminated) {
    return { peachCards: [], wineCards: [], canDdzStack: false, canUnoStack: false, hasAny: false };
  }
  const peachCards = p.mainHand.filter(
    (c) =>
      c.name === '桃' ||
      (hasGeneral(state, p, 'huatuo') && responderSeat !== state.currentSeat && isRedCard(c)) ||
      (hasGeneral(state, p, 'shengzhaoyun') && c.suit === 'heart') ||
      canExpansionCardAs(state, p, c, 'peach', hasGeneral)
  );
  const wineCards = responderSeat === dyingSeat ? p.mainHand.filter((c) => c.name === '酒') : [];
  const canDdzStack = p.extraBasicBonus >= 1;
  const canUnoStack = p.unoStack >= 1;
  return {
    peachCards,
    wineCards,
    canDdzStack,
    canUnoStack,
    hasAny: peachCards.length > 0 || wineCards.length > 0 || canDdzStack || canUnoStack,
  };
}

function startFlagDyingRescue(
  state: GameState,
  opts: {
    dyingSeat: Seat;
    killerSeat: Seat;
    flagNodeId: string;
    sourceType: 'chess_attack' | 'missile';
    attackerNodeId?: string;
    resumeMissileQueue?: Seat[];
    resumeMissileReason?: string;
    resumeChain?: DdzChainState;
    damageCards?: SgsCard[];
    isCardlessSha?: boolean;
  }
): boolean {
  const flagPiece = state.board[opts.flagNodeId];
  if (!flagPiece || flagPiece.kind !== 'flag') return false;
  flagPiece.revealed = true;
  const dyingPlayer = state.players[opts.dyingSeat];
  dyingPlayer.flagRevealed = true;

  // 庞统【限定技·涅槃】
  if (state.enableGenerals && !dyingPlayer.eliminated && !hasGeneral(state, dyingPlayer, 'pangtong') && !hasUsedLimited(dyingPlayer, 'niepan')) {
    activatePendingGeneralIfMatches(state, dyingPlayer, 'pangtong', '【限定技·涅槃】');
  }
  if (state.enableGenerals && !dyingPlayer.eliminated && hasGeneral(state, dyingPlayer, 'pangtong') && !hasUsedLimited(dyingPlayer, 'niepan')) {
    markLimitedUsed(dyingPlayer, 'niepan');
    if (dyingPlayer.mainHand.length > 0) {
      state.mainDiscard.push(...dyingPlayer.mainHand);
      dyingPlayer.mainHand = [];
    }
    dyingPlayer.chained = false;
    drawMainCards(state, opts.dyingSeat, 3);
    dyingPlayer.extraBasicBonus += 1;
    addLog(state, 'general', `👑✨ ${SEAT_SHORT[opts.dyingSeat]}军·庞统发动【限定技·涅槃】！重置连环、重摸 3 张牌并挽救军旗！`);
    emitEffect(state, 'peach', opts.dyingSeat, opts.dyingSeat, `🔥 庞统·涅槃重生！`);
    if (opts.sourceType === 'chess_attack' && opts.attackerNodeId && state.board[opts.attackerNodeId]) {
      const atk = state.board[opts.attackerNodeId]!;
      state.board[opts.attackerNodeId] = null;
      handlePieceKilled(state, atk.owner, atk.kind, opts.dyingSeat);
    }
    return true;
  }

  // 周泰【不屈】
  if (state.enableGenerals && !dyingPlayer.eliminated && !hasGeneral(state, dyingPlayer, 'zhoutai') && (dyingPlayer.markerPiles?.['创']?.length ?? 0) < 3) {
    activatePendingGeneralIfMatches(state, dyingPlayer, 'zhoutai', '【不屈】');
  }
  if (state.enableGenerals && !dyingPlayer.eliminated && hasGeneral(state, dyingPlayer, 'zhoutai') && (dyingPlayer.markerPiles?.['创']?.length ?? 0) < 3) {
    const chuang = drawTopJudgeCard(state);
    if (chuang) {
      const idx = state.mainDiscard.findIndex((c) => c.id === chuang.id);
      if (idx !== -1) state.mainDiscard.splice(idx, 1);
      addCardToMarkerPile(dyingPlayer, '创', chuang);
      addLog(state, 'general', `👑 ${SEAT_SHORT[opts.dyingSeat]}军·周泰【不屈】叠置「创」${formatCardShort(chuang)}（当前 ${dyingPlayer.markerPiles?.['创']?.length ?? 0}/3），护住军旗不倒！`);
      emitEffect(state, 'peach', opts.dyingSeat, opts.dyingSeat, `🛡 周泰·不屈护旗！`);
      if (opts.sourceType === 'chess_attack' && opts.attackerNodeId && state.board[opts.attackerNodeId]) {
        const atk = state.board[opts.attackerNodeId]!;
        state.board[opts.attackerNodeId] = null;
        handlePieceKilled(state, atk.owner, atk.kind, opts.dyingSeat);
      }
      return true;
    }
  }

  const candidates: Seat[] = [opts.dyingSeat, getTeammate(opts.dyingSeat)];
  const queue = candidates.filter(
    (s) => !state.players[s].eliminated && getFlagRescueOptions(state, s, opts.dyingSeat).hasAny
  );
  if (queue.length === 0) return false;

  state.pendingPrompt = {
    kind: 'FLAG_DYING_RESCUE',
    dyingSeat: opts.dyingSeat,
    killerSeat: opts.killerSeat,
    flagNodeId: opts.flagNodeId,
    sourceType: opts.sourceType,
    attackerNodeId: opts.attackerNodeId,
    queue,
    resumeMissileQueue: opts.resumeMissileQueue,
    resumeMissileReason: opts.resumeMissileReason,
    resumeChain: opts.resumeChain,
    damageCards: opts.damageCards,
    isCardlessSha: opts.isCardlessSha,
  };
  addLog(
    state,
    'sgs',
    `🆘 ${SEAT_SHORT[opts.dyingSeat]}军军旗濒死求桃！（${opts.sourceType === 'chess_attack' ? '敌方扛旗进攻' : '导弹来袭'}）等待 ${queue.map((s) => `${SEAT_SHORT[s]}军`).join(' / ')} 救援…`
  );
  return true;
}

function resumeAfterFlagPrompt(
  state: GameState,
  prompt: Extract<PendingPrompt, { kind: 'FLAG_DYING_RESCUE' }>
): void {
  if (state.phase === 'ended') return;
  if (prompt.resumeMissileQueue) {
    const rest = prompt.resumeMissileQueue.filter((s) => getMissileEligibleTargets(state.board, s).length > 0);
    if (rest.length > 0) {
      state.pendingPrompt = {
        kind: 'MISSILE_TARGET',
        queue: rest,
        sourceReason: prompt.resumeMissileReason ?? '导弹打击',
        resumeChain: prompt.resumeChain,
      };
      return;
    }
  }
  if (prompt.resumeChain) {
    advanceDdzChain(state, prompt.resumeChain);
    return;
  }
  maybeCompleteEndMahjongPhase(state);
}

function inflictPieceLoss(
  state: GameState,
  targetSeat: Seat,
  sourceSeat: Seat,
  rawCount: number,
  element?: 'fire' | 'thunder',
  allowChain = true,
  reason = '锦囊打击',
  campProtected = true,
  damageSource?: DamageSourceMeta
): void {
  const target = state.players[targetSeat];
  if (target.eliminated || rawCount <= 0) return;

  if (tryShengzhugeliangDawu(state, target, element, B1_HOOKS)) return;
  if (tryLujiNegatePieceLoss(state, target, B1_HOOKS)) return;

  let count = rawCount;
  if (element === 'fire' && getSkillFlag<boolean>(target, 'kuangfengMarked', false)) {
    count += 1;
    addLog(state, 'general', `🌪 ${SEAT_SHORT[targetSeat]}军处于【狂风】标记下，火焰打击 +1！`);
  }
  if (target.equipment.armor?.name === '藤甲' && element === 'fire') {
    count += 1;
    addLog(state, 'sgs', `🔥 ${SEAT_SHORT[targetSeat]}军【藤甲】引燃，额外多损失 1 枚棋子！`);
  }
  if (target.equipment.armor?.name === '白银狮子' && count > 1) {
    count = 1;
    addLog(state, 'sgs', `🛡 ${SEAT_SHORT[targetSeat]}军【白银狮子】减伤：最多损失 1 枚棋子！`);
  }

  for (let k = 0; k < count; k++) {
    if (target.eliminated) break;
    const allNonFlag = Object.entries(state.board).filter(
      ([, p]) => p && p.owner === targetSeat && p.kind !== 'flag'
    );
    // Strict Camp + Back-2-Rows Protection: outside-camp AND not in own last 2 rows (lr >= 4) when campProtected is true!
    const outsideCamps = allNonFlag.filter(([id]) => {
      const n = TOPOLOGY.nodes[id];
      return n.kind !== 'camp' && !(n.ownerSeat === targetSeat && (n.lr ?? -1) >= 4);
    });
    if (campProtected && outsideCamps.length === 0 && allNonFlag.length > 0) {
      addLog(state, 'chess', `🏰 ${SEAT_SHORT[targetSeat]}军前线营外无目标（行营与后两排受保护），免疫本次【${reason}】！`);
      break;
    }
    const candidates = outsideCamps.length > 0 ? outsideCamps : allNonFlag;
    if (candidates.length === 0) {
      const flagId = findFlagNodeId(state.board, targetSeat);
      if (flagId && state.board[flagId]) {
        if (state.board[flagId]!.revealed) {
          state.board[flagId] = null;
          handlePieceKilled(state, targetSeat, 'flag', sourceSeat, damageSource);
        } else {
          state.board[flagId]!.revealed = true;
          target.flagRevealed = true;
          addLog(state, 'chess', `🚩 ${SEAT_SHORT[targetSeat]}军已无守军，军旗被迫明示！`);
        }
      }
      break;
    }
    const pickIdx = Math.floor(randNext(state) * candidates.length);
    const [nid, piece] = candidates[pickIdx];
    state.board[nid] = null;
    state.lastMissile = {
      id: state.nextLogId,
      fromSeat: sourceSeat,
      targetNodeId: nid,
      destroyedLabel: `${PIECE_META[piece!.kind].label}`,
      timestamp: Date.now(),
    };
    addLog(
      state,
      'sgs',
      `💥 ${reason}：${SEAT_SHORT[targetSeat]}军损失【${PIECE_META[piece!.kind].label}】`
    );
    handlePieceKilled(state, targetSeat, piece!.kind, sourceSeat, damageSource);
  }

  // 铁索连环传导属性伤害（行营免疫）
  if (allowChain && element && target.chained) {
    target.chained = false;
    addLog(state, 'sgs', `⛓ ${SEAT_SHORT[targetSeat]}军铁索连环触发属性传导！`);
    const others = state.players.filter(
      (p) => p.seat !== targetSeat && !p.eliminated && p.chained
    );
    for (const other of others) {
      other.chained = false;
      inflictPieceLoss(state, other.seat, sourceSeat, 1, element, false, '铁索连环传导', true, damageSource);
    }
  }
}

function destroySpecificPiece(
  state: GameState,
  nodeId: string,
  sourceSeat: Seat,
  reason: string,
  element?: 'fire' | 'thunder',
  allowChain = true,
  skipAutoTengjia = false,
  damageSource?: DamageSourceMeta
): boolean {
  const piece = state.board[nodeId];
  if (!piece || piece.kind === 'flag') return false;
  const owner = piece.owner;
  const kind = piece.kind;
  const target = state.players[owner];
  state.board[nodeId] = null;
  state.lastCombatNodeId = nodeId;
  state.lastMissile = {
    id: state.nextLogId,
    fromSeat: sourceSeat,
    targetNodeId: nodeId,
    destroyedLabel: `${PIECE_META[kind].label}`,
    timestamp: Date.now(),
  };
  addLog(state, 'sgs', `💥 ${reason}：${SEAT_SHORT[owner]}军损失【${PIECE_META[kind].label}】`);
  handlePieceKilled(state, owner, kind, sourceSeat, damageSource);

  if (!skipAutoTengjia && element === 'fire' && !target.eliminated && target.equipment.armor?.name === '藤甲') {
    inflictPieceLoss(state, owner, sourceSeat, 1, 'fire', false, `${reason}引燃藤甲`, true, damageSource);
  }
  if (allowChain && element && !target.eliminated && target.chained) {
    target.chained = false;
    addLog(state, 'sgs', `⛓ ${SEAT_SHORT[owner]}军铁索连环触发属性传导！`);
    const others = state.players.filter((p) => p.seat !== owner && !p.eliminated && p.chained);
    for (const other of others) {
      other.chained = false;
      inflictPieceLoss(state, other.seat, sourceSeat, 1, element, false, '铁索连环传导', true, damageSource);
    }
  }
  return true;
}

function executeInPlaceChessClash(
  state: GameState,
  atkNodeId: string,
  defNodeId: string,
  atkSeat: Seat,
  damageSource?: DamageSourceMeta
): void {
  const attacker = state.board[atkNodeId];
  const defender = state.board[defNodeId];
  if (!attacker || !defender) return;

  const p = state.players[atkSeat];
  const defPlayer = state.players[defender.owner];
  attacker.revealed = true;
  defender.revealed = true;
  state.lastCombatNodeId = defNodeId;

  let horseBonus = 0;
  const atkMeta = PIECE_META[attacker.kind];
  let rankBonus = 0;
  if (atkMeta.infantry && atkMeta.rank < 7 && defender.kind !== 'mine' && defender.kind !== 'bomb' && defender.kind !== 'flag') {
    if (p.equipment.horseMinus) rankBonus += 1;
    if (hasGeneral(state, p, 'pangde')) rankBonus += 1;
    if (defPlayer.equipment.horsePlus) rankBonus -= 1;
    if (p.equipment.weapon?.name === '古锭刀' && defPlayer.mainHand.length === 0) rankBonus += 1;
  }
  const outcome = resolvePieceCombat(attacker, defender, p.engineerBuffRounds > 0, rankBonus, false);
  emitEffect(
    state,
    'sha',
    atkSeat,
    defender.owner,
    `🗡 借刀对碰：${PIECE_META[attacker.kind].label} ⚔ ${PIECE_META[defender.kind].label}`,
    atkNodeId,
    defNodeId
  );
  addLog(state, 'chess', `🗡 【借刀杀人】原地对碰：${SEAT_SHORT[atkSeat]}军 vs ${SEAT_SHORT[defender.owner]}军 — ${outcome.summary}`);

  if (outcome.result === 'attacker_wins' || outcome.result === 'flag_captured') {
    state.board[defNodeId] = null;
    handlePieceKilled(state, defender.owner, defender.kind, atkSeat, damageSource);
    if (defender.kind === 'mine' && state.phase !== 'ended') {
      drawMainCards(state, atkSeat, 2);
      addLog(state, 'chess', `🎁 排雷缴获物资！${SEAT_SHORT[atkSeat]}军摸 2 张主牌！`);
    }
    if ((defender.kind === 'commander' || defender.kind === 'corps') && state.phase !== 'ended') {
      p.extraBasicBonus += 1;
      addLog(state, 'chess', `🏅 斩杀敌方${PIECE_META[defender.kind].label}！获得 +1 额外基本牌！`);
    }
    if (state.phase !== 'ended' && hasGeneral(state, p, 'weiyan')) {
      drawMainCards(state, atkSeat, 1);
      addLog(state, 'general', `👑 ${SEAT_SHORT[atkSeat]}军·魏延【狂骨】近战得手，摸 1 张主牌！`);
    }
    if (state.phase !== 'ended' && hasGeneral(state, p, 'zhurong') && defPlayer.mainHand.length > 0 && runPindian(state, atkSeat, defender.owner)) {
      const idx = Math.floor(randNext(state) * defPlayer.mainHand.length);
      const stolen = defPlayer.mainHand.splice(idx, 1)[0];
      p.mainHand.push(stolen);
      syncUnoCalledFlag(p);
      syncUnoCalledFlag(defPlayer);
      addLog(state, 'general', `👑 ${SEAT_SHORT[atkSeat]}军·祝融【烈刃】拼点胜出，夺得 ${formatCardShort(stolen)}！`);
    }
    if (state.phase !== 'ended' && hasGeneral(state, p, 'dongzhuo') && defender.owner !== atkSeat) {
      const jc = drawTopJudgeCard(state);
      if (jc && jc.suit === 'spade') {
        drawMainCards(state, atkSeat, 1);
        addLog(state, 'general', `👑 ${SEAT_SHORT[atkSeat]}军·董卓【暴虐】判定 ${formatCardShort(jc)} 为黑桃，摸 1 张主牌！`);
      }
    }
    triggerQilinBow(state, atkSeat, defender.owner);
    if (p.equipment.weapon?.name === '寒冰剑' && defPlayer.mainHand.length > 0 && state.phase !== 'ended') {
      if (!p.isBot && !state.pendingPrompt && defPlayer.mainHand.length > 1) {
        state.pendingPrompt = {
          kind: 'TRICK_ZONE_PICK',
          casterSeat: atkSeat,
          targetSeat: defender.owner,
          trickName: '寒冰剑',
          handOnly: true,
        };
      } else {
        applyTrickZonePick(state, atkSeat, defender.owner, '寒冰剑', 'hand', undefined, false, defPlayer.mainHand.length === 1 ? 0 : undefined);
      }
    }
  } else if (outcome.result === 'defender_wins') {
    state.board[atkNodeId] = null;
    handlePieceKilled(state, atkSeat, attacker.kind, defender.owner);
  } else {
    state.board[atkNodeId] = null;
    state.board[defNodeId] = null;
    handlePieceKilled(state, atkSeat, attacker.kind, defender.owner);
    handlePieceKilled(state, defender.owner, defender.kind, atkSeat, damageSource);
  }
}

export function getScoutEligibleNodeIds(board: GameState['board'], pickerSeat: Seat, targetSeat?: Seat): string[] {
  const candidates: string[] = [];
  for (const [id, piece] of Object.entries(board)) {
    if (!piece || piece.revealed) continue;
    // 两个大本营一视同仁：均不可侦察，避免泄露军旗位置
    if (piece.kind === 'flag' || TOPOLOGY.nodes[id]?.kind === 'hq') continue;
    if (targetSeat !== undefined) {
      if (piece.owner === targetSeat) candidates.push(id);
    } else if (isEnemy(pickerSeat, piece.owner)) {
      candidates.push(id);
    }
  }
  return candidates;
}

function revealRandomEnemyPiece(state: GameState, seat: Seat, targetSeat?: Seat): boolean {
  const candidates = getScoutEligibleNodeIds(state.board, seat, targetSeat);
  if (candidates.length === 0) return false;
  const pickId = candidates[Math.floor(randNext(state) * candidates.length)];
  const piece = state.board[pickId]!;
  piece.revealed = true;
  addLog(state, 'ddz', `🔍 侦察成功！揭示 ${SEAT_SHORT[piece.owner]}军暗棋【${PIECE_META[piece.kind].label}】`);
  return true;
}

function grantUnoClearStackIfCleared(state: GameState, seat: Seat, playedUnoCard: boolean): void {
  if (!playedUnoCard) return;
  const player = state.players[seat];
  if (!player || player.eliminated) return;
  if (player.mainHand.some((c) => c.category === 'uno')) return;
  player.unoStack += 1;
  addLog(
    state,
    'uno',
    `🎴✨ ${SEAT_SHORT[seat]}军打完手上所有 UNO 牌！额外获得 +1【UNO叠层】（当前 ×${player.unoStack}，手牌上限+1且可当 🍑桃/🍶酒）！`
  );
}

function checkZeroCardUnoBurst(state: GameState, seat: Seat): void {
  const player = state.players[seat];
  if (player.eliminated || player.mainHand.length > 0) return;

  addLog(state, 'uno', `🎉 ${SEAT_SHORT[seat]}军打空主手牌！触发【UNO 清手大爆发】！`);
  for (const p of state.players) {
    if (!p.eliminated && isEnemy(seat, p.seat)) {
      inflictPieceLoss(state, p.seat, seat, 1, undefined, false, 'UNO 清手爆破');
    }
  }
  player.unoCalled = false;
}

// ===== Turn Start & Advance =====
function advanceToSeat(state: GameState, targetSeat: Seat): void {
  if (state.phase === 'ended') return;

  let cur = targetSeat;
  let guard = 0;
  while (guard++ < 8) {
    const p = state.players[cur];
    if (p.eliminated) {
      cur = nextSeat(cur, state.turnDirection);
      continue;
    }
    const skipIdx = state.skipSeats.indexOf(cur);
    if (skipIdx !== -1) {
      state.skipSeats.splice(skipIdx, 1);
      addLog(state, 'uno', `⊘ ${SEAT_SHORT[cur]}军被【UNO 跳过】剥夺本回合（延时锦囊保留至下回合，主牌/军棋/麻将均跳过）！`);
      cur = nextSeat(cur, state.turnDirection);
      continue;
    }
    break;
  }

  // Apply queued 排兵布阵 general swaps BEFORE the upcoming turn begins!
  applyPendingGeneralSwaps(state, cur, '回合开始');

  state.currentSeat = cur;
  state.turnPhase = 'action';
  state.turn += 1;
  const p = state.players[cur];
  p.offTurnSwapUsed = false;
  const caocaoExtra = p.caocaoBonusSha ?? 0;
  p.caocaoBonusSha = 0;
  state.turnFlags = {
    movedPiece: false,
    baseMovesUsed: 0,
    extraMovesRemaining: p.extraChessBonus,
    discardedMahjong: false,
    playedShaCount: 0,
    caocaoExtraFreeSha: caocaoExtra,
    usedWineThisTurn: false,
    playedCardsCount: 0,
    usedZhangFeiUnblock: false,
    gangKaiPending: false,
  };
  if (caocaoExtra > 0) {
    addLog(state, 'general', `👑 ${SEAT_SHORT[cur]}军·曹操【奸雄】生效：本回合可额外出 ${caocaoExtra} 张【杀】进攻！`);
  }
  p.extraChessBonus = 0;
  p.usedSkillThisTurn = false;
  p.usedSkillsThisTurn = [];
  p.usedKillThisTurn = false;
  p.jushouHandBonus = 0;
  p.xingshangCountThisTurn = 0;
  p.tianxiangUsedThisTurn = false;
  p.beigeUsedThisTurn = false;
  p.shuangxiongColor = null;
  p.wineActive = false;
  p.leBuSiShuActive = false;
  p.bingLiangActive = false;
  if (p.engineerBuffRounds > 0 && p.engineerBuffRounds < 999) {
    p.engineerBuffRounds -= 1;
    if (p.engineerBuffRounds === 0) {
      addLog(state, 'ddz', `${SEAT_SHORT[cur]}军的【✈️ 空降工兵】BUFF 已结束`);
    }
  }

  // 左慈【化身】
  if (state.enableGenerals && hasGeneral(state, p, 'zuoci')) {
    const pool = getEnabledGeneralIds(state.enabledPacks).filter(
      (id) => id !== 'zuoci' && id !== p.zuociAvatarGeneralId,
    );
    const picked = pool[Math.floor(randNext(state) * pool.length)];
    p.zuociAvatarGeneralId = picked;
    addLog(state, 'general', `👑 ${SEAT_SHORT[cur]}军·左慈【化身】本回合化身为【${GENERALS[picked].name}】（${GENERALS[picked].skillNames.join('·')}）！`);
  }

  // 觉醒技检测（自立 / 凿险 / 志继 / 魂姿）
  if (state.enableGenerals) {
    if (hasGeneral(state, p, 'zhonghui') && !hasAwakened(p, 'zili') && (p.markerPiles?.['权']?.length ?? 0) >= 3) {
      markAwakened(p, 'zili');
      drawMainCards(state, cur, 2);
      addLog(state, 'general', `👑⚡ ${SEAT_SHORT[cur]}军·钟会【权】达 3 张，觉醒【自立】！摸 2 张牌并解锁主动技【排异】！`);
    }
    if (hasGeneral(state, p, 'dengai') && !hasAwakened(p, 'zaoxian') && (p.markerPiles?.['田']?.length ?? 0) >= 3) {
      markAwakened(p, 'zaoxian');
      addLog(state, 'general', `👑⚡ ${SEAT_SHORT[cur]}军·邓艾【田】达 3 张，觉醒【凿险】！解锁主动技【急袭】！`);
    }
    if (hasGeneral(state, p, 'jiangwei') && !hasAwakened(p, 'zhiji') && p.mainHand.length === 0) {
      markAwakened(p, 'zhiji');
      drawMainCards(state, cur, 2);
      addLog(state, 'general', `👑⚡ ${SEAT_SHORT[cur]}军·姜维手牌为空，觉醒【志继】！摸 2 张牌并获得【观星】！`);
    }
    if (hasGeneral(state, p, 'sunce') && !hasAwakened(p, 'hunzi') && p.fallenPieces.length >= 4) {
      markAwakened(p, 'hunzi');
      drawMainCards(state, cur, 1);
      addLog(state, 'general', `👑⚡ ${SEAT_SHORT[cur]}军·孙策阵亡 ≥4 枚棋子，觉醒【魂姿】！获得【英姿】与【英魂】！`);
    }
  }

  // Batch 1 turn start (甄姬洛神/陆绩整论/觉醒/重置每回合战力与状态)
  onTurnStartBatch1(state, cur, B1_HOOKS);
  setSkillFlag(p, 'jiuyuanUsed', false);

  addLog(state, 'system', `—— 第 ${state.turn} 回合：${SEAT_NAMES[cur]} 行动（${state.turnDirection === 1 ? '↻顺时针' : '↺逆时针'}）——`);

  // Judge phase for delay tricks (with animated flip + 司马懿【鬼才】/张角【鬼道】!)
  const delays = [...p.delayTricks];
  p.delayTricks = [];

  // 太阳神三国杀 5-Card 【观星】（诸葛亮 或 觉醒姜维【志继】）— 判定阶段前观看牌堆顶 5 张！
  if (state.enableGenerals && (hasGeneral(state, p, 'zhugeliang') || (hasGeneral(state, p, 'jiangwei') && hasAwakened(p, 'zhiji')))) {
    const gxCards = drawTopCardsForGuanxing(state, 5);
    if (gxCards.length > 0) {
      state.pendingPrompt = {
        kind: 'GUANXING_PICK',
        seat: cur,
        cards: gxCards,
        pendingDelays: delays,
      };
      addLog(state, 'general', `👑 ${SEAT_SHORT[cur]}军·诸葛亮发动【观星】，观览牌堆顶 ${gxCards.length} 张牌并调整牌序！`);
      return;
    }
  }
  processDelayTricksQueue(state, cur, delays);
}

function startTurnDrawPhase(state: GameState, cur: Seat): void {
  if (state.phase === 'ended') return;
  const p = state.players[cur];
  if (p.eliminated) return;

  if (!hasAnyLegalMove(state.board, cur, p.engineerBuffRounds > 0) || p.leBuSiShuActive) {
    state.turnFlags.movedPiece = true;
  }

  if (p.bingLiangActive) {
    state.turnFlags.discardedMahjong = true;
    addLog(state, 'sgs', `🌾 ${SEAT_SHORT[cur]}军受【兵粮寸断】影响，本回合跳过摸 4 张主牌与麻将摸弃（可正常出牌与移动军棋）！`);
    return;
  }

  drawMahjongTile(state, cur);

  // 孙坚 / 孙策(觉醒)【英魂】
  if (state.enableGenerals && (hasGeneral(state, p, 'sunjian') || (hasGeneral(state, p, 'sunce') && hasAwakened(p, 'hunzi'))) && p.fallenPieces.length >= 2) {
    const enemy = state.players.find((x) => !x.eliminated && isEnemy(cur, x.seat) && x.mainHand.length > 0);
    if (enemy) {
      drawMainCards(state, cur, 1);
      const drop = enemy.mainHand.pop()!;
      state.mainDiscard.push(drop);
      syncUnoCalledFlag(enemy);
      addLog(state, 'general', `👑 ${SEAT_SHORT[cur]}军·【英魂】摸 1 张并令 ${SEAT_SHORT[enemy.seat]}军弃置 ${formatCardShort(drop)}！`);
    }
  }

  // 孟获【再起】
  if (state.enableGenerals && hasGeneral(state, p, 'menghuo') && p.fallenPieces.length >= 3) {
    const zq = drawTopJudgeCard(state);
    if (zq && isRedCard(zq)) {
      drawMainCards(state, cur, 1);
      addLog(state, 'general', `👑 ${SEAT_SHORT[cur]}军·孟获【再起】亮出红色 ${formatCardShort(zq)}，额外摸 1 张！`);
    }
  }

  // 颜良文丑【双雄】
  if (state.enableGenerals && hasGeneral(state, p, 'yanliangwenchou')) {
    const sx = drawTopJudgeCard(state);
    if (sx) {
      p.shuangxiongColor = isRedCard(sx) ? 'red' : 'black';
      addLog(state, 'general', `👑 ${SEAT_SHORT[cur]}军·颜良文丑【双雄】判定 ${formatCardShort(sx)}（${p.shuangxiongColor === 'red' ? '红' : '黑'}），本回合可将异色牌当【决斗】！`);
    }
  }

  if (hasGeneral(state, p, 'zhangliao')) {
    const eligibleTargets = state.players
      .filter((x) => !x.eliminated && isEnemy(cur, x.seat) && x.mainHand.length > 0)
      .map((x) => x.seat);
    if (eligibleTargets.length > 0) {
      state.pendingPrompt = {
        kind: 'TUXI_CHOICE',
        seat: cur,
        eligibleTargets,
        maxTargets: Math.min(2, eligibleTargets.length),
      };
      addLog(
        state,
        'general',
        `👑 张辽【突袭】触发：可放弃摸 1～${Math.min(2, eligibleTargets.length)} 张牌，从敌方各抽取 1 张主牌！`
      );
      return;
    }
  }

  let drawCount = 4;
  if (hasGeneral(state, p, 'lusu')) {
    drawCount += 2;
    addLog(state, 'general', `👑 ${SEAT_SHORT[cur]}军·鲁肃【好施】摸牌阶段额外摸 2 张！`);
  }
  if (hasGeneral(state, p, 'sunce') && hasAwakened(p, 'hunzi')) {
    drawCount += 1;
    addLog(state, 'general', `👑 ${SEAT_SHORT[cur]}军·孙策【英姿】摸牌阶段额外摸 1 张！`);
  }
  const b1Draw = onDrawPhaseBatch1(state, cur, drawCount, B1_HOOKS);
  if (!b1Draw.handled) {
    drawMainCards(state, cur, drawCount + b1Draw.drawDelta);
  }
}

function resolveDelayTrickJudge(
  state: GameState,
  cur: Seat,
  dt: SgsCard,
  judgeCard: SgsCard,
  remainingDelays: SgsCard[],
  replacedBySeat?: Seat,
  replacedCard?: SgsCard
): void {
  const p = state.players[cur];
  const effective = replacedCard ?? judgeCard;
  const repNote =
    replacedBySeat !== undefined && replacedCard
      ? `（${SEAT_SHORT[replacedBySeat]}军·司马懿【鬼才】改判为 ${formatCardShort(replacedCard)}）`
      : '';

  if (dt.name === '闪电') {
    const hit = getEffectiveSuit(state, p, effective) === 'spade' && effective.rank >= 2 && effective.rank <= 9;
    emitJudgeEvent(
      state,
      cur,
      '闪电',
      judgeCard,
      hit,
      hit ? '⚡ 黑桃2-9！闪电劈中！' : '未劈中，传给下家',
      replacedBySeat,
      replacedCard
    );
    if (hit) {
      addLog(state, 'sgs', `⚡ ${SEAT_SHORT[cur]}军【闪电】判定 ${formatCardShort(judgeCard)}${repNote} → 命中！劈掉最多 3 枚营外棋子并传导连环！`);
      emitEffect(state, 'thunder_sha', cur, cur, `⚡ 闪电劈中 ${SEAT_SHORT[cur]}军`);
      state.mainDiscard.push(dt);
      const hitCount = p.equipment.armor?.name === '白银狮子' ? 1 : 3;
      if (p.equipment.armor?.name === '白银狮子') {
        addLog(state, 'sgs', `🛡 ${SEAT_SHORT[cur]}军【白银狮子】减伤：【闪电】最多损失 1 枚棋子！`);
      }
      const pickerSeat: Seat =
        !state.players[0].eliminated && isEnemy(0, cur)
          ? 0
          : (state.players.find((x) => !x.eliminated && isEnemy(x.seat, cur))?.seat ?? cur);
      const lightningPicks: OutsidePickItem[] = [];
      if (getTrickEligibleTargets(state.board, cur).length > 0) {
        lightningPicks.push({
          pickerSeat,
          targetSeat: cur,
          count: hitCount,
          reason: '闪电劈中',
          element: 'thunder',
          damageCards: [dt],
        });
      } else {
        addLog(state, 'chess', `🏰 ${SEAT_SHORT[cur]}军前线营外无目标（行营与后两排受保护），免疫本次【闪电劈中】！`);
      }
      lightningPicks.push(...collectChainPicks(state, cur, pickerSeat, 'thunder', '铁索连环传导', { cards: [dt] }));
      if (startOrQueueOutsidePicks(state, lightningPicks)) {
        if (state.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
          state.pendingPrompt.afterPicksContinueTurnStart = { seat: cur, remainingDelays };
        }
        return;
      }
    } else {
      const nextS = nextSeat(cur, state.turnDirection);
      state.players[nextS].delayTricks.push(dt);
      addLog(state, 'sgs', `⚡ ${SEAT_SHORT[cur]}军【闪电】判定 ${formatCardShort(judgeCard)}${repNote} → 未命中，移交给 ${SEAT_SHORT[nextS]}军`);
    }
  } else if (dt.name === '乐不思蜀') {
    const hit = getEffectiveSuit(state, p, effective) !== 'heart';
    emitJudgeEvent(
      state,
      cur,
      '乐不思蜀',
      judgeCard,
      hit,
      hit ? '非红桃！本回合无法出主牌与移动军棋（可正常摸弃主牌与摸弃麻将）' : '红桃天过！判定失效',
      replacedBySeat,
      replacedCard
    );
    if (hit) {
      p.leBuSiShuActive = true;
      addLog(state, 'sgs', `🎭 ${SEAT_SHORT[cur]}军【乐不思蜀】判定 ${formatCardShort(judgeCard)}${repNote} → 生效！本回合无法出主牌与移动军棋（可正常摸弃主牌与摸弃麻将）！`);
    } else {
      addLog(state, 'sgs', `🎭 ${SEAT_SHORT[cur]}军【乐不思蜀】判定 ${formatCardShort(judgeCard)}${repNote} → 失效！`);
    }
    state.mainDiscard.push(dt);
  } else if (dt.name === '兵粮寸断') {
    const hit = getEffectiveSuit(state, p, effective) !== 'club';
    emitJudgeEvent(
      state,
      cur,
      '兵粮寸断',
      judgeCard,
      hit,
      hit ? '非梅花！本回合跳过摸主牌与摸弃麻将（可正常出牌与移动军棋）' : '梅花天过！判定失效',
      replacedBySeat,
      replacedCard
    );
    if (hit) {
      p.bingLiangActive = true;
      addLog(state, 'sgs', `🌾 ${SEAT_SHORT[cur]}军【兵粮寸断】判定 ${formatCardShort(judgeCard)}${repNote} → 生效！本回合跳过摸 4 张主牌与麻将摸弃（可正常出牌与移动军棋）！`);
    } else {
      addLog(state, 'sgs', `🌾 ${SEAT_SHORT[cur]}军【兵粮寸断】判定 ${formatCardShort(judgeCard)}${repNote} → 失效！`);
    }
    state.mainDiscard.push(dt);
  }

  processDelayTricksQueue(state, cur, remainingDelays);
}

function processDelayTricksQueue(state: GameState, cur: Seat, remainingDelays: SgsCard[]): void {
  if (state.phase === 'ended') return;
  if (remainingDelays.length === 0) {
    startTurnDrawPhase(state, cur);
    return;
  }
  const [dt, ...rest] = remainingDelays;
  const judge = drawTopJudgeCard(state);
  if (!judge) {
    processDelayTricksQueue(state, cur, rest);
    return;
  }
  const mod = findGuicaiModifier(state);
  if (mod !== null) {
    const modLabel = mod.kind === 'guidao' ? '张角【鬼道】' : '司马懿【鬼才】';
    emitJudgeEvent(
      state,
      cur,
      dt.name as '闪电' | '乐不思蜀' | '兵粮寸断',
      judge,
      false,
      `等待 ${SEAT_SHORT[mod.seat]}军·${modLabel}是否改判…`
    );
    state.pendingPrompt = {
      kind: 'SIMAYI_GUICAI',
      simayiSeat: mod.seat,
      modifierKind: mod.kind,
      judgeTargetSeat: cur,
      trickName: dt.name as '闪电' | '乐不思蜀' | '兵粮寸断',
      judgeCard: judge,
      delayCard: dt,
      remainingDelays: rest,
    };
    addLog(
      state,
      'general',
      `🃏 ${SEAT_SHORT[cur]}军【${dt.name}】翻出判定牌 ${formatCardShort(judge)}，等待 ${SEAT_SHORT[mod.seat]}军·${modLabel}决定是否改判！`
    );
    return;
  }
  resolveDelayTrickJudge(state, cur, dt, judge, rest);
}

function finishCurrentTurn(state: GameState): void {
  if (state.phase === 'ended') return;
  const curP = state.players[state.currentSeat];
  curP.leBuSiShuActive = false;
  curP.bingLiangActive = false;
  // 斗地主无人能接奖励跨回合保留并可叠加（满2层可无杀出杀！）
  if (state.turnFlags.extraMovesRemaining > 0) {
    curP.extraChessBonus += state.turnFlags.extraMovesRemaining;
  }
  // Batch 1 turn end hooks (貂蝉闭月/王基进趋/郝昭镇骨/周妃箜声/神刘备结营/神甘宁劫营/神司马懿连破)
  onTurnEndBatch1(state, curP.seat, B1_HOOKS);
  // 排兵布阵：回合结束阶段触发一次换将
  if (state.formationMode) {
    applyPendingGeneralSwaps(state, nextSeat(state.currentSeat, state.turnDirection), '回合结束');
  }
  // 神司马懿【连破】等额外回合优先执行
  if ((curP.extraTurnsQueued ?? 0) > 0 && !curP.eliminated) {
    curP.extraTurnsQueued = (curP.extraTurnsQueued ?? 0) - 1;
    setSkillFlag(curP, 'isExtraTurn', true);
    addLog(state, 'general', `⚡ ${SEAT_SHORT[curP.seat]}军开启【额外回合】！`);
    advanceToSeat(state, curP.seat);
    return;
  }
  setSkillFlag(curP, 'isExtraTurn', false);
  // Strictly follow seat direction (only UNO 反转 / 跳过 modify turn order!)
  advanceToSeat(state, nextSeat(state.currentSeat, state.turnDirection));
}

function maybeCompleteEndMahjongPhase(state: GameState): void {
  if (
    state.phase === 'playing' &&
    state.turnPhase === 'end_mahjong' &&
    state.turnFlags.discardedMahjong &&
    !state.pendingPrompt
  ) {
    finishCurrentTurn(state);
  }
}

// ===== Create Initial State =====
export function createInitialState(config: GameConfig): GameState {
  const seed = config.seed ?? Math.floor(Math.random() * 1_000_000);
  const state: GameState = {
    phase: 'playing',
    winnerTeam: null,
    winReason: null,
    turn: 0,
    currentSeat: 0,
    turnPhase: 'action',
    turnDirection: 1,
    skipSeats: [],
    multiplier: 1,
    enableGenerals: config.enableGenerals || Boolean(config.formationMode),
    enabledPacks:
      config.enabledPacks && config.enabledPacks.length > 0
        ? [...config.enabledPacks]
        : [...ALL_GENERAL_PACKS],
    formationMode: Boolean(config.formationMode),
    dualGenerals: Boolean(config.dualGenerals),
    enemyAutoSwap: Boolean(config.enemyAutoSwap),
    board: createInitialBoard(config.southFormation, seed),
    players: [0, 1, 2, 3].map((seat) => {
      const s = seat as Seat;
      return {
        seat: s,
        team: getTeam(s),
        name: SEAT_NAMES[s],
        isBot: config.formationMode ? true : s !== 0,
        isManaged: false,
        autoSwapGenerals: Boolean(
          config.formationMode && ((s === 0 && config.playerAutoSwap) || (s !== 0 && config.enemyAutoSwap))
        ),
        eliminated: false,
        flagRevealed: false,
        generalId: 'none' as GeneralId,
        secondaryGeneralId: 'none' as GeneralId,
        generalBench: undefined,
        pendingGeneralId: null,
        pendingSecondaryGeneralId: null,
        usedSkillsThisTurn: [],
        handLimit: 8,
        fallenPieces: [],
        chained: false,
        wineActive: false,
        engineerBuffRounds: 0,
        equipment: { weapon: null, armor: null, horsePlus: null, horseMinus: null },
        delayTricks: [],
        mainHand: [],
        unoCalled: false,
        unoStack: 0,
        mahjongHand: [],
        mahjongMelds: [],
        mahjongRiver: [],
        huTiles: [],
        lastDrawnMahjongTileId: null,
        dingque: 'wan',
        hasHu: false,
        huCount: 0,
        totalFan: 0,
        usedSkillThisTurn: false,
        usedKillThisTurn: false,
        extraBasicBonus: 0,
        extraChessBonus: 0,
        caocaoBonusSha: 0,
        leBuSiShuActive: false,
        bingLiangActive: false,
        missileHits: 0,
      };
    }) as unknown as [PlayerState, PlayerState, PlayerState, PlayerState],
    mainDeck: createMainDeck(),
    mainDiscard: [],
    unoTopCard: null,
    unoActiveColor: 'red',
    unoLastPlayedBy: null,
    openingDice: {
      dicePairs: [[1, 1], [1, 1], [1, 1], [1, 1]],
      rolls: [2, 2, 2, 2],
      winnerSeat: 0,
    },
    openingGeneralSession: null,
    mahjongWall: createMahjongWall(),
    mahjongDiscardCount: 0,
    mahjongDrawCount: 0,
    mahjongRound: 1,
    turnFlags: {
      movedPiece: false,
      baseMovesUsed: 0,
      extraMovesRemaining: 0,
      discardedMahjong: false,
      playedShaCount: 0,
      caocaoExtraFreeSha: 0,
      usedWineThisTurn: false,
      playedCardsCount: 0,
      usedZhangFeiUnblock: false,
      gangKaiPending: false,
    },
    pendingPrompt: null,
    lastPlayedInfo: '无血量纯棋局：军棋进攻需出【杀】、敌方可出【闪】躲避；每回合必移 1 军棋 + 必出 1 麻将！',
    logs: [],
    nextLogId: 1,
    lastMissile: null,
    lastEffect: null,
    lastJudge: null,
    lastCombatNodeId: null,
    rngState: seed >>> 0,
  };

  if (config.seatNames) {
    for (const s of [0, 1, 2, 3] as Seat[]) {
      if (config.seatNames[s]) state.players[s].name = config.seatNames[s]!;
    }
  }
  if (config.seatBots) {
    for (const s of [0, 1, 2, 3] as Seat[]) {
      state.players[s].isBot = config.seatBots[s];
    }
  }
  if (config.seatFormations) {
    let fSeq = 900;
    for (const s of [0, 1, 2, 3] as Seat[]) {
      const form = config.seatFormations[s];
      if (!form) continue;
      for (const n of TOPOLOGY.campNodesBySeat[s]) state.board[n.id] = null;
      for (const [id, kind] of Object.entries(form)) {
        state.board[id] = { id: `pf_${s}_${fSeq++}`, owner: s, kind, revealed: false };
      }
    }
  }

  if (state.enableGenerals) {
    const enabledPool = getEnabledGeneralIds(state.enabledPacks);
    const pool = [...enabledPool];
    shuffleInPlace(pool, state);
    if (state.formationMode) {
      for (const s of [0, 1, 2, 3] as Seat[]) {
        if (config.seatBenches?.[s]) {
          state.players[s].generalBench = [...config.seatBenches[s]!];
        } else if (config.benchMode === 'split6') {
          const sliceSize = Math.max(1, Math.floor(pool.length / 4));
          state.players[s].generalBench = pool.slice(s * sliceSize, s * sliceSize + sliceSize);
        } else {
          state.players[s].generalBench = [...enabledPool];
        }
      }
    }
    const assigned = new Set<GeneralId>();
    if (config.seatGenerals) {
      for (const s of [0, 1, 2, 3] as Seat[]) {
        const g = config.seatGenerals[s];
        if (g && g !== 'none' && enabledPool.includes(g) && (!assigned.has(g) || state.formationMode)) {
          state.players[s].generalId = g;
          assigned.add(g);
        }
      }
    } else {
      const seat0Gen: GeneralId =
        config.playerGeneral !== 'none' && enabledPool.includes(config.playerGeneral)
          ? config.playerGeneral
          : pool[0];
      state.players[0].generalId = seat0Gen;
      assigned.add(seat0Gen);
    }
    const rest = pool.filter((g) => !assigned.has(g));
    let ri = 0;
    for (const s of [0, 1, 2, 3] as Seat[]) {
      if (state.players[s].generalId === 'none') {
        state.players[s].generalId = rest[ri++] ?? pool[0];
      }
    }
    if (state.dualGenerals) {
      for (const s of [0, 1, 2, 3] as Seat[]) {
        const pl = state.players[s];
        const prefSec = config.seatSecondaryGenerals?.[s];
        if (prefSec && prefSec !== 'none' && prefSec !== pl.generalId) {
          pl.secondaryGeneralId = prefSec;
        } else {
          const bench = pl.generalBench ?? pool;
          pl.secondaryGeneralId = bench.find((g) => g !== pl.generalId && !assigned.has(g)) ?? bench.find((g) => g !== pl.generalId) ?? 'none';
        }
      }
    }
    for (const p of state.players) {
      p.handLimit = computeGeneralHandLimit(state, p);
    }
    initBatch1GameMarkers(state, B1_HOOKS);
  }

  shuffleInPlace(state.mainDeck, state);
  shuffleInPlace(state.mahjongWall, state);

  for (const s of [0, 1, 2, 3] as Seat[]) {
    drawMainCards(state, s, 8);
    for (let i = 0; i < MAHJONG_INITIAL_HAND_SIZE; i++) {
      drawMahjongTile(state, s, false);
    }
    state.players[s].dingque =
      s === 0
        ? (config.southDingque ?? chooseBestDingque(state.players[s].mahjongHand))
        : chooseBestDingque(state.players[s].mahjongHand);
    state.players[s].mahjongHand = sortMahjongHand(state.players[s].mahjongHand, state.players[s].dingque);
  }

  const topIdx = state.mainDeck.findIndex((c) => isUnoPlayableCard(c) && c.unoColor !== 'wild');
  if (topIdx !== -1) {
    const [top] = state.mainDeck.splice(topIdx, 1);
    state.unoTopCard = top;
    state.unoActiveColor = top.unoColor as UnoActiveColor;
  }

  // Opening 2d6 dice roll (re-roll ties until unique highest roller!)
  const dicePairs: [[number, number], [number, number], [number, number], [number, number]] = [
    [1, 1], [1, 1], [1, 1], [1, 1],
  ];
  const rolls: [number, number, number, number] = [0, 0, 0, 0];
  let contenders: Seat[] = [0, 1, 2, 3];
  let winnerSeat: Seat = 0;
  let rollGuard = 0;
  while (rollGuard++ < 30) {
    for (const s of contenders) {
      const d1 = 1 + Math.floor(randNext(state) * 6);
      const d2 = 1 + Math.floor(randNext(state) * 6);
      dicePairs[s] = [d1, d2];
      rolls[s] = d1 + d2;
    }
    const maxRoll = Math.max(...contenders.map((s) => rolls[s]));
    const winners = contenders.filter((s) => rolls[s] === maxRoll);
    if (winners.length === 1) {
      winnerSeat = winners[0];
      break;
    }
    contenders = winners;
  }
  state.openingDice = { dicePairs, rolls, winnerSeat };

  addLog(state, 'system', '五合一终极牌桌开局！军争(160)+四人斗地主扑克(108)+标准UNO(108)=376张混洗主牌（初始8张、每回合摸4张；UNO 2-9可当扑克打斗地主），无血量纯棋战！');
  if (!config.deferFirstTurn) {
    state.openingDiceSession = null;
    addLog(
      state,
      'system',
      `🎲 开局投骰子决定先手：南(${rolls[0]})、东(${rolls[1]})、北(${rolls[2]})、西(${rolls[3]}) → ${SEAT_SHORT[winnerSeat]}军点数最大，率先行动！`
    );
    advanceToSeat(state, config.firstSeat ?? winnerSeat);
  } else {
    state.openingDiceSession = {
      contenders: [0, 1, 2, 3],
      queueIdx: 0,
      roundNum: 1,
      dicePairs: [[0, 0], [0, 0], [0, 0], [0, 0]],
      rolls: [0, 0, 0, 0],
      winnerSeat: null,
      tieNotice: null,
    };
  }
  return state;
}

type TrickZoneKind = 'hand' | 'weapon' | 'armor' | 'horsePlus' | 'horseMinus' | 'delay';

function getTargetZoneItemCount(target: PlayerState): number {
  let n = 0;
  if (target.mainHand.length > 0) n += 1;
  if (target.equipment.weapon) n += 1;
  if (target.equipment.armor) n += 1;
  if (target.equipment.horsePlus) n += 1;
  if (target.equipment.horseMinus) n += 1;
  n += target.delayTricks.length;
  return n;
}

function applyTrickZonePick(
  state: GameState,
  casterSeat: Seat,
  targetSeat: Seat,
  trickName: '过河拆桥' | '顺手牵羊' | '寒冰剑' | '反馈',
  zone: TrickZoneKind,
  delayCardId?: string,
  reversed = false,
  handIndex?: number
): void {
  const caster = state.players[casterSeat];
  const victim = state.players[targetSeat];
  const revTag = reversed ? '（UNO反转！）' : '';

  if (zone === 'hand' && victim.mainHand.length > 0) {
    const idx =
      handIndex !== undefined && handIndex >= 0 && handIndex < victim.mainHand.length
        ? handIndex
        : Math.floor(randNext(state) * victim.mainHand.length);
    const picked = victim.mainHand.splice(idx, 1)[0];
    syncUnoCalledFlag(victim);
    const isDiscard = trickName === '过河拆桥' || trickName === '寒冰剑';
    emitEffect(state, 'card_clash', casterSeat, targetSeat, `${trickName}`, undefined, undefined, {
      subTitle: `${trickName}${revTag}`,
      outcomeText: `${SEAT_SHORT[casterSeat]}军 ${isDiscard ? '拆毁' : '夺得'} 目标手牌`,
      cards: [toEffectCardMini(`${SEAT_SHORT[targetSeat]}军`, picked, !isDiscard)],
    });
    if (trickName === '过河拆桥') {
      state.mainDiscard.push(picked);
      addLog(state, 'sgs', `${SEAT_SHORT[casterSeat]}军【过河拆桥】弃置 ${SEAT_SHORT[targetSeat]}军 1 张手牌${revTag}`);
    } else if (trickName === '寒冰剑') {
      state.mainDiscard.push(picked);
      addLog(state, 'sgs', `❄ 寒冰剑缴获：弃置 ${SEAT_SHORT[targetSeat]}军 1 张主牌！`);
    } else if (trickName === '反馈') {
      caster.mainHand.push(picked);
      syncUnoCalledFlag(caster);
      addLog(state, 'general', `👑 ${SEAT_SHORT[casterSeat]}军·司马懿【反馈】夺得 ${SEAT_SHORT[targetSeat]}军 1 张牌`);
    } else {
      caster.mainHand.push(picked);
      syncUnoCalledFlag(caster);
      addLog(state, 'sgs', `${SEAT_SHORT[casterSeat]}军【顺手牵羊】获得 ${SEAT_SHORT[targetSeat]}军 1 张手牌${revTag}`);
    }
    return;
  }

  if (zone === 'delay' && victim.delayTricks.length > 0) {
    const idx = delayCardId
      ? Math.max(0, victim.delayTricks.findIndex((d) => d.id === delayCardId))
      : 0;
    const [dt] = victim.delayTricks.splice(idx, 1);
    emitEffect(state, 'card_clash', casterSeat, targetSeat, `${trickName}`, undefined, undefined, {
      subTitle: `${trickName}${revTag}`,
      outcomeText: `${SEAT_SHORT[casterSeat]}军 ${trickName === '过河拆桥' ? '拆除' : '顺走'} 【${dt.name}】`,
      cards: [toEffectCardMini(`${SEAT_SHORT[targetSeat]}军判定`, dt, true)],
    });
    if (trickName === '过河拆桥') {
      state.mainDiscard.push(dt);
      addLog(state, 'sgs', `${SEAT_SHORT[casterSeat]}军【过河拆桥】拆除 ${SEAT_SHORT[targetSeat]}军判定区【${dt.name}】${revTag}`);
    } else {
      caster.mainHand.push(dt);
      syncUnoCalledFlag(caster);
      addLog(state, 'sgs', `${SEAT_SHORT[casterSeat]}军【顺手牵羊】顺走 ${SEAT_SHORT[targetSeat]}军判定区【${dt.name}】${revTag}`);
    }
    return;
  }

  if (zone === 'weapon' || zone === 'armor' || zone === 'horsePlus' || zone === 'horseMinus') {
    const eq = victim.equipment[zone];
    if (!eq) return;
    victim.equipment[zone] = null;
    emitEffect(state, 'card_clash', casterSeat, targetSeat, `${trickName}`, undefined, undefined, {
      subTitle: `${trickName}${revTag}`,
      outcomeText: `${SEAT_SHORT[casterSeat]}军 ${trickName === '过河拆桥' ? '拆弃' : '夺取'} 【${eq.name}】`,
      cards: [toEffectCardMini(`${SEAT_SHORT[targetSeat]}军装备`, eq, true)],
    });
    if (trickName === '过河拆桥') state.mainDiscard.push(eq);
    else {
      caster.mainHand.push(eq);
      syncUnoCalledFlag(caster);
    }
    addLog(state, 'sgs', `${SEAT_SHORT[casterSeat]}军【${trickName}】${trickName === '过河拆桥' ? '拆弃' : '夺取'} ${SEAT_SHORT[targetSeat]}军装备【${eq.name}】${revTag}`);
    if (eq.name === '白银狮子' && victim.fallenPieces.length > 0) {
      requestOrReviveFallenPiece(state, victim.seat, victim.seat, '白银狮子');
    }
    onEquipmentLostB1(state, victim, eq, B1_HOOKS);
  }
}

// ===== Helper: Execute Single-Target Trick (supports UNO Reverse!) =====
function executeSingleTargetTrick(
  state: GameState,
  sourceSeat: Seat,
  targetSeat: Seat,
  card: SgsCard,
  reversed: boolean,
  opts?: {
    sourceNodeId?: string;
    targetNodeId?: string;
    targetZone?: TrickZoneKind;
    delayCardId?: string;
  }
): void {
  const casterSeat: Seat = reversed ? targetSeat : sourceSeat;
  const victimSeat: Seat = reversed ? sourceSeat : targetSeat;
  const caster = state.players[casterSeat];
  const victim = state.players[victimSeat];

  if (card.name === '决斗') {
    // A: Our own piece MAY be inside a camp; enemy target MUST be front-line outside camp (not back 2 rows)!
    const origSrcPool = getNonFlagNodes(state.board, sourceSeat);
    const origTgtPool = getTrickEligibleTargets(state.board, targetSeat);
    const duelSourceNodeId =
      opts?.sourceNodeId && state.board[opts.sourceNodeId]?.owner === sourceSeat && state.board[opts.sourceNodeId]?.kind !== 'flag'
        ? opts.sourceNodeId
        : origSrcPool[0];
    const duelTargetNodeId =
      opts?.targetNodeId && origTgtPool.includes(opts.targetNodeId)
        ? opts.targetNodeId
        : origTgtPool[0];

    if (!duelSourceNodeId || !duelTargetNodeId) {
      addLog(state, 'sgs', `⚔ 【决斗】缺少合法参战棋子（敌方须有前线营外非旗棋子，后两排受保护），锦囊落空！`);
      return;
    }

    if (reversed) {
      addLog(state, 'sgs', `⇄ 决斗出杀顺序已反转！参战棋子不变，改为由 ${SEAT_SHORT[sourceSeat]}军先出【杀】！`);
    } else {
      addLog(state, 'sgs', `⚔ ${SEAT_SHORT[sourceSeat]}军选定棋子向 ${SEAT_SHORT[targetSeat]}军营外棋子发起【决斗】！`);
    }
    if (hasGeneral(state, caster, 'sunce')) {
      drawMainCards(state, casterSeat, 1);
      addLog(state, 'general', `👑 ${SEAT_SHORT[casterSeat]}军·孙策【激昂】使用【决斗】，摸 1 张主牌！`);
    }
    emitEffect(
      state,
      'duel',
      casterSeat,
      victimSeat,
      `${SEAT_SHORT[sourceSeat]}军 ⚔决斗 ➔ ${SEAT_SHORT[targetSeat]}军`,
      duelSourceNodeId,
      duelTargetNodeId
    );
    const isWushuang = hasGeneral(state, caster, 'lvbu') || (hasGeneral(state, caster, 'shenglvbu') && getSkillFlag<boolean>(caster, 'wuqianActive', false)) || isExpansionWushuang(state, caster, hasGeneral);
    state.pendingPrompt = {
      kind: 'SGS_RESPONSE',
      targetSeat: victimSeat,
      sourceSeat: casterSeat,
      reason: 'sha',
      cardName: '决斗',
      damage: 1,
      onResolve: 'duel_hit',
      damageCards: [card],
      duelTurnSeat: victimSeat,
      duelOtherSeat: casterSeat,
      duelSourceNodeId,
      duelTargetNodeId,
      duelOriginalSourceSeat: sourceSeat,
      requiredResponses: isWushuang ? 2 : 1,
    };
    return;
  }

  if (card.name === '火攻') {
    // C: Do NOT reveal hidden enemy pieces! Pick 1 front-line outside-camp piece (not back 2 rows) + reveal 1 hand card!
    const victimOutside = getTrickEligibleTargets(state.board, victimSeat);
    const victimNodeId =
      !reversed && opts?.targetNodeId && victimOutside.includes(opts.targetNodeId)
        ? opts.targetNodeId
        : victimOutside[0];
    if (!victimNodeId || victim.mainHand.length === 0) {
      addLog(state, 'sgs', `🔥 【火攻】${SEAT_SHORT[victimSeat]}军${!victimNodeId ? '无前线营外非旗棋子（后两排受保护）' : '无手牌可展示'}，锦囊落空！`);
      return;
    }
    if (!victim.isBot && victim.mainHand.length > 1) {
      addLog(
        state,
        'sgs',
        `🔥 ${SEAT_SHORT[casterSeat]}军选定 ${SEAT_SHORT[victimSeat]}军 1 枚营外棋子发动【火攻】${reversed ? '（UNO反转反弹！）' : ''}，等待对方自选 1 张手牌展示！`
      );
      state.pendingPrompt = {
        kind: 'HUOGONG_SHOW',
        casterSeat,
        targetSeat: victimSeat,
        targetNodeId: victimNodeId,
        reversed,
        sourceCard: card,
      };
      return;
    }
    const shownCard = victim.mainHand[victim.mainHand.length === 1 ? 0 : Math.floor(randNext(state) * victim.mainHand.length)];
    addLog(
      state,
      'sgs',
      `🔥 ${SEAT_SHORT[casterSeat]}军选定 ${SEAT_SHORT[victimSeat]}军 1 枚营外棋子发动【火攻】${reversed ? '（UNO反转反弹！）' : ''}，对方展示手牌 ${formatCardShort(shownCard)}！`
    );
    state.pendingPrompt = {
      kind: 'HUOGONG_DISCARD',
      casterSeat,
      targetSeat: victimSeat,
      targetNodeId: victimNodeId,
      shownCard,
      sourceCard: card,
    };
    return;
  }

  if (card.name === '过河拆桥' || card.name === '顺手牵羊') {
    if (card.name === '顺手牵羊' && (hasGeneral(state, victim, 'luxun') || hasExpansionImmunity(state, victim, 'shunshou', hasGeneral))) {
      addLog(state, 'general', `👑 ${SEAT_SHORT[victimSeat]}军【谦逊/奇才】免疫【顺手牵羊】！`);
      return;
    }
    const zoneCount = getTargetZoneItemCount(victim);
    if (zoneCount === 0) {
      addLog(state, 'sgs', `${SEAT_SHORT[victimSeat]}军无可${card.name === '过河拆桥' ? '拆' : '顺'}的牌或装备`);
      return;
    }
    if (opts?.targetZone) {
      applyTrickZonePick(state, casterSeat, victimSeat, card.name, opts.targetZone, opts.delayCardId, reversed);
      return;
    }
    if (!caster.isBot) {
      state.pendingPrompt = {
        kind: 'TRICK_ZONE_PICK',
        casterSeat,
        targetSeat: victimSeat,
        trickName: card.name,
        reversed,
      };
      return;
    }
    // Smart default (bots or single-option target)
    if (!isEnemy(casterSeat, victimSeat) && victim.delayTricks.length > 0) {
      applyTrickZonePick(state, casterSeat, victimSeat, card.name, 'delay', victim.delayTricks[0].id, reversed);
    } else if (victim.equipment.armor) {
      applyTrickZonePick(state, casterSeat, victimSeat, card.name, 'armor', undefined, reversed);
    } else if (victim.equipment.weapon) {
      applyTrickZonePick(state, casterSeat, victimSeat, card.name, 'weapon', undefined, reversed);
    } else if (victim.mainHand.length > 0) {
      applyTrickZonePick(state, casterSeat, victimSeat, card.name, 'hand', undefined, reversed);
    } else if (victim.equipment.horsePlus) {
      applyTrickZonePick(state, casterSeat, victimSeat, card.name, 'horsePlus', undefined, reversed);
    } else if (victim.equipment.horseMinus) {
      applyTrickZonePick(state, casterSeat, victimSeat, card.name, 'horseMinus', undefined, reversed);
    } else if (victim.delayTricks.length > 0) {
      applyTrickZonePick(state, casterSeat, victimSeat, card.name, 'delay', victim.delayTricks[0].id, reversed);
    }
    return;
  }

  if (card.name === '借刀杀人') {
    if (!victim.equipment.weapon) {
      if (reversed && getTargetZoneItemCount(victim) > 0) {
        addLog(state, 'uno', `⇄ 【借刀杀人】反转反弹！${SEAT_SHORT[victimSeat]}军无武器，改为拆毁其 1 张牌/装备！`);
        if (!caster.isBot) {
          state.pendingPrompt = {
            kind: 'TRICK_ZONE_PICK',
            casterSeat,
            targetSeat: victimSeat,
            trickName: '过河拆桥',
            reversed: true,
          };
        } else {
          const z = victim.equipment.armor ? 'armor' : victim.mainHand.length > 0 ? 'hand' : victim.equipment.horsePlus ? 'horsePlus' : victim.equipment.horseMinus ? 'horseMinus' : 'delay';
          applyTrickZonePick(state, casterSeat, victimSeat, '过河拆桥', z, victim.delayTricks[0]?.id, true);
        }
        return;
      }
      addLog(state, 'sgs', `🗡 【借刀杀人】${SEAT_SHORT[victimSeat]}军未装备武器，锦囊落空！`);
      return;
    }
    const mobilePool = getMobileNonFlagNodes(state.board, victimSeat);
    const borrowNodeId =
      !reversed && opts?.sourceNodeId && mobilePool.includes(opts.sourceNodeId)
        ? opts.sourceNodeId
        : mobilePool[0];
    let clashTargetNodeId: string | undefined;
    if (!reversed && opts?.targetNodeId && state.board[opts.targetNodeId]) {
      const tp = state.board[opts.targetNodeId]!;
      if (tp.owner !== victimSeat && getTrickEligibleTargets(state.board, tp.owner).includes(opts.targetNodeId)) {
        clashTargetNodeId = opts.targetNodeId;
      }
    }
    if (!clashTargetNodeId) {
      for (const s of [0, 1, 2, 3] as Seat[]) {
        if (s === victimSeat || state.players[s].eliminated) continue;
        const pool = getTrickEligibleTargets(state.board, s);
        if (pool.length > 0) {
          clashTargetNodeId = pool[0];
          break;
        }
      }
    }
    const defenderSeat = clashTargetNodeId ? state.board[clashTargetNodeId]?.owner : undefined;
    addLog(
      state,
      'sgs',
      `🗡 ${SEAT_SHORT[casterSeat]}军对 ${SEAT_SHORT[victimSeat]}军发动【借刀杀人】${reversed ? '（UNO反转反弹！）' : ''}：须出【杀】对碰指定营外棋子，否则交出武器【${victim.equipment.weapon.name}】！`
    );
    state.pendingPrompt = {
      kind: 'SGS_RESPONSE',
      targetSeat: victimSeat,
      sourceSeat: casterSeat,
      reason: 'sha',
      cardName: '借刀杀人',
      damage: 1,
      onResolve: 'jiedao_clash',
      jiedaoCasterSeat: casterSeat,
      jiedaoAttackerNodeId: borrowNodeId,
      jiedaoDefenderNodeId: clashTargetNodeId,
      jiedaoDefenderSeat: defenderSeat,
    };
    return;
  }

  if (card.category === 'delay') {
    if (victim.abolishedJudgeZone || hasGeneral(state, victim, 'lukang') || hasExpansionImmunity(state, victim, 'delay', hasGeneral)) {
      addLog(state, 'general', `🚫 ${SEAT_SHORT[victimSeat]}军判定区已废除或【谦节】，免疫【${card.name}】！`);
      state.mainDiscard.push(card);
      return;
    }
    if (card.name === '乐不思蜀' && (hasGeneral(state, victim, 'luxun') || hasExpansionImmunity(state, victim, 'lebusishu', hasGeneral))) {
      addLog(state, 'general', `👑 ${SEAT_SHORT[victimSeat]}军【谦逊】免疫【乐不思蜀】！`);
      state.mainDiscard.push(card);
      return;
    }
    if (!victim.delayTricks.some((d) => d.name === card.name)) {
      victim.delayTricks.push(card);
      addLog(state, 'sgs', `${SEAT_SHORT[casterSeat]}军将【${card.name}】挂在 ${SEAT_SHORT[victimSeat]}军判定区${reversed ? '（UNO反转反弹！）' : '！'}`);
    } else {
      state.mainDiscard.push(card);
    }
  }
}

// ===== Helper: Complete Dou Dizhu Chain (Default: +1 额外军事行动 [杀/移动]，可转为麻将摸切!) =====
function resolveWinningDdzChain(state: GameState, chain: DdzChainState): void {
  const winner = chain.lastPlayerSeat;
  const combo = chain.activeCombo;
  state.players[winner].extraBasicBonus += 1;
  const grantMove = combo.type !== 'single';
  if (grantMove) {
    if (winner === state.currentSeat) {
      state.turnFlags.extraMovesRemaining += 1;
    } else {
      state.players[winner].extraChessBonus += 1;
    }
  }
  addLog(
    state,
    'ddz',
    grantMove
      ? `🏆 斗地主【${combo.label}】全场无人能接！${SEAT_SHORT[winner]}军获得【+1 额外军棋移动】与【+1 斗地主叠层】（当前 ×${state.players[winner].extraBasicBonus}，可当 杀 / 闪 / 桃 / 酒 或麻将摸切）！`
      : `🏆 斗地主【${combo.label}】全场无人能接！${SEAT_SHORT[winner]}军获得【+1 斗地主叠层】（单张不加移动，当前 ×${state.players[winner].extraBasicBonus}）！`
  );

  if (combo.type === 'pair' || combo.type === 'pair_straight') {
    const scoutCount = combo.type === 'pair_straight' ? 2 : 1;
    const candidates = getScoutEligibleNodeIds(state.board, winner);
    if (!state.players[winner].isBot && candidates.length > 0) {
      const rem = Math.min(scoutCount, candidates.length);
      state.pendingPrompt = {
        kind: 'SCOUT_PIECE_PICK',
        pickerSeat: winner,
        remainingCount: rem,
        reason: combo.label,
      };
      addLog(
        state,
        'ddz',
        `🔍 ${SEAT_SHORT[winner]}军触发【${combo.label}】侦察，请点击棋盘上 ${rem} 枚敌方暗棋翻开查看！`
      );
      return;
    }
    for (let i = 0; i < scoutCount; i++) {
      revealRandomEnemyPiece(state, winner);
    }
    if (combo.type === 'pair_straight') {
      addLog(state, 'ddz', `🔭 【连对双翼侦察】${SEAT_SHORT[winner]}军连揭敌方 2 枚暗棋！`);
    }
  } else if (combo.type === 'triple' || combo.type === 'triple_one' || combo.type === 'triple_pair') {
    state.players[winner].turnCombatBonus = (state.players[winner].turnCombatBonus ?? 0) + 1;
    addLog(
      state,
      'ddz',
      `⚔ ${SEAT_SHORT[winner]}军【${combo.label}】压制生效：本回合战力临时 +1！`
    );
  } else if (combo.type === 'straight') {
    if (combo.length >= 7) {
      drawMainCards(state, winner, 2);
      addLog(state, 'ddz', `🃏 ${SEAT_SHORT[winner]}军打出 ${combo.length} 连大顺子，额外摸 2 张主牌！`);
    }
    if (getPickEligibleNodes(state, winner, 'any_enemy').length > 0) {
      startOrQueueOutsidePicks(state, [
        {
          pickerSeat: winner,
          targetSeat: 'any_enemy',
          count: 1,
          reason: `${combo.label}·长驱直入`,
          damageCards: combo.cards,
        },
      ]);
      addLog(state, 'ddz', `🎯 ${SEAT_SHORT[winner]}军【${combo.label}】长驱直入！请点选消灭任意敌方 1 枚前线营外棋子（行营与后两排受保护）！`);
      return;
    }
    addLog(state, 'chess', `🏰 敌方前线营外无目标（行营与后两排受保护），本次【${combo.label}】无额外棋损！`);
  }
  state.pendingPrompt = null;
}

// ===== Helper: Item 6 UNO Color Buffs for Matching-Suit 【杀】 =====
function getUnoColorShaModifiers(
  state: GameState,
  card: SgsCard
): { bonusElement?: 'fire' | 'thunder'; ignoreArmor: boolean; drawOnHit: boolean; tag: string } {
  const c = state.unoActiveColor;
  if (c === 'red' && card.suit === 'heart') {
    return { bonusElement: 'fire', ignoreArmor: false, drawOnHit: false, tag: '(UNO红→火杀)' };
  }
  if (c === 'blue' && card.suit === 'spade') {
    return { bonusElement: 'thunder', ignoreArmor: false, drawOnHit: false, tag: '(UNO蓝→雷杀)' };
  }
  if (c === 'yellow' && card.suit === 'diamond') {
    return { ignoreArmor: true, drawOnHit: false, tag: '(UNO黄→破防)' };
  }
  if (c === 'green' && card.suit === 'club') {
    return { ignoreArmor: false, drawOnHit: true, tag: '(UNO绿→命中摸1)' };
  }
  return { ignoreArmor: false, drawOnHit: false, tag: '' };
}

// ===== Helper: Item 11 Find 【无懈可击】 Responder =====
function findWuxieResponder(
  state: GameState,
  sourceSeat: Seat,
  preferredSeat?: Seat
): Seat | null {
  const canWx = (pl: PlayerState) =>
    pl.mainHand.some((c) => canCardBeWuxie(state, pl, c)) ||
    (hasPendingGeneral(state, pl, 'wolong') && !pl.offTurnSwapUsed && pl.mainHand.some(isBlackCard));
  if (
    preferredSeat !== undefined &&
    preferredSeat !== sourceSeat &&
    !state.players[preferredSeat].eliminated &&
    canWx(state.players[preferredSeat])
  ) {
    return preferredSeat;
  }
  for (const offset of [1, 2, 3]) {
    const s = ((sourceSeat + offset) % 4) as Seat;
    const p = state.players[s];
    if (!p.eliminated && isEnemy(sourceSeat, s) && canWx(p)) {
      return s;
    }
  }
  return null;
}

// ===== Helper: Execute Group / Self Trick (after 无懈 check) =====
function executeGroupOrSelfTrick(state: GameState, sourceSeat: Seat, card: SgsCard): void {
  const p = state.players[sourceSeat];
  if (card.name === '无中生有') {
    drawMainCards(state, p.seat, 2);
    addLog(state, 'sgs', `${SEAT_SHORT[p.seat]}军打出【无中生有】，摸 2 张主牌！`);
    return;
  }
  if (card.name === '桃园结义') {
    addLog(state, 'sgs', `${SEAT_SHORT[p.seat]}军打出群体锦囊【桃园结义】（不可被UNO反转）！`);
    for (const pl of state.players) {
      if (!pl.eliminated) {
        if (!pl.isBot) requestOrReviveFallenPiece(state, pl.seat, pl.seat, '桃园结义');
        else reviveFallenPiece(state, pl.seat);
      }
    }
    return;
  }
  if (card.name === '五谷丰登') {
    const queue: Seat[] = [];
    let cursor = p.seat;
    for (let i = 0; i < 4; i++) {
      if (!state.players[cursor].eliminated) queue.push(cursor);
      cursor = nextSeat(cursor, state.turnDirection);
    }
    const revealed: SgsCard[] = [];
    for (let i = 0; i < queue.length; i++) {
      if (state.mainDeck.length === 0 && state.mainDiscard.length > 0) {
        state.mainDeck = [...state.mainDiscard];
        state.mainDiscard = [];
        shuffleInPlace(state.mainDeck, state);
      }
      if (state.mainDeck.length > 0) revealed.push(state.mainDeck.pop()!);
    }
    addLog(state, 'sgs', `🌾 ${SEAT_SHORT[p.seat]}军打出群体锦囊【五谷丰登】（不可被UNO反转），亮出 ${revealed.length} 张主牌供轮流挑选！`);
    if (revealed.length > 0 && queue.length > 0) {
      state.pendingPrompt = {
        kind: 'WUGU_PICK',
        cards: revealed,
        queue,
        sourceSeat: p.seat,
        takenLog: [],
      };
    }
    return;
  }
  if (card.name === '南蛮入侵' || card.name === '万箭齐发') {
    const isNanman = card.name === '南蛮入侵';
    const targets = [1, 2, 3]
      .map((o) => ((p.seat + o) % 4) as Seat)
      .filter((s) => {
        const tp = state.players[s];
        if (tp.eliminated) return false;
        if (tp.equipment.armor?.name === '藤甲') return false;
        if (hasGeneral(state, tp, 'jiaxu') && isBlackCard(card)) return false;
        if (isNanman && (hasGeneral(state, tp, 'menghuo') || hasGeneral(state, tp, 'zhurong'))) {
          if (hasGeneral(state, tp, 'zhurong') && !p.mainHand.includes(card)) {
            const idx = state.mainDiscard.findIndex((c) => c.id === card.id);
            if (idx !== -1) {
              const [taken] = state.mainDiscard.splice(idx, 1);
              tp.mainHand.push(taken);
              syncUnoCalledFlag(tp);
              addLog(state, 'general', `👑 ${SEAT_SHORT[s]}军·祝融【巨象】免疫并收入【南蛮入侵】！`);
            }
          } else {
            addLog(state, 'general', `👑 ${SEAT_SHORT[s]}军·【祸首/巨象】免疫【南蛮入侵】！`);
          }
          return false;
        }
        return true;
      });
    addLog(state, 'sgs', `${SEAT_SHORT[p.seat]}军打出群体锦囊【${card.name}】（不可被UNO反转）！`);
    if (targets.length > 0) {
      const [first, ...rest] = targets;
      state.pendingPrompt = {
        kind: 'SGS_RESPONSE',
        targetSeat: first,
        sourceSeat: p.seat,
        reason: isNanman ? 'sha' : 'shan',
        cardName: card.name,
        damage: 1,
        onResolve: 'damage',
        damageCards: [card],
        remainingTargets: rest,
      };
    }
  }
}

function advanceDdzChain(state: GameState, chain: DdzChainState): void {
  if (state.phase === 'ended') return;
  let next = nextSeat(chain.pendingSeat, state.turnDirection);
  let guard = 0;
  while (guard++ < 4) {
    if (next === chain.lastPlayerSeat) {
      resolveWinningDdzChain(state, chain);
      return;
    }
    if (!state.players[next].eliminated && !chain.passedSeats.includes(next)) {
      chain.pendingSeat = next;
      state.pendingPrompt = { kind: 'DDZ_CHAIN', chain };
      return;
    }
    next = nextSeat(next, state.turnDirection);
  }
  resolveWinningDdzChain(state, chain);
}

// ===== Helper: Mahjong Discard & Claims (Ironclad Turn Order Integrity!) =====
function handleMahjongDiscarded(
  state: GameState,
  fromSeat: Seat,
  tile: MahjongTile,
  resumeChain?: DdzChainState
): void {
  state.players[fromSeat].mahjongRiver.push(tile);
  state.mahjongDiscardCount += 1;

  const options: MahjongClaimOption[] = [];
  for (const offset of [1, 2, 3]) {
    const s = ((fromSeat + offset) % 4) as Seat;
    const p = state.players[s];
    if (p.eliminated) continue;
    const res = getDiscardClaims(p, tile);
    if (res.canHu || res.canGang || res.canPeng) {
      options.push({
        seat: s,
        canHu: res.canHu,
        huResult: res.huResult,
        canGang: res.canGang,
        canPeng: res.canPeng,
      });
    }
  }

  if (options.length > 0) {
    state.pendingPrompt = {
      kind: 'MAHJONG_CLAIM',
      tile,
      fromSeat,
      options,
      decidedSeats: [],
      decisions: {},
      resumeChain,
    };
    return;
  }

  if (resumeChain) {
    advanceDdzChain(state, resumeChain);
  } else {
    state.pendingPrompt = null;
  }
}

function finalizeMahjongClaims(
  state: GameState,
  prompt: Extract<NonNullable<GameState['pendingPrompt']>, { kind: 'MAHJONG_CLAIM' }>
): void {
  const { tile, fromSeat, decisions, resumeChain } = prompt;

  const huSeats = prompt.options
    .filter((o) => decisions[o.seat] === 'hu')
    .map((o) => o.seat);

  if (huSeats.length > 0) {
    const river = state.players[fromSeat].mahjongRiver;
    if (river.length > 0 && river[river.length - 1].id === tile.id) river.pop();

    const missileQueue: Seat[] = [];
    for (const s of huSeats) {
      const p = state.players[s];
      const opt = prompt.options.find((o) => o.seat === s);
      const fan = opt?.huResult?.fan ?? 1;
      const patterns = opt?.huResult?.patterns.join('·') || '平胡';
      p.hasHu = true;
      p.huCount += 1;
      p.totalFan += fan;
      if (!p.huTiles) p.huTiles = [];
      p.huTiles.push(tile);
      // Item 3: 4+ fan big Hu upgrades to DOUBLE missile!
      const missileCount = fan >= 4 ? 2 : 1;
      addLog(
        state,
        'mahjong',
        `🀄 ${SEAT_SHORT[s]}军血流【胡牌 ×${p.huCount}】（${patterns}，${fan}番）点炮：${SEAT_SHORT[fromSeat]}军 ${formatTile(tile)}！🚀 发射 ${missileCount} 枚导弹！`
      );
      emitEffect(state, 'mj_hu', s, fromSeat, `🀄 ${SEAT_SHORT[s]}军胡牌！（${patterns}·${fan}番）`);
      if (getMissileEligibleTargets(state.board, s).length > 0) {
        for (let m = 0; m < missileCount; m++) missileQueue.push(s);
      }
    }

    if (missileQueue.length > 0) {
      state.pendingPrompt = {
        kind: 'MISSILE_TARGET',
        queue: missileQueue,
        sourceReason: '血流胡牌',
        resumeChain,
      };
    } else if (resumeChain) {
      advanceDdzChain(state, resumeChain);
    } else {
      state.pendingPrompt = null;
      maybeCompleteEndMahjongPhase(state);
    }
    return;
  }

  const claimer =
    prompt.options.find((o) => decisions[o.seat] === 'gang') ||
    prompt.options.find((o) => decisions[o.seat] === 'peng');

  if (claimer) {
    const decision = decisions[claimer.seat];
    const p = state.players[claimer.seat];
    const river = state.players[fromSeat].mahjongRiver;
    if (river.length > 0 && river[river.length - 1].id === tile.id) river.pop();

    const need = decision === 'gang' ? 3 : 2;
    const taken: MahjongTile[] = [];
    for (let i = 0; i < need; i++) {
      const idx = p.mahjongHand.findIndex((t) => t.suit === tile.suit && t.value === tile.value);
      if (idx !== -1) taken.push(p.mahjongHand.splice(idx, 1)[0]);
    }
    p.mahjongMelds.push({
      type: decision === 'gang' ? 'ming_gang' : 'peng',
      tiles: [...taken, tile],
      fromSeat,
    });
    if (decision === 'gang') {
      emitEffect(state, 'mj_gang', claimer.seat, fromSeat, `🀄 ${SEAT_SHORT[claimer.seat]}军明杠【${formatTile(tile)}】`);
      drawMainCards(state, claimer.seat, 2);
      const drawn = drawMahjongTile(state, claimer.seat);
      if (drawn) {
        addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[claimer.seat]}军【明杠】${formatTile(tile)}：军需补给 2 张主牌 + 补摸 1 张麻将（可杠上开花或打回 1 张，不改回合顺序）！`);
        state.pendingPrompt = {
          kind: 'MAHJONG_GANG_DISCARD',
          seat: claimer.seat,
          drawnTileId: drawn.id,
          resumeChain,
        };
      } else {
        addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[claimer.seat]}军【明杠】${formatTile(tile)}（军需补给：摸 2 张主牌，不改回合顺序）！`);
        state.pendingPrompt = null;
        maybeCompleteEndMahjongPhase(state);
      }
      return;
    }

    emitEffect(state, 'mj_peng', claimer.seat, fromSeat, `🀄 ${SEAT_SHORT[claimer.seat]}军碰【${formatTile(tile)}】`);
    addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[claimer.seat]}军【碰】${formatTile(tile)}（先打回 1 张手牌，不改变回合顺序）！`);
    if (p.mahjongHand.length > 0) {
      state.pendingPrompt = { kind: 'MAHJONG_PENG_DISCARD', seat: claimer.seat, resumeChain };
    } else {
      state.pendingPrompt = null;
      maybeCompleteEndMahjongPhase(state);
    }
    return;
  }

  if (resumeChain) {
    advanceDdzChain(state, resumeChain);
  } else {
    state.pendingPrompt = null;
    maybeCompleteEndMahjongPhase(state);
  }
}

// ===== Resolve Chess Combat Helper (Items 9 & 12: Horse rank ±1 for <师长, Mine reward, Commander kill, 寒冰剑!) =====
function executeChessCombat(
  state: GameState,
  fromId: string,
  toId: string,
  attackerSeat: Seat,
  wineBoost: boolean,
  gudingKill: boolean,
  element?: 'fire' | 'thunder',
  drawOnHit = false,
  damageSource?: DamageSourceMeta
): void {
  const attacker = state.board[fromId];
  const defender = state.board[toId];
  if (!attacker || !defender) return;

  const p = state.players[attackerSeat];
  const defPlayer = state.players[defender.owner];
  attacker.revealed = true;
  defender.revealed = true;
  state.lastCombatNodeId = toId;

  // Unified < 师长 (rank < 7) temporary rank modifiers: 进攻马(+1), 庞德马术(+1), 防御马(-1), 酒(+1), 古锭刀(+1 vs 空手牌)
  let rankBonus = 0;
  const atkMeta = PIECE_META[attacker.kind];
  if (atkMeta.infantry && atkMeta.rank < 7 && defender.kind !== 'mine' && defender.kind !== 'bomb' && defender.kind !== 'flag') {
    if (p.equipment.horseMinus) {
      rankBonus += 1;
      addLog(state, 'chess', `🐎 ${SEAT_SHORT[attackerSeat]}军进攻马【${p.equipment.horseMinus.name}】：${atkMeta.label}等级 +1！`);
    }
    if (hasGeneral(state, p, 'pangde')) {
      rankBonus += 1;
      addLog(state, 'general', `👑 ${SEAT_SHORT[attackerSeat]}军·庞德【马术】：${atkMeta.label}等级 +1！`);
    }
    const b1Bonus = getBatch1CombatBonus(state, p, defPlayer, element, B1_HOOKS);
    if (b1Bonus.bonus !== 0) {
      rankBonus += b1Bonus.bonus;
      addLog(state, 'general', `👑 ${b1Bonus.notes.join(' / ')}：${atkMeta.label}等级调整 ${b1Bonus.bonus > 0 ? `+${b1Bonus.bonus}` : b1Bonus.bonus}！`);
    }
    if (defPlayer.equipment.horsePlus) {
      rankBonus -= 1;
      addLog(state, 'chess', `🐎 ${SEAT_SHORT[defender.owner]}军防御马【${defPlayer.equipment.horsePlus.name}】：敌方${atkMeta.label}等级 -1！`);
    }
    if (wineBoost) {
      rankBonus += 1;
      addLog(state, 'sgs', `🍶 【酒】助力：师长以下【${atkMeta.label}】等级临时 +1！`);
    }
    if (gudingKill) {
      rankBonus += 1;
      addLog(state, 'sgs', `🗡 【古锭刀】对空手牌目标：师长以下【${atkMeta.label}】等级临时 +1！`);
    }
  } else if (wineBoost || gudingKill) {
    addLog(state, 'chess', `ℹ ${atkMeta.label}为师长及以上或特殊棋子，本次不叠加【酒/古锭刀】等级加成`);
  }

  const outcome = resolvePieceCombat(
    attacker,
    defender,
    p.engineerBuffRounds > 0,
    rankBonus,
    false
  );
  addLog(state, 'chess', `⚔ ${SEAT_SHORT[attackerSeat]}军进攻 ${SEAT_SHORT[defender.owner]}军：${outcome.summary}`);

  if (outcome.result === 'flag_captured') {
    if (
      startFlagDyingRescue(state, {
        dyingSeat: defender.owner,
        killerSeat: attackerSeat,
        flagNodeId: toId,
        sourceType: 'chess_attack',
        attackerNodeId: fromId,
        damageCards: damageSource?.cards,
        isCardlessSha: damageSource?.isCardlessSha,
      })
    ) {
      return;
    }
  }

  state.board[fromId] = null;
  if (outcome.result === 'attacker_wins' || outcome.result === 'flag_captured') {
    state.board[toId] = attacker;
    const defOwner = defender.owner;
    const defKind = defender.kind;
    handlePieceKilled(state, defOwner, defKind, attackerSeat, damageSource);

    // Item 6: UNO green club【杀】draw 1 on hit
    if (drawOnHit && state.phase !== 'ended') {
      drawMainCards(state, attackerSeat, 1);
      addLog(state, 'uno', `🟢 UNO 绿(♣)顺风【杀】命中！${SEAT_SHORT[attackerSeat]}军摸 1 张主牌！`);
    }
    // Item 9a: Mine defusal loot (+2 main cards)
    if (defKind === 'mine' && state.phase !== 'ended') {
      drawMainCards(state, attackerSeat, 2);
      addLog(state, 'chess', `🎁 排雷缴获物资！${SEAT_SHORT[attackerSeat]}军摸 2 张主牌！`);
    }
    // Item 9b: Slaying 司令 / 军长 grants +1 额外基本牌!
    if ((defKind === 'commander' || defKind === 'corps') && state.phase !== 'ended') {
      p.extraBasicBonus += 1;
      addLog(state, 'chess', `🏅 斩杀敌方${PIECE_META[defKind].label}！士气大振，获得 +1 额外基本牌！`);
    }
    if (state.phase !== 'ended' && hasGeneral(state, p, 'weiyan')) {
      drawMainCards(state, attackerSeat, 1);
      addLog(state, 'general', `👑 ${SEAT_SHORT[attackerSeat]}军·魏延【狂骨】杀敌摸 1 张主牌！`);
    }
    if (state.phase !== 'ended' && hasGeneral(state, p, 'zhurong') && defPlayer.mainHand.length > 0 && runPindian(state, attackerSeat, defOwner)) {
      const idx = Math.floor(randNext(state) * defPlayer.mainHand.length);
      const stolen = defPlayer.mainHand.splice(idx, 1)[0];
      p.mainHand.push(stolen);
      syncUnoCalledFlag(p);
      syncUnoCalledFlag(defPlayer);
      addLog(state, 'general', `👑 ${SEAT_SHORT[attackerSeat]}军·祝融【烈刃】拼点胜出，夺得 ${formatCardShort(stolen)}！`);
    }
    if (state.phase !== 'ended' && hasGeneral(state, p, 'dongzhuo')) {
      const jc = drawTopJudgeCard(state);
      if (jc && jc.suit === 'spade') {
        drawMainCards(state, attackerSeat, 1);
        addLog(state, 'general', `👑 ${SEAT_SHORT[attackerSeat]}军·董卓【暴虐】判定 ${formatCardShort(jc)} 为黑桃，摸 1 张主牌！`);
      }
    }
    // Queue element bonus picks (藤甲引燃 / 铁索连环传导) BEFORE 麒麟弓 so Qilin auto-discards cleanly instead of overwriting pendingPrompt
    if (state.phase !== 'ended' && element && !state.players[defOwner].eliminated) {
      const elemPicks: OutsidePickItem[] = [];
      if (state.players[defOwner].equipment.armor?.name === '藤甲' && element === 'fire') {
        if (getTrickEligibleTargets(state.board, defOwner).length > 0) {
          elemPicks.push({
            pickerSeat: attackerSeat,
            targetSeat: defOwner,
            count: 1,
            reason: '火杀引燃藤甲',
            element: 'fire',
            damageCards: damageSource?.cards,
            isCardlessSha: damageSource?.isCardlessSha,
          });
        } else {
          addLog(state, 'chess', `🏰 ${SEAT_SHORT[defOwner]}军前线营外无目标（行营与后两排受保护），免疫本次【火杀引燃藤甲】！`);
        }
      }
      elemPicks.push(...collectChainPicks(state, defOwner, attackerSeat, element, '属性杀连环传导', damageSource));
      if (elemPicks.length > 0) {
        startOrQueueOutsidePicks(state, elemPicks);
      }
    }
    // 麒麟弓: discard defender's equipped horse on hit!
    triggerQilinBow(state, attackerSeat, defOwner);
    // Item 12: 寒冰剑 discards 1 main card from defender (player-chosen when no prompt is active!)
    if (p.equipment.weapon?.name === '寒冰剑' && defPlayer.mainHand.length > 0 && state.phase !== 'ended') {
      if (!p.isBot && !state.pendingPrompt && defPlayer.mainHand.length > 1) {
        state.pendingPrompt = {
          kind: 'TRICK_ZONE_PICK',
          casterSeat: attackerSeat,
          targetSeat: defOwner,
          trickName: '寒冰剑',
          handOnly: true,
        };
      } else {
        applyTrickZonePick(state, attackerSeat, defOwner, '寒冰剑', 'hand', undefined, false, defPlayer.mainHand.length === 1 ? 0 : undefined);
      }
    }
  } else if (outcome.result === 'defender_wins') {
    state.board[toId] = defender;
    handlePieceKilled(state, attacker.owner, attacker.kind, defender.owner);
  } else {
    state.board[toId] = null;
    handlePieceKilled(state, attacker.owner, attacker.kind, defender.owner);
    handlePieceKilled(state, defender.owner, defender.kind, attacker.owner, damageSource);
  }
}

// ===== Main Reducer: dispatchAction =====
export function dispatchAction(prevState: GameState, action: GameAction): GameState {
  if (prevState.phase === 'ended') return prevState;
  const luxunSeatsWithHand: Seat[] =
    prevState.enableGenerals && prevState.turn > 0
      ? prevState.players
          .filter((pl) => !pl.eliminated && pl.mainHand.length > 0 && hasGeneral(prevState, pl, 'luxun'))
          .map((pl) => pl.seat)
      : [];
  const next = dispatchActionInner(prevState, action);
  if (next !== prevState && next.phase === 'playing' && luxunSeatsWithHand.length > 0) {
    for (const s of luxunSeatsWithHand) {
      const lp = next.players[s];
      if (!lp.eliminated && lp.mainHand.length === 0 && hasGeneral(next, lp, 'luxun')) {
        drawMainCards(next, s, 1);
        addLog(next, 'general', `👑 ${SEAT_SHORT[s]}军·陆逊【连营】手牌清零，摸 1 张主牌！`);
      }
    }
  }
  return next;
}

function dispatchActionInner(prevState: GameState, action: GameAction): GameState {
  if (prevState.phase === 'ended') return prevState;
  if (prevState.pausedBy && action.type !== 'TOGGLE_PAUSE' && action.type !== 'TOGGLE_SEAT_BOT' && action.type !== 'QUEUE_GENERAL_SWAP' && action.type !== 'TOGGLE_AUTO_SWAP_GENERALS') {
    return prevState;
  }
  const state = cloneState(prevState);

  switch (action.type) {
    // ----- 0. Commit Physics Opening Dice Roll -----
    case 'SET_OPENING_DICE': {
      if (state.turn !== 0) return prevState;
      state.openingDice = {
        dicePairs: action.dicePairs,
        rolls: action.rolls,
        winnerSeat: action.winnerSeat,
      };
      state.openingDiceSession = null;
      addLog(
        state,
        'system',
        `🎲 开局投骰子决定先手：南(${action.rolls[0]})、东(${action.rolls[1]})、北(${action.rolls[2]})、西(${action.rolls[3]}) → ${SEAT_SHORT[action.winnerSeat]}军点数最大，率先行动！`
      );
      advanceToSeat(state, action.winnerSeat);
      return state;
    }

    // ----- 0a. Synchronized Multiplayer Turn-by-Turn Opening Dice Roll -----
    case 'ROLL_OPENING_DICE': {
      const session = state.openingDiceSession;
      if (state.turn !== 0 || !session || session.winnerSeat !== null) return prevState;
      const activeSeat = session.contenders[session.queueIdx];
      if (activeSeat !== action.seat) return prevState;
      const d1 = 1 + Math.floor(randNext(state) * 6);
      const d2 = 1 + Math.floor(randNext(state) * 6);
      const power = Math.min(1, Math.max(0.22, action.power ?? 0.62));
      const dirX = Number.isFinite(action.dirX) ? Number(action.dirX) : 1;
      const dirY = Number.isFinite(action.dirY) ? Number(action.dirY) : 0;

      session.dicePairs[action.seat] = [d1, d2];
      session.rolls[action.seat] = d1 + d2;
      session.tieNotice = null;
      session.lastRoll = {
        id: state.nextLogId++,
        seat: action.seat,
        d1,
        d2,
        power,
        dirX,
        dirY,
      };

      if (session.queueIdx + 1 < session.contenders.length) {
        session.queueIdx += 1;
      } else {
        const maxRoll = Math.max(...session.contenders.map((s) => session.rolls[s]));
        const top = session.contenders.filter((s) => session.rolls[s] === maxRoll);
        if (top.length === 1) {
          session.winnerSeat = top[0];
          session.tieNotice = null;
        } else {
          session.tieNotice = `最高 ${maxRoll} 点平局！${top.map((s) => `${SEAT_SHORT[s]}军`).join('、')}进入加赛重掷！`;
          session.contenders = top;
          session.queueIdx = 0;
          session.roundNum += 1;
          for (const s of top) {
            session.dicePairs[s] = [0, 0];
            session.rolls[s] = 0;
          }
        }
      }
      return state;
    }

    // ----- 0b. Confirm Synchronized Opening Dice Winner -----
    case 'CONFIRM_OPENING_DICE': {
      const session = state.openingDiceSession;
      if (state.turn !== 0 || !session || session.winnerSeat === null) return prevState;
      const { dicePairs, rolls, winnerSeat } = session;
      state.openingDice = {
        dicePairs: [
          [...dicePairs[0]] as [number, number],
          [...dicePairs[1]] as [number, number],
          [...dicePairs[2]] as [number, number],
          [...dicePairs[3]] as [number, number],
        ],
        rolls: [rolls[0], rolls[1], rolls[2], rolls[3]],
        winnerSeat,
      };
      state.openingDiceSession = null;
      addLog(
        state,
        'system',
        `🎲 开局投骰子决定先手：南(${rolls[0]})、东(${rolls[1]})、北(${rolls[2]})、西(${rolls[3]}) → ${SEAT_SHORT[winnerSeat]}军点数最大，率先行动！`
      );
      if (state.enableGenerals && state.players.some((pl) => !pl.isBot)) {
        const pool = getEnabledGeneralIds(state.enabledPacks);
        shuffleInPlace(pool, state);
        const pickedSeats: Seat[] = [];
        for (const pl of state.players) {
          if (!pl.isBot) continue;
          const prefIdx = pool.indexOf(pl.generalId);
          const gid = prefIdx !== -1 ? pool.splice(prefIdx, 1)[0] : pool.pop()!;
          pl.generalId = gid;
          pl.handLimit = GENERALS[gid].handLimit;
          pickedSeats.push(pl.seat);
        }
        const humans = state.players.filter((pl) => !pl.isBot);
        const perHuman = Math.max(2, Math.min(5, Math.floor(pool.length / humans.length)));
        const candidates: Partial<Record<Seat, GeneralId[]>> = {};
        for (const h of humans) {
          candidates[h.seat] = pool.splice(0, perHuman);
        }
        state.openingGeneralSession = { candidates, pickedSeats };
        addLog(state, 'general', `👑 先手已定（${SEAT_SHORT[winnerSeat]}军），进入全体玩家同步选将阶段！`);
        return state;
      }
      advanceToSeat(state, winnerSeat);
      return state;
    }

    // ----- 0c. Synchronized Multiplayer Opening General Draft -----
    case 'PICK_OPENING_GENERAL': {
      const gs = state.openingGeneralSession;
      if (state.turn !== 0 || !gs) return prevState;
      if (gs.pickedSeats.includes(action.seat)) return prevState;
      const pool = gs.candidates[action.seat];
      if (!pool || !pool.includes(action.generalId)) return prevState;
      const takenByOther = gs.pickedSeats.some(
        (s) => s !== action.seat && state.players[s].generalId === action.generalId
      );
      if (takenByOther) return prevState;
      const pl = state.players[action.seat];
      pl.generalId = action.generalId;
      pl.handLimit = GENERALS[action.generalId].handLimit;
      gs.pickedSeats.push(action.seat);
      addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军选定主将【${GENERALS[action.generalId].name}】！`);
      if (gs.pickedSeats.length >= state.players.length) {
        state.openingGeneralSession = null;
        advanceToSeat(state, state.openingDice.winnerSeat);
      }
      return state;
    }

    // ----- 1. Luzhanqi Move (Enemy attack REQUIRES 【杀】 & enemy can 【闪】!) -----
    case 'MOVE_PIECE': {
      if (state.pendingPrompt || state.turnPhase !== 'action') return prevState;
      if (action.seat !== state.currentSeat) return prevState;
      const p = state.players[action.seat];
      if (p.eliminated || p.leBuSiShuActive) return prevState;

      const legal = getLegalMoves(state.board, action.fromId, action.seat, p.engineerBuffRounds > 0);
      if (!legal.includes(action.toId)) return prevState;

      const defender = state.board[action.toId];
      const hasMoveQuota = getRemainingChessMoves(state, action.seat) > 0;
      const canExtraBonusAttack = Boolean(defender) && canBonusAttackWithChess(state, action.seat);
      if (!hasMoveQuota && !canExtraBonusAttack) return prevState;

      // Case A: Empty square -> normal tactical move (no 杀 needed!)
      if (!defender) {
        const attacker = state.board[action.fromId]!;
        state.board[action.fromId] = null;
        state.board[action.toId] = attacker;
        state.lastCombatNodeId = action.toId;
        addLog(state, 'chess', `${SEAT_SHORT[action.seat]}军移动一枚棋子`);
        consumeChessMoveQuota(state, action.seat);
        state.lastPlayedInfo = `${SEAT_SHORT[action.seat]}军完成军棋移动`;
        return state;
      }

      // Case B: Moving onto an enemy piece -> 1 free 【杀】/turn, or real 【杀】 card / 丈八蛇矛 / Dou Dizhu stack!
      const retreatId =
        getMoveRetreatNode(state.board, action.fromId, action.toId, action.seat, p.engineerBuffRounds > 0) ??
        action.fromId;
      const shaCards = getShaCardsInHand(state, action.seat);
      const canQuota = canUseShaThisTurn(state, action.seat);
      let chosenSha: SgsCard | null = null;
      let zhangbaUsedCards: SgsCard[] | null = null;
      let usedVirtualSha = false;
      let usedFreeSha = false;
      let usedCaocaoExtraSha = false;

      if (!p.leBuSiShuActive) {
        if (action.useDdzStack && p.extraBasicBonus >= 1) {
          usedVirtualSha = true;
          chosenSha = {
            id: 'virtual_ddz_sha',
            name: '杀',
            suit: 'joker',
            rank: 0,
            category: 'basic',
            unoColor: 'wild',
            description: '斗地主叠层虚拟杀',
          };
        }
        if (!chosenSha && canQuota && action.shaCardIds && action.shaCardIds.length === 2 && p.equipment.weapon?.name === '丈八蛇矛') {
          const [id1, id2] = action.shaCardIds;
          if (id1 !== id2) {
            const c1 = p.mainHand.find((c) => c.id === id1);
            const c2 = p.mainHand.find((c) => c.id === id2);
            if (c1 && c2) {
              zhangbaUsedCards = [c1, c2];
              chosenSha = makeZhangbaVirtualSha(c1, c2);
            }
          }
        }
        if (!chosenSha && canQuota && action.shaCardId) {
          chosenSha = shaCards.find((c) => c.id === action.shaCardId) ?? null;
        }
        // Strict rule: every player gets 1 FREE 【杀】 on their base move each turn!
        if (!chosenSha && state.turnFlags.playedShaCount === 0 && hasMoveQuota) {
          usedFreeSha = true;
          chosenSha = {
            id: 'free_turn_sha',
            name: '杀',
            suit: 'joker',
            rank: 0,
            category: 'basic',
            unoColor: 'wild',
            description: '每回合 1 次免费【杀】（随基础移动消耗）',
          };
        }
        if (!chosenSha && canQuota && shaCards.length > 0) {
          chosenSha = shaCards[0];
        }
        if (!chosenSha && canQuota && hasZhangbaSha(state, action.seat)) {
          const c1 = p.mainHand[0];
          const c2 = p.mainHand[1];
          zhangbaUsedCards = [c1, c2];
          chosenSha = makeZhangbaVirtualSha(c1, c2);
        }
        if (!chosenSha && (state.turnFlags.caocaoExtraFreeSha ?? 0) > 0) {
          usedFreeSha = true;
          usedCaocaoExtraSha = true;
          chosenSha = {
            id: 'caocao_jianxiong_sha',
            name: '杀',
            suit: 'joker',
            rank: 0,
            category: 'basic',
            unoColor: 'wild',
            description: '曹操【奸雄】额外无牌之杀',
          };
        }
        if (!chosenSha && p.extraBasicBonus >= 1) {
          usedVirtualSha = true;
          chosenSha = {
            id: 'virtual_ddz_sha',
            name: '杀',
            suit: 'joker',
            rank: 0,
            category: 'basic',
            unoColor: 'wild',
            description: '斗地主叠层虚拟杀',
          };
        }
      }

      if (!chosenSha) {
        retreatAttacker(state, action.fromId, retreatId);
        if (retreatId !== action.fromId) {
          consumeChessMoveQuota(state, action.seat);
          addLog(state, 'chess', `↩ ${SEAT_SHORT[action.seat]}军${p.leBuSiShuActive ? '受【乐不思蜀】限制' : '无可用【杀】'}无法吃子，棋子退回敌前一格！`);
        } else {
          if (!hasAnyEmptyLegalMove(state, action.seat)) {
            consumeChessMoveQuota(state, action.seat);
          }
          addLog(state, 'chess', `↩ ${SEAT_SHORT[action.seat]}军${p.leBuSiShuActive ? '受【乐不思蜀】限制' : '无可用【杀】'}无法吃子，棋子退回原格！`);
        }
        return state;
      }

      // Consume 【杀】 card (or Free 【杀】 / 曹操【奸雄】额外杀 / 2 cards via 丈八蛇矛 / 1 Dou Dizhu stack!) & mark quota
      if (usedCaocaoExtraSha) {
        state.turnFlags.caocaoExtraFreeSha = Math.max(0, (state.turnFlags.caocaoExtraFreeSha ?? 0) - 1);
        addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军·曹操【奸雄】发动额外无牌之【杀】发起军棋吃子（剩余额外杀 ×${state.turnFlags.caocaoExtraFreeSha}）！`);
      } else if (usedFreeSha) {
        addLog(state, 'chess', `⚔ ${SEAT_SHORT[action.seat]}军使用本回合免费【杀】发起军棋吃子！`);
      } else if (usedVirtualSha) {
        p.extraBasicBonus -= 1;
        addLog(state, 'ddz', `✨ ${SEAT_SHORT[action.seat]}军消耗 1 层【斗地主叠层】视为出【杀】进攻（剩余叠层 ×${p.extraBasicBonus}）！`);
      } else if (zhangbaUsedCards) {
        for (const zc of zhangbaUsedCards) {
          removeCardFromHand(p, zc.id);
          state.mainDiscard.push(zc);
        }
        addLog(
          state,
          'sgs',
          `🔱 ${SEAT_SHORT[action.seat]}军【丈八蛇矛】合牌：${formatCardShort(zhangbaUsedCards[0])} + ${formatCardShort(zhangbaUsedCards[1])} 当作【杀】使用！`
        );
        const isFreeUnlimited = hasUnlimitedSha(state, action.seat);
        if ((!hasMoveQuota || state.turnFlags.playedShaCount >= 1) && !isFreeUnlimited) {
          if ((state.turnFlags.caocaoExtraFreeSha ?? 0) > 0) {
            state.turnFlags.caocaoExtraFreeSha! -= 1;
            addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军·曹操【奸雄】消耗 1 次额外出【杀】额度！`);
          } else if (p.extraBasicBonus > 0) {
            p.extraBasicBonus -= 1;
          }
        }
      } else {
        removeCardFromHand(p, chosenSha.id);
        state.mainDiscard.push(chosenSha);
        const isFreeUnlimited = hasUnlimitedSha(state, action.seat);
        if ((!hasMoveQuota || state.turnFlags.playedShaCount >= 1) && !isFreeUnlimited) {
          if ((state.turnFlags.caocaoExtraFreeSha ?? 0) > 0) {
            state.turnFlags.caocaoExtraFreeSha! -= 1;
            addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军·曹操【奸雄】消耗 1 次额外出【杀】额度！`);
          } else if (p.extraBasicBonus > 0) {
            p.extraBasicBonus -= 1;
            addLog(state, 'ddz', `✨ ${SEAT_SHORT[action.seat]}军消耗【额外基本牌】额度出【杀】！`);
          }
        }
      }
      const shaDamageSource: DamageSourceMeta =
        usedFreeSha || usedVirtualSha
          ? { isCardlessSha: true }
          : zhangbaUsedCards
            ? { cards: zhangbaUsedCards }
            : { cards: [chosenSha] };
      if (!hasMoveQuota && hasUnlimitedSha(state, action.seat) && !usedVirtualSha) {
        addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军凭【${p.equipment.weapon?.name === '诸葛连弩' ? '诸葛连弩' : '咆哮'}】出【杀】获得 +1 进攻移动力！`);
      }
      const triggerFangtian = !usedVirtualSha && !usedFreeSha && p.equipment.weapon?.name === '方天画戟' && p.mainHand.length === 0;
      state.turnFlags.playedShaCount += 1;
      state.turnFlags.playedCardsCount += zhangbaUsedCards ? 2 : usedFreeSha ? 0 : 1;
      p.usedKillThisTurn = true;
      consumeChessMoveQuota(state, action.seat);

      const targetSeat = defender.owner;
      const target = state.players[targetSeat];

      // Check 诸葛亮【空城】 (including pending swap) -> retreat to previous square!
      if (target.mainHand.length === 0 && (hasGeneral(state, target, 'zhugeliang') || activatePendingGeneralIfMatches(state, target, 'zhugeliang', '【空城】'))) {
        retreatAttacker(state, action.fromId, retreatId);
        addLog(state, 'general', `👑 诸葛亮【空城】免疫进攻，${SEAT_SHORT[action.seat]}军无法吃子并退回前一格！`);
        checkZeroCardUnoBurst(state, action.seat);
        return state;
      }

      const unoMod = getUnoColorShaModifiers(state, chosenSha);
      let element = chosenSha.element ?? unoMod.bonusElement;
      if (!element && p.equipment.weapon?.name === '朱雀羽扇') element = 'fire';

      const wineBoost = p.wineActive;
      p.wineActive = false;
      const gudingKill = p.equipment.weapon?.name === '古锭刀' && target.mainHand.length === 0;
      const ignoreArmor = p.equipment.weapon?.name === '青釭剑' || unoMod.ignoreArmor;

      if (!ignoreArmor && target.equipment.armor?.name === '藤甲' && !element) {
        retreatAttacker(state, action.fromId, retreatId);
        addLog(state, 'sgs', `🛡 ${SEAT_SHORT[targetSeat]}军【藤甲】格挡普通【杀】，进攻方退回前一格！`);
        if (triggerFangtian) triggerFangtianSweep(state, action.seat, targetSeat, element, shaDamageSource);
        checkZeroCardUnoBurst(state, action.seat);
        return state;
      }
      if (!ignoreArmor && target.equipment.armor?.name === '仁王盾' && !element && (chosenSha.suit === 'spade' || chosenSha.suit === 'club')) {
        retreatAttacker(state, action.fromId, retreatId);
        addLog(state, 'sgs', `🛡 ${SEAT_SHORT[targetSeat]}军【仁王盾】格挡黑色【杀】，进攻方退回前一格！`);
        if (triggerFangtian) triggerFangtianSweep(state, action.seat, targetSeat, element, shaDamageSource);
        checkZeroCardUnoBurst(state, action.seat);
        return state;
      }

      const shaKind: EffectKind = element === 'fire' ? 'fire_sha' : element === 'thunder' ? 'thunder_sha' : 'sha';
      const elemIcon = element === 'fire' ? '🔥' : element === 'thunder' ? '⚡' : '⚔';

      // 雌雄双股剑: force target to discard 1 or attacker draws 1
      let deferCixiongToHuman = false;
      if (p.equipment.weapon?.name === '雌雄双股剑') {
        if (target.isBot || target.mainHand.length === 0) {
          applyCixiongImmediateForBot(state, action.seat, targetSeat);
        } else {
          deferCixiongToHuman = true;
        }
      }

      // 张飞【咆哮】: first 杀 per turn unblockable! / 黄忠【烈弓】: target hand >= 4 or <= 1 unblockable!
      const isLiegongUnblock =
        hasGeneral(state, p, 'huangzhong') &&
        (target.mainHand.length >= 4 || target.mainHand.length <= 1);
      if (hasGeneral(state, p, 'sunce') && isRedCard(chosenSha)) {
        drawMainCards(state, action.seat, 1);
        addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军·孙策【激昂】使用红色【杀】，摸 1 张主牌！`);
      }
      if (hasGeneral(state, target, 'liushan') && p.mainHand.length > 0 && !usedVirtualSha) {
        const dropIdx = p.mainHand.findIndex((c) => c.category === 'basic');
        if (dropIdx !== -1) {
          const [dropped] = p.mainHand.splice(dropIdx, 1);
          state.mainDiscard.push(dropped);
          syncUnoCalledFlag(p);
          addLog(state, 'general', `👑 ${SEAT_SHORT[targetSeat]}军·刘禅【享乐】令攻击者弃置 1 张基本牌 ${formatCardShort(dropped)}！`);
        } else {
          retreatAttacker(state, action.fromId, retreatId);
          addLog(state, 'general', `👑 ${SEAT_SHORT[targetSeat]}军·刘禅【享乐】令攻击者无基本牌可弃，本次【杀】无效！`);
          checkZeroCardUnoBurst(state, action.seat);
          return state;
        }
      }
      // 诸葛瞻【父荫】无防具时免疫手牌 ≥ 自己敌方的首次【杀】
      if (
        hasGeneral(state, target, 'zhugezhan') &&
        !target.equipment.armor &&
        p.mainHand.length >= target.mainHand.length &&
        !getSkillFlag<boolean>(target, 'fuyinUsed', false)
      ) {
        setSkillFlag(target, 'fuyinUsed', true);
        retreatAttacker(state, action.fromId, retreatId);
        addLog(state, 'general', `👑 ${SEAT_SHORT[targetSeat]}军·诸葛瞻【父荫】使本次【杀】无效！`);
        checkZeroCardUnoBurst(state, action.seat);
        return state;
      }
      // 马超【铁骑】 / 陈到【往烈】 / 张绣【雄乱】 不可响应
      let isTieqiUnblock = false;
      if (hasGeneral(state, p, 'machao')) {
        const tq = drawTopJudgeCard(state);
        if (tq && isRedCard(tq)) {
          isTieqiUnblock = true;
          addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军·马超【铁骑】判定红色 ${formatCardShort(tq)}，此【杀】不可被【闪】响应！`);
        }
      }
      const isWanglieUnblock = getSkillFlag<boolean>(p, 'wanglieActive', false);
      if (isWanglieUnblock) setSkillFlag(p, 'wanglieActive', false);
      const isXiongluanUnblock = getSkillFlag<number | undefined>(p, 'xiongluanTarget', undefined) === targetSeat;

      if ((hasGeneral(state, p, 'zhangfei') && !state.turnFlags.usedZhangFeiUnblock) || isLiegongUnblock || isTieqiUnblock || isWanglieUnblock || isXiongluanUnblock || isExpansionUnblockable(state, p, target, hasGeneral)) {
        if (hasGeneral(state, p, 'zhangfei') && !state.turnFlags.usedZhangFeiUnblock) {
          state.turnFlags.usedZhangFeiUnblock = true;
          addLog(state, 'general', `👑 张飞【咆哮】首张【杀】不可被【闪】响应！`);
        } else if (isLiegongUnblock) {
          addLog(state, 'general', `👑 黄忠【烈弓】目标手牌 ${target.mainHand.length} 张，此【杀】不可被【闪】响应！`);
        } else if (isWanglieUnblock) {
          addLog(state, 'general', `👑 陈到【往烈】此击不可被【闪】响应！`);
        } else if (isXiongluanUnblock) {
          addLog(state, 'general', `👑 张绣【雄乱】锁定目标禁用【闪】！`);
        }
        emitEffect(state, shaKind, action.seat, targetSeat, `${SEAT_SHORT[action.seat]}军 ${elemIcon}${isTieqiUnblock ? '铁骑' : isLiegongUnblock ? '烈弓' : isWanglieUnblock ? '往烈' : isXiongluanUnblock ? '雄乱' : '咆哮'}${chosenSha.name} ➔ ${SEAT_SHORT[targetSeat]}军`, action.fromId, action.toId);
        executeChessCombat(state, action.fromId, action.toId, action.seat, wineBoost, gudingKill, element, unoMod.drawOnHit, shaDamageSource);
        if (triggerFangtian) triggerFangtianSweep(state, action.seat, targetSeat, element, shaDamageSource);
        checkZeroCardUnoBurst(state, action.seat);
        return state;
      }

      // 八卦阵 / 卧龙【八阵】 real deck-top red/black judge (with animated flip + 司马懿【鬼才】/张角【鬼道】!)
      if (!ignoreArmor && !target.equipment.armor && !hasGeneral(state, target, 'wolong')) {
        activatePendingGeneralIfMatches(state, target, 'wolong', '【八阵】');
      }
      if (!ignoreArmor && hasEffectiveBagua(state, target)) {
        const bgRes = judgeBaguaArray(state, targetSeat);
        if (bgRes.judgeCard) {
          const mod = findGuicaiModifier(state);
          if (mod !== null) {
            const modLabel = mod.kind === 'guidao' ? '张角【鬼道】' : '司马懿【鬼才】';
            emitJudgeEvent(state, targetSeat, '八卦阵', bgRes.judgeCard, false, `等待 ${SEAT_SHORT[mod.seat]}军·${modLabel}改判…`);
            state.pendingPrompt = {
              kind: 'SIMAYI_GUICAI',
              simayiSeat: mod.seat,
              modifierKind: mod.kind,
              judgeTargetSeat: targetSeat,
              trickName: '八卦阵',
              judgeCard: bgRes.judgeCard,
              baguaContext: {
                mode: 'chess_combat',
                attackerSeat: action.seat,
                fromId: action.fromId,
                toId: action.toId,
                retreatId,
                wineBoost,
                gudingKill,
                element,
                drawOnHit: unoMod.drawOnHit,
                shaCard: chosenSha,
                damageCards: shaDamageSource.cards,
                isCardlessSha: shaDamageSource.isCardlessSha,
                triggerFangtian,
                deferCixiongToHuman,
              },
            };
            addLog(state, 'general', `☯ ${SEAT_SHORT[targetSeat]}军【八卦阵】翻出 ${formatCardShort(bgRes.judgeCard)}，等待 ${SEAT_SHORT[mod.seat]}军·${modLabel}改判！`);
            return state;
          }
          emitJudgeEvent(
            state,
            targetSeat,
            '八卦阵',
            bgRes.judgeCard,
            bgRes.hit,
            bgRes.hit ? '红色！视为打出【闪】！' : '黑色，判定未生效'
          );
          addLog(state, 'sgs', `☯ ${SEAT_SHORT[targetSeat]}军【${target.equipment.armor?.name === '八卦阵' ? '八卦阵' : '卧龙·八阵'}】翻开判定牌 ${formatCardShort(bgRes.judgeCard)} → ${bgRes.hit ? '红色！视为打出【闪】！' : '黑色，判定未生效'}`);
          if (bgRes.hit) {
            if (hasGeneral(state, target, 'zhangjiao')) triggerZhangjiaoLeiji(state, targetSeat);
            emitEffect(state, 'shan', targetSeat, action.seat, `${SEAT_SHORT[targetSeat]}军 ☯八卦闪避 ➔ ${SEAT_SHORT[action.seat]}军`, action.toId, action.fromId);
            if (p.equipment.weapon?.name === '贯石斧' && countGuanshiDiscardable(p) >= 2) {
              state.pendingPrompt = {
                kind: 'GUANSHI_AXE',
                attackerSeat: action.seat,
                targetSeat,
                mode: 'chess_combat',
                combatFromId: action.fromId,
                combatToId: action.toId,
                combatRetreatId: retreatId,
                wineBoost,
                gudingBoost: gudingKill,
                element,
                drawOnHit: unoMod.drawOnHit,
                cardName: chosenSha.name,
                damageCards: shaDamageSource.cards,
                isCardlessSha: shaDamageSource.isCardlessSha,
              };
              addLog(state, 'sgs', `🪓 ${SEAT_SHORT[action.seat]}军【贯石斧】可弃 2 张牌强行命中！`);
              if (triggerFangtian) triggerFangtianSweep(state, action.seat, targetSeat, element, shaDamageSource);
              return state;
            }
            retreatAttacker(state, action.fromId, retreatId);
            addLog(state, 'sgs', `☯ ${SEAT_SHORT[targetSeat]}军【八卦阵】判定成功，进攻方退回前一格！`);
            triggerQinglongChase(state, action.seat);
            if (triggerFangtian) triggerFangtianSweep(state, action.seat, targetSeat, element, shaDamageSource);
            checkZeroCardUnoBurst(state, action.seat);
            return state;
          }
        }
      }

      // If AI defender has no 闪, resolve immediately for snappy pace
      const isZy = hasGeneral(state, target, 'zhaoyun');
      const hasShan =
        target.extraBasicBonus >= 1 ||
        target.mainHand.some(
          (c) => c.name === '闪' || (isZy && (c.name === '杀' || c.name === '火杀' || c.name === '雷杀'))
        );
      if (!hasShan && target.isBot) {
        addLog(state, 'sgs', `⚔ ${SEAT_SHORT[action.seat]}军出 ${formatCardShort(chosenSha)}${unoMod.tag} 突袭 ${SEAT_SHORT[targetSeat]}军（无【闪】可避）！`);
        emitEffect(state, shaKind, action.seat, targetSeat, `${SEAT_SHORT[action.seat]}军 ${elemIcon}${chosenSha.name} ➔ ${SEAT_SHORT[targetSeat]}军`, action.fromId, action.toId);
        executeChessCombat(state, action.fromId, action.toId, action.seat, wineBoost, gudingKill, element, unoMod.drawOnHit, shaDamageSource);
        if (triggerFangtian) triggerFangtianSweep(state, action.seat, targetSeat, element, shaDamageSource);
        checkZeroCardUnoBurst(state, action.seat);
        return state;
      }

      addLog(state, 'sgs', `⚔ ${SEAT_SHORT[action.seat]}军出 ${formatCardShort(chosenSha)}${unoMod.tag}${wineBoost ? '(酒+1级<师长)' : ''} 进攻 ${SEAT_SHORT[targetSeat]}军军棋！`);
      emitEffect(state, shaKind, action.seat, targetSeat, `${SEAT_SHORT[action.seat]}军 ${elemIcon}${chosenSha.name} ➔ ${SEAT_SHORT[targetSeat]}军`, action.fromId, action.toId);
      const isWushuangAtk = hasGeneral(state, p, 'lvbu') || (hasGeneral(state, p, 'shenglvbu') && getSkillFlag<boolean>(p, 'wuqianActive', false)) || isExpansionWushuang(state, p, hasGeneral);
      const sgsResp: SgsResponsePrompt = {
        kind: 'SGS_RESPONSE',
        targetSeat,
        sourceSeat: action.seat,
        reason: 'shan',
        cardName: chosenSha.name,
        element,
        damage: 1,
        onResolve: 'chess_combat',
        combatFromId: action.fromId,
        combatToId: action.toId,
        combatRetreatId: retreatId,
        wineBoost,
        gudingKill,
        gudingBoost: gudingKill,
        drawOnHit: unoMod.drawOnHit,
        shaCard: chosenSha,
        damageCards: shaDamageSource.cards,
        isCardlessSha: shaDamageSource.isCardlessSha,
        requiredResponses: isWushuangAtk ? 2 : 1,
      };
      state.pendingPrompt = deferCixiongToHuman
        ? { kind: 'CIXIONG_CHOICE', attackerSeat: action.seat, targetSeat, resumePrompt: sgsResp }
        : sgsResp;
      if (triggerFangtian) triggerFangtianSweep(state, action.seat, targetSeat, element, shaDamageSource);
      checkZeroCardUnoBurst(state, action.seat);
      return state;
    }

    // ----- 2. Play Single SGS Card (Authentic Base Rules!) -----
    case 'PLAY_SGS_CARD': {
      if (state.pendingPrompt || state.turnPhase !== 'action') return prevState;
      if (action.seat !== state.currentSeat) return prevState;
      const p = state.players[action.seat];
      if (p.leBuSiShuActive) return prevState;

      const card = p.mainHand.find((c) => c.id === action.cardId);
      if (!card || card.category === 'uno' || card.category === 'joker' || card.category === 'poker') return prevState;

      // 【杀】/【火杀】/【雷杀】 strictly CANNOT be played as remote snipe — must attack via chess MOVE_PIECE!
      if (card.name === '杀' || card.name === '火杀' || card.name === '雷杀') {
        return prevState;
      }

      // 酒 (或董卓【酒池】黑桃牌当酒): strictly max 1 per turn (unless extraBasicBonus available!)
      if (card.name === '酒' || (hasGeneral(state, p, 'dongzhuo') && card.suit === 'spade')) {
        if (state.turnFlags.usedWineThisTurn) {
          if (p.extraBasicBonus <= 0) return prevState;
          p.extraBasicBonus -= 1;
          addLog(state, 'ddz', `✨ ${SEAT_SHORT[p.seat]}军消耗【额外基本牌】额度再喝【酒】！`);
        }
        removeCardFromHand(p, card.id);
        state.mainDiscard.push(card);
        p.wineActive = true;
        state.turnFlags.usedWineThisTurn = true;
        state.turnFlags.playedCardsCount += 1;
        addLog(
          state,
          'sgs',
          card.name === '酒'
            ? `🍶 ${SEAT_SHORT[p.seat]}军喝酒！下次【杀】进攻时师长以下棋子等级临时 +1！`
            : `👑 ${SEAT_SHORT[p.seat]}军·董卓【酒池】以黑桃 ${formatCardShort(card)} 当【酒】！`
        );
        emitEffect(state, 'wine', p.seat, p.seat, `🍶 ${SEAT_SHORT[p.seat]}军 饮酒壮胆 (师长以下+1级)`);
        checkZeroCardUnoBurst(state, p.seat);
        return state;
      }

      // 桃: revives 1 fallen chess piece (self or teammate)!
      if (card.name === '桃') {
        const ally = state.players.find((x) => !x.eliminated && !isEnemy(p.seat, x.seat) && x.seat !== p.seat);
        const tgtSeat =
          getRevivablePieceKinds(state, p.seat).length > 0
            ? p.seat
            : ally && getRevivablePieceKinds(state, ally.seat).length > 0
              ? ally.seat
              : null;
        if (tgtSeat === null) return prevState;
        removeCardFromHand(p, card.id);
        state.mainDiscard.push(card);
        state.turnFlags.playedCardsCount += 1;
        addLog(state, 'sgs', `🍑 ${SEAT_SHORT[p.seat]}军打出【桃】整军复活！`);
        emitEffect(state, 'peach', p.seat, tgtSeat, `🍑 ${SEAT_SHORT[p.seat]}军 桃·复生 ➔ ${SEAT_SHORT[tgtSeat]}军`);
        requestOrReviveFallenPiece(state, p.seat, tgtSeat, '桃·复生');
        checkZeroCardUnoBurst(state, p.seat);
        return state;
      }

      // Explicit 铁索连环 重铸 (does NOT trigger 黄月英【集智】!)
      if (card.name === '铁索连环' && action.recast) {
        removeCardFromHand(p, card.id);
        state.mainDiscard.push(card);
        state.turnFlags.playedCardsCount += 1;
        drawMainCards(state, p.seat, 1);
        addLog(state, 'sgs', `♻ ${SEAT_SHORT[p.seat]}军重铸【铁索连环】，摸 1 张主牌！`);
        checkZeroCardUnoBurst(state, p.seat);
        return state;
      }

      removeCardFromHand(p, card.id);
      state.turnFlags.playedCardsCount += 1;

      // Equipments
      if (
        card.category === 'weapon' ||
        card.category === 'armor' ||
        card.category === 'horse_plus' ||
        card.category === 'horse_minus'
      ) {
        const slot =
          card.category === 'weapon' ? 'weapon' :
          card.category === 'armor' ? 'armor' :
          card.category === 'horse_plus' ? 'horsePlus' : 'horseMinus';
        if (isEquipSlotAbolished(p, slot)) {
          addLog(state, 'general', `🚫 ${SEAT_SHORT[p.seat]}军该装备栏已废除，无法装备【${card.name}】！`);
          return prevState;
        }
        const old = p.equipment[slot];
        if (old) {
          state.mainDiscard.push(old);
          if (old.name === '白银狮子' && p.fallenPieces.length > 0) {
            requestOrReviveFallenPiece(state, p.seat, p.seat, '白银狮子');
          }
          onEquipmentLostB1(state, p, old, B1_HOOKS);
        }
        p.equipment[slot] = card;
        addLog(state, 'sgs', `${SEAT_SHORT[p.seat]}军装备 ${formatCardShort(card)}`);
        if (hasGeneral(state, p, 'zhangzhaozhanghong')) {
          drawMainCards(state, p.seat, 1);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·张昭张纮【直谏】装备摸 1 张主牌！`);
        }
        checkZeroCardUnoBurst(state, p.seat);
        return state;
      }

      if (card.category !== 'delay') {
        state.mainDiscard.push(card);
      }

      // 黄月英 集智 / 许攸 恃才 / 王基 奇制 / 神吕布 无谋
      if ((hasGeneral(state, p, 'huangyueying') || getSkillFlag<boolean>(p, 'jueyanJizhi', false)) && card.category === 'trick') {
        drawMainCards(state, p.seat, 1);
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军【集智】摸 1 张主牌`);
      }
      if (hasGeneral(state, p, 'xuyou') && p.seat === state.currentSeat) {
        const usedCats = getSkillFlag<string[]>(p, 'shicaiUsedCats', []);
        if (!usedCats.includes(card.category)) {
          setSkillFlag(p, 'shicaiUsedCats', [...usedCats, card.category]);
          drawMainCards(state, p.seat, 1);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·许攸【恃才】首次使用【${card.category}】牌，摸 1 张！`);
        }
      }
      if (hasGeneral(state, p, 'wangji') && p.seat === state.currentSeat && (card.category === 'basic' || card.category === 'trick')) {
        const qc = getSkillFlag<number>(p, 'qizhiCount', 0);
        if (qc < 2) {
          const ep = state.players.find((x) => !x.eliminated && isEnemy(p.seat, x.seat) && x.mainHand.length > 0);
          if (ep) {
            const drop = ep.mainHand.pop()!;
            state.mainDiscard.push(drop);
            drawMainCards(state, ep.seat, 1);
            setSkillFlag(p, 'qizhiCount', qc + 1);
            addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·王基【奇制】令 ${SEAT_SHORT[ep.seat]}军弃 1 摸 1！`);
          }
        }
      }
      if (hasGeneral(state, p, 'shenglvbu') && card.category === 'trick') {
        const bn = p.markerPiles?.['暴怒'];
        if (bn && bn.length > 0) {
          bn.pop();
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·神吕布【无谋】消耗 1 枚「暴怒」`);
        }
      }
      onPlayCardExpansion(state, p, card, B1_HOOKS);

      if (card.name === '无中生有' || card.name === '桃园结义' || card.name === '五谷丰登' || card.name === '南蛮入侵' || card.name === '万箭齐发') {
        const wuxieSeat = findWuxieResponder(state, p.seat);
        if (wuxieSeat !== null) {
          addLog(state, 'sgs', `${SEAT_SHORT[p.seat]}军打出【${card.name}】→ ${SEAT_SHORT[wuxieSeat]}军可打出【无懈可击】抵消！`);
          state.pendingPrompt = {
            kind: 'SGS_TRICK_REVERSE',
            targetSeat: wuxieSeat,
            sourceSeat: p.seat,
            trickCard: card,
            canUnoReverse: false,
            canWuxie: true,
            isGroupTrick: card.name !== '无中生有',
          };
          checkZeroCardUnoBurst(state, p.seat);
          return state;
        }
        executeGroupOrSelfTrick(state, p.seat, card);
        checkZeroCardUnoBurst(state, p.seat);
        return state;
      }

      if (card.name === '铁索连环') {
        const targets: Seat[] = [];
        if (action.targetSeat !== undefined && !state.players[action.targetSeat].eliminated) targets.push(action.targetSeat);
        if (
          action.secondTargetSeat !== undefined &&
          action.secondTargetSeat !== action.targetSeat &&
          !state.players[action.secondTargetSeat].eliminated
        ) {
          targets.push(action.secondTargetSeat);
        }
        if (targets.length === 0) {
          const enemies = state.players.filter((x) => !x.eliminated && isEnemy(p.seat, x.seat));
          const unchained = enemies.filter((e) => !e.chained);
          if (unchained.length > 0) {
            unchained.slice(0, 2).forEach((e) => targets.push(e.seat));
          } else {
            drawMainCards(state, p.seat, 1);
            addLog(state, 'sgs', `♻ ${SEAT_SHORT[p.seat]}军重铸【铁索连环】，摸 1 张主牌！`);
            checkZeroCardUnoBurst(state, p.seat);
            return state;
          }
        }
        for (const t of targets) state.players[t].chained = !state.players[t].chained;
        emitEffect(
          state,
          'trick',
          p.seat,
          targets[0],
          `⛓ ${SEAT_SHORT[p.seat]}军铁索连环 ➔ ${targets.map((s) => `${SEAT_SHORT[s]}军`).join('、')}`
        );
        addLog(state, 'sgs', `⛓ ${SEAT_SHORT[p.seat]}军【铁索连环】切换 ${targets.map((s) => `${SEAT_SHORT[s]}军`).join('、')} 的连环状态！`);
        checkZeroCardUnoBurst(state, p.seat);
        return state;
      }

      // Single-target tricks: target can counter with UNO反转 (NOT group tricks!) or 无懈可击
      if (isReversibleSingleTargetTrick(card.name)) {
        const allowAlly = card.name === '过河拆桥' || card.name === '顺手牵羊';
        const defaultEnemy = state.players.find((x) => !x.eliminated && isEnemy(p.seat, x.seat));
        const targetSeat =
          action.targetSeat !== undefined &&
          !state.players[action.targetSeat].eliminated &&
          (allowAlly || action.targetSeat !== p.seat)
            ? action.targetSeat
            : defaultEnemy?.seat;

        if (targetSeat === undefined) {
          if (card.category === 'delay') state.mainDiscard.push(card);
          checkZeroCardUnoBurst(state, p.seat);
          return state;
        }

        // Strict preconditions before consuming trick cards!
        if (card.name === '决斗') {
          if (
            hasGeneral(state, state.players[targetSeat], 'zhugeliang') &&
            state.players[targetSeat].mainHand.length === 0
          ) {
            return prevState; // 诸葛亮【空城】不可被决斗指定
          }
          if (getNonFlagNodes(state.board, p.seat).length === 0 || getTrickEligibleTargets(state.board, targetSeat).length === 0) {
            return prevState;
          }
        } else if (card.name === '火攻') {
          if (state.players[targetSeat].mainHand.length === 0 || getTrickEligibleTargets(state.board, targetSeat).length === 0) {
            return prevState;
          }
        } else if (card.name === '借刀杀人') {
          if (!state.players[targetSeat].equipment.weapon) {
            return prevState;
          }
        } else if (
          (card.name === '过河拆桥' || card.name === '顺手牵羊') &&
          getTargetZoneItemCount(state.players[targetSeat]) === 0
        ) {
          return prevState;
        }

        const trickOpts = {
          sourceNodeId: action.sourceNodeId,
          targetNodeId: action.targetNodeId,
          targetZone: action.targetZone,
          delayCardId: action.delayCardId,
        };

        if (hasGeneral(state, state.players[targetSeat], 'jiaxu') && isBlackCard(card)) {
          addLog(state, 'general', `👑 ${SEAT_SHORT[targetSeat]}军·贾诩【帷幕】免疫黑色锦囊【${card.name}】！`);
          checkZeroCardUnoBurst(state, p.seat);
          return state;
        }
        const targetPlayer = state.players[targetSeat];
        const targetHasReverse =
          targetSeat !== p.seat &&
          targetPlayer.mainHand.some((c) => isPlayableUnoReverse(state, c));
        const targetHasWuxie =
          targetSeat !== p.seat &&
          (targetPlayer.mainHand.some((c) => canCardBeWuxie(state, targetPlayer, c)) ||
            (hasPendingGeneral(state, targetPlayer, 'wolong') && !targetPlayer.offTurnSwapUsed && targetPlayer.mainHand.some(isBlackCard)));

        if (targetHasReverse || targetHasWuxie) {
          addLog(
            state,
            'uno',
            `${SEAT_SHORT[p.seat]}军打出单体锦囊【${card.name}】→ ${SEAT_SHORT[targetSeat]}军可${targetHasReverse ? '用【UNO反转】' : ''}${targetHasReverse && targetHasWuxie ? '或' : ''}${targetHasWuxie ? '用【无懈可击】' : ''}响应！`
          );
          state.pendingPrompt = {
            kind: 'SGS_TRICK_REVERSE',
            targetSeat,
            sourceSeat: p.seat,
            trickCard: card,
            canUnoReverse: targetHasReverse,
            canWuxie: targetHasWuxie,
            originalTargetSeat: targetSeat,
            sourceNodeId: action.sourceNodeId,
            targetNodeId: action.targetNodeId,
          };
          checkZeroCardUnoBurst(state, p.seat);
          return state;
        }
        const otherWuxie = findWuxieResponder(state, p.seat, targetSeat);
        if (otherWuxie !== null) {
          addLog(state, 'sgs', `${SEAT_SHORT[p.seat]}军打出【${card.name}】→ ${SEAT_SHORT[otherWuxie]}军可打出【无懈可击】抵消！`);
          state.pendingPrompt = {
            kind: 'SGS_TRICK_REVERSE',
            targetSeat: otherWuxie,
            sourceSeat: p.seat,
            trickCard: card,
            canUnoReverse: false,
            canWuxie: true,
            originalTargetSeat: targetSeat,
            sourceNodeId: action.sourceNodeId,
            targetNodeId: action.targetNodeId,
          };
          checkZeroCardUnoBurst(state, p.seat);
          return state;
        }
        executeSingleTargetTrick(state, p.seat, targetSeat, card, false, trickOpts);
        checkZeroCardUnoBurst(state, p.seat);
        return state;
      }

      if (card.name === '闪电') {
        if (!p.delayTricks.some((d) => d.name === card.name)) {
          p.delayTricks.push(card);
          addLog(state, 'sgs', `${SEAT_SHORT[p.seat]}军将【闪电】挂在自己判定区！`);
        } else {
          state.mainDiscard.push(card);
        }
        checkZeroCardUnoBurst(state, p.seat);
        return state;
      }

      checkZeroCardUnoBurst(state, p.seat);
      return state;
    }

    // ----- 3. Respond to SGS (闪躲军棋进攻 / 决斗 / 南蛮 / 万箭) -----
    case 'RESPOND_SGS': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'SGS_RESPONSE' || prompt.targetSeat !== action.seat) return prevState;
      const target = state.players[action.seat];
      const isZhaoyun = hasGeneral(state, target, 'zhaoyun');

      let countered = false;
      let playedResponseCards: SgsCard[] | undefined;
      let playedResponseCardlessSha = false;
      // 曹操【主公技·护驾】2v2队友代出【闪】
      if (!action.accept && action.useHujia && prompt.reason === 'shan' && hasGeneral(state, target, 'caocao')) {
        const ally = state.players.find((x) => !x.eliminated && x.seat !== action.seat && !isEnemy(action.seat, x.seat));
        const shanIdx = ally ? ally.mainHand.findIndex((c) => c.name === '闪') : -1;
        if (ally && shanIdx !== -1) {
          const [sc] = ally.mainHand.splice(shanIdx, 1);
          state.mainDiscard.push(sc);
          syncUnoCalledFlag(ally);
          countered = true;
          addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军·曹操【护驾】获队友 ${SEAT_SHORT[ally.seat]}军代出 ${formatCardShort(sc)} 闪避！`);
        }
      } else if (!action.accept && action.useDdzStack && target.extraBasicBonus >= 1 && (prompt.reason === 'sha' || prompt.reason === 'shan')) {
        target.extraBasicBonus -= 1;
        countered = true;
        if (prompt.reason === 'sha') playedResponseCardlessSha = true;
        addLog(
          state,
          'ddz',
          `✨ ${SEAT_SHORT[action.seat]}军消耗 1 层【斗地主叠层】视为打出【${prompt.reason === 'shan' ? '闪' : '杀'}】响应 ${prompt.cardName}（剩余叠层 ×${target.extraBasicBonus}）！`
        );
      } else if (!action.accept && action.cardId) {
        // 丈八蛇矛 2-card response for 【杀】 prompts (决斗 / 南蛮入侵 / 借刀杀人)
        if (
          prompt.reason === 'sha' &&
          action.extraCardId &&
          action.extraCardId !== action.cardId &&
          target.equipment.weapon?.name === '丈八蛇矛'
        ) {
          const c1 = target.mainHand.find((c) => c.id === action.cardId);
          const c2 = target.mainHand.find((c) => c.id === action.extraCardId);
          if (c1 && c2) {
            removeCardFromHand(target, c1.id);
            removeCardFromHand(target, c2.id);
            state.mainDiscard.push(c1, c2);
            countered = true;
            playedResponseCards = [c1, c2];
            addLog(state, 'sgs', `🔱 ${SEAT_SHORT[action.seat]}军【丈八蛇矛】弃置 ${formatCardShort(c1)} + ${formatCardShort(c2)} 当【杀】响应 ${prompt.cardName}！`);
          }
        } else {
          const idx = target.mainHand.findIndex((c) => c.id === action.cardId);
          if (idx !== -1) {
            const c = target.mainHand[idx];
            const isZhenji = hasGeneral(state, target, 'zhenji');
            const isShengZhaoyun = hasGeneral(state, target, 'shengzhaoyun');
            const validShan =
              prompt.reason === 'shan' &&
              (c.name === '闪' ||
                (isZhaoyun && (c.name === '杀' || c.name === '火杀' || c.name === '雷杀')) ||
                (isZhenji && isBlackCard(c)) ||
                (isShengZhaoyun && c.suit === 'club') ||
                canExpansionCardAs(state, target, c, 'shan', hasGeneral));
            const validSha =
              prompt.reason === 'sha' &&
              (isCardUsableAsSha(state, action.seat, c) ||
                (isZhaoyun && c.name === '闪') ||
                (isShengZhaoyun && c.suit === 'diamond') ||
                canExpansionCardAs(state, target, c, 'sha', hasGeneral));
            if (validShan || validSha) {
              target.mainHand.splice(idx, 1);
              state.mainDiscard.push(c);
              if (prompt.requiredResponses && prompt.requiredResponses > 1) {
                prompt.requiredResponses -= 1;
                addLog(state, 'general', `👑 【无双】${SEAT_SHORT[action.seat]}军打出 ${formatCardShort(c)}，还需再出 ${prompt.requiredResponses} 张！`);
                return state;
              }
              countered = true;
              if (validSha) playedResponseCards = [c];
              addLog(state, 'sgs', `${SEAT_SHORT[action.seat]}军打出 ${formatCardShort(c)} 响应 ${prompt.cardName}`);
            }
          }
        }
      }

      if (prompt.onResolve === 'chess_combat') {
        state.pendingPrompt = null;
        if (countered) {
          const atkPlayer = state.players[prompt.sourceSeat];
          if (hasGeneral(state, target, 'zhangjiao')) triggerZhangjiaoLeiji(state, action.seat);
          if (hasGeneral(state, atkPlayer, 'pangde') && target.mainHand.length > 0) {
            const pIdx = Math.floor(randNext(state) * target.mainHand.length);
            const drop = target.mainHand.splice(pIdx, 1)[0];
            state.mainDiscard.push(drop);
            syncUnoCalledFlag(target);
            addLog(state, 'general', `👑 ${SEAT_SHORT[prompt.sourceSeat]}军·庞德【猛进】因【杀】被闪避，弃置对方 ${formatCardShort(drop)}！`);
          }
          emitEffect(state, 'shan', action.seat, prompt.sourceSeat, `${SEAT_SHORT[action.seat]}军 🛡 闪避 ➔ ${SEAT_SHORT[prompt.sourceSeat]}军`, prompt.combatToId, prompt.combatFromId);
          if (atkPlayer.equipment.weapon?.name === '贯石斧' && countGuanshiDiscardable(atkPlayer) >= 2) {
            state.pendingPrompt = {
              kind: 'GUANSHI_AXE',
              attackerSeat: prompt.sourceSeat,
              targetSeat: action.seat,
              mode: 'chess_combat',
              combatFromId: prompt.combatFromId,
              combatToId: prompt.combatToId,
              combatRetreatId: prompt.combatRetreatId,
              wineBoost: Boolean(prompt.wineBoost),
              gudingBoost: Boolean(prompt.gudingBoost ?? prompt.gudingKill),
              element: prompt.element,
              drawOnHit: Boolean(prompt.drawOnHit),
              cardName: prompt.cardName,
              damageCards: prompt.damageCards,
              isCardlessSha: prompt.isCardlessSha,
            };
            addLog(state, 'sgs', `🪓 ${SEAT_SHORT[prompt.sourceSeat]}军【贯石斧】触发：可弃置 2 张牌强行命中！`);
            return state;
          }
          if (prompt.combatFromId) {
            retreatAttacker(state, prompt.combatFromId, prompt.combatRetreatId ?? prompt.combatFromId);
          }
          addLog(state, 'chess', `💨 ${SEAT_SHORT[action.seat]}军出【闪】躲开此击，进攻方无法吃子，退回前一格！`);
          triggerQinglongChase(state, prompt.sourceSeat);
        } else if (prompt.combatFromId && prompt.combatToId) {
          executeChessCombat(
            state,
            prompt.combatFromId,
            prompt.combatToId,
            prompt.sourceSeat,
            Boolean(prompt.wineBoost),
            Boolean(prompt.gudingBoost ?? prompt.gudingKill),
            prompt.element,
            Boolean(prompt.drawOnHit),
            { cards: prompt.damageCards, isCardlessSha: prompt.isCardlessSha }
          );
        }
        if (prompt.postPicks && prompt.postPicks.length > 0 && state.phase !== 'ended') {
          const curPrompt = state.pendingPrompt as PendingPrompt | null;
          if (!curPrompt) {
            startOrQueueOutsidePicks(state, prompt.postPicks);
          } else if (curPrompt.kind === 'PICK_OUTSIDE_PIECE') {
            curPrompt.nextPicks = [...(curPrompt.nextPicks ?? []), ...prompt.postPicks];
          }
        }
        return state;
      }

      if (countered && prompt.onResolve === 'duel_hit' && prompt.duelOtherSeat !== undefined) {
        state.pendingPrompt = {
          ...prompt,
          targetSeat: prompt.duelOtherSeat,
          sourceSeat: action.seat,
          duelTurnSeat: prompt.duelOtherSeat,
          duelOtherSeat: action.seat,
        };
        return state;
      }

      // 决斗败者：精确消灭其参战棋子！
      if (!countered && prompt.onResolve === 'duel_hit') {
        const loserNodeId =
          prompt.duelOriginalSourceSeat !== undefined && prompt.targetSeat === prompt.duelOriginalSourceSeat
            ? prompt.duelSourceNodeId
            : prompt.duelTargetNodeId;
        const winnerNodeId =
          loserNodeId === prompt.duelSourceNodeId ? prompt.duelTargetNodeId : prompt.duelSourceNodeId;
        emitEffect(
          state,
          'duel',
          prompt.sourceSeat,
          prompt.targetSeat,
          `⚔ 决斗胜出！${SEAT_SHORT[prompt.sourceSeat]}军斩杀 ${SEAT_SHORT[prompt.targetSeat]}军`,
          winnerNodeId,
          loserNodeId
        );
        if (loserNodeId && state.board[loserNodeId]) {
          destroySpecificPiece(state, loserNodeId, prompt.sourceSeat, '决斗斩杀', undefined, true, false, { cards: prompt.damageCards });
        } else {
          inflictPieceLoss(state, prompt.targetSeat, prompt.sourceSeat, 1, undefined, false, '决斗斩杀', true, { cards: prompt.damageCards });
        }
        state.pendingPrompt = null;
        return state;
      }

      // 借刀杀人：A 出杀 -> B 可闪或原地对碰；A 不出杀 -> A 交出武器给发起者！
      if (prompt.onResolve === 'jiedao_clash') {
        state.pendingPrompt = null;
        const casterSeat = prompt.jiedaoCasterSeat ?? prompt.sourceSeat;
        if (!countered) {
          const w = target.equipment.weapon;
          if (w) {
            target.equipment.weapon = null;
            state.players[casterSeat].mainHand.push(w);
            syncUnoCalledFlag(state.players[casterSeat]);
            addLog(state, 'sgs', `🗡 ${SEAT_SHORT[action.seat]}军未出【杀】，失去武器【${w.name}】（交予 ${SEAT_SHORT[casterSeat]}军）！`);
          }
          return state;
        }
        const atkNode = prompt.jiedaoAttackerNodeId;
        const defNode = prompt.jiedaoDefenderNodeId;
        const defSeat = prompt.jiedaoDefenderSeat ?? (defNode ? state.board[defNode]?.owner : undefined);
        if (!atkNode || !defNode || !state.board[atkNode] || !state.board[defNode] || defSeat === undefined) {
          addLog(state, 'sgs', `🗡 【借刀杀人】${SEAT_SHORT[action.seat]}军出【杀】，但目标棋子已离场`);
          return state;
        }
        const defPlayer = state.players[defSeat];
        const isZyDef = hasGeneral(state, defPlayer, 'zhaoyun');
        const defHasShan =
          defPlayer.extraBasicBonus >= 1 ||
          defPlayer.mainHand.some(
            (c) => c.name === '闪' || (isZyDef && (c.name === '杀' || c.name === '火杀' || c.name === '雷杀'))
          );
        emitEffect(
          state,
          'sha',
          action.seat,
          defSeat,
          `🗡 借刀出杀：${SEAT_SHORT[action.seat]}军 ➔ ${SEAT_SHORT[defSeat]}军`,
          atkNode,
          defNode
        );
        const atkIgnoreArmor = target.equipment.weapon?.name === '青釭剑';
        if (!atkIgnoreArmor && hasEffectiveBagua(state, defPlayer)) {
          const bgRes = judgeBaguaArray(state, defSeat);
          if (bgRes.judgeCard) {
            const mod = findGuicaiModifier(state);
            if (mod !== null) {
              const modLabel = mod.kind === 'guidao' ? '张角【鬼道】' : '司马懿【鬼才】';
              emitJudgeEvent(state, defSeat, '八卦阵', bgRes.judgeCard, false, `等待 ${SEAT_SHORT[mod.seat]}军·${modLabel}改判…`);
              state.pendingPrompt = {
                kind: 'SIMAYI_GUICAI',
                simayiSeat: mod.seat,
                modifierKind: mod.kind,
                judgeTargetSeat: defSeat,
                trickName: '八卦阵',
                judgeCard: bgRes.judgeCard,
                baguaContext: {
                  mode: 'jiedao_clash',
                  attackerSeat: action.seat,
                  jiedaoCasterSeat: casterSeat,
                  jiedaoAttackerNodeId: atkNode,
                  jiedaoDefenderNodeId: defNode,
                  damageCards: playedResponseCards,
                  isCardlessSha: playedResponseCardlessSha,
                },
              };
              addLog(state, 'general', `☯ ${SEAT_SHORT[defSeat]}军【八卦阵】翻出 ${formatCardShort(bgRes.judgeCard)}，等待 ${SEAT_SHORT[mod.seat]}军·${modLabel}改判！`);
              return state;
            }
            emitJudgeEvent(
              state,
              defSeat,
              '八卦阵',
              bgRes.judgeCard,
              bgRes.hit,
              bgRes.hit ? '红色！视为打出【闪】！' : '黑色，判定未生效'
            );
            if (bgRes.hit) {
              if (hasGeneral(state, defPlayer, 'zhangjiao')) triggerZhangjiaoLeiji(state, defSeat);
              emitEffect(state, 'shan', defSeat, action.seat, `☯ ${SEAT_SHORT[defSeat]}军八卦闪避借刀`, defNode, atkNode);
              addLog(state, 'chess', `☯ ${SEAT_SHORT[defSeat]}军【八卦阵】判定成功，躲开【借刀杀人】对碰！`);
              return state;
            }
          }
        }
        if (!defHasShan && defPlayer.isBot) {
          executeInPlaceChessClash(state, atkNode, defNode, action.seat, {
            cards: playedResponseCards,
            isCardlessSha: playedResponseCardlessSha,
          });
          return state;
        }
        state.pendingPrompt = {
          kind: 'SGS_RESPONSE',
          targetSeat: defSeat,
          sourceSeat: action.seat,
          reason: 'shan',
          cardName: '借刀杀人',
          damage: 1,
          onResolve: 'jiedao_clash_shan',
          damageCards: playedResponseCards,
          isCardlessSha: playedResponseCardlessSha,
          jiedaoCasterSeat: casterSeat,
          jiedaoAttackerNodeId: atkNode,
          jiedaoDefenderNodeId: defNode,
          jiedaoDefenderSeat: defSeat,
        };
        return state;
      }

      if (prompt.onResolve === 'jiedao_clash_shan') {
        state.pendingPrompt = null;
        if (countered) {
          emitEffect(
            state,
            'shan',
            action.seat,
            prompt.sourceSeat,
            `💨 ${SEAT_SHORT[action.seat]}军出【闪】躲开借刀对碰`,
            prompt.jiedaoDefenderNodeId,
            prompt.jiedaoAttackerNodeId
          );
          addLog(state, 'chess', `💨 ${SEAT_SHORT[action.seat]}军出【闪】躲开【借刀杀人】对碰！`);
        } else if (prompt.jiedaoAttackerNodeId && prompt.jiedaoDefenderNodeId) {
          executeInPlaceChessClash(state, prompt.jiedaoAttackerNodeId, prompt.jiedaoDefenderNodeId, prompt.sourceSeat, {
            cards: prompt.damageCards,
            isCardlessSha: prompt.isCardlessSha,
          });
        }
        return state;
      }

      // 准备南蛮/万箭后续响应队列
      let nextResumePrompt: SgsResponsePrompt | undefined;
      if (prompt.remainingTargets && prompt.remainingTargets.length > 0 && state.phase !== 'ended') {
        const nextAlive = prompt.remainingTargets.filter((s) => !state.players[s].eliminated);
        if (nextAlive.length > 0) {
          const [nextT, ...rest] = nextAlive;
          nextResumePrompt = {
            ...prompt,
            targetSeat: nextT,
            remainingTargets: rest,
          };
        }
      }

      if (!countered) {
        // B: 南蛮入侵 / 万箭齐发 — 由发起者点选消灭对方 1 枚前线营外棋子（行营与后两排免疫）！
        if (prompt.cardName === '南蛮入侵' || prompt.cardName === '万箭齐发') {
          const outsideNodes = getTrickEligibleTargets(state.board, prompt.targetSeat);
          if (outsideNodes.length === 0) {
            addLog(state, 'chess', `🏰 ${SEAT_SHORT[prompt.targetSeat]}军前线营外无目标（行营与后两排受保护），免疫本次【${prompt.cardName}】！`);
            state.pendingPrompt = nextResumePrompt ?? null;
            return state;
          }
          addLog(state, 'sgs', `🎯 ${SEAT_SHORT[prompt.targetSeat]}军未响应【${prompt.cardName}】，由 ${SEAT_SHORT[prompt.sourceSeat]}军点选消灭其 1 枚前线营外棋子！`);
          state.pendingPrompt = {
            kind: 'PICK_OUTSIDE_PIECE',
            pickerSeat: prompt.sourceSeat,
            targetSeat: prompt.targetSeat,
            remainingCount: 1,
            reason: prompt.cardName,
            damageCards: prompt.damageCards,
            resumeSgsPrompt: nextResumePrompt,
          };
          return state;
        }

        inflictPieceLoss(state, prompt.targetSeat, prompt.sourceSeat, prompt.damage, prompt.element, true, prompt.cardName, true, {
          cards: prompt.damageCards,
          isCardlessSha: prompt.isCardlessSha,
        });
        if (prompt.cardName.startsWith('额外')) {
          triggerQilinBow(state, prompt.sourceSeat, prompt.targetSeat);
        }
        if (prompt.drawOnHit && state.phase !== 'ended') {
          drawMainCards(state, prompt.sourceSeat, 1);
          addLog(state, 'uno', `🟢 UNO 绿(♣)顺风【杀】命中！${SEAT_SHORT[prompt.sourceSeat]}军摸 1 张主牌！`);
        }
      } else if (
        prompt.onResolve === 'damage' &&
        prompt.cardName.startsWith('额外') &&
        state.players[prompt.sourceSeat].equipment.weapon?.name === '贯石斧' &&
        countGuanshiDiscardable(state.players[prompt.sourceSeat]) >= 2
      ) {
        state.pendingPrompt = {
          kind: 'GUANSHI_AXE',
          attackerSeat: prompt.sourceSeat,
          targetSeat: prompt.targetSeat,
          mode: 'remote_damage',
          element: prompt.element,
          drawOnHit: Boolean(prompt.drawOnHit),
          damage: prompt.damage,
          cardName: prompt.cardName,
          damageCards: prompt.damageCards,
          isCardlessSha: prompt.isCardlessSha,
        };
        addLog(state, 'sgs', `🪓 ${SEAT_SHORT[prompt.sourceSeat]}军【贯石斧】触发：可弃置 2 张牌强行命中！`);
        return state;
      }

      state.pendingPrompt = nextResumePrompt ?? null;
      return state;
    }

    // ----- 3f. 贯石斧 forced hit (discard 2 hand/non-weapon equip cards) -----
    case 'RESPOND_GUANSHI': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'GUANSHI_AXE' || prompt.attackerSeat !== action.seat) return prevState;
      const atk = state.players[action.seat];
      const cardIds = Array.from(new Set(action.cardIds ?? []));
      const equipSlots = Array.from(new Set(action.equipSlots ?? []));
      const wantForce = cardIds.length + equipSlots.length === 2;
      state.pendingPrompt = null;

      if (wantForce) {
        const validCards = cardIds.every((id) => atk.mainHand.some((c) => c.id === id));
        const validEquips = equipSlots.every((sl) => Boolean(atk.equipment[sl]));
        if (validCards && validEquips) {
          for (const id of cardIds) {
            const c = removeCardFromHand(atk, id);
            if (c) state.mainDiscard.push(c);
          }
          for (const sl of equipSlots) {
            const eq = atk.equipment[sl]!;
            atk.equipment[sl] = null;
            state.mainDiscard.push(eq);
            if (eq.name === '白银狮子' && atk.fallenPieces.length > 0) {
              reviveFallenPiece(state, atk.seat);
            }
          }
          addLog(state, 'sgs', `🪓 ${SEAT_SHORT[action.seat]}军弃置 2 张牌发动【贯石斧】强制命中！`);
          if (prompt.mode === 'chess_combat' && prompt.combatFromId && prompt.combatToId) {
            executeChessCombat(
              state,
              prompt.combatFromId,
              prompt.combatToId,
              action.seat,
              Boolean(prompt.wineBoost),
              Boolean(prompt.gudingBoost),
              prompt.element,
              Boolean(prompt.drawOnHit),
              { cards: prompt.damageCards, isCardlessSha: prompt.isCardlessSha }
            );
          } else {
            inflictPieceLoss(state, prompt.targetSeat, action.seat, prompt.damage ?? 1, prompt.element, true, `贯石斧·${prompt.cardName}`, true, {
              cards: prompt.damageCards,
              isCardlessSha: prompt.isCardlessSha,
            });
            triggerQilinBow(state, action.seat, prompt.targetSeat);
            if (prompt.drawOnHit && state.phase !== 'ended') {
              drawMainCards(state, action.seat, 1);
            }
          }
          checkZeroCardUnoBurst(state, action.seat);
          return state;
        }
      }

      // Declined forced hit -> retreat for chess combat
      if (prompt.mode === 'chess_combat' && prompt.combatFromId) {
        retreatAttacker(state, prompt.combatFromId, prompt.combatRetreatId ?? prompt.combatFromId);
        addLog(state, 'chess', `↩ ${SEAT_SHORT[action.seat]}军放弃【贯石斧】强命，棋子退回前一格`);
      } else {
        addLog(state, 'sgs', `${SEAT_SHORT[action.seat]}军放弃【贯石斧】强命`);
      }
      return state;
    }

    // ----- 3g. 雌雄双股剑 choice -----
    case 'RESPOND_CIXIONG': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'CIXIONG_CHOICE' || prompt.targetSeat !== action.seat) return prevState;
      const tgt = state.players[action.seat];
      if (action.choice === 'discard' && tgt.mainHand.length > 0) {
        const picked = action.cardId
          ? removeCardFromHand(tgt, action.cardId) ?? tgt.mainHand.pop()!
          : tgt.mainHand.pop()!;
        state.mainDiscard.push(picked);
        addLog(state, 'sgs', `⚔ 【雌雄双股剑】：${SEAT_SHORT[action.seat]}军弃置 ${formatCardShort(picked)}`);
      } else {
        drawMainCards(state, prompt.attackerSeat, 1);
        addLog(state, 'sgs', `⚔ 【雌雄双股剑】：${SEAT_SHORT[action.seat]}军选择让 ${SEAT_SHORT[prompt.attackerSeat]}军摸 1 张主牌`);
      }
      state.pendingPrompt = prompt.resumePrompt ?? null;
      return state;
    }

    // ----- 3h. 麒麟弓 choose which horse to discard -----
    case 'PICK_QILIN_HORSE': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'QILIN_HORSE_PICK' || prompt.attackerSeat !== action.seat) return prevState;
      const def = state.players[prompt.targetSeat];
      const h = def.equipment[action.slot];
      if (h) {
        def.equipment[action.slot] = null;
        state.mainDiscard.push(h);
        addLog(state, 'sgs', `🏹 ${SEAT_SHORT[action.seat]}军【麒麟弓】射落 ${SEAT_SHORT[prompt.targetSeat]}军坐骑【${h.name}】！`);
      }
      state.pendingPrompt = null;
      return state;
    }

    // ----- 3a. Pick Outside-Camp Piece (南蛮/万箭/火攻·藤甲引燃/铁索传导/闪电/方天画戟/斗地主三张) -----
    case 'PICK_OUTSIDE_PIECE': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'PICK_OUTSIDE_PIECE' || prompt.pickerSeat !== action.seat) return prevState;
      const valid = getPickEligibleNodes(state, prompt.pickerSeat, prompt.targetSeat);
      if (!valid.includes(action.targetNodeId)) return prevState;

      const pickedPiece = state.board[action.targetNodeId];
      if (!pickedPiece) return prevState;
      const victimSeat = pickedPiece.owner;

      emitEffect(
        state,
        prompt.element === 'fire' ? 'fire_sha' : prompt.element === 'thunder' ? 'thunder_sha' : 'trick',
        action.seat,
        victimSeat,
        `${SEAT_SHORT[action.seat]}军 ${prompt.reason} ➔ ${SEAT_SHORT[victimSeat]}军`,
        undefined,
        action.targetNodeId
      );
      destroySpecificPiece(
        state,
        action.targetNodeId,
        action.seat,
        prompt.reason,
        prompt.element,
        Boolean(prompt.allowChain),
        true,
        { cards: prompt.damageCards, isCardlessSha: prompt.isCardlessSha }
      );

      const left = prompt.remainingCount - 1;
      if (left > 0 && state.phase !== 'ended' && getPickEligibleNodes(state, prompt.pickerSeat, prompt.targetSeat).length > 0) {
        state.pendingPrompt = { ...prompt, remainingCount: left };
        return state;
      }

      if (prompt.nextPicks && prompt.nextPicks.length > 0 && state.phase !== 'ended') {
        startOrQueueOutsidePicks(state, prompt.nextPicks, prompt.resumeSgsPrompt);
        return state;
      }

      if (prompt.resumeSgsPrompt && state.phase !== 'ended') {
        const res = prompt.resumeSgsPrompt;
        if (!state.players[res.targetSeat].eliminated) {
          state.pendingPrompt = res;
        } else {
          const aliveRest = (res.remainingTargets ?? []).filter((s) => !state.players[s].eliminated);
          state.pendingPrompt = aliveRest.length > 0
            ? { ...res, targetSeat: aliveRest[0], remainingTargets: aliveRest.slice(1) }
            : null;
        }
      } else {
        state.pendingPrompt = null;
        if (prompt.afterPicksContinueTurnStart && state.phase !== 'ended') {
          processDelayTricksQueue(
            state,
            prompt.afterPicksContinueTurnStart.seat,
            prompt.afterPicksContinueTurnStart.remainingDelays
          );
        }
      }
      return state;
    }

    // ----- 3a. 火攻 Defender Chooses Which Card to Show -----
    case 'SHOW_HUOGONG_CARD': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'HUOGONG_SHOW' || prompt.targetSeat !== action.seat) return prevState;
      const victim = state.players[action.seat];
      const shownCard = victim.mainHand.find((c) => c.id === action.cardId);
      if (!shownCard) return prevState;
      addLog(
        state,
        'sgs',
        `🔥 ${SEAT_SHORT[action.seat]}军自选展示手牌 ${formatCardShort(shownCard)}！`
      );
      emitEffect(state, 'card_clash', action.seat, prompt.casterSeat, `火攻·亮牌`, undefined, undefined, {
        subTitle: '火攻·亮牌',
        outcomeText: `等待 ${SEAT_SHORT[prompt.casterSeat]}军 弃同花色牌`,
        cards: [toEffectCardMini(`${SEAT_SHORT[action.seat]}军`, shownCard)],
      });
      state.pendingPrompt = {
        kind: 'HUOGONG_DISCARD',
        casterSeat: prompt.casterSeat,
        targetSeat: prompt.targetSeat,
        targetNodeId: prompt.targetNodeId,
        shownCard,
        sourceCard: prompt.sourceCard,
      };
      return state;
    }

    // ----- 3b. Respond to 火攻 Discard Matching Suit -----
    case 'RESPOND_HUOGONG': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'HUOGONG_DISCARD' || prompt.casterSeat !== action.seat) return prevState;
      const caster = state.players[action.seat];
      const target = state.players[prompt.targetSeat];
      state.pendingPrompt = null;

      if (!action.discardCardId) {
        addLog(state, 'sgs', `🔥 ${SEAT_SHORT[action.seat]}军放弃弃置同花色牌，【火攻】未点燃`);
        return state;
      }
      const idx = caster.mainHand.findIndex((c) => c.id === action.discardCardId);
      if (idx === -1) return prevState;
      const disc = caster.mainHand[idx];
      const matches =
        prompt.shownCard.suit === 'uno'
          ? disc.unoColor === prompt.shownCard.unoColor && prompt.shownCard.unoColor !== 'wild'
          : disc.suit === prompt.shownCard.suit;
      if (!matches) return prevState;

      caster.mainHand.splice(idx, 1);
      state.mainDiscard.push(disc);
      const hadTengjia = target.equipment.armor?.name === '藤甲';
      emitEffect(
        state,
        'card_clash',
        action.seat,
        prompt.targetSeat,
        `🔥 ${SEAT_SHORT[action.seat]}军火攻引燃`,
        undefined,
        prompt.targetNodeId,
        {
          subTitle: '火攻·引燃命中！',
          outcomeText: `${SEAT_SHORT[action.seat]}军 弃同花色点燃火焰伤害`,
          cards: [
            toEffectCardMini(`${SEAT_SHORT[prompt.targetSeat]}军展示`, prompt.shownCard, false),
            toEffectCardMini(`${SEAT_SHORT[action.seat]}军弃置`, disc, true),
          ],
        }
      );
      addLog(state, 'sgs', `🔥 ${SEAT_SHORT[action.seat]}军弃置 ${formatCardShort(disc)} 点燃【火攻】！`);
      const hgDamageSource: DamageSourceMeta | undefined = prompt.sourceCard
        ? { cards: [prompt.sourceCard] }
        : undefined;
      destroySpecificPiece(state, prompt.targetNodeId, action.seat, '火攻烈焰', 'fire', false, true, hgDamageSource);

      // C: 目标穿藤甲 -> 额外点选 1 枚前线营外棋子；铁索连环 -> 逐一由进攻方点选传导目标！
      const hgPicks: OutsidePickItem[] = [];
      if (
        hadTengjia &&
        state.phase !== 'ended' &&
        !target.eliminated &&
        getTrickEligibleTargets(state.board, prompt.targetSeat).length > 0
      ) {
        addLog(state, 'sgs', `🔥 ${SEAT_SHORT[prompt.targetSeat]}军【藤甲】引燃！${SEAT_SHORT[action.seat]}军可额外点选 1 枚前线营外棋子消灭！`);
        hgPicks.push({
          pickerSeat: action.seat,
          targetSeat: prompt.targetSeat,
          count: 1,
          reason: '火攻·藤甲引燃',
          element: 'fire',
          damageCards: prompt.sourceCard ? [prompt.sourceCard] : undefined,
        });
      }
      hgPicks.push(...collectChainPicks(state, prompt.targetSeat, action.seat, 'fire', '铁索连环传导', hgDamageSource));
      if (hgPicks.length > 0) {
        startOrQueueOutsidePicks(state, hgPicks);
      }
      checkZeroCardUnoBurst(state, action.seat);
      return state;
    }

    // ----- 3b2. Dou Dizhu 对子/连对 Player-Chosen Scout -----
    case 'PICK_SCOUT_PIECE': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'SCOUT_PIECE_PICK' || prompt.pickerSeat !== action.seat) return prevState;
      const eligible = getScoutEligibleNodeIds(state.board, action.seat);
      if (!eligible.includes(action.targetNodeId)) return prevState;
      const piece = state.board[action.targetNodeId]!;
      piece.revealed = true;
      addLog(
        state,
        'ddz',
        `🔍 侦察成功！${SEAT_SHORT[action.seat]}军翻开 ${SEAT_SHORT[piece.owner]}军暗棋【${PIECE_META[piece.kind].label}】！`
      );
      const rem = prompt.remainingCount - 1;
      if (rem <= 0 || getScoutEligibleNodeIds(state.board, action.seat).length === 0) {
        state.pendingPrompt = null;
      } else {
        state.pendingPrompt = { ...prompt, remainingCount: rem };
      }
      return state;
    }

    // ----- 3c. 五谷丰登 Face-Up Card Pick -----
    case 'PICK_WUGU_CARD': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'WUGU_PICK' || prompt.queue[0] !== action.seat) return prevState;
      const idx = prompt.cards.findIndex((c) => c.id === action.cardId);
      if (idx === -1) return prevState;
      const [picked] = prompt.cards.splice(idx, 1);
      state.players[action.seat].mainHand.push(picked);
      syncUnoCalledFlag(state.players[action.seat]);
      const cardLabel = formatCardShort(picked);
      emitEffect(state, 'card_clash', action.seat, action.seat, `五谷丰登·选牌`, undefined, undefined, {
        subTitle: '五谷丰登·选牌',
        outcomeText: `${SEAT_SHORT[action.seat]}军 选得 ${picked.name}`,
        cards: [toEffectCardMini(`${SEAT_SHORT[action.seat]}军`, picked, true)],
      });
      addLog(state, 'sgs', `🌾 ${SEAT_SHORT[action.seat]}军从【五谷丰登】挑选了 ${cardLabel}`);
      const nextLog = [...(prompt.takenLog ?? []), { seat: action.seat, label: cardLabel }];
      const nextQueue = prompt.queue.slice(1).filter((s) => !state.players[s].eliminated);
      if (nextQueue.length === 0 || prompt.cards.length === 0) {
        if (prompt.cards.length > 0) state.mainDiscard.push(...prompt.cards);
        state.pendingPrompt = null;
      } else {
        state.pendingPrompt = { ...prompt, queue: nextQueue, takenLog: nextLog };
      }
      return state;
    }

    // ----- 3d. 过河拆桥 / 顺手牵羊 / 寒冰剑 / 反馈 Zone Pick -----
    case 'PICK_TRICK_ZONE': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'TRICK_ZONE_PICK' || prompt.casterSeat !== action.seat) return prevState;
      if (prompt.handOnly && action.zone !== 'hand') return prevState;
      state.pendingPrompt = null;
      applyTrickZonePick(
        state,
        prompt.casterSeat,
        prompt.targetSeat,
        prompt.trickName,
        action.zone,
        action.delayCardId,
        Boolean(prompt.reversed),
        action.handIndex
      );
      return state;
    }

    // ----- 3e. Respond to Trick / UNO Skip with 【无懈可击】 or 【UNO反转】 -----
    case 'RESPOND_TRICK_REVERSE': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'SGS_TRICK_REVERSE' || prompt.targetSeat !== action.seat) return prevState;
      const responder = state.players[action.seat];
      const { sourceSeat, targetSeat, trickCard, canUnoReverse, canWuxie, isGroupTrick, isUnoSkip, originalTargetSeat, sourceNodeId, targetNodeId } = prompt;
      state.pendingPrompt = null;

      // Priority 1: 【无懈可击】 (或卧龙【看破】黑色牌，支持预备卧龙即刻切将!) cancels trick or UNO Skip!
      if (action.wuxieCardId && canWuxie) {
        const idx = responder.mainHand.findIndex(
          (c) =>
            c.id === action.wuxieCardId &&
            (canCardBeWuxie(state, responder, c) ||
              (hasPendingGeneral(state, responder, 'wolong') && !responder.offTurnSwapUsed && isBlackCard(c)))
        );
        if (idx !== -1) {
          const wx = responder.mainHand[idx];
          if (wx.name !== '无懈可击' && !hasGeneral(state, responder, 'wolong')) {
            activatePendingGeneralIfMatches(state, responder, 'wolong', '【看破】');
          }
          responder.mainHand.splice(idx, 1);
          state.mainDiscard.push(wx);
          if (trickCard.category === 'delay') state.mainDiscard.push(trickCard);
          addLog(state, 'sgs', `🛡 ${SEAT_SHORT[action.seat]}军打出${wx.name === '无懈可击' ? '【无懈可击】' : `【看破·${formatCardShort(wx)}】`}抵消了【${trickCard.name}】！`);
          checkZeroCardUnoBurst(state, action.seat);
          return state;
        }
      }

      // Priority 2: 【UNO反转】 reverses single-target tricks AND UNO Skip (when UNO color/symbol matches)!
      if (action.reverseCardId && canUnoReverse && !isGroupTrick) {
        const idx = responder.mainHand.findIndex(
          (c) => c.id === action.reverseCardId && isPlayableUnoReverse(state, c)
        );
        if (idx !== -1) {
          const revCard = responder.mainHand.splice(idx, 1)[0];
          state.mainDiscard.push(revCard);
          state.unoTopCard = revCard;
          state.unoLastPlayedBy = action.seat;
          if (revCard.unoColor !== 'wild') state.unoActiveColor = revCard.unoColor;
          state.turnDirection = state.turnDirection === 1 ? -1 : 1;
          if (isUnoSkip) {
            state.skipSeats.push(sourceSeat);
            addLog(
              state,
              'uno',
              `⇄ ${SEAT_SHORT[action.seat]}军打出 ${formatCardShort(revCard)} 反弹【UNO 跳过】并反转回合方向！${SEAT_SHORT[sourceSeat]}军下回合将被跳过！`
            );
            emitEffect(state, 'uno_reverse', action.seat, sourceSeat, `${SEAT_SHORT[action.seat]}军 ⇄反弹跳过 ➔ ${SEAT_SHORT[sourceSeat]}军`);
          } else {
            addLog(
              state,
              'uno',
              `⇄ ${SEAT_SHORT[action.seat]}军打出 ${formatCardShort(revCard)} 反制单体锦囊【${trickCard.name}】并反转回合方向！${getReversedTrickHint(trickCard.name)}`
            );
            emitEffect(state, 'uno_reverse', action.seat, sourceSeat, `${SEAT_SHORT[action.seat]}军 ⇄反转${trickCard.name} ➔ ${SEAT_SHORT[sourceSeat]}军`);
            executeSingleTargetTrick(state, sourceSeat, originalTargetSeat ?? targetSeat, trickCard, true, { sourceNodeId, targetNodeId });
          }
          grantUnoClearStackIfCleared(state, action.seat, true);
          checkZeroCardUnoBurst(state, action.seat);
          return state;
        }
      }

      // Otherwise execute original effect
      if (isUnoSkip) {
        state.skipSeats.push(targetSeat);
        addLog(state, 'uno', `⊘ 【UNO 跳过】生效：${SEAT_SHORT[targetSeat]}军下回合将被跳过！`);
      } else if (isGroupTrick || trickCard.name === '无中生有') {
        executeGroupOrSelfTrick(state, sourceSeat, trickCard);
      } else {
        executeSingleTargetTrick(state, sourceSeat, originalTargetSeat ?? targetSeat, trickCard, false, { sourceNodeId, targetNodeId });
      }
      return state;
    }

    // ----- 4. Play Dou Dizhu Combo (UNLIMITED per turn!) -----
    case 'PLAY_DDZ_COMBO': {
      const p = state.players[action.seat];
      const prompt = state.pendingPrompt;
      const isChainReply = prompt?.kind === 'DDZ_CHAIN' && prompt.chain.pendingSeat === action.seat;

      if (!isChainReply) {
        if (prompt || state.turnPhase !== 'action') return prevState;
        if (action.seat !== state.currentSeat) return prevState;
        if (p.leBuSiShuActive) return prevState;
      }

      const selected = action.cardIds
        .map((id) => p.mainHand.find((c) => c.id === id))
        .filter((c): c is SgsCard => Boolean(c));
      if (selected.length !== action.cardIds.length) return prevState;

      const combo = analyzeCombo(selected);
      if (!combo) return prevState;

      if (isChainReply && !canBeatCombo(prompt.chain.activeCombo, combo)) {
        return prevState;
      }

      for (const c of selected) {
        removeCardFromHand(p, c.id);
        state.mainDiscard.push(c);
      }
      grantUnoClearStackIfCleared(state, action.seat, selected.some((c) => c.category === 'uno'));
      state.turnFlags.playedCardsCount += selected.length;
      addLog(state, 'ddz', `🃏 ${SEAT_SHORT[action.seat]}军按斗地主打出【${combo.label}】！`);
      state.lastPlayedInfo = `${SEAT_SHORT[action.seat]}军打出斗地主【${combo.label}】`;

      if (isAirplaneCombo(combo)) {
        p.engineerBuffRounds = 999;
        emitEffect(state, 'card_clash', action.seat, action.seat, '✈️ 飞机·永久工兵化', undefined, undefined, {
          subTitle: '✈️ 飞机·永久工兵化',
          outcomeText: `${SEAT_SHORT[action.seat]}军全军所有棋子永久工兵化！`,
        });
        addLog(state, 'ddz', `✈️ ${SEAT_SHORT[action.seat]}军打出飞机！所有可移动棋子获得【永久工兵化】（铁路任意拐弯 + 可排雷，本局永久生效）！`);
      }

      if (combo.type === 'bomb' || combo.type === 'rocket') {
        state.multiplier *= 2;
        const shots =
          combo.type === 'rocket'
            ? (combo.length >= 3 ? 2 : 1)
            : (combo.length >= 6 ? 2 : 1);
        // Item 2: 王炸 clears own delay tricks!
        if (combo.type === 'rocket' && p.delayTricks.length > 0) {
          state.mainDiscard.push(...p.delayTricks);
          p.delayTricks = [];
          addLog(state, 'ddz', `🚀 【王炸核威慑】清空 ${SEAT_SHORT[action.seat]}军判定区所有延时锦囊！`);
        }
        addLog(state, 'ddz', `💣 ${combo.label} 威力爆发！倍率翻倍至 ×${state.multiplier}，获得 ${shots} 发空袭！`);
        const nextChain: DdzChainState | undefined = isChainReply
          ? {
              ...prompt.chain,
              activeCombo: combo,
              lastPlayerSeat: action.seat,
              passedSeats: [],
              pendingSeat: action.seat,
            }
          : undefined;
        checkZeroCardUnoBurst(state, action.seat);
        if (getMissileEligibleTargets(state.board, action.seat).length > 0) {
          state.pendingPrompt = {
            kind: 'MISSILE_TARGET',
            queue: Array.from({ length: shots }, () => action.seat),
            sourceReason: combo.label,
            resumeChain: nextChain,
          };
          return state;
        }
      }

      const chain: DdzChainState = isChainReply
        ? {
            ...prompt.chain,
            activeCombo: combo,
            lastPlayerSeat: action.seat,
            passedSeats: [],
            pendingSeat: action.seat,
          }
        : {
            ownerSeat: action.seat,
            activeCombo: combo,
            lastPlayerSeat: action.seat,
            passedSeats: [],
            pendingSeat: action.seat,
          };

      checkZeroCardUnoBurst(state, action.seat);
      advanceDdzChain(state, chain);
      return state;
    }

    // ----- 5. Pass in DDZ_CHAIN (NO Mahjong penalty! Strict 摸一打一!) -----
    case 'PASS_DDZ': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'DDZ_CHAIN' || prompt.chain.pendingSeat !== action.seat) return prevState;
      const chain = {
        ...prompt.chain,
        passedSeats: [...prompt.chain.passedSeats, action.seat],
      };

      addLog(state, 'ddz', `${SEAT_SHORT[action.seat]}军斗地主不要/过`);
      advanceDdzChain(state, chain);
      return state;
    }

    // ----- 5b. Convert 1 Dou Dizhu stack into 额外麻将换牌 (先打后摸，保持 14 张可自摸胡!) -----
    case 'CONVERT_BONUS_TO_MOQIE': {
      if (state.pendingPrompt || state.turnPhase !== 'action' || action.seat !== state.currentSeat) return prevState;
      const p = state.players[action.seat];
      if (p.leBuSiShuActive || p.bingLiangActive || p.extraBasicBonus <= 0 || p.mahjongHand.length === 0) return prevState;
      p.extraBasicBonus -= 1;
      addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[action.seat]}军消耗 1 层【斗地主叠层】进行【额外麻将换牌】：请先打出 1 张麻将，随后摸入 1 张新牌（可自摸胡！）`);
      state.pendingPrompt = {
        kind: 'MAHJONG_MOQIE_DISCARD',
        seat: action.seat,
      };
      return state;
    }

    // ----- 5c. Spend 1 Dou Dizhu Stack freely (杀 / 酒 / 桃 / 额外移动 / 麻将摸切) -----
    case 'USE_DDZ_STACK': {
      if (state.pendingPrompt || state.turnPhase !== 'action' || action.seat !== state.currentSeat) return prevState;
      const p = state.players[action.seat];
      if (p.leBuSiShuActive || p.extraBasicBonus <= 0) return prevState;

      if (action.effect === 'move') {
        p.extraBasicBonus -= 1;
        state.turnFlags.extraMovesRemaining += 1;
        addLog(state, 'ddz', `♟ ${SEAT_SHORT[p.seat]}军消耗 1 层【斗地主叠层】获得 +1 次军棋额外移动（剩余叠层 ×${p.extraBasicBonus}）！`);
        return state;
      }

      if (action.effect === 'wine') {
        p.extraBasicBonus -= 1;
        p.wineActive = true;
        state.turnFlags.usedWineThisTurn = true;
        addLog(state, 'ddz', `🍶 ${SEAT_SHORT[p.seat]}军消耗 1 层【斗地主叠层】视为使用【酒】（下次【杀】师长以下等级临时 +1，剩余 ×${p.extraBasicBonus}）！`);
        emitEffect(state, 'wine', p.seat, p.seat, `🍶 ${SEAT_SHORT[p.seat]}军 叠层饮酒 (师长以下+1级)`);
        return state;
      }

      if (action.effect === 'peach') {
        const ally = state.players.find((x) => !x.eliminated && !isEnemy(p.seat, x.seat) && x.seat !== p.seat);
        const tgtSeat =
          getRevivablePieceKinds(state, p.seat).length > 0
            ? p.seat
            : ally && getRevivablePieceKinds(state, ally.seat).length > 0
              ? ally.seat
              : null;
        if (tgtSeat === null) return prevState;
        p.extraBasicBonus -= 1;
        addLog(state, 'ddz', `🍑 ${SEAT_SHORT[p.seat]}军消耗 1 层【斗地主叠层】视为使用【桃】复活阵亡棋子（剩余 ×${p.extraBasicBonus}）！`);
        emitEffect(state, 'peach', p.seat, tgtSeat, `🍑 ${SEAT_SHORT[p.seat]}军 叠层桃·复生 ➔ ${SEAT_SHORT[tgtSeat]}军`);
        requestOrReviveFallenPiece(state, p.seat, tgtSeat, '斗地主叠层·桃');
        return state;
      }

      if (action.effect === 'moqie') {
        if (p.bingLiangActive || p.mahjongHand.length === 0) return prevState;
        p.extraBasicBonus -= 1;
        addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[action.seat]}军消耗 1 层【斗地主叠层】进行【额外麻将换牌】：请先打出 1 张麻将，随后摸入 1 张新牌（可自摸胡！）`);
        state.pendingPrompt = {
          kind: 'MAHJONG_MOQIE_DISCARD',
          seat: action.seat,
        };
        return state;
      }

      return prevState;
    }

    // ----- 5d. Spend 1 UNO Stack (桃 / 酒) -----
    case 'USE_UNO_STACK': {
      if (state.pendingPrompt || state.turnPhase !== 'action' || action.seat !== state.currentSeat) return prevState;
      const p = state.players[action.seat];
      if (p.leBuSiShuActive || p.unoStack <= 0) return prevState;

      if (action.effect === 'wine') {
        p.unoStack -= 1;
        p.wineActive = true;
        state.turnFlags.usedWineThisTurn = true;
        addLog(state, 'uno', `🍶 ${SEAT_SHORT[p.seat]}军消耗 1 层【UNO叠层】视为使用【酒】（下次【杀】师长以下等级临时 +1，剩余 ×${p.unoStack}）！`);
        emitEffect(state, 'wine', p.seat, p.seat, `🍶 ${SEAT_SHORT[p.seat]}军 UNO叠层饮酒 (师长以下+1级)`);
        return state;
      }

      if (action.effect === 'peach') {
        const ally = state.players.find((x) => !x.eliminated && !isEnemy(p.seat, x.seat) && x.seat !== p.seat);
        const tgtSeat =
          getRevivablePieceKinds(state, p.seat).length > 0
            ? p.seat
            : ally && getRevivablePieceKinds(state, ally.seat).length > 0
              ? ally.seat
              : null;
        if (tgtSeat === null) return prevState;
        p.unoStack -= 1;
        addLog(state, 'uno', `🍑 ${SEAT_SHORT[p.seat]}军消耗 1 层【UNO叠层】视为使用【桃】复活阵亡棋子（剩余 ×${p.unoStack}）！`);
        emitEffect(state, 'peach', p.seat, tgtSeat, `🍑 ${SEAT_SHORT[p.seat]}军 UNO叠层·桃复生 ➔ ${SEAT_SHORT[tgtSeat]}军`);
        requestOrReviveFallenPiece(state, p.seat, tgtSeat, 'UNO叠层·桃');
        return state;
      }

      return prevState;
    }

    // ----- 5e. Choose which fallen chess piece to revive -----
    case 'PICK_REVIVE_PIECE': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'REVIVE_PIECE_PICK' || prompt.pickerSeat !== action.seat) return prevState;
      if (!prompt.options.includes(action.pieceKind)) return prevState;
      if (getReviveEligibleNodeIds(state.board, prompt.targetSeat, action.pieceKind).length === 0) {
        state.pendingPrompt = null;
        addLog(state, 'chess', `⚠ ${SEAT_SHORT[prompt.targetSeat]}军本方棋盘位置已全部占满，无法复活棋子！`);
        return state;
      }
      if (!state.players[prompt.pickerSeat].isBot) {
        state.pendingPrompt = {
          kind: 'REVIVE_NODE_PICK',
          pickerSeat: prompt.pickerSeat,
          targetSeat: prompt.targetSeat,
          pieceKind: action.pieceKind,
          reason: prompt.reason,
        };
        addLog(
          state,
          'chess',
          `✨ ${SEAT_SHORT[prompt.pickerSeat]}军请在 ${SEAT_SHORT[prompt.targetSeat]}军本方棋盘（含行营）点击一个空位复活【${PIECE_META[action.pieceKind].label}】！`
        );
        return state;
      }
      state.pendingPrompt = null;
      reviveFallenPiece(state, prompt.targetSeat, action.pieceKind);
      return state;
    }

    // ----- 5f. Place revived fallen chess piece onto player-chosen own-territory square -----
    case 'PLACE_REVIVE_PIECE': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'REVIVE_NODE_PICK' || prompt.pickerSeat !== action.seat) return prevState;
      const eligible = getReviveEligibleNodeIds(state.board, prompt.targetSeat, prompt.pieceKind);
      if (eligible.length === 0) {
        state.pendingPrompt = null;
        addLog(state, 'chess', `⚠ ${SEAT_SHORT[prompt.targetSeat]}军本方棋盘位置已全部占满，无法复活棋子！`);
        return state;
      }
      if (!eligible.includes(action.targetNodeId)) return prevState;
      state.pendingPrompt = null;
      reviveFallenPiece(state, prompt.targetSeat, prompt.pieceKind, action.targetNodeId);
      return state;
    }

    // ----- 6. Play UNO Card (UNLIMITED per turn; +2/+4 self-draw; Reverse allowed off-turn!) -----
    case 'PLAY_UNO_CARD': {
      if (state.pendingPrompt || state.turnPhase !== 'action') return prevState;
      const p = state.players[action.seat];
      if (!p || p.eliminated) return prevState;
      const card = p.mainHand.find((c) => c.id === action.cardId);
      if (!card) return prevState;
      const isOffTurn = action.seat !== state.currentSeat;
      if (isOffTurn) {
        if (!isPlayableUnoReverse(state, card)) return prevState;
      } else {
        if (p.leBuSiShuActive) return prevState;
        if (!canPlayAsUno(card, state.unoTopCard, state.unoActiveColor)) return prevState;
      }

      removeCardFromHand(p, card.id);
      state.mainDiscard.push(card);
      state.unoTopCard = card;
      state.unoLastPlayedBy = action.seat;
      if (!isOffTurn) state.turnFlags.playedCardsCount += 1;

      const newColor: UnoActiveColor =
        card.unoColor === 'wild'
          ? (action.chosenColor ?? chooseBestUnoColor(p.mainHand))
          : card.unoColor;
      state.unoActiveColor = newColor;

      addLog(
        state,
        'uno',
        `🎴 ${SEAT_SHORT[action.seat]}军${isOffTurn ? '（回合外插打！）' : ''}按 UNO 打出 ${formatCardShort(card)}（当前色：${UNO_COLOR_LABEL[newColor]}）`
      );
      state.lastPlayedInfo = `UNO：${SEAT_SHORT[action.seat]}军 ${card.name} → ${UNO_COLOR_LABEL[newColor]}`;

      if (card.unoAction === 'reverse') {
        state.turnDirection = state.turnDirection === 1 ? -1 : 1;
        emitEffect(state, 'uno_reverse', action.seat, state.currentSeat, `${SEAT_SHORT[action.seat]}军 ⇄反转${isOffTurn ? '(回合外)' : ''}`);
        addLog(state, 'uno', `⇄ 【UNO 反转${isOffTurn ? '·回合外' : ''}】行动方向切换为 ${state.turnDirection === 1 ? '↻ 顺时针' : '↺ 逆时针'}！`);
      } else if (card.unoAction === 'skip') {
        const skipped = nextSeat(action.seat, state.turnDirection);
        const skP = state.players[skipped];
        const skHasWx = skP.mainHand.some((c) => canCardBeWuxie(state, skP, c));
        const skHasRev = skP.mainHand.some((c) => isPlayableUnoReverse(state, c));
        if (skHasWx || skHasRev) {
          addLog(state, 'uno', `⊘ 【UNO 跳过】指向 ${SEAT_SHORT[skipped]}军 → 可打出【${skHasRev ? 'UNO反转/' : ''}无懈可击】响应！`);
          state.pendingPrompt = {
            kind: 'SGS_TRICK_REVERSE',
            targetSeat: skipped,
            sourceSeat: action.seat,
            trickCard: card,
            canUnoReverse: skHasRev,
            canWuxie: skHasWx,
            isUnoSkip: true,
          };
          grantUnoClearStackIfCleared(state, action.seat, card.category === 'uno');
          checkZeroCardUnoBurst(state, action.seat);
          return state;
        }
        state.skipSeats.push(skipped);
        addLog(state, 'uno', `⊘ 【UNO 跳过】${SEAT_SHORT[skipped]}军下回合将被跳过！`);
      } else if (card.unoAction === 'draw2') {
        drawMainCards(state, action.seat, 2);
        addLog(state, 'uno', `➕ 【UNO+2】${SEAT_SHORT[action.seat]}军为自己摸 2 张主牌！`);
      } else if (card.unoAction === 'wild4') {
        drawMainCards(state, action.seat, 4);
        addLog(state, 'uno', `➕ 【UNO+4王牌】${SEAT_SHORT[action.seat]}军变色为 ${UNO_COLOR_LABEL[newColor]} 并为自己摸 4 张主牌！`);
      }

      grantUnoClearStackIfCleared(state, action.seat, card.category === 'uno');
      checkZeroCardUnoBurst(state, action.seat);
      return state;
    }

    // ----- 7. Call / Catch UNO -----
    case 'CALL_UNO': {
      const p = state.players[action.seat];
      if (p.mainHand.length === 1 && !p.unoCalled) {
        p.unoCalled = true;
        p.unoStack += 1;
        addLog(
          state,
          'uno',
          `📢 ${SEAT_SHORT[action.seat]}军大喊："UNO！" 获得 +1【UNO叠层】（当前 ×${p.unoStack}，可当 🍑桃 或 🍶酒 使用）！`
        );
      }
      return state;
    }

    case 'CATCH_UNO': {
      const target = state.players[action.targetSeat];
      if (target.mainHand.length === 1 && !target.unoCalled && action.catcherSeat !== action.targetSeat) {
        drawMainCards(state, action.targetSeat, 2);
        addLog(state, 'uno', `🚨 ${SEAT_SHORT[action.catcherSeat]}军抓包 ${SEAT_SHORT[action.targetSeat]}军忘喊 UNO！罚摸 2 张主牌！`);
      }
      return state;
    }

    // ----- 8. Mahjong Discard (Strict 摸一打一 in End Phase, plus Peng balance discard) -----
    case 'DISCARD_MAHJONG': {
      const p = state.players[action.seat];
      const prompt = state.pendingPrompt;

      if (prompt?.kind === 'MAHJONG_PENG_DISCARD') {
        if (prompt.seat !== action.seat) return prevState;
        const tile = removeTileFromHand(p, action.tileId);
        if (!tile) return prevState;
        state.pendingPrompt = null;
        addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[action.seat]}军碰牌后打出 ${formatTile(tile)}（保持手牌数）`);
        handleMahjongDiscarded(state, action.seat, tile, prompt.resumeChain);
        maybeCompleteEndMahjongPhase(state);
        return state;
      }

      if (prompt?.kind === 'MAHJONG_GANG_DISCARD') {
        if (prompt.seat !== action.seat) return prevState;
        const tile = removeTileFromHand(p, action.tileId);
        if (!tile) return prevState;
        state.pendingPrompt = null;
        addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[action.seat]}军明杠补牌后打出 ${formatTile(tile)}（保持手牌数）`);
        handleMahjongDiscarded(state, action.seat, tile, prompt.resumeChain);
        maybeCompleteEndMahjongPhase(state);
        return state;
      }

      if (prompt?.kind === 'MAHJONG_MOQIE_DISCARD') {
        if (prompt.seat !== action.seat) return prevState;
        const tile = removeTileFromHand(p, action.tileId);
        if (!tile) return prevState;
        state.pendingPrompt = null;
        drawMahjongTile(state, action.seat);
        addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[action.seat]}军完成额外麻将换牌：先打出 ${formatTile(tile)}，随后摸入 1 张新牌！`);
        handleMahjongDiscarded(state, action.seat, tile);
        maybeCompleteEndMahjongPhase(state);
        return state;
      }

      if (prompt) return prevState;
      if (action.seat !== state.currentSeat) return prevState;
      if (p.bingLiangActive) return prevState;
      if (state.turnPhase !== 'end_mahjong') return prevState;
      if (state.turnFlags.discardedMahjong) return prevState;

      const tile = removeTileFromHand(p, action.tileId);
      if (!tile) return prevState;
      state.turnFlags.discardedMahjong = true;
      state.turnFlags.gangKaiPending = false;
      addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[action.seat]}军于回合结束阶段打出 ${formatTile(tile)}`);
      handleMahjongDiscarded(state, action.seat, tile);
      maybeCompleteEndMahjongPhase(state);
      return state;
    }

    // ----- 9. Claim Mahjong Discard -----
    case 'CLAIM_MAHJONG': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'MAHJONG_CLAIM') return prevState;
      if (!prompt.options.some((o) => o.seat === action.seat)) return prevState;
      if (prompt.decidedSeats.includes(action.seat)) return prevState;

      prompt.decidedSeats.push(action.seat);
      prompt.decisions[action.seat] = action.decision;

      if (prompt.decidedSeats.length >= prompt.options.length) {
        finalizeMahjongClaims(state, prompt);
      }
      return state;
    }

    // ----- 10. Self Mahjong Action (also supports 自摸胡 during extra moqie, 杠上开花 & 回合结束阶段!) -----
    case 'SELF_MAHJONG_ACTION': {
      if (action.seat === state.currentSeat && state.players[action.seat]?.bingLiangActive) return prevState;
      const isMoqieHu =
        action.action === 'zimo_hu' &&
        state.pendingPrompt?.kind === 'MAHJONG_MOQIE_DISCARD' &&
        state.pendingPrompt.seat === action.seat;
      const isGangDiscardHu =
        action.action === 'zimo_hu' &&
        state.pendingPrompt?.kind === 'MAHJONG_GANG_DISCARD' &&
        state.pendingPrompt.seat === action.seat;
      const isEndPhaseHu =
        action.action === 'zimo_hu' &&
        !state.pendingPrompt &&
        state.turnPhase === 'end_mahjong' &&
        action.seat === state.currentSeat &&
        !state.turnFlags.discardedMahjong;
      if (!isMoqieHu && !isGangDiscardHu && !isEndPhaseHu && (state.pendingPrompt || state.turnPhase !== 'action' || action.seat !== state.currentSeat)) {
        return prevState;
      }
      const p = state.players[action.seat];
      const isGangKai = isGangDiscardHu || state.turnFlags.gangKaiPending;
      const self = getSelfActions(p, isGangKai);

      if (action.action === 'zimo_hu' && self.canZimoHu) {
        const gangResumeChain =
          state.pendingPrompt?.kind === 'MAHJONG_GANG_DISCARD' ? state.pendingPrompt.resumeChain : undefined;
        p.hasHu = true;
        p.huCount += 1;
        p.totalFan += self.huResult.fan;
        const missileCount = self.huResult.fan >= 4 ? 2 : 1;
        let huTileLabel = '';
        if (p.mahjongHand.length % 3 === 2) {
          if (!isMoqieHu && !isGangDiscardHu) state.turnFlags.discardedMahjong = true;
          const drawnIdx = p.lastDrawnMahjongTileId
            ? p.mahjongHand.findIndex((t) => t.id === p.lastDrawnMahjongTileId)
            : -1;
          const [removed] =
            drawnIdx !== -1 ? p.mahjongHand.splice(drawnIdx, 1) : [p.mahjongHand.pop()!];
          p.mahjongRiver.push(removed);
          if (!p.huTiles) p.huTiles = [];
          p.huTiles.push(removed);
          huTileLabel = `，打出胡牌【${formatTile(removed)}】并公开展示`;
          if (isMoqieHu) {
            const redrawn = drawMahjongTile(state, p.seat);
            huTileLabel += redrawn ? '，并摸入 1 张新牌' : '';
          }
          p.mahjongHand = sortMahjongHand(p.mahjongHand, p.dingque);
        }
        addLog(
          state,
          'mahjong',
          `🀄 ${SEAT_SHORT[p.seat]}军【${isGangKai ? '杠上开花' : isMoqieHu ? '额外摸切自摸' : '自摸胡牌'} ×${p.huCount}】（${self.huResult.patterns.join('·')}，${self.huResult.fan}番）${huTileLabel}！🚀 发射 ${missileCount} 枚导弹！`
        );
        emitEffect(state, 'mj_hu', p.seat, p.seat, `🀄 ${SEAT_SHORT[p.seat]}军${isGangKai ? '杠上开花' : '自摸胡牌'}！（${self.huResult.patterns.join('·')}·${self.huResult.fan}番）`);
        state.turnFlags.gangKaiPending = false;
        state.pendingPrompt = null;
        if (getMissileEligibleTargets(state.board, p.seat).length > 0) {
          state.pendingPrompt = {
            kind: 'MISSILE_TARGET',
            queue: Array.from({ length: missileCount }, () => p.seat),
            sourceReason: isGangKai ? '杠上开花' : isMoqieHu ? '摸切自摸' : '血流自摸',
            resumeChain: gangResumeChain,
          };
        } else if (gangResumeChain) {
          advanceDdzChain(state, gangResumeChain);
        } else {
          maybeCompleteEndMahjongPhase(state);
        }
        return state;
      }

      if (action.action === 'an_gang' && action.tileKey && self.anGangKeys.includes(action.tileKey)) {
        const [suit, valStr] = action.tileKey.split('_');
        const val = Number(valStr);
        const taken: MahjongTile[] = [];
        for (let i = 0; i < 4; i++) {
          const idx = p.mahjongHand.findIndex((t) => t.suit === suit && t.value === val);
          if (idx !== -1) taken.push(p.mahjongHand.splice(idx, 1)[0]);
        }
        p.mahjongMelds.push({ type: 'an_gang', tiles: taken });
        drawMahjongTile(state, p.seat);
        state.turnFlags.gangKaiPending = true;
        drawMainCards(state, p.seat, 2);
        emitEffect(state, 'mj_gang', p.seat, p.seat, `🀄 ${SEAT_SHORT[p.seat]}军暗杠【${formatTileKey(action.tileKey)}】`);
        addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[p.seat]}军【暗杠】${formatTileKey(action.tileKey)}：补摸 1 张麻将（可杠上开花）+ 军需补给 2 张主牌！`);
        return state;
      }

      if (action.action === 'bu_gang' && action.tileKey && self.buGangKeys.includes(action.tileKey)) {
        const [suit, valStr] = action.tileKey.split('_');
        const val = Number(valStr);
        const idx = p.mahjongHand.findIndex((t) => t.suit === suit && t.value === val);
        const meld = p.mahjongMelds.find((m) => m.type === 'peng' && m.tiles[0].suit === suit && m.tiles[0].value === val);
        if (idx !== -1 && meld) {
          const t = p.mahjongHand.splice(idx, 1)[0];
          meld.type = 'bu_gang';
          meld.tiles.push(t);
          drawMahjongTile(state, p.seat);
          state.turnFlags.gangKaiPending = true;
          drawMainCards(state, p.seat, 2);
          emitEffect(state, 'mj_gang', p.seat, p.seat, `🀄 ${SEAT_SHORT[p.seat]}军补杠【${formatTileKey(action.tileKey)}】`);
          addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[p.seat]}军【补杠】${formatTileKey(action.tileKey)}：补摸 1 张麻将（可杠上开花）+ 军需补给 2 张主牌！`);
        }
        return state;
      }
      return prevState;
    }

    // ----- 10b. Respond to Flag Dying Rescue (己方可桃/酒/叠层；队友仅可桃/叠层) -----
    case 'RESPOND_FLAG_DYING': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'FLAG_DYING_RESCUE' || prompt.queue[0] !== action.seat) return prevState;
      const responder = state.players[action.seat];
      const isSelf = action.seat === prompt.dyingSeat;

      if (action.save) {
        let usedWine = false;
        let label = '桃';
        let savedCard: SgsCard | undefined;
        if (action.useDdzStack && responder.extraBasicBonus >= 1) {
          responder.extraBasicBonus -= 1;
          label = '斗地主叠层·桃';
        } else if (action.useUnoStack && responder.unoStack >= 1) {
          responder.unoStack -= 1;
          label = 'UNO叠层·桃';
        } else if (action.cardId) {
          const c = responder.mainHand.find((x) => x.id === action.cardId);
          if (!c) return prevState;
          if (c.name === '桃') {
            label = '桃';
          } else if (hasGeneral(state, responder, 'huatuo') && !isSelf && isRedCard(c)) {
            label = '急救·红牌';
          } else if (hasGeneral(state, responder, 'shengzhaoyun') && c.suit === 'heart') {
            label = '龙魂·红桃桃';
          } else if (canExpansionCardAs(state, responder, c, 'peach', hasGeneral)) {
            label = '急救·红牌';
          } else if ((c.name === '酒' || (hasGeneral(state, responder, 'dongzhuo') && c.suit === 'spade')) && isSelf) {
            usedWine = true;
            label = c.name === '酒' ? '酒' : '酒池·黑桃';
          } else {
            return prevState; // Teammate STRICTLY cannot use 【酒】 to rescue dying flag!
          }
          savedCard = c;
          removeCardFromHand(responder, c.id);
          state.mainDiscard.push(c);
        } else {
          return prevState;
        }

        state.pendingPrompt = null;
        if (prompt.sourceType === 'chess_attack' && prompt.attackerNodeId && state.board[prompt.attackerNodeId]) {
          const atk = state.board[prompt.attackerNodeId]!;
          state.board[prompt.attackerNodeId] = null;
          addLog(
            state,
            'sgs',
            `✨ ${SEAT_SHORT[action.seat]}军打出【${label}】挽救 ${SEAT_SHORT[prompt.dyingSeat]}军军旗，并反杀扛旗敌子【${PIECE_META[atk.kind].label}】！`
          );
          emitEffect(
            state,
            usedWine ? 'wine' : 'peach',
            action.seat,
            prompt.dyingSeat,
            `✨ 【${label}】救旗反杀！`,
            prompt.flagNodeId,
            prompt.attackerNodeId
          );
          handlePieceKilled(
            state,
            atk.owner,
            atk.kind,
            prompt.dyingSeat,
            savedCard ? { cards: [savedCard] } : undefined
          );
        } else {
          addLog(
            state,
            'sgs',
            `✨ ${SEAT_SHORT[action.seat]}军打出【${label}】挽救 ${SEAT_SHORT[prompt.dyingSeat]}军军旗，成功拦截导弹！`
          );
          emitEffect(state, usedWine ? 'wine' : 'peach', action.seat, prompt.dyingSeat, `✨ 【${label}】拦弹救旗！`);
        }
        resumeAfterFlagPrompt(state, prompt);
        if (!state.pendingPrompt) checkZeroCardUnoBurst(state, action.seat);
        return state;
      }

      const rest = prompt.queue.slice(1);
      if (rest.length > 0) {
        addLog(state, 'sgs', `${SEAT_SHORT[action.seat]}军放弃救援，转向 ${SEAT_SHORT[rest[0]]}军求桃…`);
        state.pendingPrompt = { ...prompt, queue: rest };
        return state;
      }

      // All rescuers declined -> flag falls!
      state.pendingPrompt = null;
      if (prompt.sourceType === 'chess_attack' && prompt.attackerNodeId && state.board[prompt.attackerNodeId]) {
        const atk = state.board[prompt.attackerNodeId]!;
        state.board[prompt.attackerNodeId] = null;
        state.board[prompt.flagNodeId] = atk;
        addLog(state, 'chess', `🚩 无人救援！${SEAT_SHORT[prompt.killerSeat]}军夺取 ${SEAT_SHORT[prompt.dyingSeat]}军军旗！`);
        handlePieceKilled(state, prompt.dyingSeat, 'flag', prompt.killerSeat, {
          cards: prompt.damageCards,
          isCardlessSha: prompt.isCardlessSha,
        });
      } else {
        state.board[prompt.flagNodeId] = null;
        state.players[prompt.killerSeat].missileHits += 1;
        addLog(state, 'missile', `🚩 无人救援！${SEAT_SHORT[prompt.killerSeat]}军导弹摧毁 ${SEAT_SHORT[prompt.dyingSeat]}军军旗！`);
        handlePieceKilled(state, prompt.dyingSeat, 'flag', prompt.killerSeat, {
          cards: prompt.damageCards,
          isCardlessSha: prompt.isCardlessSha,
        });
      }
      resumeAfterFlagPrompt(state, prompt);
      return state;
    }

    // ----- 11. Launch Missile -----
    case 'LAUNCH_MISSILE': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'MISSILE_TARGET') return prevState;
      const shooter = prompt.queue[0];
      if (action.seat !== shooter) return prevState;

      const eligible = getMissileEligibleTargets(state.board, shooter);
      if (!eligible.includes(action.targetNodeId)) return prevState;

      const target = state.board[action.targetNodeId];
      const targetNode = TOPOLOGY.nodes[action.targetNodeId];
      if (!target || target.kind === 'flag' || !targetNode || targetNode.kind === 'camp' || targetNode.kind === 'hq') {
        return prevState;
      }
      state.board[action.targetNodeId] = null;
      state.players[shooter].missileHits += 1;
      state.lastMissile = {
        id: state.nextLogId,
        fromSeat: shooter,
        targetNodeId: action.targetNodeId,
        destroyedLabel: `${SEAT_SHORT[target.owner]}${PIECE_META[target.kind].label}`,
        timestamp: Date.now(),
      };
      addLog(
        state,
        'missile',
        `🚀 ${SEAT_SHORT[shooter]}军【${prompt.sourceReason}】导弹精准命中！摧毁 ${SEAT_SHORT[target.owner]}军【${PIECE_META[target.kind].label}】！`
      );
      handlePieceKilled(state, target.owner, target.kind, shooter);

      const restQueue = prompt.queue.slice(1).filter((s) => getMissileEligibleTargets(state.board, s).length > 0);
      if (state.phase === 'ended') return state;

      if (restQueue.length > 0) {
        state.pendingPrompt = { ...prompt, queue: restQueue };
      } else if (prompt.resumeChain) {
        advanceDdzChain(state, prompt.resumeChain);
      } else {
        state.pendingPrompt = null;
        maybeCompleteEndMahjongPhase(state);
      }
      return state;
    }

    // ----- 12. Active General Skills (仁德复活棋子 / 制衡 / 突袭) -----
    case 'USE_GENERAL_SKILL': {
      if (state.pendingPrompt || !state.enableGenerals || state.turnPhase !== 'action') return prevState;
      if (action.seat !== state.currentSeat) return prevState;
      const p = state.players[action.seat];
      if (p.leBuSiShuActive) return prevState;
      const usedSet = p.usedSkillsThisTurn ?? (p.usedSkillThisTurn ? [action.skill] : []);
      if (usedSet.includes(action.skill)) return prevState;

      // 排兵布阵：若需要发动的是预备武将技能，则立即触发换将生效！
      const reqGen = SKILL_OWNER_MAP[action.skill];
      if (reqGen && !hasGeneral(state, p, reqGen)) {
        activatePendingGeneralIfMatches(state, p, reqGen, `发动【${action.skill}】`);
      }

      // Batch 1 active general skills (标准补全13 + 阴7 + 雷8 + 神12 + 激将)
      const b1Res = executeBatch1GeneralSkill(
        state,
        p,
        action.skill,
        action.cardIds,
        action.targetSeat,
        action.secondTargetSeat,
        usedSet,
        B1_HOOKS
      );
      if (b1Res === 'handled') return state;
      if (b1Res === 'rejected') return prevState;

      if (action.skill === 'zhiheng' && hasGeneral(state, p, 'sunquan') && action.cardIds && action.cardIds.length > 0) {
        let count = 0;
        for (const id of action.cardIds) {
          const c = removeCardFromHand(p, id);
          if (c) {
            state.mainDiscard.push(c);
            count++;
          }
        }
        if (count > 0) {
          p.usedSkillThisTurn = true;
          p.usedSkillsThisTurn = [...usedSet, 'zhiheng'];
          drawMainCards(state, p.seat, count);
          addLog(state, 'general', `👑 孙权【制衡】弃 ${count} 张摸 ${count} 张主牌`);
        }
        return state;
      }

      if (action.skill === 'rende' && hasGeneral(state, p, 'liubei') && action.cardIds && action.cardIds.length > 0) {
        const ally = state.players.find((x) => !x.eliminated && !isEnemy(p.seat, x.seat) && x.seat !== p.seat);
        if (!ally) return prevState;
        const pick = action.cardIds.slice(0, 2);
        let given = 0;
        for (const id of pick) {
          const c = removeCardFromHand(p, id);
          if (c) {
            ally.mainHand.push(c);
            given++;
          }
        }
        if (given > 0) {
          syncUnoCalledFlag(ally);
          p.usedSkillThisTurn = true;
          p.usedSkillsThisTurn = [...usedSet, 'rende'];
          if (given >= 2) {
            const reviveSeat =
              getRevivablePieceKinds(state, p.seat).length > 0
                ? p.seat
                : getRevivablePieceKinds(state, ally.seat).length > 0
                  ? ally.seat
                  : null;
            if (reviveSeat !== null) {
              requestOrReviveFallenPiece(state, p.seat, reviveSeat, '刘备·仁德');
              addLog(state, 'general', `👑 刘备【仁德】交出 ${given} 张牌并触发复活！`);
            } else {
              addLog(state, 'general', `👑 刘备【仁德】交给队友 ${given} 张牌（暂无阵亡棋子可复活）`);
            }
          } else {
            addLog(state, 'general', `👑 刘备【仁德】交给队友 ${given} 张牌`);
          }
        }
        return state;
      }

      const enemySeat = action.targetSeat !== undefined && action.targetSeat !== p.seat && isEnemy(p.seat, action.targetSeat) && !state.players[action.targetSeat].eliminated
        ? action.targetSeat
        : state.players.find((x) => !x.eliminated && isEnemy(p.seat, x.seat))?.seat;

      // 夏侯渊【神速】
      if (action.skill === 'shensu' && hasGeneral(state, p, 'xiahouyuan')) {
        if (enemySeat === undefined || getTrickEligibleTargets(state.board, enemySeat).length === 0) return prevState;
        if (action.cardIds && action.cardIds.length > 0) {
          const drop = removeCardFromHand(p, action.cardIds[0]);
          if (drop) state.mainDiscard.push(drop);
        }
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'shensu'];
        state.turnFlags.movedPiece = true;
        state.turnFlags.playedShaCount += 1;
        p.usedKillThisTurn = true;
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·夏侯渊【神速】突击 ${SEAT_SHORT[enemySeat]}军！`);
        inflictPieceLoss(state, enemySeat, p.seat, 1, undefined, true, '夏侯渊·神速', true, { isCardlessSha: true });
        return state;
      }

      // 曹仁【据守】
      if (action.skill === 'jushou' && hasGeneral(state, p, 'caoren')) {
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'jushou'];
        p.jushouHandBonus = (p.jushouHandBonus ?? 0) + 3;
        drawMainCards(state, p.seat, 3);
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·曹仁【据守】摸 3 张主牌，本回合手牌上限 +3！`);
        return state;
      }

      // 于吉【蛊惑】
      if (action.skill === 'guhuo' && hasGeneral(state, p, 'yuji') && p.mainHand.length > 0) {
        const cid = action.cardIds?.[0] ?? p.mainHand[0].id;
        const card = removeCardFromHand(p, cid);
        if (!card) return prevState;
        state.mainDiscard.push(card);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'guhuo'];
        const jc = drawTopJudgeCard(state);
        if (jc && isRedCard(jc) && enemySeat !== undefined && getTrickEligibleTargets(state.board, enemySeat).length > 0) {
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·于吉【蛊惑】成真（${formatCardShort(jc)}红），打击 ${SEAT_SHORT[enemySeat]}军！`);
          inflictPieceLoss(state, enemySeat, p.seat, 1, undefined, true, '于吉·蛊惑', false, { cards: [card] });
        } else {
          drawMainCards(state, p.seat, 2);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·于吉【蛊惑】换牌，摸 2 张主牌！`);
        }
        return state;
      }

      // 典韦【强袭】
      if (action.skill === 'qiangxi' && hasGeneral(state, p, 'dianwei')) {
        if (enemySeat === undefined || getTrickEligibleTargets(state.board, enemySeat).length === 0) return prevState;
        const dropId = action.cardIds?.[0] ?? p.mainHand.find((c) => c.category === 'weapon')?.id ?? p.mainHand[0]?.id;
        if (!dropId) return prevState;
        const drop = removeCardFromHand(p, dropId);
        if (!drop) return prevState;
        state.mainDiscard.push(drop);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'qiangxi'];
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·典韦【强袭】弃置 ${formatCardShort(drop)}，猛袭 ${SEAT_SHORT[enemySeat]}军！`);
        inflictPieceLoss(state, enemySeat, p.seat, 1, undefined, true, '典韦·强袭', false, { cards: [drop] });
        return state;
      }

      // 荀彧【驱虎】（完整交互拼点）
      if (action.skill === 'quhu' && hasGeneral(state, p, 'xunyu')) {
        if (enemySeat === undefined || p.mainHand.length === 0 || state.players[enemySeat].mainHand.length === 0) return prevState;
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'quhu'];
        startPindianB1(
          state,
          p.seat,
          enemySeat,
          '荀彧·驱虎',
          { type: 'quhu', initiatorSeat: p.seat, targetSeat: enemySeat },
          B1_HOOKS,
          action.cardIds?.[0]
        );
        return state;
      }

      // 卧龙诸葛亮【火计】
      if (action.skill === 'huoji' && hasGeneral(state, p, 'wolong')) {
        if (enemySeat === undefined || getTrickEligibleTargets(state.board, enemySeat).length === 0) return prevState;
        const redCard = (action.cardIds?.[0] ? p.mainHand.find((c) => c.id === action.cardIds![0]) : p.mainHand.find((c) => isRedCard(c)));
        if (!redCard || !isRedCard(redCard)) return prevState;
        removeCardFromHand(p, redCard.id);
        state.mainDiscard.push(redCard);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'huoji'];
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·卧龙【火计】以红色牌 ${formatCardShort(redCard)} 当【火攻】轰击 ${SEAT_SHORT[enemySeat]}军！`);
        inflictPieceLoss(state, enemySeat, p.seat, 1, 'fire', true, '卧龙·火计', false, { cards: [redCard] });
        return state;
      }

      // 庞统【连环】
      if (action.skill === 'lianhuan' && hasGeneral(state, p, 'pangtong')) {
        const clubCard = action.cardIds?.[0] ? p.mainHand.find((c) => c.id === action.cardIds![0]) : p.mainHand.find((c) => c.suit === 'club');
        if (!clubCard || clubCard.suit !== 'club') return prevState;
        removeCardFromHand(p, clubCard.id);
        state.mainDiscard.push(clubCard);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'lianhuan'];
        if (enemySeat !== undefined && !state.players[enemySeat].chained) {
          state.players[enemySeat].chained = true;
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·庞统【连环】以梅花牌 ${formatCardShort(clubCard)} 连环 ${SEAT_SHORT[enemySeat]}军！`);
        } else {
          drawMainCards(state, p.seat, 1);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·庞统【连环】重铸 ${formatCardShort(clubCard)} 摸 1 张！`);
        }
        return state;
      }

      // 太史慈【天义】（完整交互拼点）
      if (action.skill === 'tianyi' && hasGeneral(state, p, 'taishici')) {
        if (enemySeat === undefined || p.mainHand.length === 0 || state.players[enemySeat].mainHand.length === 0) return prevState;
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'tianyi'];
        startPindianB1(
          state,
          p.seat,
          enemySeat,
          '太史慈·天义',
          { type: 'tianyi', initiatorSeat: p.seat, targetSeat: enemySeat },
          B1_HOOKS,
          action.cardIds?.[0]
        );
        return state;
      }

      // 袁绍【乱击】
      if (action.skill === 'luanji' && hasGeneral(state, p, 'yuanshao')) {
        let pair: [SgsCard, SgsCard] | null = null;
        if (action.cardIds && action.cardIds.length >= 2) {
          const c1 = p.mainHand.find((c) => c.id === action.cardIds![0]);
          const c2 = p.mainHand.find((c) => c.id === action.cardIds![1]);
          if (c1 && c2 && c1.id !== c2.id && c1.suit === c2.suit) pair = [c1, c2];
        } else {
          for (let i = 0; i < p.mainHand.length && !pair; i++) {
            for (let j = i + 1; j < p.mainHand.length; j++) {
              if (p.mainHand[i].suit === p.mainHand[j].suit && p.mainHand[i].suit !== 'joker') {
                pair = [p.mainHand[i], p.mainHand[j]];
                break;
              }
            }
          }
        }
        if (!pair) return prevState;
        removeCardFromHand(p, pair[0].id);
        removeCardFromHand(p, pair[1].id);
        state.mainDiscard.push(pair[0], pair[1]);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'luanji'];
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·袁绍【乱击】弃 ${formatCardShort(pair[0])}+${formatCardShort(pair[1])} 视为【万箭齐发】！`);
        executeGroupOrSelfTrick(state, p.seat, {
          id: `luanji_${state.nextLogId++}`,
          name: '万箭齐发',
          suit: pair[0].suit,
          rank: pair[0].rank,
          category: 'trick',
          unoColor: 'wild',
          description: '袁绍乱击虚拟万箭齐发',
        });
        return state;
      }

      // 颜良文丑【双雄】
      if (action.skill === 'shuangxiong' && hasGeneral(state, p, 'yanliangwenchou') && p.shuangxiongColor) {
        if (enemySeat === undefined || getTrickEligibleTargets(state.board, enemySeat).length === 0) return prevState;
        const needRed = p.shuangxiongColor === 'black';
        const matchCard = action.cardIds?.[0]
          ? p.mainHand.find((c) => c.id === action.cardIds![0])
          : p.mainHand.find((c) => (needRed ? isRedCard(c) : isBlackCard(c)));
        if (!matchCard || (needRed ? !isRedCard(matchCard) : !isBlackCard(matchCard))) return prevState;
        removeCardFromHand(p, matchCard.id);
        state.mainDiscard.push(matchCard);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'shuangxiong'];
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·颜良文丑【双雄】以 ${formatCardShort(matchCard)} 发起【决斗】！`);
        executeSingleTargetTrick(state, p.seat, enemySeat, {
          id: `sx_${state.nextLogId++}`,
          name: '决斗',
          suit: matchCard.suit,
          rank: matchCard.rank,
          category: 'trick',
          unoColor: 'wild',
          description: '双雄虚拟决斗',
        }, false);
        return state;
      }

      // 徐晃【断粮】
      if (action.skill === 'duanliang' && hasGeneral(state, p, 'xuhuang')) {
        if (enemySeat === undefined) return prevState;
        const ep = state.players[enemySeat];
        if (ep.delayTricks.some((d) => d.name === '兵粮寸断')) return prevState;
        const blackCard = action.cardIds?.[0]
          ? p.mainHand.find((c) => c.id === action.cardIds![0])
          : p.mainHand.find((c) => isBlackCard(c) && (c.category === 'basic' || c.category === 'weapon' || c.category === 'armor' || c.category === 'horse_plus' || c.category === 'horse_minus'));
        if (!blackCard || !isBlackCard(blackCard)) return prevState;
        removeCardFromHand(p, blackCard.id);
        ep.delayTricks.push({
          ...blackCard,
          name: '兵粮寸断',
          category: 'delay',
          description: '徐晃断粮转化兵粮寸断',
        });
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'duanliang'];
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·徐晃【断粮】以 ${formatCardShort(blackCard)} 贴置【兵粮寸断】予 ${SEAT_SHORT[enemySeat]}军！`);
        return state;
      }

      // 鲁肃【缔盟】
      if (action.skill === 'dimeng' && hasGeneral(state, p, 'lusu')) {
        if (enemySeat === undefined) return prevState;
        const ep = state.players[enemySeat];
        const temp = [...p.mainHand];
        p.mainHand = [...ep.mainHand];
        ep.mainHand = temp;
        syncUnoCalledFlag(p);
        syncUnoCalledFlag(ep);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'dimeng'];
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·鲁肃【缔盟】与 ${SEAT_SHORT[enemySeat]}军互换全部主手牌！`);
        return state;
      }

      // 贾诩【限定技·乱武】
      if (action.skill === 'luanwu' && hasGeneral(state, p, 'jiaxu') && !hasUsedLimited(p, 'luanwu')) {
        markLimitedUsed(p, 'luanwu');
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'luanwu'];
        addLog(state, 'general', `👑✨ ${SEAT_SHORT[p.seat]}军·贾诩发动【限定技·乱武】！全敌方须弃【杀】否则失 1 枚前线棋子！`);
        for (const ep of state.players) {
          if (ep.eliminated || !isEnemy(p.seat, ep.seat)) continue;
          const shaIdx = ep.mainHand.findIndex((c) => c.name === '杀' || c.name === '火杀' || c.name === '雷杀');
          if (shaIdx !== -1) {
            const [dropped] = ep.mainHand.splice(shaIdx, 1);
            state.mainDiscard.push(dropped);
            syncUnoCalledFlag(ep);
            addLog(state, 'general', `⚔ ${SEAT_SHORT[ep.seat]}军在【乱武】中弃置 ${formatCardShort(dropped)} 保全棋子！`);
          } else if (getTrickEligibleTargets(state.board, ep.seat).length > 0) {
            inflictPieceLoss(state, ep.seat, p.seat, 1, undefined, true, '贾诩·乱武');
          }
        }
        return state;
      }

      // 张郃【巧变】
      if (action.skill === 'qiaobian' && hasGeneral(state, p, 'zhanghe') && p.mainHand.length > 0) {
        const dropId = action.cardIds?.[0] ?? p.mainHand[0].id;
        const drop = removeCardFromHand(p, dropId);
        if (!drop) return prevState;
        state.mainDiscard.push(drop);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'qiaobian'];
        if (p.delayTricks.length > 0) {
          const moved = p.delayTricks.pop()!;
          if (enemySeat !== undefined && !state.players[enemySeat].delayTricks.some((d) => d.name === moved.name)) {
            state.players[enemySeat].delayTricks.push(moved);
            addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·张郃【巧变】弃 ${formatCardShort(drop)}，将【${moved.name}】转移给 ${SEAT_SHORT[enemySeat]}军！`);
          } else {
            state.mainDiscard.push(moved);
            addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·张郃【巧变】弃 ${formatCardShort(drop)}，化解延时锦囊【${moved.name}】！`);
          }
        } else if (enemySeat !== undefined && state.players[enemySeat].mainHand.length > 0) {
          const ep = state.players[enemySeat];
          const stolen = ep.mainHand.splice(Math.floor(randNext(state) * ep.mainHand.length), 1)[0];
          p.mainHand.push(stolen);
          syncUnoCalledFlag(ep);
          syncUnoCalledFlag(p);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·张郃【巧变】弃 ${formatCardShort(drop)}，巧取 ${SEAT_SHORT[enemySeat]}军 1 张主牌！`);
        } else {
          drawMainCards(state, p.seat, 1);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·张郃【巧变】弃 1 摸 1 整队！`);
        }
        return state;
      }

      // 邓艾【急袭】
      if (action.skill === 'jixi' && hasGeneral(state, p, 'dengai') && hasAwakened(p, 'zaoxian')) {
        if (enemySeat === undefined) return prevState;
        const tianCard = popCardFromMarkerPile(p, '田');
        if (!tianCard) return prevState;
        state.mainDiscard.push(tianCard);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'jixi'];
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·邓艾【急袭】消耗「田」${formatCardShort(tianCard)} 当【顺手牵羊】！`);
        executeSingleTargetTrick(state, p.seat, enemySeat, {
          ...tianCard,
          name: '顺手牵羊',
          category: 'trick',
        }, false);
        return state;
      }

      // 姜维【挑衅】
      if (action.skill === 'tiaoxin' && hasGeneral(state, p, 'jiangwei')) {
        if (enemySeat === undefined) return prevState;
        const ep = state.players[enemySeat];
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'tiaoxin'];
        const shaIdx = ep.mainHand.findIndex((c) => c.name === '杀' || c.name === '火杀' || c.name === '雷杀');
        if (shaIdx !== -1) {
          const [dropped] = ep.mainHand.splice(shaIdx, 1);
          state.mainDiscard.push(dropped);
          syncUnoCalledFlag(ep);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·姜维【挑衅】迫使 ${SEAT_SHORT[enemySeat]}军弃置 ${formatCardShort(dropped)}！`);
        } else if (ep.mainHand.length > 0) {
          const [dropped] = ep.mainHand.splice(Math.floor(randNext(state) * ep.mainHand.length), 1);
          state.mainDiscard.push(dropped);
          syncUnoCalledFlag(ep);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·姜维【挑衅】成功，弃置 ${SEAT_SHORT[enemySeat]}军 1 张手牌 ${formatCardShort(dropped)}！`);
        }
        return state;
      }

      // 钟会【排异】
      if (action.skill === 'paiyi' && hasGeneral(state, p, 'zhonghui') && hasAwakened(p, 'zili')) {
        const quanCard = popCardFromMarkerPile(p, '权');
        if (!quanCard) return prevState;
        state.mainDiscard.push(quanCard);
        p.usedSkillThisTurn = true;
        p.usedSkillsThisTurn = [...usedSet, 'paiyi'];
        const tgtSeat = action.targetSeat !== undefined && !state.players[action.targetSeat].eliminated ? action.targetSeat : (enemySeat ?? p.seat);
        const tgt = state.players[tgtSeat];
        drawMainCards(state, tgtSeat, 2);
        addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·钟会【排异】移去「权」${formatCardShort(quanCard)}，令 ${SEAT_SHORT[tgtSeat]}军摸 2 张！`);
        if (tgt.mainHand.length > p.mainHand.length && tgtSeat !== p.seat && getTrickEligibleTargets(state.board, tgtSeat).length > 0) {
          addLog(state, 'general', `👑 ${SEAT_SHORT[tgtSeat]}军手牌(${tgt.mainHand.length})多于钟会(${p.mainHand.length})，受到【排异】打击！`);
          inflictPieceLoss(state, tgtSeat, p.seat, 1, undefined, true, '钟会·排异');
        }
        return state;
      }

      return prevState;
    }

    // ----- 12-gx. 太阳神 5-Card 【观星】 Response -----
    case 'RESPOND_GUANXING': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'GUANXING_PICK' || prompt.seat !== action.seat) return prevState;
      const byId = new Map(prompt.cards.map((c) => [c.id, c]));
      const allIds = [...action.topCardIds, ...action.bottomCardIds];
      if (allIds.length !== prompt.cards.length || new Set(allIds).size !== prompt.cards.length) return prevState;
      if (!allIds.every((id) => byId.has(id))) return prevState;

      const topCards = action.topCardIds.map((id) => byId.get(id)!);
      const bottomCards = action.bottomCardIds.map((id) => byId.get(id)!);
      for (let i = topCards.length - 1; i >= 0; i--) {
        state.mainDeck.push(topCards[i]);
      }
      if (bottomCards.length > 0) {
        state.mainDeck.unshift(...bottomCards);
      }

      state.pendingPrompt = null;
      addLog(
        state,
        'general',
        `👑 ${SEAT_SHORT[action.seat]}军·诸葛亮【观星】完毕：牌堆顶保留 ${topCards.length} 张，牌堆底置入 ${bottomCards.length} 张！`
      );
      emitEffect(state, 'card_clash', action.seat, action.seat, `观星`, undefined, undefined, {
        subTitle: '诸葛亮·观星',
        outcomeText: `牌堆顶保留 ${topCards.length} 张 · 置底 ${bottomCards.length} 张`,
      });
      processDelayTricksQueue(state, action.seat, prompt.pendingDelays);
      return state;
    }

    // ----- 12a. Post-dice timed general selection -----
    case 'SET_GENERAL': {
      if (!state.enableGenerals) return prevState;
      const p = state.players[action.seat];
      const def = GENERALS[action.generalId];
      if (!p || !def) return prevState;
      const prevId = p.generalId;
      // Avoid duplicate general across seats by swapping to an unused one (or prevId)
      const dup = state.players.find((x) => x.seat !== action.seat && x.generalId === action.generalId);
      if (dup) {
        const used = new Set(state.players.map((x) => x.generalId));
        const spare = getEnabledGeneralIds(state.enabledPacks).find((id) => id !== action.generalId && !used.has(id)) ?? prevId;
        dup.generalId = spare;
        dup.handLimit = GENERALS[spare].handLimit;
      }
      p.generalId = action.generalId;
      p.handLimit = computeGeneralHandLimit(state, p);
      addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军选定主将：【${def.name}】（手牌上限 ${def.handLimit}）！`);
      return state;
    }

    // ----- 12a-2. Queue General Swap (排兵布阵模式 — takes effect BEFORE next turn!) -----
    case 'QUEUE_GENERAL_SWAP': {
      if (!state.enableGenerals) return prevState;
      const p = state.players[action.seat];
      const def = GENERALS[action.generalId];
      if (!p || !def || action.generalId === 'none') return prevState;
      if (p.generalBench && !p.generalBench.includes(action.generalId)) return prevState;
      if (action.slot === 'secondary' && !state.dualGenerals) return prevState;

      if (state.dualGenerals) {
        const effPrimary = p.pendingGeneralId ?? p.generalId;
        const effSecondary = p.pendingSecondaryGeneralId ?? p.secondaryGeneralId ?? 'none';
        if (action.slot === 'primary') {
          if (action.generalId === effSecondary) {
            p.pendingSecondaryGeneralId = effPrimary === p.secondaryGeneralId ? null : effPrimary;
          }
          p.pendingGeneralId = action.generalId === p.generalId ? null : action.generalId;
        } else {
          if (action.generalId === effPrimary) {
            p.pendingGeneralId = effSecondary === p.generalId ? null : effSecondary;
          }
          p.pendingSecondaryGeneralId = action.generalId === p.secondaryGeneralId ? null : action.generalId;
        }
        const labelSlot = action.slot === 'primary' ? '主将' : '副将';
        const isCancel =
          action.slot === 'primary' ? !p.pendingGeneralId : !p.pendingSecondaryGeneralId;
        addLog(
          state,
          'general',
          isCancel
            ? `↩ ${SEAT_SHORT[action.seat]}军取消了${labelSlot}更换预约`
            : `📋 ${SEAT_SHORT[action.seat]}军预约下回合${labelSlot}切换为【${def.name}】（下回合开始前生效）`
        );
      } else {
        p.pendingGeneralId = action.generalId === p.generalId ? null : action.generalId;
        addLog(
          state,
          'general',
          p.pendingGeneralId
            ? `📋 ${SEAT_SHORT[action.seat]}军预约下回合切换为【${def.name}】（下回合开始前生效）`
            : `↩ ${SEAT_SHORT[action.seat]}军取消了武将更换预约`
        );
      }
      return state;
    }

    // ----- 12a-3. AI Auto-Pick / Auto-Swap Generals (排兵布阵模式) -----
    case 'TOGGLE_AUTO_SWAP_GENERALS': {
      if (!state.enableGenerals || !state.formationMode) return prevState;
      const p = state.players[action.seat];
      if (!p) return prevState;
      p.autoSwapGenerals = action.enabled;
      addLog(
        state,
        'general',
        `🤖 ${SEAT_SHORT[action.seat]}军${action.enabled ? '开启' : '关闭'}了【AI 自动选将】${action.enabled ? '（每回合自动挑选最优武将，手动点击仍可覆盖本轮预约）' : ''}！`
      );
      if (action.enabled && !p.pendingGeneralId && !p.pendingSecondaryGeneralId) {
        if (queueAiBestBenchGenerals(state, p, state.currentSeat === action.seat)) {
          const nextP = p.pendingGeneralId as GeneralId | null;
          const nextS = p.pendingSecondaryGeneralId as GeneralId | null;
          const pickedLabel = nextP ? GENERALS[nextP].name : GENERALS[p.generalId].name;
          const secLabel = state.dualGenerals && nextS ? ` / 副将【${GENERALS[nextS].name}】` : '';
          addLog(state, 'general', `🤖 【AI 自动选将】为${SEAT_SHORT[action.seat]}军预约主将【${pickedLabel}】${secLabel}！`);
        }
      }
      return state;
    }

    case 'AI_PICK_BENCH_GENERAL': {
      if (!state.enableGenerals || !state.formationMode) return prevState;
      const p = state.players[action.seat];
      if (!p) return prevState;
      p.pendingGeneralId = null;
      p.pendingSecondaryGeneralId = null;
      if (queueAiBestBenchGenerals(state, p, state.currentSeat === action.seat)) {
        const nextP = p.pendingGeneralId as GeneralId | null;
        const nextS = p.pendingSecondaryGeneralId as GeneralId | null;
        const pickedLabel = nextP ? GENERALS[nextP].name : GENERALS[p.generalId].name;
        const secLabel = state.dualGenerals && nextS ? ` / 副将【${GENERALS[nextS].name}】` : '';
        addLog(state, 'general', `🤖 【AI 推荐选将】为${SEAT_SHORT[action.seat]}军预约主将【${pickedLabel}】${secLabel}！`);
      } else {
        addLog(state, 'general', `🤖 【AI 推荐选将】${SEAT_SHORT[action.seat]}军当前阵容已是最优，无需更换`);
      }
      return state;
    }

    // ----- 12b. Post-deal Mahjong 定缺 selection -----
    case 'SET_DINGQUE': {
      const p = state.players[action.seat];
      if (!p) return prevState;
      p.dingque = action.suit;
      p.mahjongHand = sortMahjongHand(p.mahjongHand, action.suit);
      addLog(state, 'mahjong', `🀄 ${SEAT_SHORT[action.seat]}军选定缺门：缺【${SUIT_LABEL[action.suit]}】！`);
      return state;
    }

    // ----- 13. End Action Phase -> Discard Phase (handLimit = 武将原版体力上限×2 + UNO叠层) -> End-Phase Mandatory Mahjong! -----
    case 'END_TURN': {
      if (state.pendingPrompt || state.turnPhase !== 'action') return prevState;
      if (action.seat !== state.currentSeat) return prevState;
      const p = state.players[action.seat];

      if (!p.leBuSiShuActive && !state.turnFlags.movedPiece && hasAnyLegalMove(state.board, action.seat, p.engineerBuffRounds > 0)) {
        return prevState;
      }

      // Discard phase according to effective hand limit (general max-HP + UNO stacks!)
      if (!p.usedKillThisTurn && p.mainHand.length > getEffectiveHandLimit(p) && !hasGeneral(state, p, 'lumeng')) {
        activatePendingGeneralIfMatches(state, p, 'lumeng', '【克己】');
      }
      const isLumengKeji = hasGeneral(state, p, 'lumeng') && !p.usedKillThisTurn;
      const handLimit = getEffectiveHandLimit(p);
      if (isLumengKeji) {
        addLog(state, 'general', `👑 吕蒙【克己】跳过弃牌阶段（仍须进入回合结束阶段打 1 张麻将！）`);
      } else if (p.mainHand.length > handLimit) {
        const excess = p.mainHand.length - handLimit;
        if (!p.isBot) {
          state.pendingPrompt = {
            kind: 'DISCARD_HAND',
            seat: action.seat,
            requiredCount: excess,
          };
          addLog(state, 'system', `🃏 ${SEAT_SHORT[p.seat]}军进入弃牌阶段：请从手牌中选择弃置 ${excess} 张多余主牌（手牌上限 ${handLimit}）！`);
          return state;
        }
        const droppedBot: SgsCard[] = [];
        for (let i = 0; i < excess; i++) {
          const disc = p.mainHand.pop()!;
          state.mainDiscard.push(disc);
          droppedBot.push(disc);
        }
        addLog(state, 'system', `${SEAT_SHORT[p.seat]}军弃牌阶段：按武将手牌上限(${handLimit})弃置 ${excess} 张多余主牌`);
        triggerGuzheng(state, p.seat, droppedBot);
        onDiscardPhaseBatch1(state, p, droppedBot, B1_HOOKS);
      }

      if (hasGeneral(state, p, 'liushan')) {
        const ally = state.players[getTeammate(p.seat)];
        if (ally && !ally.eliminated) {
          ally.extraChessBonus += 1;
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·刘禅【放权】助队友 ${SEAT_SHORT[ally.seat]}军下回合 +1 军棋移动！`);
        } else if (p.mainHand.length < handLimit) {
          drawMainCards(state, p.seat, 1);
          addLog(state, 'general', `👑 ${SEAT_SHORT[p.seat]}军·刘禅【放权】摸 1 张主牌蓄势！`);
        }
      }

      // Enter mandatory End-Phase Mahjong discard (skipped only under 兵粮寸断!)
      if (!p.bingLiangActive && !state.turnFlags.discardedMahjong && p.mahjongHand.length > 0) {
        if (state.formationMode) {
          applyPendingGeneralSwaps(state, nextSeat(state.currentSeat, state.turnDirection), '回合结束');
        }
        state.turnPhase = 'end_mahjong';
        addLog(state, 'mahjong', `🀄 进入回合结束阶段：${SEAT_SHORT[p.seat]}军必须打出 1 张麻将牌（任何技能不可跳过）！`);
        return state;
      }

      finishCurrentTurn(state);
      return state;
    }

    // ----- 13b. Player-Chosen Discard Phase -----
    case 'DISCARD_MAIN_CARDS': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'DISCARD_HAND' || prompt.seat !== action.seat) return prevState;
      const p = state.players[action.seat];
      const uniqueIds = Array.from(new Set(action.cardIds));
      if (uniqueIds.length !== prompt.requiredCount) return prevState;
      if (!uniqueIds.every((id) => p.mainHand.some((c) => c.id === id))) return prevState;

      const droppedLabels: string[] = [];
      const droppedCards: SgsCard[] = [];
      for (const id of uniqueIds) {
        const c = removeCardFromHand(p, id);
        if (c) {
          state.mainDiscard.push(c);
          droppedCards.push(c);
          droppedLabels.push(formatCardShort(c));
        }
      }
      state.pendingPrompt = null;
      addLog(
        state,
        'system',
        `🃏 ${SEAT_SHORT[p.seat]}军自选弃置 ${droppedLabels.length} 张主牌：${droppedLabels.join('、')}`
      );
      triggerGuzheng(state, p.seat, droppedCards);
      onDiscardPhaseBatch1(state, p, droppedCards, B1_HOOKS);

      // Enter mandatory End-Phase Mahjong discard (skipped only under 兵粮寸断!)
      if (!p.bingLiangActive && !state.turnFlags.discardedMahjong && p.mahjongHand.length > 0) {
        if (state.formationMode) {
          applyPendingGeneralSwaps(state, nextSeat(state.currentSeat, state.turnDirection), '回合结束');
        }
        state.turnPhase = 'end_mahjong';
        addLog(state, 'mahjong', `🀄 进入回合结束阶段：${SEAT_SHORT[p.seat]}军必须打出 1 张麻将牌（任何技能不可跳过）！`);
        return state;
      }

      finishCurrentTurn(state);
      return state;
    }

    // ----- 13c. 司马懿【鬼才】 / 张角【鬼道】 Replace Judge Card -----
    case 'RESPOND_GUICAI': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'SIMAYI_GUICAI' || prompt.simayiSeat !== action.seat) return prevState;
      const sm = state.players[action.seat];
      const isGuidao = prompt.modifierKind === 'guidao';
      let replacedCard: SgsCard | undefined;
      let replacedBySeat: Seat | undefined;

      if (action.cardId) {
        const card = sm.mainHand.find((c) => c.id === action.cardId);
        if (!card || !isGuicaiCard(card)) return prevState;
        if (isGuidao && !isBlackCard(card)) return prevState;
        removeCardFromHand(sm, card.id);
        if (isGuidao) {
          // 张角【鬼道】：先从弃牌堆移出原判定牌再收回手牌，避免卡牌重复
          const jIdx = state.mainDiscard.findIndex((c) => c.id === prompt.judgeCard.id);
          if (jIdx !== -1) state.mainDiscard.splice(jIdx, 1);
          sm.mainHand.push(prompt.judgeCard);
          syncUnoCalledFlag(sm);
        }
        state.mainDiscard.push(card);
        replacedCard = card;
        replacedBySeat = action.seat;
        addLog(
          state,
          'general',
          `👑 ${SEAT_SHORT[action.seat]}军·${isGuidao ? '张角发动【鬼道】' : '司马懿发动【鬼才】'}，以 ${formatCardShort(card)} 改判【${prompt.trickName}】${isGuidao ? '（并收回原判定牌）' : ''}！`
        );
      }

      state.pendingPrompt = null;
      const effective = replacedCard ?? prompt.judgeCard;

      if (prompt.trickName === '八卦阵' && prompt.baguaContext) {
        const bc = prompt.baguaContext;
        const defPlayerBg = state.players[prompt.judgeTargetSeat];
        const hit = isRedCardForPlayer(state, defPlayerBg, effective);
        emitJudgeEvent(
          state,
          prompt.judgeTargetSeat,
          '八卦阵',
          prompt.judgeCard,
          hit,
          hit ? '红色！视为打出【闪】！' : '黑色，判定未生效',
          replacedBySeat,
          replacedCard
        );
        if (hit && hasGeneral(state, defPlayerBg, 'zhangjiao')) {
          triggerZhangjiaoLeiji(state, prompt.judgeTargetSeat);
        }
        if (bc.mode === 'jiedao_clash' && bc.jiedaoAttackerNodeId && bc.jiedaoDefenderNodeId) {
          if (hit) {
            emitEffect(state, 'shan', prompt.judgeTargetSeat, bc.attackerSeat, `☯ ${SEAT_SHORT[prompt.judgeTargetSeat]}军八卦闪避借刀`, bc.jiedaoDefenderNodeId, bc.jiedaoAttackerNodeId);
            addLog(state, 'chess', `☯ ${SEAT_SHORT[prompt.judgeTargetSeat]}军【八卦阵】判定成功，躲开【借刀杀人】对碰！`);
            return state;
          }
          const defPlayer = state.players[prompt.judgeTargetSeat];
          const isZyDef = hasGeneral(state, defPlayer, 'zhaoyun');
          const defHasShan =
            defPlayer.extraBasicBonus >= 1 ||
            defPlayer.mainHand.some((c) => c.name === '闪' || (isZyDef && (c.name === '杀' || c.name === '火杀' || c.name === '雷杀')));
          if (!defHasShan && defPlayer.isBot) {
            executeInPlaceChessClash(state, bc.jiedaoAttackerNodeId, bc.jiedaoDefenderNodeId, bc.attackerSeat, {
              cards: bc.damageCards,
              isCardlessSha: bc.isCardlessSha,
            });
            return state;
          }
          state.pendingPrompt = {
            kind: 'SGS_RESPONSE',
            targetSeat: prompt.judgeTargetSeat,
            sourceSeat: bc.attackerSeat,
            reason: 'shan',
            cardName: '借刀杀人',
            damage: 1,
            onResolve: 'jiedao_clash_shan',
            damageCards: bc.damageCards,
            isCardlessSha: bc.isCardlessSha,
            jiedaoCasterSeat: bc.jiedaoCasterSeat,
            jiedaoAttackerNodeId: bc.jiedaoAttackerNodeId,
            jiedaoDefenderNodeId: bc.jiedaoDefenderNodeId,
            jiedaoDefenderSeat: prompt.judgeTargetSeat,
          };
          return state;
        }
        // chess_combat resume
        const atk = state.players[bc.attackerSeat];
        const target = state.players[prompt.judgeTargetSeat];
        if (hit && bc.fromId && bc.toId) {
          emitEffect(state, 'shan', prompt.judgeTargetSeat, bc.attackerSeat, `${SEAT_SHORT[prompt.judgeTargetSeat]}军 ☯八卦闪避 ➔ ${SEAT_SHORT[bc.attackerSeat]}军`, bc.toId, bc.fromId);
          if (atk.equipment.weapon?.name === '贯石斧' && countGuanshiDiscardable(atk) >= 2) {
            state.pendingPrompt = {
              kind: 'GUANSHI_AXE',
              attackerSeat: bc.attackerSeat,
              targetSeat: prompt.judgeTargetSeat,
              mode: 'chess_combat',
              combatFromId: bc.fromId,
              combatToId: bc.toId,
              combatRetreatId: bc.retreatId ?? bc.fromId,
              wineBoost: Boolean(bc.wineBoost),
              gudingBoost: Boolean(bc.gudingKill),
              element: bc.element,
              drawOnHit: Boolean(bc.drawOnHit),
              cardName: bc.shaCard?.name ?? '杀',
              damageCards: bc.damageCards,
              isCardlessSha: bc.isCardlessSha,
            };
            if (bc.triggerFangtian) triggerFangtianSweep(state, bc.attackerSeat, prompt.judgeTargetSeat, bc.element, { cards: bc.damageCards, isCardlessSha: bc.isCardlessSha });
            return state;
          }
          retreatAttacker(state, bc.fromId, bc.retreatId ?? bc.fromId);
          addLog(state, 'sgs', `☯ ${SEAT_SHORT[prompt.judgeTargetSeat]}军【八卦阵】判定成功，进攻方退回前一格！`);
          triggerQinglongChase(state, bc.attackerSeat);
          if (bc.triggerFangtian) triggerFangtianSweep(state, bc.attackerSeat, prompt.judgeTargetSeat, bc.element, { cards: bc.damageCards, isCardlessSha: bc.isCardlessSha });
          checkZeroCardUnoBurst(state, bc.attackerSeat);
          return state;
        }
        if (bc.fromId && bc.toId) {
          const isZy = hasGeneral(state, target, 'zhaoyun');
          const hasShan =
            target.extraBasicBonus >= 1 ||
            target.mainHand.some((c) => c.name === '闪' || (isZy && (c.name === '杀' || c.name === '火杀' || c.name === '雷杀')));
          if (!hasShan && target.isBot) {
            executeChessCombat(state, bc.fromId, bc.toId, bc.attackerSeat, Boolean(bc.wineBoost), Boolean(bc.gudingKill), bc.element, Boolean(bc.drawOnHit), {
              cards: bc.damageCards,
              isCardlessSha: bc.isCardlessSha,
            });
            if (bc.triggerFangtian) triggerFangtianSweep(state, bc.attackerSeat, prompt.judgeTargetSeat, bc.element, { cards: bc.damageCards, isCardlessSha: bc.isCardlessSha });
            checkZeroCardUnoBurst(state, bc.attackerSeat);
            return state;
          }
          const sgsResp: SgsResponsePrompt = {
            kind: 'SGS_RESPONSE',
            targetSeat: prompt.judgeTargetSeat,
            sourceSeat: bc.attackerSeat,
            reason: 'shan',
            cardName: bc.shaCard?.name ?? '杀',
            element: bc.element,
            damage: 1,
            onResolve: 'chess_combat',
            combatFromId: bc.fromId,
            combatToId: bc.toId,
            combatRetreatId: bc.retreatId ?? bc.fromId,
            wineBoost: Boolean(bc.wineBoost),
            gudingKill: Boolean(bc.gudingKill),
            gudingBoost: Boolean(bc.gudingKill),
            drawOnHit: Boolean(bc.drawOnHit),
            shaCard: bc.shaCard,
            damageCards: bc.damageCards,
            isCardlessSha: bc.isCardlessSha,
          };
          state.pendingPrompt = bc.deferCixiongToHuman
            ? { kind: 'CIXIONG_CHOICE', attackerSeat: bc.attackerSeat, targetSeat: prompt.judgeTargetSeat, resumePrompt: sgsResp }
            : sgsResp;
          if (bc.triggerFangtian) triggerFangtianSweep(state, bc.attackerSeat, prompt.judgeTargetSeat, bc.element, { cards: bc.damageCards, isCardlessSha: bc.isCardlessSha });
          checkZeroCardUnoBurst(state, bc.attackerSeat);
          return state;
        }
        return state;
      }

      if (prompt.delayCard) {
        resolveDelayTrickJudge(
          state,
          prompt.judgeTargetSeat,
          prompt.delayCard,
          prompt.judgeCard,
          prompt.remainingDelays ?? [],
          replacedBySeat,
          replacedCard
        );
      }
      return state;
    }

    // ----- 13d. 张辽 Draw-Phase 【突袭】 -----
    case 'RESPOND_TUXI': {
      const prompt = state.pendingPrompt;
      if (!prompt || prompt.kind !== 'TUXI_CHOICE' || prompt.seat !== action.seat) return prevState;
      const p = state.players[action.seat];
      const uniqueTargets = Array.from(new Set(action.targetSeats));
      if (uniqueTargets.length > prompt.maxTargets) return prevState;
      if (!uniqueTargets.every((ts) => prompt.eligibleTargets.includes(ts))) return prevState;

      state.pendingPrompt = null;
      const stolenLabels: string[] = [];
      const stolenMinis: EffectCardMini[] = [];
      for (const ts of uniqueTargets) {
        const tgt = state.players[ts];
        if (tgt.mainHand.length > 0) {
          const reqIdx = action.handIndices?.[ts];
          const idx =
            reqIdx !== undefined && reqIdx >= 0 && reqIdx < tgt.mainHand.length
              ? reqIdx
              : Math.floor(randNext(state) * tgt.mainHand.length);
          const stolen = tgt.mainHand.splice(idx, 1)[0];
          syncUnoCalledFlag(tgt);
          p.mainHand.push(stolen);
          stolenLabels.push(`${SEAT_SHORT[ts]}军`);
          stolenMinis.push(toEffectCardMini(`${SEAT_SHORT[ts]}军`, stolen, true));
        }
      }
      const drawCount = Math.max(0, 4 - uniqueTargets.length);
      if (drawCount > 0) drawMainCards(state, action.seat, drawCount);
      syncUnoCalledFlag(p);
      if (uniqueTargets.length > 0) {
        if (stolenMinis.length > 0) {
          emitEffect(state, 'card_clash', action.seat, uniqueTargets[0], `张辽·突袭`, undefined, undefined, {
            subTitle: '张辽·突袭',
            outcomeText: `从 ${stolenLabels.join('、')} 夺得 ${stolenMinis.length} 张主牌`,
            cards: stolenMinis.slice(0, 2),
          });
        }
        addLog(
          state,
          'general',
          `👑 ${SEAT_SHORT[action.seat]}军·张辽【突袭】放弃摸 ${uniqueTargets.length} 张牌，从 ${stolenLabels.join('、')} 各抽取 1 张主牌，另摸 ${drawCount} 张！`
        );
      } else {
        addLog(state, 'general', `👑 ${SEAT_SHORT[action.seat]}军·张辽放弃发动【突袭】，正常摸 4 张主牌`);
      }
      return state;
    }

    // ----- 13e. Toggle AI Takeover for Seat -----
    case 'TOGGLE_SEAT_BOT': {
      const pl = state.players[action.seat];
      if (!pl) return prevState;
      pl.isBot = action.isBot;
      pl.isManaged = action.isBot;
      addLog(
        state,
        'system',
        state.formationMode
          ? action.isBot
            ? `🤖 ${SEAT_SHORT[action.seat]}军恢复了排兵布阵【AI 自动托管】`
            : `✋ ${SEAT_SHORT[action.seat]}军开启了排兵布阵【手动接管】，改由玩家亲自操作`
          : action.isBot
            ? `🤖 ${SEAT_SHORT[action.seat]}军开启了 AI 托管（正在托管中）`
            : `✋ ${SEAT_SHORT[action.seat]}军已取消托管，恢复手动操作`
      );
      return state;
    }

    // ----- 13g. Self-Piece Sacrifice & Interactive Pindian -----
    case 'PICK_SACRIFICE_PIECE': {
      return handlePickSacrificePiece(state, action.seat, action.targetNodeId, B1_HOOKS) ? state : prevState;
    }

    case 'RESPOND_PINDIAN': {
      return handleRespondPindian(state, action.seat, action.cardId, B1_HOOKS) ? state : prevState;
    }

    // ----- 13f. Mutual Pause / Resume Game (any player may pause or resume) -----
    case 'TOGGLE_PAUSE': {
      const pl = state.players[action.seat];
      if (!pl) return prevState;
      if (action.paused) {
        if (state.pausedBy) return prevState;
        state.pausedBy = { seat: action.seat, name: pl.name, pausedAt: Date.now() };
        addLog(state, 'system', `⏸ ${SEAT_SHORT[action.seat]}军（${pl.name}）暂停了对局`);
      } else {
        if (!state.pausedBy) return prevState;
        state.pausedBy = null;
        addLog(state, 'system', `▶ ${SEAT_SHORT[action.seat]}军（${pl.name}）解除了暂停，对局继续！`);
      }
      return state;
    }

    default:
      return prevState;
  }
}

export function getValidEndTurnStatus(state: GameState, seat: Seat): {
  canEnd: boolean;
  missingChess: boolean;
  missingMahjong: boolean;
  inEndMahjong: boolean;
} {
  const p = state.players[seat];
  const missingChess =
    !p.leBuSiShuActive && !state.turnFlags.movedPiece && hasAnyLegalMove(state.board, seat, p.engineerBuffRounds > 0);
  const missingMahjong = !p.bingLiangActive && !state.turnFlags.discardedMahjong && p.mahjongHand.length > 0;
  const inEndMahjong = seat === state.currentSeat && state.turnPhase === 'end_mahjong';
  return {
    canEnd: !state.pendingPrompt && seat === state.currentSeat && state.turnPhase === 'action' && !missingChess,
    missingChess,
    missingMahjong,
    inEndMahjong,
  };
}

export function getPendingActorSeat(state: GameState): Seat | null {
  const p = state.pendingPrompt;
  if (!p) return null;
  if (p.kind === 'MISSILE_TARGET') return p.queue[0] ?? null;
  if (p.kind === 'PICK_OUTSIDE_PIECE') return p.pickerSeat;
  if (p.kind === 'SCOUT_PIECE_PICK') return p.pickerSeat;
  if (p.kind === 'HUOGONG_SHOW') return p.targetSeat;
  if (p.kind === 'HUOGONG_DISCARD') return p.casterSeat;
  if (p.kind === 'WUGU_PICK') return p.queue[0] ?? null;
  if (p.kind === 'TRICK_ZONE_PICK') return p.casterSeat;
  if (p.kind === 'GUANSHI_AXE') return p.attackerSeat;
  if (p.kind === 'CIXIONG_CHOICE') return p.targetSeat;
  if (p.kind === 'QILIN_HORSE_PICK') return p.attackerSeat;
  if (p.kind === 'REVIVE_PIECE_PICK') return p.pickerSeat;
  if (p.kind === 'REVIVE_NODE_PICK') return p.pickerSeat;
  if (p.kind === 'FLAG_DYING_RESCUE') return p.queue[0] ?? null;
  if (p.kind === 'SIMAYI_GUICAI') return p.simayiSeat;
  if (p.kind === 'GUANXING_PICK') return p.seat;
  if (p.kind === 'TUXI_CHOICE') return p.seat;
  if (p.kind === 'SACRIFICE_PIECE_PICK') return p.seat;
  if (p.kind === 'PINDIAN_PICK') return p.step === 'initiator' ? p.initiatorSeat : p.targetSeat;
  if (p.kind === 'MAHJONG_GANG_DISCARD') return p.seat;
  if (p.kind === 'DISCARD_HAND') return p.seat;
  if (p.kind === 'MAHJONG_PENG_DISCARD') return p.seat;
  if (p.kind === 'MAHJONG_MOQIE_DISCARD') return p.seat;
  if (p.kind === 'MAHJONG_CLAIM') {
    return p.options.find((o) => !p.decidedSeats.includes(o.seat))?.seat ?? null;
  }
  if (p.kind === 'DDZ_CHAIN') return p.chain.pendingSeat;
  if (p.kind === 'SGS_TRICK_REVERSE') return p.targetSeat;
  if (p.kind === 'SGS_RESPONSE') return p.targetSeat;
  return null;
}

export function getBeatingCombosForPrompt(state: GameState, seat: Seat): SgsCard[][] {
  if (state.pendingPrompt?.kind !== 'DDZ_CHAIN') return [];
  if (state.pendingPrompt.chain.pendingSeat !== seat) return [];
  return findBeatingCombos(state.players[seat].mainHand, state.pendingPrompt.chain.activeCombo);
}
