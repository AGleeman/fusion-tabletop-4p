import type { GeneralId, GeneralSkillId, SgsCard } from './types';
import { ALL_EXPANSION_ENTRIES } from './expansionRunner';

export function getLostHpEquivalent(fallenCount: number): number {
  return Math.min(4, Math.max(0, fallenCount));
}

export const SKILL_OWNER_MAP: Record<GeneralSkillId, GeneralId> = {
  zhiheng: 'sunquan',
  rende: 'liubei',
  tuxi: 'zhangliao',
  shensu: 'xiahouyuan',
  jushou: 'caoren',
  guhuo: 'yuji',
  qiangxi: 'dianwei',
  quhu: 'xunyu',
  huoji: 'wolong',
  lianhuan: 'pangtong',
  tianyi: 'taishici',
  luanji: 'yuanshao',
  shuangxiong: 'yanliangwenchou',
  duanliang: 'xuhuang',
  dimeng: 'lusu',
  luanwu: 'jiaxu',
  qiaobian: 'zhanghe',
  jixi: 'dengai',
  tiaoxin: 'jiangwei',
  paiyi: 'zhonghui',
  // 标准补全
  luoyi: 'xuchu',
  qixi: 'ganning',
  kurou: 'huanggai',
  fanjian: 'zhouyu',
  guose: 'daqiao',
  jieyin: 'sunshangxiang',
  qingnang: 'huatuo',
  lijian: 'diaochan',
  jijiang: 'liubei',
  // 阴
  shenshi: 'kuailiangkuaiyue',
  feijun: 'wangping',
  yili: 'luji',
  chenglue: 'xuyou',
  zhenliang: 'luzhi',
  // 雷
  qingce: 'guanqiujian',
  wanglie: 'chendao',
  zuilun: 'zhugezhan',
  jueyan: 'lukang',
  huairou: 'lukang',
  kongsheng: 'zhoufei',
  xiongluan: 'zhangxiu',
  // 神
  gongxin: 'shenglumeng',
  yeyan: 'shengzhouyu',
  qixing: 'shengzhugeliang',
  kuangfeng: 'shengzhugeliang',
  dawu: 'shengzhugeliang',
  wuqian: 'shenglvbu',
  shenfen: 'shenglvbu',
  jilue: 'shengsimayi',
  longnu: 'shengliubei',
  cuike: 'shengluxun',
  zhanhuo: 'shengluxun',
  duorui: 'shengzhangliao',
  poxi: 'shengganning',
  jieying: 'shengganning',
};

export interface SkillUiPlayerLike {
  generalId: GeneralId;
  secondaryGeneralId?: GeneralId;
  mainHand: SgsCard[];
  fallenPieces: unknown[];
  markerPiles?: Record<string, SgsCard[]>;
  usedLimitedSkills?: string[];
  awakenedSkills?: string[];
  conversionState?: Record<string, 'yang' | 'yin'>;
  abolishedEquipSlots?: Array<'weapon' | 'armor' | 'horsePlus' | 'horseMinus'>;
  shuangxiongColor?: 'red' | 'black' | null;
  skillState?: Record<string, unknown>;
  leBuSiShuActive: boolean;
  usedSkillsThisTurn?: string[];
}

export interface ActiveSkillUiDef {
  gid: GeneralId;
  skill: GeneralSkillId;
  label: string;
  tip: string;
  isLimited?: boolean;
  isConversion?: boolean;
  is4pOnly?: boolean;
  allowsSelfTarget?: boolean;
  repeatable?: boolean;
  checkDisabled?: (me: SkillUiPlayerLike) => boolean;
}

export const ACTIVE_SKILL_UI_DEFS: ActiveSkillUiDef[] = [
  // 标准补全
  { gid: 'xuchu', skill: 'luoyi', label: '裸衣', tip: '弃1张牌，本回合战力+1且+1免费杀，决斗胜额外打击1子', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'ganning', skill: 'qixi', label: '奇袭', tip: '弃1张黑色牌当【过河拆桥】使用（每回合至多2次）', repeatable: true, checkDisabled: (me) => !me.mainHand.some((c) => c.suit === 'spade' || c.suit === 'club') },
  { gid: 'huanggai', skill: 'kurou', label: '苦肉', tip: '主动自损牺牲1枚己方非军旗棋子（营内亦可），摸2张主牌', repeatable: true },
  { gid: 'zhouyu', skill: 'fanjian', label: '反间', tip: '将1张手牌交给敌方令其猜花色，猜错失1枚营外棋子', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'daqiao', skill: 'guose', label: '国色', tip: '将1张♦牌当【乐不思蜀】贴给敌方', checkDisabled: (me) => !me.mainHand.some((c) => c.suit === 'diamond') },
  { gid: 'sunshangxiang', skill: 'jieyin', label: '结姻', tip: '弃2张牌，自身（及2v2队友）各复活1枚阵亡棋子', checkDisabled: (me) => me.mainHand.length < 2 },
  { gid: 'huatuo', skill: 'qingnang', label: '青囊', tip: '弃1张牌为自己或队友复活1枚阵亡棋子', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'diaochan', skill: 'lijian', label: '离间', tip: '弃1张牌令两名角色决斗（可指定自己作为目标！）', allowsSelfTarget: true, checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'liubei', skill: 'jijiang', label: '激将(主公)', tip: '2v2队友代出1张【杀】，刘备获+1移动与+1免费杀', is4pOnly: true },
  // 风/火/林/山/将 已有
  { gid: 'xiahouyuan', skill: 'shensu', label: '神速', tip: '消耗本回合移动力发动1次无视防具的突击' },
  { gid: 'caoren', skill: 'jushou', label: '据守', tip: '摸3张牌，本回合手牌上限+3' },
  { gid: 'yuji', skill: 'guhuo', label: '蛊惑', tip: '弃1张手牌判定：红则打击敌棋，黑则摸2', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'dianwei', skill: 'qiangxi', label: '强袭', tip: '弃1张武器或手牌消灭1枚敌方前线棋子', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'xunyu', skill: 'quhu', label: '驱虎', tip: '与敌方拼点：赢则打击对方，输则反噬', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'wolong', skill: 'huoji', label: '火计', tip: '弃1张红色牌当【火攻】轰击敌方前线棋子' },
  { gid: 'pangtong', skill: 'lianhuan', label: '连环', tip: '弃1张♣牌铁索连环敌方或重铸摸1' },
  { gid: 'taishici', skill: 'tianyi', label: '天义', tip: '与敌拼点：胜出获+1进攻移动与+1免费杀', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'yuanshao', skill: 'luanji', label: '乱击', tip: '弃2张同花色牌当【万箭齐发】', checkDisabled: (me) => me.mainHand.length < 2 },
  { gid: 'yanliangwenchou', skill: 'shuangxiong', label: '双雄', tip: '弃1张与双雄判定异色牌当【决斗】', checkDisabled: (me) => !me.shuangxiongColor },
  { gid: 'xuhuang', skill: 'duanliang', label: '断粮', tip: '弃1张黑色基本/装备牌贴【兵粮寸断】' },
  { gid: 'lusu', skill: 'dimeng', label: '缔盟', tip: '与敌方互换全部主手牌' },
  { gid: 'jiaxu', skill: 'luanwu', label: '乱武(限定)', tip: '每局限1次：全敌方须弃【杀】否则失1棋子', isLimited: true, checkDisabled: (me) => (me.usedLimitedSkills ?? []).includes('luanwu') },
  { gid: 'zhanghe', skill: 'qiaobian', label: '巧变', tip: '弃1张牌清除自身1张判定牌并获+1移动力' },
  { gid: 'dengai', skill: 'jixi', label: '急袭', tip: '觉醒【凿险】后移1「田」当【顺手牵羊】', checkDisabled: (me) => !(me.awakenedSkills ?? []).includes('zaoxian') || (me.markerPiles?.['田']?.length ?? 0) === 0 },
  { gid: 'jiangwei', skill: 'tiaoxin', label: '挑衅', tip: '迫使敌方弃1【杀】否则弃其1张手牌' },
  { gid: 'zhonghui', skill: 'paiyi', label: '排异', tip: '觉醒【自立】后移1「权」令目标摸2牌并打击敌子', checkDisabled: (me) => !(me.awakenedSkills ?? []).includes('zili') || (me.markerPiles?.['权']?.length ?? 0) === 0 },
  // 阴
  { gid: 'kuailiangkuaiyue', skill: 'shenshi', label: '审时(转)', tip: '阳：交1牌给手牌最多敌方并打击其1子，转为阴', isConversion: true, checkDisabled: (me) => (me.conversionState?.shenshi ?? 'yang') !== 'yang' || me.mainHand.length < 1 },
  { gid: 'wangping', skill: 'feijun', label: '飞军', tip: '弃1牌夺手牌更多敌方1牌或拆装备更多敌方1装备（首目标摸2）', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'luji', skill: 'yili', label: '遗礼', tip: '弃1枚「橘」或自损1子，令队友获1橘（1v1摸2牌）' },
  { gid: 'xuyou', skill: 'chenglue', label: '成略(转)', tip: '阳：摸1弃2 / 阴：摸2弃1，并获+1移动与+1免费杀', isConversion: true },
  { gid: 'luzhi', skill: 'zhenliang', label: '贞良(转)', tip: '阳：弃1张与「任」同色牌打击敌方1子，转为阴', isConversion: true, checkDisabled: (me) => (me.conversionState?.zhenliang ?? 'yang') !== 'yang' || me.mainHand.length < 1 },
  // 雷
  { gid: 'guanqiujian', skill: 'qingce', label: '清侧', tip: '觉醒【鸿举】后移1「荣」弃置敌方1张牌', repeatable: true, checkDisabled: (me) => !(me.awakenedSkills ?? []).includes('hongju') || (me.markerPiles?.['荣']?.length ?? 0) === 0 },
  { gid: 'chendao', skill: 'wanglie', label: '往烈', tip: '下次进攻/出牌战力+1且不可响应，之后本回合不能再出牌' },
  { gid: 'zhugezhan', skill: 'zuilun', label: '罪论', tip: '夺取敌方1张手牌或装备并令其摸1张牌' },
  { gid: 'lukang', skill: 'jueyan', label: '决堰', tip: '废除1个装备栏换强力增益（武器+杀/防具摸3/马战力+2）', checkDisabled: (me) => (me.abolishedEquipSlots?.length ?? 0) >= 4 || (me.awakenedSkills ?? []).includes('poshi') },
  { gid: 'lukang', skill: 'huairou', label: '怀柔', tip: '觉醒【破势】后重铸1张装备牌摸1张', repeatable: true, checkDisabled: (me) => !(me.awakenedSkills ?? []).includes('poshi') },
  { gid: 'zhoufei', skill: 'kongsheng', label: '箜声', tip: '将至多2张手牌置作「箜」回合结束收回并自动装备', checkDisabled: (me) => me.mainHand.length < 1 },
  { gid: 'zhangxiu', skill: 'xiongluan', label: '雄乱(限定)', tip: '废除全部装备栏与判定区，获+2杀+2移动且目标本回合禁用闪/无懈', isLimited: true, checkDisabled: (me) => (me.usedLimitedSkills ?? []).includes('xiongluan') },
  // 神
  { gid: 'shenglumeng', skill: 'gongxin', label: '攻心', tip: '检视敌方手牌，弃其1张♥牌或将1张牌控至牌堆顶' },
  { gid: 'shengzhouyu', skill: 'yeyan', label: '业炎(限定)', tip: '4花色+自损2子造成3次火焰打击（或直接2次火焰打击）', isLimited: true, checkDisabled: (me) => (me.usedLimitedSkills ?? []).includes('yeyan') },
  { gid: 'shengzhugeliang', skill: 'qixing', label: '七星', tip: '用选中手牌与「星」标记牌等量互换', checkDisabled: (me) => (me.markerPiles?.['星']?.length ?? 0) === 0 || me.mainHand.length === 0 },
  { gid: 'shengzhugeliang', skill: 'kuangfeng', label: '狂风', tip: '移1「星」令敌方本回合战力受压且火焰伤害翻倍', checkDisabled: (me) => (me.markerPiles?.['星']?.length ?? 0) === 0 },
  { gid: 'shengzhugeliang', skill: 'dawu', label: '大雾', tip: '移1「星」免疫下次非雷电棋损至下回合开始', checkDisabled: (me) => (me.markerPiles?.['星']?.length ?? 0) === 0 },
  { gid: 'shenglvbu', skill: 'wuqian', label: '无前', tip: '耗2枚「暴怒」，本回合获【无双】且无视防具', checkDisabled: (me) => (me.markerPiles?.['暴怒']?.length ?? 0) < 2 },
  { gid: 'shenglvbu', skill: 'shenfen', label: '神愤', tip: '耗6枚「暴怒」全敌损1子+卸装+弃4牌，随后翻面', checkDisabled: (me) => (me.markerPiles?.['暴怒']?.length ?? 0) < 6 },
  { gid: 'shengsimayi', skill: 'jilue', label: '极略', tip: '觉醒【拜印】后耗1「忍」发动制衡摸2并放逐敌方', repeatable: true, checkDisabled: (me) => !(me.awakenedSkills ?? []).includes('baiyin') || (me.markerPiles?.['忍']?.length ?? 0) === 0 },
  { gid: 'shengliubei', skill: 'longnu', label: '龙怒(转)', tip: '阳：自损1子摸1红牌当火杀+1战力；阴：摸1锦囊当雷杀+1杀', isConversion: true },
  { gid: 'shengluxun', skill: 'cuike', label: '摧克', tip: '耗「军略」：奇伤1/偶连环弃1/≥5清标记群伤', checkDisabled: (me) => (me.markerPiles?.['军略']?.length ?? 0) === 0 },
  { gid: 'shengluxun', skill: 'zhanhuo', label: '绽火(限定)', tip: '清「军略」对所有已横置敌方火焰打击并卸光装备', isLimited: true, checkDisabled: (me) => (me.usedLimitedSkills ?? []).includes('zhanhuo') || (me.markerPiles?.['军略']?.length ?? 0) === 0 },
  { gid: 'shengzhangliao', skill: 'duorui', label: '夺锐', tip: '废除1装备栏，封印1名敌方主动技能至下回合结束并摸2', checkDisabled: (me) => (me.abolishedEquipSlots?.length ?? 0) >= 4 },
  { gid: 'shengganning', skill: 'poxi', label: '魄袭', tip: '检视敌手牌弃最多4张异花色牌并按自身弃牌数触发效果' },
  { gid: 'shengganning', skill: 'jieying', label: '劫营', tip: '将「营」交给敌方，其回合结束收回并夺取至多3张手牌', checkDisabled: (me) => (me.markerPiles?.['营']?.length ?? 0) === 0 },
];

// Auto-register all Batch 2+ data-driven active skills (single source of truth!)
for (const entry of ALL_EXPANSION_ENTRIES) {
  for (const sk of entry.activeSkills ?? []) {
    SKILL_OWNER_MAP[sk.skillId] = sk.gid;
    ACTIVE_SKILL_UI_DEFS.push({
      gid: sk.gid,
      skill: sk.skillId,
      label: sk.label,
      tip: sk.tip,
      isLimited: sk.isLimited,
      isConversion: sk.isConversion,
      is4pOnly: sk.is4pOnly,
      allowsSelfTarget: sk.allowsSelfTarget,
      repeatable: (sk.maxUsesPerTurn ?? 1) > 1,
      checkDisabled: (me) => {
        if (sk.isLimited && sk.limitedKey && (me.usedLimitedSkills ?? []).includes(sk.limitedKey)) return true;
        if (sk.requiresAwakened && !(me.awakenedSkills ?? []).includes(sk.requiresAwakened)) return true;
        if (sk.cost?.consumeMarker && (me.markerPiles?.[sk.cost.consumeMarker.key]?.length ?? 0) < sk.cost.consumeMarker.count) return true;
        if (sk.cost?.discardCount && me.mainHand.length < sk.cost.discardCount) return true;
        if (sk.cost?.discardSuit && !me.mainHand.some((c) => c.suit === sk.cost!.discardSuit)) return true;
        if (sk.cost?.discardColor === 'red' && !me.mainHand.some((c) => c.suit === 'heart' || c.suit === 'diamond')) return true;
        if (sk.cost?.discardColor === 'black' && !me.mainHand.some((c) => c.suit === 'spade' || c.suit === 'club')) return true;
        if (sk.cost?.abolishEquipSlot && (me.abolishedEquipSlots?.length ?? 0) >= 4) return true;
        return false;
      },
    });
  }
}
