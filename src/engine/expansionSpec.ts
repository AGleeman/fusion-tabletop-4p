import type { GeneralDef, GeneralId } from './types';

export type ExpEffectKind =
  | 'draw'
  | 'damage_enemy'
  | 'aoe_enemies'
  | 'steal_hand'
  | 'discard_enemy'
  | 'dismantle_trick'
  | 'snatch_trick'
  | 'duel_targets'
  | 'huogong_trick'
  | 'wanjian_trick'
  | 'nanman_trick'
  | 'attach_lebusishu'
  | 'attach_bingliang'
  | 'revive_self'
  | 'revive_ally'
  | 'revive_both'
  | 'grant_move_sha'
  | 'pindian_strike'
  | 'pindian_buff'
  | 'pindian_steal'
  | 'swap_hands'
  | 'recast_all_hand'
  | 'give_ally_draw'
  | 'flip_enemy'
  | 'chain_enemy'
  | 'silence_enemy'
  | 'clear_delay'
  | 'add_marker'
  | 'extra_turn'
  | 'convert_yang_yin';

export interface ExpEffectSpec {
  kind: ExpEffectKind;
  count?: number;
  draw?: number;
  element?: 'fire' | 'thunder';
  moves?: number;
  shas?: number;
  combatBonus?: number;
  markerKey?: string;
  alsoDraw?: number;
  reviveIfTwo?: boolean;
  yangEffect?: ExpEffectSpec;
  yinEffect?: ExpEffectSpec;
}

export interface ExpCostSpec {
  discardCount?: number;
  discardSuit?: 'spade' | 'heart' | 'club' | 'diamond';
  discardColor?: 'red' | 'black';
  discardCategory?: 'basic' | 'trick' | 'equip';
  sacrificePieces?: number;
  consumeMarker?: { key: string; count: number };
  abolishEquipSlot?: boolean;
  flipSelf?: boolean;
}

export interface ExpansionActiveSkillSpec {
  skillId: string;
  gid: GeneralId;
  label: string;
  tip: string;
  maxUsesPerTurn?: number;
  isLimited?: boolean;
  limitedKey?: string;
  isConversion?: boolean;
  conversionKey?: string;
  requiresAwakened?: string;
  is4pOnly?: boolean;
  allowsSelfTarget?: boolean;
  cost?: ExpCostSpec;
  effect: ExpEffectSpec;
}

export type ExpImmunityKind =
  | 'shunshou'
  | 'lebusishu'
  | 'delay'
  | 'black_trick'
  | 'nanman'
  | 'chain'
  | 'pindian'
  | 'empty_hand_sha';

export interface ExpansionPassiveSpec {
  drawBonus?: number | 'lost_hp' | 'suit_pick';
  handLimitBonus?: number | 'lost_hp';
  attackRankBonus?: number;
  defenseRankBonus?: number;
  unblockableRule?: 'first_sha' | 'red_judge' | 'high_hand';
  wushuang?: boolean;
  cardAsSha?: 'red' | 'heart' | 'diamond' | 'black' | 'shan' | 'equip';
  cardAsShan?: 'black' | 'red' | 'sha' | 'club';
  cardAsPeach?: 'red_offturn' | 'heart';
  cardAsWuxie?: 'black' | 'spade' | 'equip';
  immunities?: ExpImmunityKind[];
  initMarkers?: Array<{ key: string; count: number }>;
  onTurnStart?: {
    guanxing?: number;
    luoshen?: boolean;
    extraMove?: boolean;
    awake?: {
      key: string;
      label: string;
      markerKey?: string;
      markerMin?: number;
      fallenMin?: number;
      handEmpty?: boolean;
      abolishedMin?: number;
      drawOnAwake?: number;
    };
  };
  onTurnEnd?: {
    draw?: number;
    equalizeHand?: boolean;
    chainEnemy?: boolean;
    addMarker?: string;
    reviveIfNoKill?: boolean;
  };
  onPieceLost?: {
    draw?: number;
    stealFromKiller?: boolean;
    judgePunish?: boolean;
    addMarker?: string;
    flipKiller?: boolean;
    drawToLimit?: number;
    reviveOnHeartJudge?: boolean;
  };
  onEnemyKilled?: {
    draw?: number;
    revive?: boolean;
    addMarker?: string;
    steal?: boolean;
    bonusSha?: boolean;
    extraTurnOnce?: boolean;
  };
  onPlayCard?: {
    drawOnTrick?: boolean;
    drawOnEquip?: boolean;
    drawOnFirstCat?: boolean;
    disruptEnemyOnTrick?: boolean;
  };
  onEquipLost?: {
    draw?: number;
    discardEnemy?: boolean;
  };
  onDiscardPhase?: {
    skipIfNoSha?: boolean;
    allyTakeDiscards?: boolean;
    addMarker?: string;
    reviveIfTwo?: boolean;
  };
  mission?: {
    key: string;
    label: string;
    succeedOnMarker?: { key: string; min: number };
    succeedOnKills?: number;
    failOnFallen?: number;
    rewardDraw?: number;
    rewardCombatBonus?: number;
    rewardRevive?: boolean;
    failPenaltyDiscard?: number;
  };
}

export interface ExpansionGeneralEntry {
  def: GeneralDef;
  passive?: ExpansionPassiveSpec;
  activeSkills?: ExpansionActiveSkillSpec[];
  benchScore?: [number, number]; // [myTurn, offTurn]
}
