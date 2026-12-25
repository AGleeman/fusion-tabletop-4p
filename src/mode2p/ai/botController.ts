import { GameAction, GameState, MahjongTile, PIECE_META, Seat, SgsCard, isEnemy } from '../engine/types';
import {
  findReviveNodeId,
  getLegalMoves,
  getMissileEligibleTargets,
  getMobileNonFlagNodes,
  getNonFlagNodes,
  getTrickEligibleTargets,
  TOPOLOGY,
} from '../engine/boardTopology';
import {
  B1_HOOKS,
  canAttackWithChess,
  canBonusAttackWithChess,
  canCardBeWuxie,
  getEffectiveHandLimit,
  getFlagRescueOptions,
  getRemainingChessMoves,
  getRevivablePieceKinds,
  getScoutEligibleNodeIds,
  hasAnyEmptyLegalMove,
  hasAwakened,
  hasGeneral,
  hasUnlimitedSha,
  hasUsedLimited,
  hasZhangbaSha,
  isCardUsableAsSha,
  isGuicaiCard,
  isPlayableUnoReverse,
} from '../engine/gameEngine';
import { findBeatingCombos, findBestProactiveCombo } from '../engine/doudizhu';
import { pickBatch1ActiveSkill, pickBestPindianCardId, pickWeakestSacrificeNode } from '../../ai/batch1BotHelper';
import { canExpansionCardAs, pickExpansionBotSkill } from '../../engine/expansionRunner';
import { canPlayAsUno, chooseBestUnoColor } from '../engine/uno';
import { getSelfActions, getTingTiles } from '../engine/mahjong';

function pickWorstMahjongTile(state: GameState, seat: Seat): MahjongTile | null {
  const p = state.players[seat];
  if (p.mahjongHand.length === 0) return null;

  if (p.dingque) {
    const dqTiles = p.mahjongHand.filter((t) => t.suit === p.dingque);
    if (dqTiles.length > 0) return dqTiles[0];
  }

  if (p.hasHu) return p.mahjongHand[p.mahjongHand.length - 1];

  // Smart Tenpai-preserving discard: choose the tile whose removal maximizes听牌 outs!
  if (p.mahjongHand.length % 3 === 2) {
    let bestTile: MahjongTile | null = null;
    let bestWaits = 0;
    for (let i = 0; i < p.mahjongHand.length; i++) {
      const rem = [...p.mahjongHand.slice(0, i), ...p.mahjongHand.slice(i + 1)];
      const waits = getTingTiles(rem, p.mahjongMelds, p.dingque).length;
      if (waits > bestWaits) {
        bestWaits = waits;
        bestTile = p.mahjongHand[i];
      }
    }
    if (bestTile && bestWaits > 0) return bestTile;
  }

  let worst = p.mahjongHand[0];
  let worstScore = Infinity;
  for (const t of p.mahjongHand) {
    let score = 0;
    for (const o of p.mahjongHand) {
      if (o.id === t.id || o.suit !== t.suit) continue;
      const diff = Math.abs(o.value - t.value);
      if (diff === 0) score += 3;
      else if (diff === 1) score += 2;
      else if (diff === 2) score += 1;
    }
    if (score < worstScore) {
      worstScore = score;
      worst = t;
    }
  }
  return worst;
}

function pickBestMissileTarget(state: GameState, seat: Seat): string | null {
  const targets = getMissileEligibleTargets(state.board, seat);
  if (targets.length === 0) return null;

  let bestId = targets[0];
  let bestScore = -1;
  for (const id of targets) {
    const piece = state.board[id]!;
    let score = 10;
    if (piece.kind === 'flag') score = 1000;
    else if (piece.revealed) {
      score = 20 + PIECE_META[piece.kind].rank * 10;
      if (piece.kind === 'mine') score = 65;
      if (piece.kind === 'bomb') score = 55;
    } else {
      const node = TOPOLOGY.nodes[id];
      score = 15 + (node.lr ?? 0) * 3;
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}

function pickBestChessMove(state: GameState, seat: Seat): { fromId: string; toId: string } | null {
  const p = state.players[seat];
  const buff = p.engineerBuffRounds > 0;
  const allowAttack = canAttackWithChess(state, seat);
  const mustFallbackRetreat = !allowAttack && !hasAnyEmptyLegalMove(state, seat);
  let best: { fromId: string; toId: string; score: number } | null = null;

  for (const [fromId, piece] of Object.entries(state.board)) {
    if (!piece || piece.owner !== seat) continue;
    const moves = getLegalMoves(state.board, fromId, seat, buff);
    if (moves.length === 0) continue;

    for (const toId of moves) {
      const target = state.board[toId];
      if (target && !allowAttack && !mustFallbackRetreat) continue;

      const toNode = TOPOLOGY.nodes[toId];
      let score = 1;

      if (target && isEnemy(seat, target.owner)) {
        if (target.kind === 'flag') {
          score = 10000;
        } else if (target.revealed) {
          if (target.kind === 'mine') {
            score = piece.kind === 'engineer' || buff ? 240 : -600;
          } else if (target.kind === 'bomb') {
            score = PIECE_META[piece.kind].rank <= 3 ? 135 : -120;
          } else if (piece.kind === 'bomb') {
            score = PIECE_META[target.kind].rank >= 7 ? 220 : -120;
          } else {
            const defPl = state.players[target.owner];
            let bonus = 0;
            if (PIECE_META[piece.kind].infantry && PIECE_META[piece.kind].rank < 7) {
              if (p.wineActive) bonus += 1;
              if (p.equipment.horseMinus) bonus += 1;
              if (defPl.equipment.horsePlus) bonus -= 1;
              if (p.equipment.weapon?.name === '古锭刀' && defPl.mainHand.length === 0) bonus += 1;
            }
            const diff = PIECE_META[piece.kind].rank + bonus - PIECE_META[target.kind].rank;
            score = diff > 0 ? 160 + PIECE_META[target.kind].rank * 9 : diff === 0 ? 38 : -260;
          }
        } else {
          score = piece.kind === 'commander' ? -25 : piece.kind === 'corps' ? -5 : 35 + (6 - PIECE_META[piece.kind].rank) * 4;
        }
      } else {
        if (toNode.kind === 'camp') score += 28;
        if (toNode.kind === 'center') score += 18;
        if (toNode.isRail) score += 10;
        // Navigate toward enemy HQ (2P board is 12×5: North HQ r=0,c=2; South HQ r=11,c=2)
        const goalR = seat === 0 ? 0 : 11;
        const goalC = 2;
        const distFrom = Math.abs(TOPOLOGY.nodes[fromId].r - goalR) + Math.abs(TOPOLOGY.nodes[fromId].c - goalC);
        const distTo = Math.abs(toNode.r - goalR) + Math.abs(toNode.c - goalC);
        score += (distFrom - distTo) * 3;
      }

      if (!best || score > best.score) {
        best = { fromId, toId, score };
      }
    }
  }
  return best ? { fromId: best.fromId, toId: best.toId } : null;
}

function scoreWeaponTier(name: string): number {
  switch (name) {
    case '诸葛连弩': return 100;
    case '青釭剑': return 92;
    case '古锭刀': return 86;
    case '青龙偃月刀': return 82;
    case '贯石斧': return 80;
    case '朱雀羽扇': return 78;
    case '寒冰剑': return 76;
    case '丈八蛇矛': return 72;
    case '方天画戟': return 68;
    case '麒麟弓': return 62;
    case '雌雄双股剑': return 58;
    default: return 40;
  }
}

function scoreArmorTier(name: string): number {
  switch (name) {
    case '八卦阵': return 96;
    case '藤甲': return 82;
    case '仁王盾': return 76;
    case '白银狮子': return 70;
    default: return 40;
  }
}

const REVIVE_PRIORITY: Record<string, number> = {
  commander: 100,
  corps: 90,
  bomb: 88,
  division: 80,
  brigade: 70,
  regiment: 60,
  mine: 55,
  engineer: 52,
  battalion: 40,
  company: 30,
  platoon: 20,
};

function pickBestShaForAttack(
  state: GameState,
  seat: Seat,
  targetSeat: Seat
): { shaCardId?: string; shaCardIds?: [string, string] } {
  const p = state.players[seat];
  const target = state.players[targetSeat];
  const needCard =
    state.turnFlags.playedShaCount >= 1 ||
    getRemainingChessMoves(state, seat) <= 0 ||
    hasUnlimitedSha(state, seat);
  if (!needCard) return {};

  const shaCards = p.mainHand.filter((c) => isCardUsableAsSha(state, seat, c));
  const ignoreArmor = p.equipment.weapon?.name === '青釭剑' || state.unoActiveColor === 'yellow';
  const targetHasTengjia = !ignoreArmor && target.equipment.armor?.name === '藤甲';
  const targetHasRenwang = !ignoreArmor && target.equipment.armor?.name === '仁王盾';

  const scoreSha = (c: SgsCard): number => {
    const isFire = c.element === 'fire' || (c.suit === 'heart' && state.unoActiveColor === 'red') || p.equipment.weapon?.name === '朱雀羽扇';
    const isThunder = c.element === 'thunder' || (c.suit === 'spade' && state.unoActiveColor === 'blue');
    const isBlack = c.suit === 'spade' || c.suit === 'club';
    if (targetHasTengjia) {
      if (isFire) return 120;
      if (!isThunder) return -50;
    }
    if (targetHasRenwang && isBlack && !isFire && !isThunder) return -50;
    if (target.chained && (isFire || isThunder)) return 110;
    if (isFire || isThunder) return 90;
    return 60;
  };

  if (shaCards.length > 0) {
    const ranked = [...shaCards].sort((a, b) => scoreSha(b) - scoreSha(a));
    if (scoreSha(ranked[0]) > 0) {
      return { shaCardId: ranked[0].id };
    }
  }
  if (hasZhangbaSha(state, seat) && !targetHasTengjia) {
    const sorted = [...p.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b));
    return { shaCardIds: [sorted[0].id, sorted[1].id] };
  }
  return {};
}

function scoreCardForPick(card: SgsCard): number {
  if (card.name === '无懈可击') return 95;
  if (card.name === '火杀' || card.name === '雷杀') return 88;
  if (card.name === '杀') return 82;
  if (card.name === '闪') return 78;
  if (card.name === '桃') return 76;
  if (card.name === '无中生有') return 90;
  if (card.category === 'uno') return 70;
  if (card.category === 'armor' || card.category === 'weapon') return 66;
  if (card.category === 'trick') return 62;
  return 40;
}

function pickBestOutsideTarget(
  state: GameState,
  pickerSeat: Seat,
  targetSeat: Seat | 'any_enemy'
): string | null {
  const targets =
    targetSeat === 'any_enemy'
      ? state.players
          .filter((p) => !p.eliminated && isEnemy(pickerSeat, p.seat))
          .flatMap((p) => getTrickEligibleTargets(state.board, p.seat))
      : getTrickEligibleTargets(state.board, targetSeat);
  if (targets.length === 0) return null;
  let bestId = targets[0];
  let bestScore = -1;
  for (const id of targets) {
    const piece = state.board[id]!;
    let score = 15 + (TOPOLOGY.nodes[id].lr ?? 0) * 2;
    if (piece.revealed) {
      score = 30 + PIECE_META[piece.kind].rank * 10;
      if (piece.kind === 'mine') score = 70;
      if (piece.kind === 'bomb') score = 60;
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}

export function computeBotAction(state: GameState): GameAction | null {
  if (state.phase === 'ended') return null;
  if (state.turn === 0) {
    const sess = state.openingDiceSession;
    if (sess && sess.winnerSeat === null) {
      const active = sess.contenders[sess.queueIdx];
      if (active !== undefined && state.players[active].isBot) {
        const ang = (Math.random() - 0.5) * 1.2 + (active === 1 ? Math.PI : 0);
        return {
          type: 'ROLL_OPENING_DICE',
          seat: active,
          power: 0.45 + Math.random() * 0.48,
          dirX: Math.cos(ang),
          dirY: Math.sin(ang),
        };
      }
    }
    return null;
  }

  const prompt = state.pendingPrompt;
  if (prompt) {
    if (prompt.kind === 'MISSILE_TARGET') {
      const shooter = prompt.queue[0];
      const targetNodeId = pickBestMissileTarget(state, shooter);
      if (targetNodeId) return { type: 'LAUNCH_MISSILE', seat: shooter, targetNodeId };
      return null;
    }

    if (prompt.kind === 'PICK_OUTSIDE_PIECE') {
      const targetNodeId = pickBestOutsideTarget(state, prompt.pickerSeat, prompt.targetSeat);
      if (targetNodeId) return { type: 'PICK_OUTSIDE_PIECE', seat: prompt.pickerSeat, targetNodeId };
      return null;
    }

    if (prompt.kind === 'HUOGONG_SHOW') {
      const victim = state.players[prompt.targetSeat];
      if (victim.mainHand.length === 0) return null;
      return { type: 'SHOW_HUOGONG_CARD', seat: prompt.targetSeat, cardId: victim.mainHand[0].id };
    }

    if (prompt.kind === 'SCOUT_PIECE_PICK') {
      const cands = getScoutEligibleNodeIds(state.board, prompt.pickerSeat);
      if (cands.length === 0) return null;
      const bestId = cands.sort((a, b) => (TOPOLOGY.nodes[b].lr ?? 0) - (TOPOLOGY.nodes[a].lr ?? 0))[0];
      return { type: 'PICK_SCOUT_PIECE', seat: prompt.pickerSeat, targetNodeId: bestId };
    }

    if (prompt.kind === 'HUOGONG_DISCARD') {
      const caster = state.players[prompt.casterSeat];
      const match = caster.mainHand.find((c) =>
        prompt.shownCard.suit === 'uno'
          ? c.unoColor === prompt.shownCard.unoColor && prompt.shownCard.unoColor !== 'wild'
          : c.suit === prompt.shownCard.suit
      );
      return { type: 'RESPOND_HUOGONG', seat: prompt.casterSeat, discardCardId: match?.id };
    }

    if (prompt.kind === 'SACRIFICE_PIECE_PICK') {
      const nid = pickWeakestSacrificeNode(state.board, prompt.seat);
      return nid ? { type: 'PICK_SACRIFICE_PIECE', seat: prompt.seat, targetNodeId: nid } : null;
    }

    if (prompt.kind === 'PINDIAN_PICK') {
      const actor = prompt.step === 'initiator' ? prompt.initiatorSeat : prompt.targetSeat;
      const cid = pickBestPindianCardId(state.players[actor].mainHand);
      return cid ? { type: 'RESPOND_PINDIAN', seat: actor, cardId: cid } : null;
    }

    if (prompt.kind === 'WUGU_PICK') {
      const seat = prompt.queue[0];
      if (prompt.cards.length === 0) return null;
      let best = prompt.cards[0];
      for (const c of prompt.cards) {
        if (scoreCardForPick(c) > scoreCardForPick(best)) best = c;
      }
      return { type: 'PICK_WUGU_CARD', seat, cardId: best.id };
    }

    if (prompt.kind === 'TRICK_ZONE_PICK') {
      const target = state.players[prompt.targetSeat];
      if (prompt.handOnly) {
        return target.mainHand.length > 0
          ? { type: 'PICK_TRICK_ZONE', seat: prompt.casterSeat, zone: 'hand', handIndex: 0 }
          : null;
      }
      if (!isEnemy(prompt.casterSeat, prompt.targetSeat) && target.delayTricks.length > 0) {
        return { type: 'PICK_TRICK_ZONE', seat: prompt.casterSeat, zone: 'delay', delayCardId: target.delayTricks[0].id };
      }
      if (target.equipment.armor) return { type: 'PICK_TRICK_ZONE', seat: prompt.casterSeat, zone: 'armor' };
      if (target.equipment.weapon) return { type: 'PICK_TRICK_ZONE', seat: prompt.casterSeat, zone: 'weapon' };
      if (target.mainHand.length > 0) return { type: 'PICK_TRICK_ZONE', seat: prompt.casterSeat, zone: 'hand' };
      if (target.equipment.horsePlus) return { type: 'PICK_TRICK_ZONE', seat: prompt.casterSeat, zone: 'horsePlus' };
      if (target.equipment.horseMinus) return { type: 'PICK_TRICK_ZONE', seat: prompt.casterSeat, zone: 'horseMinus' };
      if (target.delayTricks.length > 0) {
        return { type: 'PICK_TRICK_ZONE', seat: prompt.casterSeat, zone: 'delay', delayCardId: target.delayTricks[0].id };
      }
      return null;
    }

    if (prompt.kind === 'MAHJONG_CLAIM') {
      const pendingOpt = prompt.options.find((o) => !prompt.decidedSeats.includes(o.seat));
      if (!pendingOpt) return null;
      if (pendingOpt.canHu) return { type: 'CLAIM_MAHJONG', seat: pendingOpt.seat, decision: 'hu' };
      if (pendingOpt.canGang) return { type: 'CLAIM_MAHJONG', seat: pendingOpt.seat, decision: 'gang' };
      if (pendingOpt.canPeng) return { type: 'CLAIM_MAHJONG', seat: pendingOpt.seat, decision: 'peng' };
      return { type: 'CLAIM_MAHJONG', seat: pendingOpt.seat, decision: 'pass' };
    }

    if (prompt.kind === 'MAHJONG_MOQIE_DISCARD') {
      const seat = prompt.seat;
      const p = state.players[seat];
      if (getSelfActions(p).canZimoHu) {
        return { type: 'SELF_MAHJONG_ACTION', seat, action: 'zimo_hu' };
      }
      const tile = pickWorstMahjongTile(state, seat);
      if (!tile) return null;
      return { type: 'DISCARD_MAHJONG', seat, tileId: tile.id };
    }

    if (prompt.kind === 'MAHJONG_GANG_DISCARD') {
      const seat = prompt.seat;
      const p = state.players[seat];
      if (getSelfActions(p, true).canZimoHu) {
        return { type: 'SELF_MAHJONG_ACTION', seat, action: 'zimo_hu' };
      }
      const tile = pickWorstMahjongTile(state, seat);
      if (!tile) return null;
      return { type: 'DISCARD_MAHJONG', seat, tileId: tile.id };
    }

    if (prompt.kind === 'FLAG_DYING_RESCUE') {
      const seat = prompt.queue[0];
      const opts = getFlagRescueOptions(state, seat, prompt.dyingSeat);
      if (opts.wineCards.length > 0) {
        return { type: 'RESPOND_FLAG_DYING', seat, save: true, cardId: opts.wineCards[0].id };
      }
      if (opts.peachCards.length > 0) {
        return { type: 'RESPOND_FLAG_DYING', seat, save: true, cardId: opts.peachCards[0].id };
      }
      if (opts.canUnoStack) {
        return { type: 'RESPOND_FLAG_DYING', seat, save: true, useUnoStack: true };
      }
      if (opts.canDdzStack) {
        return { type: 'RESPOND_FLAG_DYING', seat, save: true, useDdzStack: true };
      }
      return { type: 'RESPOND_FLAG_DYING', seat, save: false };
    }

    if (prompt.kind === 'MAHJONG_PENG_DISCARD') {
      const tile = pickWorstMahjongTile(state, prompt.seat);
      if (!tile) return null;
      return { type: 'DISCARD_MAHJONG', seat: prompt.seat, tileId: tile.id };
    }

    if (prompt.kind === 'DISCARD_HAND') {
      const p = state.players[prompt.seat];
      const sorted = [...p.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b));
      return {
        type: 'DISCARD_MAIN_CARDS',
        seat: prompt.seat,
        cardIds: sorted.slice(0, prompt.requiredCount).map((c) => c.id),
      };
    }

    if (prompt.kind === 'DDZ_CHAIN') {
      const seat = prompt.chain.pendingSeat;
      const combos = findBeatingCombos(state.players[seat].mainHand, prompt.chain.activeCombo);
      if (combos.length > 0 && isEnemy(seat, prompt.chain.lastPlayerSeat)) {
        return { type: 'PLAY_DDZ_COMBO', seat, cardIds: combos[0].map((c) => c.id) };
      }
      return { type: 'PASS_DDZ', seat };
    }

    if (prompt.kind === 'SGS_TRICK_REVERSE') {
      const seat = prompt.targetSeat;
      if (isEnemy(seat, prompt.sourceSeat) || prompt.isUnoSkip) {
        if (prompt.canUnoReverse) {
          const rev = state.players[seat].mainHand.find((c) => isPlayableUnoReverse(state, c));
          if (rev) {
            return { type: 'RESPOND_TRICK_REVERSE', seat, reverseCardId: rev.id };
          }
        }
        if (prompt.canWuxie) {
          const pSeat = state.players[seat];
          const wx =
            pSeat.mainHand.find((c) => c.name === '无懈可击') ??
            pSeat.mainHand.find((c) => canCardBeWuxie(state, pSeat, c));
          if (wx) {
            return { type: 'RESPOND_TRICK_REVERSE', seat, wuxieCardId: wx.id };
          }
        }
      }
      return { type: 'RESPOND_TRICK_REVERSE', seat };
    }

    if (prompt.kind === 'GUANSHI_AXE') {
      const atk = state.players[prompt.attackerSeat];
      if (atk.mainHand.length >= 2) {
        const sorted = [...atk.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b));
        return { type: 'RESPOND_GUANSHI', seat: prompt.attackerSeat, cardIds: [sorted[0].id, sorted[1].id] };
      }
      return { type: 'RESPOND_GUANSHI', seat: prompt.attackerSeat };
    }

    if (prompt.kind === 'CIXIONG_CHOICE') {
      const tgt = state.players[prompt.targetSeat];
      if (tgt.mainHand.length >= 2) {
        const worst = [...tgt.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b))[0];
        return { type: 'RESPOND_CIXIONG', seat: prompt.targetSeat, choice: 'discard', cardId: worst.id };
      }
      return { type: 'RESPOND_CIXIONG', seat: prompt.targetSeat, choice: 'draw' };
    }

    if (prompt.kind === 'QILIN_HORSE_PICK') {
      const def = state.players[prompt.targetSeat];
      return {
        type: 'PICK_QILIN_HORSE',
        seat: prompt.attackerSeat,
        slot: def.equipment.horsePlus ? 'horsePlus' : 'horseMinus',
      };
    }

    if (prompt.kind === 'SIMAYI_GUICAI') {
      const sm = state.players[prompt.simayiSeat];
      const isBlack = (c: SgsCard) =>
        c.suit === 'spade' || c.suit === 'club' || (c.suit === 'uno' && (c.unoColor === 'blue' || c.unoColor === 'green'));
      const candidates = sm.mainHand.filter((c) => isGuicaiCard(c) && (prompt.modifierKind !== 'guidao' || isBlack(c)));
      const isFriendly = !isEnemy(prompt.simayiSeat, prompt.judgeTargetSeat);
      const isRed = (c: SgsCard) =>
        c.suit === 'heart' || c.suit === 'diamond' || (c.suit === 'uno' && (c.unoColor === 'red' || c.unoColor === 'yellow'));
      let pick: SgsCard | undefined;
      if (prompt.trickName === '八卦阵') {
        const curHit = isRed(prompt.judgeCard);
        if (isFriendly && !curHit) pick = candidates.find(isRed);
        else if (!isFriendly && curHit) pick = candidates.find((c) => !isRed(c));
      } else if (prompt.trickName === '乐不思蜀') {
        const bad = prompt.judgeCard.suit !== 'heart';
        if (isFriendly && bad) pick = candidates.find((c) => c.suit === 'heart');
        else if (!isFriendly && !bad) pick = candidates.find((c) => c.suit !== 'heart');
      } else if (prompt.trickName === '兵粮寸断') {
        const bad = prompt.judgeCard.suit !== 'club';
        if (isFriendly && bad) pick = candidates.find((c) => c.suit === 'club');
        else if (!isFriendly && !bad) pick = candidates.find((c) => c.suit !== 'club');
      } else if (prompt.trickName === '闪电') {
        const isHit = prompt.judgeCard.suit === 'spade' && prompt.judgeCard.rank >= 2 && prompt.judgeCard.rank <= 9;
        if (isFriendly && isHit) pick = candidates.find((c) => !(c.suit === 'spade' && c.rank >= 2 && c.rank <= 9));
        else if (!isFriendly && !isHit) pick = candidates.find((c) => c.suit === 'spade' && c.rank >= 2 && c.rank <= 9);
      }
      return { type: 'RESPOND_GUICAI', seat: prompt.simayiSeat, cardId: pick?.id };
    }

    if (prompt.kind === 'GUANXING_PICK') {
      const pool = [...prompt.cards];
      const topCards: SgsCard[] = [];
      const bottomCards: SgsCard[] = [];
      const isSafeForDelay = (c: SgsCard, name: string) => {
        if (name === '乐不思蜀') return c.suit === 'heart';
        if (name === '兵粮寸断') return c.suit === 'club';
        if (name === '闪电') return !(c.suit === 'spade' && c.rank >= 2 && c.rank <= 9);
        return true;
      };
      for (const dt of prompt.pendingDelays) {
        const idx = pool.findIndex((c) => isSafeForDelay(c, dt.name));
        if (idx !== -1) topCards.push(pool.splice(idx, 1)[0]);
      }
      const ranked = [...pool].sort((a, b) => scoreCardForPick(b) - scoreCardForPick(a));
      for (const c of ranked) {
        if (scoreCardForPick(c) < 60 && bottomCards.length < 3 && topCards.length >= Math.max(1, prompt.pendingDelays.length)) {
          bottomCards.push(c);
        } else {
          topCards.push(c);
        }
      }
      return {
        type: 'RESPOND_GUANXING',
        seat: prompt.seat,
        topCardIds: topCards.map((c) => c.id),
        bottomCardIds: bottomCards.map((c) => c.id),
      };
    }

    if (prompt.kind === 'TUXI_CHOICE') {
      return {
        type: 'RESPOND_TUXI',
        seat: prompt.seat,
        targetSeats: prompt.eligibleTargets.slice(0, prompt.maxTargets),
      };
    }

    if (prompt.kind === 'REVIVE_PIECE_PICK') {
      const sorted = [...prompt.options].sort(
        (a, b) => (REVIVE_PRIORITY[b] ?? 0) - (REVIVE_PRIORITY[a] ?? 0)
      );
      return {
        type: 'PICK_REVIVE_PIECE',
        seat: prompt.pickerSeat,
        pieceKind: sorted[0],
      };
    }

    if (prompt.kind === 'REVIVE_NODE_PICK') {
      const targetNodeId = findReviveNodeId(state.board, prompt.targetSeat, prompt.pieceKind);
      if (targetNodeId) {
        return {
          type: 'PLACE_REVIVE_PIECE',
          seat: prompt.pickerSeat,
          targetNodeId,
        };
      }
      return null;
    }

    if (prompt.kind === 'SGS_RESPONSE') {
      const seat = prompt.targetSeat;
      const p = state.players[seat];
      const isZhaoyun = hasGeneral(state, p, 'zhaoyun');
      const isZhenji = hasGeneral(state, p, 'zhenji');
      const isShengZhaoyun = hasGeneral(state, p, 'shengzhaoyun');
      const isBlk = (c: SgsCard) =>
        c.suit === 'spade' || c.suit === 'club' || (c.suit === 'uno' && (c.unoColor === 'blue' || c.unoColor === 'green'));
      const validMatches = p.mainHand.filter((c) => {
        if (prompt.reason === 'shan') {
          return (
            c.name === '闪' ||
            (isZhaoyun && (c.name === '杀' || c.name === '火杀' || c.name === '雷杀')) ||
            (isZhenji && isBlk(c)) ||
            (isShengZhaoyun && c.suit === 'club') ||
            canExpansionCardAs(state, p, c, 'shan', hasGeneral)
          );
        }
        if (prompt.reason === 'sha') {
          return isCardUsableAsSha(state, seat, c) || (isZhaoyun && c.name === '闪') || (isShengZhaoyun && c.suit === 'diamond') || canExpansionCardAs(state, p, c, 'sha', hasGeneral);
        }
        return false;
      });
      const needCount = prompt.requiredResponses ?? 1;
      if (validMatches.length >= needCount) {
        return { type: 'RESPOND_SGS', seat, cardId: validMatches[0].id, accept: false };
      }
      // 丈八蛇矛 fallback response for 【杀】 prompts
      if (prompt.reason === 'sha' && hasZhangbaSha(state, seat)) {
        const sorted = [...p.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b));
        return { type: 'RESPOND_SGS', seat, cardId: sorted[0].id, extraCardId: sorted[1].id, accept: false };
      }
      // 斗地主叠层 fallback response for 【杀】/【闪】 prompts!
      if ((prompt.reason === 'sha' || prompt.reason === 'shan') && p.extraBasicBonus >= 1) {
        return { type: 'RESPOND_SGS', seat, useDdzStack: true, accept: false };
      }
      return { type: 'RESPOND_SGS', seat, accept: true };
    }

    return null;
  }

  const seat = state.currentSeat;
  const p = state.players[seat];

  // End-phase mandatory Mahjong discard (check 自摸胡 first!)
  if (state.turnPhase === 'end_mahjong') {
    const endMj = getSelfActions(p, state.turnFlags.gangKaiPending);
    if (endMj.canZimoHu) {
      return { type: 'SELF_MAHJONG_ACTION', seat, action: 'zimo_hu' };
    }
    const tile = pickWorstMahjongTile(state, seat);
    if (tile) return { type: 'DISCARD_MAHJONG', seat, tileId: tile.id };
    return null;
  }

  if (p.mainHand.length === 1 && !p.unoCalled && state.rngState % 100 < 95) {
    return { type: 'CALL_UNO', seat };
  }

  // Self-draw Mahjong Hu / An-Gang / Bu-Gang
  const selfMj = getSelfActions(p, state.turnFlags.gangKaiPending);
  if (!p.bingLiangActive) {
    if (selfMj.canZimoHu) {
      return { type: 'SELF_MAHJONG_ACTION', seat, action: 'zimo_hu' };
    }
    if (selfMj.anGangKeys.length > 0) {
      return { type: 'SELF_MAHJONG_ACTION', seat, action: 'an_gang', tileKey: selfMj.anGangKeys[0] };
    }
    if (selfMj.buGangKeys.length > 0) {
      return { type: 'SELF_MAHJONG_ACTION', seat, action: 'bu_gang', tileKey: selfMj.buGangKeys[0] };
    }
  }

  // Mandatory军棋 move or attack-only bonus move (张飞/连弩/曹操蓄杀)
  if (getRemainingChessMoves(state, seat) > 0) {
    const move = pickBestChessMove(state, seat);
    if (move) {
      const targetPiece = state.board[move.toId];
      // 吕蒙【克己】: if hand exceeds limit and move isn't a decisive capture, prefer empty move to keep hand!
      const isLumengSafeHold =
        hasGeneral(state, p, 'lumeng') &&
        !p.usedKillThisTurn &&
        p.mainHand.length > getEffectiveHandLimit(p) &&
        targetPiece &&
        targetPiece.kind !== 'flag';
      if (!isLumengSafeHold && !p.leBuSiShuActive && !p.wineActive && !state.turnFlags.usedWineThisTurn && targetPiece && canAttackWithChess(state, seat)) {
        const atkPiece = state.board[move.fromId];
        if (atkPiece && PIECE_META[atkPiece.kind].infantry && PIECE_META[atkPiece.kind].rank < 7) {
          const wine = p.mainHand.find((c) => c.name === '酒');
          if (wine) return { type: 'PLAY_SGS_CARD', seat, cardId: wine.id };
          if (p.unoStack > 0) return { type: 'USE_UNO_STACK', seat, effect: 'wine' };
          if (p.extraBasicBonus >= 2) return { type: 'USE_DDZ_STACK', seat, effect: 'wine' };
        }
      }
      if (targetPiece) {
        const shaChoice = pickBestShaForAttack(state, seat, targetPiece.owner);
        return { type: 'MOVE_PIECE', seat, fromId: move.fromId, toId: move.toId, ...shaChoice };
      }
      return { type: 'MOVE_PIECE', seat, fromId: move.fromId, toId: move.toId };
    }
  } else if (canBonusAttackWithChess(state, seat)) {
    const atkMove = pickBestChessMove(state, seat);
    const targetPiece = atkMove ? state.board[atkMove.toId] : null;
    if (atkMove && targetPiece) {
      const shaChoice = pickBestShaForAttack(state, seat, targetPiece.owner);
      return { type: 'MOVE_PIECE', seat, fromId: atkMove.fromId, toId: atkMove.toId, ...shaChoice };
    }
  }

  // Active General Skills (孙权【制衡】 / 刘备【仁德】)
  const usedSkills = p.usedSkillsThisTurn ?? (p.usedSkillThisTurn ? ['zhiheng', 'rende'] : []);
  if (!p.leBuSiShuActive && state.enableGenerals) {
    if (hasGeneral(state, p, 'sunquan') && !usedSkills.includes('zhiheng') && p.mainHand.length > 0) {
      const weak = p.mainHand.filter((c) => {
        if (c.category === 'weapon' && p.equipment.weapon && scoreWeaponTier(c.name) <= scoreWeaponTier(p.equipment.weapon.name)) return true;
        if (c.category === 'armor' && p.equipment.armor && scoreArmorTier(c.name) <= scoreArmorTier(p.equipment.armor.name)) return true;
        return scoreCardForPick(c) < 62;
      });
      if (weak.length > 0) {
        return { type: 'USE_GENERAL_SKILL', seat, skill: 'zhiheng', cardIds: weak.map((c) => c.id) };
      }
    }
    if (hasGeneral(state, p, 'liubei') && !usedSkills.includes('rende') && p.mainHand.length >= 2) {
      if (getRevivablePieceKinds(state, seat).length > 0 || p.mainHand.length > getEffectiveHandLimit(p)) {
        const sorted = [...p.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b));
        return { type: 'USE_GENERAL_SKILL', seat, skill: 'rende', cardIds: [sorted[0].id, sorted[1].id] };
      }
    }
    const isRedC = (c: SgsCard) =>
      c.suit === 'heart' || c.suit === 'diamond' || (c.suit === 'uno' && (c.unoColor === 'red' || c.unoColor === 'yellow'));
    const isBlackC = (c: SgsCard) =>
      c.suit === 'spade' || c.suit === 'club' || (c.suit === 'uno' && (c.unoColor === 'blue' || c.unoColor === 'green'));
    const enemies = state.players.filter((x) => !x.eliminated && isEnemy(seat, x.seat));
    const targetEnemy = enemies.find((x) => getTrickEligibleTargets(state.board, x.seat).length > 0) ?? enemies[0];
    const hasEnemyOutside = Boolean(targetEnemy && getTrickEligibleTargets(state.board, targetEnemy.seat).length > 0);

    if (hasGeneral(state, p, 'jiaxu') && !hasUsedLimited(p, 'luanwu') && !usedSkills.includes('luanwu') && hasEnemyOutside) {
      return { type: 'USE_GENERAL_SKILL', seat, skill: 'luanwu' };
    }
    if (hasGeneral(state, p, 'zhonghui') && hasAwakened(p, 'zili') && !usedSkills.includes('paiyi') && (p.markerPiles?.['权']?.length ?? 0) > 0) {
      const overEnemy = enemies.find((x) => x.mainHand.length + 2 > p.mainHand.length && getTrickEligibleTargets(state.board, x.seat).length > 0);
      return { type: 'USE_GENERAL_SKILL', seat, skill: 'paiyi', targetSeat: overEnemy ? overEnemy.seat : seat };
    }
    if (hasGeneral(state, p, 'dengai') && hasAwakened(p, 'zaoxian') && !usedSkills.includes('jixi') && (p.markerPiles?.['田']?.length ?? 0) > 0 && targetEnemy) {
      return { type: 'USE_GENERAL_SKILL', seat, skill: 'jixi', targetSeat: targetEnemy.seat };
    }
    if (hasGeneral(state, p, 'caoren') && !usedSkills.includes('jushou') && p.mainHand.length <= 6) {
      return { type: 'USE_GENERAL_SKILL', seat, skill: 'jushou' };
    }
    if (hasGeneral(state, p, 'wolong') && !usedSkills.includes('huoji') && hasEnemyOutside) {
      const rc = p.mainHand.find((c) => isRedC(c) && scoreCardForPick(c) < 88);
      if (rc) return { type: 'USE_GENERAL_SKILL', seat, skill: 'huoji', cardIds: [rc.id], targetSeat: targetEnemy!.seat };
    }
    if (hasGeneral(state, p, 'pangtong') && !usedSkills.includes('lianhuan')) {
      const cc = p.mainHand.find((c) => c.suit === 'club' && scoreCardForPick(c) < 80);
      if (cc) return { type: 'USE_GENERAL_SKILL', seat, skill: 'lianhuan', cardIds: [cc.id], targetSeat: targetEnemy?.seat };
    }
    if (hasGeneral(state, p, 'dianwei') && !usedSkills.includes('qiangxi') && hasEnemyOutside) {
      const drop = p.mainHand.find((c) => c.category === 'weapon' && p.equipment.weapon && scoreWeaponTier(c.name) <= scoreWeaponTier(p.equipment.weapon.name))
        ?? (p.mainHand.length >= 4 ? [...p.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b))[0] : undefined);
      if (drop) return { type: 'USE_GENERAL_SKILL', seat, skill: 'qiangxi', cardIds: [drop.id], targetSeat: targetEnemy!.seat };
    }
    if (hasGeneral(state, p, 'taishici') && !usedSkills.includes('tianyi') && targetEnemy && targetEnemy.mainHand.length > 0) {
      const high = p.mainHand.find((c) => c.rank >= 10 && c.category !== 'uno');
      if (high) return { type: 'USE_GENERAL_SKILL', seat, skill: 'tianyi', cardIds: [high.id], targetSeat: targetEnemy.seat };
    }
    if (hasGeneral(state, p, 'xunyu') && !usedSkills.includes('quhu') && hasEnemyOutside && targetEnemy!.mainHand.length > 0) {
      const high = p.mainHand.find((c) => c.rank >= 11 && c.category !== 'uno');
      if (high) return { type: 'USE_GENERAL_SKILL', seat, skill: 'quhu', cardIds: [high.id], targetSeat: targetEnemy!.seat };
    }
    if (hasGeneral(state, p, 'yuanshao') && !usedSkills.includes('luanji') && hasEnemyOutside) {
      let pair: [string, string] | null = null;
      for (let i = 0; i < p.mainHand.length && !pair; i++) {
        for (let j = i + 1; j < p.mainHand.length; j++) {
          if (p.mainHand[i].suit === p.mainHand[j].suit && p.mainHand[i].suit !== 'joker' && scoreCardForPick(p.mainHand[i]) < 78 && scoreCardForPick(p.mainHand[j]) < 78) {
            pair = [p.mainHand[i].id, p.mainHand[j].id];
            break;
          }
        }
      }
      if (pair) return { type: 'USE_GENERAL_SKILL', seat, skill: 'luanji', cardIds: pair };
    }
    if (hasGeneral(state, p, 'yanliangwenchou') && !usedSkills.includes('shuangxiong') && p.shuangxiongColor && hasEnemyOutside) {
      const needRed = p.shuangxiongColor === 'black';
      const mc = p.mainHand.find((c) => (needRed ? isRedC(c) : isBlackC(c)) && scoreCardForPick(c) < 80);
      if (mc) return { type: 'USE_GENERAL_SKILL', seat, skill: 'shuangxiong', cardIds: [mc.id], targetSeat: targetEnemy!.seat };
    }
    if (hasGeneral(state, p, 'xuhuang') && !usedSkills.includes('duanliang')) {
      const dlTarget = enemies.find((x) => !x.delayTricks.some((d) => d.name === '兵粮寸断'));
      const bc = p.mainHand.find((c) => isBlackC(c) && (c.category === 'basic' || c.category === 'weapon' || c.category === 'armor' || c.category === 'horse_plus' || c.category === 'horse_minus') && scoreCardForPick(c) < 80);
      if (dlTarget && bc) return { type: 'USE_GENERAL_SKILL', seat, skill: 'duanliang', cardIds: [bc.id], targetSeat: dlTarget.seat };
    }
    if (hasGeneral(state, p, 'lusu') && !usedSkills.includes('dimeng')) {
      const rich = enemies.find((x) => x.mainHand.length >= p.mainHand.length + 2);
      if (rich) return { type: 'USE_GENERAL_SKILL', seat, skill: 'dimeng', targetSeat: rich.seat };
    }
    if (hasGeneral(state, p, 'zhanghe') && !usedSkills.includes('qiaobian') && p.delayTricks.length > 0 && p.mainHand.length >= 1) {
      const worst = [...p.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b))[0];
      return { type: 'USE_GENERAL_SKILL', seat, skill: 'qiaobian', cardIds: [worst.id], targetSeat: targetEnemy?.seat };
    }
    if (hasGeneral(state, p, 'jiangwei') && !usedSkills.includes('tiaoxin') && targetEnemy && targetEnemy.mainHand.length > 0) {
      return { type: 'USE_GENERAL_SKILL', seat, skill: 'tiaoxin', targetSeat: targetEnemy.seat };
    }
    if (hasGeneral(state, p, 'yuji') && !usedSkills.includes('guhuo') && p.mainHand.length >= 3) {
      const worst = [...p.mainHand].sort((a, b) => scoreCardForPick(a) - scoreCardForPick(b))[0];
      return { type: 'USE_GENERAL_SKILL', seat, skill: 'guhuo', cardIds: [worst.id], targetSeat: targetEnemy?.seat };
    }
    const b1Skill = pickBatch1ActiveSkill(
      state.board,
      p,
      state.players,
      usedSkills,
      (id) => hasGeneral(state, p, id),
      (a, b) => isEnemy(a as Seat, b as Seat),
      (ts) => getTrickEligibleTargets(state.board, ts as Seat).length > 0,
      scoreCardForPick,
      state.turn
    );
    if (b1Skill) {
      return {
        type: 'USE_GENERAL_SKILL',
        seat,
        skill: b1Skill.skill,
        cardIds: b1Skill.cardIds,
        targetSeat: b1Skill.targetSeat as Seat | undefined,
        secondTargetSeat: b1Skill.secondTargetSeat as Seat | undefined,
      };
    }
    const expSkill = pickExpansionBotSkill(
      state,
      p,
      usedSkills,
      hasGeneral,
      (a, b) => isEnemy(a as Seat, b as Seat),
      (ts) => getTrickEligibleTargets(state.board, ts as Seat).length > 0,
      B1_HOOKS
    );
    if (expSkill) {
      return {
        type: 'USE_GENERAL_SKILL',
        seat,
        skill: expSkill.skill,
        cardIds: expSkill.cardIds,
        targetSeat: expSkill.targetSeat as Seat | undefined,
      };
    }
  }

  // Play helpful cards (raised cap to 10; 杀 is strictly executed via MOVE_PIECE!)
  if (!p.leBuSiShuActive && state.turnFlags.playedCardsCount < 10) {

    const combo = findBestProactiveCombo(p.mainHand);
    if (combo) {
      return { type: 'PLAY_DDZ_COMBO', seat, cardIds: combo.map((c) => c.id) };
    }

    const unoAction = p.mainHand.find(
      (c) => c.category === 'uno' && canPlayAsUno(c, state.unoTopCard, state.unoActiveColor)
    );
    if (unoAction) {
      return {
        type: 'PLAY_UNO_CARD',
        seat,
        cardId: unoAction.id,
        chosenColor: chooseBestUnoColor(p.mainHand),
      };
    }

    const drawCard = p.mainHand.find((c) => c.name === '无中生有' || c.name === '五谷丰登');
    if (drawCard) return { type: 'PLAY_SGS_CARD', seat, cardId: drawCard.id };

    const ally = state.players.find((x) => !x.eliminated && !isEnemy(seat, x.seat) && x.seat !== seat);
    if (p.fallenPieces.length > 0 || (ally && ally.fallenPieces.length > 0)) {
      const peach = p.mainHand.find((c) => c.name === '桃');
      if (peach) return { type: 'PLAY_SGS_CARD', seat, cardId: peach.id };
    }

    const isSlotOpen = (slot: 'weapon' | 'armor' | 'horsePlus' | 'horseMinus') =>
      !(p.abolishedEquipSlots?.includes(slot));
    const equip = p.mainHand.find((c) =>
      (c.category === 'weapon' && isSlotOpen('weapon') && (!p.equipment.weapon || scoreWeaponTier(c.name) > scoreWeaponTier(p.equipment.weapon.name))) ||
      (c.category === 'armor' && isSlotOpen('armor') && (!p.equipment.armor || scoreArmorTier(c.name) > scoreArmorTier(p.equipment.armor.name))) ||
      (c.category === 'horse_plus' && isSlotOpen('horsePlus') && !p.equipment.horsePlus) ||
      (c.category === 'horse_minus' && isSlotOpen('horseMinus') && !p.equipment.horseMinus)
    );
    if (equip) return { type: 'PLAY_SGS_CARD', seat, cardId: equip.id };

    // 桃园结义 when own side has revivable pieces >= enemy side
    const taoyuan = p.mainHand.find((c) => c.name === '桃园结义');
    if (taoyuan) {
      const myRev = getRevivablePieceKinds(state, seat).length;
      const enRev = state.players
        .filter((x) => !x.eliminated && isEnemy(seat, x.seat))
        .reduce((acc, x) => acc + getRevivablePieceKinds(state, x.seat).length, 0);
      if (myRev > 0 && myRev >= enRev) {
        return { type: 'PLAY_SGS_CARD', seat, cardId: taoyuan.id };
      }
    }

    const enemy = state.players.find((x) => !x.eliminated && isEnemy(seat, x.seat));
    // Smart spending of UNO stacks (桃复活)
    if (p.unoStack > 0) {
      const allyBot = state.players.find((x) => !x.eliminated && !isEnemy(seat, x.seat) && x.seat !== seat);
      if (getRevivablePieceKinds(state, seat).length > 0 || (allyBot && getRevivablePieceKinds(state, allyBot.seat).length > 0)) {
        return { type: 'USE_UNO_STACK', seat, effect: 'peach' };
      }
    }
    // Smart spending of flexible Dou Dizhu stacks (桃复活 or 麻将摸切!)
    if (p.extraBasicBonus > 0) {
      const allyBot = state.players.find((x) => !x.eliminated && !isEnemy(seat, x.seat) && x.seat !== seat);
      if (getRevivablePieceKinds(state, seat).length > 0 || (allyBot && getRevivablePieceKinds(state, allyBot.seat).length > 0)) {
        return { type: 'USE_DDZ_STACK', seat, effect: 'peach' };
      }
      if (!p.bingLiangActive && !p.hasHu && p.mahjongHand.length % 3 === 2 && p.extraBasicBonus >= 2) {
        return { type: 'USE_DDZ_STACK', seat, effect: 'moqie' };
      }
    }
    if (enemy) {
      // Delay tricks (乐不思蜀 / 兵粮寸断 / 闪电)
      const le = p.mainHand.find((c) => c.name === '乐不思蜀');
      if (le && !enemy.delayTricks.some((d) => d.name === '乐不思蜀')) {
        return { type: 'PLAY_SGS_CARD', seat, cardId: le.id, targetSeat: enemy.seat };
      }
      const bing = p.mainHand.find((c) => c.name === '兵粮寸断');
      if (bing && !enemy.delayTricks.some((d) => d.name === '兵粮寸断')) {
        return { type: 'PLAY_SGS_CARD', seat, cardId: bing.id, targetSeat: enemy.seat };
      }
      const shandian = p.mainHand.find((c) => c.name === '闪电');
      if (
        shandian &&
        !p.delayTricks.some((d) => d.name === '闪电') &&
        (hasGeneral(state, p, 'simayi') || getTrickEligibleTargets(state.board, enemy.seat).length >= 2)
      ) {
        return { type: 'PLAY_SGS_CARD', seat, cardId: shandian.id };
      }
      // 借刀杀人: enemy with weapon & mobile piece -> another player's front-line outside-camp piece
      const jiedao = p.mainHand.find((c) => c.name === '借刀杀人');
      if (jiedao) {
        const armed = state.players.find(
          (x) => !x.eliminated && isEnemy(seat, x.seat) && x.equipment.weapon && getMobileNonFlagNodes(state.board, x.seat).length > 0
        );
        if (armed) {
          const victimSeat = state.players.find(
            (y) => !y.eliminated && y.seat !== armed.seat && getTrickEligibleTargets(state.board, y.seat).length > 0
          )?.seat;
          if (victimSeat !== undefined) {
            const srcNode = getMobileNonFlagNodes(state.board, armed.seat)[0];
            const dstNode = pickBestOutsideTarget(state, seat, victimSeat);
            if (srcNode && dstNode) {
              return { type: 'PLAY_SGS_CARD', seat, cardId: jiedao.id, targetSeat: armed.seat, sourceNodeId: srcNode, targetNodeId: dstNode };
            }
          }
        }
      }

      // 决斗: bot has >=1 杀, own non-flag piece, and enemy is not empty-handed 诸葛亮 with front-line outside-camp non-flag piece
      const duel = p.mainHand.find((c) => c.name === '决斗');
      const hasSha = p.mainHand.some((c) => isCardUsableAsSha(state, seat, c)) || hasZhangbaSha(state, seat);
      const duelEnemy = state.players.find(
        (x) =>
          !x.eliminated &&
          isEnemy(seat, x.seat) &&
          !(hasGeneral(state, x, 'zhugeliang') && x.mainHand.length === 0) &&
          getTrickEligibleTargets(state.board, x.seat).length > 0
      );
      if (duel && hasSha && duelEnemy) {
        const myPool = getNonFlagNodes(state.board, seat);
        const enOut = pickBestOutsideTarget(state, seat, duelEnemy.seat);
        if (myPool.length > 0 && enOut) {
          return { type: 'PLAY_SGS_CARD', seat, cardId: duel.id, targetSeat: duelEnemy.seat, sourceNodeId: myPool[0], targetNodeId: enOut };
        }
      }

      // 火攻: enemy must have hand cards AND outside-camp piece
      const huogong = p.mainHand.find((c) => c.name === '火攻');
      if (huogong && enemy.mainHand.length > 0) {
        const enOut = pickBestOutsideTarget(state, seat, enemy.seat);
        if (enOut) {
          return { type: 'PLAY_SGS_CARD', seat, cardId: huogong.id, targetSeat: enemy.seat, targetNodeId: enOut };
        }
      }

      const tiesuo = p.mainHand.find((c) => c.name === '铁索连环');
      if (tiesuo) {
        const unchainedEnemies = state.players.filter(
          (x) => !x.eliminated && isEnemy(seat, x.seat) && !x.chained
        );
        if (unchainedEnemies.length > 0) {
          return {
            type: 'PLAY_SGS_CARD',
            seat,
            cardId: tiesuo.id,
            targetSeat: unchainedEnemies[0].seat,
            secondTargetSeat: unchainedEnemies[1]?.seat,
          };
        }
        return { type: 'PLAY_SGS_CARD', seat, cardId: tiesuo.id, recast: true };
      }

      const hasZoneItem = (x: typeof state.players[number]) =>
        x.mainHand.length > 0 || x.delayTricks.length > 0 || Object.values(x.equipment).some(Boolean);
      const chaiShunTarget = state.players.find(
        (x) => !x.eliminated && x.seat !== seat && hasZoneItem(x) && (isEnemy(seat, x.seat) || x.delayTricks.length > 0)
      );
      const chaiShun = p.mainHand.find((c) => c.name === '过河拆桥' || c.name === '顺手牵羊');
      if (chaiShun && chaiShunTarget) {
        return { type: 'PLAY_SGS_CARD', seat, cardId: chaiShun.id, targetSeat: chaiShunTarget.seat };
      }

      const trick = p.mainHand.find((c) =>
        c.name === '南蛮入侵' ||
        c.name === '万箭齐发'
      );
      if (trick) return { type: 'PLAY_SGS_CARD', seat, cardId: trick.id, targetSeat: enemy.seat };
    }
  }

  return { type: 'END_TURN', seat };
}
