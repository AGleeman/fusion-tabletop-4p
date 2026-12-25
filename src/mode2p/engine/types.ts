export type Seat = 0 | 1; // 0=南(我方), 1=北(AI敌方)
export type Team = 0 | 1;

export const SEAT_NAMES: Record<Seat, string> = {
  0: '南军',
  1: '北军',
};

export const SEAT_SHORT: Record<Seat, string> = {
  0: '南',
  1: '北',
};

export const getTeam = (seat: Seat): Team => seat;
export const getTeammate = (seat: Seat): Seat => seat;
export const isEnemy = (a: Seat, b: Seat): boolean => a !== b;

export function formatSeatLabel(seat: Seat, mySeat: Seat, isBot = false, customName?: string): string {
  const role = seat === mySeat ? '我方' : !isEnemy(mySeat, seat) ? '队友' : isBot ? 'AI' : '对手';
  const base = `${SEAT_SHORT[seat]}军`;
  const raw = (customName ?? '').trim();
  const isGeneric =
    !raw ||
    /^(南|北|东|西)军(\s*[\(（].*[\)）])?$/.test(raw) ||
    /^AI\s*(南|北|东|西)军$/.test(raw) ||
    /^空位[\(（].*[\)）]$/.test(raw) ||
    /^房主[\(（].*[\)）]$/.test(raw);
  return isGeneric ? `${base}（${role}）` : `${base}·${raw}（${role}）`;
}

export function nextSeat(seat: Seat, _dir: 1 | -1 = 1): Seat {
  return seat === 0 ? 1 : 0;
}

// ===== Luzhanqi (经典双人军棋 12×5) =====
export type PieceKind =
  | 'commander' // 司令 9
  | 'corps'     // 军长 8
  | 'division'  // 师长 7
  | 'brigade'   // 旅长 6
  | 'regiment'  // 团长 5
  | 'battalion' // 营长 4
  | 'company'   // 连长 3
  | 'platoon'   // 排长 2
  | 'engineer'  // 工兵 1
  | 'bomb'      // 炸弹
  | 'mine'      // 地雷
  | 'flag';     // 军旗

export const PIECE_META: Record<PieceKind, { label: string; short: string; rank: number; count: number; mobile: boolean; infantry: boolean }> = {
  commander: { label: '司令', short: '司', rank: 9, count: 1, mobile: true, infantry: true },
  corps:     { label: '军长', short: '军', rank: 8, count: 1, mobile: true, infantry: true },
  division:  { label: '师长', short: '师', rank: 7, count: 2, mobile: true, infantry: true },
  brigade:   { label: '旅长', short: '旅', rank: 6, count: 2, mobile: true, infantry: true },
  regiment:  { label: '团长', short: '团', rank: 5, count: 2, mobile: true, infantry: true },
  battalion: { label: '营长', short: '营', rank: 4, count: 2, mobile: true, infantry: true },
  company:   { label: '连长', short: '连', rank: 3, count: 3, mobile: true, infantry: true },
  platoon:   { label: '排长', short: '排', rank: 2, count: 3, mobile: true, infantry: true },
  engineer:  { label: '工兵', short: '工', rank: 1, count: 3, mobile: true, infantry: true },
  bomb:      { label: '炸弹', short: '炸', rank: 0, count: 2, mobile: true, infantry: false },
  mine:      { label: '地雷', short: '雷', rank: 0, count: 3, mobile: false, infantry: false },
  flag:      { label: '军旗', short: '旗', rank: 0, count: 1, mobile: false, infantry: false },
};

export const FULL_PIECE_LIST: PieceKind[] = (Object.keys(PIECE_META) as PieceKind[]).flatMap((k) =>
  Array.from({ length: PIECE_META[k].count }, () => k)
);

export type NodeKind = 'normal' | 'camp' | 'hq' | 'center';

export interface BoardNode {
  id: string; // `${r},${c}`
  r: number;  // 0..11
  c: number;  // 0..4
  kind: NodeKind;
  ownerSeat: Seat | null;
  lr?: number; // local row 0..5 (0=front, 5=back)
  lc?: number; // local col 0..4
  isRail: boolean;
}

export interface BoardPiece {
  id: string;
  owner: Seat;
  kind: PieceKind;
  revealed: boolean;
}

export type BoardState = Record<string, BoardPiece | null>;

export type FormationStyle = 'balanced' | 'aggressive' | 'defensive' | 'random';

// ===== Unified Main Deck (三国杀军争 160 + 扑克 108 + UNO 108 = 376) =====
export type CardSuit = 'spade' | 'heart' | 'club' | 'diamond' | 'joker' | 'uno';
export type CardCategory =
  | 'basic'
  | 'trick'
  | 'delay'
  | 'weapon'
  | 'armor'
  | 'horse_plus'
  | 'horse_minus'
  | 'poker'
  | 'joker'
  | 'uno';

export type UnoColor = 'red' | 'yellow' | 'green' | 'blue' | 'wild';
export type UnoActiveColor = Exclude<UnoColor, 'wild'>;
export type UnoActionKind = 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

export interface SgsCard {
  id: string;
  name: string;
  suit: CardSuit;
  rank: number;
  category: CardCategory;
  element?: 'fire' | 'thunder';
  unoColor: UnoColor;
  unoAction?: UnoActionKind;
  unoNumber?: number;
  range?: number;
  description: string;
}

// ===== Dou Dizhu =====
export type DouDizhuComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'triple_one'
  | 'triple_pair'
  | 'straight'
  | 'pair_straight'
  | 'airplane'
  | 'airplane_single'
  | 'airplane_pair'
  | 'bomb'
  | 'rocket';

export interface DouDizhuCombo {
  type: DouDizhuComboType;
  mainRank: number;
  length: number;
  cardIds: string[];
  cards: SgsCard[];
  label: string;
}

// ===== Sichuan 血流 Mahjong =====
export type MahjongSuit = 'wan' | 'tiao' | 'tong';

export interface MahjongTile {
  id: string;
  suit: MahjongSuit;
  value: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
}

export interface MahjongMeld {
  type: 'peng' | 'ming_gang' | 'an_gang' | 'bu_gang';
  tiles: MahjongTile[];
  fromSeat?: Seat;
}

export interface HuResult {
  canHu: boolean;
  fan: number;
  patterns: string[];
}

export interface MahjongClaimOption {
  seat: Seat;
  canHu: boolean;
  huResult?: HuResult;
  canGang: boolean;
  canPeng: boolean;
}

import type { EquipSlot, GeneralDef, GeneralId, GeneralPack, GeneralSkillId } from '../../engine/types';
export type { EquipSlot, GeneralDef, GeneralId, GeneralPack, GeneralSkillId };

// ===== Player State =====
export interface PlayerEquipment {
  weapon: SgsCard | null;
  armor: SgsCard | null;
  horsePlus: SgsCard | null;
  horseMinus: SgsCard | null;
}

export interface PlayerState {
  seat: Seat;
  team: Team;
  name: string;
  isBot: boolean;
  isManaged?: boolean;
  eliminated: boolean;
  flagRevealed: boolean;
  generalId: GeneralId;
  secondaryGeneralId?: GeneralId;
  generalBench?: GeneralId[];
  pendingGeneralId?: GeneralId | null;
  pendingSecondaryGeneralId?: GeneralId | null;
  usedSkillsThisTurn?: string[];
  markerPiles?: Record<string, SgsCard[]>;
  usedLimitedSkills?: string[];
  awakenedSkills?: string[];
  zuociAvatarGeneralId?: GeneralId;
  shuangxiongColor?: 'red' | 'black' | null;
  jushouHandBonus?: number;
  xingshangCountThisTurn?: number;
  tianxiangUsedThisTurn?: boolean;
  beigeUsedThisTurn?: boolean;
  offTurnSwapUsed?: boolean;
  autoSwapGenerals?: boolean;
  turnCombatBonus?: number;
  conversionState?: Record<string, 'yang' | 'yin'>;
  missionState?: Record<string, 'active' | 'succeeded' | 'failed'>;
  abolishedEquipSlots?: EquipSlot[];
  abolishedJudgeZone?: boolean;
  extraTurnsQueued?: number;
  skillState?: Record<string, unknown>;
  handLimit: number;
  fallenPieces: PieceKind[];
  chained: boolean;
  wineActive: boolean;
  engineerBuffRounds: number;
  equipment: PlayerEquipment;
  delayTricks: SgsCard[];
  mainHand: SgsCard[];
  unoCalled: boolean;
  unoStack: number;
  mahjongHand: MahjongTile[];
  mahjongMelds: MahjongMeld[];
  mahjongRiver: MahjongTile[];
  huTiles?: MahjongTile[];
  lastDrawnMahjongTileId?: string | null;
  dingque: MahjongSuit | null;
  hasHu: boolean;
  huCount: number;
  totalFan: number;
  usedSkillThisTurn: boolean;
  usedKillThisTurn: boolean;
  extraBasicBonus: number;
  extraChessBonus: number;
  caocaoBonusSha?: number;
  leBuSiShuActive: boolean;
  bingLiangActive: boolean;
  missileHits: number;
}

// ===== Pending Prompts =====
export interface OutsidePickItem {
  pickerSeat: Seat;
  targetSeat: Seat | 'any_enemy';
  count: number;
  reason: string;
  element?: 'fire' | 'thunder';
  damageCards?: SgsCard[];
  isCardlessSha?: boolean;
}

export interface SgsResponsePrompt {
  kind: 'SGS_RESPONSE';
  targetSeat: Seat;
  sourceSeat: Seat;
  reason: 'shan' | 'sha' | 'wuxie' | 'huogong' | 'rescue';
  cardName: string;
  element?: 'fire' | 'thunder';
  damage: number;
  pendingChainCardId?: string;
  onResolve?: 'damage' | 'negate_trick' | 'duel_hit' | 'chess_combat' | 'jiedao_clash' | 'jiedao_clash_shan';
  combatFromId?: string;
  combatToId?: string;
  combatRetreatId?: string;
  wineBoost?: boolean;
  gudingKill?: boolean;
  gudingBoost?: boolean;
  drawOnHit?: boolean;
  shaCard?: SgsCard;
  damageCards?: SgsCard[];
  isCardlessSha?: boolean;
  duelTurnSeat?: Seat;
  duelOtherSeat?: Seat;
  duelSourceNodeId?: string;
  duelTargetNodeId?: string;
  duelOriginalSourceSeat?: Seat;
  jiedaoCasterSeat?: Seat;
  jiedaoAttackerNodeId?: string;
  jiedaoDefenderNodeId?: string;
  jiedaoDefenderSeat?: Seat;
  trickSummary?: string;
  remainingTargets?: Seat[];
  postPicks?: OutsidePickItem[];
  requiredResponses?: number;
  unblockable?: boolean;
}

export interface SgsTrickReversePrompt {
  kind: 'SGS_TRICK_REVERSE';
  targetSeat: Seat;
  sourceSeat: Seat;
  trickCard: SgsCard;
  canUnoReverse: boolean;
  canWuxie: boolean;
  isGroupTrick?: boolean;
  isUnoSkip?: boolean;
  originalTargetSeat?: Seat;
  sourceNodeId?: string;
  targetNodeId?: string;
  secondTargetSeat?: Seat;
}

export interface PickOutsidePiecePrompt {
  kind: 'PICK_OUTSIDE_PIECE';
  pickerSeat: Seat;
  targetSeat: Seat | 'any_enemy';
  remainingCount: number;
  reason: string;
  element?: 'fire' | 'thunder';
  allowChain?: boolean;
  damageCards?: SgsCard[];
  isCardlessSha?: boolean;
  nextPicks?: OutsidePickItem[];
  resumeSgsPrompt?: SgsResponsePrompt;
  afterPicksContinueTurnStart?: { seat: Seat; remainingDelays: SgsCard[] };
}

export interface HuoGongShowPrompt {
  kind: 'HUOGONG_SHOW';
  casterSeat: Seat;
  targetSeat: Seat;
  targetNodeId: string;
  reversed?: boolean;
  sourceCard?: SgsCard;
}

export interface HuoGongPrompt {
  kind: 'HUOGONG_DISCARD';
  casterSeat: Seat;
  targetSeat: Seat;
  targetNodeId: string;
  shownCard: SgsCard;
  sourceCard?: SgsCard;
}

export interface ScoutPiecePickPrompt {
  kind: 'SCOUT_PIECE_PICK';
  pickerSeat: Seat;
  remainingCount: number;
  reason: string;
}

export interface WuguPickPrompt {
  kind: 'WUGU_PICK';
  cards: SgsCard[];
  queue: Seat[];
  sourceSeat: Seat;
  takenLog?: { seat: Seat; label: string }[];
}

export interface TrickZonePickPrompt {
  kind: 'TRICK_ZONE_PICK';
  casterSeat: Seat;
  targetSeat: Seat;
  trickName: '顺手牵羊' | '过河拆桥' | '寒冰剑' | '反馈';
  reversed?: boolean;
  handOnly?: boolean;
}

export interface GuanshiAxePrompt {
  kind: 'GUANSHI_AXE';
  attackerSeat: Seat;
  targetSeat: Seat;
  mode: 'chess_combat' | 'remote_damage';
  combatFromId?: string;
  combatToId?: string;
  combatRetreatId?: string;
  wineBoost?: boolean;
  gudingBoost?: boolean;
  element?: 'fire' | 'thunder';
  drawOnHit?: boolean;
  damage?: number;
  cardName: string;
  damageCards?: SgsCard[];
  isCardlessSha?: boolean;
}

export interface CixiongChoicePrompt {
  kind: 'CIXIONG_CHOICE';
  attackerSeat: Seat;
  targetSeat: Seat;
  resumePrompt?: SgsResponsePrompt;
}

export interface QilinHorsePickPrompt {
  kind: 'QILIN_HORSE_PICK';
  attackerSeat: Seat;
  targetSeat: Seat;
}

export interface RevivePiecePickPrompt {
  kind: 'REVIVE_PIECE_PICK';
  pickerSeat: Seat;
  targetSeat: Seat;
  reason: string;
  options: PieceKind[];
}

export interface ReviveNodePickPrompt {
  kind: 'REVIVE_NODE_PICK';
  pickerSeat: Seat;
  targetSeat: Seat;
  pieceKind: PieceKind;
  reason: string;
}

export interface FlagDyingRescuePrompt {
  kind: 'FLAG_DYING_RESCUE';
  dyingSeat: Seat;
  killerSeat: Seat;
  flagNodeId: string;
  sourceType: 'chess_attack' | 'missile';
  attackerNodeId?: string;
  queue: Seat[];
  resumeMissileQueue?: Seat[];
  resumeMissileReason?: string;
  resumeChain?: DdzChainState;
  damageCards?: SgsCard[];
  isCardlessSha?: boolean;
}

export interface DdzChainState {
  ownerSeat: Seat;
  activeCombo: DouDizhuCombo;
  lastPlayerSeat: Seat;
  passedSeats: Seat[];
  pendingSeat: Seat;
}

export interface DdzChainPrompt {
  kind: 'DDZ_CHAIN';
  chain: DdzChainState;
}

export interface MahjongPengDiscardPrompt {
  kind: 'MAHJONG_PENG_DISCARD';
  seat: Seat;
  resumeChain?: DdzChainState;
}

export interface MahjongGangDiscardPrompt {
  kind: 'MAHJONG_GANG_DISCARD';
  seat: Seat;
  drawnTileId: string;
  resumeChain?: DdzChainState;
}

export interface MahjongMoqieDiscardPrompt {
  kind: 'MAHJONG_MOQIE_DISCARD';
  seat: Seat;
  drawnTileId?: string;
}

export interface DiscardHandPrompt {
  kind: 'DISCARD_HAND';
  seat: Seat;
  requiredCount: number;
}

export interface MahjongClaimPrompt {
  kind: 'MAHJONG_CLAIM';
  tile: MahjongTile;
  fromSeat: Seat;
  options: MahjongClaimOption[];
  decidedSeats: Seat[];
  decisions: Record<number, 'hu' | 'gang' | 'peng' | 'pass'>;
  resumeChain?: DdzChainState;
}

export interface MissileTargetPrompt {
  kind: 'MISSILE_TARGET';
  queue: Seat[];
  sourceReason: string;
  afterClaimSwitchToSeat?: Seat;
  resumeChain?: DdzChainState;
  remainingShots?: number;
}

export interface GuanxingPickPrompt {
  kind: 'GUANXING_PICK';
  seat: Seat;
  cards: SgsCard[];
  pendingDelays: SgsCard[];
}

export interface SimayiGuicaiPrompt {
  kind: 'SIMAYI_GUICAI';
  simayiSeat: Seat;
  judgeTargetSeat: Seat;
  trickName: '闪电' | '乐不思蜀' | '兵粮寸断' | '八卦阵';
  judgeCard: SgsCard;
  modifierKind?: 'guicai' | 'guidao';
  delayCard?: SgsCard;
  remainingDelays?: SgsCard[];
  baguaContext?: {
    mode: 'chess_combat' | 'jiedao_clash';
    attackerSeat: Seat;
    fromId?: string;
    toId?: string;
    retreatId?: string;
    wineBoost?: boolean;
    gudingKill?: boolean;
    element?: 'fire' | 'thunder';
    drawOnHit?: boolean;
    shaCard?: SgsCard;
    damageCards?: SgsCard[];
    isCardlessSha?: boolean;
    triggerFangtian?: boolean;
    deferCixiongToHuman?: boolean;
    jiedaoCasterSeat?: Seat;
    jiedaoAttackerNodeId?: string;
    jiedaoDefenderNodeId?: string;
  };
}

export interface TuxiChoicePrompt {
  kind: 'TUXI_CHOICE';
  seat: Seat;
  eligibleTargets: Seat[];
  maxTargets: number;
}

export interface SacrificePiecePrompt {
  kind: 'SACRIFICE_PIECE_PICK';
  seat: Seat;
  remainingCount: number;
  reason: string;
  callback:
    | { type: 'kurou' }
    | { type: 'yili'; targetSeat?: Seat }
    | { type: 'longnu' }
    | { type: 'yeyan_big'; targetSeat: Seat }
    | { type: 'wumou' }
    | { type: 'exp_skill'; skillId: string; targetSeat?: Seat };
}

export interface PindianPickPrompt {
  kind: 'PINDIAN_PICK';
  initiatorSeat: Seat;
  targetSeat: Seat;
  skillName: string;
  step: 'initiator' | 'target';
  initiatorCard?: SgsCard;
  callback:
    | { type: 'quhu'; initiatorSeat: Seat; targetSeat: Seat }
    | { type: 'tianyi'; initiatorSeat: Seat; targetSeat: Seat }
    | { type: 'lieren'; initiatorSeat: Seat; targetSeat: Seat }
    | { type: 'zhiti'; initiatorSeat: Seat; targetSeat: Seat }
    | { type: 'exp_pindian'; skillId: string; initiatorSeat: Seat; targetSeat: Seat; onWin: 'damage' | 'steal' | 'buff' | 'draw2'; onLose?: 'self_damage' | 'none' };
}

export type PendingPrompt =
  | SgsResponsePrompt
  | SgsTrickReversePrompt
  | PickOutsidePiecePrompt
  | HuoGongShowPrompt
  | HuoGongPrompt
  | ScoutPiecePickPrompt
  | WuguPickPrompt
  | TrickZonePickPrompt
  | GuanshiAxePrompt
  | CixiongChoicePrompt
  | QilinHorsePickPrompt
  | RevivePiecePickPrompt
  | ReviveNodePickPrompt
  | FlagDyingRescuePrompt
  | GuanxingPickPrompt
  | SimayiGuicaiPrompt
  | TuxiChoicePrompt
  | SacrificePiecePrompt
  | PindianPickPrompt
  | DdzChainPrompt
  | MahjongMoqieDiscardPrompt
  | MahjongGangDiscardPrompt
  | DiscardHandPrompt
  | MahjongPengDiscardPrompt
  | MahjongClaimPrompt
  | MissileTargetPrompt;

// ===== Turn Checklist & Logs =====
export interface TurnFlags {
  movedPiece: boolean;
  baseMovesUsed: number;
  extraMovesRemaining: number;
  discardedMahjong: boolean;
  playedShaCount: number;
  caocaoExtraFreeSha?: number;
  usedWineThisTurn: boolean;
  playedCardsCount: number;
  usedZhangFeiUnblock: boolean;
  gangKaiPending: boolean;
}

export type LogCategory = 'system' | 'chess' | 'sgs' | 'ddz' | 'uno' | 'mahjong' | 'missile' | 'general';

export interface LogEntry {
  id: number;
  turn: number;
  category: LogCategory;
  text: string;
}

export type EffectKind =
  | 'sha'
  | 'fire_sha'
  | 'thunder_sha'
  | 'duel'
  | 'shan'
  | 'peach'
  | 'wine'
  | 'trick'
  | 'pindian'
  | 'card_clash'
  | 'uno_reverse'
  | 'mj_chi'
  | 'mj_peng'
  | 'mj_gang'
  | 'mj_hu';

export interface EffectCardMini {
  seatLabel: string;
  suit: string;
  rank: string;
  name: string;
  isRed: boolean;
  winner?: boolean;
}

export interface CombatEffectEvent {
  id: number;
  kind: EffectKind;
  fromSeat: Seat;
  toSeat: Seat;
  label: string;
  fromNodeId?: string;
  toNodeId?: string;
  cards?: EffectCardMini[];
  subTitle?: string;
  outcomeText?: string;
  timestamp: number;
}

export interface JudgeAnimationEvent {
  id: number;
  targetSeat: Seat;
  trickName: '闪电' | '乐不思蜀' | '兵粮寸断' | '八卦阵';
  judgeCard: SgsCard;
  replacedBySeat?: Seat;
  replacedCard?: SgsCard;
  hit: boolean;
  resultText: string;
  timestamp: number;
}

export interface MissileAnimation {
  id: number;
  fromSeat: Seat;
  targetNodeId: string;
  destroyedLabel: string;
  timestamp: number;
}

export interface OpeningDiceInfo {
  dicePairs: [[number, number], [number, number]];
  rolls: [number, number];
  winnerSeat: Seat;
}

export interface OpeningDiceSession {
  contenders: Seat[];
  queueIdx: number;
  roundNum: number;
  dicePairs: [[number, number], [number, number]];
  rolls: [number, number];
  winnerSeat: Seat | null;
  tieNotice: string | null;
  lastRoll?: {
    id: number;
    seat: Seat;
    d1: number;
    d2: number;
    power: number;
    dirX: number;
    dirY: number;
  };
}

export interface OpeningGeneralSession {
  candidates: Partial<Record<Seat, GeneralId[]>>;
  pickedSeats: Seat[];
}

export interface GameConfig {
  enableGenerals: boolean;
  enabledPacks?: GeneralPack[];
  playerGeneral: GeneralId;
  southFormation: Record<string, PieceKind>;
  southDingque?: MahjongSuit | null;
  firstSeat?: Seat;
  deferFirstTurn?: boolean;
  seed?: number;
  seatBots?: [boolean, boolean];
  seatNames?: [string, string];
  seatGenerals?: Partial<Record<Seat, GeneralId>>;
  seatSecondaryGenerals?: Partial<Record<Seat, GeneralId>>;
  seatBenches?: Partial<Record<Seat, GeneralId[]>>;
  seatFormations?: Partial<Record<Seat, Record<string, PieceKind>>>;
  formationMode?: boolean;
  dualGenerals?: boolean;
  benchMode?: 'all12' | 'split6';
  enemyAutoSwap?: boolean;
  playerAutoSwap?: boolean;
}

export interface GameState {
  phase: 'playing' | 'ended';
  winnerTeam: Team | null;
  winReason: string | null;
  turn: number;
  currentSeat: Seat;
  turnPhase: 'action' | 'end_mahjong';
  turnDirection: 1 | -1;
  skipSeats: Seat[];
  multiplier: number;
  enableGenerals: boolean;
  enabledPacks?: GeneralPack[];
  formationMode?: boolean;
  dualGenerals?: boolean;
  enemyAutoSwap?: boolean;
  board: BoardState;
  players: [PlayerState, PlayerState];
  mainDeck: SgsCard[];
  mainDiscard: SgsCard[];
  unoTopCard: SgsCard | null;
  unoActiveColor: UnoActiveColor;
  unoLastPlayedBy: Seat | null;
  openingDice: OpeningDiceInfo;
  openingDiceSession?: OpeningDiceSession | null;
  openingGeneralSession?: OpeningGeneralSession | null;
  mahjongWall: MahjongTile[];
  mahjongDiscardCount: number;
  mahjongDrawCount: number;
  mahjongRound: number;
  turnFlags: TurnFlags;
  pendingPrompt: PendingPrompt | null;
  lastPlayedInfo: string;
  logs: LogEntry[];
  nextLogId: number;
  lastMissile: MissileAnimation | null;
  lastEffect: CombatEffectEvent | null;
  lastJudge: JudgeAnimationEvent | null;
  lastCombatNodeId: string | null;
  pausedBy?: { seat: Seat; name: string; pausedAt: number } | null;
  rngState: number;
}

// ===== Actions =====
export type GameAction =
  | { type: 'MOVE_PIECE'; seat: Seat; fromId: string; toId: string; shaCardId?: string; shaCardIds?: [string, string]; useDdzStack?: boolean }
  | { type: 'SET_OPENING_DICE'; dicePairs: [[number, number], [number, number]]; rolls: [number, number]; winnerSeat: Seat }
  | { type: 'ROLL_OPENING_DICE'; seat: Seat; power?: number; dirX?: number; dirY?: number }
  | { type: 'CONFIRM_OPENING_DICE'; seat: Seat }
  | { type: 'PICK_OPENING_GENERAL'; seat: Seat; generalId: GeneralId }
  | { type: 'PLAY_SGS_CARD'; seat: Seat; cardId: string; targetSeat?: Seat; secondTargetSeat?: Seat; sourceNodeId?: string; targetNodeId?: string; targetZone?: 'hand' | 'weapon' | 'armor' | 'horsePlus' | 'horseMinus' | 'delay'; delayCardId?: string; recast?: boolean; asSha?: boolean; asShan?: boolean }
  | { type: 'PLAY_DDZ_COMBO'; seat: Seat; cardIds: string[]; targetSeat?: Seat; targetNodeId?: string }
  | { type: 'PASS_DDZ'; seat: Seat }
  | { type: 'CONVERT_BONUS_TO_MOQIE'; seat: Seat }
  | { type: 'USE_DDZ_STACK'; seat: Seat; effect: 'move' | 'wine' | 'peach' | 'moqie' }
  | { type: 'USE_UNO_STACK'; seat: Seat; effect: 'wine' | 'peach' }
  | { type: 'PICK_REVIVE_PIECE'; seat: Seat; pieceKind: PieceKind }
  | { type: 'PLACE_REVIVE_PIECE'; seat: Seat; targetNodeId: string }
  | { type: 'RESPOND_FLAG_DYING'; seat: Seat; save: boolean; cardId?: string; useDdzStack?: boolean; useUnoStack?: boolean }
  | { type: 'PLAY_UNO_CARD'; seat: Seat; cardId: string; chosenColor?: UnoActiveColor }
  | { type: 'CALL_UNO'; seat: Seat }
  | { type: 'CATCH_UNO'; catcherSeat: Seat; targetSeat: Seat }
  | { type: 'DISCARD_MAHJONG'; seat: Seat; tileId: string }
  | { type: 'CLAIM_MAHJONG'; seat: Seat; decision: 'hu' | 'gang' | 'peng' | 'pass' }
  | { type: 'SELF_MAHJONG_ACTION'; seat: Seat; action: 'zimo_hu' | 'an_gang' | 'bu_gang'; tileKey?: string }
  | { type: 'LAUNCH_MISSILE'; seat: Seat; targetNodeId: string }
  | { type: 'PICK_OUTSIDE_PIECE'; seat: Seat; targetNodeId: string }
  | { type: 'SHOW_HUOGONG_CARD'; seat: Seat; cardId: string }
  | { type: 'RESPOND_HUOGONG'; seat: Seat; discardCardId?: string }
  | { type: 'PICK_SCOUT_PIECE'; seat: Seat; targetNodeId: string }
  | { type: 'PICK_WUGU_CARD'; seat: Seat; cardId: string }
  | { type: 'PICK_TRICK_ZONE'; seat: Seat; zone: 'hand' | 'weapon' | 'armor' | 'horsePlus' | 'horseMinus' | 'delay'; delayCardId?: string; handIndex?: number }
  | { type: 'RESPOND_GUANSHI'; seat: Seat; cardIds?: string[]; equipSlots?: Array<'armor' | 'horsePlus' | 'horseMinus'> }
  | { type: 'RESPOND_CIXIONG'; seat: Seat; choice: 'discard' | 'draw'; cardId?: string }
  | { type: 'PICK_QILIN_HORSE'; seat: Seat; slot: 'horsePlus' | 'horseMinus' }
  | { type: 'RESPOND_SGS'; seat: Seat; cardId?: string; extraCardId?: string; useDdzStack?: boolean; useHujia?: boolean; accept: boolean }
  | { type: 'RESPOND_TRICK_REVERSE'; seat: Seat; reverseCardId?: string; wuxieCardId?: string }
  | { type: 'PICK_SACRIFICE_PIECE'; seat: Seat; targetNodeId: string }
  | { type: 'RESPOND_PINDIAN'; seat: Seat; cardId: string }
  | {
      type: 'USE_GENERAL_SKILL';
      seat: Seat;
      skill: GeneralSkillId;
      cardIds?: string[];
      targetSeat?: Seat;
      secondTargetSeat?: Seat;
    }
  | { type: 'RESPOND_GUANXING'; seat: Seat; topCardIds: string[]; bottomCardIds: string[] }
  | { type: 'SET_GENERAL'; seat: Seat; generalId: GeneralId }
  | { type: 'QUEUE_GENERAL_SWAP'; seat: Seat; slot: 'primary' | 'secondary'; generalId: GeneralId }
  | { type: 'TOGGLE_AUTO_SWAP_GENERALS'; seat: Seat; enabled: boolean }
  | { type: 'AI_PICK_BENCH_GENERAL'; seat: Seat }
  | { type: 'SET_DINGQUE'; seat: Seat; suit: MahjongSuit }
  | { type: 'RESPOND_GUICAI'; seat: Seat; cardId?: string }
  | { type: 'RESPOND_TUXI'; seat: Seat; targetSeats: Seat[]; handIndices?: Partial<Record<Seat, number>> }
  | { type: 'TOGGLE_SEAT_BOT'; seat: Seat; isBot: boolean }
  | { type: 'TOGGLE_PAUSE'; seat: Seat; paused: boolean }
  | { type: 'END_TURN'; seat: Seat }
  | { type: 'DISCARD_MAIN_CARDS'; seat: Seat; cardIds: string[] };
