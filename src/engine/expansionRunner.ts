import type { ExpansionActiveSkillSpec, ExpansionGeneralEntry, ExpansionPassiveSpec, ExpEffectSpec, ExpImmunityKind } from './expansionSpec';
import { BATCH2_ENTRIES } from './packBatch2';
import { BATCH3_ENTRIES } from './packBatch3';
import { BATCH4_ENTRIES } from './packBatch4';
import { BATCH5_ENTRIES } from './packBatch5';
import type { B1Hooks, B1Player, B1State } from './batch1Generals';
import {
  ALL_EQUIP_SLOTS,
  abolishEquipSlot,
  addMarkerCard,
  flipPlayerOverB1,
  getOwnSacrificeEligibleNodes,
  getSkillFlag,
  isBlackCardB1,
  isEquipSlotAbolished,
  isRedCardB1,
  markerCount,
  onEquipmentLostB1,
  popMarkerCard,
  requestOrSacrificeOwnPiece,
  setSkillFlag,
  startPindianB1,
} from './batch1Generals';
import type { GeneralId, SgsCard } from './types';

export const ALL_EXPANSION_ENTRIES: ExpansionGeneralEntry[] = [
  ...BATCH2_ENTRIES,
  ...BATCH3_ENTRIES,
  ...BATCH4_ENTRIES,
  ...BATCH5_ENTRIES,
];

export const EXPANSION_SPECS: Record<string, ExpansionGeneralEntry> = {};
export const EXPANSION_ACTIVE_SKILLS: Record<string, ExpansionActiveSkillSpec> = {};

for (const entry of ALL_EXPANSION_ENTRIES) {
  EXPANSION_SPECS[entry.def.id] = entry;
  for (const sk of entry.activeSkills ?? []) {
    EXPANSION_ACTIVE_SKILLS[sk.skillId] = sk;
  }
}

export function getActiveExpansionPassives<S extends B1State<any>>(
  state: S,
  p: B1Player,
  hasGeneralFn: (state: S, player: any, id: GeneralId) => boolean
): ExpansionPassiveSpec[] {
  if (!state.enableGenerals) return [];
  const out: ExpansionPassiveSpec[] = [];
  const check = (id?: string) => {
    if (!id || id === 'none') return;
    const entry = EXPANSION_SPECS[id];
    if (entry?.passive && hasGeneralFn(state, p, id)) {
      out.push(entry.passive);
    }
  };
  check(p.generalId);
  if (p.secondaryGeneralId && p.secondaryGeneralId !== p.generalId) check(p.secondaryGeneralId);
  if (p.zuociAvatarGeneralId && p.zuociAvatarGeneralId !== p.generalId && p.zuociAvatarGeneralId !== p.secondaryGeneralId) {
    check(p.zuociAvatarGeneralId);
  }
  return out;
}

function makeMk(state: B1State<any>, name: string): SgsCard {
  return {
    id: `emk_${name}_${state.nextLogId++}`,
    name,
    suit: 'spade',
    rank: 0,
    category: 'basic',
    unoColor: 'wild',
    description: `${name}标记`,
  };
}

function isEquipCard(c: SgsCard): boolean {
  return c.category === 'weapon' || c.category === 'armor' || c.category === 'horse_plus' || c.category === 'horse_minus';
}

function findCostCards(p: B1Player, spec: ExpansionActiveSkillSpec, cardIds?: string[]): SgsCard[] | null {
  const cost = spec.cost;
  if (!cost) return [];
  if (cost.discardSuit) {
    const c = cardIds?.[0]
      ? p.mainHand.find((x) => x.id === cardIds[0] && x.suit === cost.discardSuit)
      : p.mainHand.find((x) => x.suit === cost.discardSuit);
    return c ? [c] : null;
  }
  if (cost.discardColor) {
    const pred = cost.discardColor === 'red' ? isRedCardB1 : isBlackCardB1;
    const c = cardIds?.[0]
      ? p.mainHand.find((x) => x.id === cardIds[0] && pred(x))
      : p.mainHand.find(pred);
    return c ? [c] : null;
  }
  if (cost.discardCategory) {
    const pred =
      cost.discardCategory === 'equip'
        ? isEquipCard
        : (c: SgsCard) => c.category === cost.discardCategory;
    const c = cardIds?.[0]
      ? p.mainHand.find((x) => x.id === cardIds[0] && pred(x))
      : p.mainHand.find(pred);
    return c ? [c] : null;
  }
  const n = cost.discardCount ?? 0;
  if (n > 0) {
    if (p.mainHand.length < n) return null;
    if (cardIds && cardIds.length >= n) {
      const picked = cardIds.slice(0, n).map((id) => p.mainHand.find((x) => x.id === id)).filter(Boolean) as SgsCard[];
      if (picked.length === n) return picked;
    }
    return p.mainHand.slice(0, n);
  }
  return [];
}

function canApplyExpEffect<S extends B1State<any>>(
  state: S,
  p: B1Player,
  eff: ExpEffectSpec,
  spec: ExpansionActiveSkillSpec,
  hooks: B1Hooks<S>,
  targetSeat?: number
): boolean {
  const enemies = state.players.filter((x: B1Player) => !x.eliminated && hooks.isEnemy(p.seat, x.seat));
  if (enemies.length === 0) return false;

  if (eff.kind === 'convert_yang_yin') {
    const convKey = spec.conversionKey ?? spec.skillId;
    const polarity = p.conversionState?.[convKey] ?? 'yang';
    const sub = polarity === 'yang' ? eff.yangEffect : eff.yinEffect;
    if (!sub) return false;
    return canApplyExpEffect(state, p, sub, spec, hooks, targetSeat);
  }

  const pickedEnemy =
    targetSeat !== undefined && targetSeat !== p.seat && hooks.isEnemy(p.seat, targetSeat) && state.players[targetSeat] && !state.players[targetSeat].eliminated
      ? state.players[targetSeat]
      : enemies.find((x: B1Player) => hooks.getTrickEligibleTargets(state.board, x.seat).length > 0) ?? enemies[0];

  const kind = eff.kind;
  if (kind === 'damage_enemy' && hooks.getTrickEligibleTargets(state.board, pickedEnemy.seat).length === 0) return false;
  if (kind === 'aoe_enemies' && !enemies.some((x: B1Player) => hooks.getTrickEligibleTargets(state.board, x.seat).length > 0)) return false;
  if (kind === 'steal_hand' && pickedEnemy.mainHand.length === 0) return false;
  if (kind === 'discard_enemy' && pickedEnemy.mainHand.length === 0) return false;
  if (kind === 'attach_lebusishu') {
    const ok = enemies.some((x: B1Player) => !x.abolishedJudgeZone && !hasExpansionImmunity(state, x, 'delay', hooks.hasGeneral) && !hasExpansionImmunity(state, x, 'lebusishu', hooks.hasGeneral) && !hooks.hasGeneral(state, x, 'luxun') && !hooks.hasGeneral(state, x, 'lukang') && !x.delayTricks.some((d) => d.name === '乐不思蜀'));
    if (!ok) return false;
  }
  if (kind === 'attach_bingliang') {
    const ok = enemies.some((x: B1Player) => !x.abolishedJudgeZone && !hasExpansionImmunity(state, x, 'delay', hooks.hasGeneral) && !hooks.hasGeneral(state, x, 'lukang') && !x.delayTricks.some((d) => d.name === '兵粮寸断'));
    if (!ok) return false;
  }
  if (kind === 'pindian_strike' || kind === 'pindian_buff' || kind === 'pindian_steal') {
    const remainingAfterCost = p.mainHand.length - (spec.cost?.discardCount ?? 0);
    if (remainingAfterCost <= 0 || pickedEnemy.mainHand.length === 0) return false;
    if (hooks.hasGeneral(state, pickedEnemy, 'lukang') || hasExpansionImmunity(state, pickedEnemy, 'pindian', hooks.hasGeneral)) return false;
  }
  if (kind === 'revive_self' && p.fallenPieces.length === 0) return false;
  if (kind === 'clear_delay' && p.delayTricks.length === 0) return false;
  if (kind === 'dismantle_trick' || kind === 'snatch_trick') {
    if (pickedEnemy.mainHand.length === 0 && !ALL_EQUIP_SLOTS.some((s) => pickedEnemy.equipment[s]) && pickedEnemy.delayTricks.length === 0) {
      return false;
    }
  }
  if (kind === 'huogong_trick' && (pickedEnemy.mainHand.length === 0 || hooks.getTrickEligibleTargets(state.board, pickedEnemy.seat).length === 0)) {
    return false;
  }
  if (kind === 'recast_all_hand' && p.mainHand.length === 0) return false;
  if (kind === 'extra_turn' && getSkillFlag<boolean>(p, 'isExtraTurn', false)) return false;
  return true;
}

/**
 * Single-source-of-truth validator shared by executeExpansionSkill, pickExpansionBotSkill, and ActionCockpit UI.
 */
export function canUseExpansionSkill<S extends B1State<any>>(
  state: S,
  p: B1Player,
  spec: ExpansionActiveSkillSpec,
  usedSet: string[],
  hooks: B1Hooks<S>,
  cardIds?: string[],
  targetSeat?: number
): boolean {
  if (!hooks.hasGeneral(state, p, spec.gid)) return false;
  if (getSkillFlag<number>(p, 'duoruiSilencedUntilTurn', -1) > state.turn) return false;
  const maxUses = spec.maxUsesPerTurn ?? 1;
  const usesMap = getSkillFlag<Record<string, number>>(p, 'expUsesMap', {});
  if ((usesMap[spec.skillId] ?? 0) >= maxUses) return false;
  if (maxUses === 1 && usedSet.includes(spec.skillId)) return false;
  if (spec.isLimited && spec.limitedKey && p.usedLimitedSkills?.includes(spec.limitedKey)) return false;
  if (spec.requiresAwakened && !p.awakenedSkills?.includes(spec.requiresAwakened)) return false;
  if (spec.is4pOnly && !state.players.some((x: B1Player) => !x.eliminated && x.seat !== p.seat && !hooks.isEnemy(p.seat, x.seat))) {
    return false;
  }

  // Cost checks
  if (spec.cost) {
    const cc = findCostCards(p, spec, cardIds);
    if (cc === null) return false;
    if (spec.cost.sacrificePieces && getOwnSacrificeEligibleNodes(state.board, p.seat).length < spec.cost.sacrificePieces) {
      return false;
    }
    if (spec.cost.consumeMarker && markerCount(p, spec.cost.consumeMarker.key) < spec.cost.consumeMarker.count) {
      return false;
    }
    if (spec.cost.abolishEquipSlot && !ALL_EQUIP_SLOTS.some((s) => !isEquipSlotAbolished(p, s))) {
      return false;
    }
  }

  return canApplyExpEffect(state, p, spec.effect, spec, hooks, targetSeat);
}

function cardToMiniExp(seatLabel: string, card: SgsCard, winner?: boolean) {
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

function applyExpEffect<S extends B1State<any>>(
  state: S,
  p: B1Player,
  spec: ExpansionActiveSkillSpec,
  targetSeat: number | undefined,
  secondTargetSeat: number | undefined,
  hooks: B1Hooks<S>
): void {
  const seat = p.seat;
  const eff = spec.effect;
  const enemies = state.players.filter((x: B1Player) => !x.eliminated && hooks.isEnemy(seat, x.seat));
  const enemy =
    targetSeat !== undefined && targetSeat !== seat && hooks.isEnemy(seat, targetSeat) && state.players[targetSeat] && !state.players[targetSeat].eliminated
      ? state.players[targetSeat]
      : enemies.find((x: B1Player) => hooks.getTrickEligibleTargets(state.board, x.seat).length > 0) ?? enemies[0];

  if (eff.moves) state.turnFlags.extraMovesRemaining += eff.moves;
  if (eff.shas) state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + eff.shas;
  if (eff.combatBonus) p.turnCombatBonus = (p.turnCombatBonus ?? 0) + eff.combatBonus;
  if (eff.alsoDraw) hooks.drawMainCards(state, seat, eff.alsoDraw);

  switch (eff.kind) {
    case 'draw':
      hooks.drawMainCards(state, seat, eff.count ?? 1);
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】摸 ${eff.count ?? 1} 张主牌！`);
      break;
    case 'damage_enemy':
      if (enemy) {
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】打击 ${hooks.seatShort(enemy.seat)}军！`);
        hooks.inflictPieceLoss(state, enemy.seat, seat, eff.count ?? 1, eff.element, true, spec.label);
      }
      break;
    case 'aoe_enemies':
      hooks.emitEffect(
        state,
        eff.element === 'fire' ? 'fire_sha' : eff.element === 'thunder' ? 'thunder_sha' : 'trick',
        seat,
        seat,
        `✨ ${spec.label}`
      );
      hooks.addLog(state, 'general', `👑✨ ${hooks.seatShort(seat)}军【${spec.label}】群攻所有敌方！`);
      for (const ep of enemies) {
        if (hooks.getTrickEligibleTargets(state.board, ep.seat).length > 0) {
          hooks.inflictPieceLoss(state, ep.seat, seat, eff.count ?? 1, eff.element, true, spec.label);
        }
      }
      break;
    case 'steal_hand':
      if (enemy && enemy.mainHand.length > 0) {
        const n = Math.min(eff.count ?? 1, enemy.mainHand.length);
        const stolenList: SgsCard[] = [];
        for (let i = 0; i < n; i++) {
          const idx = Math.floor(hooks.randNext(state) * enemy.mainHand.length);
          const stolen = enemy.mainHand.splice(idx, 1)[0];
          p.mainHand.push(stolen);
          stolenList.push(stolen);
        }
        hooks.syncUnoCalledFlag(enemy);
        hooks.syncUnoCalledFlag(p);
        hooks.emitEffect(state, 'card_clash', seat, enemy.seat, spec.label, {
          subTitle: spec.label,
          outcomeText: `从 ${hooks.seatShort(enemy.seat)}军 夺得 ${n} 张手牌`,
          cards: stolenList.slice(0, 3).map((c) => cardToMiniExp('夺得', c, true)),
        });
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】从 ${hooks.seatShort(enemy.seat)}军夺得 ${n} 张手牌！`);
      }
      break;
    case 'discard_enemy':
      if (enemy && enemy.mainHand.length > 0) {
        const n = Math.min(eff.count ?? 1, enemy.mainHand.length);
        const drop = enemy.mainHand.splice(0, n);
        state.mainDiscard.push(...drop);
        hooks.syncUnoCalledFlag(enemy);
        hooks.emitEffect(state, 'card_clash', seat, enemy.seat, spec.label, {
          subTitle: spec.label,
          outcomeText: `令 ${hooks.seatShort(enemy.seat)}军 弃置 ${n} 张手牌`,
          cards: drop.slice(0, 3).map((c: SgsCard) => cardToMiniExp('弃置', c, false)),
        });
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】令 ${hooks.seatShort(enemy.seat)}军弃置 ${n} 张手牌！`);
      }
      break;
    case 'dismantle_trick':
      if (enemy) {
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】视为发动【过河拆桥】！`);
        hooks.executeSingleTargetTrick(state, seat, enemy.seat, makeMk(state, '过河拆桥'), false);
      }
      break;
    case 'snatch_trick':
      if (enemy) {
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】视为发动【顺手牵羊】！`);
        hooks.executeSingleTargetTrick(state, seat, enemy.seat, makeMk(state, '顺手牵羊'), false);
      }
      break;
    case 'duel_targets': {
      const t1 = targetSeat !== undefined && state.players[targetSeat] && !state.players[targetSeat].eliminated ? targetSeat : seat;
      const others = state.players.filter((x: B1Player) => !x.eliminated && x.seat !== t1);
      const t2 =
        secondTargetSeat !== undefined && secondTargetSeat !== t1 && state.players[secondTargetSeat] && !state.players[secondTargetSeat].eliminated
          ? secondTargetSeat
          : (others.find((x: B1Player) => hooks.isEnemy(seat, x.seat))?.seat ?? others[0]?.seat);
      if (t2 !== undefined) {
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】令 ${hooks.seatShort(t1)}军 与 ${hooks.seatShort(t2)}军【决斗】！`);
        hooks.executeSingleTargetTrick(state, t1, t2, { ...makeMk(state, '决斗'), category: 'trick' }, false);
      }
      break;
    }
    case 'huogong_trick':
      if (enemy) {
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】视为发动【火攻】！`);
        hooks.executeSingleTargetTrick(state, seat, enemy.seat, { ...makeMk(state, '火攻'), category: 'trick' }, false);
      }
      break;
    case 'wanjian_trick':
    case 'nanman_trick': {
      const trickName = eff.kind === 'wanjian_trick' ? '万箭齐发' : '南蛮入侵';
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】视为发动群体【${trickName}】！`);
      for (const ep of enemies) {
        if (trickName === '南蛮入侵' && (hooks.hasGeneral(state, ep, 'menghuo') || hooks.hasGeneral(state, ep, 'zhurong') || hasExpansionImmunity(state, ep, 'nanman', hooks.hasGeneral))) {
          continue;
        }
        const respName = trickName === '万箭齐发' ? '闪' : '杀';
        const idx = ep.mainHand.findIndex((c: SgsCard) => c.name === respName || (respName === '杀' && (c.name === '火杀' || c.name === '雷杀')));
        if (idx !== -1) {
          const [dropped] = ep.mainHand.splice(idx, 1);
          state.mainDiscard.push(dropped);
          hooks.syncUnoCalledFlag(ep);
        } else if (hooks.getTrickEligibleTargets(state.board, ep.seat).length > 0) {
          hooks.inflictPieceLoss(state, ep.seat, seat, 1, undefined, true, `${spec.label}·${trickName}`);
        }
      }
      break;
    }
    case 'attach_lebusishu': {
      const tgt = enemies.find((x: B1Player) => !x.abolishedJudgeZone && !hasExpansionImmunity(state, x, 'delay', hooks.hasGeneral) && !hasExpansionImmunity(state, x, 'lebusishu', hooks.hasGeneral) && !hooks.hasGeneral(state, x, 'luxun') && !hooks.hasGeneral(state, x, 'lukang') && !x.delayTricks.some((d) => d.name === '乐不思蜀'));
      if (tgt) {
        tgt.delayTricks.push({ ...makeMk(state, '乐不思蜀'), category: 'delay', description: `${spec.label}转化乐不思蜀` });
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】贴置【乐不思蜀】予 ${hooks.seatShort(tgt.seat)}军！`);
      }
      break;
    }
    case 'attach_bingliang': {
      const tgt = enemies.find((x: B1Player) => !x.abolishedJudgeZone && !hasExpansionImmunity(state, x, 'delay', hooks.hasGeneral) && !hooks.hasGeneral(state, x, 'lukang') && !x.delayTricks.some((d) => d.name === '兵粮寸断'));
      if (tgt) {
        tgt.delayTricks.push({ ...makeMk(state, '兵粮寸断'), category: 'delay', description: `${spec.label}转化兵粮寸断` });
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】贴置【兵粮寸断】予 ${hooks.seatShort(tgt.seat)}军！`);
      }
      break;
    }
    case 'revive_self':
      hooks.requestOrReviveFallenPiece(state, seat, seat, spec.label);
      break;
    case 'revive_ally': {
      const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== seat && !hooks.isEnemy(seat, x.seat) && x.fallenPieces.length > 0);
      hooks.requestOrReviveFallenPiece(state, seat, ally ? ally.seat : seat, spec.label);
      break;
    }
    case 'revive_both': {
      hooks.requestOrReviveFallenPiece(state, seat, seat, spec.label);
      const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== seat && !hooks.isEnemy(seat, x.seat) && x.fallenPieces.length > 0);
      if (ally && !state.pendingPrompt) hooks.requestOrReviveFallenPiece(state, seat, ally.seat, spec.label);
      break;
    }
    case 'grant_move_sha':
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】获强化（移动+${eff.moves ?? 0}/杀+${eff.shas ?? 0}/战力+${eff.combatBonus ?? 0}）！`);
      break;
    case 'pindian_strike':
    case 'pindian_buff':
    case 'pindian_steal':
      if (enemy) {
        const onWin = eff.kind === 'pindian_strike' ? 'damage' : eff.kind === 'pindian_steal' ? 'steal' : 'buff';
        startPindianB1(
          state,
          seat,
          enemy.seat,
          spec.label,
          { type: 'exp_pindian', skillId: spec.skillId, initiatorSeat: seat, targetSeat: enemy.seat, onWin, onLose: 'none' },
          hooks
        );
      }
      break;
    case 'swap_hands':
      if (enemy) {
        const tmp = [...p.mainHand];
        p.mainHand = [...enemy.mainHand];
        enemy.mainHand = tmp;
        hooks.syncUnoCalledFlag(p);
        hooks.syncUnoCalledFlag(enemy);
        hooks.emitEffect(state, 'card_clash', seat, enemy.seat, spec.label, {
          subTitle: spec.label,
          outcomeText: `与 ${hooks.seatShort(enemy.seat)}军 互换全部主手牌！`,
        });
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】与 ${hooks.seatShort(enemy.seat)}军互换全部主手牌！`);
      }
      break;
    case 'recast_all_hand': {
      const cnt = p.mainHand.length;
      state.mainDiscard.push(...p.mainHand);
      p.mainHand = [];
      hooks.drawMainCards(state, seat, cnt + (eff.count ?? 0));
      hooks.emitEffect(state, 'card_clash', seat, seat, spec.label, {
        subTitle: spec.label,
        outcomeText: `重铸 ${cnt} 张并摸 ${cnt + (eff.count ?? 0)} 张`,
      });
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】重铸 ${cnt} 张并摸 ${cnt + (eff.count ?? 0)} 张！`);
      break;
    }
    case 'give_ally_draw': {
      const ally = state.players.find((x: B1Player) => !x.eliminated && x.seat !== seat && !hooks.isEnemy(seat, x.seat));
      if (ally) hooks.drawMainCards(state, ally.seat, eff.draw ?? 1);
      else hooks.drawMainCards(state, seat, eff.draw ?? 1);
      if (eff.reviveIfTwo && p.fallenPieces.length > 0) {
        hooks.requestOrReviveFallenPiece(state, seat, seat, spec.label);
      }
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】支援己方！`);
      break;
    }
    case 'flip_enemy':
      if (enemy) {
        flipPlayerOverB1(state, enemy.seat, spec.label, hooks);
        hooks.emitEffect(state, 'card_clash', seat, enemy.seat, spec.label, {
          subTitle: spec.label,
          outcomeText: `${hooks.seatShort(enemy.seat)}军 翻面跳过下回合！`,
        });
      }
      break;
    case 'chain_enemy':
      if (enemy) {
        enemy.chained = true;
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】横置 ${hooks.seatShort(enemy.seat)}军！`);
      }
      break;
    case 'silence_enemy':
      if (enemy) {
        setSkillFlag(enemy, 'duoruiSilencedUntilTurn', state.turn + 5);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】封印 ${hooks.seatShort(enemy.seat)}军主动技！`);
      }
      break;
    case 'clear_delay':
      if (p.delayTricks.length > 0) {
        const d = p.delayTricks.pop()!;
        state.mainDiscard.push(d);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】化解延时锦囊【${d.name}】！`);
      }
      break;
    case 'add_marker':
      if (eff.markerKey) {
        for (let i = 0; i < (eff.count ?? 1); i++) addMarkerCard(p, eff.markerKey, makeMk(state, eff.markerKey));
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seat)}军【${spec.label}】获得「${eff.markerKey}」×${eff.count ?? 1}！`);
        evaluateExpansionMissions(state, p, hooks);
      }
      break;
    case 'extra_turn':
      if (!getSkillFlag<boolean>(p, 'isExtraTurn', false)) {
        p.extraTurnsQueued = (p.extraTurnsQueued ?? 0) + 1;
        hooks.emitEffect(state, 'card_clash', seat, seat, spec.label, {
          subTitle: spec.label,
          outcomeText: '⚡ 获得 1 个额外回合！',
        });
        hooks.addLog(state, 'general', `⚡ ${hooks.seatShort(seat)}军【${spec.label}】获得 1 个额外回合！`);
      }
      break;
    case 'convert_yang_yin': {
      const convKey = spec.conversionKey ?? spec.skillId;
      const cur = p.conversionState?.[convKey] ?? 'yang';
      const sub = cur === 'yang' ? eff.yangEffect : eff.yinEffect;
      if (sub) {
        applyExpEffect(state, p, { ...spec, effect: sub }, targetSeat, secondTargetSeat, hooks);
      }
      const next: 'yang' | 'yin' = cur === 'yang' ? 'yin' : 'yang';
      p.conversionState = { ...(p.conversionState ?? {}), [convKey]: next };
      hooks.addLog(
        state,
        'general',
        `☯ ${hooks.seatShort(seat)}军【${spec.label}】转换技切换：${cur === 'yang' ? '阳' : '阴'} → ${next === 'yang' ? '阳' : '阴'}！`
      );
      break;
    }
    default:
      break;
  }
}

export function executeExpansionSkill<S extends B1State<any>>(
  state: S,
  p: B1Player,
  skillId: string,
  cardIds: string[] | undefined,
  targetSeat: number | undefined,
  secondTargetSeat: number | undefined,
  usedSet: string[],
  hooks: B1Hooks<S>
): 'handled' | 'not_exp' | 'rejected' {
  const spec = EXPANSION_ACTIVE_SKILLS[skillId];
  if (!spec) return 'not_exp';
  if (!canUseExpansionSkill(state, p, spec, usedSet, hooks, cardIds, targetSeat)) return 'rejected';

  // Pay costs
  if (spec.cost) {
    const costCards = findCostCards(p, spec, cardIds);
    if (!costCards) return 'rejected';
    for (const c of costCards) {
      hooks.removeCardFromHand(p, c.id);
      state.mainDiscard.push(c);
    }
    if (costCards.length > 0) hooks.syncUnoCalledFlag(p);
    if (spec.cost.consumeMarker) {
      for (let i = 0; i < spec.cost.consumeMarker.count; i++) {
        popMarkerCard(p, spec.cost.consumeMarker.key);
      }
    }
    if (spec.cost.abolishEquipSlot) {
      const slot = ALL_EQUIP_SLOTS.find((s) => !isEquipSlotAbolished(p, s));
      if (slot) abolishEquipSlot(state, p, slot, hooks);
    }
    if (spec.cost.flipSelf) {
      flipPlayerOverB1(state, p.seat, spec.label, hooks);
    }
  }

  // Record usage
  const usesMap = { ...getSkillFlag<Record<string, number>>(p, 'expUsesMap', {}) };
  usesMap[skillId] = (usesMap[skillId] ?? 0) + 1;
  setSkillFlag(p, 'expUsesMap', usesMap);
  p.usedSkillThisTurn = true;
  if (usesMap[skillId] >= (spec.maxUsesPerTurn ?? 1)) {
    p.usedSkillsThisTurn = [...usedSet, skillId];
  }
  if (spec.isLimited && spec.limitedKey) {
    if (!p.usedLimitedSkills) p.usedLimitedSkills = [];
    if (!p.usedLimitedSkills.includes(spec.limitedKey)) p.usedLimitedSkills.push(spec.limitedKey);
  }

  if (spec.cost?.sacrificePieces) {
    requestOrSacrificeOwnPiece(
      state,
      p.seat,
      spec.cost.sacrificePieces,
      spec.label,
      { type: 'exp_skill', skillId, targetSeat },
      hooks
    );
    return 'handled';
  }

  applyExpEffect(state, p, spec, targetSeat, secondTargetSeat, hooks);
  return 'handled';
}

export function resolveExpansionSacrificeCallback<S extends B1State<any>>(
  state: S,
  seat: number,
  skillId: string,
  targetSeat: number | undefined,
  hooks: B1Hooks<S>
): void {
  const spec = EXPANSION_ACTIVE_SKILLS[skillId];
  const p = state.players[seat];
  if (!spec || !p) return;
  applyExpEffect(state, p, spec, targetSeat, undefined, hooks);
}

export function resolveExpansionPindianCallback<S extends B1State<any>>(
  state: S,
  seatA: number,
  seatB: number,
  win: boolean,
  cb: { skillId: string; onWin: 'damage' | 'steal' | 'buff' | 'draw2'; onLose?: 'self_damage' | 'none' },
  hooks: B1Hooks<S>
): void {
  const a = state.players[seatA];
  const b = state.players[seatB];
  const label = EXPANSION_ACTIVE_SKILLS[cb.skillId]?.label ?? '拼点';
  if (win) {
    if (cb.onWin === 'damage' && hooks.getTrickEligibleTargets(state.board, seatB).length > 0) {
      hooks.inflictPieceLoss(state, seatB, seatA, 1, undefined, true, label);
    } else if (cb.onWin === 'steal' && b.mainHand.length > 0) {
      const stolen = b.mainHand.pop()!;
      a.mainHand.push(stolen);
      hooks.syncUnoCalledFlag(a);
      hooks.syncUnoCalledFlag(b);
    } else if (cb.onWin === 'buff') {
      state.turnFlags.extraMovesRemaining += 1;
      state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 1;
      hooks.addLog(state, 'general', `👑 ${hooks.seatShort(seatA)}军【${label}】拼点胜出：+1 移动与 +1 免费杀！`);
    } else if (cb.onWin === 'draw2') {
      hooks.drawMainCards(state, seatA, 2);
    }
  } else if (cb.onLose === 'self_damage' && hooks.getTrickEligibleTargets(state.board, seatA).length > 0) {
    hooks.inflictPieceLoss(state, seatA, seatB, 1, undefined, true, `${label}反噬`);
  }
}

function initConversionAndMissionStates<S extends B1State<any>>(state: S, p: B1Player, hooks: B1Hooks<S>): void {
  const gids = [p.generalId, p.secondaryGeneralId, p.zuociAvatarGeneralId];
  for (const id of gids) {
    if (!id || id === 'none') continue;
    const entry = EXPANSION_SPECS[id];
    if (!entry || !hooks.hasGeneral(state, p, id)) continue;
    for (const sk of entry.activeSkills ?? []) {
      if (sk.isConversion && sk.conversionKey) {
        if (!p.conversionState?.[sk.conversionKey]) {
          p.conversionState = { ...(p.conversionState ?? {}), [sk.conversionKey]: 'yang' };
        }
      }
    }
    const ms = entry.passive?.mission;
    if (ms && !p.missionState?.[ms.key]) {
      p.missionState = { ...(p.missionState ?? {}), [ms.key]: 'active' };
    }
  }
}

export function evaluateExpansionMissions<S extends B1State<any>>(state: S, p: B1Player, hooks: B1Hooks<S>): void {
  if (!p || p.eliminated) return;
  for (const ps of getActiveExpansionPassives(state, p, hooks.hasGeneral)) {
    const ms = ps.mission;
    if (!ms) continue;
    if (!p.missionState?.[ms.key]) {
      p.missionState = { ...(p.missionState ?? {}), [ms.key]: 'active' };
    }
    if (p.missionState[ms.key] !== 'active') continue;
    const kills = getSkillFlag<number>(p, 'expMissionKills', 0);
    const markerMet = ms.succeedOnMarker !== undefined && markerCount(p, ms.succeedOnMarker.key) >= ms.succeedOnMarker.min;
    const killsMet = ms.succeedOnKills !== undefined && kills >= ms.succeedOnKills;
    if (markerMet || killsMet) {
      p.missionState = { ...(p.missionState ?? {}), [ms.key]: 'succeeded' };
      if (ms.rewardDraw) hooks.drawMainCards(state, p.seat, ms.rewardDraw);
      if (ms.rewardCombatBonus) p.turnCombatBonus = (p.turnCombatBonus ?? 0) + ms.rewardCombatBonus;
      if (ms.rewardRevive && p.fallenPieces.length > 0 && !state.pendingPrompt) {
        hooks.requestOrReviveFallenPiece(state, p.seat, p.seat, ms.label);
      }
      hooks.addLog(state, 'general', `📜✨ ${hooks.seatShort(p.seat)}军使命【${ms.label}】成功！`);
    } else if (ms.failOnFallen !== undefined && p.fallenPieces.length >= ms.failOnFallen) {
      p.missionState = { ...(p.missionState ?? {}), [ms.key]: 'failed' };
      if (ms.failPenaltyDiscard && p.mainHand.length > 0) {
        const drop = p.mainHand.splice(0, Math.min(ms.failPenaltyDiscard, p.mainHand.length));
        state.mainDiscard.push(...drop);
        hooks.syncUnoCalledFlag(p);
      }
      hooks.addLog(state, 'general', `📜💀 ${hooks.seatShort(p.seat)}军使命【${ms.label}】失败！`);
    }
  }
}

// ===== Passive & Lifecycle Hooks =====
export function initExpansionMarkers<S extends B1State<any>>(state: S, hooks: B1Hooks<S>): void {
  for (const p of state.players) {
    if (p.eliminated) continue;
    for (const ps of getActiveExpansionPassives(state, p, hooks.hasGeneral)) {
      for (const mk of ps.initMarkers ?? []) {
        if (markerCount(p, mk.key) === 0) {
          for (let i = 0; i < mk.count; i++) addMarkerCard(p, mk.key, makeMk(state, mk.key));
        }
      }
    }
    initConversionAndMissionStates(state, p, hooks);
  }
}

export function onTurnStartExpansion<S extends B1State<any>>(state: S, cur: number, hooks: B1Hooks<S>): void {
  const p = state.players[cur];
  if (!p || p.eliminated) return;
  setSkillFlag(p, 'expUsesMap', {});
  initConversionAndMissionStates(state, p, hooks);
  for (const ps of getActiveExpansionPassives(state, p, hooks.hasGeneral)) {
    for (const mk of ps.initMarkers ?? []) {
      if (markerCount(p, mk.key) === 0) {
        for (let i = 0; i < mk.count; i++) addMarkerCard(p, mk.key, makeMk(state, mk.key));
      }
    }
    if (ps.onTurnStart?.extraMove) {
      state.turnFlags.extraMovesRemaining += 1;
    }
    if (ps.onTurnStart?.luoshen) {
      let gained = 0;
      for (let i = 0; i < 5; i++) {
        const jc = hooks.drawTopJudgeCard(state);
        if (!jc) break;
        if (isBlackCardB1(jc)) {
          const idx = state.mainDiscard.findIndex((c: SgsCard) => c.id === jc.id);
          if (idx !== -1) state.mainDiscard.splice(idx, 1);
          p.mainHand.push(jc);
          gained++;
        } else {
          break;
        }
      }
      if (gained > 0) {
        hooks.syncUnoCalledFlag(p);
        hooks.addLog(state, 'general', `👑 ${hooks.seatShort(cur)}军【洛神】连判入手 ${gained} 张黑色牌！`);
      }
    }
    const awk = ps.onTurnStart?.awake;
    if (awk && !p.awakenedSkills?.includes(awk.key)) {
      const ok =
        (awk.markerKey !== undefined && markerCount(p, awk.markerKey) >= (awk.markerMin ?? 1)) ||
        (awk.fallenMin !== undefined && p.fallenPieces.length >= awk.fallenMin) ||
        (awk.handEmpty === true && p.mainHand.length === 0) ||
        (awk.abolishedMin !== undefined && (p.abolishedEquipSlots?.length ?? 0) >= awk.abolishedMin);
      if (ok) {
        if (!p.awakenedSkills) p.awakenedSkills = [];
        p.awakenedSkills.push(awk.key);
        if (awk.drawOnAwake) hooks.drawMainCards(state, cur, awk.drawOnAwake);
        hooks.addLog(state, 'general', `👑⚡ ${hooks.seatShort(cur)}军觉醒【${awk.label}】！`);
      }
    }
  }
  evaluateExpansionMissions(state, p, hooks);
}

export function onDrawPhaseExpansion<S extends B1State<any>>(state: S, cur: number, hooks: B1Hooks<S>): number {
  const p = state.players[cur];
  if (!p) return 0;
  let bonus = 0;
  for (const ps of getActiveExpansionPassives(state, p, hooks.hasGeneral)) {
    if (typeof ps.drawBonus === 'number') bonus += ps.drawBonus;
    else if (ps.drawBonus === 'lost_hp') bonus += Math.min(2, p.fallenPieces.length);
  }
  return bonus;
}

export function onTurnEndExpansion<S extends B1State<any>>(state: S, cur: number, hooks: B1Hooks<S>): void {
  const p = state.players[cur];
  if (!p || p.eliminated) return;
  for (const ps of getActiveExpansionPassives(state, p, hooks.hasGeneral)) {
    if (ps.onTurnEnd?.draw) hooks.drawMainCards(state, cur, ps.onTurnEnd.draw);
    if (ps.onTurnEnd?.addMarker) addMarkerCard(p, ps.onTurnEnd.addMarker, makeMk(state, ps.onTurnEnd.addMarker));
    if (ps.onTurnEnd?.chainEnemy) {
      const ep = state.players.find((x: B1Player) => !x.eliminated && hooks.isEnemy(cur, x.seat) && !x.chained);
      if (ep) ep.chained = true;
    }
  }
  evaluateExpansionMissions(state, p, hooks);
}

export function onPieceLostExpansion<S extends B1State<any>>(
  state: S,
  owner: B1Player,
  killerSeat: number | undefined,
  hooks: B1Hooks<S>
): void {
  const killer = killerSeat !== undefined && killerSeat !== owner.seat ? state.players[killerSeat] : undefined;
  for (const ps of getActiveExpansionPassives(state, owner, hooks.hasGeneral)) {
    if (ps.onPieceLost?.draw) hooks.drawMainCards(state, owner.seat, ps.onPieceLost.draw);
    if (ps.onPieceLost?.addMarker) addMarkerCard(owner, ps.onPieceLost.addMarker, makeMk(state, ps.onPieceLost.addMarker));
    if (ps.onPieceLost?.stealFromKiller && killer && !killer.eliminated && killer.mainHand.length > 0) {
      const stolen = killer.mainHand.pop()!;
      owner.mainHand.push(stolen);
      hooks.syncUnoCalledFlag(owner);
      hooks.syncUnoCalledFlag(killer);
    }
    if (ps.onPieceLost?.flipKiller && killer && !killer.eliminated) {
      flipPlayerOverB1(state, killer.seat, '反制翻面', hooks);
    }
    if (ps.onPieceLost?.judgePunish && killer && !killer.eliminated) {
      const jc = hooks.drawTopJudgeCard(state);
      if (jc && jc.suit !== 'heart') {
        if (killer.mainHand.length >= 2) {
          state.mainDiscard.push(...killer.mainHand.splice(0, 2));
          hooks.syncUnoCalledFlag(killer);
        } else if (hooks.getTrickEligibleTargets(state.board, killer.seat).length > 0) {
          hooks.inflictPieceLoss(state, killer.seat, owner.seat, 1, undefined, true, '刚烈判定');
        }
      }
    }
    if (ps.onPieceLost?.reviveOnHeartJudge && owner.fallenPieces.length > 0) {
      const jc = hooks.drawTopJudgeCard(state);
      if (jc && jc.suit === 'heart') hooks.requestOrReviveFallenPiece(state, owner.seat, owner.seat, '补益/恢拓');
    }
  }
  if (killer && !killer.eliminated) {
    setSkillFlag(killer, 'expMissionKills', getSkillFlag<number>(killer, 'expMissionKills', 0) + 1);
    for (const ps of getActiveExpansionPassives(state, killer, hooks.hasGeneral)) {
      if (ps.onEnemyKilled?.draw) hooks.drawMainCards(state, killer.seat, ps.onEnemyKilled.draw);
      if (ps.onEnemyKilled?.steal && owner.mainHand.length > 0) {
        const stolen = owner.mainHand.pop()!;
        killer.mainHand.push(stolen);
        hooks.syncUnoCalledFlag(killer);
        hooks.syncUnoCalledFlag(owner);
      }
      if (ps.onEnemyKilled?.bonusSha && killer.seat === state.currentSeat) {
        state.turnFlags.caocaoExtraFreeSha = (state.turnFlags.caocaoExtraFreeSha ?? 0) + 1;
      }
      if (ps.onEnemyKilled?.addMarker) addMarkerCard(killer, ps.onEnemyKilled.addMarker, makeMk(state, ps.onEnemyKilled.addMarker));
    }
    evaluateExpansionMissions(state, killer, hooks);
  }
  evaluateExpansionMissions(state, owner, hooks);
}

export function onPlayCardExpansion<S extends B1State<any>>(
  state: S,
  p: B1Player,
  card: SgsCard,
  hooks: B1Hooks<S>
): void {
  for (const ps of getActiveExpansionPassives(state, p, hooks.hasGeneral)) {
    if (ps.onPlayCard?.drawOnTrick && card.category === 'trick') {
      hooks.drawMainCards(state, p.seat, 1);
    }
    if (ps.onPlayCard?.drawOnEquip && isEquipCard(card)) {
      hooks.drawMainCards(state, p.seat, 1);
    }
    if (ps.onPlayCard?.disruptEnemyOnTrick && card.category === 'trick') {
      const ep = state.players.find((x: B1Player) => !x.eliminated && hooks.isEnemy(p.seat, x.seat) && x.mainHand.length > 0);
      if (ep) {
        const drop = ep.mainHand.pop()!;
        state.mainDiscard.push(drop);
        hooks.syncUnoCalledFlag(ep);
      }
    }
  }
}

export function onEquipLostExpansion<S extends B1State<any>>(state: S, owner: B1Player, hooks: B1Hooks<S>): void {
  for (const ps of getActiveExpansionPassives(state, owner, hooks.hasGeneral)) {
    if (ps.onEquipLost?.draw) hooks.drawMainCards(state, owner.seat, ps.onEquipLost.draw);
    if (ps.onEquipLost?.discardEnemy) {
      const ep = state.players.find((x: B1Player) => !x.eliminated && hooks.isEnemy(owner.seat, x.seat) && x.mainHand.length > 0);
      if (ep) {
        state.mainDiscard.push(ep.mainHand.pop()!);
        hooks.syncUnoCalledFlag(ep);
      }
    }
  }
}

export function getExpansionHandLimitDelta(p: B1Player): number {
  let delta = 0;
  const check = (id?: string) => {
    const ps = id ? EXPANSION_SPECS[id]?.passive : undefined;
    if (!ps?.handLimitBonus) return;
    delta += ps.handLimitBonus === 'lost_hp' ? Math.min(3, p.fallenPieces.length) : ps.handLimitBonus;
  };
  check(p.generalId);
  if (p.secondaryGeneralId && p.secondaryGeneralId !== p.generalId) check(p.secondaryGeneralId);
  return delta;
}

export function getExpansionCombatBonus<S extends B1State<any>>(
  state: S,
  atk: B1Player,
  def: B1Player,
  hooks: B1Hooks<S>
): { bonus: number; notes: string[] } {
  let bonus = 0;
  const notes: string[] = [];
  for (const ps of getActiveExpansionPassives(state, atk, hooks.hasGeneral)) {
    if (ps.attackRankBonus) {
      bonus += ps.attackRankBonus;
      notes.push(`攻+${ps.attackRankBonus}`);
    }
  }
  for (const ps of getActiveExpansionPassives(state, def, hooks.hasGeneral)) {
    if (ps.defenseRankBonus) {
      bonus -= ps.defenseRankBonus;
      notes.push(`防-${ps.defenseRankBonus}`);
    }
  }
  return { bonus, notes };
}

export function hasExpansionImmunity<S extends B1State<any>>(
  state: S,
  p: B1Player,
  kind: ExpImmunityKind,
  hasGeneralFn: (state: S, player: any, id: GeneralId) => boolean
): boolean {
  return getActiveExpansionPassives(state, p, hasGeneralFn).some((ps) => ps.immunities?.includes(kind));
}

export function canExpansionCardAs<S extends B1State<any>>(
  state: S,
  p: B1Player,
  card: SgsCard,
  role: 'sha' | 'shan' | 'peach' | 'wuxie',
  hasGeneralFn: (state: S, player: any, id: GeneralId) => boolean
): boolean {
  for (const ps of getActiveExpansionPassives(state, p, hasGeneralFn)) {
    if (role === 'sha' && ps.cardAsSha) {
      if (ps.cardAsSha === 'red' && isRedCardB1(card)) return true;
      if (ps.cardAsSha === 'heart' && card.suit === 'heart') return true;
      if (ps.cardAsSha === 'diamond' && card.suit === 'diamond') return true;
      if (ps.cardAsSha === 'black' && isBlackCardB1(card)) return true;
      if (ps.cardAsSha === 'shan' && card.name === '闪') return true;
      if (ps.cardAsSha === 'equip' && isEquipCard(card)) return true;
    }
    if (role === 'shan' && ps.cardAsShan) {
      if (ps.cardAsShan === 'black' && isBlackCardB1(card)) return true;
      if (ps.cardAsShan === 'red' && isRedCardB1(card)) return true;
      if (ps.cardAsShan === 'sha' && (card.name === '杀' || card.name === '火杀' || card.name === '雷杀')) return true;
      if (ps.cardAsShan === 'club' && card.suit === 'club') return true;
    }
    if (role === 'peach' && ps.cardAsPeach) {
      if (ps.cardAsPeach === 'heart' && card.suit === 'heart') return true;
      if (ps.cardAsPeach === 'red_offturn' && p.seat !== state.currentSeat && isRedCardB1(card)) return true;
    }
    if (role === 'wuxie' && ps.cardAsWuxie) {
      if (ps.cardAsWuxie === 'black' && isBlackCardB1(card)) return true;
      if (ps.cardAsWuxie === 'spade' && card.suit === 'spade') return true;
      if (ps.cardAsWuxie === 'equip' && isEquipCard(card)) return true;
    }
  }
  return false;
}

export function isExpansionWushuang<S extends B1State<any>>(
  state: S,
  p: B1Player,
  hasGeneralFn: (state: S, player: any, id: GeneralId) => boolean
): boolean {
  return getActiveExpansionPassives(state, p, hasGeneralFn).some((ps) => Boolean(ps.wushuang));
}

export function isExpansionUnblockable<S extends B1State<any>>(
  state: S,
  atk: B1Player,
  def: B1Player,
  hasGeneralFn: (state: S, player: any, id: GeneralId) => boolean
): boolean {
  for (const ps of getActiveExpansionPassives(state, atk, hasGeneralFn)) {
    if (ps.unblockableRule === 'first_sha' && state.turnFlags.playedShaCount <= 1) return true;
    if (ps.unblockableRule === 'high_hand' && def.mainHand.length <= atk.mainHand.length) return true;
  }
  return false;
}

export function scoreExpansionBenchGeneral(gId: GeneralId, isMyTurn: boolean): number | null {
  const bs = EXPANSION_SPECS[gId]?.benchScore;
  if (!bs) return null;
  return isMyTurn ? bs[0] : bs[1];
}

export function pickExpansionBotSkill<S extends B1State<any>>(
  state: S,
  p: B1Player,
  usedSkills: string[],
  hasGeneralFn: (state: S, player: any, id: GeneralId) => boolean,
  isEnemyFn: (a: number, b: number) => boolean,
  hasOutsideFn: (targetSeat: number) => boolean,
  hooks: B1Hooks<S>
): { skill: string; cardIds?: string[]; targetSeat?: number } | null {
  for (const entry of [EXPANSION_SPECS[p.generalId], p.secondaryGeneralId ? EXPANSION_SPECS[p.secondaryGeneralId] : undefined]) {
    if (!entry?.activeSkills) continue;
    for (const sk of entry.activeSkills) {
      if (sk.cost?.sacrificePieces && getOwnSacrificeEligibleNodes(state.board, p.seat).length < 9) continue;
      if (canUseExpansionSkill(state, p, sk, usedSkills, hooks)) {
        const enemies = state.players.filter((x: B1Player) => !x.eliminated && isEnemyFn(p.seat, x.seat));
        const tgt = enemies.find((x: B1Player) => hasOutsideFn(x.seat)) ?? enemies[0];
        const costCards = findCostCards(p, sk);
        if (costCards === null) continue;
        return {
          skill: sk.skillId,
          cardIds: costCards.length > 0 ? costCards.map((c) => c.id) : undefined,
          targetSeat: sk.allowsSelfTarget ? p.seat : tgt?.seat,
        };
      }
    }
  }
  return null;
}
