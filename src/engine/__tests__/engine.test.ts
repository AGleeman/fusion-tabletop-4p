import { describe, expect, it } from 'vitest';
import { formatSeatLabel } from '../types';
import {
  TOPOLOGY,
  campLocalToGlobal,
  generatePresetFormation,
  getLegalMoves,
  getMissileEligibleTargets,
  getMobileNonFlagNodes,
  getNonFlagNodes,
  getOutsideCampNonFlagNodes,
  getReviveEligibleNodeIds,
  getSeatPieceCount,
  getTrickEligibleTargets,
  nodeId,
  resolvePieceCombat,
  validateCampFormation,
} from '../boardTopology';
import {
  formationToLocal,
  localToFormation,
  parseImportedFormation,
  serializeFormationForExport,
} from '../formationStorage';
import { ALL_GENERAL_PACKS, GENERALS, PLAYABLE_GENERAL_IDS, getEnabledGeneralIds } from '../generals';
import { createMainDeck } from '../junzhengDeck';
import { analyzeCombo, findAllProactiveCombos } from '../doudizhu';
import { canPlayAsUno, isUnoPlayableCard } from '../uno';
import { checkHu, createMahjongWall } from '../mahjong';
import {
  canAttackWithChess,
  canBonusAttackWithChess,
  canUseShaThisTurn,
  createInitialState,
  dispatchAction,
  getEffectiveHandLimit,
  getRemainingChessMoves,
  getRevivablePieceKinds,
  getScoutEligibleNodeIds,
  getValidEndTurnStatus,
  hasAwakened,
  hasGeneral,
  hasUsedLimited,
  pickBestGeneralForSeat,
} from '../gameEngine';
import { computeBotAction } from '../../ai/botController';
import { BoardState, MahjongTile, SgsCard } from '../types';

const makeCard = (
  id: string,
  name: string,
  suit: SgsCard['suit'],
  rank: number,
  overrides: Partial<SgsCard> = {}
): SgsCard => ({
  id,
  name,
  suit,
  rank,
  category: suit === 'uno' ? 'uno' : suit === 'joker' ? 'joker' : 'basic',
  unoColor:
    suit === 'heart'
      ? 'red'
      : suit === 'diamond'
        ? 'yellow'
        : suit === 'club'
          ? 'green'
          : suit === 'spade'
            ? 'blue'
            : 'wild',
  description: name,
  ...overrides,
});

const makeTile = (
  id: string,
  suit: MahjongTile['suit'],
  value: MahjongTile['value']
): MahjongTile => ({ id, suit, value });

describe('Luzhanqi (四角军棋) Topology & Rules', () => {
  it('has exactly 129 nodes (4x30 camps + 9 center)', () => {
    expect(TOPOLOGY.nodeList.length).toBe(129);
  });

  it('validates preset formations and rejects invalid placements', () => {
    for (const style of ['balanced', 'aggressive', 'defensive', 'random'] as const) {
      const f = generatePresetFormation(0, style, 999);
      expect(validateCampFormation(0, f).valid).toBe(true);
    }
    const bad = generatePresetFormation(0, 'balanced', 1);
    const frontId = nodeId(...campLocalToGlobal(0, 0, 0));
    bad[frontId] = 'mine';
    expect(validateCampFormation(0, bad).valid).toBe(false);
  });

  it('differentiates normal rail vs engineer / airplane-buffed infantry rail & mine defusal', () => {
    const board: BoardState = {};
    for (const n of TOPOLOGY.nodeList) board[n.id] = null;

    const startId = nodeId(11, 6);
    board[startId] = { id: 'a1', owner: 0, kind: 'company', revealed: true };
    const turnMineId = nodeId(8, 5);
    board[turnMineId] = { id: 'm1', owner: 3, kind: 'mine', revealed: true };

    const normalMoves = getLegalMoves(board, startId, 0, false);
    expect(normalMoves).toContain(nodeId(10, 5));
    expect(normalMoves).toContain(nodeId(10, 3));
    expect(normalMoves).toContain(nodeId(8, 6));
    expect(normalMoves).not.toContain(turnMineId);

    const buffedMoves = getLegalMoves(board, startId, 0, true);
    expect(buffedMoves).toContain(turnMineId);

    expect(resolvePieceCombat(board[startId]!, board[turnMineId]!, false).result).toBe('defender_wins');
    expect(resolvePieceCombat(board[startId]!, board[turnMineId]!, true).result).toBe('attacker_wins');
  });

  it('protects pieces inside camps and supports wine rank bonus', () => {
    const board: BoardState = {};
    for (const n of TOPOLOGY.nodeList) board[n.id] = null;
    const atkId = nodeId(11, 7);
    const campId = nodeId(12, 7);
    board[atkId] = { id: 'a', owner: 1, kind: 'commander', revealed: true };
    board[campId] = { id: 'd', owner: 0, kind: 'engineer', revealed: true };
    expect(getLegalMoves(board, atkId, 1, false)).not.toContain(campId);

    const atk = { id: 'c1', owner: 0 as const, kind: 'company' as const, revealed: true };
    const def = { id: 'r1', owner: 1 as const, kind: 'regiment' as const, revealed: true };
    expect(resolvePieceCombat(atk, def, false, 0).result).toBe('defender_wins');
    expect(resolvePieceCombat(atk, def, false, 2).result).toBe('both_destroyed');
  });
});

describe('Unified 376-Card Deck (160 军争 + 108 扑克 + 108 标准UNO)', () => {
  it('contains exact counts of each card group', () => {
    const deck = createMainDeck();
    expect(deck.length).toBe(376);
    expect(deck.filter((c) => c.category === 'poker').length).toBe(104);
    expect(deck.filter((c) => c.category === 'joker').length).toBe(4);
    expect(deck.filter((c) => c.category === 'uno').length).toBe(108);
    expect(deck.filter((c) => c.category === 'uno' && c.unoNumber !== undefined).length).toBe(76);
    expect(deck.filter((c) => c.category === 'uno' && c.unoAction !== undefined).length).toBe(32);
    expect(deck.filter((c) => c.category !== 'poker' && c.category !== 'joker' && c.category !== 'uno').length).toBe(160);
    expect(createMahjongWall().length).toBe(108);

    // Strict canonical 160-card check (40 per suit + 4 EX cards)
    const sgs = deck.filter((c) => c.category !== 'poker' && c.category !== 'joker' && c.category !== 'uno');
    expect(sgs.filter((c) => c.suit === 'heart').length).toBe(40);
    expect(sgs.filter((c) => c.suit === 'diamond').length).toBe(40);
    expect(sgs.filter((c) => c.suit === 'spade').length).toBe(40);
    expect(sgs.filter((c) => c.suit === 'club').length).toBe(40);
    const bySR = (suit: SgsCard['suit'], rank: number) => sgs.filter((c) => c.suit === suit && c.rank === rank).map((c) => c.name).sort();
    expect(bySR('heart', 1)).toEqual(['万箭齐发', '无懈可击', '桃园结义'].sort());
    expect(bySR('heart', 12)).toEqual(['桃', '过河拆桥', '闪电', '闪'].sort());
    expect(bySR('diamond', 1)).toEqual(['诸葛连弩', '决斗', '朱雀羽扇'].sort());
    expect(bySR('diamond', 12)).toEqual(['桃', '方天画戟', '无懈可击', '火攻'].sort());
    expect(bySR('spade', 2)).toEqual(['雌雄双股剑', '八卦阵', '寒冰剑', '藤甲'].sort());
    expect(bySR('club', 2)).toEqual(['杀', '八卦阵', '仁王盾', '藤甲'].sort());
    expect(sgs.filter((c) => c.name === '朱雀羽扇').length).toBe(1);
    expect(sgs.filter((c) => c.name === '寒冰剑').length).toBe(1);
    expect(sgs.filter((c) => c.name === '仁王盾').length).toBe(1);
  });

  it('allows UNO 2-9 as Dou Dizhu poker cards, keeps UNO 0/1 as UNO-only', () => {
    const deck = createMainDeck();
    const u7 = deck.find((c) => c.unoNumber === 7)!;
    const u2 = deck.find((c) => c.unoNumber === 2)!;
    const u0Red = deck.find((c) => c.unoNumber === 0 && c.unoColor === 'red')!;
    const u0Blue = deck.find((c) => c.unoNumber === 0 && c.unoColor === 'blue')!;
    const u1Red = deck.find((c) => c.unoNumber === 1 && c.unoColor === 'red')!;
    const u1Green = deck.find((c) => c.unoNumber === 1 && c.unoColor === 'green')!;

    const pk7 = makeCard('pk7', '扑克', 'spade', 7, { category: 'poker' });
    const sgs7 = makeCard('sgs7', '杀', 'heart', 7);
    expect(analyzeCombo([u7, pk7, sgs7])?.type).toBe('triple');

    const pk2 = makeCard('pk2', '扑克', 'diamond', 2, { category: 'poker' });
    expect(analyzeCombo([u2, pk2])?.type).toBe('pair');
    expect(analyzeCombo([u2, pk2])?.mainRank).toBe(15);

    const straight5 = [5, 6, 7, 8, 9].map((n) => deck.find((c) => c.unoNumber === n)!);
    expect(analyzeCombo(straight5)?.type).toBe('straight');

    expect(analyzeCombo([u0Red])).toBeNull();
    expect(analyzeCombo([u1Red])).toBeNull();
    expect(canPlayAsUno(u0Blue, u0Red, 'red')).toBe(true);
    expect(canPlayAsUno(u1Green, u1Red, 'red')).toBe(true);

    // Regression: A(1), 10, J(11), Q(12), K(13), 小王(14), 大王(15) MUST NOT be playable as UNO cards even on matching color!
    const topRed5 = deck.find((c) => c.unoNumber === 5 && c.unoColor === 'red')!;
    for (const badRank of [1, 10, 11, 12, 13]) {
      const badCard = makeCard(`bad_${badRank}`, badRank === 11 ? '杀' : '扑克', 'heart', badRank, { category: 'basic' });
      expect(isUnoPlayableCard(badCard)).toBe(false);
      expect(canPlayAsUno(badCard, topRed5, 'red')).toBe(false);
    }
    const smallJoker = makeCard('j_s', '小王', 'joker', 14);
    const bigJoker = makeCard('j_b', '大王', 'joker', 15);
    expect(canPlayAsUno(smallJoker, topRed5, 'red')).toBe(false);
    expect(canPlayAsUno(bigJoker, topRed5, 'red')).toBe(false);

    // Single-digit 2..9 matching color ARE playable as UNO cards!
    const goodRed7 = makeCard('ok_7', '火杀', 'heart', 7);
    expect(canPlayAsUno(goodRed7, topRed5, 'red')).toBe(true);

    // Opening UNO top card MUST always be UNO-playable
    const init = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 66),
      southDingque: 'wan',
      seed: 66,
    });
    expect(init.unoTopCard).not.toBeNull();
    expect(isUnoPlayableCard(init.unoTopCard!)).toBe(true);

    // Auto-select helper finds valid combos from hand
    const comboList = findAllProactiveCombos([u7, pk7, sgs7, u2, pk2]);
    expect(comboList.length).toBeGreaterThanOrEqual(2);
    expect(comboList.every((c) => analyzeCombo(c) !== null)).toBe(true);
  });
});

describe('Strict 【杀】-to-Capture & Retreat-to-Previous-Square', () => {
  it('retreats to previous rail square when moving onto enemy without 【杀】 or dodged by 【闪】', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 70),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 70,
    });

    const fromId = nodeId(11, 8);
    const prevId = nodeId(10, 8);
    const enemyId = nodeId(8, 8);
    s.board[fromId] = { id: 'my_cmd', owner: 0, kind: 'commander', revealed: true };
    s.board[prevId] = null;
    s.board[enemyId] = { id: 'en_pl', owner: 1, kind: 'platoon', revealed: true };
    s.players[0].mainHand = [];

    // 1. Multi-step rail move WITHOUT 【杀】 (after free 杀 is spent) -> MUST retreat to prevId (10,8), enemy survives!
    s.turnFlags.playedShaCount = 1;
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId: enemyId });
    expect(s.board[fromId]).toBeNull();
    expect(s.board[prevId]?.id).toBe('my_cmd');
    expect(s.board[enemyId]?.id).toBe('en_pl');
    expect(s.turnFlags.movedPiece).toBe(true);

    // 2. Adjacent move WITHOUT 【杀】 -> MUST stay at prevId (10,8), enemy survives!
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 1;
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: prevId, toId: enemyId });
    expect(s.board[prevId]?.id).toBe('my_cmd');
    expect(s.board[enemyId]?.id).toBe('en_pl');

    // 3. Multi-step rail attack WITH 【杀】 dodged by 【闪】 -> attacker retreats to prevId (10,8)!
    s.board[fromId] = s.board[prevId];
    s.board[prevId] = null;
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const sha1 = makeCard('sha_1', '杀', 'spade', 7);
    const sha2 = makeCard('sha_2', '杀', 'heart', 8);
    const wine1 = makeCard('w_1', '酒', 'club', 9);
    const wine2 = makeCard('w_2', '酒', 'diamond', 9);
    const shan = makeCard('sh_1', '闪', 'heart', 2);
    s.players[0].mainHand = [sha1, sha2, wine1, wine2];
    s.players[1].mainHand = [shan];
    s.players[1].equipment.armor = null;
    s.unoActiveColor = 'green'; // avoid accidental blue+spade thunder_sha buff from random opening UNO card

    // 1 酒/turn enforced
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: wine1.id });
    expect(s.players[0].wineActive).toBe(true);
    expect(dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: wine2.id })).toBe(s);

    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId: enemyId, shaCardId: sha1.id });
    expect(s.turnFlags.playedShaCount).toBe(1);
    expect(canUseShaThisTurn(s, 0)).toBe(false);
    expect(s.pendingPrompt?.kind).toBe('SGS_RESPONSE');
    expect(s.lastEffect?.kind).toBe('sha');
    expect(s.lastEffect?.fromSeat).toBe(0);
    expect(s.lastEffect?.toSeat).toBe(1);

    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, cardId: shan.id, accept: false });
    expect(s.board[prevId]?.id).toBe('my_cmd');
    expect(s.board[enemyId]?.id).toBe('en_pl');
    expect(s.lastEffect?.kind).toBe('shan');
    expect(s.lastEffect?.fromSeat).toBe(1);
  });

  it('triggers 郭嘉【遗计】 on piece death and revives fallen pieces via 桃 and 刘备【仁德】', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'liubei',
      southFormation: generatePresetFormation(0, 'balanced', 33),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 33,
    });
    s.players[1].generalId = 'guojia';
    s.players[1].mainHand = [makeCard('gj_show', '闪', 'heart', 2)];
    s.players[1].equipment.armor = null;
    s.players[3].mainHand = []; // ensure no random 无懈可击 interferes

    const hg = makeCard('hg_1', '火攻', 'heart', 3, { category: 'trick', element: 'fire' });
    const hgDisc = makeCard('hg_disc', '闪', 'heart', 5);
    const keepC = makeCard('hg_keep', '闪', 'club', 6); // prevent UNO zero-card burst from killing a 2nd piece
    s.players[0].mainHand = [hg, hgDisc, keepC];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: hg.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('HUOGONG_DISCARD');
    s = dispatchAction(s, { type: 'RESPOND_HUOGONG', seat: 0, discardCardId: hgDisc.id });
    expect(s.players[1].fallenPieces.length).toBe(1);
    expect(s.players[1].mainHand.length).toBe(3); // 1 shown + 2 drawn from 遗计

    const countStart = getSeatPieceCount(s.board, 0);
    const dropIds = Object.entries(s.board)
      .filter(([, p]) => p && p.owner === 0 && p.kind !== 'flag' && p.kind !== 'mine')
      .slice(0, 2)
      .map(([id]) => id);
    s.players[0].fallenPieces.push(s.board[dropIds[0]]!.kind, s.board[dropIds[1]]!.kind);
    s.board[dropIds[0]] = null;
    s.board[dropIds[1]] = null;

    const peach = makeCard('p_1', '桃', 'heart', 4);
    s.players[0].mainHand.push(peach);
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: peach.id });
    if (s.pendingPrompt?.kind === 'REVIVE_PIECE_PICK') {
      s = dispatchAction(s, { type: 'PICK_REVIVE_PIECE', seat: 0, pieceKind: s.pendingPrompt.options[0] });
    }
    if (s.pendingPrompt?.kind === 'REVIVE_NODE_PICK') {
      s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: dropIds[0] });
    }
    expect(getSeatPieceCount(s.board, 0)).toBe(countStart - 1);

    const r1 = makeCard('r_1', '扑克', 'spade', 3, { category: 'poker' });
    const r2 = makeCard('r_2', '扑克', 'club', 4, { category: 'poker' });
    s.players[0].mainHand.push(r1, r2);
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'rende', cardIds: [r1.id, r2.id] });
    if (s.pendingPrompt?.kind === 'REVIVE_NODE_PICK') {
      s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: dropIds[1] });
    }
    expect(getSeatPieceCount(s.board, 0)).toBe(countStart);
  });
});

describe('Dou Dizhu Extra Basic Card, Strict Turn Order & 血流 Mahjong', () => {
  it('grants +1 额外基本牌 when DDZ combo goes uncontested (NO Mahjong pass penalty!)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 42),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 42,
    });

    const airCards = [
      makeCard('a1', '扑克', 'spade', 8, { category: 'poker' }),
      makeCard('a2', '扑克', 'heart', 8, { category: 'poker' }),
      makeCard('a3', '扑克', 'club', 8, { category: 'poker' }),
      makeCard('a4', '扑克', 'spade', 9, { category: 'poker' }),
      makeCard('a5', '扑克', 'heart', 9, { category: 'poker' }),
      makeCard('a6', '扑克', 'club', 9, { category: 'poker' }),
    ];
    s.players[0].mainHand.push(...airCards);
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: airCards.map((c) => c.id) });
    expect(s.players[0].engineerBuffRounds).toBe(999);
    expect(s.lastEffect?.subTitle).toBe('✈️ 飞机·永久工兵化');

    // Passing DDZ MUST NOT prompt any forced Mahjong discard!
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });
    expect(s.pendingPrompt?.kind).toBe('DDZ_CHAIN');
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 2 });
    expect(s.pendingPrompt?.kind).toBe('DDZ_CHAIN');
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 3 });
    expect(s.pendingPrompt).toBeNull();
    // Uncontested DDZ combo grants BOTH default +1 extra chess move AND +1 stack!
    expect(s.players[0].extraBasicBonus).toBe(1);
    expect(s.turnFlags.extraMovesRemaining).toBe(1);

    // Remote 【杀】 snipe via PLAY_SGS_CARD is strictly REJECTED!
    const snipeSha = makeCard('snipe_sha', '杀', 'heart', 5);
    s.players[0].mainHand.push(snipeSha);
    s.players[1].mainHand = [];
    s.players[1].equipment.armor = null;
    expect(dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: snipeSha.id, targetSeat: 1 })).toBe(s);
    expect(s.players[0].extraBasicBonus).toBe(1);

    // Optional CONVERT_BONUS_TO_MOQIE: STRICT discard-first -> then draw 1 (keeps 14-tile hand so Hu stays valid!)
    const mjBefore = s.players[0].mahjongHand.length;
    s = dispatchAction(s, { type: 'CONVERT_BONUS_TO_MOQIE', seat: 0 });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_MOQIE_DISCARD');
    expect(s.players[0].mahjongHand.length).toBe(mjBefore); // MUST NOT draw before discarding!
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: s.players[0].mahjongHand[0].id });
    if (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      for (const opt of s.pendingPrompt.options) {
        s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: opt.seat, decision: 'pass' });
      }
    }
    expect(s.players[0].mahjongHand.length).toBe(mjBefore);

    // Verify discard-first -> draw winning tile -> immediate 自摸胡 works cleanly at 14 tiles!
    s.players[0].extraBasicBonus = 1;
    s.players[0].dingque = 'tong';
    s.players[0].mahjongMelds = [];
    s.players[0].mahjongHand = [
      makeTile('mq1', 'wan', 1), makeTile('mq2', 'wan', 2), makeTile('mq3', 'wan', 3),
      makeTile('mq4', 'wan', 4), makeTile('mq5', 'wan', 5), makeTile('mq6', 'wan', 6),
      makeTile('mq7', 'tiao', 1), makeTile('mq8', 'tiao', 2), makeTile('mq9', 'tiao', 3),
      makeTile('mq10', 'tiao', 5), makeTile('mq11', 'tiao', 5), makeTile('mq12', 'tiao', 5),
      makeTile('mq13', 'wan', 9), makeTile('mq_drop', 'tong', 7),
    ];
    s.mahjongWall.push(makeTile('mq_win', 'wan', 9));
    s.pendingPrompt = null;
    s.turnPhase = 'action';
    s = dispatchAction(s, { type: 'USE_DDZ_STACK', seat: 0, effect: 'moqie' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_MOQIE_DISCARD');
    expect(s.players[0].mahjongHand.length).toBe(14);
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: 'mq_drop' });
    if (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      for (const opt of s.pendingPrompt.options) {
        s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: opt.seat, decision: 'pass' });
      }
    }
    expect(s.players[0].mahjongHand.length).toBe(14);
    const huBefore = s.players[0].huCount;
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.players[0].huCount).toBe(huBefore + 1);
  });

  it('verifies batch linkages: 4+ fan double missile, 杠+2 cards, 无懈可击 vs tricks & UNO skip, horse ±1 only <师长, 排雷+2', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 909),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 909,
    });

    // 1. 【无懈可击】 cancels UNO Skip!
    const skip = makeCard('u_sk_wx', 'UNO跳过', 'uno', 0, { unoColor: 'wild', unoAction: 'skip' });
    const wx1 = makeCard('wx_1', '无懈可击', 'spade', 11, { category: 'trick' });
    s.players[0].mainHand.push(skip);
    s.players[1].mainHand.push(wx1);
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: skip.id, chosenColor: 'red' });
    expect(s.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: 1, wuxieCardId: wx1.id });
    expect(s.skipSeats).not.toContain(1);

    // 2. 【无懈可击】 cancels group trick 南蛮入侵 (while UNO反转 stays false)!
    const wx2 = makeCard('wx_2', '无懈可击', 'club', 12, { category: 'trick' });
    const nm = makeCard('t_nm_wx', '南蛮入侵', 'spade', 7, { category: 'trick' });
    s.players[1].mainHand = [];
    s.players[3].mainHand = [wx2]; // Seat 3 is enemy! (Seat 2 is teammate!)
    s.players[0].mainHand.push(nm);
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: nm.id });
    expect(s.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    if (s.pendingPrompt?.kind === 'SGS_TRICK_REVERSE') {
      expect(s.pendingPrompt.canUnoReverse).toBe(false);
      expect(s.pendingPrompt.canWuxie).toBe(true);
    }
    s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: 3, wuxieCardId: wx2.id });
    expect(s.pendingPrompt).toBeNull();

    // 3. 暗杠 awards +2 main deck cards!
    const handBeforeGang = s.players[0].mainHand.length;
    s.players[0].mahjongHand = [
      makeTile('g1', 'tong', 3), makeTile('g2', 'tong', 3),
      makeTile('g3', 'tong', 3), makeTile('g4', 'tong', 3),
      makeTile('g5', 'tiao', 1),
    ];
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'an_gang', tileKey: 'tong_3' });
    expect(s.players[0].mainHand.length).toBe(handBeforeGang + 2);

    // 4. 4+ fan 自摸胡 fires DOUBLE missile (queue length 2)!
    s.players[0].mahjongMelds = [];
    s.players[0].mahjongHand = [
      makeTile('q1', 'tiao', 1), makeTile('q2', 'tiao', 1), makeTile('q3', 'tiao', 1),
      makeTile('q4', 'tiao', 2), makeTile('q5', 'tiao', 2), makeTile('q6', 'tiao', 2),
      makeTile('q7', 'tiao', 3), makeTile('q8', 'tiao', 3), makeTile('q9', 'tiao', 3),
      makeTile('q10', 'tiao', 4), makeTile('q11', 'tiao', 4), makeTile('q12', 'tiao', 4),
      makeTile('q13', 'tiao', 5), makeTile('q14', 'tiao', 5),
    ];
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.pendingPrompt?.kind).toBe('MISSILE_TARGET');
    if (s.pendingPrompt?.kind === 'MISSILE_TARGET') {
      expect(s.pendingPrompt.queue.length).toBe(2);
    }
    s.pendingPrompt = null;

    // 5. Horse ±1 applies strictly to pieces BELOW 师长 (rank < 7)!
    const horseMinus = makeCard('hm_1', '赤兔', 'heart', 5, { category: 'horse_minus' });
    const horsePlus = makeCard('hp_1', '绝影', 'spade', 5, { category: 'horse_plus' });
    const fromId = nodeId(11, 8);
    const toId = nodeId(10, 8);
    s.board[fromId] = { id: 'atk_brig', owner: 0, kind: 'brigade', revealed: true }; // rank 6 (< 师长)
    s.board[toId] = { id: 'def_div', owner: 1, kind: 'division', revealed: true };   // rank 7 (师长)
    s.players[0].equipment.horseMinus = horseMinus;
    s.players[1].equipment.horsePlus = null;
    s.players[1].mainHand = [];
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const shaH = makeCard('sha_h', '杀', 'club', 7);
    s.players[0].mainHand.push(shaH);
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: shaH.id });
    // Brigade (6) + 进攻马 (+1) = 7 vs Division (7) => BOTH destroyed (proves horse boosted <师长)!
    expect(s.board[toId]).toBeNull();

    // Now test 师长 (7) + 进攻马 vs 军长 (8): 师长 must NOT get horse bonus -> loses!
    s.board[fromId] = { id: 'atk_div', owner: 0, kind: 'division', revealed: true };
    s.board[toId] = { id: 'def_corps', owner: 1, kind: 'corps', revealed: true };
    s.players[1].equipment.horsePlus = horsePlus;
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const shaH2 = makeCard('sha_h2', '杀', 'club', 8);
    s.players[0].mainHand.push(shaH2);
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: shaH2.id });
    expect(s.board[toId]?.id).toBe('def_corps');
  });

  it('keeps Mahjong strictly 摸一打一 and NEVER alters turn order on 碰', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 51),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 51,
    });
    const tile = makeTile('mj_peng_src', 'tong', 5);
    s.players[0].mahjongHand = [tile, makeTile('mj_keep', 'tiao', 2)];
    s.players[2].mahjongHand = [makeTile('p2a', 'tong', 5), makeTile('p2b', 'tong', 5), makeTile('p2c', 'tiao', 1)];
    s.players[2].dingque = 'wan';
    s.players[1].mahjongHand = [makeTile('p1a', 'wan', 1)];
    s.players[3].mahjongHand = [makeTile('p3a', 'wan', 2)];

    // Normal Mahjong discard rejected during action phase
    expect(dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: tile.id })).toBe(s);

    // Move chess & END_TURN -> enters DISCARD_HAND (since initial hand > 4) -> end_mahjong
    s.turnFlags.movedPiece = true;
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    if (s.pendingPrompt?.kind === 'DISCARD_HAND') {
      const ids = s.players[0].mainHand.slice(-s.pendingPrompt.requiredCount).map((c) => c.id);
      s = dispatchAction(s, { type: 'DISCARD_MAIN_CARDS', seat: 0, cardIds: ids });
    }
    expect(s.turnPhase).toBe('end_mahjong');
    expect(s.players[0].mainHand.length).toBeLessThanOrEqual(8);

    // Discard 5筒 -> Seat 2 Pengs -> Seat 2 discards 1 tile back (3k+1) -> Turn STILL goes to Seat 1!
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: tile.id });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_CLAIM');
    s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: 2, decision: 'peng' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_PENG_DISCARD');
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 2, tileId: 'p2c' });
    expect(s.currentSeat).toBe(1); // STRICT turn order: 0 -> 1 (NOT hijacked by Seat 2!)
    expect(s.turnPhase).toBe('action');
  });

  it('enforces general handLimit (3/4), Lumeng mandatory End-Phase Mahjong, UNO +2/+4 self-draw & single-target reverse', () => {
    const qys = [
      makeTile('a1', 'tiao', 1), makeTile('a2', 'tiao', 1), makeTile('a3', 'tiao', 1),
      makeTile('a4', 'tiao', 2), makeTile('a5', 'tiao', 2), makeTile('a6', 'tiao', 2),
      makeTile('a7', 'tiao', 3), makeTile('a8', 'tiao', 3), makeTile('a9', 'tiao', 3),
      makeTile('a10', 'tiao', 4), makeTile('a11', 'tiao', 4), makeTile('a12', 'tiao', 4),
      makeTile('a13', 'tiao', 5), makeTile('a14', 'tiao', 5),
    ];
    expect(checkHu(qys, [], 'tiao').canHu).toBe(false);
    const res = checkHu(qys, [], 'wan');
    expect(res.canHu).toBe(true);
    expect(res.patterns).toContain('清一色');
    expect(res.patterns).toContain('对对胡');

    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'lumeng',
      southFormation: generatePresetFormation(0, 'balanced', 55),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 100,
    });
    expect(s.players[0].mainHand.length).toBe(12);

    const d2 = makeCard('u_d2', 'UNO+2', 'uno', 0, { unoColor: 'wild', unoAction: 'draw2' });
    const h0 = s.players[0].mainHand.length;
    s.players[0].mainHand.push(d2);
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: d2.id, chosenColor: 'red' });
    expect(s.players[0].mainHand.length).toBe(h0 + 2);

    const d4 = makeCard('u_d4', 'UNO+4王牌', 'uno', 0, { unoColor: 'wild', unoAction: 'wild4' });
    const h0b = s.players[0].mainHand.length;
    s.players[0].mainHand.push(d4);
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: d4.id, chosenColor: 'green' });
    expect(s.players[0].mainHand.length).toBe(h0b + 4);

    // 吕蒙 keeps > 4 cards yet MUST enter end_mahjong
    s.turnFlags.movedPiece = true;
    const pre = s.players[0].mainHand.length;
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.players[0].mainHand.length).toBe(pre);
    expect(s.turnPhase).toBe('end_mahjong');
    expect(getValidEndTurnStatus(s, 0).inEndMahjong).toBe(true);

    // 郭嘉 handLimit = 2×3 = 6
    let g = createInitialState({
      enableGenerals: true,
      playerGeneral: 'guojia',
      southFormation: generatePresetFormation(0, 'balanced', 88),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 88,
    });
    expect(g.players[0].handLimit).toBe(6);
    g.turnFlags.movedPiece = true;
    g = dispatchAction(g, { type: 'END_TURN', seat: 0 });
    expect(g.pendingPrompt?.kind).toBe('DISCARD_HAND');
    if (g.pendingPrompt?.kind === 'DISCARD_HAND') {
      const ids = g.players[0].mainHand.slice(-g.pendingPrompt.requiredCount).map((c) => c.id);
      g = dispatchAction(g, { type: 'DISCARD_MAIN_CARDS', seat: 0, cardIds: ids });
    }
    expect(g.players[0].mainHand.length).toBe(6);

    // Opening dice unique winner & UNO reverse single-target trick only
    const d = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 888),
      southDingque: 'wan',
      seed: 20261223,
    });
    expect(d.currentSeat).toBe(d.openingDice.winnerSeat);

    const duel = makeCard('t_duel', '决斗', 'spade', 1, { category: 'trick' });
    const rev1 = makeCard('u_rev_1', 'UNO反转', 'uno', 0, { unoColor: 'red', unoAction: 'reverse' });
    g.turnPhase = 'action';
    g.unoActiveColor = 'red';
    g.unoTopCard = null;
    g.players[0].mainHand.push(duel);
    g.players[1].mainHand.push(rev1);
    g = dispatchAction(g, { type: 'PLAY_SGS_CARD', seat: 0, cardId: duel.id, targetSeat: 1 });
    expect(g.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    g = dispatchAction(g, { type: 'RESPOND_TRICK_REVERSE', seat: 1, reverseCardId: rev1.id });
    expect(g.unoLastPlayedBy).toBe(1);
    if (g.pendingPrompt?.kind === 'SGS_RESPONSE') {
      expect(g.pendingPrompt.targetSeat).toBe(0);
    }
    g.pendingPrompt = null;

    g.players.forEach((pl) => {
      if (pl.seat !== 0) pl.mainHand = pl.mainHand.filter((c) => c.name !== '无懈可击');
    });
    g.players[1].mainHand.push(makeCard('u_rev_2', 'UNO反转', 'uno', 0, { unoColor: 'blue', unoAction: 'reverse' }));
    const nanman = makeCard('t_nm', '南蛮入侵', 'spade', 7, { category: 'trick' });
    g.players[0].mainHand.push(nanman);
    g = dispatchAction(g, { type: 'PLAY_SGS_CARD', seat: 0, cardId: nanman.id });
    expect(g.pendingPrompt?.kind).toBe('SGS_RESPONSE');
  });

  it('supports post-deal SET_DINGQUE and sorts dingque tiles to end of hand', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 77),
      firstSeat: 0,
      seed: 77,
    });
    s.players[0].mahjongHand = [
      makeTile('t1', 'tiao', 2),
      makeTile('w1', 'wan', 5),
      makeTile('o1', 'tong', 3),
      makeTile('t2', 'tiao', 8),
    ];
    s = dispatchAction(s, { type: 'SET_DINGQUE', seat: 0, suit: 'tiao' });
    expect(s.players[0].dingque).toBe('tiao');
    expect(s.players[0].mahjongHand.map((t) => t.suit)).toEqual(['wan', 'tong', 'tiao', 'tiao']);
  });

  it('supports deferred physics dice roll (SET_OPENING_DICE) and timed SET_GENERAL', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangfei',
      southFormation: generatePresetFormation(0, 'balanced', 90),
      deferFirstTurn: true,
      seed: 90,
    });
    expect(s.turn).toBe(0);
    s = dispatchAction(s, {
      type: 'SET_OPENING_DICE',
      dicePairs: [[6, 5], [2, 3], [4, 4], [1, 2]],
      rolls: [11, 5, 8, 3],
      winnerSeat: 0,
    });
    expect(s.turn).toBe(1);
    expect(s.currentSeat).toBe(0);
    expect(s.openingDice.rolls).toEqual([11, 5, 8, 3]);

    s = dispatchAction(s, { type: 'SET_GENERAL', seat: 0, generalId: 'guojia' });
    expect(s.players[0].generalId).toBe('guojia');
    expect(s.players[0].handLimit).toBe(6);
    const allGens = s.players.map((p) => p.generalId);
    expect(new Set(allGens).size).toBe(4);
  });

  it('runs piece-to-piece 决斗 (camp piece allowed), 南蛮 PICK_OUTSIDE_PIECE & camp immunity, 火攻 no-reveal + 藤甲 extra pick, 借刀杀人, 五谷丰登, 过河拆桥', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 120),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 120,
    });
    s.players.forEach((p) => { p.mainHand = []; p.isBot = false; });

    // 1. 决斗: South puts a piece inside a camp (12,7) vs East outside-camp piece
    const myCampId = nodeId(12, 7);
    expect(TOPOLOGY.nodes[myCampId].kind).toBe('camp');
    s.board[myCampId] = { id: 'my_camp_p', owner: 0, kind: 'company', revealed: true };
    const eastOut = getTrickEligibleTargets(s.board, 1)[0];
    const duel = makeCard('d_1', '决斗', 'spade', 1, { category: 'trick' });
    const rev = makeCard('r_1', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'red', unoAction: 'reverse' });
    s.unoTopCard = null;
    s.unoActiveColor = 'red';
    s.players[0].mainHand = [duel, makeCard('keep_s', '闪', 'club', 2)];
    s.players[1].mainHand = [rev];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: duel.id, targetSeat: 1, sourceNodeId: myCampId, targetNodeId: eastOut });
    expect(s.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: 1, reverseCardId: rev.id });
    expect(s.pendingPrompt?.kind).toBe('SGS_RESPONSE');
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      expect(s.pendingPrompt.targetSeat).toBe(0);
      expect(s.pendingPrompt.duelSourceNodeId).toBe(myCampId);
      expect(s.pendingPrompt.duelTargetNodeId).toBe(eastOut);
    }
    // South fails to play 杀 -> South's camp piece is destroyed!
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    expect(s.board[myCampId]).toBeNull();
    expect(s.board[eastOut]).not.toBeNull();

    // 2. 南蛮入侵: East declines -> South gets PICK_OUTSIDE_PIECE; if West has only camp pieces -> immune!
    for (const [id, p] of Object.entries(s.board)) {
      if (p && p.owner === 3 && p.kind !== 'flag' && TOPOLOGY.nodes[id].kind !== 'camp') {
        s.board[id] = null;
      }
    }
    const wCamp = TOPOLOGY.campNodesBySeat[3].find((n) => n.kind === 'camp')!.id;
    s.board[wCamp] = { id: 'w_safe', owner: 3, kind: 'platoon', revealed: true };
    s.players[1].mainHand = [];
    s.players[2].mainHand = [];
    s.players[3].mainHand = [];
    const nm = makeCard('nm_1', '南蛮入侵', 'spade', 7, { category: 'trick' });
    s.players[0].mainHand = [nm];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: nm.id });
    expect(s.pendingPrompt?.kind).toBe('SGS_RESPONSE');
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, accept: true });
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE');
    s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: eastOut });
    expect(s.board[eastOut]).toBeNull();
    // Skip North (teammate) & hit West (all pieces inside camp -> immune!)
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 2, accept: true });
    if (s.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      const nOut = getTrickEligibleTargets(s.board, 2)[0];
      s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: nOut });
    }
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 3, accept: true });
    expect(s.board[wCamp]?.id).toBe('w_safe');
    expect(s.pendingPrompt).toBeNull();

    // 3. 火攻: must NOT reveal hidden piece + 藤甲 triggers extra PICK_OUTSIDE_PIECE (front-line only, NOT back 2 rows!)
    const eTarget = getTrickEligibleTargets(s.board, 1)[0];
    const eBackRowNode = TOPOLOGY.campNodesBySeat[1].find((n) => (n.lr ?? -1) >= 4 && s.board[n.id]?.kind !== 'flag')!.id;
    s.board[eBackRowNode] = { id: 'e_back_safe', owner: 1, kind: 'platoon', revealed: true };
    expect(getTrickEligibleTargets(s.board, 1)).not.toContain(eBackRowNode);
    s.board[eTarget]!.revealed = false;
    s.players[1].equipment.armor = makeCard('tj_1', '藤甲', 'spade', 2, { category: 'armor' });
    s.players[1].mainHand = [makeCard('h_show', '闪', 'heart', 2)];
    const hg = makeCard('hg_1', '火攻', 'heart', 3, { category: 'trick' });
    const discRed = makeCard('disc_h', '桃', 'heart', 6);
    s.players[0].mainHand = [hg, discRed];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: hg.id, targetSeat: 1, targetNodeId: eTarget });
    expect(s.pendingPrompt?.kind).toBe('HUOGONG_DISCARD');
    expect(s.board[eTarget]?.revealed).toBe(false); // strictly NOT revealed!
    s = dispatchAction(s, { type: 'RESPOND_HUOGONG', seat: 0, discardCardId: discRed.id });
    expect(s.board[eTarget]).toBeNull();
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE'); // 藤甲 extra pick!
    // Back-2-rows piece must be strictly REJECTED by PICK_OUTSIDE_PIECE!
    expect(dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: eBackRowNode })).toBe(s);
    const eExtra = getTrickEligibleTargets(s.board, 1)[0];
    s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: eExtra });
    expect(s.board[eExtra]).toBeNull();
    expect(s.board[eBackRowNode]?.id).toBe('e_back_safe');

    // 4. 借刀杀人: decline 杀 -> weapon transferred to South; play 杀 -> in-place clash
    const wpn = makeCard('wp_1', '青釭剑', 'spade', 6, { category: 'weapon' });
    s.players[1].equipment.weapon = wpn;
    s.players[1].mainHand = [];
    const jd1 = makeCard('jd_1', '借刀杀人', 'club', 12, { category: 'trick' });
    s.players[0].mainHand = [jd1];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: jd1.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('SGS_RESPONSE');
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, accept: true });
    expect(s.players[1].equipment.weapon).toBeNull();
    expect(s.players[0].mainHand.some((c) => c.id === wpn.id)).toBe(true);

    // Clash case
    const wpn2 = makeCard('wp_2', '古锭刀', 'spade', 2, { category: 'weapon' });
    const eSha = makeCard('es_1', '杀', 'club', 7);
    const atkNode = nodeId(10, 12);
    const defNode = nodeId(5, 8);
    s.board[atkNode] = { id: 'jd_atk', owner: 1, kind: 'corps', revealed: false };
    s.board[defNode] = { id: 'jd_def', owner: 2, kind: 'company', revealed: false };
    s.players[1].equipment.weapon = wpn2;
    s.players[1].mainHand = [eSha];
    s.players[2].mainHand = [];
    s.players[2].isBot = true;
    const jd2 = makeCard('jd_2', '借刀杀人', 'club', 13, { category: 'trick' });
    s.players[0].mainHand = [jd2];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: jd2.id, targetSeat: 1, sourceNodeId: atkNode, targetNodeId: defNode });
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, cardId: eSha.id, accept: false });
    expect(s.board[atkNode]?.id).toBe('jd_atk'); // stays in place!
    expect(s.board[defNode]).toBeNull(); // defeated company!

    // 5. 五谷丰登 (WUGU_PICK) & 过河拆桥 (TRICK_ZONE_PICK)
    const wg = makeCard('wg_1', '五谷丰登', 'heart', 3, { category: 'trick' });
    s.players[0].mainHand = [wg];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: wg.id });
    expect(s.pendingPrompt?.kind).toBe('WUGU_PICK');
    if (s.pendingPrompt?.kind === 'WUGU_PICK') {
      const firstId = s.pendingPrompt.cards[0].id;
      s = dispatchAction(s, { type: 'PICK_WUGU_CARD', seat: 0, cardId: firstId });
      expect(s.players[0].mainHand.some((c) => c.id === firstId)).toBe(true);
    }
    s.pendingPrompt = null;

    s.players[1].mainHand = [makeCard('dummy', '闪', 'diamond', 2)];
    s.players[1].equipment.weapon = wpn2;
    const gh = makeCard('gh_1', '过河拆桥', 'spade', 3, { category: 'trick' });
    s.players[0].mainHand = [gh];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: gh.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('TRICK_ZONE_PICK');
    s = dispatchAction(s, { type: 'PICK_TRICK_ZONE', seat: 0, zone: 'weapon' });
    expect(s.players[1].equipment.weapon).toBeNull();
  });

  it('supports 铁索连环 selecting 2 seats + explicit recast (no 集智) and cross-turn stacking of Dou Dizhu reward for virtual 【杀】', () => {
    // 1. 铁索连环: chain 2 seats & recast without triggering 黄月英【集智】
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'huangyueying',
      southFormation: generatePresetFormation(0, 'balanced', 202),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 202,
    });
    const ts1 = makeCard('ts_1', '铁索连环', 'spade', 11, { category: 'trick' });
    const ts2 = makeCard('ts_2', '铁索连环', 'club', 12, { category: 'trick' });
    s.players[0].mainHand = [ts1, ts2];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: ts1.id, targetSeat: 1, secondTargetSeat: 3 });
    expect(s.players[1].chained).toBe(true);
    expect(s.players[3].chained).toBe(true);
    const handBeforeRecast = s.players[0].mainHand.length; // ts2 + 1 from 集智
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: ts2.id, recast: true });
    // Recast discards ts2 (-1) and draws 1 (+1), NO 集智 (+0) => unchanged!
    expect(s.players[0].mainHand.length).toBe(handBeforeRecast);

    // 2. Dou Dizhu reward stacks across turns -> 2 stacks lets player attack with NO 【杀】 card!
    s.players[0].mainHand = [makeCard('only_shan', '闪', 'heart', 2)];
    s.players[0].extraBasicBonus = 2;
    s.turnFlags.movedPiece = true;
    // Finish Seat 0's turn -> extraBasicBonus MUST persist across turns!
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.turnPhase).toBe('end_mahjong');
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: s.players[0].mahjongHand[0].id });
    if (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      for (const opt of s.pendingPrompt.options) {
        s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: opt.seat, decision: 'pass' });
      }
    }
    expect(s.players[0].extraBasicBonus).toBe(2);

    // Jump back to Seat 0 with NO 【杀】 in hand and 2 stacked bonuses -> MOVE_PIECE attacks & consumes 2 stacks!
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 1; // Free 杀 already spent -> must consume Dou Dizhu stack!
    s.pendingPrompt = null;
    s.players[0].mainHand = [makeCard('no_sha_here', '闪', 'diamond', 3)];
    s.players[1].mainHand = [];
    s.players[1].isBot = true;
    const fromId = nodeId(11, 8);
    const toId = nodeId(10, 8);
    s.board[fromId] = { id: 'atk_cmd', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'def_pl', owner: 1, kind: 'platoon', revealed: true };
    expect(canAttackWithChess(s, 0)).toBe(true);
    // Spend 1 stack on 额外移动, then spend 2nd stack as virtual 【杀】 to capture with NO 【杀】 in hand!
    s.turnFlags.movedPiece = true;
    s = dispatchAction(s, { type: 'USE_DDZ_STACK', seat: 0, effect: 'move' });
    expect(s.turnFlags.extraMovesRemaining).toBe(1);
    expect(s.players[0].extraBasicBonus).toBe(1);
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId });
    expect(s.players[0].extraBasicBonus).toBe(0);
    expect(s.board[toId]?.id).toBe('atk_cmd');

    // Verify wine / peach / moqie / virtual 闪 & 杀 responses using 1 stack each (no remote snipe)!
    s.players[0].extraBasicBonus = 5;
    s.players[0].fallenPieces = ['company'];
    const beforeRevive = getSeatPieceCount(s.board, 0);
    s = dispatchAction(s, { type: 'USE_DDZ_STACK', seat: 0, effect: 'peach' });
    if (s.pendingPrompt?.kind === 'REVIVE_NODE_PICK') {
      const slot = getReviveEligibleNodeIds(s.board, 0)[0];
      s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: slot });
    }
    expect(getSeatPieceCount(s.board, 0)).toBe(beforeRevive + 1);
    s = dispatchAction(s, { type: 'USE_DDZ_STACK', seat: 0, effect: 'wine' });
    expect(s.players[0].wineActive).toBe(true);
    // Dodge a 【杀】 using 1 stack as virtual 【闪】!
    s.pendingPrompt = {
      kind: 'SGS_RESPONSE',
      targetSeat: 0,
      sourceSeat: 1,
      reason: 'shan',
      cardName: '杀',
      damage: 1,
      onResolve: 'damage',
    };
    const beforeDodge = s.players[0].extraBasicBonus;
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, useDdzStack: true, accept: false });
    expect(s.players[0].extraBasicBonus).toBe(beforeDodge - 1);
    expect(s.pendingPrompt).toBeNull();
    // Counter 南蛮入侵 using 1 stack as virtual 【杀】!
    s.pendingPrompt = {
      kind: 'SGS_RESPONSE',
      targetSeat: 0,
      sourceSeat: 1,
      reason: 'sha',
      cardName: '南蛮入侵',
      damage: 1,
      onResolve: 'damage',
    };
    const beforeCounter = s.players[0].extraBasicBonus;
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, useDdzStack: true, accept: false });
    expect(s.players[0].extraBasicBonus).toBe(beforeCounter - 1);
    expect(s.pendingPrompt).toBeNull();
  });

  it('implements 丈八蛇矛, 贯石斧, 雌雄双股剑, 方天画戟, 麒麟弓, unified <师长 酒/古锭刀 +1, 关羽武圣, 诸葛亮空城决斗免疫 & real 八卦阵 judge', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'guanyu',
      southFormation: generatePresetFormation(0, 'balanced', 303),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 303,
    });
    s.players.forEach((p) => { p.mainHand = []; p.equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null }; p.isBot = false; });
    s.unoActiveColor = 'green';

    const fromId = nodeId(11, 8);
    const toId = nodeId(10, 8);

    // 1. 丈八蛇矛: 2 black cards blocked by 仁王盾; 1 red + 1 black bypasses 仁王盾!
    s.players[0].equipment.weapon = makeCard('zb_w', '丈八蛇矛', 'spade', 12, { category: 'weapon' });
    s.players[1].equipment.armor = makeCard('rw_a', '仁王盾', 'club', 2, { category: 'armor' });
    const bk1 = makeCard('bk1', '闪', 'spade', 3); // not red
    const bk2 = makeCard('bk2', '桃', 'club', 4);
    const rd1 = makeCard('rd1', '闪', 'heart', 5);
    s.board[fromId] = { id: 'zb_atk', owner: 0, kind: 'corps', revealed: true };
    s.board[toId] = { id: 'zb_def', owner: 1, kind: 'platoon', revealed: true };
    s.players[0].generalId = 'none'; // isolate weapon color check from 关羽
    s.players[0].mainHand = [bk1, bk2, rd1];
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardIds: [bk1.id, bk2.id] });
    expect(s.board[toId]?.id).toBe('zb_def'); // black+black blocked by 仁王盾!

    // Now red+black bypasses 仁王盾 & kills def!
    s.board[fromId] = { id: 'zb_atk2', owner: 0, kind: 'corps', revealed: true };
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const bk3 = makeCard('bk3', '酒', 'club', 9);
    s.players[0].mainHand = [rd1, bk3];
    s.players[1].isBot = true;
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardIds: [rd1.id, bk3.id] });
    expect(s.board[toId]?.id).toBe('zb_atk2');

    // 2. Unified <师长 rank +1 for 酒 & 古锭刀
    s.players[0].equipment.weapon = makeCard('gd_w', '古锭刀', 'spade', 1, { category: 'weapon' });
    s.players[1].equipment.armor = null;
    s.players[1].mainHand = [];
    s.board[fromId] = { id: 'u_brig', owner: 0, kind: 'brigade', revealed: true }; // rank 6
    s.board[toId] = { id: 'u_corps', owner: 1, kind: 'corps', revealed: true };    // rank 8
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const wine = makeCard('u_wine', '酒', 'spade', 3);
    const shaG = makeCard('u_sha', '杀', 'heart', 7);
    s.players[0].mainHand = [wine, shaG];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: wine.id });
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: shaG.id });
    // brigade(6) + 酒(+1) + 古锭刀(+1) = 8 vs corps(8) => both destroyed!
    expect(s.board[toId]).toBeNull();

    // 师长(7) + 酒 + 古锭刀 must NOT boost -> loses to 军长(8)!
    s.board[fromId] = { id: 'u_div', owner: 0, kind: 'division', revealed: true }; // rank 7
    s.board[toId] = { id: 'u_corps2', owner: 1, kind: 'corps', revealed: true };   // rank 8
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    s.players[0].wineActive = true;
    const shaG2 = makeCard('u_sha2', '杀', 'heart', 8);
    s.players[0].mainHand = [shaG2];
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: shaG2.id });
    expect(s.board[toId]?.id).toBe('u_corps2');

    // 3. 贯石斧: 【杀】 dodged by 【闪】 triggers GUANSHI_AXE; discarding 2 cards forces hit!
    s.players[0].equipment.weapon = makeCard('gs_w', '贯石斧', 'diamond', 5, { category: 'weapon' });
    s.board[fromId] = { id: 'gs_atk', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'gs_def', owner: 1, kind: 'platoon', revealed: true };
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const shaGs = makeCard('gs_sha', '杀', 'diamond', 6);
    const f1 = makeCard('f1', '桃', 'club', 2);
    const f2 = makeCard('f2', '桃', 'spade', 3);
    const shanE = makeCard('sh_e', '闪', 'heart', 2);
    s.players[0].mainHand = [shaGs, f1, f2];
    s.players[1].mainHand = [shanE];
    s.players[1].isBot = false;
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: shaGs.id });
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, cardId: shanE.id, accept: false });
    expect(s.pendingPrompt?.kind).toBe('GUANSHI_AXE');
    s = dispatchAction(s, { type: 'RESPOND_GUANSHI', seat: 0, cardIds: [f1.id, f2.id] });
    expect(s.board[toId]?.id).toBe('gs_atk');

    // 4. 雌雄双股剑: triggers CIXIONG_CHOICE for human defender
    s.players[0].equipment.weapon = makeCard('cx_w', '雌雄双股剑', 'spade', 2, { category: 'weapon' });
    s.board[fromId] = { id: 'cx_atk', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'cx_def', owner: 1, kind: 'platoon', revealed: true };
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const shaCx = makeCard('cx_sha', '杀', 'diamond', 7);
    s.players[0].mainHand = [shaCx];
    s.players[1].mainHand = [makeCard('cx_e', '闪', 'diamond', 2)];
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: shaCx.id });
    expect(s.pendingPrompt?.kind).toBe('CIXIONG_CHOICE');
    s = dispatchAction(s, { type: 'RESPOND_CIXIONG', seat: 1, choice: 'draw' });
    expect(s.players[0].mainHand.length).toBeGreaterThanOrEqual(1);
    expect(s.pendingPrompt?.kind).toBe('SGS_RESPONSE');
    s.pendingPrompt = null;

    // 5. 方天画戟 (last card 杀 sweeps other enemy) & 麒麟弓 (discards equipped horse)
    s.players[0].equipment.weapon = makeCard('ft_w', '方天画戟', 'diamond', 12, { category: 'weapon' });
    s.players[1].isBot = true;
    s.players[1].mainHand = [];
    s.board[fromId] = { id: 'ft_atk', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'ft_def', owner: 1, kind: 'platoon', revealed: true };
    const westOutCountBefore = getOutsideCampNonFlagNodes(s.board, 3).length;
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const ftSha = makeCard('ft_sha', '杀', 'heart', 10);
    s.players[0].mainHand = [ftSha];
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: ftSha.id });
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE');
    if (s.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      expect(s.pendingPrompt.targetSeat).toBe(3);
      expect(s.pendingPrompt.reason).toBe('方天画戟横扫');
      const wPick = getTrickEligibleTargets(s.board, 3)[0];
      s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: wPick });
    }
    // -1 from UNO 清手爆破 AND -1 from 方天画戟横扫 (click-to-pick) = -2!
    expect(getOutsideCampNonFlagNodes(s.board, 3).length).toBe(westOutCountBefore - 2);

    s.players[0].equipment.weapon = makeCard('ql_w', '麒麟弓', 'heart', 5, { category: 'weapon' });
    s.players[1].equipment.horsePlus = makeCard('ql_hp', '绝影', 'spade', 5, { category: 'horse_plus' });
    s.players[1].equipment.horseMinus = makeCard('ql_hm', '赤兔', 'heart', 5, { category: 'horse_minus' });
    s.board[fromId] = { id: 'ql_atk', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'ql_def', owner: 1, kind: 'platoon', revealed: true };
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const qlSha = makeCard('ql_sha', '杀', 'heart', 11);
    s.players[0].mainHand = [qlSha];
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: qlSha.id });
    expect(s.pendingPrompt?.kind).toBe('QILIN_HORSE_PICK');
    s = dispatchAction(s, { type: 'PICK_QILIN_HORSE', seat: 0, slot: 'horsePlus' });
    expect(s.players[1].equipment.horsePlus).toBeNull();
    expect(s.players[1].equipment.horseMinus).not.toBeNull();

    // 6. 关羽【武圣】 red card as 杀 via MOVE_PIECE (remote snipe disallowed!), 诸葛亮【空城】 immune to 决斗, real 八卦阵 judge
    s.players[0].generalId = 'guanyu';
    s.players[1].mainHand = [];
    s.players[1].equipment.armor = null;
    s.players[1].isBot = true;
    const gyRed = makeCard('gy_r', '桃', 'heart', 9);
    s.players[0].mainHand = [gyRed];
    s.board[fromId] = { id: 'gy_atk', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'gy_def', owner: 1, kind: 'platoon', revealed: true };
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: gyRed.id });
    expect(s.board[toId]?.id).toBe('gy_atk');

    // 诸葛亮 空城 immune to 决斗
    s.players[1].generalId = 'zhugeliang';
    s.players[1].mainHand = [];
    const duelZgl = makeCard('d_zgl', '决斗', 'spade', 1, { category: 'trick' });
    s.players[0].mainHand = [duelZgl];
    expect(dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: duelZgl.id, targetSeat: 1 })).toBe(s);

    // Real 八卦阵 deck-top red card judge
    s.players[0].generalId = 'none';
    s.players[0].equipment.weapon = null;
    s.players[1].generalId = 'none';
    s.players[1].equipment.armor = makeCard('bg_a', '八卦阵', 'spade', 2, { category: 'armor' });
    s.mainDeck.push(makeCard('judge_red', '桃', 'heart', 1));
    s.board[fromId] = { id: 'bg_atk', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'bg_def', owner: 1, kind: 'platoon', revealed: true };
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    const bgSha = makeCard('bg_sha', '杀', 'club', 8);
    s.players[0].mainHand = [bgSha, makeCard('bg_keep', '闪', 'diamond', 2)];
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: bgSha.id });
    expect(s.board[toId]?.id).toBe('bg_def'); // dodged by real red top-deck card!
    expect(s.mainDiscard.some((c) => c.id === 'judge_red')).toBe(true);
  });

  it('uses click-to-pick PICK_OUTSIDE_PIECE for 铁索连环传导, 闪电 (3 vs 1 with 白银狮子), and 斗地主三张 (any_enemy)', () => {
    // 1. 火攻 + 铁索连环传导: picking West chained piece manually (no auto random hit)
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 404),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 404,
    });
    s.players.forEach((p) => { p.mainHand = []; p.equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null }; p.isBot = false; });
    s.players[1].chained = true;
    s.players[3].chained = true;
    const eFront = getTrickEligibleTargets(s.board, 1)[0];
    const wFront = getTrickEligibleTargets(s.board, 3)[0];
    const wBack = TOPOLOGY.campNodesBySeat[3].find((n) => (n.lr ?? -1) >= 4 && s.board[n.id]?.kind !== 'flag')!.id;
    s.board[wBack] = { id: 'w_back_chain', owner: 3, kind: 'platoon', revealed: true };
    const wCountBefore = getTrickEligibleTargets(s.board, 3).length;
    s.players[1].mainHand = [makeCard('hg_show', '闪', 'heart', 4)];
    const hg = makeCard('hg_ch', '火攻', 'heart', 5, { category: 'trick' });
    const disc = makeCard('hg_disc', '桃', 'heart', 6);
    const keep = makeCard('hg_keep', '闪', 'club', 2);
    s.players[0].mainHand = [hg, disc, keep];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: hg.id, targetSeat: 1, targetNodeId: eFront });
    expect(s.pendingPrompt?.kind).toBe('HUOGONG_DISCARD');
    s = dispatchAction(s, { type: 'RESPOND_HUOGONG', seat: 0, discardCardId: disc.id });
    expect(s.board[eFront]).toBeNull();
    // West must NOT have lost a piece automatically yet!
    expect(getTrickEligibleTargets(s.board, 3).length).toBe(wCountBefore);
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE');
    if (s.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      expect(s.pendingPrompt.targetSeat).toBe(3);
      expect(s.pendingPrompt.reason).toBe('铁索连环传导');
    }
    // Back-2-rows piece strictly rejected!
    expect(dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: wBack })).toBe(s);
    s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: wFront });
    expect(s.board[wFront]).toBeNull();
    expect(s.board[wBack]?.id).toBe('w_back_chain');
    expect(s.players[1].chained).toBe(false);
    expect(s.players[3].chained).toBe(false);
    expect(s.pendingPrompt).toBeNull();

    // 2. 闪电 hitting East triggers PICK_OUTSIDE_PIECE (remainingCount: 3; 1 with 白银狮子; rejects back-2-rows)
    s.currentSeat = 0;
    s.turnPhase = 'end_mahjong';
    s.turnFlags.movedPiece = true;
    s.players[1].delayTricks = [makeCard('sd_1', '闪电', 'spade', 1, { category: 'delay' })];
    const eBack = TOPOLOGY.campNodesBySeat[1].find((n) => (n.lr ?? -1) >= 4 && s.board[n.id]?.kind !== 'flag')!.id;
    s.board[eBack] = { id: 'e_back_sd', owner: 1, kind: 'platoon', revealed: true };
    s.mainDeck.push(makeCard('sd_judge', '杀', 'spade', 5)); // spade 2..9 hits!
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: s.players[0].mahjongHand[0].id });
    if (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      for (const opt of s.pendingPrompt.options) {
        s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: opt.seat, decision: 'pass' });
      }
    }
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE');
    if (s.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      expect(s.pendingPrompt.pickerSeat).toBe(0);
      expect(s.pendingPrompt.targetSeat).toBe(1);
      expect(s.pendingPrompt.remainingCount).toBe(3);
    }
    expect(dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: eBack })).toBe(s);
    for (let i = 0; i < 3; i++) {
      const target = getTrickEligibleTargets(s.board, 1)[0];
      s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: target });
    }
    expect(s.board[eBack]?.id).toBe('e_back_sd');
    expect(s.pendingPrompt).toBeNull();

    // 白银狮子 caps 闪电 PICK_OUTSIDE_PIECE remainingCount to 1
    s.currentSeat = 0;
    s.turnPhase = 'end_mahjong';
    s.turnFlags.movedPiece = true;
    s.turnFlags.discardedMahjong = false;
    s.players[1].delayTricks = [makeCard('sd_2', '闪电', 'spade', 1, { category: 'delay' })];
    s.players[1].equipment.armor = makeCard('bs_a', '白银狮子', 'club', 1, { category: 'armor' });
    s.mainDeck.push(makeCard('sd_judge2', '杀', 'spade', 6));
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: s.players[0].mahjongHand[0].id });
    if (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      for (const opt of s.pendingPrompt.options) {
        s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: opt.seat, decision: 'pass' });
      }
    }
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE');
    if (s.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      expect(s.pendingPrompt.remainingCount).toBe(1);
    }
    s.pendingPrompt = null;

    // 3. 斗地主三张 winning uncontested opens PICK_OUTSIDE_PIECE with targetSeat: 'any_enemy'
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    const t1 = makeCard('tr_1', '杀', 'spade', 7);
    const t2 = makeCard('tr_2', '闪', 'heart', 7);
    const t3 = makeCard('tr_3', '桃', 'club', 7);
    const tKeep = makeCard('tr_keep', '酒', 'diamond', 3);
    s.players[0].mainHand = [t1, t2, t3, tKeep];
    s.players[1].mainHand = [];
    s.players[2].mainHand = [];
    s.players[3].mainHand = [];
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: [t1.id, t2.id, t3.id] });
    expect(s.pendingPrompt?.kind).toBe('DDZ_CHAIN');
    const handBeforeWin = s.players[0].mainHand.length;
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 2 });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 3 });
    // 三张/三带: NO direct kill, NO extra draw/discard — ONLY +1 temporary combat bonus (+ default move/stack)
    expect(s.pendingPrompt).toBeNull();
    expect(s.players[0].turnCombatBonus).toBe(1);
    expect(s.players[0].mainHand.length).toBe(handBeforeWin);

    // 单张: ONLY +1 stack, NO +1 extra chess move
    const moveBeforeSingle = s.turnFlags.extraMovesRemaining;
    const stackBeforeSingle = s.players[0].extraBasicBonus;
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: [tKeep.id] });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 2 });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 3 });
    expect(s.players[0].extraBasicBonus).toBe(stackBeforeSingle + 1);
    expect(s.turnFlags.extraMovesRemaining).toBe(moveBeforeSingle);

    // 顺子 (5-card): triggers PICK_OUTSIDE_PIECE; 7-card also draws 2
    const stCards = [3, 4, 5, 6, 7].map((rk, i) => makeCard(`st_${i}`, '杀', 'spade', rk));
    s.players[0].mainHand = [...stCards];
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: stCards.map((c) => c.id) });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 2 });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 3 });
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE');
    if (s.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      expect(s.pendingPrompt.targetSeat).toBe('any_enemy');
    }
    const pickWest = getTrickEligibleTargets(s.board, 3)[0];
    s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 0, targetNodeId: pickWest });
    expect(s.board[pickWest]).toBeNull();
    expect(s.pendingPrompt).toBeNull();

    // 7-card 顺子: draws 2 extra cards + triggers PICK_OUTSIDE_PIECE
    const st7 = [3, 4, 5, 6, 7, 8, 9].map((rk, i) => makeCard(`st7_${i}`, '闪', 'heart', rk));
    s.players[0].mainHand = [...st7];
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: st7.map((c) => c.id) });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 2 });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 3 });
    expect(s.players[0].mainHand.length).toBe(2);
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE');
  });
});

describe('Unlimited 【杀】 Chess Moves & Bug Fixes', () => {
  it('strictly limits 张飞【咆哮】 to 1 base move + attack-only extra moves with 【杀】 (no extra empty walking)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangfei',
      seatGenerals: { 0: 'zhangfei', 1: 'caocao', 2: 'guanyu', 3: 'guojia' },
      southFormation: generatePresetFormation(0, 'balanced', 501),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 501,
    });
    s.unoActiveColor = 'green';
    s.players.forEach((p) => { p.mainHand = []; p.equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null }; p.isBot = false; });

    const from1 = nodeId(11, 8);
    const to1 = nodeId(10, 8);
    const from2 = nodeId(11, 6);
    const to2 = nodeId(10, 6);
    const emptyId = nodeId(8, 8);
    s.board[from1] = { id: 'zf_a1', owner: 0, kind: 'commander', revealed: true };
    s.board[to1] = { id: 'e_p1', owner: 1, kind: 'platoon', revealed: true };
    s.board[from2] = { id: 'zf_a2', owner: 0, kind: 'corps', revealed: true };
    s.board[to2] = { id: 'e_p2', owner: 1, kind: 'platoon', revealed: true };
    s.board[emptyId] = null;

    const s1 = makeCard('zf_s1', '杀', 'heart', 7);
    const s2 = makeCard('zf_s2', '杀', 'diamond', 8);
    const keep = makeCard('zf_k', '闪', 'club', 2);
    s.players[0].mainHand = [s1, s2, keep];
    // Strict rule: base move budget is strictly 1 (never inflated by 【杀】 count!)
    expect(getRemainingChessMoves(s, 0)).toBe(1);

    // 1st move & attack (unblockable by 张飞)
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: from1, toId: to1, shaCardId: s1.id });
    expect(s.board[to1]?.id).toBe('zf_a1');
    expect(getRemainingChessMoves(s, 0)).toBe(0);

    // 2nd move & attack (attack-only bonus move with 【杀】 card!)
    s.players[1].isBot = true;
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: from2, toId: to2, shaCardId: s2.id });
    expect(s.board[to2]?.id).toBe('zf_a2');
    expect(getRemainingChessMoves(s, 0)).toBe(0);

    // Drawing a 3rd 【杀】 mid-turn MUST NOT allow walking onto an empty square!
    const s3 = makeCard('zf_s3', '杀', 'heart', 9);
    s.players[0].mainHand.push(s3);
    expect(getRemainingChessMoves(s, 0)).toBe(0);
    expect(dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: to1, toId: emptyId })).toBe(s);
  });

  it('unlocks attack-only bonus chess moves immediately when 【诸葛连弩】 is equipped mid-turn after moving once', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 502),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 502,
    });
    s.unoActiveColor = 'green';
    s.players.forEach((p) => { p.mainHand = []; p.equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null }; p.isBot = true; });

    const fromId = nodeId(11, 8);
    const midId = nodeId(10, 8);
    const toId = nodeId(8, 8);
    s.board[fromId] = { id: 'ln_cmd', owner: 0, kind: 'commander', revealed: true };
    s.board[midId] = null;
    s.board[toId] = { id: 'ln_en', owner: 1, kind: 'platoon', revealed: true };

    const ln = makeCard('ln_w', '诸葛连弩', 'club', 1, { category: 'weapon' });
    const sha1 = makeCard('ln_s1', '杀', 'heart', 5);
    const sha2 = makeCard('ln_s2', '杀', 'diamond', 6);
    const keep = makeCard('ln_k', '闪', 'club', 2);
    s.players[0].mainHand = [ln, sha1, sha2, keep];

    // Move once onto empty square -> 0 base moves left
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId: midId });
    expect(getRemainingChessMoves(s, 0)).toBe(0);

    // Equip 诸葛连弩 mid-turn -> base empty move quota stays 0, but attack-only move onto enemy succeeds!
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: ln.id });
    expect(getRemainingChessMoves(s, 0)).toBe(0);
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: midId, toId, shaCardId: sha1.id });
    expect(s.board[toId]?.id).toBe('ln_cmd');
  });

  it('triggers 【青龙偃月刀】 chase on both 【闪】 and 【八卦阵】 without polluting extraBasicBonus', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 503),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 503,
    });
    s.unoActiveColor = 'green';
    s.players.forEach((p) => { p.mainHand = []; p.equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null }; p.isBot = false; });
    s.players[0].equipment.weapon = makeCard('ql_y', '青龙偃月刀', 'spade', 5, { category: 'weapon' });

    const fromId = nodeId(11, 8);
    const toId = nodeId(10, 8);
    s.board[fromId] = { id: 'ql_atk', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'ql_def', owner: 1, kind: 'platoon', revealed: true };

    const s1 = makeCard('ql_s1', '杀', 'heart', 5);
    const s2 = makeCard('ql_s2', '杀', 'heart', 6);
    const s3 = makeCard('ql_s3', '杀', 'diamond', 7);
    const keep = makeCard('ql_k', '闪', 'club', 2);
    const shan = makeCard('ql_sh', '闪', 'diamond', 2);
    s.players[0].mainHand = [s1, s2, s3, keep];
    s.players[1].mainHand = [shan];

    // 1. Dodged by 【闪】 -> refunds playedShaCount & grants +1 extra move (extraBasicBonus stays 0!)
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: s1.id });
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, cardId: shan.id, accept: false });
    expect(s.players[0].extraBasicBonus).toBe(0);
    expect(s.turnFlags.playedShaCount).toBe(0);
    expect(getRemainingChessMoves(s, 0)).toBe(1);

    // 2. Now dodged by 【八卦阵】 -> also triggers chase & refunds playedShaCount!
    s.players[1].equipment.armor = makeCard('ql_bg', '八卦阵', 'spade', 2, { category: 'armor' });
    s.mainDeck.push(makeCard('ql_judge_r', '桃', 'heart', 1));
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: s2.id });
    expect(s.players[0].extraBasicBonus).toBe(0);
    expect(s.turnFlags.playedShaCount).toBe(0);
    expect(getRemainingChessMoves(s, 0)).toBe(1);

    // 3. Immediate follow-up attack succeeds once 八卦阵 misses!
    s.mainDeck.push(makeCard('ql_judge_b', '杀', 'spade', 9));
    s.players[1].isBot = true;
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: s3.id });
    expect(s.board[toId]?.id).toBe('ql_atk');
  });

  it('enforces 【乐不思蜀】 on ALL MOVE_PIECE (empty & attack), card plays, USE_DDZ_STACK, and USE_GENERAL_SKILL while allowing normal main/mahjong draw & discard', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangliao',
      southFormation: generatePresetFormation(0, 'balanced', 504),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 504,
    });
    s.unoActiveColor = 'green';
    s.pendingPrompt = null; // Clear draw-phase 张辽【突袭】 prompt for action-phase test
    s.players[0].leBuSiShuActive = true;
    s.players[0].extraBasicBonus = 2;
    const sha = makeCard('lb_sha', '杀', 'heart', 7);
    s.players[0].mainHand = [sha];
    s.players[1].mainHand = [makeCard('lb_e', '闪', 'diamond', 2)];

    const fromId = nodeId(11, 8);
    const toId = nodeId(10, 8);
    const emptyId = nodeId(10, 6);
    s.board[fromId] = { id: 'lb_cmd', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'lb_en', owner: 1, kind: 'platoon', revealed: true };
    s.board[emptyId] = null;

    // Cannot move chess, play cards, use DDZ stack, moqie conversion, or general skill under 乐不思蜀
    expect(getRemainingChessMoves(s, 0)).toBe(0);
    expect(getValidEndTurnStatus(s, 0).missingChess).toBe(false);
    expect(dispatchAction(s, { type: 'USE_DDZ_STACK', seat: 0, effect: 'wine' })).toBe(s);
    expect(dispatchAction(s, { type: 'CONVERT_BONUS_TO_MOQIE', seat: 0 })).toBe(s);
    expect(dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'tuxi' })).toBe(s);

    // Attacking enemy under 乐不思蜀 is strictly rejected
    expect(dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId, shaCardId: sha.id })).toBe(s);
    expect(s.players[0].mainHand.some((c) => c.id === sha.id)).toBe(true);
    expect(s.players[0].extraBasicBonus).toBe(2);
    expect(s.board[toId]?.id).toBe('lb_en');

    // Empty-square tactical move is ALSO blocked under 乐不思蜀
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    expect(dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: nodeId(11, 6), toId: emptyId })).toBe(s);
    expect(s.board[emptyId]).toBeNull();

    // END_TURN still succeeds without moving chess -> enters end_mahjong normally!
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.turnPhase).toBe('end_mahjong');
  });

  it('rejects 过河拆桥/顺手牵羊 on empty targets and checks 【八卦阵】 during 借刀杀人 clash', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 505),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 505,
    });
    s.unoActiveColor = 'green';
    s.players.forEach((p) => { p.mainHand = []; p.delayTricks = []; p.equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null }; p.isBot = false; });

    const gh = makeCard('e_gh', '过河拆桥', 'spade', 3, { category: 'trick' });
    const sh = makeCard('e_sh', '顺手牵羊', 'diamond', 3, { category: 'trick' });
    s.players[0].mainHand = [gh, sh];
    expect(dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: gh.id, targetSeat: 1 })).toBe(s);
    expect(dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: sh.id, targetSeat: 1 })).toBe(s);

    // 借刀杀人 clash respects Seat B's 【八卦阵】
    const atkNode = nodeId(10, 12);
    const defNode = nodeId(5, 8);
    s.board[atkNode] = { id: 'jd_bg_atk', owner: 1, kind: 'corps', revealed: true };
    s.board[defNode] = { id: 'jd_bg_def', owner: 2, kind: 'company', revealed: true };
    s.players[1].equipment.weapon = makeCard('jd_w', '古锭刀', 'spade', 2, { category: 'weapon' });
    const eSha = makeCard('jd_es', '杀', 'club', 7);
    s.players[1].mainHand = [eSha];
    s.players[2].equipment.armor = makeCard('jd_bga', '八卦阵', 'spade', 2, { category: 'armor' });
    s.mainDeck.push(makeCard('jd_judge_red', '桃', 'heart', 4));
    const jd = makeCard('jd_card', '借刀杀人', 'club', 12, { category: 'trick' });
    s.players[0].mainHand = [jd, makeCard('jd_keep', '闪', 'club', 2)];

    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: jd.id, targetSeat: 1, sourceNodeId: atkNode, targetNodeId: defNode });
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, cardId: eSha.id, accept: false });
    expect(s.pendingPrompt).toBeNull();
    expect(s.board[defNode]?.id).toBe('jd_bg_def');
    expect(s.mainDiscard.some((c) => c.id === 'jd_judge_red')).toBe(true);
  });

  it('grants UNO stacks on CALL_UNO (usable as 桃/酒) and supports player-chosen fallen piece revival', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 606),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 606,
    });
    s.unoActiveColor = 'green';
    s.players.forEach((p) => { p.mainHand = []; p.isBot = false; });

    // 1. CALL_UNO grants +1 unoStack, cannot spam twice on same 1-card state
    s.players[0].mainHand = [makeCard('u_only', '闪', 'club', 2)];
    s = dispatchAction(s, { type: 'CALL_UNO', seat: 0 });
    expect(s.players[0].unoCalled).toBe(true);
    expect(s.players[0].unoStack).toBe(1);
    s = dispatchAction(s, { type: 'CALL_UNO', seat: 0 });
    expect(s.players[0].unoStack).toBe(1);

    // Gaining a card via 顺手牵羊 resets unoCalled; dropping back to 1 lets player earn a 2nd stack!
    s.players[1].mainHand = [makeCard('steal_me', '桃', 'heart', 4)];
    const sh = makeCard('u_sh', '顺手牵羊', 'spade', 3, { category: 'trick' });
    s.players[0].mainHand = [sh, makeCard('u_keep', '闪', 'diamond', 2)];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: sh.id, targetSeat: 1, targetZone: 'hand' });
    expect(s.players[0].unoCalled).toBe(false);
    s.players[0].mainHand = [makeCard('u_only2', '闪', 'club', 5)];
    s = dispatchAction(s, { type: 'CALL_UNO', seat: 0 });
    expect(s.players[0].unoStack).toBe(2);

    // 2. USE_UNO_STACK wine works normally and is blocked under 乐不思蜀
    s.players[0].leBuSiShuActive = true;
    expect(dispatchAction(s, { type: 'USE_UNO_STACK', seat: 0, effect: 'wine' })).toBe(s);
    s.players[0].leBuSiShuActive = false;
    s = dispatchAction(s, { type: 'USE_UNO_STACK', seat: 0, effect: 'wine' });
    expect(s.players[0].wineActive).toBe(true);
    expect(s.players[0].unoStack).toBe(1);

    // 3. USE_UNO_STACK peach with >=2 distinct revivable fallen pieces opens REVIVE_PIECE_PICK (choose bomb over commander!)
    const nonFlagIds = Object.entries(s.board)
      .filter(([, p]) => p && p.owner === 0 && p.kind !== 'flag' && p.kind !== 'mine')
      .slice(0, 2)
      .map(([id]) => id);
    s.board[nonFlagIds[0]] = null;
    s.board[nonFlagIds[1]] = null;
    s.players[0].fallenPieces = ['commander', 'bomb'];
    const beforeRevive = getSeatPieceCount(s.board, 0);
    s = dispatchAction(s, { type: 'USE_UNO_STACK', seat: 0, effect: 'peach' });
    expect(s.players[0].unoStack).toBe(0);
    expect(s.pendingPrompt?.kind).toBe('REVIVE_PIECE_PICK');
    if (s.pendingPrompt?.kind === 'REVIVE_PIECE_PICK') {
      expect(s.pendingPrompt.options).toEqual(['commander', 'bomb']);
    }
    s = dispatchAction(s, { type: 'PICK_REVIVE_PIECE', seat: 0, pieceKind: 'bomb' });
    expect(s.pendingPrompt?.kind).toBe('REVIVE_NODE_PICK');
    const campSlot = TOPOLOGY.campNodesBySeat[0].find((n) => n.kind === 'camp' && !s.board[n.id])!.id;
    // Out-of-territory center/enemy node MUST be rejected
    expect(dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: nodeId(8, 8) })).toBe(s);
    // Reviving directly into own empty 行营 camp IS allowed!
    s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: campSlot });
    expect(s.pendingPrompt).toBeNull();
    expect(s.board[campSlot]?.kind).toBe('bomb');
    expect(getSeatPieceCount(s.board, 0)).toBe(beforeRevive + 1);
    expect(s.players[0].fallenPieces).toEqual(['commander']);

    // 4. Single revivable kind still lets human pick placement node via REVIVE_NODE_PICK!
    const peach = makeCard('p_auto', '桃', 'heart', 7);
    s.players[0].mainHand = [peach, makeCard('p_keep', '闪', 'club', 8)];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: peach.id });
    expect(s.pendingPrompt?.kind).toBe('REVIVE_NODE_PICK');
    s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: nonFlagIds[0] });
    expect(s.pendingPrompt).toBeNull();
    expect(getSeatPieceCount(s.board, 0)).toBe(beforeRevive + 2);
    expect(s.players[0].fallenPieces).toEqual([]);

    // 5. 桃园结义 & losing 白银狮子 trigger REVIVE_PIECE_PICK -> REVIVE_NODE_PICK when >=2 distinct revivable pieces exist
    s.board[nonFlagIds[0]] = null;
    s.board[nonFlagIds[1]] = null;
    s.players[0].fallenPieces = ['corps', 'engineer'];
    const ty = makeCard('ty_1', '桃园结义', 'heart', 1, { category: 'trick' });
    s.players[0].mainHand = [ty, makeCard('ty_keep', '闪', 'club', 9)];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: ty.id });
    expect(s.pendingPrompt?.kind).toBe('REVIVE_PIECE_PICK');
    s = dispatchAction(s, { type: 'PICK_REVIVE_PIECE', seat: 0, pieceKind: 'engineer' });
    expect(s.pendingPrompt?.kind).toBe('REVIVE_NODE_PICK');
    s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: nonFlagIds[0] });
    expect(s.players[0].fallenPieces).toEqual(['corps']);

    s.players[0].fallenPieces = ['corps', 'platoon'];
    s.players[0].equipment.armor = makeCard('bs_old', '白银狮子', 'club', 1, { category: 'armor' });
    const newArmor = makeCard('tj_new', '藤甲', 'spade', 2, { category: 'armor' });
    s.players[0].mainHand = [newArmor, makeCard('ar_keep', '闪', 'club', 3)];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: newArmor.id });
    expect(s.pendingPrompt?.kind).toBe('REVIVE_PIECE_PICK');
    s = dispatchAction(s, { type: 'PICK_REVIVE_PIECE', seat: 0, pieceKind: 'platoon' });
    expect(s.pendingPrompt?.kind).toBe('REVIVE_NODE_PICK');
    s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: nonFlagIds[1] });
    expect(s.players[0].fallenPieces).toEqual(['corps']);

    // 6. When ALL 30 own-territory nodes are occupied, revival is completely blocked!
    s.players[0].fallenPieces = ['commander'];
    for (const n of TOPOLOGY.campNodesBySeat[0]) {
      if (!s.board[n.id]) s.board[n.id] = { id: `fill_${n.id}`, owner: 0, kind: 'engineer', revealed: true };
    }
    expect(getReviveEligibleNodeIds(s.board, 0)).toEqual([]);
    expect(getRevivablePieceKinds(s, 0)).toEqual([]);
    const blockedPeach = makeCard('p_blocked', '桃', 'heart', 9);
    s.players[0].mainHand = [blockedPeach];
    expect(dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: blockedPeach.id })).toBe(s);
  });
});

describe('Flag Dying Rescue (濒死求桃/酒) & Mahjong 碰/杠/杠上开花 Fixes', () => {
  it('supports FLAG_DYING_RESCUE: self can use 酒/桃, teammate can ONLY use 桃, saving destroys flag-capturing piece or intercepts missile', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 701),
      southDingque: 'wan',
      firstSeat: 1,
      seed: 701,
    });
    s.unoActiveColor = 'green';
    s.players.forEach((p) => { p.mainHand = []; p.isBot = false; });

    // Place South's flag at HQ (16,7) and East's commander right beside it at (15,7)
    const flagId = nodeId(16, 7);
    const atkId = nodeId(15, 7);
    s.board[flagId] = { id: 's0_flag', owner: 0, kind: 'flag', revealed: false };
    s.board[atkId] = { id: 'e1_cmd', owner: 1, kind: 'commander', revealed: true };
    const eSha = makeCard('f_sha', '杀', 'heart', 7);
    const eKeep = makeCard('f_keep', '闪', 'club', 2);
    const sWine = makeCard('s_wine', '酒', 'spade', 3);
    const sKeep = makeCard('s_keep', '闪', 'diamond', 2);
    const nWine = makeCard('n_wine', '酒', 'club', 9);
    const nPeach = makeCard('n_peach', '桃', 'heart', 4);
    const nKeep = makeCard('n_keep', '闪', 'spade', 2);
    s.players[1].mainHand = [eSha, eKeep];
    s.players[0].mainHand = [sWine, sKeep];
    s.players[2].mainHand = [nWine, nPeach, nKeep];

    // 1. East attacks South's flag -> South declines 闪 -> enters FLAG_DYING_RESCUE [0, 2]
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 1, fromId: atkId, toId: flagId, shaCardId: eSha.id });
    expect(s.pendingPrompt?.kind).toBe('SGS_RESPONSE');
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    expect(s.pendingPrompt?.kind).toBe('FLAG_DYING_RESCUE');
    if (s.pendingPrompt?.kind === 'FLAG_DYING_RESCUE') {
      expect(s.pendingPrompt.queue).toEqual([0, 2]);
    }
    // South passes to teammate (Seat 2)
    s = dispatchAction(s, { type: 'RESPOND_FLAG_DYING', seat: 0, save: false });
    expect(s.pendingPrompt?.kind).toBe('FLAG_DYING_RESCUE');
    // Teammate attempting to use 【酒】 MUST be rejected!
    expect(dispatchAction(s, { type: 'RESPOND_FLAG_DYING', seat: 2, save: true, cardId: nWine.id })).toBe(s);
    // Teammate saves with 【桃】 -> South's flag survives AND East's flag-capturing commander is destroyed!
    s = dispatchAction(s, { type: 'RESPOND_FLAG_DYING', seat: 2, save: true, cardId: nPeach.id });
    expect(s.pendingPrompt).toBeNull();
    expect(s.board[flagId]?.id).toBe('s0_flag');
    expect(s.board[atkId]).toBeNull();
    expect(s.players[0].eliminated).toBe(false);

    // 2. Self saves own dying flag with 【酒】 -> flag survives AND enemy capturer destroyed!
    s.currentSeat = 1;
    s.turnPhase = 'action';
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    s.board[atkId] = { id: 'e1_corps', owner: 1, kind: 'corps', revealed: true };
    const eSha2 = makeCard('f_sha2', '杀', 'heart', 8);
    s.players[1].mainHand = [eSha2, eKeep];
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 1, fromId: atkId, toId: flagId, shaCardId: eSha2.id });
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    expect(s.pendingPrompt?.kind).toBe('FLAG_DYING_RESCUE');
    s = dispatchAction(s, { type: 'RESPOND_FLAG_DYING', seat: 0, save: true, cardId: sWine.id });
    expect(s.board[flagId]?.id).toBe('s0_flag');
    expect(s.board[atkId]).toBeNull();

    // 3. Missiles CANNOT target flags (even revealed) or pieces inside camps!
    const southCampId = TOPOLOGY.campNodesBySeat[0].find((n) => n.kind === 'camp')!.id;
    s.board[southCampId] = { id: 's0_camp_safe', owner: 0, kind: 'platoon', revealed: true };
    s.pendingPrompt = { kind: 'MISSILE_TARGET', queue: [1], sourceReason: '血流胡牌' };
    const missileTargets = getMissileEligibleTargets(s.board, 1);
    expect(missileTargets).not.toContain(flagId);
    expect(missileTargets).not.toContain(southCampId);
    expect(dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 1, targetNodeId: flagId })).toBe(s);
    expect(dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 1, targetNodeId: southCampId })).toBe(s);
    expect(s.pendingPrompt?.kind).toBe('MISSILE_TARGET');
    s.pendingPrompt = null;

    // 4. Declining FLAG_DYING_RESCUE from an adjacent enemy chess attack eliminates Seat 0 and clears flag!
    s.currentSeat = 1;
    s.turnPhase = 'action';
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    s.board[atkId] = { id: 'e1_final', owner: 1, kind: 'corps', revealed: true };
    const eSha3 = makeCard('f_sha3', '杀', 'heart', 9);
    s.players[1].mainHand = [eSha3, eKeep];
    s.players[0].mainHand = [makeCard('s_p_decl', '桃', 'heart', 7), sKeep];
    s.players[2].mainHand = [];
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 1, fromId: atkId, toId: flagId, shaCardId: eSha3.id });
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    expect(s.pendingPrompt?.kind).toBe('FLAG_DYING_RESCUE');
    s = dispatchAction(s, { type: 'RESPOND_FLAG_DYING', seat: 0, save: false });
    expect(s.players[0].eliminated).toBe(true);
    expect(s.board[flagId]?.owner).toBe(1);
    expect(s.board[flagId]?.id).toBe('e1_final');
  });

  it('handles 明杠 replacement draw + 杠上开花, 碰 discard claiming, and 自摸 removing exact lastDrawnMahjongTileId', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 702),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 702,
    });
    s.players.forEach((p) => { p.dingque = 'wan'; p.hasHu = false; });

    // 1. 明杠 draws 1 replacement tile -> enters MAHJONG_GANG_DISCARD -> supports 杠上开花!
    s.players[0].mahjongHand = [
      makeTile('g_d1', 'tong', 5),
      makeTile('g_k1', 'tiao', 9),
    ];
    s.players[1].mahjongHand = [
      makeTile('mg1', 'tong', 5), makeTile('mg2', 'tong', 5), makeTile('mg3', 'tong', 5),
      makeTile('mg4', 'tiao', 1), makeTile('mg5', 'tiao', 1), makeTile('mg6', 'tiao', 1),
      makeTile('mg7', 'tiao', 2), makeTile('mg8', 'tiao', 2), makeTile('mg9', 'tiao', 2),
      makeTile('mg10', 'tiao', 3), makeTile('mg11', 'tiao', 3), makeTile('mg12', 'tiao', 3),
      makeTile('mg13', 'tiao', 4),
    ];
    s.players[2].mahjongHand = [makeTile('p2_x', 'wan', 2)];
    s.players[3].mahjongHand = [makeTile('p3_x', 'wan', 3)];
    s.mahjongWall.push(makeTile('gk_draw', 'tiao', 4)); // completes 杠上开花!
    s.turnFlags.movedPiece = true;
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    if (s.pendingPrompt?.kind === 'DISCARD_HAND') {
      const ids = s.players[0].mainHand.slice(-s.pendingPrompt.requiredCount).map((c) => c.id);
      s = dispatchAction(s, { type: 'DISCARD_MAIN_CARDS', seat: 0, cardIds: ids });
    }
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: 'g_d1' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_CLAIM');
    s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: 1, decision: 'gang' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_GANG_DISCARD');
    expect(s.players[1].mahjongHand.length).toBe(11); // 13 - 3 + 1 = 11 (3k+2)
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 1, action: 'zimo_hu' });
    expect(s.players[1].huCount).toBe(1);
    expect(s.players[1].mahjongHand.length).toBe(10); // exact drawn tile 'gk_draw' removed -> 3k+1 preserved!
    expect(s.players[1].mahjongHand.some((t) => t.id === 'gk_draw')).toBe(false);
    expect(s.logs.some((l) => l.text.includes('杠上开花'))).toBe(true);
    s.pendingPrompt = null;

    // 2. 碰 discard routes through handleMahjongDiscarded so another seat can claim it!
    s.currentSeat = 0;
    s.turnPhase = 'end_mahjong';
    s.turnFlags.discardedMahjong = false;
    s.players[1].hasHu = false; // reset after sub-test 1 Hu so Seat 1 can Peng
    s.players[0].mahjongHand = [makeTile('pg_src', 'tong', 2), makeTile('pg_keep', 'tiao', 9)];
    s.players[1].mahjongHand = [
      makeTile('pg1', 'tong', 2), makeTile('pg2', 'tong', 2),
      makeTile('pg_out', 'tiao', 7),
    ];
    s.players[2].mahjongHand = [makeTile('p2a', 'tiao', 7), makeTile('p2b', 'tiao', 7), makeTile('p2c', 'wan', 5)];
    s.players[3].mahjongHand = [makeTile('p3k', 'wan', 9)];
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: 'pg_src' });
    s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: 1, decision: 'peng' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_PENG_DISCARD');
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 1, tileId: 'pg_out' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_CLAIM');
    if (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      expect(s.pendingPrompt.options.some((o) => o.seat === 2 && o.canPeng)).toBe(true);
    }

    // 3. 自摸胡 removes exact lastDrawnMahjongTileId (NOT .pop() highest tile!)
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.players[0].mahjongMelds = [];
    s.players[0].mahjongHand = [
      makeTile('zm_draw', 'tiao', 1), // lower value, MUST be the one removed!
      makeTile('zm2', 'tiao', 2), makeTile('zm3', 'tiao', 2), makeTile('zm4', 'tiao', 2),
      makeTile('zm5', 'tiao', 3), makeTile('zm6', 'tiao', 3), makeTile('zm7', 'tiao', 3),
      makeTile('zm8', 'tiao', 4), makeTile('zm9', 'tiao', 4), makeTile('zm10', 'tiao', 4),
      makeTile('zm11', 'tiao', 5), makeTile('zm12', 'tiao', 5), makeTile('zm13', 'tiao', 5),
      makeTile('zm14', 'tiao', 1),
    ];
    s.players[0].lastDrawnMahjongTileId = 'zm_draw';
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.players[0].mahjongHand.some((t) => t.id === 'zm_draw')).toBe(false);
    expect(s.players[0].mahjongHand.some((t) => t.id === 'zm14')).toBe(true);
    expect(s.players[0].mahjongHand.length).toBe(13);
  });

  it('requires manual card selection during discard phase (DISCARD_HAND / DISCARD_MAIN_CARDS) without random dropping', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 709),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 709,
    });
    const keep1 = makeCard('dh_k1', '桃', 'heart', 4);
    const keep2 = makeCard('dh_k2', '闪', 'diamond', 2);
    const keep3 = makeCard('dh_k3', '无懈可击', 'spade', 11, { category: 'trick' });
    const keep4 = makeCard('dh_k4', '杀', 'heart', 7);
    const keep5 = makeCard('dh_k5', '闪', 'club', 2);
    const keep6 = makeCard('dh_k6', '桃', 'diamond', 6);
    const keep7 = makeCard('dh_k7', '酒', 'spade', 3);
    const keep8 = makeCard('dh_k8', '杀', 'diamond', 9);
    const drop1 = makeCard('dh_d1', '扑克', 'club', 3, { category: 'poker' });
    const drop2 = makeCard('dh_d2', '扑克', 'diamond', 4, { category: 'poker' });
    s.players[0].mainHand = [keep1, drop1, keep2, drop2, keep3, keep4, keep5, keep6, keep7, keep8];
    s.turnFlags.movedPiece = true;

    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.pendingPrompt?.kind).toBe('DISCARD_HAND');
    if (s.pendingPrompt?.kind === 'DISCARD_HAND') {
      expect(s.pendingPrompt.requiredCount).toBe(2);
    }
    // Wrong count strictly rejected
    expect(dispatchAction(s, { type: 'DISCARD_MAIN_CARDS', seat: 0, cardIds: [drop1.id] })).toBe(s);
    // Exact chosen cards discarded, all kept cards preserved verbatim!
    s = dispatchAction(s, { type: 'DISCARD_MAIN_CARDS', seat: 0, cardIds: [drop1.id, drop2.id] });
    expect(s.pendingPrompt).toBeNull();
    expect(s.turnPhase).toBe('end_mahjong');
    expect(s.players[0].mainHand.map((c) => c.id)).toEqual([
      keep1.id, keep2.id, keep3.id, keep4.id, keep5.id, keep6.id, keep7.id, keep8.id,
    ]);
    expect(s.mainDiscard.some((c) => c.id === drop1.id)).toBe(true);
    expect(s.mainDiscard.some((c) => c.id === drop2.id)).toBe(true);

    // Emptying hand triggers UNO burst WITHOUT auto-drawing 4 cards (no infinite draw loop!)
    s.turnPhase = 'action';
    s.unoActiveColor = 'red';
    const lastUno = makeCard('u_last_4p', 'UNO数字5', 'uno', 5, { unoColor: 'red', unoNumber: 5 });
    s.players[0].mainHand = [lastUno];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: lastUno.id });
    expect(s.players[0].mainHand.length).toBe(0);
    expect(s.players[0].unoCalled).toBe(false);
  });
});

describe('Headless 4-Bot Stress Simulation', () => {
  it('runs smoothly without deadlocks with generals ON and OFF', () => {
    for (const enableGenerals of [true, false]) {
      let s = createInitialState({
        enableGenerals,
        playerGeneral: 'zhangfei',
        southFormation: generatePresetFormation(0, 'balanced', 123),
        southDingque: 'wan',
        seed: enableGenerals ? 2026 : 3030,
      });
      for (const p of s.players) p.isBot = true;

      let steps = 0;
      const maxSteps = 650;
      while (s.phase === 'playing' && s.turn < 65 && steps < maxSteps) {
        const action = computeBotAction(s);
        expect(action).not.toBeNull();
        const next = dispatchAction(s, action!);
        expect(next).not.toBe(s);
        s = next;
        steps++;
      }
      expect(steps).toBeGreaterThan(60);
      expect(s.turn).toBeGreaterThan(10);
      expect(s.logs.length).toBeGreaterThan(20);
    }
  });
});

describe('Phase 1 Mechanics: Free 【杀】, 司马懿【鬼才】, UNO Hand Limit & Draw-Phase 【突袭】', () => {
  it('consumes base move quota on 1 free 【杀】 with no phantom extra move left after attacking', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 601),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 601,
    });
    s.players.forEach((p) => { p.mainHand = []; p.isBot = true; });
    const fromId = nodeId(11, 8);
    const toId = nodeId(10, 8);
    const emptyId = nodeId(10, 6);
    s.board[fromId] = { id: 'f_cmd', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'f_en', owner: 1, kind: 'platoon', revealed: true };
    s.board[emptyId] = null;

    expect(getRemainingChessMoves(s, 0)).toBe(1);
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId });
    expect(s.board[toId]?.id).toBe('f_cmd');
    expect(getRemainingChessMoves(s, 0)).toBe(0);
    expect(s.turnFlags.playedShaCount).toBe(1);
    expect(dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: nodeId(11, 6), toId: emptyId })).toBe(s);
  });

  it('triggers SIMAYI_GUICAI on delay/bagua judge and accepts Poker cards', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'simayi',
      southFormation: generatePresetFormation(0, 'balanced', 602),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 602,
    });
    s.players.forEach((p) => { p.mainHand = []; p.isBot = false; });
    s.players[1].equipment.armor = makeCard('sm_bg', '八卦阵', 'spade', 2, { category: 'armor' });
    const pokerRed = makeCard('sm_pk', '♥5', 'heart', 5, { category: 'poker' });
    s.players[0].mainHand = [pokerRed];
    s.mainDeck.push(makeCard('sm_blk', '杀', 'spade', 9));

    const fromId = nodeId(11, 8);
    const toId = nodeId(10, 8);
    s.board[fromId] = { id: 'sm_atk', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'sm_def', owner: 1, kind: 'platoon', revealed: true };

    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId });
    expect(s.pendingPrompt?.kind).toBe('SIMAYI_GUICAI');
    s = dispatchAction(s, { type: 'RESPOND_GUICAI', seat: 0, cardId: pokerRed.id });
    expect(s.lastJudge).not.toBeNull();
    expect(s.lastJudge?.replacedCard?.id).toBe(pokerRed.id);
    expect(s.lastJudge?.hit).toBe(true);
    expect(s.board[toId]?.id).toBe('sm_def'); // Replaced black with red poker -> dodged!
  });

  it('adds +1 effective hand limit per UNO stack during END_TURN discard check', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'guanyu', // base handLimit = 2×4 = 8
      southFormation: generatePresetFormation(0, 'balanced', 603),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 603,
    });
    s.players[0].isBot = false;
    s.players[0].unoStack = 2;
    expect(getEffectiveHandLimit(s.players[0])).toBe(10);

    s.players[0].mainHand = Array.from({ length: 10 }, (_, i) => makeCard(`u_${i}`, '闪', 'heart', (i % 10) + 2));
    s.turnFlags.movedPiece = true;
    s.turnFlags.baseMovesUsed = 1;
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.pendingPrompt).toBeNull();
    expect(s.turnPhase).toBe('end_mahjong');
  });

  it('triggers draw-phase TUXI_CHOICE for 张辽 and adjusts draw count by stolen targets', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangliao',
      southFormation: generatePresetFormation(0, 'balanced', 604),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 604,
    });
    expect(s.pendingPrompt?.kind).toBe('TUXI_CHOICE');
    const handBefore = s.players[0].mainHand.length;
    const e1Before = s.players[1].mainHand.length;
    const e3Before = s.players[3].mainHand.length;
    s = dispatchAction(s, { type: 'RESPOND_TUXI', seat: 0, targetSeats: [1, 3] });
    expect(s.pendingPrompt).toBeNull();
    expect(s.players[1].mainHand.length).toBe(e1Before - 1);
    expect(s.players[3].mainHand.length).toBe(e3Before - 1);
    // Stole 2 + drew 2 = +4 total cards!
    expect(s.players[0].mainHand.length).toBe(handBefore + 4);
  });
});

describe('Player-Chosen Card Selections & Non-Random Effects (4P)', () => {
  it('opens TRICK_ZONE_PICK for human even with hand-only target and steals exact handIndex', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 701),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 701,
    });
    const sh = makeCard('sh_exact', '顺手牵羊', 'spade', 3, { category: 'trick' });
    const c0 = makeCard('opp_0', '杀', 'spade', 7);
    const c1 = makeCard('opp_1', '桃', 'heart', 4);
    const c2 = makeCard('opp_2', '闪', 'diamond', 2);
    s.players[0].isBot = false;
    s.players[0].mainHand = [sh];
    s.players[1].mainHand = [c0, c1, c2];
    s.players[1].equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null };
    s.players[1].delayTricks = [];

    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: sh.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('TRICK_ZONE_PICK');
    s = dispatchAction(s, { type: 'PICK_TRICK_ZONE', seat: 0, zone: 'hand', handIndex: 1 });
    expect(s.pendingPrompt).toBeNull();
    expect(s.players[0].mainHand.some((c) => c.id === 'opp_1')).toBe(true);
    expect(s.players[1].mainHand.map((c) => c.id)).toEqual(['opp_0', 'opp_2']);
  });

  it('prompts human 火攻 defender with HUOGONG_SHOW to choose exact card to reveal', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 702),
      southDingque: 'wan',
      firstSeat: 1,
      seed: 702,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = true;
    const hg = makeCard('hg_show', '火攻', 'heart', 3, { category: 'trick' });
    const keepClub = makeCard('d_club', '杀', 'club', 8);
    const showSpade = makeCard('d_spade', '闪', 'spade', 2);
    s.players[1].mainHand = [hg];
    s.players[0].mainHand = [keepClub, showSpade];

    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 1, cardId: hg.id, targetSeat: 0 });
    if (s.pendingPrompt?.kind === 'SGS_TRICK_REVERSE') {
      s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: s.pendingPrompt.targetSeat });
    }
    expect(s.pendingPrompt?.kind).toBe('HUOGONG_SHOW');
    s = dispatchAction(s, { type: 'SHOW_HUOGONG_CARD', seat: 0, cardId: 'd_spade' });
    expect(s.pendingPrompt?.kind).toBe('HUOGONG_DISCARD');
    if (s.pendingPrompt?.kind === 'HUOGONG_DISCARD') {
      expect(s.pendingPrompt.shownCard.id).toBe('d_spade');
    }
  });

  it('opens SCOUT_PIECE_PICK for human DDZ pair_straight and reveals chosen enemy pieces', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 703),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 703,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = true;
    s.players[2].isBot = true;
    s.players[3].isBot = true;
    const comboCards = [
      makeCard('ps1', '扑克', 'spade', 3, { category: 'poker' }),
      makeCard('ps2', '扑克', 'heart', 3, { category: 'poker' }),
      makeCard('ps3', '扑克', 'spade', 4, { category: 'poker' }),
      makeCard('ps4', '扑克', 'heart', 4, { category: 'poker' }),
      makeCard('ps5', '扑克', 'spade', 5, { category: 'poker' }),
      makeCard('ps6', '扑克', 'heart', 5, { category: 'poker' }),
    ];
    s.players[0].mainHand = comboCards;
    s.players[1].mainHand = [];
    s.players[2].mainHand = [];
    s.players[3].mainHand = [];

    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: comboCards.map((c) => c.id) });
    while (s.pendingPrompt?.kind === 'DDZ_CHAIN') {
      s = dispatchAction(s, { type: 'PASS_DDZ', seat: s.pendingPrompt.chain.pendingSeat });
    }
    expect(s.pendingPrompt?.kind).toBe('SCOUT_PIECE_PICK');
    const enemyHidden = getScoutEligibleNodeIds(s.board, 0).slice(0, 2);
    const eastHqs = TOPOLOGY.campNodesBySeat[1].filter((n) => n.kind === 'hq').map((n) => n.id);
    expect(eastHqs.length).toBe(2);
    for (const hqId of eastHqs) {
      expect(getScoutEligibleNodeIds(s.board, 0)).not.toContain(hqId);
    }
    s = dispatchAction(s, { type: 'PICK_SCOUT_PIECE', seat: 0, targetNodeId: enemyHidden[0] });
    expect(s.board[enemyHidden[0]]?.revealed).toBe(true);
    expect(s.pendingPrompt?.kind).toBe('SCOUT_PIECE_PICK');
    s = dispatchAction(s, { type: 'PICK_SCOUT_PIECE', seat: 0, targetNodeId: enemyHidden[1] });
    expect(s.board[enemyHidden[1]]?.revealed).toBe(true);
    expect(s.pendingPrompt).toBeNull();
  });

  it('tracks takenLog in WUGU_PICK and supports exact handIndices in 张辽【突袭】', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangliao',
      southFormation: generatePresetFormation(0, 'balanced', 704),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 704,
    });
    expect(s.pendingPrompt?.kind).toBe('TUXI_CHOICE');
    const targetCard1 = s.players[1].mainHand[1];
    const targetCard3 = s.players[3].mainHand[0];
    s = dispatchAction(s, {
      type: 'RESPOND_TUXI',
      seat: 0,
      targetSeats: [1, 3],
      handIndices: { 1: 1, 3: 0 },
    });
    expect(s.players[0].mainHand.some((c) => c.id === targetCard1.id)).toBe(true);
    expect(s.players[0].mainHand.some((c) => c.id === targetCard3.id)).toBe(true);

    // 五谷丰登 takenLog tracks each pick
    const wg = makeCard('wg_log', '五谷丰登', 'heart', 3, { category: 'trick' });
    s.players[0].mainHand.push(wg);
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: wg.id });
    if (s.pendingPrompt?.kind === 'WUGU_PICK') {
      const firstId = s.pendingPrompt.cards[0].id;
      s = dispatchAction(s, { type: 'PICK_WUGU_CARD', seat: 0, cardId: firstId });
      expect(s.pendingPrompt?.kind).toBe('WUGU_PICK');
      if (s.pendingPrompt?.kind === 'WUGU_PICK') {
        expect(s.pendingPrompt.takenLog?.length).toBe(1);
        expect(s.pendingPrompt.takenLog?.[0].seat).toBe(0);
      }
    }
  });
});

describe('4P Synchronized Opening Dice & Perspective Labels', () => {
  it('enforces turn-by-turn ROLL_OPENING_DICE for 4 seats and advances on CONFIRM_OPENING_DICE', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 850),
      southDingque: 'wan',
      deferFirstTurn: true,
      seed: 850,
    });
    expect(s.turn).toBe(0);
    expect(s.openingDiceSession?.contenders).toEqual([0, 1, 2, 3]);

    // Out-of-turn roll rejected
    const before = s;
    s = dispatchAction(s, { type: 'ROLL_OPENING_DICE', seat: 2 });
    expect(s).toBe(before);

    let guard = 0;
    while (s.openingDiceSession && s.openingDiceSession.winnerSeat === null && guard++ < 40) {
      const active = s.openingDiceSession.contenders[s.openingDiceSession.queueIdx];
      s = dispatchAction(s, { type: 'ROLL_OPENING_DICE', seat: active, power: 0.65 });
    }
    expect(s.openingDiceSession?.winnerSeat).not.toBeNull();
    const winner = s.openingDiceSession!.winnerSeat!;
    s = dispatchAction(s, { type: 'CONFIRM_OPENING_DICE', seat: winner });
    expect(s.openingDiceSession).toBeNull();
    expect(s.turn).toBe(1);
    expect(s.currentSeat).toBe(winner);
  });

  it('formats 4P seat labels accurately from any perspective', () => {
    expect(formatSeatLabel(2, 0, false, '小北')).toBe('北军·小北（队友）');
    expect(formatSeatLabel(0, 2, false, '小南')).toBe('南军·小南（队友）');
    expect(formatSeatLabel(1, 0, true, 'AI 东军')).toBe('东军（AI）');
    expect(formatSeatLabel(3, 3, false, '阿西')).toBe('西军·阿西（我方）');
  });

  it('launches disjoint synchronized OpeningGeneralSession after dice for 4 humans', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangfei',
      southFormation: generatePresetFormation(0, 'balanced', 855),
      southDingque: 'wan',
      seatBots: [false, false, false, false],
      deferFirstTurn: true,
      seed: 855,
    });
    let guard = 0;
    while (s.openingDiceSession && s.openingDiceSession.winnerSeat === null && guard++ < 40) {
      const active = s.openingDiceSession.contenders[s.openingDiceSession.queueIdx];
      s = dispatchAction(s, { type: 'ROLL_OPENING_DICE', seat: active });
    }
    const winner = s.openingDiceSession!.winnerSeat!;
    s = dispatchAction(s, { type: 'CONFIRM_OPENING_DICE', seat: winner });
    expect(s.turn).toBe(0);
    expect(s.openingGeneralSession).toBeTruthy();
    const seen = new Set<string>();
    for (const seat of [0, 1, 2, 3] as const) {
      const pool = s.openingGeneralSession!.candidates[seat]!;
      expect(pool.length).toBeGreaterThanOrEqual(2);
      for (const g of pool) {
        expect(seen.has(g)).toBe(false);
        seen.add(g);
      }
      if (seat > 0) {
        // Attempt to pick a general already locked by seat 0 -> strictly rejected!
        const dupAttempt = dispatchAction(s, { type: 'PICK_OPENING_GENERAL', seat, generalId: s.players[0].generalId });
        expect(dupAttempt).toBe(s);
      }
      s = dispatchAction(s, { type: 'PICK_OPENING_GENERAL', seat, generalId: pool[0] });
    }
    expect(s.openingGeneralSession).toBeNull();
    expect(s.turn).toBe(1);
    expect(s.currentSeat).toBe(winner);
    expect(new Set(s.players.map((p) => p.generalId)).size).toBe(4);
  });

  it('discards & exposes winning tile on Hu, redraws on moqie Hu, and tracks isManaged on TOGGLE_SEAT_BOT', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 899),
      southDingque: 'tong',
      firstSeat: 0,
      seed: 899,
    });
    const makeWinningHand14 = (prefix: string) => [
      { id: `${prefix}_1`, suit: 'wan' as const, value: 1 as const },
      { id: `${prefix}_2`, suit: 'wan' as const, value: 1 as const },
      { id: `${prefix}_3`, suit: 'wan' as const, value: 1 as const },
      { id: `${prefix}_4`, suit: 'wan' as const, value: 2 as const },
      { id: `${prefix}_5`, suit: 'wan' as const, value: 2 as const },
      { id: `${prefix}_6`, suit: 'wan' as const, value: 2 as const },
      { id: `${prefix}_7`, suit: 'wan' as const, value: 3 as const },
      { id: `${prefix}_8`, suit: 'wan' as const, value: 3 as const },
      { id: `${prefix}_9`, suit: 'wan' as const, value: 3 as const },
      { id: `${prefix}_10`, suit: 'tiao' as const, value: 4 as const },
      { id: `${prefix}_11`, suit: 'tiao' as const, value: 4 as const },
      { id: `${prefix}_12`, suit: 'tiao' as const, value: 4 as const },
      { id: `${prefix}_13`, suit: 'tiao' as const, value: 9 as const },
      { id: `${prefix}_win`, suit: 'tiao' as const, value: 9 as const },
    ];
    // 1. Regular zimo Hu -> discards & exposes winning tile and marks discardedMahjong
    s.players[0].mahjongHand = makeWinningHand14('z1');
    s.players[0].lastDrawnMahjongTileId = 'z1_win';
    s.players[0].huTiles = [];
    s.turnPhase = 'action';
    s.turnFlags.discardedMahjong = false;
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.players[0].huTiles?.some((t) => t.id === 'z1_win')).toBe(true);
    expect(s.players[0].mahjongRiver.some((t) => t.id === 'z1_win')).toBe(true);
    expect(s.turnFlags.discardedMahjong).toBe(true);
    expect(s.players[0].mahjongHand.length).toBe(13);

    // 2. Moqie zimo Hu -> discards & exposes winning tile AND immediately redraws 1 tile (stays 14!)
    s.pendingPrompt = { kind: 'MAHJONG_MOQIE_DISCARD', seat: 0 };
    s.players[0].mahjongHand = makeWinningHand14('z2');
    s.players[0].lastDrawnMahjongTileId = 'z2_win';
    s.turnFlags.discardedMahjong = false;
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.players[0].huTiles?.some((t) => t.id === 'z2_win')).toBe(true);
    expect(s.players[0].mahjongRiver.some((t) => t.id === 'z2_win')).toBe(true);
    expect(s.players[0].mahjongHand.length).toBe(14);
    expect(s.turnFlags.discardedMahjong).toBe(false);

    // 3. Per-player TOGGLE_SEAT_BOT sets both isBot and isManaged
    s = dispatchAction(s, { type: 'TOGGLE_SEAT_BOT', seat: 0, isBot: true });
    expect(s.players[0].isBot).toBe(true);
    expect(s.players[0].isManaged).toBe(true);
    s = dispatchAction(s, { type: 'TOGGLE_SEAT_BOT', seat: 0, isBot: false });
    expect(s.players[0].isBot).toBe(false);
    expect(s.players[0].isManaged).toBe(false);
  });

  it('grants +1 unoStack when clearing the last UNO card from hand (and ignores non-UNO cards)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 901),
      southDingque: 'tong',
      firstSeat: 0,
      seed: 901,
    });
    s.turnPhase = 'action';
    s.unoTopCard = makeCard('u_top', '红 5', 'heart', 5, { category: 'uno', unoColor: 'red', unoNumber: 5 });
    s.unoActiveColor = 'red';
    const u1 = makeCard('u_1', '红 6', 'heart', 6, { category: 'uno', unoColor: 'red', unoNumber: 6 });
    const u2 = makeCard('u_2', '红 7', 'heart', 7, { category: 'uno', unoColor: 'red', unoNumber: 7 });
    const sgsNum = makeCard('s_n', '杀', 'heart', 7, { category: 'basic', unoColor: 'red' });
    s.players[0].mainHand = [u1, u2, sgsNum];
    s.players[0].unoStack = 0;

    // Playing first UNO card leaves u2 -> no stack yet
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: u1.id });
    expect(s.players[0].unoStack).toBe(0);

    // Playing non-UNO card leaves u2 -> no stack yet
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: sgsNum.id });
    expect(s.players[0].unoStack).toBe(0);

    // Playing the last UNO card -> +1 unoStack!
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: u2.id });
    expect(s.players[0].unoStack).toBe(1);

    // Playing a non-UNO number card with 0 UNO cards in hand must NOT farm extra stacks
    const sgsOnly = makeCard('s_only', '闪', 'heart', 7, { category: 'basic', unoColor: 'red' });
    s.players[0].mainHand = [sgsOnly];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: sgsOnly.id });
    expect(s.players[0].unoStack).toBe(1);

    // Clearing last UNO card via +2 when drawn cards contain NO UNO card -> +1 unoStack
    s.mainDeck.push(
      makeCard('d_a', '杀', 'club', 8, { category: 'basic' }),
      makeCard('d_b', '闪', 'diamond', 2, { category: 'basic' })
    );
    const uPlus2 = makeCard('u_p2', '红 +2', 'heart', 0, { category: 'uno', unoColor: 'red', unoAction: 'draw2' });
    s.players[0].mainHand = [uPlus2];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: uPlus2.id });
    expect(s.players[0].unoStack).toBe(2);

    // Clearing last UNO card via +2 when a drawn card IS a UNO card -> must NOT grant stack yet
    const uDrawn = makeCard('u_dr', '蓝 3', 'spade', 3, { category: 'uno', unoColor: 'blue', unoNumber: 3 });
    s.mainDeck.push(makeCard('d_c', '桃', 'heart', 3, { category: 'basic' }), uDrawn);
    const uPlus2b = makeCard('u_p2b', '红 +2', 'heart', 0, { category: 'uno', unoColor: 'red', unoAction: 'draw2' });
    s.players[0].mainHand = [uPlus2b];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: uPlus2b.id });
    expect(s.players[0].unoStack).toBe(2);
  });

  it('allows any player to pause and resume the game, blocking gameplay actions while paused', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 905),
      southDingque: 'tong',
      firstSeat: 0,
      seed: 905,
    });
    // Seat 1 pauses
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 1, paused: true });
    expect(s.pausedBy?.seat).toBe(1);

    // Regular action is blocked while paused
    const blocked = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(blocked).toBe(s);

    // Seat 0 (different player!) can resume
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 0, paused: false });
    expect(s.pausedBy).toBeNull();

    // Seat 2 can pause and Seat 3 can resume
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 2, paused: true });
    expect(s.pausedBy?.seat).toBe(2);
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 3, paused: false });
    expect(s.pausedBy).toBeNull();
  });

  it('triggers 流局 full re-deal and resets mahjongDrawCount when wall is exhausted (4P)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 906),
      southDingque: 'tong',
      firstSeat: 0,
      seed: 906,
    });
    expect(s.mahjongRound).toBe(1);
    s.players[0].mahjongMelds = [{ type: 'peng', tiles: [makeTile('mp1', 'wan', 1), makeTile('mp2', 'wan', 1), makeTile('mp3', 'wan', 1)] }];
    s.players[0].mahjongRiver = [makeTile('mr1', 'wan', 2)];
    s.players[0].huTiles = [makeTile('mh1', 'wan', 3)];
    s.players[0].hasHu = true;
    s.players[0].huCount = 1;
    s.mahjongWall = [];
    s.mahjongDrawCount = 55;

    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s.players[0].mainHand = [];
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: s.players[0].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const seat = s.pendingPrompt.options.find((o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat, decision: 'pass' });
    }
    expect(s.mahjongRound).toBe(2);
    expect(s.mahjongDrawCount).toBe(1);
    expect(s.mahjongWall.length).toBe(108 - 13 * 4 - 1);
    expect(s.players[1].mahjongHand.length).toBe(14);
    expect(s.players[0].mahjongHand.length).toBe(13);
    expect(s.players[2].mahjongHand.length).toBe(13);
    expect(s.players[3].mahjongHand.length).toBe(13);
    expect(s.players[0].mahjongMelds).toEqual([]);
    expect(s.players[0].mahjongRiver).toEqual([]);
    expect(s.players[0].huTiles).toEqual([]);
    expect(s.players[0].hasHu).toBe(false);
    expect(s.players[0].huCount).toBe(1);
  });

  it('implements 曹操【奸雄】: takes damaging card (南蛮/杀) and gains extra 杀 on cardless free 杀 (4P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'caocao',
      seatGenerals: { 0: 'caocao', 1: 'guanyu', 2: 'liubei', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 907),
      southDingque: 'wan',
      firstSeat: 1,
      seed: 907,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = false;
    s.players[0].mainHand = [];
    s.players[2].mainHand = [];
    s.players[3].mainHand = [];
    s.players[0].equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null };

    // 1. 南蛮入侵 physical card captured by Cao Cao
    const nanman = makeCard('nm_cc', '南蛮入侵', 'spade', 7, { category: 'trick' });
    s.players[1].mainHand = [nanman];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 1, cardId: nanman.id });
    while (s.pendingPrompt && (s.pendingPrompt.kind === 'SGS_RESPONSE' || s.pendingPrompt.kind === 'PICK_OUTSIDE_PIECE')) {
      if (s.pendingPrompt.kind === 'SGS_RESPONSE') {
        s = dispatchAction(s, { type: 'RESPOND_SGS', seat: s.pendingPrompt.targetSeat, accept: true });
      } else {
        const tSeat = s.pendingPrompt.targetSeat === 'any_enemy' ? 0 : s.pendingPrompt.targetSeat;
        const targetNode = getTrickEligibleTargets(s.board, tSeat)[0];
        s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: s.pendingPrompt.pickerSeat, targetNodeId: targetNode });
      }
    }
    expect(s.players[0].mainHand.some((c) => c.id === 'nm_cc')).toBe(true);
    expect(s.mainDiscard.some((c) => c.id === 'nm_cc')).toBe(false);

    // 2. Cardless free 杀 -> caocaoBonusSha increments and activates on Cao Cao's turn
    const sNode = TOPOLOGY.nodeList.find(
      (n) =>
        n.ownerSeat === 0 &&
        n.kind !== 'camp' &&
        n.kind !== 'hq' &&
        TOPOLOGY.roadAdj[n.id].some((nb) => TOPOLOGY.nodes[nb].kind !== 'camp' && TOPOLOGY.nodes[nb].ownerSeat !== 0)
    )!;
    const adjFrom = TOPOLOGY.roadAdj[sNode.id].find(
      (nb) => TOPOLOGY.nodes[nb].kind !== 'camp' && TOPOLOGY.nodes[nb].ownerSeat !== 0
    )!;
    s.currentSeat = 1;
    s.players[1].isBot = false;
    s.players[1].mainHand = [makeCard('cc_keep_d', '闪', 'diamond', 2)];
    s.turnPhase = 'action';
    s.turnFlags.playedShaCount = 0;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.movedPiece = false;
    s.pendingPrompt = null;
    s.board[adjFrom] = { id: 'e_cmd_cc', owner: 1, kind: 'commander', revealed: true };
    s.board[sNode.id] = { id: 's_eng_cc', owner: 0, kind: 'engineer', revealed: true };
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 1, fromId: adjFrom, toId: sNode.id });
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    }
    expect(s.players[0].caocaoBonusSha).toBe(1);

    // Advance from seat 1 -> seat 2 -> seat 3 -> seat 0 (Cao Cao)
    for (let step = 0; step < 3; step++) {
      const cur = s.currentSeat;
      s.players[cur].mainHand = [];
      s.turnFlags.movedPiece = true;
      s.turnPhase = 'end_mahjong';
      s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: cur, tileId: s.players[cur].mahjongHand[0].id });
      while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
        const claimSeat = s.pendingPrompt.options.find(
          (o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat)
        )!.seat;
        s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: claimSeat, decision: 'pass' });
      }
      if (s.pendingPrompt?.kind === 'SIMAYI_GUICAI') {
        s = dispatchAction(s, { type: 'RESPOND_GUICAI', seat: s.pendingPrompt.simayiSeat });
      }
    }
    expect(s.currentSeat).toBe(0);
    expect(s.turnFlags.caocaoExtraFreeSha).toBe(1);
    expect(s.players[0].caocaoBonusSha).toBe(0);
    expect(canBonusAttackWithChess(s, 0)).toBe(true);
  });

  it('supports dualGenerals stacking (曹操+郭嘉 & 孙权+刘备) in 4P mode', () => {
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: true,
      playerGeneral: 'sunquan',
      seatGenerals: { 0: 'sunquan', 1: 'caocao', 2: 'zhangfei', 3: 'simayi' },
      seatSecondaryGenerals: { 0: 'liubei', 1: 'guojia', 2: 'guanyu', 3: 'zhugeliang' },
      southFormation: generatePresetFormation(0, 'balanced', 1005),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 1005,
    });
    expect(hasGeneral(s, s.players[0], 'sunquan')).toBe(true);
    expect(hasGeneral(s, s.players[0], 'liubei')).toBe(true);
    const c1 = makeCard('d4_1', '杀', 'spade', 7);
    const c2 = makeCard('d4_2', '闪', 'diamond', 2);
    const c3 = makeCard('d4_3', '桃', 'heart', 3);
    s.players[0].mainHand = [c1, c2, c3];
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'zhiheng', cardIds: [c1.id] });
    expect(s.players[0].usedSkillsThisTurn).toContain('zhiheng');
    const [r1, r2] = s.players[0].mainHand;
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'rende', cardIds: [r1.id, r2.id] });
    expect(s.players[0].usedSkillsThisTurn).toContain('rende');

    // Run smart AI simulation with dual generals
    let steps = 0;
    for (let i = 0; i < 120 && s.phase === 'playing'; i++) {
      const act = computeBotAction(s);
      if (!act) break;
      const next = dispatchAction(s, act);
      expect(next).not.toBe(s);
      s = next;
      steps += 1;
    }
    expect(steps).toBeGreaterThan(20);
  });
});

describe('风火林山 + 钟会 + 太阳神5牌观星 + 限定/觉醒技 (4P)', () => {
  it('supports 5-card 【观星】 in 4P mode with exact top/bottom ordering', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhugeliang',
      seatGenerals: { 0: 'zhugeliang', 1: 'caocao', 2: 'guanyu', 3: 'simayi' },
      southFormation: generatePresetFormation(0, 'balanced', 4001),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 4001,
    });
    expect(s.pendingPrompt?.kind).toBe('GUANXING_PICK');
    if (s.pendingPrompt?.kind !== 'GUANXING_PICK') return;
    expect(s.pendingPrompt.cards).toHaveLength(5);
    const [c0, c1, c2, c3, c4] = s.pendingPrompt.cards;
    s = dispatchAction(s, {
      type: 'RESPOND_GUANXING',
      seat: 0,
      topCardIds: [c1.id, c0.id],
      bottomCardIds: [c2.id, c3.id, c4.id],
    });
    expect(s.pendingPrompt).toBeNull();
    expect(s.mainDeck[0].id).toBe(c2.id);
    expect(s.mainDeck[2].id).toBe(c4.id);
  });

  it('supports 4P 钟会/邓艾 markers, awakening, and 贾诩【乱武】限定技', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'jiaxu',
      dualGenerals: true,
      seatGenerals: { 0: 'jiaxu', 1: 'zhonghui', 2: 'dengai', 3: 'zhangjiao' },
      seatSecondaryGenerals: { 0: 'caocao', 1: 'wolong', 2: 'pangtong', 3: 'zuoci' },
      southFormation: generatePresetFormation(0, 'balanced', 4002),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 4002,
    });
    expect(hasUsedLimited(s.players[0], 'luanwu')).toBe(false);
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'luanwu' });
    expect(hasUsedLimited(s.players[0], 'luanwu')).toBe(true);
    expect(hasAwakened(s.players[1], 'zili')).toBe(false);

    // Run 4P multi-turn smart AI smoke test with 风火林山 generals
    let steps = 0;
    for (let i = 0; i < 140 && s.phase === 'playing'; i++) {
      const act = computeBotAction(s);
      if (!act) break;
      const next = dispatchAction(s, act);
      expect(next).not.toBe(s);
      s = next;
      steps += 1;
    }
    expect(steps).toBeGreaterThan(20);
  });
});

describe('Latest 11 Fixes: Missile Immunity, Pack Toggle, Formation Storage, Mahjong VFX & UNO Reverse (4P)', () => {
  it('excludes all flags (revealed/unrevealed), BOTH HQs, and camp pieces across 1st & 2nd+ 4P missiles and scout/mobile targeting', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 5001),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5001,
    });
    const eastHqs = TOPOLOGY.campNodesBySeat[1].filter((n) => n.kind === 'hq').map((n) => n.id);
    expect(eastHqs.length).toBe(2);
    const eastFlagId = Object.keys(s.board).find((id) => s.board[id]?.owner === 1 && s.board[id]?.kind === 'flag')!;
    const eastOtherHqId = eastHqs.find((id) => id !== eastFlagId)!;
    const eastCampId = TOPOLOGY.campNodesBySeat[1].find((n) => n.kind === 'camp')!.id;
    const eastOutsideId = getOutsideCampNonFlagNodes(s.board, 1)[0];
    const eastCommanderId = Object.keys(s.board).find((id) => s.board[id]?.owner === 1 && s.board[id]?.kind === 'commander')!;
    s.board[eastCampId] = { id: 'e_in_camp', owner: 1, kind: 'engineer', revealed: true };
    s.board[eastOtherHqId] = { id: 'e_other_hq', owner: 1, kind: 'platoon', revealed: false };

    // Both HQs strictly excluded from scout, missile, and mobile-node lists
    const scouts = getScoutEligibleNodeIds(s.board, 0);
    const mobiles = getMobileNonFlagNodes(s.board, 1);
    const targets1 = getMissileEligibleTargets(s.board, 0);
    for (const hqId of eastHqs) {
      expect(scouts).not.toContain(hqId);
      expect(mobiles).not.toContain(hqId);
      expect(targets1).not.toContain(hqId);
    }
    expect(targets1).not.toContain(eastCampId);
    expect(targets1).toContain(eastOutsideId);

    // Multi-shot sequence: Missile #1 destroys East commander -> flag revealed -> Missile #2 STILL excludes revealed flag & both HQs & camp!
    s.pendingPrompt = { kind: 'MISSILE_TARGET', queue: [0, 0], sourceReason: '血流双响' };
    s = dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 0, targetNodeId: eastCommanderId });
    expect(s.board[eastFlagId]?.revealed).toBe(true);
    expect(s.players[1].flagRevealed).toBe(true);
    expect(s.pendingPrompt?.kind).toBe('MISSILE_TARGET');

    const targets2 = getMissileEligibleTargets(s.board, 0);
    expect(targets2).not.toContain(eastFlagId);
    expect(targets2).not.toContain(eastOtherHqId);
    expect(targets2).not.toContain(eastCampId);
    expect(dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 0, targetNodeId: eastFlagId })).toBe(s);
    expect(dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 0, targetNodeId: eastOtherHqId })).toBe(s);
    expect(dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 0, targetNodeId: eastCampId })).toBe(s);
  });

  it('filters general pools, benches, and zuoci avatar strictly to enabledPacks: ["标准"] (4P)', () => {
    const stdIds = new Set(getEnabledGeneralIds(['标准']));
    expect(stdIds.size).toBe(30);
    for (const id of stdIds) {
      expect(GENERALS[id].pack).toBe('标准');
    }
    const s = createInitialState({
      enableGenerals: true,
      enabledPacks: ['标准'],
      formationMode: true,
      playerGeneral: 'zuoci', // disabled pack -> should fall back to standard
      southFormation: generatePresetFormation(0, 'balanced', 5002),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5002,
    });
    for (const p of s.players) {
      expect(stdIds.has(p.generalId)).toBe(true);
      if (p.generalBench) {
        expect(p.generalBench.every((gid) => stdIds.has(gid))).toBe(true);
      }
      if (p.zuociAvatarGeneralId) {
        expect(stdIds.has(p.zuociAvatarGeneralId)).toBe(true);
      }
    }
  });

  it('round-trips custom formations across 4P/2P coordinates and validates JSON import/export', () => {
    const fm4P = generatePresetFormation(0, 'balanced', 5003);
    const local4P = formationToLocal(fm4P, 0, '4p');
    const restored4P = localToFormation(local4P, 0, '4p');
    expect(restored4P).toEqual(fm4P);

    const exported = serializeFormationForExport('测试铁桶阵', local4P);
    const parsed = parseImportedFormation(exported);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.name).toBe('测试铁桶阵');
      expect(parsed.cells).toEqual(local4P);
      // Cross-mode load into 2P South board
      const restored2P = localToFormation(parsed.cells, 0, '2p');
      expect(Object.keys(restored2P).length).toBe(25);
    }

    expect(parseImportedFormation('not-json').ok).toBe(false);
    expect(parseImportedFormation(JSON.stringify({ '0,0': 'flag' })).ok).toBe(false);
    const badFlag = { ...local4P };
    const flagKey = Object.keys(badFlag).find((k) => badFlag[k] === 'flag')!;
    badFlag[flagKey] = 'engineer';
    badFlag['0,0'] = 'flag';
    expect(parseImportedFormation(JSON.stringify({ cells: badFlag })).ok).toBe(false);
  });

  it('emits mj_peng, mj_gang, and mj_hu VFX events on Mahjong claims & zimo Hu (4P)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 5004),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5004,
    });
    s.players.forEach((p) => { p.dingque = 'wan'; p.hasHu = false; });

    // 1. 碰 -> mj_peng
    s.players[0].mahjongHand = [makeTile('v_d1', 'tong', 5), makeTile('v_k1', 'tiao', 9)];
    s.players[1].mahjongHand = [makeTile('vp1', 'tong', 5), makeTile('vp2', 'tong', 5), makeTile('vp3', 'tiao', 2)];
    s.players[2].mahjongHand = [makeTile('v2_x', 'wan', 2)];
    s.players[3].mahjongHand = [makeTile('v3_x', 'wan', 3)];
    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s.players[0].mainHand = [];
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: 'v_d1' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_CLAIM');
    s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: 1, decision: 'peng' });
    expect(s.lastEffect?.kind).toBe('mj_peng');

    // 2. 暗杠 -> mj_gang
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.players[0].mahjongHand = [
      makeTile('ag1', 'tiao', 7), makeTile('ag2', 'tiao', 7), makeTile('ag3', 'tiao', 7), makeTile('ag4', 'tiao', 7),
      makeTile('ag5', 'tong', 2),
    ];
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'an_gang', tileKey: 'tiao_7' });
    expect(s.lastEffect?.kind).toBe('mj_gang');

    // 3. 自摸胡 -> mj_hu
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.players[0].mahjongMelds = [];
    s.players[0].mahjongHand = [
      makeTile('hu1', 'tiao', 1), makeTile('hu2', 'tiao', 1), makeTile('hu3', 'tiao', 1),
      makeTile('hu4', 'tiao', 2), makeTile('hu5', 'tiao', 2), makeTile('hu6', 'tiao', 2),
      makeTile('hu7', 'tiao', 3), makeTile('hu8', 'tiao', 3), makeTile('hu9', 'tiao', 3),
      makeTile('hu10', 'tong', 4), makeTile('hu11', 'tong', 4), makeTile('hu12', 'tong', 4),
      makeTile('hu13', 'tong', 9), makeTile('hu14', 'tong', 9),
    ];
    s.players[0].lastDrawnMahjongTileId = 'hu14';
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.lastEffect?.kind).toBe('mj_hu');
  });

  it('enforces canPlayAsUno on UNO Reverse, reverses 过河拆桥/顺手牵羊/借刀(weaponless)/UNO跳过, and allows off-turn Reverse (4P)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 5005),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5005,
    });
    s.players.forEach((p) => { p.isBot = false; p.mainHand = []; p.equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null }; });
    s.unoTopCard = makeCard('u_top_b', '蓝 5', 'spade', 5, { category: 'uno', unoColor: 'blue', unoNumber: 5 });
    s.unoActiveColor = 'blue';

    // 1. Mismatched red Reverse does NOT trigger SGS_TRICK_REVERSE and cannot be played off-turn
    const redRev = makeCard('r_rev_bad', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'red', unoAction: 'reverse' });
    const chai = makeCard('t_chai', '过河拆桥', 'spade', 3, { category: 'trick' });
    s.players[0].mainHand = [chai, makeCard('keep0', '闪', 'heart', 2)];
    s.players[1].mainHand = [redRev];
    expect(dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 1, cardId: redRev.id })).toBe(s);
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: chai.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).not.toBe('SGS_TRICK_REVERSE');

    // 2. Matching blue Reverse reverses 过河拆桥 -> Seat 1 gets TRICK_ZONE_PICK against Seat 0
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    const blueRev1 = makeCard('b_rev1', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'blue', unoAction: 'reverse' });
    const chai2 = makeCard('t_chai2', '过河拆桥', 'spade', 4, { category: 'trick' });
    const keep0b = makeCard('keep0b', '桃', 'heart', 6);
    s.players[0].mainHand = [chai2, keep0b];
    s.players[1].mainHand = [blueRev1];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: chai2.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: 1, reverseCardId: blueRev1.id });
    expect(s.pendingPrompt?.kind).toBe('TRICK_ZONE_PICK');
    if (s.pendingPrompt?.kind === 'TRICK_ZONE_PICK') {
      expect(s.pendingPrompt.casterSeat).toBe(1);
      expect(s.pendingPrompt.targetSeat).toBe(0);
    }

    // 3. Reversing weaponless 借刀杀人 falls back to dismantling 1 card from original caster
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    const jiedao = makeCard('t_jd', '借刀杀人', 'club', 12, { category: 'trick' });
    const blueRev2 = makeCard('b_rev2', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'blue', unoAction: 'reverse' });
    s.players[0].mainHand = [jiedao, makeCard('s0_lose', '闪', 'diamond', 2)];
    s.players[0].equipment.weapon = null;
    s.players[1].equipment.weapon = makeCard('wp1', '诸葛连弩', 'club', 1, { category: 'weapon' });
    s.players[1].mainHand = [blueRev2];
    const e1Node = getOutsideCampNonFlagNodes(s.board, 1)[0];
    const s0Node = getOutsideCampNonFlagNodes(s.board, 0)[0];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: jiedao.id, targetSeat: 1, sourceNodeId: e1Node, targetNodeId: s0Node });
    expect(s.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: 1, reverseCardId: blueRev2.id });
    expect(s.pendingPrompt?.kind).toBe('TRICK_ZONE_PICK');
    if (s.pendingPrompt?.kind === 'TRICK_ZONE_PICK') {
      expect(s.pendingPrompt.trickName).toBe('过河拆桥');
      expect(s.pendingPrompt.casterSeat).toBe(1);
      expect(s.pendingPrompt.targetSeat).toBe(0);
    }

    // 4. Reversing UNO 跳过 bounces skip onto original caster
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.skipSeats = [];
    const skipCard = makeCard('u_skip', '蓝 跳过', 'uno', 0, { category: 'uno', unoColor: 'blue', unoAction: 'skip' });
    const blueRev3 = makeCard('b_rev3', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'blue', unoAction: 'reverse' });
    s.players[0].mainHand = [skipCard];
    s.players[1].mainHand = [blueRev3];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: skipCard.id });
    expect(s.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: 1, reverseCardId: blueRev3.id });
    expect(s.skipSeats).toContain(0);

    // 5. Proactive off-turn PLAY_UNO_CARD with matching Reverse flips turnDirection & emits uno_reverse
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.turnDirection = 1;
    const blueRevOff = makeCard('b_rev_off', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'blue', unoAction: 'reverse' });
    s.players[2].mainHand = [blueRevOff];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 2, cardId: blueRevOff.id });
    expect(s.turnDirection).toBe(-1);
    expect(s.lastEffect?.kind).toBe('uno_reverse');
  });

  it('supports AI auto-pick / auto-swap generals (playerAutoSwap, TOGGLE_AUTO_SWAP_GENERALS, AI_PICK_BENCH_GENERAL, manual override) (4P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: true,
      playerAutoSwap: true,
      enemyAutoSwap: true,
      playerGeneral: 'guanyu',
      seatGenerals: { 0: 'guanyu', 1: 'caocao', 2: 'liubei', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 5090),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5090,
    });
    expect(s.players[0].autoSwapGenerals).toBe(true);
    const picked = pickBestGeneralForSeat(s, 0, ['guanyu', 'zhangfei', 'zhugeliang', 'simayi'], true);
    expect(['guanyu', 'zhangfei', 'zhugeliang', 'simayi']).toContain(picked);

    // One-click AI recommendation queues optimal bench general(s) when current pair is suboptimal
    s.pendingPrompt = null;
    s.players[0].generalId = 'lumeng';
    s.players[0].secondaryGeneralId = 'caocao';
    s = dispatchAction(s, { type: 'AI_PICK_BENCH_GENERAL', seat: 0 });
    expect(s.players[0].pendingGeneralId || s.players[0].pendingSecondaryGeneralId).toBeTruthy();

    // Manual override replaces queued pick and stays intact across the swap
    s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'primary', generalId: 'zhaoyun' });
    expect(s.players[0].pendingGeneralId).toBe('zhaoyun');
    s.pendingPrompt = null;
    s.players[0].mainHand = [];
    s.turnFlags.movedPiece = true;
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.players[0].generalId).toBe('zhaoyun');

    // Toggle off & back on
    s = dispatchAction(s, { type: 'TOGGLE_AUTO_SWAP_GENERALS', seat: 0, enabled: false });
    expect(s.players[0].autoSwapGenerals).toBe(false);
    s = dispatchAction(s, { type: 'TOGGLE_AUTO_SWAP_GENERALS', seat: 0, enabled: true });
    expect(s.players[0].autoSwapGenerals).toBe(true);
  });

  it('enforces exact UNO跳过, 乐不思蜀, and 兵粮寸断 rules (4P)', () => {
    // 1. UNO 跳过: delays stay queued (兵粮寸断/乐不思蜀/闪电) until next real turn, no draw/chess/mahjong on skipped seat
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 5095),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5095,
    });
    s.players[1].delayTricks = [
      makeCard('dt_bl', '兵粮寸断', 'spade', 4, { category: 'delay' }),
      makeCard('dt_le', '乐不思蜀', 'club', 6, { category: 'delay' }),
      makeCard('dt_sd', '闪电', 'spade', 1, { category: 'delay' }),
    ];
    const seat1HandBefore = s.players[1].mainHand.length;
    const seat1MjBefore = s.players[1].mahjongHand.length;
    s.skipSeats = [1];
    s.turnFlags.movedPiece = true;
    s.players[0].mainHand = [];
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: s.players[0].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const cs = s.pendingPrompt.options.find((o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: cs, decision: 'pass' });
    }
    expect(s.currentSeat).toBe(2); // Seat 1 skipped cleanly!
    expect(s.players[1].delayTricks).toHaveLength(3); // All 3 delay tricks deferred!
    expect(s.players[1].mainHand).toHaveLength(seat1HandBefore);
    expect(s.players[1].mahjongHand).toHaveLength(seat1MjBefore);

    // 2. 兵粮寸断 hit: skips BOTH main draw AND mahjong draw/discard, allows playing cards & moving chess!
    let b = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 5096),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5096,
    });
    b.players[1].isBot = false;
    b.players[1].delayTricks = [makeCard('bl_hit', '兵粮寸断', 'spade', 4, { category: 'delay' })];
    const s1Hand = b.players[1].mainHand.length;
    const s1Mj = b.players[1].mahjongHand.length;
    b.mainDeck.push(makeCard('bl_judge_bad', '杀', 'heart', 7)); // non-club -> hit!
    b.turnFlags.movedPiece = true;
    b.players[0].mainHand = [];
    b.turnPhase = 'end_mahjong';
    b = dispatchAction(b, { type: 'DISCARD_MAHJONG', seat: 0, tileId: b.players[0].mahjongHand[0].id });
    while (b.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const cs = b.pendingPrompt.options.find((o) => b.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !b.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      b = dispatchAction(b, { type: 'CLAIM_MAHJONG', seat: cs, decision: 'pass' });
    }
    expect(b.currentSeat).toBe(1);
    expect(b.players[1].bingLiangActive).toBe(true);
    expect(b.players[1].mainHand).toHaveLength(s1Hand); // skipped 4 main cards
    expect(b.players[1].mahjongHand).toHaveLength(s1Mj); // skipped 1 mahjong tile!
    b.players[1].extraBasicBonus = 1;
    expect(dispatchAction(b, { type: 'CONVERT_BONUS_TO_MOQIE', seat: 1 })).toBe(b);
    expect(dispatchAction(b, { type: 'SELF_MAHJONG_ACTION', seat: 1, action: 'zimo_hu' })).toBe(b);
    // Still allowed to move chess!
    const eFrom = getOutsideCampNonFlagNodes(b.board, 1).find((id) => getLegalMoves(b.board, id, 1, false).some((t) => !b.board[t]))!;
    const eTo = getLegalMoves(b.board, eFrom, 1, false).find((t) => !b.board[t])!;
    b = dispatchAction(b, { type: 'MOVE_PIECE', seat: 1, fromId: eFrom, toId: eTo });
    expect(b.turnFlags.movedPiece).toBe(true);
    // END_TURN skips end_mahjong and advances straight to Seat 2 without discarding any mahjong tile!
    b.players[1].mainHand = [];
    b = dispatchAction(b, { type: 'END_TURN', seat: 1 });
    expect(b.currentSeat).toBe(2);
    expect(b.players[1].mahjongHand).toHaveLength(s1Mj);
    expect(b.players[1].bingLiangActive).toBe(false);

    // 3. 乐不思蜀 hit: draws main cards + mahjong tile normally, blocks chess moves, allows end_mahjong!
    let l = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 5097),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5097,
    });
    l.players[1].isBot = false;
    l.players[1].delayTricks = [makeCard('le_hit', '乐不思蜀', 'spade', 6, { category: 'delay' })];
    const lHand = l.players[1].mainHand.length;
    const lMj = l.players[1].mahjongHand.length;
    l.mainDeck.push(makeCard('le_judge_bad', '杀', 'club', 7)); // non-heart -> hit!
    l.turnFlags.movedPiece = true;
    l.players[0].mainHand = [];
    l.turnPhase = 'end_mahjong';
    l = dispatchAction(l, { type: 'DISCARD_MAHJONG', seat: 0, tileId: l.players[0].mahjongHand[0].id });
    while (l.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const cs = l.pendingPrompt.options.find((o) => l.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !l.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      l = dispatchAction(l, { type: 'CLAIM_MAHJONG', seat: cs, decision: 'pass' });
    }
    expect(l.currentSeat).toBe(1);
    expect(l.players[1].leBuSiShuActive).toBe(true);
    expect(l.players[1].mainHand).toHaveLength(lHand + 4); // drew 4 main cards normally!
    expect(l.players[1].mahjongHand).toHaveLength(lMj + 1); // drew 1 mahjong tile normally!
    expect(getRemainingChessMoves(l, 1)).toBe(0);
    l.players[1].mainHand = [];
    l = dispatchAction(l, { type: 'END_TURN', seat: 1 });
    expect(l.turnPhase).toBe('end_mahjong');
  });

  it('restricts mine revival strictly to back 2 rows (lr >= 4) and excludes mine when back 2 rows are full (4P)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 5100),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 5100,
    });
    const row0Node = TOPOLOGY.campNodesBySeat[0].find((n) => n.lr === 0)!;
    const backEmptyNode = TOPOLOGY.campNodesBySeat[0].find((n) => n.lr === 4)!;
    s.board[row0Node.id] = null;
    s.board[backEmptyNode.id] = null;
    s.players[0].fallenPieces = ['mine'];

    const mineSlots = getReviveEligibleNodeIds(s.board, 0, 'mine');
    expect(mineSlots).not.toContain(row0Node.id);
    expect(mineSlots).toContain(backEmptyNode.id);
    expect(mineSlots.every((id) => (TOPOLOGY.nodes[id].lr ?? -1) >= 4)).toBe(true);

    // Reject placing mine on row 0 via PLACE_REVIVE_PIECE
    s.pendingPrompt = { kind: 'REVIVE_NODE_PICK', pickerSeat: 0, targetSeat: 0, pieceKind: 'mine', reason: '桃' };
    expect(dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: row0Node.id })).toBe(s);
    expect(s.board[row0Node.id]).toBeNull();

    // Accept placing mine on back 2 rows (lr >= 4)
    s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: backEmptyNode.id });
    expect(s.board[backEmptyNode.id]?.kind).toBe('mine');

    // Fill all back 2 rows while keeping row 0 empty -> mine cannot revive at all!
    for (const n of TOPOLOGY.campNodesBySeat[0]) {
      if ((n.lr ?? 0) >= 4 && !s.board[n.id]) {
        s.board[n.id] = { id: `fill_${n.id}`, owner: 0, kind: 'platoon', revealed: false };
      }
    }
    s.players[0].fallenPieces = ['mine', 'engineer'];
    expect(getReviveEligibleNodeIds(s.board, 0, 'mine')).toEqual([]);
    expect(getRevivablePieceKinds(s, 0)).not.toContain('mine');
    expect(getRevivablePieceKinds(s, 0)).toContain('engineer');
  });
});

describe('Batch 1 Generals (标准25 + 风火林山阴雷 + 12神将 + 钟会 = 85将)', () => {
  it('registers all 591 playable generals with valid genders, kingdoms, and toggleable 20 packs (4P)', () => {
    expect(PLAYABLE_GENERAL_IDS.length).toBe(591);
    expect(ALL_GENERAL_PACKS).toEqual([
      '标准', '风', '火', '林', '山', '阴', '雷', '神', '界', '将', '原',
      'SP', '江山', '始计', '谋', '势', '封印', '魔', '海外', '线上',
    ]);
    const names = new Set<string>();
    for (const id of PLAYABLE_GENERAL_IDS) {
      const g = GENERALS[id];
      expect(names.has(g.name)).toBe(false);
      names.add(g.name);
      expect(['male', 'female']).toContain(g.gender);
      expect(['魏', '蜀', '吴', '群', '神', '晋', '魔', '西']).toContain(g.kingdom);
      expect(g.skillNames.length).toBeGreaterThan(0);
    }
    expect(getEnabledGeneralIds(['标准']).length).toBe(30);
    expect(getEnabledGeneralIds(['阴']).length).toBe(7);
    expect(getEnabledGeneralIds(['雷']).length).toBe(8);
    expect(getEnabledGeneralIds(['神']).length).toBe(12);
    expect(getEnabledGeneralIds(['界']).length).toBe(58);
    expect(getEnabledGeneralIds(['将']).length).toBe(56);
    expect(getEnabledGeneralIds(['原']).length).toBe(16);
    expect(getEnabledGeneralIds(['SP']).length).toBe(126);
    expect(getEnabledGeneralIds(['江山']).length).toBe(44);
    expect(getEnabledGeneralIds(['始计']).length).toBe(30);
    expect(getEnabledGeneralIds(['谋']).length).toBe(27);
    expect(getEnabledGeneralIds(['势']).length).toBe(9);
    expect(getEnabledGeneralIds(['封印']).length).toBe(52);
    expect(getEnabledGeneralIds(['魔']).length).toBe(36);
    expect(getEnabledGeneralIds(['海外']).length).toBe(4);
    expect(getEnabledGeneralIds(['线上']).length).toBe(44);
    expect(getEnabledGeneralIds(['阴', '神']).length).toBe(19);
  });

  it('supports 黄盖【苦肉】 self-sacrifice including camp pieces and rejects sacrificing flag (4P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'huanggai',
      seatGenerals: { 0: 'huanggai', 1: 'caocao', 2: 'liubei', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 7101),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7101,
    });
    const campNode = TOPOLOGY.campNodesBySeat[0].find((n) => n.kind === 'camp')!;
    const flagNode = TOPOLOGY.campNodesBySeat[0].find((n) => s.board[n.id]?.kind === 'flag')!;
    s.board[campNode.id] = { id: 'hg_camp_pc', owner: 0, kind: 'platoon', revealed: true };
    const beforeHand = s.players[0].mainHand.length;
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'kurou' });
    expect(s.pendingPrompt?.kind).toBe('SACRIFICE_PIECE_PICK');
    // Cannot sacrifice flag!
    expect(dispatchAction(s, { type: 'PICK_SACRIFICE_PIECE', seat: 0, targetNodeId: flagNode.id })).toBe(s);
    // Can sacrifice piece inside camp!
    s = dispatchAction(s, { type: 'PICK_SACRIFICE_PIECE', seat: 0, targetNodeId: campNode.id });
    expect(s.pendingPrompt).toBeNull();
    expect(s.board[campNode.id]).toBeNull();
    expect(s.players[0].fallenPieces).toContain('platoon');
    expect(s.players[0].mainHand.length).toBe(beforeHand + 2);
  });

  it('supports interactive PINDIAN_PICK (荀彧【驱虎】) and 陆抗【谦节】 pindian immunity (4P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'xunyu',
      seatGenerals: { 0: 'xunyu', 1: 'caocao', 2: 'guanyu', 3: 'simayi' },
      southFormation: generatePresetFormation(0, 'balanced', 7102),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7102,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = false;
    const cHigh = makeCard('pd_hi', '杀', 'spade', 13);
    const cLow = makeCard('pd_lo', '闪', 'diamond', 2);
    s.players[0].mainHand = [cHigh];
    s.players[1].mainHand = [cLow];
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'quhu', targetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('PINDIAN_PICK');
    s = dispatchAction(s, { type: 'RESPOND_PINDIAN', seat: 0, cardId: cHigh.id });
    expect(s.pendingPrompt?.kind).toBe('PINDIAN_PICK');
    s = dispatchAction(s, { type: 'RESPOND_PINDIAN', seat: 1, cardId: cLow.id });
    expect(s.pendingPrompt).toBeNull();
    expect(s.players[1].fallenPieces.length).toBeGreaterThanOrEqual(1);

    // 陆抗【谦节】immune to pindian
    let s2 = createInitialState({
      enableGenerals: true,
      playerGeneral: 'xunyu',
      seatGenerals: { 0: 'xunyu', 1: 'lukang', 2: 'guanyu', 3: 'simayi' },
      southFormation: generatePresetFormation(0, 'balanced', 7103),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7103,
    });
    s2 = dispatchAction(s2, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'quhu', targetSeat: 1 });
    expect(s2.pendingPrompt).toBeNull();
    expect(s2.logs.some((l) => l.text.includes('谦节'))).toBe(true);
  });

  it('supports 貂蝉【离间】 self-target, 陆逊【连营/谦逊】, 吕布【无双】, 曹操【护驾】, 刘备【激将】 (4P)', () => {
    // 貂蝉【离间】 self-target duel
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'diaochan',
      seatGenerals: { 0: 'diaochan', 1: 'caocao', 2: 'guanyu', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 7104),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7104,
    });
    const dcDrop = makeCard('dc_1', '桃', 'heart', 3);
    s.players[0].mainHand = [dcDrop];
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'lijian', cardIds: [dcDrop.id], targetSeat: 0, secondTargetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('SGS_RESPONSE');
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      expect(s.pendingPrompt.cardName).toBe('决斗');
      expect(s.pendingPrompt.sourceSeat).toBe(0);
      expect(s.pendingPrompt.targetSeat).toBe(1);
    }

    // 陆逊【连营】 hand empties -> draws 1
    let lx = createInitialState({
      enableGenerals: true,
      playerGeneral: 'luxun',
      seatGenerals: { 0: 'luxun', 1: 'caocao', 2: 'guanyu', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 7105),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7105,
    });
    const wuzhong = makeCard('lx_wz', '无中生有', 'heart', 7, { category: 'trick' });
    lx.players[0].mainHand = [wuzhong];
    lx = dispatchAction(lx, { type: 'PLAY_SGS_CARD', seat: 0, cardId: wuzhong.id });
    expect(lx.players[0].mainHand.length).toBeGreaterThanOrEqual(2);

    // 吕布【无双】 requires 2 【闪】
    let lb = createInitialState({
      enableGenerals: true,
      playerGeneral: 'lvbu',
      seatGenerals: { 0: 'lvbu', 1: 'caocao', 2: 'guanyu', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 7106),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7106,
    });
    const shan1 = makeCard('lb_s1', '闪', 'diamond', 2);
    const shan2 = makeCard('lb_s2', '闪', 'diamond', 3);
    lb.players[1].mainHand = [shan1, shan2];
    const fromN = TOPOLOGY.nodeList.find(
      (n) => n.ownerSeat === 0 && n.kind !== 'camp' && n.kind !== 'hq' && TOPOLOGY.roadAdj[n.id].some((nb) => TOPOLOGY.nodes[nb].kind !== 'camp' && TOPOLOGY.nodes[nb].ownerSeat !== 0)
    )!;
    const toN = TOPOLOGY.roadAdj[fromN.id].find((nb) => TOPOLOGY.nodes[nb].kind !== 'camp' && TOPOLOGY.nodes[nb].ownerSeat !== 0)!;
    lb.board[fromN.id] = { id: 'lb_atk', owner: 0, kind: 'commander', revealed: true };
    lb.board[toN] = { id: 'lb_def', owner: 1, kind: 'engineer', revealed: true };
    lb.players[0].mainHand = [makeCard('lb_sha', '杀', 'spade', 7)];
    lb.players[1].equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null };
    lb = dispatchAction(lb, { type: 'MOVE_PIECE', seat: 0, fromId: fromN.id, toId: toN });
    expect(lb.pendingPrompt?.kind).toBe('SGS_RESPONSE');
    if (lb.pendingPrompt?.kind === 'SGS_RESPONSE') {
      expect(lb.pendingPrompt.requiredResponses).toBe(2);
      lb = dispatchAction(lb, { type: 'RESPOND_SGS', seat: 1, cardId: shan1.id, accept: false });
      expect(lb.pendingPrompt?.kind).toBe('SGS_RESPONSE');
      if (lb.pendingPrompt?.kind === 'SGS_RESPONSE') expect(lb.pendingPrompt.requiredResponses).toBe(1);
    }

    // 曹操【护驾】 & 刘备【激将】 2v2 teammate synergy
    let lord = createInitialState({
      enableGenerals: true,
      playerGeneral: 'liubei',
      seatGenerals: { 0: 'liubei', 1: 'caocao', 2: 'zhangfei', 3: 'guanyu' },
      southFormation: generatePresetFormation(0, 'balanced', 7107),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7107,
    });
    lord.players[2].mainHand = [makeCard('jj_sha', '杀', 'spade', 8)];
    lord = dispatchAction(lord, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'jijiang' });
    expect(lord.turnFlags.caocaoExtraFreeSha).toBeGreaterThanOrEqual(1);
    expect(lord.turnFlags.extraMovesRemaining).toBeGreaterThanOrEqual(1);
    lord.players[3].mainHand = [makeCard('hj_shan', '闪', 'heart', 2)];
    lord.pendingPrompt = {
      kind: 'SGS_RESPONSE',
      targetSeat: 1,
      sourceSeat: 0,
      reason: 'shan',
      cardName: '杀',
      damage: 1,
      onResolve: 'chess_combat',
      combatFromId: fromN.id,
      combatToId: toN,
      combatRetreatId: fromN.id,
    };
    lord = dispatchAction(lord, { type: 'RESPOND_SGS', seat: 1, accept: false, useHujia: true });
    expect(lord.pendingPrompt).toBeNull();
    expect(lord.logs.some((l) => l.text.includes('护驾'))).toBe(true);
  });

  it('supports 许攸【成略】, 陆绩【怀橘】, 陆抗【决堰】, 神司马懿【连破】 (4P)', () => {
    // 许攸【成略】 flips yang -> yin
    let xy = createInitialState({
      enableGenerals: true,
      playerGeneral: 'xuyou',
      seatGenerals: { 0: 'xuyou', 1: 'caocao', 2: 'guanyu', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 7108),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7108,
    });
    xy = dispatchAction(xy, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'chenglue' });
    expect(xy.players[0].conversionState?.chenglue).toBe('yin');

    // 陆绩【怀橘】 initializes 3 橘 markers
    const lj = createInitialState({
      enableGenerals: true,
      playerGeneral: 'luji',
      seatGenerals: { 0: 'luji', 1: 'caocao', 2: 'guanyu', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 7109),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7109,
    });
    expect(lj.players[0].markerPiles?.['橘']?.length).toBe(3);

    // 陆抗【决堰】 abolishes weapon slot and blocks re-equipping
    let lk = createInitialState({
      enableGenerals: true,
      playerGeneral: 'lukang',
      seatGenerals: { 0: 'lukang', 1: 'caocao', 2: 'guanyu', 3: 'sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 7110),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7110,
    });
    lk = dispatchAction(lk, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'jueyan' });
    expect(lk.players[0].abolishedEquipSlots).toContain('weapon');
    const weap = makeCard('lk_w', '青龙偃月刀', 'spade', 5, { category: 'weapon', range: 3 });
    lk.players[0].mainHand.push(weap);
    expect(dispatchAction(lk, { type: 'PLAY_SGS_CARD', seat: 0, cardId: weap.id })).toBe(lk);

    // 神司马懿【连破】 grants extra turn
    let ssm = createInitialState({
      enableGenerals: true,
      playerGeneral: 'shengsimayi',
      seatGenerals: { 0: 'shengsimayi', 1: 'shengcaocao', 2: 'shengguanyu', 3: 'shengzhaoyun' },
      southFormation: generatePresetFormation(0, 'balanced', 7111),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 7111,
    });
    ssm.players[0].skillState = { ...(ssm.players[0].skillState ?? {}), killedEnemyPieceThisTurn: true };
    ssm.players[0].mainHand = [];
    ssm.turnFlags.movedPiece = true;
    ssm.turnPhase = 'end_mahjong';
    ssm = dispatchAction(ssm, { type: 'DISCARD_MAHJONG', seat: 0, tileId: ssm.players[0].mahjongHand[0].id });
    while (ssm.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const seat = ssm.pendingPrompt.options.find((o) => ssm.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !ssm.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      ssm = dispatchAction(ssm, { type: 'CLAIM_MAHJONG', seat, decision: 'pass' });
    }
    expect(ssm.currentSeat).toBe(0);
    expect(ssm.logs.some((l) => l.text.includes('连破'))).toBe(true);
  });

  it('runs 4P bot stress simulation across Batch 1 generals with zero crashes or deadlocks', () => {
    const sets: Array<[string, string, string, string]> = [
      ['huanggai', 'zhenji', 'machao', 'diaochan'],
      ['wangji', 'luji', 'xuyou', 'lukang'],
      ['shenglvbu', 'shengzhouyu', 'shengzhaoyun', 'shengganning'],
    ];
    for (const [g0, g1, g2, g3] of sets) {
      let s = createInitialState({
        enableGenerals: true,
        playerGeneral: g0 as any,
        seatGenerals: { 0: g0 as any, 1: g1 as any, 2: g2 as any, 3: g3 as any },
        southFormation: generatePresetFormation(0, 'balanced', 7200),
        southDingque: 'wan',
        firstSeat: 0,
        seed: 7200,
      });
      s.players.forEach((p) => { p.isBot = true; });
      let steps = 0;
      for (let i = 0; i < 80 && s.phase === 'playing'; i++) {
        const act = computeBotAction(s);
        if (!act) break;
        const next = dispatchAction(s, act);
        expect(next).not.toBe(s);
        s = next;
        steps++;
      }
      expect(steps).toBeGreaterThan(10);
    }
  });
});

describe('Batch 2 Generals (界限突破 58 + 一将成名 55 + 原创之魂 16 -> 214将)', () => {
  it('supports 界黄盖 camp sacrifice, 界陆抗 abolished slot, 界貂蝉 self-target, 蔡邕 markers, 李儒 limited skill (4P)', () => {
    // 界黄盖【界苦肉】 sacrifice inside camp -> draws 3 + bonus move/sha
    let jhg = createInitialState({
      enableGenerals: true,
      playerGeneral: 'jie_huanggai',
      seatGenerals: { 0: 'jie_huanggai', 1: 'jie_caocao', 2: 'jie_liubei', 3: 'jie_sunquan' },
      southFormation: generatePresetFormation(0, 'balanced', 9101),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 9101,
    });
    const campNode = TOPOLOGY.campNodesBySeat[0].find((n) => n.kind === 'camp')!;
    jhg.board[campNode.id] = { id: 'jhg_camp', owner: 0, kind: 'platoon', revealed: true };
    const before = jhg.players[0].mainHand.length;
    jhg = dispatchAction(jhg, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'exp_jie_huanggai_kurou' });
    expect(jhg.pendingPrompt?.kind).toBe('SACRIFICE_PIECE_PICK');
    jhg = dispatchAction(jhg, { type: 'PICK_SACRIFICE_PIECE', seat: 0, targetNodeId: campNode.id });
    expect(jhg.board[campNode.id]).toBeNull();
    expect(jhg.players[0].mainHand.length).toBe(before + 3);
    expect(jhg.turnFlags.extraMovesRemaining).toBeGreaterThanOrEqual(1);

    // 界陆抗【界决堰】 abolishes weapon slot
    let jlk = createInitialState({
      enableGenerals: true,
      playerGeneral: 'jie_lukang',
      seatGenerals: { 0: 'jie_lukang', 1: 'caoxiu', 2: 'xusheng', 3: 'caiyong' },
      southFormation: generatePresetFormation(0, 'balanced', 9102),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 9102,
    });
    jlk = dispatchAction(jlk, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'exp_jie_lukang_jueyan' });
    expect(jlk.players[0].abolishedEquipSlots).toContain('weapon');

    // 界貂蝉【界离间】 self-target duel
    let jdc = createInitialState({
      enableGenerals: true,
      playerGeneral: 'jie_diaochan',
      seatGenerals: { 0: 'jie_diaochan', 1: 'liru', 2: 'caozhi', 3: 'jikang' },
      southFormation: generatePresetFormation(0, 'balanced', 9103),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 9103,
    });
    const dcCard = makeCard('jdc_c1', '桃', 'heart', 3);
    jdc.players[0].mainHand = [dcCard];
    jdc = dispatchAction(jdc, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'exp_jie_diaochan_lijian', cardIds: [dcCard.id], targetSeat: 0, secondTargetSeat: 1 });
    expect(jdc.pendingPrompt?.kind).toBe('SGS_RESPONSE');

    // 蔡邕【辟撰】 init marker & 李儒【焚城】 limited skill
    let lr = createInitialState({
      enableGenerals: true,
      playerGeneral: 'liru',
      seatGenerals: { 0: 'liru', 1: 'caiyong', 2: 'qinmi', 3: 'xushi' },
      southFormation: generatePresetFormation(0, 'balanced', 9104),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 9104,
    });
    expect(lr.players[1].markerPiles?.['撰']?.length).toBeGreaterThanOrEqual(1);
    lr = dispatchAction(lr, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'exp_liru_fencheng' });
    expect(lr.players[0].usedLimitedSkills).toContain('fencheng');
  });

  it('runs 4P bot stress simulation across 界/将/原 generals with zero rejected actions or deadlocks', () => {
    const sets: Array<[string, string, string, string]> = [
      ['jie_caocao', 'jie_guanyu', 'jie_sunquan', 'jie_lvbu'],
      ['caozhi', 'zhangchunhua', 'xusheng', 'liru'],
      ['jikang', 'qinmi', 'xushi', 'caojie'],
      ['jie_lukang', 'jie_sunliang', 'guanxingzhangbao', 'zhangrang'],
    ];
    for (const [g0, g1, g2, g3] of sets) {
      let s = createInitialState({
        enableGenerals: true,
        playerGeneral: g0,
        seatGenerals: { 0: g0, 1: g1, 2: g2, 3: g3 },
        southFormation: generatePresetFormation(0, 'balanced', 9200),
        southDingque: 'wan',
        firstSeat: 0,
        seed: 9200,
      });
      s.players.forEach((p) => { p.isBot = true; });
      let steps = 0;
      for (let i = 0; i < 80 && s.phase === 'playing'; i++) {
        const act = computeBotAction(s);
        if (!act) break;
        const next = dispatchAction(s, act);
        expect(next).not.toBe(s);
        s = next;
        steps++;
      }
      expect(steps).toBeGreaterThan(10);
    }
  });
});

describe('Batches 3-5 Generals (100% offline catalog -> 591 generals / 20 packs)', () => {
  it('supports convert_yang_yin polarity switch (势于吉【道转】) and mission lifecycle (王凌【谋立】) in 4P', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'shi_yuji',
      seatGenerals: { 0: 'shi_yuji', 1: 'sj_wangling', 2: 'mou_huangzhong', 3: 'mo_caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 9501),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 9501,
    });
    expect(s.players[0].conversionState?.shi_daozhuan).toBe('yang');
    expect(s.players[1].missionState?.sj_mouli).toBe('active');
    const handBefore = s.players[0].mainHand.length;
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'exp_shi_yuji_daozhuan' });
    expect(s.players[0].conversionState?.shi_daozhuan).toBe('yin');
    expect(s.players[0].mainHand.length).toBe(handBefore + 2);

    // 王凌 mission succeeds when collecting 3 备 markers
    s.players[1].markerPiles = {
      备: [
        makeCard('wl_1', '杀', 'spade', 2),
        makeCard('wl_2', '闪', 'heart', 3),
        makeCard('wl_3', '桃', 'diamond', 4),
      ],
    };
    s.currentSeat = 1;
    s = dispatchAction(s, { type: 'END_TURN', seat: 1 });
    // After 王凌 starts or finishes turn, mission transitions to succeeded
    let wl = createInitialState({
      enableGenerals: true,
      playerGeneral: 'sj_wangling',
      seatGenerals: { 0: 'sj_wangling', 1: 'hw_caesar', 2: 'fy_majun', 3: 'xs_caomao' },
      southFormation: generatePresetFormation(0, 'balanced', 9502),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 9502,
    });
    wl.players[0].markerPiles = {
      备: [
        makeCard('wl2_1', '杀', 'spade', 2),
        makeCard('wl2_2', '闪', 'heart', 3),
        makeCard('wl2_3', '桃', 'diamond', 4),
      ],
    };
    wl = dispatchAction(wl, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'exp_sj_wangling_xingqi' });
    wl = dispatchAction(wl, { type: 'END_TURN', seat: 0 });
    expect(wl.players[0].missionState?.sj_mouli).toBe('succeeded');
  });

  it('runs 4P bot stress across SP/江山/始计/谋/势/封印/魔/海外/线上 with zero rejected actions', () => {
    const sets: Array<[string, string, string, string]> = [
      ['sp_guanyinping', 'sp_quyi', 'js_liuyan', 'js_wenyang'],
      ['sj_sheng_guojia', 'sj_sheng_taishici', 'mou_sunquan', 'mou_lvbu'],
      ['shi_zhonghui', 'shi_yuji', 'fy_majun', 'fy_simahui'],
      ['mo_caocao', 'mo_lvbu', 'hw_caesar', 'xs_caomao'],
      ['std_yiji', 'std_gongsunzan', 'std_panfeng', 'xs_wuhu'],
    ];
    for (const [g0, g1, g2, g3] of sets) {
      let s = createInitialState({
        enableGenerals: true,
        playerGeneral: g0,
        seatGenerals: { 0: g0, 1: g1, 2: g2, 3: g3 },
        southFormation: generatePresetFormation(0, 'balanced', 9600),
        southDingque: 'wan',
        firstSeat: 0,
        seed: 9600,
      });
      s.players.forEach((p) => { p.isBot = true; });
      let steps = 0;
      for (let i = 0; i < 80 && s.phase === 'playing'; i++) {
        const act = computeBotAction(s);
        if (!act) break;
        const next = dispatchAction(s, act);
        expect(next).not.toBe(s);
        s = next;
        steps++;
      }
      expect(steps).toBeGreaterThan(10);
    }
  });

  it('emits pindian and card_clash VFX payloads and supports normal-mode AI takeover (4P)', () => {
    // 1. Pindian VFX payload
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'xunyu',
      seatGenerals: { 0: 'xunyu', 1: 'caocao', 2: 'guanyu', 3: 'simayi' },
      southFormation: generatePresetFormation(0, 'balanced', 9701),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 9701,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = false;
    const cHi = makeCard('vfx_hi', '杀', 'spade', 13);
    const cLo = makeCard('vfx_lo', '闪', 'heart', 2);
    s.players[0].mainHand = [cHi];
    s.players[1].mainHand = [cLo];
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'quhu', targetSeat: 1 });
    s = dispatchAction(s, { type: 'RESPOND_PINDIAN', seat: 0, cardId: cHi.id });
    s = dispatchAction(s, { type: 'RESPOND_PINDIAN', seat: 1, cardId: cLo.id });
    expect(s.lastEffect?.kind).toBe('pindian');
    expect(s.lastEffect?.cards?.length).toBe(2);
    expect(s.lastEffect?.cards?.[0].winner).toBe(true);
    expect(s.lastEffect?.cards?.[1].winner).toBe(false);
    expect(s.lastEffect?.outcomeText).toBeTruthy();

    // 2. 五谷丰登 PICK_WUGU_CARD card_clash VFX payload
    const wCard = makeCard('wg_vfx_1', '桃', 'heart', 3);
    s.pendingPrompt = { kind: 'WUGU_PICK', sourceSeat: 0, queue: [0, 1], cards: [wCard], takenLog: [] };
    s = dispatchAction(s, { type: 'PICK_WUGU_CARD', seat: 0, cardId: wCard.id });
    expect(s.lastEffect?.kind).toBe('card_clash');
    expect(s.lastEffect?.cards?.[0].name).toBe('桃');

    // 3. Normal-mode AI托管 allows bot controller to drive seat 0
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s = dispatchAction(s, { type: 'TOGGLE_SEAT_BOT', seat: 0, isBot: true });
    expect(s.players[0].isBot).toBe(true);
    expect(s.players[0].isManaged).toBe(true);
    const botAct = computeBotAction(s);
    expect(botAct).not.toBeNull();
  });

  it('emits multi-card fan VFX for 神吕蒙【涉猎】 and 【攻心】 (4P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'shenglumeng',
      seatGenerals: { 0: 'shenglumeng', 1: 'caocao', 2: 'guanyu', 3: 'simayi' },
      southFormation: generatePresetFormation(0, 'balanced', 9801),
      southDingque: 'wan',
      firstSeat: 0,
      seed: 9801,
    });
    // 神吕蒙【攻心】 emits card_clash with heart drop preview
    const hCard = makeCard('gx_h1', '桃', 'heart', 3);
    const sCard = makeCard('gx_s1', '杀', 'spade', 7);
    s.players[1].mainHand = [hCard, sCard];
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'gongxin', targetSeat: 1 });
    expect(s.lastEffect?.kind).toBe('card_clash');
    expect(s.lastEffect?.subTitle).toBe('神吕蒙·攻心');
    expect(s.lastEffect?.cards?.length).toBeGreaterThanOrEqual(1);
    expect(s.lastEffect?.cards?.[0].winner).toBe(false);

    // 神吕蒙【涉猎】 triggers on draw phase (END_TURN loop back to seat 0)
    s.players[0].mainHand = [];
    s.mainDeck.push(
      makeCard('sl_1', '杀', 'spade', 2),
      makeCard('sl_2', '闪', 'spade', 4),
      makeCard('sl_3', '桃', 'heart', 3),
      makeCard('sl_4', '决斗', 'club', 1),
      makeCard('sl_5', '酒', 'diamond', 9)
    );
    s.players[0].mahjongHand = [];
    s.currentSeat = 3;
    s.turnPhase = 'end_mahjong';
    // Direct draw-phase verification via onTurnStart/draw happens on next turn:
    s.players[0].generalId = 'shenglumeng';
    s.players[1].isBot = true;
    s.players[2].isBot = true;
    s.players[3].isBot = true;
    s.players[0].isBot = true;
    let sawShelie = false;
    for (let i = 0; i < 40 && s.phase === 'playing'; i++) {
      const act = computeBotAction(s);
      if (!act) break;
      s = dispatchAction(s, act);
      if (s.lastEffect?.subTitle === '神吕蒙·涉猎') {
        sawShelie = true;
        expect(s.lastEffect.kind).toBe('card_clash');
        expect(s.lastEffect.cards?.length).toBe(5);
        expect(s.lastEffect.cards?.some((c) => c.winner === true)).toBe(true);
        break;
      }
    }
    expect(sawShelie).toBe(true);
  });
});

