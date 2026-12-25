import { describe, expect, it } from 'vitest';
import { formatSeatLabel } from '../types';
import {
  TOPOLOGY,
  campLocalToGlobal,
  generatePresetFormation,
  getLegalMoves,
  getMissileEligibleTargets,
  getMobileNonFlagNodes,
  getOutsideCampNonFlagNodes,
  getReviveEligibleNodeIds,
  getSeatPieceCount,
  getTrickEligibleTargets,
  nodeId,
  resolvePieceCombat,
  validateCampFormation,
} from '../boardTopology';
import { createMainDeck } from '../junzhengDeck';
import { analyzeCombo } from '../doudizhu';
import { canPlayAsUno, isUnoPlayableCard } from '../uno';
import { checkHu, createMahjongWall, getTingTiles } from '../mahjong';
import {
  canBonusAttackWithChess,
  canCardBeWuxie,
  createInitialState,
  dispatchAction,
  getEffectiveHandLimit,
  getRemainingChessMoves,
  getRevivablePieceKinds,
  getScoutEligibleNodeIds,
  hasAwakened,
  hasEffectiveBagua,
  hasGeneral,
  hasUsedLimited,
  isCardUsableAsSha,
  pickBestGeneralForSeat,
} from '../gameEngine';
import { ALL_GENERAL_PACKS, GENERALS, PLAYABLE_GENERAL_IDS, getEnabledGeneralIds } from '../generals';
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

const makeTile = (id: string, suit: MahjongTile['suit'], value: MahjongTile['value']): MahjongTile => ({
  id,
  suit,
  value,
});

describe('2P Luzhanqi 12×5 Board Topology', () => {
  it('has exactly 60 nodes, 3 frontline crossings open, and 2 山界 gaps blocked', () => {
    expect(TOPOLOGY.nodeList.length).toBe(60);
    // Frontline open crossings: cols 0, 2, 4
    for (const c of [0, 2, 4]) {
      expect(TOPOLOGY.railAdj[nodeId(5, c)]).toContain(nodeId(6, c));
      expect(TOPOLOGY.roadAdj[nodeId(5, c)]).toContain(nodeId(6, c));
    }
    // 山界 blocked: cols 1, 3
    for (const c of [1, 3]) {
      expect(TOPOLOGY.railAdj[nodeId(5, c)]).not.toContain(nodeId(6, c));
      expect(TOPOLOGY.roadAdj[nodeId(5, c)]).not.toContain(nodeId(6, c));
    }
  });

  it('validates all preset formations and frontline rail traversal', () => {
    for (const style of ['balanced', 'aggressive', 'defensive', 'random'] as const) {
      expect(validateCampFormation(0, generatePresetFormation(0, style, 999)).valid).toBe(true);
      expect(validateCampFormation(1, generatePresetFormation(1, style, 999)).valid).toBe(true);
    }
    const board: BoardState = {};
    for (const n of TOPOLOGY.nodeList) board[n.id] = null;
    board[nodeId(6, 0)] = { id: 's_eng', owner: 0, kind: 'engineer', revealed: true };
    board[nodeId(5, 0)] = null;
    board[nodeId(1, 0)] = { id: 'n_mine', owner: 1, kind: 'mine', revealed: true };
    expect(getLegalMoves(board, nodeId(6, 0), 0, false)).toContain(nodeId(1, 0));
    expect(resolvePieceCombat(board[nodeId(6, 0)]!, board[nodeId(1, 0)]!, false).result).toBe('attacker_wins');

    // Camp local-to-global sanity
    expect(campLocalToGlobal(0, 0, 0)).toEqual([6, 0]);
    expect(campLocalToGlobal(1, 0, 0)).toEqual([5, 4]);
  });
});

describe('2P Fusion Engine Core Mechanics', () => {
  it('ships exact 376 main cards and 48 fast mahjong tiles (wan+tiao ranks 1-6), UNO 2-9 only as poker', () => {
    const deck = createMainDeck();
    expect(deck.length).toBe(376);
    const sgs = deck.filter((c) => c.category !== 'poker' && c.category !== 'joker' && c.category !== 'uno');
    expect(sgs.length).toBe(160);
    expect(sgs.filter((c) => c.suit === 'heart').length).toBe(40);
    expect(sgs.filter((c) => c.suit === 'diamond').length).toBe(40);
    expect(sgs.filter((c) => c.suit === 'spade').length).toBe(40);
    expect(sgs.filter((c) => c.suit === 'club').length).toBe(40);
    expect(sgs.filter((c) => c.name === '朱雀羽扇').length).toBe(1);
    expect(sgs.filter((c) => c.suit === 'heart' && c.rank === 1).map((c) => c.name).sort()).toEqual(['万箭齐发', '无懈可击', '桃园结义'].sort());
    expect(sgs.filter((c) => c.suit === 'heart' && c.rank === 12).map((c) => c.name).sort()).toEqual(['桃', '过河拆桥', '闪电', '闪'].sort());
    expect(sgs.filter((c) => c.suit === 'diamond' && c.rank === 1).map((c) => c.name).sort()).toEqual(['诸葛连弩', '决斗', '朱雀羽扇'].sort());
    expect(sgs.filter((c) => c.suit === 'diamond' && c.rank === 12).map((c) => c.name).sort()).toEqual(['桃', '方天画戟', '无懈可击', '火攻'].sort());
    expect(sgs.filter((c) => c.suit === 'spade' && c.rank === 2).map((c) => c.name).sort()).toEqual(['雌雄双股剑', '八卦阵', '寒冰剑', '藤甲'].sort());
    expect(sgs.filter((c) => c.suit === 'club' && c.rank === 2).map((c) => c.name).sort()).toEqual(['杀', '八卦阵', '仁王盾', '藤甲'].sort());
    const wall = createMahjongWall();
    expect(wall.length).toBe(48);
    expect(wall.some((t) => t.suit === 'tong')).toBe(false);
    expect(wall.every((t) => t.value >= 1 && t.value <= 6)).toBe(true);
    const topRed5 = deck.find((c) => c.unoNumber === 5 && c.unoColor === 'red')!;
    expect(isUnoPlayableCard(makeCard('bad_j', '杀', 'heart', 11))).toBe(false);
    expect(canPlayAsUno(makeCard('ok_7', '火杀', 'heart', 7), topRed5, 'red')).toBe(true);
    const u7 = deck.find((c) => c.unoNumber === 7)!;
    const pk7 = makeCard('pk7', '扑克', 'spade', 7, { category: 'poker' });
    expect(analyzeCombo([u7, pk7])?.type).toBe('pair');
  });

  it('deals 7 Mahjong tiles with no dingque and allows fast 8-tile & 5-tile Hu', () => {
    const s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 777),
      firstSeat: 0,
      deferFirstTurn: true,
      seed: 777,
    });
    expect(s.players[0].mahjongHand.length).toBe(7);
    expect(s.players[1].mahjongHand.length).toBe(7);
    expect(s.players[0].dingque).toBeNull();
    expect(s.players[1].dingque).toBeNull();
    expect(s.mahjongDrawCount).toBe(0);
    expect(s.mahjongRound).toBe(1);
    expect(s.mahjongWall.length).toBe(48 - 14);

    // 8-tile mixed wan+tiao hand (2 melds + 1 pair, no dingque!) wins cleanly!
    const fast8HuHand: MahjongTile[] = [
      makeTile('w1', 'wan', 1), makeTile('w2', 'wan', 2), makeTile('w3', 'wan', 3),
      makeTile('t1', 'tiao', 2), makeTile('t2', 'tiao', 3), makeTile('t3', 'tiao', 4),
      makeTile('t4', 'tiao', 6), makeTile('t5', 'tiao', 6),
    ];
    expect(checkHu(fast8HuHand, [], null).canHu).toBe(true);

    // 5-tile post-碰 hand also wins cleanly!
    const fast5HuHand: MahjongTile[] = [
      makeTile('p1', 'wan', 4), makeTile('p2', 'wan', 5), makeTile('p3', 'wan', 6),
      makeTile('p4', 'tiao', 2), makeTile('p5', 'tiao', 2),
    ];
    expect(checkHu(fast5HuHand, [{ type: 'peng', tiles: [makeTile('m1', 'tiao', 5), makeTile('m2', 'tiao', 5), makeTile('m3', 'tiao', 5)] }], null).canHu).toBe(true);

    // getTingTiles only returns ranks 1..6 in 2P fast mode
    const ting = getTingTiles(fast8HuHand.slice(0, 7), [], null);
    expect(ting).toContain('tiao_6');
    expect(ting.every((k) => Number(k.split('_')[1]) <= 6)).toBe(true);
  });

  it('requires manual DISCARD_HAND selection, supports UNO stack, REVIVE_PIECE_PICK & FLAG_DYING_RESCUE', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangfei',
      southFormation: generatePresetFormation(0, 'balanced', 801),
      firstSeat: 0,
      seed: 801,
    });
    s.unoActiveColor = 'green';
    s.players[0].isBot = false;
    s.players[1].isBot = false;

    // 1. 张飞 base move budget is strictly 1 (never inflated by 【杀】 count!)
    const s1 = makeCard('s1', '杀', 'heart', 7);
    const s2 = makeCard('s2', '杀', 'diamond', 8);
    const k1 = makeCard('k1', '桃', 'heart', 4);
    const k2 = makeCard('k2', '闪', 'diamond', 2);
    const k3 = makeCard('k3', '闪', 'club', 2);
    const k4 = makeCard('k4', '桃', 'diamond', 5);
    const k5 = makeCard('k5', '酒', 'spade', 3);
    const k6 = makeCard('k6', '杀', 'club', 7);
    const d1 = makeCard('d1', '扑克', 'club', 3, { category: 'poker' });
    const d2 = makeCard('d2', '扑克', 'club', 4, { category: 'poker' });
    s.players[0].mainHand = [s1, s2, k1, k2, k3, k4, k5, k6, d1, d2];
    expect(getRemainingChessMoves(s, 0)).toBe(1);

    // 2. Manual DISCARD_HAND (handLimit = 2×4 = 8, so 10 cards -> discard 2)
    s.turnFlags.movedPiece = true;
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.pendingPrompt?.kind).toBe('DISCARD_HAND');
    expect(dispatchAction(s, { type: 'DISCARD_MAIN_CARDS', seat: 0, cardIds: [d1.id] })).toBe(s);
    s = dispatchAction(s, { type: 'DISCARD_MAIN_CARDS', seat: 0, cardIds: [d1.id, d2.id] });
    expect(s.players[0].mainHand.map((c) => c.id)).toEqual([
      s1.id, s2.id, k1.id, k2.id, k3.id, k4.id, k5.id, k6.id,
    ]);
    expect(s.turnPhase).toBe('end_mahjong');

    // 3. UNO stack + REVIVE_PIECE_PICK
    s.turnPhase = 'action';
    s.players[0].mainHand = [makeCard('u_one', '闪', 'club', 2)];
    s = dispatchAction(s, { type: 'CALL_UNO', seat: 0 });
    expect(s.players[0].unoStack).toBe(1);
    const dropped = Object.entries(s.board)
      .filter(([, p]) => p && p.owner === 0 && p.kind !== 'flag' && p.kind !== 'mine')
      .slice(0, 2)
      .map(([id]) => id);
    s.board[dropped[0]] = null;
    s.board[dropped[1]] = null;
    s.players[0].fallenPieces = ['commander', 'bomb'];
    const before = getSeatPieceCount(s.board, 0);
    s = dispatchAction(s, { type: 'USE_UNO_STACK', seat: 0, effect: 'peach' });
    expect(s.pendingPrompt?.kind).toBe('REVIVE_PIECE_PICK');
    s = dispatchAction(s, { type: 'PICK_REVIVE_PIECE', seat: 0, pieceKind: 'bomb' });
    expect(s.pendingPrompt?.kind).toBe('REVIVE_NODE_PICK');
    const campSlot = TOPOLOGY.campNodesBySeat[0].find((n) => n.kind === 'camp' && !s.board[n.id])!.id;
    // Out-of-territory enemy node MUST be rejected
    expect(dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: nodeId(2, 2) })).toBe(s);
    // Reviving into own empty 行营 camp IS allowed!
    s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: campSlot });
    expect(s.board[campSlot]?.kind).toBe('bomb');
    expect(getSeatPieceCount(s.board, 0)).toBe(before + 1);
    expect(s.players[0].fallenPieces).toEqual(['commander']);

    // Verify full own-territory blocks revival completely
    const savedBoard = { ...s.board };
    for (const n of TOPOLOGY.campNodesBySeat[0]) {
      if (!s.board[n.id]) s.board[n.id] = { id: `fill2_${n.id}`, owner: 0, kind: 'engineer', revealed: true };
    }
    expect(getReviveEligibleNodeIds(s.board, 0)).toEqual([]);
    expect(getRevivablePieceKinds(s, 0)).toEqual([]);
    s.board = savedBoard;

    // 4. 2P UNO Reverse skips opponent
    const rev = makeCard('u_rev', 'UNO反转', 'uno', 0, { unoColor: 'green', unoAction: 'reverse' });
    s.players[0].mainHand = [rev, makeCard('u_keep', '闪', 'club', 9)];
    s.players[1].mainHand = [];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: rev.id });
    expect(s.skipSeats).toContain(1);

    // 5. 军旗濒死自救 with 酒 destroys flag-capturing piece!
    const flagId = nodeId(11, 1);
    const atkId = nodeId(10, 1);
    s.board[flagId] = { id: 'my_flag', owner: 0, kind: 'flag', revealed: false };
    s.board[atkId] = { id: 'n_cmd', owner: 1, kind: 'commander', revealed: true };
    const nSha = makeCard('n_sha', '杀', 'heart', 5);
    s.players[1].mainHand = [nSha, makeCard('n_keep', '闪', 'club', 2)];
    s.players[0].mainHand = [makeCard('s_wine', '酒', 'spade', 3), makeCard('s_keep', '闪', 'diamond', 5)];
    s.currentSeat = 1;
    s.turnPhase = 'action';
    s.turnFlags.movedPiece = false;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.playedShaCount = 0;
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 1, fromId: atkId, toId: flagId, shaCardId: nSha.id });
    s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    expect(s.pendingPrompt?.kind).toBe('FLAG_DYING_RESCUE');
    s = dispatchAction(s, { type: 'RESPOND_FLAG_DYING', seat: 0, save: true, cardId: 's_wine' });
    expect(s.board[flagId]?.id).toBe('my_flag');
    expect(s.board[atkId]).toBeNull();

    // 6. 明杠 draws replacement tile & supports 杠上开花
    s.currentSeat = 0;
    s.turnPhase = 'end_mahjong';
    s.turnFlags.discardedMahjong = false;
    s.players[0].dingque = 'wan';
    s.players[1].dingque = 'wan';
    s.players[0].mahjongHand = [makeTile('g_d1', 'tong', 5), makeTile('g_k1', 'tiao', 9)];
    s.players[1].mahjongHand = [
      makeTile('mg1', 'tong', 5), makeTile('mg2', 'tong', 5), makeTile('mg3', 'tong', 5),
      makeTile('mg4', 'tiao', 1), makeTile('mg5', 'tiao', 1), makeTile('mg6', 'tiao', 1),
      makeTile('mg7', 'tiao', 2), makeTile('mg8', 'tiao', 2), makeTile('mg9', 'tiao', 2),
      makeTile('mg10', 'tiao', 3), makeTile('mg11', 'tiao', 3), makeTile('mg12', 'tiao', 3),
      makeTile('mg13', 'tiao', 4),
    ];
    s.mahjongWall.push(makeTile('gk_draw', 'tiao', 4));
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: 'g_d1' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_CLAIM');
    s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: 1, decision: 'gang' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_GANG_DISCARD');
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 1, action: 'zimo_hu' });
    expect(s.players[1].huCount).toBe(1);
    expect(s.logs.some((l) => l.text.includes('杠上开花'))).toBe(true);

    // 7. 方天画戟 in 1v1 sweeps opponent's outside-camp piece
    expect(getTrickEligibleTargets(s.board, 1).length).toBeGreaterThan(0);

    // 8. Emptying hand triggers UNO burst WITHOUT auto-drawing 4 cards
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.pendingPrompt = null;
    s.unoActiveColor = 'red';
    const lastUno = makeCard('u_last_0', 'UNO数字5', 'uno', 5, { unoColor: 'red', unoNumber: 5 });
    s.players[0].mainHand = [lastUno];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: lastUno.id });
    expect(s.players[0].mainHand.length).toBe(0);
    expect(s.players[0].unoCalled).toBe(false);
  });
});

describe('Headless 2-Bot Stress Simulation', () => {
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
      const maxSteps = 500;
      while (s.phase === 'playing' && s.turn < 60 && steps < maxSteps) {
        const action = computeBotAction(s);
        expect(action).not.toBeNull();
        const next = dispatchAction(s, action!);
        expect(next).not.toBe(s);
        s = next;
        steps++;
      }
      expect(steps).toBeGreaterThan(40);
      expect(s.turn).toBeGreaterThan(8);
      expect(s.logs.length).toBeGreaterThan(15);
    }
  });
});

describe('2P Phase 1 Mechanics: 司马懿【鬼才】, UNO Hand Limit & Draw-Phase 【突袭】', () => {
  it('supports SIMAYI_GUICAI with Poker card and populates lastJudge', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'simayi',
      southFormation: generatePresetFormation(0, 'balanced', 901),
      firstSeat: 0,
      seed: 901,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = false;
    s.players[1].equipment.armor = makeCard('bg_2p', '八卦阵', 'spade', 2, { category: 'armor' });
    const pkRed = makeCard('pk_r', '♥6', 'heart', 6, { category: 'poker' });
    s.players[0].mainHand = [pkRed];
    s.mainDeck.push(makeCard('blk_2p', '杀', 'spade', 8));
    const fromId = nodeId(6, 2);
    const toId = nodeId(5, 2);
    s.board[fromId] = { id: 'p0_c', owner: 0, kind: 'commander', revealed: true };
    s.board[toId] = { id: 'p1_p', owner: 1, kind: 'platoon', revealed: true };

    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId, toId });
    expect(s.pendingPrompt?.kind).toBe('SIMAYI_GUICAI');
    s = dispatchAction(s, { type: 'RESPOND_GUICAI', seat: 0, cardId: pkRed.id });
    expect(s.lastJudge?.replacedCard?.id).toBe(pkRed.id);
    expect(s.lastJudge?.hit).toBe(true);
    expect(s.board[toId]?.id).toBe('p1_p');
  });

  it('adds +1 hand limit per UNO stack and triggers draw-phase TUXI_CHOICE (max 1 target)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangliao',
      southFormation: generatePresetFormation(0, 'balanced', 902),
      firstSeat: 0,
      seed: 902,
    });
    expect(s.pendingPrompt?.kind).toBe('TUXI_CHOICE');
    if (s.pendingPrompt?.kind === 'TUXI_CHOICE') {
      expect(s.pendingPrompt.maxTargets).toBe(1);
    }
    const beforeSelf = s.players[0].mainHand.length;
    const beforeOpp = s.players[1].mainHand.length;
    s = dispatchAction(s, { type: 'RESPOND_TUXI', seat: 0, targetSeats: [1] });
    expect(s.players[1].mainHand.length).toBe(beforeOpp - 1);
    expect(s.players[0].mainHand.length).toBe(beforeSelf + 4); // stole 1 + drew 3

    s.players[0].unoStack = 2;
    expect(getEffectiveHandLimit(s.players[0])).toBe(10);
  });

  it('executes DDZ moqie as discard-first then draw-1 so 11-tile Hu succeeds', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 903),
      firstSeat: 0,
      seed: 903,
    });
    s.players[0].extraBasicBonus = 1;
    s.players[0].mahjongMelds = [];
    s.players[0].mahjongHand = [
      makeTile('m1', 'wan', 1), makeTile('m2', 'wan', 2), makeTile('m3', 'wan', 3),
      makeTile('m4', 'wan', 5), makeTile('m5', 'wan', 5), makeTile('m6', 'wan', 5),
      makeTile('m7', 'tiao', 2), makeTile('m8', 'tiao', 3), makeTile('m9', 'tiao', 4),
      makeTile('m10', 'tiao', 8), makeTile('m_drop', 'wan', 9),
    ];
    s.mahjongWall.push(makeTile('m_win', 'tiao', 8));
    s = dispatchAction(s, { type: 'USE_DDZ_STACK', seat: 0, effect: 'moqie' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_MOQIE_DISCARD');
    expect(s.players[0].mahjongHand.length).toBe(11); // Does NOT draw before discarding!
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: 'm_drop' });
    if (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      for (const opt of s.pendingPrompt.options) {
        s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: opt.seat, decision: 'pass' });
      }
    }
    expect(s.players[0].mahjongHand.length).toBe(11);
    const huBefore = s.players[0].huCount;
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.players[0].huCount).toBe(huBefore + 1);
  });
});

describe('2P Player-Chosen Card Selections & Non-Random Effects', () => {
  it('opens TRICK_ZONE_PICK for human hand-only target and steals exact handIndex', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 910),
      firstSeat: 0,
      seed: 910,
    });
    const sh = makeCard('sh2p', '顺手牵羊', 'spade', 3, { category: 'trick' });
    s.players[0].isBot = false;
    s.players[0].mainHand = [sh];
    s.players[1].mainHand = [
      makeCard('o0', '杀', 'spade', 7),
      makeCard('o1', '桃', 'heart', 4),
      makeCard('o2', '闪', 'diamond', 2),
    ];
    s.players[1].equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null };
    s.players[1].delayTricks = [];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: sh.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('TRICK_ZONE_PICK');
    s = dispatchAction(s, { type: 'PICK_TRICK_ZONE', seat: 0, zone: 'hand', handIndex: 2 });
    expect(s.players[0].mainHand.some((c) => c.id === 'o2')).toBe(true);
    expect(s.players[1].mainHand.map((c) => c.id)).toEqual(['o0', 'o1']);
  });

  it('prompts human 火攻 defender with HUOGONG_SHOW and supports SCOUT_PIECE_PICK & exact 突袭 handIndices', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangliao',
      southFormation: generatePresetFormation(0, 'balanced', 911),
      firstSeat: 0,
      seed: 911,
    });
    expect(s.pendingPrompt?.kind).toBe('TUXI_CHOICE');
    const exactCard = s.players[1].mainHand[2];
    s = dispatchAction(s, { type: 'RESPOND_TUXI', seat: 0, targetSeats: [1], handIndices: { 1: 2 } });
    expect(s.players[0].mainHand.some((c) => c.id === exactCard.id)).toBe(true);

    // Human 火攻 defender chooses exact card to show
    s.players[0].isBot = false;
    s.players[1].isBot = true;
    s.currentSeat = 1;
    s.turnPhase = 'action';
    const hg = makeCard('hg2p', '火攻', 'heart', 3, { category: 'trick' });
    s.players[1].mainHand = [hg];
    s.players[0].mainHand = [makeCard('a', '杀', 'club', 8), makeCard('b', '闪', 'diamond', 2)];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 1, cardId: hg.id, targetSeat: 0 });
    if (s.pendingPrompt?.kind === 'SGS_TRICK_REVERSE') {
      s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: s.pendingPrompt.targetSeat });
    }
    expect(s.pendingPrompt?.kind).toBe('HUOGONG_SHOW');
    s = dispatchAction(s, { type: 'SHOW_HUOGONG_CARD', seat: 0, cardId: 'b' });
    expect(s.pendingPrompt?.kind).toBe('HUOGONG_DISCARD');
    if (s.pendingPrompt?.kind === 'HUOGONG_DISCARD') {
      expect(s.pendingPrompt.shownCard.id).toBe('b');
    }
  });
});

describe('2P Synchronized Opening Dice & Perspective Labels', () => {
  it('enforces turn-by-turn ROLL_OPENING_DICE and advances on CONFIRM_OPENING_DICE', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 950),
      deferFirstTurn: true,
      seed: 950,
    });
    expect(s.turn).toBe(0);
    expect(s.openingDiceSession?.contenders).toEqual([0, 1]);

    // Out-of-turn roll (seat 1 before seat 0) is rejected!
    const before = s;
    s = dispatchAction(s, { type: 'ROLL_OPENING_DICE', seat: 1 });
    expect(s).toBe(before);

    // Roll turn-by-turn until unique winner (handles ties cleanly)
    let guard = 0;
    while (s.openingDiceSession && s.openingDiceSession.winnerSeat === null && guard++ < 20) {
      const active = s.openingDiceSession.contenders[s.openingDiceSession.queueIdx];
      s = dispatchAction(s, { type: 'ROLL_OPENING_DICE', seat: active, power: 0.7, dirX: 1, dirY: 0 });
    }
    expect(s.openingDiceSession?.winnerSeat).not.toBeNull();
    const winner = s.openingDiceSession!.winnerSeat!;
    s = dispatchAction(s, { type: 'CONFIRM_OPENING_DICE', seat: winner });
    expect(s.openingDiceSession).toBeNull();
    expect(s.turn).toBe(1);
    expect(s.currentSeat).toBe(winner);
  });

  it('formats seat labels accurately from both 南军 and 北军 perspectives', () => {
    expect(formatSeatLabel(0, 0, false, '张三')).toBe('南军·张三（我方）');
    expect(formatSeatLabel(1, 0, false, '李四')).toBe('北军·李四（对手）');
    expect(formatSeatLabel(1, 1, false, '李四')).toBe('北军·李四（我方）');
    expect(formatSeatLabel(0, 1, false, '张三')).toBe('南军·张三（对手）');
    expect(formatSeatLabel(1, 0, true, 'AI 北军')).toBe('北军（AI）');
  });

  it('launches disjoint synchronized OpeningGeneralSession after dice when enableGenerals is true', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhangfei',
      southFormation: generatePresetFormation(0, 'balanced', 955),
      seatBots: [false, false],
      deferFirstTurn: true,
      seed: 955,
    });
    let guard = 0;
    while (s.openingDiceSession && s.openingDiceSession.winnerSeat === null && guard++ < 20) {
      const active = s.openingDiceSession.contenders[s.openingDiceSession.queueIdx];
      s = dispatchAction(s, { type: 'ROLL_OPENING_DICE', seat: active });
    }
    const winner = s.openingDiceSession!.winnerSeat!;
    s = dispatchAction(s, { type: 'CONFIRM_OPENING_DICE', seat: winner });
    expect(s.turn).toBe(0);
    expect(s.openingGeneralSession).toBeTruthy();
    const p0 = s.openingGeneralSession!.candidates[0]!;
    const p1 = s.openingGeneralSession!.candidates[1]!;
    expect(p0.length).toBeGreaterThanOrEqual(3);
    expect(p1.length).toBeGreaterThanOrEqual(3);
    // Disjoint candidate pools!
    expect(p0.some((id) => p1.includes(id))).toBe(false);

    s = dispatchAction(s, { type: 'PICK_OPENING_GENERAL', seat: 0, generalId: p0[0] });
    expect(s.turn).toBe(0);
    // Attempt to pick the same general as seat 0 -> strictly rejected!
    expect(dispatchAction(s, { type: 'PICK_OPENING_GENERAL', seat: 1, generalId: p0[0] })).toBe(s);
    s = dispatchAction(s, { type: 'PICK_OPENING_GENERAL', seat: 1, generalId: p1[0] });
    expect(s.openingGeneralSession).toBeNull();
    expect(s.turn).toBe(1);
    expect(s.players[0].generalId).toBe(p0[0]);
    expect(s.players[1].generalId).toBe(p1[0]);
    expect(s.players[0].generalId).not.toBe(s.players[1].generalId);
  });

  it('discards & exposes winning tile on Hu, redraws on moqie Hu, and tracks isManaged on TOGGLE_SEAT_BOT', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 990),
      firstSeat: 0,
      seed: 990,
    });
    const makeWinningHand11 = (prefix: string) => [
      { id: `${prefix}_1`, suit: 'wan' as const, value: 1 as const },
      { id: `${prefix}_2`, suit: 'wan' as const, value: 1 as const },
      { id: `${prefix}_3`, suit: 'wan' as const, value: 1 as const },
      { id: `${prefix}_4`, suit: 'wan' as const, value: 2 as const },
      { id: `${prefix}_5`, suit: 'wan' as const, value: 2 as const },
      { id: `${prefix}_6`, suit: 'wan' as const, value: 2 as const },
      { id: `${prefix}_7`, suit: 'tiao' as const, value: 4 as const },
      { id: `${prefix}_8`, suit: 'tiao' as const, value: 4 as const },
      { id: `${prefix}_9`, suit: 'tiao' as const, value: 4 as const },
      { id: `${prefix}_10`, suit: 'tiao' as const, value: 8 as const },
      { id: `${prefix}_win`, suit: 'tiao' as const, value: 8 as const },
    ];
    s.players[0].mahjongHand = makeWinningHand11('m1');
    s.players[0].lastDrawnMahjongTileId = 'm1_win';
    s.players[0].huTiles = [];
    s.turnPhase = 'action';
    s.turnFlags.discardedMahjong = false;
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.players[0].huTiles?.some((t) => t.id === 'm1_win')).toBe(true);
    expect(s.players[0].mahjongRiver.some((t) => t.id === 'm1_win')).toBe(true);
    expect(s.turnFlags.discardedMahjong).toBe(true);
    expect(s.players[0].mahjongHand.length).toBe(10);

    // Moqie Hu redraws 1 tile immediately (stays 11)
    s.pendingPrompt = { kind: 'MAHJONG_MOQIE_DISCARD', seat: 0 };
    s.players[0].mahjongHand = makeWinningHand11('m2');
    s.players[0].lastDrawnMahjongTileId = 'm2_win';
    s.turnFlags.discardedMahjong = false;
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.players[0].huTiles?.some((t) => t.id === 'm2_win')).toBe(true);
    expect(s.players[0].mahjongHand.length).toBe(11);
    expect(s.turnFlags.discardedMahjong).toBe(false);

    s = dispatchAction(s, { type: 'TOGGLE_SEAT_BOT', seat: 1, isBot: true });
    expect(s.players[1].isBot).toBe(true);
    expect(s.players[1].isManaged).toBe(true);
    s = dispatchAction(s, { type: 'TOGGLE_SEAT_BOT', seat: 1, isBot: false });
    expect(s.players[1].isBot).toBe(false);
    expect(s.players[1].isManaged).toBe(false);
  });

  it('grants +1 unoStack when clearing the last UNO card from hand (and ignores non-UNO cards)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 992),
      firstSeat: 0,
      seed: 992,
    });
    s.turnPhase = 'action';
    s.unoTopCard = makeCard('u2p_top', '红 5', 'heart', 5, { category: 'uno', unoColor: 'red', unoNumber: 5 });
    s.unoActiveColor = 'red';
    const u1 = makeCard('u2p_1', '红 6', 'heart', 6, { category: 'uno', unoColor: 'red', unoNumber: 6 });
    const u2 = makeCard('u2p_2', '红 7', 'heart', 7, { category: 'uno', unoColor: 'red', unoNumber: 7 });
    const sgsNum = makeCard('s2p_n', '杀', 'heart', 7, { category: 'basic', unoColor: 'red' });
    s.players[0].mainHand = [u1, u2, sgsNum];
    s.players[0].unoStack = 0;

    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: u1.id });
    expect(s.players[0].unoStack).toBe(0);
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: sgsNum.id });
    expect(s.players[0].unoStack).toBe(0);
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: u2.id });
    expect(s.players[0].unoStack).toBe(1);

    // Non-UNO card when already 0 UNO cards does not add stack
    const sgsOnly = makeCard('s2p_only', '闪', 'heart', 7, { category: 'basic', unoColor: 'red' });
    s.players[0].mainHand = [sgsOnly];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 0, cardId: sgsOnly.id });
    expect(s.players[0].unoStack).toBe(1);

    // DDZ combo clearing the last UNO 2-9 card also grants +1 unoStack
    const uDdz = makeCard('u2p_d', '蓝 8', 'spade', 8, { category: 'uno', unoColor: 'blue', unoNumber: 8 });
    s.players[0].mainHand = [uDdz];
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: [uDdz.id] });
    expect(s.players[0].unoStack).toBe(2);
  });

  it('allows both players to pause and resume, blocking gameplay actions while paused', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 995),
      firstSeat: 0,
      seed: 995,
    });
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 0, paused: true });
    expect(s.pausedBy?.seat).toBe(0);
    expect(dispatchAction(s, { type: 'END_TURN', seat: 0 })).toBe(s);

    // Opponent (seat 1) can resume!
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 1, paused: false });
    expect(s.pausedBy).toBeNull();

    // Opponent (seat 1) can pause and seat 0 can resume!
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 1, paused: true });
    expect(s.pausedBy?.seat).toBe(1);
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 0, paused: false });
    expect(s.pausedBy).toBeNull();
  });

  it('triggers 流局 full re-deal and resets mahjongDrawCount when wall is exhausted (2P)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 996),
      firstSeat: 0,
      seed: 996,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = false;
    s.players[0].mahjongMelds = [{ type: 'peng', tiles: [makeTile('mp1', 'wan', 1), makeTile('mp2', 'wan', 1), makeTile('mp3', 'wan', 1)] }];
    s.players[0].mahjongRiver = [makeTile('mr1', 'wan', 2)];
    s.players[0].huTiles = [makeTile('mh1', 'wan', 3)];
    s.players[0].hasHu = true;
    s.players[0].huCount = 2;
    s.mahjongWall = [];
    s.mahjongDrawCount = 34;

    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s.players[0].mainHand = [];
    const discTile = s.players[0].mahjongHand[0];
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: discTile.id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const seat = s.pendingPrompt.options.find((o) => !s.pendingPrompt!.kind || !('decidedSeats' in s.pendingPrompt!) || !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat, decision: 'pass' });
    }
    expect(s.mahjongRound).toBe(2);
    expect(s.mahjongDrawCount).toBe(1);
    expect(s.mahjongWall.length).toBe(48 - 7 * 2 - 1);
    expect(s.players[1].mahjongHand.length).toBe(8);
    expect(s.players[0].mahjongHand.length).toBe(7);
    expect(s.players[0].mahjongMelds).toEqual([]);
    expect(s.players[0].mahjongRiver).toEqual([]);
    expect(s.players[0].huTiles).toEqual([]);
    expect(s.players[0].hasHu).toBe(false);
    expect(s.players[0].huCount).toBe(2);
  });

  it('implements 曹操【奸雄】: takes damaging card, and cardless free 杀 grants extra 杀 on Cao Cao turn (2P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'caocao',
      seatGenerals: { 0: 'caocao', 1: 'zhangfei' },
      southFormation: generatePresetFormation(0, 'balanced', 997),
      firstSeat: 1,
      seed: 997,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = false;
    s.players[0].mainHand = [];

    // 1. Physical card damage (火杀) -> Cao Cao captures exact card from discard!
    const atkNode = nodeId(5, 0);
    const defNode = nodeId(6, 0);
    const defNode2 = nodeId(6, 2);
    const atkNode2 = nodeId(5, 2);
    s.board[atkNode] = { id: 'n_atk1', owner: 1, kind: 'commander', revealed: true };
    s.board[defNode] = { id: 's_def1', owner: 0, kind: 'engineer', revealed: true };
    s.board[atkNode2] = { id: 'n_atk2', owner: 1, kind: 'corps', revealed: true };
    s.board[defNode2] = { id: 's_def2', owner: 0, kind: 'company', revealed: true };
    const fireSha = makeCard('test_fire_sha', '火杀', 'heart', 7, { element: 'fire' });
    s.players[1].mainHand = [fireSha];
    s.players[1].equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null };
    s.players[0].equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null };

    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 1, fromId: atkNode, toId: defNode, shaCardId: fireSha.id });
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    }
    expect(s.players[0].mainHand.some((c) => c.id === 'test_fire_sha')).toBe(true);
    expect(s.mainDiscard.some((c) => c.id === 'test_fire_sha')).toBe(false);
    expect(s.players[0].caocaoBonusSha ?? 0).toBe(0);

    // 2. Cardless free 杀 -> grants Cao Cao +1 caocaoBonusSha -> activates on his turn!
    s.players[1].mainHand = [];
    s.turnFlags.playedShaCount = 0;
    s.turnFlags.baseMovesUsed = 0;
    s.turnFlags.movedPiece = false;
    s.board[defNode2] = { id: 's_def2', owner: 0, kind: 'company', revealed: true };
    s.board[atkNode2] = { id: 'n_atk2', owner: 1, kind: 'corps', revealed: true };
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 1, fromId: atkNode2, toId: defNode2 });
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    }
    expect(s.players[0].caocaoBonusSha).toBe(1);

    // Advance to Cao Cao's turn -> caocaoExtraFreeSha === 1 allows 2 attacks in one turn!
    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 1, tileId: s.players[1].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const seat = s.pendingPrompt.options.find((o) => !('decidedSeats' in s.pendingPrompt!) || !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat, decision: 'pass' });
    }
    expect(s.currentSeat).toBe(0);
    expect(s.turnFlags.caocaoExtraFreeSha).toBe(1);
    expect(s.players[0].caocaoBonusSha).toBe(0);

    s.board[nodeId(6, 4)] = { id: 's_c1', owner: 0, kind: 'commander', revealed: true };
    s.board[nodeId(5, 4)] = { id: 'n_e1', owner: 1, kind: 'engineer', revealed: true };
    s.board[nodeId(6, 2)] = { id: 's_c2', owner: 0, kind: 'corps', revealed: true };
    s.board[nodeId(5, 2)] = { id: 'n_e2', owner: 1, kind: 'platoon', revealed: true };
    s.players[0].mainHand = [makeCard('cc2_keep', '桃', 'heart', 3)];
    s.players[1].mainHand = [];
    s.players[0].leBuSiShuActive = false;
    s.pendingPrompt = null;
    s.turnPhase = 'action';
    // 1st attack uses regular free 杀
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: nodeId(6, 4), toId: nodeId(5, 4) });
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, accept: true });
    }
    expect(s.board[nodeId(5, 4)]?.id).toBe('s_c1');
    expect(canBonusAttackWithChess(s, 0)).toBe(true);
    // 2nd attack uses Cao Cao's extra cardless 杀!
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: nodeId(6, 2), toId: nodeId(5, 2) });
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 1, accept: true });
    }
    expect(s.board[nodeId(5, 2)]?.id).toBe('s_c2');
    expect(s.turnFlags.caocaoExtraFreeSha).toBe(0);
  });

  it('queues general swaps in 排兵布阵模式 and applies them before the next turn begins', () => {
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: false,
      benchMode: 'all12',
      enemyAutoSwap: false,
      playerGeneral: 'guanyu',
      seatGenerals: { 0: 'guanyu', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 1001),
      seatBots: [true, true],
      firstSeat: 1,
      seed: 1001,
    });
    expect(s.formationMode).toBe(true);
    expect(s.players[0].generalBench?.length).toBe(PLAYABLE_GENERAL_IDS.length);
    expect(PLAYABLE_GENERAL_IDS.length).toBe(591);
    expect(s.players[0].generalId).toBe('guanyu');

    // Queue swap to 张辽 mid-turn (even while paused!) — must NOT apply immediately
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 0, paused: true });
    s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'primary', generalId: 'zhangliao' });
    expect(s.players[0].generalId).toBe('guanyu');
    expect(s.players[0].pendingGeneralId).toBe('zhangliao');
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 0, paused: false });

    // End seat 1's turn -> swap activates BEFORE seat 0's draw phase (triggers 张辽【突袭】!)
    s.players[0].mainHand = [makeCard('t_k', '闪', 'heart', 2)];
    s.players[1].delayTricks = [];
    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 1, tileId: s.players[1].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const claimSeat = s.pendingPrompt.options.find(
        (o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat)
      )!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: claimSeat, decision: 'pass' });
    }
    expect(s.currentSeat).toBe(0);
    expect(s.players[0].generalId).toBe('zhangliao');
    expect(s.players[0].pendingGeneralId).toBeNull();
    expect(s.pendingPrompt?.kind).toBe('TUXI_CHOICE');
  });

  it('supports dual-general skill stacking (曹操+郭嘉, 孙权+刘备, 关羽+张飞)', () => {
    // 1. 曹操 + 郭嘉: piece killed by physical card triggers BOTH 奸雄 (card capture) AND 遗计 (draw 2)
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: true,
      benchMode: 'all12',
      enemyAutoSwap: false,
      playerGeneral: 'caocao',
      seatGenerals: { 0: 'caocao', 1: 'zhangfei' },
      seatSecondaryGenerals: { 0: 'guojia', 1: 'guanyu' },
      southFormation: generatePresetFormation(0, 'balanced', 1002),
      firstSeat: 1,
      seed: 1002,
    });
    expect(hasGeneral(s, s.players[0], 'caocao')).toBe(true);
    expect(hasGeneral(s, s.players[0], 'guojia')).toBe(true);
    // 关羽+张飞 combo: red card usable as 杀 + unlimited 杀
    const redCard = makeCard('gy_r', '桃', 'heart', 4);
    s.players[1].mainHand = [redCard];
    expect(isCardUsableAsSha(s, 1, redCard)).toBe(true);

    s.players[0].mainHand = [];
    const fireSha = makeCard('dg_f', '火杀', 'heart', 9, { element: 'fire' });
    s.players[1].mainHand = [fireSha, makeCard('dg_keep', '闪', 'club', 2)];
    s.players[0].equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null };
    s.players[1].equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null };
    s.board[nodeId(5, 0)] = { id: 'dg_atk', owner: 1, kind: 'commander', revealed: true };
    s.board[nodeId(6, 0)] = { id: 'dg_def', owner: 0, kind: 'engineer', revealed: true };
    s = dispatchAction(s, { type: 'MOVE_PIECE', seat: 1, fromId: nodeId(5, 0), toId: nodeId(6, 0), shaCardId: fireSha.id });
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    }
    expect(s.players[0].mainHand.some((c) => c.id === 'dg_f')).toBe(true);
    expect(s.players[0].mainHand.length).toBe(3); // 1 captured 火杀 + 2 from 遗计!

    // 2. 孙权 + 刘备: both 制衡 and 仁德 can be used in the same turn!
    let s2 = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: true,
      benchMode: 'all12',
      enemyAutoSwap: false,
      playerGeneral: 'sunquan',
      seatGenerals: { 0: 'sunquan', 1: 'caocao' },
      seatSecondaryGenerals: { 0: 'liubei', 1: 'simayi' },
      southFormation: generatePresetFormation(0, 'balanced', 1003),
      firstSeat: 0,
      seed: 1003,
    });
    const c1 = makeCard('sl1', '杀', 'spade', 7);
    const c2 = makeCard('sl2', '闪', 'diamond', 2);
    const c3 = makeCard('sl3', '桃', 'heart', 3);
    s2.players[0].mainHand = [c1, c2, c3];
    s2 = dispatchAction(s2, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'zhiheng', cardIds: [c1.id] });
    expect(s2.players[0].usedSkillsThisTurn).toContain('zhiheng');
    const [r1, r2] = s2.players[0].mainHand;
    s2 = dispatchAction(s2, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'rende', cardIds: [r1.id, r2.id] });
    expect(s2.players[0].usedSkillsThisTurn).toContain('rende');
  });

  it('runs 排兵布阵 dual-general smart-AI simulation smoothly without deadlocks', () => {
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: true,
      benchMode: 'all12',
      enemyAutoSwap: true,
      playerGeneral: 'sunquan',
      seatGenerals: { 0: 'sunquan', 1: 'caocao' },
      seatSecondaryGenerals: { 0: 'liubei', 1: 'simayi' },
      southFormation: generatePresetFormation(0, 'balanced', 1004),
      seatBots: [true, true],
      firstSeat: 0,
      seed: 1004,
    });
    let actions = 0;
    for (let i = 0; i < 160 && s.phase === 'playing'; i++) {
      if (i === 20) {
        s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'primary', generalId: 'zhangliao' });
      }
      if (i === 60) {
        s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'secondary', generalId: 'zhugeliang' });
      }
      const act = computeBotAction(s);
      if (!act) break;
      const next = dispatchAction(s, act);
      expect(next).not.toBe(s);
      s = next;
      actions += 1;
    }
    expect(actions).toBeGreaterThan(25);
    expect(s.turn).toBeGreaterThan(3);
  });
});

describe('风火林山 + 钟会 + 太阳神5牌观星 + 限定/觉醒技 (2P)', () => {
  const countAllCards = (st: ReturnType<typeof createInitialState>) => {
    const ids: string[] = [];
    const push = (c?: SgsCard | null) => { if (c) ids.push(c.id); };
    st.mainDeck.forEach(push);
    st.mainDiscard.forEach(push);
    st.players.forEach((p) => {
      p.mainHand.forEach(push);
      p.delayTricks.forEach(push);
      push(p.equipment.weapon);
      push(p.equipment.armor);
      push(p.equipment.horsePlus);
      push(p.equipment.horseMinus);
      Object.values(p.markerPiles ?? {}).forEach((pile) => pile.forEach(push));
    });
    if (st.pendingPrompt?.kind === 'GUANXING_PICK') {
      st.pendingPrompt.cards.forEach(push);
      st.pendingPrompt.pendingDelays.forEach(push);
    }
    return { total: ids.length, unique: new Set(ids).size };
  };

  it('triggers 太阳神 5-card 【观星】 before delay-trick judge, conserves deck, and puts chosen #1 card on top', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhugeliang',
      seatGenerals: { 0: 'zhugeliang', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 3001),
      firstSeat: 1,
      seed: 3001,
    });
    const before = countAllCards(s);
    const le = s.mainDeck.pop()!;
    s.players[0].delayTricks.push({ ...le, name: '乐不思蜀', category: 'delay' });
    const safeHeart = makeCard('gx_safe_h', '桃', 'heart', 3);
    s.mainDeck.push(safeHeart);
    s.players[1].delayTricks = [];
    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 1, tileId: s.players[1].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const cs = s.pendingPrompt.options.find((o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: cs, decision: 'pass' });
    }
    expect(s.pendingPrompt?.kind).toBe('GUANXING_PICK');
    if (s.pendingPrompt?.kind !== 'GUANXING_PICK') return;
    expect(s.pendingPrompt.cards).toHaveLength(5);

    const heartCard = s.pendingPrompt.cards.find((c) => c.id === 'gx_safe_h')!;
    expect(heartCard).toBeDefined();
    const rest = s.pendingPrompt.cards.filter((c) => c.id !== 'gx_safe_h');
    const topIds = [heartCard.id, rest[0].id, rest[1].id];
    const bottomIds = [rest[2].id, rest[3].id];

    s = dispatchAction(s, {
      type: 'RESPOND_GUANXING',
      seat: 0,
      topCardIds: topIds,
      bottomCardIds: bottomIds,
    });
    expect(s.players[0].leBuSiShuActive).toBe(false);
    expect(s.mainDeck[0].id).toBe(bottomIds[0]);
    expect(s.mainDeck[1].id).toBe(bottomIds[1]);
    const after = countAllCards(s);
    expect(after.total).toBe(before.total + 1);
    expect(after.unique).toBe(after.total);
  });

  it('tracks 钟会「权」marker pile (+handLimit), awakens 【自立】, and fires 【排异】', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zhonghui',
      seatGenerals: { 0: 'zhonghui', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 3002),
      firstSeat: 1,
      seed: 3002,
    });
    const baseLimit = getEffectiveHandLimit(s.players[0]);
    const pNodes = getTrickEligibleTargets(s.board, 0).slice(0, 3);
    s.players[1].delayTricks = [];
    for (let i = 0; i < 3; i++) {
      s.players[0].markerPiles = s.players[0].markerPiles ?? {};
      s.players[0].markerPiles['权'] = s.players[0].markerPiles['权'] ?? [];
      const card = s.mainDeck.pop()!;
      s.players[0].markerPiles['权'].push(card);
    }
    expect(pNodes.length).toBeGreaterThan(0);
    expect(getEffectiveHandLimit(s.players[0])).toBe(baseLimit + 3);
    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 1, tileId: s.players[1].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const cs = s.pendingPrompt.options.find((o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: cs, decision: 'pass' });
    }
    expect(hasAwakened(s.players[0], 'zili')).toBe(true);
    const beforeHand = s.players[0].mainHand.length;
    const beforeQuan = s.players[0].markerPiles?.['权']?.length ?? 0;
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'paiyi', targetSeat: 0 });
    expect(s.players[0].markerPiles?.['权']?.length ?? 0).toBe(beforeQuan - 1);
    expect(s.players[0].mainHand.length).toBe(beforeHand + 2);
  });

  it('tracks 邓艾「田」marker pile, awakens 【凿险】, and enables 【急袭】', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'dengai',
      seatGenerals: { 0: 'dengai', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 3003),
      firstSeat: 1,
      seed: 3003,
    });
    s.players[0].markerPiles = { 田: [s.mainDeck.pop()!, s.mainDeck.pop()!, s.mainDeck.pop()!] };
    s.players[1].delayTricks = [];
    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 1, tileId: s.players[1].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const cs = s.pendingPrompt.options.find((o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: cs, decision: 'pass' });
    }
    expect(hasAwakened(s.players[0], 'zaoxian')).toBe(true);
    s.players[1].mainHand = [makeCard('da_e1', '杀', 'club', 7)];
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'jixi', targetSeat: 1 });
    expect(s.players[0].markerPiles?.['田']?.length ?? 0).toBe(2);
    expect(s.players[0].usedSkillsThisTurn).toContain('jixi');
  });

  it('enforces once-per-game 限定技 for 庞统【涅槃】and 贾诩【乱武】', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'jiaxu',
      seatGenerals: { 0: 'jiaxu', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 3004),
      firstSeat: 0,
      seed: 3004,
    });
    s.players[1].mainHand = [];
    expect(hasUsedLimited(s.players[0], 'luanwu')).toBe(false);
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'luanwu' });
    expect(hasUsedLimited(s.players[0], 'luanwu')).toBe(true);
    const again = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'luanwu' });
    expect(again).toBe(s);

    let p = createInitialState({
      enableGenerals: true,
      playerGeneral: 'pangtong',
      seatGenerals: { 0: 'pangtong', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 3005),
      firstSeat: 1,
      seed: 3005,
    });
    const flagId = Object.keys(p.board).find((id) => p.board[id]?.owner === 0 && p.board[id]?.kind === 'flag')!;
    const flagNode = TOPOLOGY.nodes[flagId];
    p.board[flagId]!.revealed = true;
    const atkId = nodeId(flagNode.r - 1, flagNode.c);
    p.board[atkId] = { id: 'pt_atk', owner: 1, kind: 'platoon', revealed: true };
    p.players[0].mainHand = [];
    p.players[0].extraBasicBonus = 0;
    p.players[0].equipment.armor = null;
    p.players[0].chained = true;
    p.players[0].isBot = true;
    p = dispatchAction(p, { type: 'MOVE_PIECE', seat: 1, fromId: atkId, toId: flagId });
    expect(hasUsedLimited(p.players[0], 'niepan')).toBe(true);
    expect(p.players[0].eliminated).toBe(false);
    expect(p.players[0].chained).toBe(false);
    expect(p.players[0].mainHand.length).toBeGreaterThanOrEqual(3);
  });

  it('verifies 风火林山代表技能: 卧龙【八阵/看破】、张角【鬼道】无重复牌、祝融免疫南蛮、左慈【化身】', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'wolong',
      seatGenerals: { 0: 'wolong', 1: 'zhangjiao' },
      southFormation: generatePresetFormation(0, 'balanced', 3006),
      firstSeat: 0,
      seed: 3006,
    });
    s.players[0].equipment.armor = null;
    expect(hasEffectiveBagua(s, s.players[0])).toBe(true);
    expect(canCardBeWuxie(s, s.players[0], makeCard('wl_b', '杀', 'spade', 5))).toBe(true);
    expect(canCardBeWuxie(s, s.players[0], makeCard('wl_r', '杀', 'heart', 5))).toBe(false);

    const origJudge = makeCard('gd_orig', '闪', 'heart', 4);
    const blackRepl = makeCard('gd_blk', '杀', 'spade', 9);
    s.mainDiscard.push(origJudge);
    s.players[1].mainHand = [blackRepl];
    s.players[1].equipment.armor = null;
    const beforeTotal = countAllCards(s).total;
    s.pendingPrompt = {
      kind: 'SIMAYI_GUICAI',
      simayiSeat: 1,
      modifierKind: 'guidao',
      judgeTargetSeat: 0,
      trickName: '乐不思蜀',
      judgeCard: origJudge,
      delayCard: makeCard('gd_le', '乐不思蜀', 'spade', 6, { category: 'delay' }),
      remainingDelays: [],
    };
    const afterGuidao = dispatchAction(s, { type: 'RESPOND_GUICAI', seat: 1, cardId: blackRepl.id });
    expect(afterGuidao.players[1].mainHand.some((c) => c.id === 'gd_orig')).toBe(true);
    expect(afterGuidao.mainDiscard.filter((c) => c.id === 'gd_orig')).toHaveLength(0);
    expect(afterGuidao.mainDiscard.some((c) => c.id === 'gd_blk')).toBe(true);
    const counts = countAllCards(afterGuidao);
    expect(counts.total).toBe(counts.unique);
    // Exact conservation: delayCard was synthetic so +1 net card (origJudge moved Discard->Hand, blackRepl moved Hand->Discard)
    expect(counts.total).toBe(beforeTotal + 1);

    let zr = createInitialState({
      enableGenerals: true,
      playerGeneral: 'caocao',
      seatGenerals: { 0: 'caocao', 1: 'zhurong' },
      southFormation: generatePresetFormation(0, 'balanced', 3007),
      firstSeat: 0,
      seed: 3007,
    });
    const nm = makeCard('nm_t', '南蛮入侵', 'spade', 7, { category: 'trick' });
    zr.players[0].mainHand = [nm];
    zr.players[1].mainHand = [];
    zr = dispatchAction(zr, { type: 'PLAY_SGS_CARD', seat: 0, cardId: nm.id });
    expect(zr.pendingPrompt).toBeNull();

    let zc = createInitialState({
      enableGenerals: true,
      playerGeneral: 'zuoci',
      seatGenerals: { 0: 'zuoci', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 3008),
      firstSeat: 0,
      seed: 3008,
    });
    expect(zc.players[0].zuociAvatarGeneralId).toBeDefined();
    expect(zc.players[0].zuociAvatarGeneralId).not.toBe('zuoci');
  });

  it('runs 45-general Dual-General 排兵布阵 smart-AI stress simulation cleanly', () => {
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: true,
      benchMode: 'all12',
      enemyAutoSwap: true,
      playerGeneral: 'zhonghui',
      seatGenerals: { 0: 'zhonghui', 1: 'zhangjiao' },
      seatSecondaryGenerals: { 0: 'dengai', 1: 'wolong' },
      southFormation: generatePresetFormation(0, 'balanced', 3009),
      seatBots: [true, true],
      firstSeat: 0,
      seed: 3009,
    });
    let actions = 0;
    const swapList = ['zhugeliang', 'jiaxu', 'pangtong', 'zuoci', 'huangzhong', 'lusu', 'caoren', 'yuanshao'] as const;
    for (let i = 0; i < 220 && s.phase === 'playing'; i++) {
      if (i % 25 === 10) {
        s = dispatchAction(s, {
          type: 'QUEUE_GENERAL_SWAP',
          seat: 0,
          slot: i % 50 === 10 ? 'primary' : 'secondary',
          generalId: swapList[(i / 25) | 0],
        });
      }
      const act = computeBotAction(s);
      if (!act) break;
      const next = dispatchAction(s, act);
      expect(next).not.toBe(s);
      s = next;
      actions += 1;
    }
    expect(actions).toBeGreaterThan(25);
  });

  it('maps 4P 17x17 South formation coordinates onto 2P 12x5 board in 排兵布阵模式 so all 25 South pieces render', () => {
    const native2P = generatePresetFormation(0, 'balanced', 3010);
    const fake4PSouth: Record<string, (typeof native2P)[string]> = {};
    let flag4P = '';
    for (const [id, kind] of Object.entries(native2P)) {
      const [r, c] = id.split(',').map(Number);
      const id4P = `${r + 5},${c + 6}`;
      fake4PSouth[id4P] = kind;
      if (kind === 'flag') flag4P = id;
    }
    const s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: true,
      playerGeneral: 'guanyu',
      southFormation: fake4PSouth,
      seatBots: [true, true],
      firstSeat: 0,
      seed: 3010,
    });
    expect(getSeatPieceCount(s.board, 0)).toBe(25);
    expect(getSeatPieceCount(s.board, 1)).toBe(25);
    // Exact local flag position preserved!
    expect(s.board[flag4P]?.owner).toBe(0);
    expect(s.board[flag4P]?.kind).toBe('flag');
    // No stray 4P coordinate keys leaked into board!
    expect(Object.keys(s.board).every((id) => Boolean(TOPOLOGY.nodes[id]))).toBe(true);
  });
});

describe('Latest 11 Fixes: Missile Immunity, Pack Toggle, Mahjong VFX, UNO Reverse & Pending Swaps (2P)', () => {
  it('excludes enemy flags (even revealed), BOTH HQs, and camp pieces across 1st & 2nd+ 2P missiles and scout/mobile targeting', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 6001),
      firstSeat: 0,
      seed: 6001,
    });
    const northHqs = TOPOLOGY.campNodesBySeat[1].filter((n) => n.kind === 'hq').map((n) => n.id);
    expect(northHqs.length).toBe(2);
    const northFlagId = Object.keys(s.board).find((id) => s.board[id]?.owner === 1 && s.board[id]?.kind === 'flag')!;
    const northOtherHqId = northHqs.find((id) => id !== northFlagId)!;
    const northCampId = TOPOLOGY.campNodesBySeat[1].find((n) => n.kind === 'camp')!.id;
    const northOutsideId = getOutsideCampNonFlagNodes(s.board, 1)[0];
    const northCommanderId = Object.keys(s.board).find((id) => s.board[id]?.owner === 1 && s.board[id]?.kind === 'commander')!;
    s.board[northCampId] = { id: 'n_in_camp', owner: 1, kind: 'engineer', revealed: true };
    s.board[northOtherHqId] = { id: 'n_other_hq', owner: 1, kind: 'platoon', revealed: false };

    const scouts = getScoutEligibleNodeIds(s.board, 0);
    const mobiles = getMobileNonFlagNodes(s.board, 1);
    const targets1 = getMissileEligibleTargets(s.board, 0);
    for (const hqId of northHqs) {
      expect(scouts).not.toContain(hqId);
      expect(mobiles).not.toContain(hqId);
      expect(targets1).not.toContain(hqId);
    }
    expect(targets1).not.toContain(northCampId);
    expect(targets1).toContain(northOutsideId);

    // Multi-shot sequence: Missile #1 destroys North commander -> flag revealed -> Missile #2 STILL cannot hit revealed flag/other HQ/camp!
    s.pendingPrompt = { kind: 'MISSILE_TARGET', queue: [0, 0], sourceReason: '血流双响' };
    s = dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 0, targetNodeId: northCommanderId });
    expect(s.board[northFlagId]?.revealed).toBe(true);
    expect(s.players[1].flagRevealed).toBe(true);
    expect(s.pendingPrompt?.kind).toBe('MISSILE_TARGET');

    const targets2 = getMissileEligibleTargets(s.board, 0);
    expect(targets2).not.toContain(northFlagId);
    expect(targets2).not.toContain(northOtherHqId);
    expect(targets2).not.toContain(northCampId);
    expect(dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 0, targetNodeId: northFlagId })).toBe(s);
    expect(dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 0, targetNodeId: northOtherHqId })).toBe(s);
    expect(dispatchAction(s, { type: 'LAUNCH_MISSILE', seat: 0, targetNodeId: northCampId })).toBe(s);
  });

  it('filters general pools & benches strictly to enabledPacks: ["标准"] (2P)', () => {
    const stdIds = new Set(getEnabledGeneralIds(['标准']));
    expect(stdIds.size).toBe(30);
    for (const id of stdIds) {
      expect(GENERALS[id].pack).toBe('标准');
    }
    const s = createInitialState({
      enableGenerals: true,
      enabledPacks: ['标准'],
      formationMode: true,
      playerGeneral: 'zhonghui',
      southFormation: generatePresetFormation(0, 'balanced', 6002),
      firstSeat: 0,
      seed: 6002,
    });
    for (const p of s.players) {
      expect(stdIds.has(p.generalId)).toBe(true);
      if (p.generalBench) {
        expect(p.generalBench.every((gid) => stdIds.has(gid))).toBe(true);
      }
    }
  });

  it('emits mj_peng and mj_hu VFX events in 2P mode', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 6003),
      firstSeat: 0,
      seed: 6003,
    });
    s.players[0].mahjongHand = [makeTile('m2_d', 'wan', 3), makeTile('m2_k', 'tiao', 6)];
    s.players[1].mahjongHand = [makeTile('m2_p1', 'wan', 3), makeTile('m2_p2', 'wan', 3), makeTile('m2_p3', 'tiao', 2)];
    s.players[0].mainHand = [];
    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: 'm2_d' });
    expect(s.pendingPrompt?.kind).toBe('MAHJONG_CLAIM');
    s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: 1, decision: 'peng' });
    expect(s.lastEffect?.kind).toBe('mj_peng');

    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    s.players[0].mahjongMelds = [];
    s.players[0].mahjongHand = [
      makeTile('mh2_1', 'wan', 1), makeTile('mh2_2', 'wan', 1), makeTile('mh2_3', 'wan', 1),
      makeTile('mh2_4', 'wan', 2), makeTile('mh2_5', 'wan', 2), makeTile('mh2_6', 'wan', 2),
      makeTile('mh2_7', 'tiao', 4), makeTile('mh2_8', 'tiao', 4),
    ];
    s.players[0].lastDrawnMahjongTileId = 'mh2_8';
    s = dispatchAction(s, { type: 'SELF_MAHJONG_ACTION', seat: 0, action: 'zimo_hu' });
    expect(s.lastEffect?.kind).toBe('mj_hu');
  });

  it('enforces canPlayAsUno on UNO Reverse, reverses 顺手牵羊/借刀(weaponless), and allows off-turn Reverse (2P)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 6004),
      firstSeat: 0,
      seed: 6004,
    });
    s.players.forEach((p) => { p.isBot = false; p.mainHand = []; p.equipment = { weapon: null, armor: null, horsePlus: null, horseMinus: null }; });
    s.unoTopCard = makeCard('u2_top', '绿 4', 'club', 4, { category: 'uno', unoColor: 'green', unoNumber: 4 });
    s.unoActiveColor = 'green';

    // Mismatched red Reverse blocked
    const redRev = makeCard('u2_bad', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'red', unoAction: 'reverse' });
    const shun = makeCard('u2_shun', '顺手牵羊', 'spade', 3, { category: 'trick' });
    s.players[0].mainHand = [shun, makeCard('u2_keep', '桃', 'heart', 3)];
    s.players[1].mainHand = [redRev];
    expect(dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 1, cardId: redRev.id })).toBe(s);
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: shun.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).not.toBe('SGS_TRICK_REVERSE');

    // Matching green Reverse reverses 顺手牵羊
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    const grnRev = makeCard('u2_ok', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'green', unoAction: 'reverse' });
    const shun2 = makeCard('u2_shun2', '顺手牵羊', 'diamond', 3, { category: 'trick' });
    s.players[0].mainHand = [shun2, makeCard('u2_keep2', '闪', 'diamond', 2)];
    s.players[1].mainHand = [grnRev];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: shun2.id, targetSeat: 1 });
    expect(s.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: 1, reverseCardId: grnRev.id });
    expect(s.pendingPrompt?.kind).toBe('TRICK_ZONE_PICK');
    if (s.pendingPrompt?.kind === 'TRICK_ZONE_PICK') {
      expect(s.pendingPrompt.casterSeat).toBe(1);
      expect(s.pendingPrompt.targetSeat).toBe(0);
    }

    // Reversing weaponless 借刀杀人 falls back to dismantling original caster
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    const jd = makeCard('u2_jd', '借刀杀人', 'club', 12, { category: 'trick' });
    const grnRev2 = makeCard('u2_ok2', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'green', unoAction: 'reverse' });
    s.players[0].mainHand = [jd, makeCard('u2_lose', '杀', 'spade', 7)];
    s.players[0].equipment.weapon = null;
    s.players[1].equipment.weapon = makeCard('u2_wp', '青龙偃月刀', 'spade', 5, { category: 'weapon' });
    s.players[1].mainHand = [grnRev2];
    const nNode = getOutsideCampNonFlagNodes(s.board, 1)[0];
    const sNode = getOutsideCampNonFlagNodes(s.board, 0)[0];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 0, cardId: jd.id, targetSeat: 1, sourceNodeId: nNode, targetNodeId: sNode });
    expect(s.pendingPrompt?.kind).toBe('SGS_TRICK_REVERSE');
    s = dispatchAction(s, { type: 'RESPOND_TRICK_REVERSE', seat: 1, reverseCardId: grnRev2.id });
    expect(s.pendingPrompt?.kind).toBe('TRICK_ZONE_PICK');
    if (s.pendingPrompt?.kind === 'TRICK_ZONE_PICK') {
      expect(s.pendingPrompt.trickName).toBe('过河拆桥');
      expect(s.pendingPrompt.casterSeat).toBe(1);
      expect(s.pendingPrompt.targetSeat).toBe(0);
    }

    // Off-turn proactive UNO Reverse works and emits uno_reverse
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s.turnPhase = 'action';
    const grnRevOff = makeCard('u2_off', 'UNO反转', 'uno', 0, { category: 'uno', unoColor: 'green', unoAction: 'reverse' });
    s.players[1].mainHand = [grnRevOff];
    s = dispatchAction(s, { type: 'PLAY_UNO_CARD', seat: 1, cardId: grnRevOff.id });
    expect(s.lastEffect?.kind).toBe('uno_reverse');
  });

  it('activates pending swaps at 回合结束 & 回合开始, swaps on pending skill trigger, and caps off-turn swap to 1/round (2P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: false,
      benchMode: 'all12',
      playerGeneral: 'guanyu',
      seatGenerals: { 0: 'guanyu', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 6005),
      firstSeat: 0,
      seed: 6005,
    });
    s.players.forEach((p) => { p.isBot = false; });

    // 1. 回合结束 swap activation
    s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'primary', generalId: 'sunquan' });
    expect(s.players[0].generalId).toBe('guanyu');
    expect(s.players[0].pendingGeneralId).toBe('sunquan');
    s.players[0].mainHand = [];
    s.turnFlags.movedPiece = true;
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.players[0].generalId).toBe('sunquan');
    expect(s.players[0].pendingGeneralId).toBeNull();

    // 2. Off-turn pending skill instant swap (1/round cap)
    s.currentSeat = 1;
    s.turnPhase = 'action';
    s.pendingPrompt = null;
    s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'primary', generalId: 'simayi' });
    expect(s.players[0].offTurnSwapUsed).toBeFalsy();
    s.players[0].mainHand = [makeCard('sm_blk', '杀', 'spade', 9)];
    s.players[1].delayTricks = [makeCard('sm_le', '乐不思蜀', 'spade', 6, { category: 'delay' })];
    // End seat 1's turn to trigger judge on seat 0's delay or directly trigger pending simayi via seat 1's delay on seat 0 turn start
    s.players[0].delayTricks = [makeCard('sm_le0', '乐不思蜀', 'spade', 6, { category: 'delay' })];
    // First test direct off-turn swap via pending guojia taking damage during seat 1's turn:
    s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'primary', generalId: 'guojia' });
    s.players[0].equipment.armor = null;
    s.players[1].mainHand = [makeCard('nm_off1', '南蛮入侵', 'spade', 7, { category: 'trick' })];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 1, cardId: 'nm_off1' });
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    }
    if (s.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      const targetNode = getOutsideCampNonFlagNodes(s.board, 0)[0];
      s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 1, targetNodeId: targetNode });
    }
    // Pending 郭嘉 swapped in immediately off-turn & marked offTurnSwapUsed = true!
    expect(s.players[0].generalId).toBe('guojia');
    expect(s.players[0].offTurnSwapUsed).toBe(true);

    // Second off-turn pending general (曹操) taking damage in SAME round MUST NOT swap!
    s.pendingPrompt = null;
    s.currentSeat = 1;
    s.turnPhase = 'action';
    s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'primary', generalId: 'caocao' });
    s.players[1].mainHand = [makeCard('nm_off2', '南蛮入侵', 'club', 7, { category: 'trick' })];
    s = dispatchAction(s, { type: 'PLAY_SGS_CARD', seat: 1, cardId: 'nm_off2' });
    if (s.pendingPrompt?.kind === 'SGS_RESPONSE') {
      s = dispatchAction(s, { type: 'RESPOND_SGS', seat: 0, accept: true });
    }
    if (s.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      const targetNode = getOutsideCampNonFlagNodes(s.board, 0)[0];
      s = dispatchAction(s, { type: 'PICK_OUTSIDE_PIECE', seat: 1, targetNodeId: targetNode });
    }
    expect(s.players[0].generalId).toBe('guojia');
    expect(s.players[0].pendingGeneralId).toBe('caocao');

    // 3. When Seat 0's next turn starts (回合开始), pending 曹操 swaps in AND offTurnSwapUsed resets!
    s.pendingPrompt = null;
    s.players[0].delayTricks = [];
    s.players[1].mainHand = [];
    s.turnFlags.movedPiece = true;
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 1, tileId: s.players[1].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const cs = s.pendingPrompt.options.find((o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: cs, decision: 'pass' });
    }
    expect(s.currentSeat).toBe(0);
    expect(s.players[0].generalId).toBe('caocao');
    expect(s.players[0].offTurnSwapUsed).toBe(false);
  });

  it('supports AI auto-pick / auto-swap generals (playerAutoSwap, TOGGLE_AUTO_SWAP_GENERALS, AI_PICK_BENCH_GENERAL, manual override) (2P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      dualGenerals: false,
      benchMode: 'all12',
      playerAutoSwap: true,
      enemyAutoSwap: true,
      playerGeneral: 'guanyu',
      seatGenerals: { 0: 'guanyu', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 6090),
      firstSeat: 0,
      seed: 6090,
    });
    expect(s.players[0].autoSwapGenerals).toBe(true);
    const best = pickBestGeneralForSeat(s, 0, ['guanyu', 'sunquan', 'zhugeliang'], true);
    expect(['guanyu', 'sunquan', 'zhugeliang']).toContain(best);

    // Turning off auto-swap stops automatic queuing
    s = dispatchAction(s, { type: 'TOGGLE_AUTO_SWAP_GENERALS', seat: 0, enabled: false });
    expect(s.players[0].autoSwapGenerals).toBe(false);

    // One-click AI_PICK_BENCH_GENERAL queues optimal bench general immediately
    s.players[0].generalId = 'huanggai';
    s = dispatchAction(s, { type: 'AI_PICK_BENCH_GENERAL', seat: 0 });
    expect(s.players[0].pendingGeneralId).toBeTruthy();

    // Manual override beats auto pick on END_TURN
    s = dispatchAction(s, { type: 'QUEUE_GENERAL_SWAP', seat: 0, slot: 'primary', generalId: 'zhaoyun' });
    expect(s.players[0].pendingGeneralId).toBe('zhaoyun');
    s.players[0].mainHand = [];
    s.turnFlags.movedPiece = true;
    s = dispatchAction(s, { type: 'END_TURN', seat: 0 });
    expect(s.players[0].generalId).toBe('zhaoyun');

    // Re-enabling auto-swap immediately queues a recommendation when no pending pick exists
    s = dispatchAction(s, { type: 'TOGGLE_AUTO_SWAP_GENERALS', seat: 0, enabled: true });
    expect(s.players[0].autoSwapGenerals).toBe(true);
  });

  it('enforces exact UNO跳过, 乐不思蜀, and 兵粮寸断 rules (2P)', () => {
    // 1. UNO 跳过: delays stay queued until next unskipped turn, no main/mahjong draw or chess move
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 6095),
      firstSeat: 0,
      seed: 6095,
    });
    s.players[1].delayTricks = [
      makeCard('dt2_bl', '兵粮寸断', 'spade', 4, { category: 'delay' }),
      makeCard('dt2_le', '乐不思蜀', 'club', 6, { category: 'delay' }),
      makeCard('dt2_sd', '闪电', 'spade', 1, { category: 'delay' }),
    ];
    const s1Hand = s.players[1].mainHand.length;
    const s1Mj = s.players[1].mahjongHand.length;
    s.skipSeats = [1];
    s.turnFlags.movedPiece = true;
    s.players[0].mainHand = [];
    s.turnPhase = 'end_mahjong';
    s = dispatchAction(s, { type: 'DISCARD_MAHJONG', seat: 0, tileId: s.players[0].mahjongHand[0].id });
    while (s.pendingPrompt?.kind === 'MAHJONG_CLAIM') {
      const cs = s.pendingPrompt.options.find((o) => s.pendingPrompt?.kind === 'MAHJONG_CLAIM' && !s.pendingPrompt.decidedSeats.includes(o.seat))!.seat;
      s = dispatchAction(s, { type: 'CLAIM_MAHJONG', seat: cs, decision: 'pass' });
    }
    expect(s.currentSeat).toBe(0); // Seat 1 skipped back to Seat 0!
    expect(s.players[1].delayTricks).toHaveLength(3); // All 3 delay tricks deferred!
    expect(s.players[1].mainHand).toHaveLength(s1Hand);
    expect(s.players[1].mahjongHand).toHaveLength(s1Mj);

    // 2. 兵粮寸断 hit: skips main draw AND mahjong draw/discard; allows card play & chess move
    let b = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 6096),
      firstSeat: 0,
      seed: 6096,
    });
    b.players[1].isBot = false;
    b.players[1].delayTricks = [makeCard('bl2_hit', '兵粮寸断', 'spade', 4, { category: 'delay' })];
    const b1Hand = b.players[1].mainHand.length;
    const b1Mj = b.players[1].mahjongHand.length;
    b.mainDeck.push(makeCard('bl2_bad', '杀', 'heart', 7)); // non-club -> hit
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
    expect(b.players[1].mainHand).toHaveLength(b1Hand);
    expect(b.players[1].mahjongHand).toHaveLength(b1Mj);
    b.players[1].extraBasicBonus = 1;
    expect(dispatchAction(b, { type: 'CONVERT_BONUS_TO_MOQIE', seat: 1 })).toBe(b);
    expect(dispatchAction(b, { type: 'SELF_MAHJONG_ACTION', seat: 1, action: 'zimo_hu' })).toBe(b);
    const eFrom = getOutsideCampNonFlagNodes(b.board, 1).find((id) => getLegalMoves(b.board, id, 1, false).some((t) => !b.board[t]))!;
    const eTo = getLegalMoves(b.board, eFrom, 1, false).find((t) => !b.board[t])!;
    b = dispatchAction(b, { type: 'MOVE_PIECE', seat: 1, fromId: eFrom, toId: eTo });
    expect(b.turnFlags.movedPiece).toBe(true);
    b.players[1].mainHand = [];
    b = dispatchAction(b, { type: 'END_TURN', seat: 1 });
    expect(b.currentSeat).toBe(0);
    expect(b.players[1].mahjongHand).toHaveLength(b1Mj);
    expect(b.players[1].bingLiangActive).toBe(false);

    // 3. 乐不思蜀 hit: draws main cards + mahjong tile normally, blocks ALL chess moves & card plays, allows end_mahjong
    let l = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 6097),
      firstSeat: 0,
      seed: 6097,
    });
    l.players[1].isBot = false;
    l.players[1].delayTricks = [makeCard('le2_hit', '乐不思蜀', 'spade', 6, { category: 'delay' })];
    const l1Hand = l.players[1].mainHand.length;
    const l1Mj = l.players[1].mahjongHand.length;
    l.mainDeck.push(makeCard('le2_bad', '杀', 'club', 7)); // non-heart -> hit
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
    expect(l.players[1].mainHand).toHaveLength(l1Hand + 4);
    expect(l.players[1].mahjongHand).toHaveLength(l1Mj + 1);
    expect(getRemainingChessMoves(l, 1)).toBe(0);
    const lFrom = getOutsideCampNonFlagNodes(l.board, 1).find((id) => getLegalMoves(l.board, id, 1, false).some((t) => !l.board[t]))!;
    const lTo = getLegalMoves(l.board, lFrom, 1, false).find((t) => !l.board[t])!;
    expect(dispatchAction(l, { type: 'MOVE_PIECE', seat: 1, fromId: lFrom, toId: lTo })).toBe(l);
    l.players[1].mainHand = [];
    l = dispatchAction(l, { type: 'END_TURN', seat: 1 });
    expect(l.turnPhase).toBe('end_mahjong');
  });

  it('restricts mine revival strictly to back 2 rows (lr >= 4) and excludes mine when back 2 rows are full (2P)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 6100),
      firstSeat: 0,
      seed: 6100,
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

    s.pendingPrompt = { kind: 'REVIVE_NODE_PICK', pickerSeat: 0, targetSeat: 0, pieceKind: 'mine', reason: '桃' };
    expect(dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: row0Node.id })).toBe(s);
    expect(s.board[row0Node.id]).toBeNull();

    s = dispatchAction(s, { type: 'PLACE_REVIVE_PIECE', seat: 0, targetNodeId: backEmptyNode.id });
    expect(s.board[backEmptyNode.id]?.kind).toBe('mine');

    for (const n of TOPOLOGY.campNodesBySeat[0]) {
      if ((n.lr ?? 0) >= 4 && !s.board[n.id]) {
        s.board[n.id] = { id: `fill2_${n.id}`, owner: 0, kind: 'platoon', revealed: false };
      }
    }
    s.players[0].fallenPieces = ['mine', 'engineer'];
    expect(getReviveEligibleNodeIds(s.board, 0, 'mine')).toEqual([]);
    expect(getRevivablePieceKinds(s, 0)).not.toContain('mine');
    expect(getRevivablePieceKinds(s, 0)).toContain('engineer');
  });
});

describe('Batch 1 Generals (2P Parity — 85将)', () => {
  it('supports 591 playable generals, 20 packs, camp sacrifice, interactive pindian, self-target 离间, convert_yang_yin, and bot stress (2P)', () => {
    expect(PLAYABLE_GENERAL_IDS.length).toBe(591);
    expect(ALL_GENERAL_PACKS.length).toBe(20);
    const names = new Set<string>();
    for (const id of PLAYABLE_GENERAL_IDS) {
      const g = GENERALS[id];
      expect(names.has(g.name)).toBe(false);
      names.add(g.name);
      expect(['male', 'female']).toContain(g.gender);
      expect(['魏', '蜀', '吴', '群', '神', '晋', '魔', '西']).toContain(g.kingdom);
    }

    // 黄盖【苦肉】 sacrifice inside camp
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'huanggai',
      seatGenerals: { 0: 'huanggai', 1: 'lukang' },
      southFormation: generatePresetFormation(0, 'balanced', 8101),
      firstSeat: 0,
      seed: 8101,
    });
    const campNode = TOPOLOGY.campNodesBySeat[0].find((n) => n.kind === 'camp')!;
    s.board[campNode.id] = { id: 'hg2_camp', owner: 0, kind: 'platoon', revealed: true };
    const before = s.players[0].mainHand.length;
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'kurou' });
    expect(s.pendingPrompt?.kind).toBe('SACRIFICE_PIECE_PICK');
    s = dispatchAction(s, { type: 'PICK_SACRIFICE_PIECE', seat: 0, targetNodeId: campNode.id });
    expect(s.board[campNode.id]).toBeNull();
    expect(s.players[0].mainHand.length).toBe(before + 2);

    // 貂蝉【离间】 self-target in 1v1
    let dc = createInitialState({
      enableGenerals: true,
      playerGeneral: 'diaochan',
      seatGenerals: { 0: 'diaochan', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 8102),
      firstSeat: 0,
      seed: 8102,
    });
    const dcDrop = makeCard('dc2_1', '桃', 'heart', 3);
    dc.players[0].mainHand = [dcDrop];
    dc = dispatchAction(dc, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'lijian', cardIds: [dcDrop.id], targetSeat: 0, secondTargetSeat: 1 });
    expect(dc.pendingPrompt?.kind).toBe('SGS_RESPONSE');

    // 2P convert_yang_yin (势于吉【道转】)
    let cv = createInitialState({
      enableGenerals: true,
      playerGeneral: 'shi_yuji',
      seatGenerals: { 0: 'shi_yuji', 1: 'mo_caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 8150),
      firstSeat: 0,
      seed: 8150,
    });
    expect(cv.players[0].conversionState?.shi_daozhuan).toBe('yang');
    cv = dispatchAction(cv, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'exp_shi_yuji_daozhuan' });
    expect(cv.players[0].conversionState?.shi_daozhuan).toBe('yin');

    // 2P bot stress across Batch 1-5 generals
    for (const [g0, g1] of [
      ['shenglvbu', 'shengzhaoyun'],
      ['jie_huanggai', 'jie_lukang'],
      ['liru', 'zhangchunhua'],
      ['sp_guanyinping', 'js_liuyan'],
      ['sj_sheng_guojia', 'mou_huangzhong'],
      ['shi_yuji', 'fy_majun'],
      ['mo_caocao', 'hw_caesar'],
      ['xs_caomao', 'xs_wuhu'],
    ] as const) {
      let b = createInitialState({
        enableGenerals: true,
        playerGeneral: g0,
        seatGenerals: { 0: g0, 1: g1 },
        southFormation: generatePresetFormation(0, 'balanced', 8200),
        firstSeat: 0,
        seed: 8200,
      });
      b.players.forEach((p) => { p.isBot = true; });
      let steps = 0;
      for (let i = 0; i < 60 && b.phase === 'playing'; i++) {
        const act = computeBotAction(b);
        if (!act) break;
        const next = dispatchAction(b, act);
        expect(next).not.toBe(b);
        b = next;
        steps++;
      }
      expect(steps).toBeGreaterThan(8);
    }
  });

  it('supports manual takeover and away auto-takeover (incl. while paused) in 排兵布阵模式', () => {
    let s = createInitialState({
      enableGenerals: true,
      formationMode: true,
      playerAutoSwap: false,
      playerGeneral: 'guanyu',
      seatGenerals: { 0: 'guanyu', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 8301),
      firstSeat: 0,
      seed: 8301,
    });
    expect(s.formationMode).toBe(true);
    expect(s.players[0].isBot).toBe(true);
    expect(s.players[0].autoSwapGenerals).toBe(false);

    // 1. Player clicks 手动接管 -> isBot becomes false & logs manual takeover
    s = dispatchAction(s, { type: 'TOGGLE_SEAT_BOT', seat: 0, isBot: false });
    expect(s.players[0].isBot).toBe(false);
    expect(s.players[0].isManaged).toBe(false);
    expect(s.logs.some((l) => l.text.includes('手动接管'))).toBe(true);

    // 2. Player can manually execute a legal move
    const legalMove = (() => {
      for (const [id, pc] of Object.entries(s.board)) {
        if (!pc || pc.owner !== 0) continue;
        const lm = getLegalMoves(s.board, id, 0, false);
        if (lm.length > 0) return { fromId: id, toId: lm[0] };
      }
      return null;
    })();
    expect(legalMove).not.toBeNull();
    if (legalMove) {
      const moved = dispatchAction(s, { type: 'MOVE_PIECE', seat: 0, fromId: legalMove.fromId, toId: legalMove.toId });
      expect(moved).not.toBe(s);
      s = moved;
    }

    // 3. Even while paused, away auto-takeover restores isBot + autoSwapGenerals cleanly
    s = dispatchAction(s, { type: 'TOGGLE_PAUSE', seat: 0, paused: true });
    expect(s.pausedBy?.seat).toBe(0);
    s = dispatchAction(s, { type: 'TOGGLE_SEAT_BOT', seat: 0, isBot: true });
    s = dispatchAction(s, { type: 'TOGGLE_AUTO_SWAP_GENERALS', seat: 0, enabled: true });
    expect(s.players[0].isBot).toBe(true);
    expect(s.players[0].autoSwapGenerals).toBe(true);
    expect(s.logs.some((l) => l.text.includes('AI 自动托管'))).toBe(true);
  });

  it('emits pindian and card_clash VFX payloads and supports normal-mode AI takeover (2P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'xunyu',
      seatGenerals: { 0: 'xunyu', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 8401),
      firstSeat: 0,
      seed: 8401,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = false;
    const cHi = makeCard('v2_hi', '杀', 'spade', 12);
    const cLo = makeCard('v2_lo', '闪', 'diamond', 3);
    s.players[0].mainHand = [cHi];
    s.players[1].mainHand = [cLo];
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'quhu', targetSeat: 1 });
    s = dispatchAction(s, { type: 'RESPOND_PINDIAN', seat: 0, cardId: cHi.id });
    s = dispatchAction(s, { type: 'RESPOND_PINDIAN', seat: 1, cardId: cLo.id });
    expect(s.lastEffect?.kind).toBe('pindian');
    expect(s.lastEffect?.cards?.length).toBe(2);
    expect(s.lastEffect?.cards?.[0].winner).toBe(true);
    expect(s.lastEffect?.cards?.[1].winner).toBe(false);

    // 五谷丰登 PICK_WUGU_CARD card_clash VFX payload
    const wCard = makeCard('wg2_vfx', '桃', 'heart', 4);
    s.pendingPrompt = { kind: 'WUGU_PICK', sourceSeat: 0, queue: [0, 1], cards: [wCard], takenLog: [] };
    s = dispatchAction(s, { type: 'PICK_WUGU_CARD', seat: 0, cardId: wCard.id });
    expect(s.lastEffect?.kind).toBe('card_clash');
    expect(s.lastEffect?.cards?.[0].name).toBe('桃');

    // Normal-mode AI托管 drives seat 0
    s.pendingPrompt = null;
    s.currentSeat = 0;
    s = dispatchAction(s, { type: 'TOGGLE_SEAT_BOT', seat: 0, isBot: true });
    expect(s.players[0].isBot).toBe(true);
    expect(s.players[0].isManaged).toBe(true);
    expect(computeBotAction(s)).not.toBeNull();
  });

  it('emits multi-card fan VFX for 神吕蒙【涉猎】 and 【攻心】 (2P)', () => {
    let s = createInitialState({
      enableGenerals: true,
      playerGeneral: 'shenglumeng',
      seatGenerals: { 0: 'shenglumeng', 1: 'caocao' },
      southFormation: generatePresetFormation(0, 'balanced', 8501),
      firstSeat: 0,
      seed: 8501,
    });
    const hCard = makeCard('gx2_h1', '桃', 'heart', 3);
    const sCard = makeCard('gx2_s1', '杀', 'spade', 7);
    s.players[1].mainHand = [hCard, sCard];
    s = dispatchAction(s, { type: 'USE_GENERAL_SKILL', seat: 0, skill: 'gongxin', targetSeat: 1 });
    expect(s.lastEffect?.kind).toBe('card_clash');
    expect(s.lastEffect?.subTitle).toBe('神吕蒙·攻心');
    expect(s.lastEffect?.cards?.length).toBeGreaterThanOrEqual(1);

    // Run until 神吕蒙's next draw phase triggers 【涉猎】
    s.players[0].isBot = true;
    s.players[1].isBot = true;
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

  it('applies rebalanced DDZ rules: permanent airplane buff, single stack-only, triple +1 combat only, straight kill (+2 draw on >=7) (2P)', () => {
    let s = createInitialState({
      enableGenerals: false,
      playerGeneral: 'none',
      southFormation: generatePresetFormation(0, 'balanced', 8601),
      firstSeat: 0,
      seed: 8601,
    });
    s.players[0].isBot = false;
    s.players[1].isBot = false;
    s.unoActiveColor = 'green';
    s.turnFlags.movedPiece = false;

    // Airplane -> permanent all-mobile engineer buff (999)
    const air = [8, 8, 8, 9, 9, 9].map((rk, i) => makeCard(`a2_${i}`, '扑克', 'spade', rk, { category: 'poker' }));
    s.players[0].mainHand = [...air];
    s.players[1].mainHand = [];
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: air.map((c) => c.id) });
    expect(s.players[0].engineerBuffRounds).toBe(999);
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });

    // Single -> +1 stack ONLY, NO +1 extra move
    const single = makeCard('sg2_1', '杀', 'club', 5);
    const mvBefore = s.turnFlags.extraMovesRemaining;
    const stBefore = s.players[0].extraBasicBonus;
    s.players[0].mainHand = [single];
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: [single.id] });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });
    expect(s.players[0].extraBasicBonus).toBe(stBefore + 1);
    expect(s.turnFlags.extraMovesRemaining).toBe(mvBefore);

    // Triple -> +1 combat bonus ONLY (no kill, no draw)
    const tri = [7, 7, 7].map((rk, i) => makeCard(`tr2_${i}`, '闪', 'heart', rk));
    s.players[0].mainHand = [...tri];
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: tri.map((c) => c.id) });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });
    expect(s.pendingPrompt).toBeNull();
    expect(s.players[0].turnCombatBonus).toBe(1);
    expect(s.players[0].mainHand.length).toBe(0);

    // 7-card straight -> +2 draw & PICK_OUTSIDE_PIECE
    const st7 = [3, 4, 5, 6, 7, 8, 9].map((rk, i) => makeCard(`s72_${i}`, '扑克', 'diamond', rk, { category: 'poker' }));
    s.players[0].mainHand = [...st7];
    s = dispatchAction(s, { type: 'PLAY_DDZ_COMBO', seat: 0, cardIds: st7.map((c) => c.id) });
    s = dispatchAction(s, { type: 'PASS_DDZ', seat: 1 });
    expect(s.players[0].mainHand.length).toBe(2);
    expect(s.pendingPrompt?.kind).toBe('PICK_OUTSIDE_PIECE');
  });
});
