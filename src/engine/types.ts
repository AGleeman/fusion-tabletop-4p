export type Seat = 0 | 1 | 2 | 3; // 0=南(玩家), 1=东, 2=北(南队友), 3=西
export type Team = 0 | 1; // 0=[0,2], 1=[1,3]

export const SEAT_NAMES: Record<Seat, string> = {
  0: '南军',
  1: '东军',
  2: '北军',
  3: '西军',
};

export const SEAT_SHORT: Record<Seat, string> = {
  0: '南',
  1: '东',
  2: '北',
  3: '西',
};

export const getTeam = (seat: Seat): Team => (seat === 0 || seat === 2 ? 0 : 1);
export const getTeammate = (seat: Seat): Seat => ((seat + 2) % 4) as Seat;
export const isEnemy = (a: Seat, b: Seat): boolean => getTeam(a) !== getTeam(b);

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

export function nextSeat(seat: Seat, dir: 1 | -1 = 1): Seat {
  return ((seat + dir + 4) % 4) as Seat;
}

// ===== Luzhanqi (四角军棋) =====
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
  r: number;  // 0..16
  c: number;  // 0..16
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

export type BoardState = Record<string, BoardPiece | null>; // nodeId -> piece

export type FormationStyle = 'balanced' | 'aggressive' | 'defensive' | 'random';

// ===== Unified Main Deck (三国杀军争 160 + 大小王 4 + UNO 32 = 196) =====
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
  rank: number; // 1..13 (A=1..K=13), 2..9 (UNO 2-9可当扑克!), 14=小王, 15=大王, 0=UNO 0/1/功能牌
  category: CardCategory;
  element?: 'fire' | 'thunder';
  unoColor: UnoColor;
  unoAction?: UnoActionKind;
  unoNumber?: number; // 0..9 for standard UNO number cards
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
  mainRank: number; // 3..17
  length: number;   // run length for straight / pair_straight / airplane; count for bomb/rocket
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

// ===== Generals (Batch 1: 标准25 + 风火林山阴雷 + 12神将 + 钟会 = 85将) =====
export type GeneralId =
  | 'none'
  // 标准 (25)
  | 'caocao'
  | 'simayi'
  | 'guojia'
  | 'zhangliao'
  | 'liubei'
  | 'guanyu'
  | 'zhangfei'
  | 'zhugeliang'
  | 'zhaoyun'
  | 'lumeng'
  | 'huangyueying'
  | 'sunquan'
  | 'xiahoudun'
  | 'xuchu'
  | 'zhenji'
  | 'machao'
  | 'ganning'
  | 'huanggai'
  | 'zhouyu'
  | 'daqiao'
  | 'luxun'
  | 'sunshangxiang'
  | 'huatuo'
  | 'lvbu'
  | 'diaochan'
  // 风 (8)
  | 'xiahouyuan'
  | 'caoren'
  | 'huangzhong'
  | 'weiyan'
  | 'xiaoqiao'
  | 'zhoutai'
  | 'zhangjiao'
  | 'yuji'
  // 火 (8)
  | 'dianwei'
  | 'xunyu'
  | 'wolong'
  | 'pangtong'
  | 'taishici'
  | 'yuanshao'
  | 'yanliangwenchou'
  | 'pangde'
  // 林 (8)
  | 'xuhuang'
  | 'caopi'
  | 'menghuo'
  | 'zhurong'
  | 'sunjian'
  | 'lusu'
  | 'dongzhuo'
  | 'jiaxu'
  // 山 (8)
  | 'zhanghe'
  | 'dengai'
  | 'jiangwei'
  | 'liushan'
  | 'sunce'
  | 'zhangzhaozhanghong'
  | 'zuoci'
  | 'caiwenji'
  // 阴 (7)
  | 'wangji'
  | 'kuailiangkuaiyue'
  | 'wangping'
  | 'yanyan'
  | 'luji'
  | 'xuyou'
  | 'luzhi'
  // 雷 (8)
  | 'haozhao'
  | 'guanqiujian'
  | 'chendao'
  | 'zhugezhan'
  | 'lukang'
  | 'zhoufei'
  | 'yuanshu'
  | 'zhangxiu'
  // 神 (12)
  | 'shengguanyu'
  | 'shenglumeng'
  | 'shengzhouyu'
  | 'shengzhugeliang'
  | 'shengcaocao'
  | 'shenglvbu'
  | 'shengzhaoyun'
  | 'shengsimayi'
  | 'shengliubei'
  | 'shengluxun'
  | 'shengzhangliao'
  | 'shengganning'
  // 一将成名 (1)
  | 'zhonghui';

export type GeneralPack = '标准' | '风' | '火' | '林' | '山' | '阴' | '雷' | '神' | '将';

export type EquipSlot = 'weapon' | 'armor' | 'horsePlus' | 'horseMinus';

export type GeneralSkillId =
  | 'rende'
  | 'zhiheng'
  | 'tuxi'
  | 'shensu'
  | 'jushou'
  | 'guhuo'
  | 'qiangxi'
  | 'quhu'
  | 'huoji'
  | 'lianhuan'
  | 'tianyi'
  | 'luanji'
  | 'shuangxiong'
  | 'duanliang'
  | 'dimeng'
  | 'luanwu'
  | 'qiaobian'
  | 'jixi'
  | 'tiaoxin'
  | 'paiyi'
  // 标准补全
  | 'luoyi'
  | 'qixi'
  | 'kurou'
  | 'fanjian'
  | 'guose'
  | 'jieyin'
  | 'qingnang'
  | 'lijian'
  | 'jijiang'
  // 阴
  | 'shenshi'
  | 'feijun'
  | 'yili'
  | 'chenglue'
  | 'zhenliang'
  // 雷
  | 'qingce'
  | 'wanglie'
  | 'zuilun'
  | 'jueyan'
  | 'huairou'
  | 'kongsheng'
  | 'xiongluan'
  // 神
  | 'gongxin'
  | 'yeyan'
  | 'qixing'
  | 'kuangfeng'
  | 'dawu'
  | 'wuqian'
  | 'shenfen'
  | 'jilue'
  | 'longnu'
  | 'cuike'
  | 'zhanhuo'
  | 'duorui'
  | 'poxi'
  | 'jieying';

export interface GeneralDef {
  id: GeneralId;
  name: string;
  kingdom: '魏' | '蜀' | '吴' | '群' | '神';
  gender: 'male' | 'female';
  pack: GeneralPack;
  handLimit: number; // 主手牌上限（按武将原版体力上限×2）
  skillNames: string[];
  lordSkills?: string[];
  limitedSkills?: string[];
  awakeningSkills?: string[];
  conversionSkills?: string[];
  missionSkills?: string[];
  summary: string;
}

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
  isManaged?: boolean; // 真人玩家主动开启托管中（区分永久 AI）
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
  handLimit: number; // 主手牌上限（3 或 4）
  fallenPieces: PieceKind[]; // 已阵亡非军旗棋子（供桃/桃园/仁德复活）
  chained: boolean;
  wineActive: boolean;
  engineerBuffRounds: number; // ✈️ 飞机 -> 全体步兵工兵化剩余回合
  equipment: PlayerEquipment;
  delayTricks: SgsCard[]; // 乐不思蜀 / 兵粮寸断 / 闪电
  mainHand: SgsCard[];
  unoCalled: boolean;
  unoStack: number; // 每喊一次 UNO +1 层，可当 桃 或 酒 使用
  mahjongHand: MahjongTile[];
  mahjongMelds: MahjongMeld[];
  mahjongRiver: MahjongTile[];
  huTiles?: MahjongTile[]; // 已胡并公开展示给其他玩家的胡牌
  lastDrawnMahjongTileId?: string | null;
  dingque: MahjongSuit;
  hasHu: boolean;
  huCount: number;
  totalFan: number;
  usedSkillThisTurn: boolean;
  usedKillThisTurn: boolean;
  extraBasicBonus: number; // 斗地主无人能接奖励：额外基本牌额度（可直接远程出杀杀人/喝酒）
  extraChessBonus: number; // 跨回合保留的额外军棋移动额度
  caocaoBonusSha?: number; // 曹操【奸雄】受无牌之杀积攒的额外出杀次数（下回合生效）
  leBuSiShuActive: boolean; // 本回合乐不思蜀生效（无法打三国杀/斗地主/UNO，仍须移棋与出麻将）
  bingLiangActive: boolean; // 本回合兵粮寸断生效（跳过4张主牌摸牌）
  missileHits: number;
}

// ===== Pending Prompts =====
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

export interface OutsidePickItem {
  pickerSeat: Seat;
  targetSeat: Seat | 'any_enemy';
  count: number;
  reason: string;
  element?: 'fire' | 'thunder';
  damageCards?: SgsCard[];
  isCardlessSha?: boolean;
}

export interface SgsTrickReversePrompt {
  kind: 'SGS_TRICK_REVERSE';
  targetSeat: Seat;
  sourceSeat: Seat;
  trickCard: SgsCard;
  canUnoReverse: boolean; // ONLY true for single-target tricks! NEVER group tricks or UNO skip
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

export interface DdzChainState {
  ownerSeat: Seat; // whose main turn spawned this chain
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

export interface DiscardHandPrompt {
  kind: 'DISCARD_HAND';
  seat: Seat;
  requiredCount: number;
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

export interface MahjongMoqieDiscardPrompt {
  kind: 'MAHJONG_MOQIE_DISCARD';
  seat: Seat;
  drawnTileId?: string;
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
  sourceReason: string; // e.g. '血流胡牌' / '炸弹空袭'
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
    | { type: 'wumou' };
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
    | { type: 'zhiti'; initiatorSeat: Seat; targetSeat: Seat };
}

export interface GeneralSkillPrompt {
  kind: 'GENERAL_SKILL_ACTION';
  seat: Seat;
  skill: 'tuxi' | 'rende' | 'zhiheng';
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
  | MissileTargetPrompt
  | GeneralSkillPrompt;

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
  | 'uno_reverse'
  | 'mj_chi'
  | 'mj_peng'
  | 'mj_gang'
  | 'mj_hu';

export interface CombatEffectEvent {
  id: number;
  kind: EffectKind;
  fromSeat: Seat;
  toSeat: Seat;
  label: string;
  fromNodeId?: string;
  toNodeId?: string;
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
  dicePairs: [[number, number], [number, number], [number, number], [number, number]];
  rolls: [number, number, number, number];
  winnerSeat: Seat;
}

export interface OpeningDiceSession {
  contenders: Seat[];
  queueIdx: number;
  roundNum: number;
  dicePairs: [[number, number], [number, number], [number, number], [number, number]];
  rolls: [number, number, number, number];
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
  southFormation: Record<string, PieceKind>; // nodeId -> PieceKind (for seat 0)
  southDingque?: MahjongSuit;
  seatBots?: [boolean, boolean, boolean, boolean];
  seatFormations?: Partial<Record<Seat, Record<string, PieceKind>>>;
  seatGenerals?: Partial<Record<Seat, GeneralId>>;
  seatSecondaryGenerals?: Partial<Record<Seat, GeneralId>>;
  seatBenches?: Partial<Record<Seat, GeneralId[]>>;
  seatNames?: Partial<Record<Seat, string>>;
  formationMode?: boolean;
  dualGenerals?: boolean;
  benchMode?: 'all12' | 'split6';
  enemyAutoSwap?: boolean;
  playerAutoSwap?: boolean;
  firstSeat?: Seat;
  deferFirstTurn?: boolean;
  seed?: number;
}

export interface GameState {
  phase: 'playing' | 'ended';
  winnerTeam: Team | null;
  winReason: string | null;
  turn: number;
  currentSeat: Seat;
  turnPhase: 'action' | 'end_mahjong'; // 出牌阶段 | 回合结束阶段(必打1张麻将，任何技能不可跳过)
  turnDirection: 1 | -1; // UNO 反转控制
  skipSeats: Seat[];     // UNO 跳过队列
  multiplier: number;    // 斗地主炸弹倍率
  enableGenerals: boolean;
  enabledPacks?: GeneralPack[];
  formationMode?: boolean;
  dualGenerals?: boolean;
  enemyAutoSwap?: boolean;
  board: BoardState;
  players: [PlayerState, PlayerState, PlayerState, PlayerState];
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
  pausedBy?: { seat: Seat; name: string; pausedAt: number } | null;
  lastCombatNodeId: string | null;
  rngState: number;
}

// ===== Actions =====
export type GameAction =
  | { type: 'MOVE_PIECE'; seat: Seat; fromId: string; toId: string; shaCardId?: string; shaCardIds?: [string, string]; useDdzStack?: boolean }
  | { type: 'SET_OPENING_DICE'; dicePairs: [[number, number], [number, number], [number, number], [number, number]]; rolls: [number, number, number, number]; winnerSeat: Seat }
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
  | { type: 'END_TURN'; seat: Seat }
  | { type: 'DISCARD_MAIN_CARDS'; seat: Seat; cardIds: string[] }
  | { type: 'RESPOND_GUICAI'; seat: Seat; cardId?: string }
  | { type: 'RESPOND_TUXI'; seat: Seat; targetSeats: Seat[]; handIndices?: Partial<Record<Seat, number>> }
  | { type: 'TOGGLE_SEAT_BOT'; seat: Seat; isBot: boolean }
  | { type: 'TOGGLE_PAUSE'; seat: Seat; paused: boolean };
