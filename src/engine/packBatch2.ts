import type { ExpansionGeneralEntry, ExpansionActiveSkillSpec, ExpansionPassiveSpec } from './expansionSpec';
import type { GeneralPack } from './types';

type K = '魏' | '蜀' | '吴' | '群' | '神';
type G = 'male' | 'female';

function def(
  id: string,
  name: string,
  kingdom: K,
  gender: G,
  pack: GeneralPack,
  hp: number,
  skillNames: string[],
  summary: string,
  extras?: {
    lordSkills?: string[];
    limitedSkills?: string[];
    awakeningSkills?: string[];
    conversionSkills?: string[];
  },
  passive?: ExpansionPassiveSpec,
  activeSkills?: ExpansionActiveSkillSpec[],
  benchScore?: [number, number]
): ExpansionGeneralEntry {
  return {
    def: {
      id,
      name,
      kingdom,
      gender,
      pack,
      handLimit: Math.min(10, Math.max(4, hp * 2)),
      skillNames,
      summary,
      ...(extras ?? {}),
    },
    passive,
    activeSkills,
    benchScore,
  };
}

function act(
  gid: string,
  slug: string,
  label: string,
  tip: string,
  effect: ExpansionActiveSkillSpec['effect'],
  opts?: Partial<Omit<ExpansionActiveSkillSpec, 'skillId' | 'gid' | 'label' | 'tip' | 'effect'>>
): ExpansionActiveSkillSpec {
  return {
    skillId: `exp_${gid}_${slug}`,
    gid,
    label,
    tip,
    effect,
    ...opts,
  };
}

/**
 * Batch 2 Catalog:
 * - 界 (界限突破): 58 generals
 * - 将 (一将成名 新增): 55 generals (+ existing zhonghui = 56)
 * - 原 (原创之魂): 16 generals
 * Total new entries: 129 (85 + 129 = 214 playable generals)
 */
export const BATCH2_ENTRIES: ExpansionGeneralEntry[] = [
  // ==================== 界限突破 (58) ====================
  def('jie_xiahoudun', '界夏侯惇', '魏', 'male', '界', 4, ['刚烈', '清俭'], '己方棋损判定非♥令来源弃2牌或失1子；每回合摸牌外获牌可交队友或整备摸1。', undefined, {
    onPieceLost: { judgePunish: true, draw: 1 },
  }, [act('jie_xiahoudun', 'qingjian', '清俭', '将1张牌交给队友并摸1张（1v1整备摸1）', { kind: 'give_ally_draw', draw: 1 }, { cost: { discardCount: 1 } })], [66, 86]),

  def('jie_xuchu', '界许褚', '魏', 'male', '界', 4, ['裸衣'], '每回合可弃1牌获+2战力与+1免费杀，【决斗】/进攻压制极强。', undefined, {
    attackRankBonus: 1,
  }, [act('jie_xuchu', 'luoyi', '界裸衣', '弃1牌本回合战力+2且+1免费杀', { kind: 'grant_move_sha', shas: 1, combatBonus: 2 }, { cost: { discardCount: 1 } })], [88, 46]),

  def('jie_caocao', '界曹操', '魏', 'male', '界', 4, ['奸雄', '护驾', '驭武'], '棋损摸1牌并夺伤；【主公技·护驾】队友代出闪；【驭武】每回合可弃1牌获+1移动与+1免费杀。', { lordSkills: ['护驾'] }, {
    onPieceLost: { draw: 1, stealFromKiller: true },
  }, [act('jie_caocao', 'yuwu', '驭武', '弃1牌获+1移动与+1免费杀', { kind: 'grant_move_sha', moves: 1, shas: 1 }, { cost: { discardCount: 1 } })], [82, 94]),

  def('jie_simayi', '界司马懿', '魏', 'male', '界', 3, ['鬼才', '反馈', '噬天'], '棋损从来源夺1牌；【噬天】弃1黑牌打击敌方1枚营外棋子。', undefined, {
    onPieceLost: { stealFromKiller: true },
  }, [act('jie_simayi', 'shitian', '噬天', '弃1张黑牌打击敌方1枚营外棋子', { kind: 'damage_enemy', count: 1 }, { cost: { discardColor: 'black' } })], [80, 92]),

  def('jie_zhangliao', '界张辽', '魏', 'male', '界', 4, ['突袭'], '每回合可从至多2名敌方各抽取1张手牌。', undefined, undefined, [
    act('jie_zhangliao', 'tuxi', '界突袭', '从敌方抽取至多2张手牌', { kind: 'steal_hand', count: 2 }),
  ], [95, 42]),

  def('jie_guojia', '界郭嘉', '魏', 'male', '界', 3, ['天妒', '遗计', '定天'], '每阵亡1枚棋子摸2张；【定天】每回合可摸1张并置1枚「计」标记。', undefined, {
    onPieceLost: { draw: 2 },
  }, [act('jie_guojia', 'dingtian', '定天', '摸1张主牌并叠1枚「计」', { kind: 'add_marker', markerKey: '计', count: 1, alsoDraw: 1 })], [74, 93]),

  def('jie_lidian', '界李典', '魏', 'male', '界', 3, ['恂恂', '忘隙'], '摸牌阶段多摸1张；己方棋损或造成棋损时摸1张。', undefined, {
    drawBonus: 1,
    onPieceLost: { draw: 1 },
    onEnemyKilled: { draw: 1 },
  }, undefined, [84, 72]),

  def('jie_guanyu', '界关羽', '蜀', 'male', '界', 4, ['武圣', '义绝'], '红色牌均可当【杀】且进攻战力+1；【义绝】与敌拼点赢则打击1子并封技能。', undefined, {
    cardAsSha: 'red',
    attackRankBonus: 1,
  }, [act('jie_guanyu', 'yijue', '义绝', '与敌拼点，赢则打击敌方1子并封印主动技', { kind: 'pindian_strike' })], [90, 56]),

  def('jie_zhangfei', '界张飞', '蜀', 'male', '界', 4, ['咆哮', '替身'], '首张【杀】不可闪避且进攻+1战力；【替身】每回合限1次牺牲1子或耗「勇」摸3张。', undefined, {
    unblockableRule: 'first_sha',
    attackRankBonus: 1,
  }, [act('jie_zhangfei', 'tishen', '替身', '弃1牌获得+1移动与+2免费杀', { kind: 'grant_move_sha', moves: 1, shas: 2 }, { cost: { discardCount: 1 } })], [92, 42]),

  def('jie_zhaoyun', '界赵云', '蜀', 'male', '界', 4, ['龙胆', '涯角'], '【杀】/【闪】互换且进攻+1；响应或回合外损失棋子摸1张。', undefined, {
    cardAsSha: 'shan',
    cardAsShan: 'sha',
    onPieceLost: { draw: 1 },
  }, undefined, [84, 88]),

  def('jie_machao', '界马超', '蜀', 'male', '界', 4, ['马术', '铁骑'], '进攻战力+1，判定红色时【杀】不可响应；【铁骑】封印敌方主动技。', undefined, {
    attackRankBonus: 1,
    unblockableRule: 'red_judge',
  }, [act('jie_machao', 'tieqi_seal', '铁骑封', '弃1牌封印目标敌方主动技1轮并+1战力', { kind: 'silence_enemy' }, { cost: { discardCount: 1 } })], [92, 48]),

  def('jie_xushu', '界徐庶', '蜀', 'male', '界', 4, ['诛害', '潜心', '荐言'], '免疫黑色锦囊；回合结束若未击杀则摸1张；【荐言】每回合摸1张并置「计」。', undefined, {
    immunities: ['black_trick'],
    onTurnEnd: { draw: 1 },
  }, [act('jie_xushu', 'jianyan', '荐言', '令己方/队友摸2张主牌', { kind: 'draw', count: 2 })], [86, 68]),

  def('jie_ganning', '界甘宁', '吴', 'male', '界', 4, ['奇袭', '奋威'], '黑牌当【过河拆桥】（每回合2次）；【限定技·奋威】全敌各弃1牌并令自身摸2张。', { limitedSkills: ['jie_fenwei'] }, undefined, [
    act('jie_ganning', 'qixi', '界奇袭', '弃1黑牌当【过河拆桥】', { kind: 'dismantle_trick' }, { cost: { discardColor: 'black' }, maxUsesPerTurn: 2 }),
    act('jie_ganning', 'fenwei', '奋威(限定)', '限定技：全敌各弃1牌并自身摸2', { kind: 'discard_enemy', count: 1, alsoDraw: 2 }, { isLimited: true, limitedKey: 'jie_fenwei' }),
  ], [90, 52]),

  def('jie_lumeng', '界吕蒙', '吴', 'male', '界', 4, ['克己', '勤学', '攻心'], '未出杀跳过弃牌；回合结束叠「计」；【攻心】检视敌方弃置1张♥或手牌。', undefined, {
    onDiscardPhase: { skipIfNoSha: true },
    onTurnEnd: { addMarker: '计' },
  }, [act('jie_lumeng', 'gongxin', '界攻心', '弃置敌方1张手牌并摸1张', { kind: 'discard_enemy', count: 1, alsoDraw: 1 })], [84, 54]),

  def('jie_huanggai', '界黄盖', '吴', 'male', '界', 4, ['苦肉', '诈降'], '【苦肉】自损1枚棋子（含营内）摸3张，获+1移动+1免费杀且本回合战力+1！', undefined, {
    attackRankBonus: 1,
  }, [act('jie_huanggai', 'kurou', '界苦肉', '自损1枚己方非军旗棋子（营内亦可），摸3张并+1移动+1免费杀', { kind: 'draw', count: 3, moves: 1, shas: 1, combatBonus: 1 }, { cost: { sacrificePieces: 1 } })], [88, 42]),

  def('jie_zhouyu', '界周瑜', '吴', 'male', '界', 3, ['英姿', '反间'], '摸牌+1且手牌上限+2；【反间】交敌方1牌令其弃同花色否则损1子。', undefined, {
    drawBonus: 1,
    handLimitBonus: 2,
  }, [act('jie_zhouyu', 'fanjian', '界反间', '弃1牌打击敌方1枚营外棋子', { kind: 'damage_enemy', count: 1 }, { cost: { discardCount: 1 } })], [94, 52]),

  def('jie_daqiao', '界大乔', '吴', 'female', '界', 3, ['国色', '流离'], '♦牌当【乐不思蜀】或拆敌【乐不思蜀】摸1张；回合开始额外摸1。', undefined, {
    onTurnEnd: { draw: 1 },
  }, [act('jie_daqiao', 'guose', '界国色', '弃1张♦牌贴【乐不思蜀】并摸1张', { kind: 'attach_lebusishu', alsoDraw: 1 }, { cost: { discardSuit: 'diamond' } })], [88, 72]),

  def('jie_luxun', '界陆逊', '吴', 'male', '界', 3, ['谦逊', '连营'], '免疫【顺手牵羊】与【乐不思蜀】；摸牌+1；使用锦囊摸1张。', undefined, {
    immunities: ['shunshou', 'lebusishu'],
    drawBonus: 1,
    onPlayCard: { drawOnTrick: true },
  }, undefined, [86, 82]),

  def('jie_huatuo', '界华佗', '群', 'male', '界', 3, ['急救', '除疠'], '回合外红牌当【桃】救旗；【除疠】每回合弃1牌令敌弃1牌并复活己方1子。', undefined, {
    cardAsPeach: 'red_offturn',
  }, [act('jie_huatuo', 'chuli', '除疠', '弃1牌复活己方1子并令敌弃1牌', { kind: 'revive_self' }, { cost: { discardCount: 1 } })], [84, 92]),

  def('jie_lvbu', '界吕布', '群', 'male', '界', 5, ['无双', '利驭', '复袭'], '【无双】需双【闪】/双【杀】响应；击杀敌子夺1牌并额外+1战力。', undefined, {
    wushuang: true,
    attackRankBonus: 1,
    onEnemyKilled: { steal: true, bonusSha: true },
  }, undefined, [95, 60]),

  def('jie_gongsunzan', '界公孙瓒', '群', 'male', '界', 4, ['趫猛', '义从'], '进攻战力+1；防守战力+1；击杀敌子额外摸1张。', undefined, {
    attackRankBonus: 1,
    defenseRankBonus: 1,
    onEnemyKilled: { draw: 1 },
  }, undefined, [88, 78]),

  def('jie_liubei', '界刘备', '蜀', 'male', '界', 4, ['仁德', '激将', '昭威'], '【仁德】交队友牌并复活1子；【主公技·激将】2v2联动；【昭威】弃1牌获+1移动+1杀。', { lordSkills: ['激将'] }, undefined, [
    act('jie_liubei', 'rende', '界仁德', '弃2张牌（2v2给队友）并复活己方1子', { kind: 'give_ally_draw', draw: 1, reviveIfTwo: true }, { cost: { discardCount: 2 } }),
    act('jie_liubei', 'zhaowei', '昭威', '获+1移动与+1免费杀', { kind: 'grant_move_sha', moves: 1, shas: 1 }),
  ], [90, 56]),

  def('jie_sunshangxiang', '界孙尚香', '蜀', 'female', '界', 3, ['良助', '返乡', '枭姬'], '失去装备摸2张；【良助】弃2张牌复活己方与队友各1子并摸1张。', undefined, {
    onEquipLost: { draw: 2 },
  }, [act('jie_sunshangxiang', 'liangzhu', '良助', '弃2张牌复活己方1子并摸1张', { kind: 'revive_both', alsoDraw: 1 }, { cost: { discardCount: 2 } })], [86, 78]),

  def('jie_zhenji', '界甄姬', '魏', 'female', '界', 3, ['洛神', '倾国'], '回合开始连续判定黑牌入手（最多5张）；黑色手牌均可当【闪】。', undefined, {
    cardAsShan: 'black',
    onTurnStart: { luoshen: true },
  }, undefined, [90, 86]),

  def('jie_huangyueying', '界黄月英', '蜀', 'female', '界', 3, ['集智', '奇才', '贤虑'], '用锦囊摸1张；免疫【顺手牵羊】；手牌上限+2。', undefined, {
    onPlayCard: { drawOnTrick: true },
    immunities: ['shunshou'],
    handLimitBonus: 2,
  }, undefined, [94, 56]),

  def('jie_sunquan', '界孙权', '吴', 'male', '界', 4, ['制衡', '救援', '裁势'], '【制衡】弃所有手牌重摸等量+1张；【主公技·救援】复活联动摸牌。', { lordSkills: ['救援'] }, undefined, [
    act('jie_sunquan', 'zhiheng', '界制衡', '重铸全部手牌并多摸1张', { kind: 'recast_all_hand', count: 1 }),
  ], [94, 54]),

  def('jie_diaochan', '界貂蝉', '群', 'female', '界', 3, ['离间', '闭月', '魅心'], '【离间】弃1牌令两名角色决斗（可指定自己！）；回合结束摸2张。', undefined, {
    onTurnEnd: { draw: 2 },
  }, [act('jie_diaochan', 'lijian', '界离间', '弃1牌令两名角色决斗（可指定自己作为目标）', { kind: 'duel_targets' }, { cost: { discardCount: 1 }, allowsSelfTarget: true })], [92, 60]),

  def('jie_huaxiong', '界华雄', '群', 'male', '界', 6, ['耀武', '势斩', '嚣袭'], '手牌上限10；进攻战力+1；【势斩】每回合限1次发起【决斗】（可自选目标）。', undefined, {
    attackRankBonus: 1,
  }, [act('jie_huaxiong', 'shizhan', '势斩', '令敌方进行1次【决斗】', { kind: 'duel_targets' }, { allowsSelfTarget: true })], [90, 56]),

  def('jie_caoren', '界曹仁', '魏', 'male', '界', 4, ['据守', '解围'], '【据守】摸3张并获+1上限；回合结束摸1张；【解围】清除自身延时锦囊并摸1。', undefined, {
    handLimitBonus: 1,
    onTurnEnd: { draw: 1 },
  }, [act('jie_caoren', 'jiewei', '解围', '清除自身延时锦囊并摸2张', { kind: 'clear_delay', alsoDraw: 2 })], [82, 76]),

  def('jie_huangzhong', '界黄忠', '蜀', 'male', '界', 4, ['烈弓'], '敌手牌≤己方时不可闪避；进攻战力+1且首杀额外强化。', undefined, {
    attackRankBonus: 1,
    unblockableRule: 'high_hand',
  }, undefined, [88, 44]),

  def('jie_xiaoqiao', '界小乔', '吴', 'female', '界', 3, ['天香', '红颜'], '己方棋损摸1并令来源翻面或弃牌；黑桃视作红桃（增强判定）。', undefined, {
    onPieceLost: { draw: 1, flipKiller: true },
  }, undefined, [76, 86]),

  def('jie_yuji', '界于吉', '群', 'male', '界', 3, ['蛊惑', '恚怒'], '【蛊惑】弃1牌摸2张并随机令敌弃1牌；【恚怒】弃1♥牌打击敌1子。', undefined, undefined, [
    act('jie_yuji', 'guhuo', '界蛊惑', '弃1牌摸2张主牌', { kind: 'draw', count: 2 }, { cost: { discardCount: 1 } }),
    act('jie_yuji', 'huinu', '恚怒', '弃1张♥牌打击敌方1子', { kind: 'damage_enemy', count: 1 }, { cost: { discardSuit: 'heart' } }),
  ], [86, 54]),

  def('jie_caiyong', '界蔡邕', '群', 'male', '界', 3, ['辟撰', '通博'], '用锦囊叠1「撰」；【通博】消耗2「撰」摸3张并获+1移动。', undefined, {
    onPlayCard: { drawOnTrick: true },
    initMarkers: [{ key: '撰', count: 2 }],
  }, [act('jie_caiyong', 'tongbo', '通博', '耗1枚「撰」摸2张主牌并+1移动', { kind: 'draw', count: 2, moves: 1 }, { cost: { consumeMarker: { key: '撰', count: 1 } } })], [88, 60]),

  def('jie_liaohua', '界廖化', '蜀', 'male', '界', 4, ['当先', '伏枥'], '回合开始额外+1移动；【限定技·伏枥】复活1子并摸2张。', { limitedSkills: ['jie_fuli'] }, {
    onTurnStart: { extraMove: true },
  }, [act('jie_liaohua', 'fuli', '伏枥(限定)', '限定技：复活1枚己方棋子并摸2张', { kind: 'revive_self', alsoDraw: 2 }, { isLimited: true, limitedKey: 'jie_fuli' })], [86, 60]),

  def('jie_jianyong', '界简雍', '蜀', 'male', '界', 3, ['巧说', '纵适'], '【巧说】与敌拼点，赢则获+1移动+1免费杀并摸1张。', undefined, undefined, [
    act('jie_jianyong', 'qiaoshuo', '巧说', '与敌拼点，赢则获+1移动+1免费杀', { kind: 'pindian_buff' }),
  ], [82, 48]),

  def('jie_lingtong', '界凌统', '吴', 'male', '界', 4, ['旋风', '勇进'], '失去装备时令敌方弃1牌；【勇进】弃1装备牌获得+1移动+1杀。', undefined, {
    onEquipLost: { discardEnemy: true, draw: 1 },
  }, [act('jie_lingtong', 'yongjin', '勇进', '获+1移动与+1免费杀', { kind: 'grant_move_sha', moves: 1, shas: 1 })], [84, 62]),

  def('jie_zhuran', '界朱然', '吴', 'male', '界', 4, ['胆守'], '【胆守】每回合限1次弃1牌，令敌方弃1牌并打击其1枚营外棋子。', undefined, undefined, [
    act('jie_zhuran', 'danshou', '胆守', '弃1牌打击敌方1枚营外棋子', { kind: 'damage_enemy', count: 1 }, { cost: { discardCount: 1 } }),
  ], [86, 48]),

  def('jie_gaoshun', '界高顺', '群', 'male', '界', 4, ['陷阵', '禁酒'], '进攻战力+1；【陷阵】与敌拼点，赢则打击1子并获无视防御。', undefined, {
    attackRankBonus: 1,
  }, [act('jie_gaoshun', 'xianzhen', '陷阵', '与敌拼点，赢则打击敌方1枚营外棋子', { kind: 'pindian_strike' })], [88, 52]),

  def('jie_zhangchunhua', '界张春华', '魏', 'female', '界', 3, ['绝情', '伤逝', '翦灭'], '按已阵亡棋子数提升摸牌；手牌少时回合结束补摸1张；击杀敌子摸1张。', undefined, {
    handLimitBonus: 'lost_hp',
    onEnemyKilled: { draw: 1 },
    onTurnEnd: { draw: 1 },
  }, undefined, [86, 70]),

  def('jie_zhuzhi', '界朱治', '吴', 'male', '界', 4, ['安国'], '【安国】每回合限1次令敌方弃1牌并己方摸1张，有阵亡则额外叠1「勇」。', undefined, undefined, [
    act('jie_zhuzhi', 'anguo', '安国', '夺敌1牌并摸1张', { kind: 'steal_hand', count: 1, alsoDraw: 1 }),
  ], [84, 50]),

  def('jie_bulianshi', '界步练师', '吴', 'female', '界', 3, ['安恤', '追忆', '久思'], '【安恤】从敌夺1牌交队友（1v1自摸1）；己方棋损摸2张。', undefined, {
    onPieceLost: { draw: 2 },
  }, [act('jie_bulianshi', 'anxu', '安恤', '从敌方夺取1张手牌并摸1张', { kind: 'steal_hand', count: 1, alsoDraw: 1 })], [84, 78]),

  def('jie_yanliangwenchou', '界颜良文丑', '群', 'male', '界', 4, ['双雄', '狭勇'], '每回合限1次弃1牌发起【决斗】；进攻战力+1。', undefined, {
    attackRankBonus: 1,
  }, [act('jie_yanliangwenchou', 'shuangxiong', '界双雄', '弃1牌发起【决斗】', { kind: 'duel_targets' }, { cost: { discardCount: 1 }, allowsSelfTarget: true })], [88, 50]),

  def('jie_taishici', '界太史慈', '吴', 'male', '界', 4, ['天义', '荡魔'], '【天义】与敌拼点，赢则获+1移动+1免费杀并打击1子。', undefined, undefined, [
    act('jie_taishici', 'tianyi', '界天义', '与敌拼点赢则+1移动+1免费杀', { kind: 'pindian_buff' }),
  ], [88, 50]),

  def('jie_dianwei', '界典韦', '魏', 'male', '界', 5, ['强袭'], '手牌上限10；【强袭】弃1牌（或自损1子）直接打击敌方1枚营外棋子（每回合2次）。', undefined, undefined, [
    act('jie_dianwei', 'qiangxi', '界强袭', '弃1牌打击敌方1枚营外棋子（每回合至多2次）', { kind: 'damage_enemy', count: 1 }, { cost: { discardCount: 1 }, maxUsesPerTurn: 2 }),
  ], [92, 54]),

  def('jie_pangtong', '界庞统', '蜀', 'male', '界', 3, ['连环', '涅槃'], '【连环】横置敌方或摸1；【限定技·涅槃】复活1子并摸3张。', { limitedSkills: ['jie_niepan'] }, undefined, [
    act('jie_pangtong', 'lianhuan', '界连环', '横置1名敌方并摸1张', { kind: 'chain_enemy', alsoDraw: 1 }),
    act('jie_pangtong', 'niepan', '涅槃(限定)', '限定技：复活1子并摸3张主牌', { kind: 'revive_self', alsoDraw: 3 }, { isLimited: true, limitedKey: 'jie_niepan' }),
  ], [90, 74]),

  def('jie_yuanshao', '界袁绍', '群', 'male', '界', 4, ['乱击', '血裔', '伏弩'], '【乱击】弃2牌视为【万箭齐发】；手牌上限+2。', { lordSkills: ['血裔'] }, {
    handLimitBonus: 2,
  }, [act('jie_yuanshao', 'luanji', '界乱击', '弃2张牌视为发动【万箭齐发】', { kind: 'wanjian_trick' }, { cost: { discardCount: 2 } })], [92, 52]),

  def('jie_wolong', '界卧龙', '蜀', 'male', '界', 3, ['八阵', '火计', '看破', '藏拙'], '黑牌可当【无懈可击】；【火计】弃红牌发动【火攻】；回合结束摸1。', undefined, {
    cardAsWuxie: 'black',
    onTurnEnd: { draw: 1 },
  }, [act('jie_wolong', 'huoji', '界火计', '弃1张红牌发动【火攻】', { kind: 'huogong_trick' }, { cost: { discardColor: 'red' } })], [90, 88]),

  def('jie_zhanghe', '界张郃', '魏', 'male', '界', 4, ['巧变'], '【巧变】弃1牌化解自身延时锦囊并摸2张，获+1移动。', undefined, undefined, [
    act('jie_zhanghe', 'qiaobian', '界巧变', '弃1牌清除延时锦囊并+1移动摸1张', { kind: 'clear_delay', alsoDraw: 1, moves: 1 }, { cost: { discardCount: 1 } }),
  ], [86, 56]),

  def('jie_sunce', '界孙策', '吴', 'male', '界', 4, ['激昂', '魂姿', '英姿', '英魂', '制霸'], '摸牌+1；击杀敌子摸1；阵亡≥3枚觉醒【魂姿】再获+1上限与【英魂】。', { lordSkills: ['制霸'], awakeningSkills: ['jie_hunzi'] }, {
    drawBonus: 1,
    onEnemyKilled: { draw: 1 },
    onTurnStart: { awake: { key: 'jie_hunzi', label: '魂姿', fallenMin: 3, drawOnAwake: 2 } },
  }, undefined, [90, 66]),

  def('jie_caiwenji', '界蔡文姬', '群', 'female', '界', 3, ['断肠', '悲歌', '曲终'], '己方棋损判定并惩罚来源（弃牌/翻面）且摸1张；【曲终】复活1子（限1次）。', { limitedSkills: ['jie_quzhong'] }, {
    onPieceLost: { judgePunish: true, draw: 1 },
  }, [act('jie_caiwenji', 'quzhong', '曲终(限定)', '限定技：复活1枚己方棋子并摸2张', { kind: 'revive_self', alsoDraw: 2 }, { isLimited: true, limitedKey: 'jie_quzhong' })], [74, 88]),

  def('jie_lusu', '界鲁肃', '吴', 'male', '界', 3, ['好施', '缔盟'], '摸牌阶段多摸2张；【缔盟】与敌方互换全部手牌。', undefined, {
    drawBonus: 2,
  }, [act('jie_lusu', 'dimeng', '界缔盟', '与敌方互换全部主手牌', { kind: 'swap_hands' })], [94, 52]),

  def('jie_jiaxu', '界贾诩', '群', 'male', '界', 3, ['完杀', '帷幕', '乱武'], '免疫所有黑色锦囊；【限定技·乱武】全敌方各受1次打击！', { limitedSkills: ['jie_luanwu'] }, {
    immunities: ['black_trick'],
  }, [act('jie_jiaxu', 'luanwu', '界乱武(限定)', '限定技：所有敌方各损失1枚营外棋子', { kind: 'aoe_enemies', count: 1 }, { isLimited: true, limitedKey: 'jie_luanwu' })], [90, 82]),

  def('jie_xuhuang', '界徐晃', '魏', 'male', '界', 4, ['断粮', '辎饵'], '黑牌贴【兵粮寸断】；每回合首次用基本/锦囊牌干扰敌方。', undefined, {
    onPlayCard: { disruptEnemyOnTrick: true },
  }, [act('jie_xuhuang', 'duanliang', '界断粮', '弃1黑牌给敌方贴【兵粮寸断】', { kind: 'attach_bingliang' }, { cost: { discardColor: 'black' } })], [88, 52]),

  def('jie_zhurong', '界祝融', '蜀', 'female', '界', 4, ['烈刃', '巨象'], '免疫【南蛮入侵】；击杀敌子额外夺取1张牌并+1战力。', undefined, {
    immunities: ['nanman'],
    attackRankBonus: 1,
    onEnemyKilled: { steal: true },
  }, undefined, [86, 62]),

  def('jie_wangji', '界王基', '魏', 'male', '界', 3, ['奇制', '进趋'], '使用锦囊干扰敌方1张牌；回合结束摸2张。', undefined, {
    onPlayCard: { disruptEnemyOnTrick: true },
    onTurnEnd: { draw: 2 },
  }, undefined, [92, 52]),

  def('jie_sunliang', '界孙亮', '吴', 'male', '界', 3, ['溃诛', '掣政', '立军'], '【溃诛】每回合弃1牌按人数打击敌方；【掣政】限制手牌少敌方。', { lordSkills: ['立军'] }, undefined, [
    act('jie_sunliang', 'kuizhu', '溃诛', '弃2牌对敌方造成1次群体打击', { kind: 'aoe_enemies', count: 1 }, { cost: { discardCount: 2 } }),
    act('jie_sunliang', 'chezheng', '掣政', '令1名敌方弃1张手牌', { kind: 'discard_enemy', count: 1 }),
  ], [88, 60]),

  def('jie_zhugezhan', '界诸葛瞻', '蜀', 'male', '界', 3, ['罪论', '父荫', '火计', '看破'], '黑牌当【无懈可击】；【罪论】摸3张；【火计】红牌当【火攻】。', undefined, {
    cardAsWuxie: 'black',
    drawBonus: 1,
  }, [act('jie_zhugezhan', 'huoji', '火计', '弃1张红牌发动【火攻】', { kind: 'huogong_trick' }, { cost: { discardColor: 'red' } })], [92, 82]),

  def('jie_lukang', '界陆抗', '吴', 'male', '界', 4, ['谦节', '决堰', '破势', '集智'], '免疫横置/延时/拼点；装备栏作【无懈】；【决堰】废除装备栏换爆发；用锦囊摸1。', undefined, {
    immunities: ['chain', 'delay', 'pindian'],
    cardAsWuxie: 'equip',
    onPlayCard: { drawOnTrick: true },
  }, [act('jie_lukang', 'jueyan', '界决堰', '废除1装备栏，摸2张且+1移动+1免费杀', { kind: 'draw', count: 2, moves: 1, shas: 1 }, { cost: { abolishEquipSlot: true } })], [94, 82]),

  // ==================== 一将成名 (55 新增 + 已有 zhonghui = 56) ====================
  def('caozhi', '曹植', '魏', 'male', '将', 3, ['落英', '酒诗'], '棋损摸1张；【酒诗】翻面自保并获1次复活或摸2张。', undefined, {
    onPieceLost: { draw: 1 },
  }, [act('caozhi', 'jiushi', '酒诗', '翻面并立即摸2张牌且战力+1', { kind: 'draw', count: 2, combatBonus: 1 }, { cost: { flipSelf: true } })], [74, 72]),

  def('yujin', '于禁', '魏', 'male', '将', 4, ['镇军'], '【镇军】弃1牌令敌方弃置1张牌且自身摸1张（兼顾节制与过牌）。', undefined, undefined, [
    act('yujin', 'zhenjun', '镇军', '令敌方弃1牌并自身摸1张', { kind: 'discard_enemy', count: 1, alsoDraw: 1 }),
  ], [78, 56]),

  def('zhangchunhua', '张春华', '魏', 'female', '将', 3, ['绝情', '伤逝'], '手牌上限与摸牌随阵亡棋子提升；回合结束补摸1张。', undefined, {
    handLimitBonus: 'lost_hp',
    drawBonus: 'lost_hp',
    onTurnEnd: { draw: 1 },
  }, undefined, [86, 70]),

  def('fazheng', '法正', '蜀', 'male', '将', 3, ['恩怨', '眩惑'], '己方棋损从来源夺1牌；【眩惑】每回合弃1牌令敌弃1牌并自身摸2。', undefined, {
    onPieceLost: { stealFromKiller: true },
  }, [act('fazheng', 'xuanhuo', '眩惑', '弃1牌夺敌1牌并摸1张', { kind: 'steal_hand', count: 1, alsoDraw: 1 }, { cost: { discardCount: 1 } })], [86, 78]),

  def('masu', '马谡', '蜀', 'male', '将', 3, ['散谣', '制蛮'], '【散谣】弃1牌打击敌方1枚营外棋子；击杀敌子夺1牌。', undefined, {
    onEnemyKilled: { steal: true },
  }, [act('masu', 'sanyao', '散谣', '弃1牌打击敌方1枚营外棋子', { kind: 'damage_enemy', count: 1 }, { cost: { discardCount: 1 } })], [84, 52]),

  def('xushu', '徐庶', '蜀', 'male', '将', 3, ['无言', '举荐'], '免疫黑色锦囊；【举荐】弃1非基本牌摸2张。', undefined, {
    immunities: ['black_trick'],
  }, [act('xushu', 'jujian', '举荐', '弃1张牌摸2张主牌', { kind: 'draw', count: 2 }, { cost: { discardCount: 1 } })], [82, 74]),

  def('lingtong', '凌统', '吴', 'male', '将', 4, ['旋风'], '每失去1张装备区牌，令敌方弃置1张牌并摸1张。', undefined, {
    onEquipLost: { discardEnemy: true, draw: 1 },
  }, undefined, [76, 66]),

  def('wuguotai', '吴国太', '吴', 'female', '将', 3, ['甘露', '补益'], '【甘露】与敌方交换手牌；己方棋损判定♥则复活1子。', undefined, {
    onPieceLost: { reviveOnHeartJudge: true },
  }, [act('wuguotai', 'ganlu', '甘露', '与敌方互换全部主手牌', { kind: 'swap_hands' })], [80, 76]),

  def('xusheng', '徐盛', '吴', 'male', '将', 4, ['破军'], '进攻战力+1；击杀敌子额外夺取1张牌；【破军】弃置敌方1张牌并+1战力。', undefined, {
    attackRankBonus: 1,
    onEnemyKilled: { steal: true },
  }, [act('xusheng', 'pojun', '破军', '令敌方弃1牌并本回合战力+1', { kind: 'discard_enemy', count: 1, combatBonus: 1 })], [90, 50]),

  def('chengong', '陈宫', '群', 'male', '将', 3, ['明策', '智迟'], '【明策】给队友/自己摸1并获+1移动+1免费杀；己方棋损后防守战力+1。', undefined, {
    defenseRankBonus: 1,
  }, [act('chengong', 'mingce', '明策', '弃1牌获+1移动与+1免费杀并摸1张', { kind: 'grant_move_sha', moves: 1, shas: 1, alsoDraw: 1 }, { cost: { discardCount: 1 } })], [88, 72]),

  def('gaoshun', '高顺', '群', 'male', '将', 4, ['陷阵', '禁酒'], '进攻战力+1；【陷阵】与敌拼点，赢则打击敌方1枚营外棋子！', undefined, {
    attackRankBonus: 1,
  }, [act('gaoshun', 'xianzhen', '陷阵', '与敌拼点，赢则打击敌方1枚营外棋子', { kind: 'pindian_strike' })], [86, 48]),

  def('caozhang', '曹彰', '魏', 'male', '将', 4, ['将驰'], '【将驰】获+1移动与+1免费杀（爆发冲阵）。', undefined, undefined, [
    act('caozhang', 'jiangchi', '将驰', '获得+1额外移动与+1免费杀', { kind: 'grant_move_sha', moves: 1, shas: 1 }),
  ], [86, 44]),

  def('wangyi', '王异', '魏', 'female', '将', 3, ['贞烈', '秘计'], '己方棋损摸1张并令来源弃1牌；回合结束摸1张。', undefined, {
    onPieceLost: { draw: 1, stealFromKiller: true },
    onTurnEnd: { draw: 1 },
  }, undefined, [82, 80]),

  def('xunyou', '荀攸', '魏', 'male', '将', 3, ['奇策', '智愚'], '【奇策】弃2牌视为【五谷/万箭】群攻；己方棋损摸1张。', undefined, {
    onPieceLost: { draw: 1 },
  }, [act('xunyou', 'qice', '奇策', '弃2牌发动【万箭齐发】', { kind: 'wanjian_trick' }, { cost: { discardCount: 2 } })], [86, 64]),

  def('guanxingzhangbao', '关兴张苞', '蜀', 'male', '将', 4, ['父魂', '武圣', '咆哮'], '红牌当【杀】；首张【杀】不可闪避；进攻战力+1。', undefined, {
    cardAsSha: 'red',
    unblockableRule: 'first_sha',
    attackRankBonus: 1,
  }, undefined, [92, 46]),

  def('liaohua', '廖化', '蜀', 'male', '将', 4, ['当先', '伏枥'], '回合开始额外+1移动；【限定技·伏枥】复活1枚己方棋子。', { limitedSkills: ['fuli'] }, {
    onTurnStart: { extraMove: true },
  }, [act('liaohua', 'fuli', '伏枥(限定)', '限定技：复活1枚己方阵亡棋子', { kind: 'revive_self' }, { isLimited: true, limitedKey: 'fuli' })], [84, 56]),

  def('madai', '马岱', '蜀', 'male', '将', 4, ['马术', '潜袭'], '进攻战力+1；【潜袭】封印敌方主动技1轮。', undefined, {
    attackRankBonus: 1,
  }, [act('madai', 'qianxi', '潜袭', '封印1名敌方主动技并获+1战力', { kind: 'silence_enemy', combatBonus: 1 })], [86, 48]),

  def('bulianshi', '步练师', '吴', 'female', '将', 3, ['安恤', '追忆'], '【安恤】从敌夺1牌；己方棋损摸2张。', undefined, {
    onPieceLost: { draw: 2 },
  }, [act('bulianshi', 'anxu', '安恤', '从敌方夺取1张手牌', { kind: 'steal_hand', count: 1 })], [78, 74]),

  def('chengpu', '程普', '吴', 'male', '将', 4, ['疠火', '醇醪'], '回合结束叠「醇」；【醇醪】耗1「醇」复活己方1子或+1战力。', undefined, {
    onTurnEnd: { addMarker: '醇' },
    initMarkers: [{ key: '醇', count: 1 }],
  }, [act('chengpu', 'chunlao', '醇醪', '耗1枚「醇」复活己方1子', { kind: 'revive_self' }, { cost: { consumeMarker: { key: '醇', count: 1 } } })], [80, 68]),

  def('handang', '韩当', '吴', 'male', '将', 4, ['弓骑', '解烦'], '装备牌可当【杀】；【解烦】弃1牌令敌弃1牌并己方摸1张。', undefined, {
    cardAsSha: 'equip',
  }, [act('handang', 'jiefan', '解烦', '弃1牌令敌弃1牌并摸1张', { kind: 'discard_enemy', count: 1, alsoDraw: 1 }, { cost: { discardCount: 1 } })], [80, 50]),

  def('huaxiong', '华雄', '群', 'male', '将', 6, ['恃勇'], '手牌上限10；进攻战力+1；防守战力+1。', undefined, {
    attackRankBonus: 1,
    defenseRankBonus: 1,
  }, undefined, [82, 76]),

  def('liubiao', '刘表', '群', 'male', '将', 3, ['自守', '宗室'], '手牌上限+2；摸牌阶段多摸2张；回合结束摸1张。', undefined, {
    handLimitBonus: 2,
    drawBonus: 2,
  }, undefined, [88, 60]),

  def('caochong', '曹冲', '魏', 'male', '将', 3, ['称象', '仁心'], '己方棋损摸2张；【仁心】弃1装备或手牌为己方复活1子。', undefined, {
    onPieceLost: { draw: 2 },
  }, [act('caochong', 'renxin', '仁心', '弃1张牌复活己方1枚阵亡棋子', { kind: 'revive_self' }, { cost: { discardCount: 1 } })], [82, 86]),

  def('guohuai', '郭淮', '魏', 'male', '将', 4, ['精策'], '回合结束若未使用【杀】则摸2张（稳健蓄爆）。', undefined, {
    onTurnEnd: { draw: 1 },
  }, [act('guohuai', 'jingce', '精策', '摸2张主牌调整节奏', { kind: 'draw', count: 2 })], [84, 52]),

  def('manchong', '满宠', '魏', 'male', '将', 3, ['峻刑', '御策'], '【峻刑】弃1牌令敌方翻面或弃1牌；己方棋损摸1张。', undefined, {
    onPieceLost: { draw: 1 },
  }, [act('manchong', 'junxing', '峻刑', '弃1牌令1名敌方翻面跳过下回合', { kind: 'flip_enemy' }, { cost: { discardCount: 1 } })], [88, 64]),

  def('guanping', '关平', '蜀', 'male', '将', 4, ['龙吟'], '使用锦囊或装备摸1张；每回合可弃1牌获+1移动+1杀。', undefined, {
    onPlayCard: { drawOnEquip: true },
  }, [act('guanping', 'longyin', '龙吟', '弃1牌获+1移动与+1免费杀', { kind: 'grant_move_sha', moves: 1, shas: 1 }, { cost: { discardCount: 1 } })], [82, 52]),

  def('jianyong', '简雍', '蜀', 'male', '将', 3, ['巧说', '纵适'], '【巧说】与敌拼点赢则+1移动+1杀。', undefined, undefined, [
    act('jianyong', 'qiaoshuo', '巧说', '与敌拼点赢则+1移动+1免费杀', { kind: 'pindian_buff' }),
  ], [78, 44]),

  def('liufeng', '刘封', '蜀', 'male', '将', 4, ['陷嗣'], '回合结束叠「嗣」；耗1「嗣」令敌方弃1牌或受1次打击。', undefined, {
    onTurnEnd: { addMarker: '嗣' },
    initMarkers: [{ key: '嗣', count: 2 }],
  }, [act('liufeng', 'xiansi', '陷嗣', '耗1枚「嗣」打击敌方1枚营外棋子', { kind: 'damage_enemy', count: 1 }, { cost: { consumeMarker: { key: '嗣', count: 1 } } })], [86, 56]),

  def('panzhangmazhong', '潘璋马忠', '吴', 'male', '将', 4, ['夺刀', '暗箭'], '击杀敌子夺1牌并摸1；进攻战力+1。', undefined, {
    attackRankBonus: 1,
    onEnemyKilled: { steal: true, draw: 1 },
  }, undefined, [86, 52]),

  def('yufan', '虞翻', '吴', 'male', '将', 3, ['纵玄', '直言'], '摸牌阶段多摸1张；回合结束令己方/自己摸1张。', undefined, {
    drawBonus: 1,
    onTurnEnd: { draw: 1 },
  }, undefined, [82, 56]),

  def('zhuran', '朱然', '吴', 'male', '将', 4, ['胆守'], '【胆守】弃1牌拆置敌方1张牌。', undefined, undefined, [
    act('zhuran', 'danshou', '胆守', '弃1牌发动【过河拆桥】', { kind: 'dismantle_trick' }, { cost: { discardCount: 1 } }),
  ], [78, 46]),

  def('fuhuanghou', '伏皇后', '群', 'female', '将', 3, ['惴恐', '求援'], '【惴恐】与敌拼点赢则翻面跳过下回合；己方棋损摸1。', undefined, {
    onPieceLost: { draw: 1 },
  }, [act('fuhuanghou', 'zhuikong', '惴恐', '与敌拼点赢则打击1子', { kind: 'pindian_strike' })], [78, 66]),

  def('liru', '李儒', '群', 'male', '将', 3, ['绝策', '灭计', '焚城'], '【灭计】弃1黑牌拆敌1牌；【限定技·焚城】对全敌造成火焰打击！', { limitedSkills: ['fencheng'] }, undefined, [
    act('liru', 'mieji', '灭计', '弃1张黑牌打击敌方1枚营外棋子', { kind: 'damage_enemy', count: 1 }, { cost: { discardColor: 'black' } }),
    act('liru', 'fencheng', '焚城(限定)', '限定技：对所有敌方造成1次火焰打击', { kind: 'aoe_enemies', count: 1, element: 'fire' }, { isLimited: true, limitedKey: 'fencheng' }),
  ], [92, 56]),

  def('caozhen', '曹真', '魏', 'male', '将', 4, ['司敌'], '回合结束叠「司」；耗1「司」封印敌方主动技。', undefined, {
    initMarkers: [{ key: '司', count: 1 }],
    onTurnEnd: { addMarker: '司' },
  }, [act('caozhen', 'sidi', '司敌', '耗1枚「司」封印敌方主动技', { kind: 'silence_enemy' }, { cost: { consumeMarker: { key: '司', count: 1 } } })], [80, 66]),

  def('chenqun', '陈群', '魏', 'male', '将', 3, ['定品', '法恩'], '【定品】弃1牌摸2张；免疫【乐不思蜀】。', undefined, {
    immunities: ['lebusishu'],
  }, [act('chenqun', 'dingpin', '定品', '弃1牌摸2张主牌', { kind: 'draw', count: 2 }, { cost: { discardCount: 1 } })], [84, 58]),

  def('hanhaoshihuan', '韩浩史涣', '魏', 'male', '将', 4, ['慎断', '勇略'], '黑牌可当【兵粮寸断】；进攻战力+1。', undefined, {
    attackRankBonus: 1,
  }, [act('hanhaoshihuan', 'shenduan', '慎断', '弃1张黑牌贴【兵粮寸断】', { kind: 'attach_bingliang' }, { cost: { discardColor: 'black' } })], [84, 50]),

  def('wuyi', '吴懿', '蜀', 'male', '将', 4, ['奔袭'], '进攻战力+1；每回合【奔袭】获+1额外移动。', undefined, {
    attackRankBonus: 1,
    onTurnStart: { extraMove: true },
  }, undefined, [86, 44]),

  def('zhangsong', '张松', '蜀', 'male', '将', 3, ['强识', '献图'], '使用锦囊摸1张；【献图】摸2张并获+1免费杀。', undefined, {
    onPlayCard: { drawOnTrick: true },
  }, [act('zhangsong', 'xiantu', '献图', '摸2张主牌并+1免费杀', { kind: 'draw', count: 2, shas: 1 })], [92, 50]),

  def('zhoucang', '周仓', '蜀', 'male', '将', 4, ['忠勇'], '进攻战力+1；击杀敌子额外获+1免费杀。', undefined, {
    attackRankBonus: 1,
    onEnemyKilled: { bonusSha: true },
  }, undefined, [82, 46]),

  def('guyong', '顾雍', '吴', 'male', '将', 3, ['慎行', '秉壹'], '【慎行】弃2牌摸1并整备；回合结束摸1张。', undefined, {
    onTurnEnd: { draw: 1 },
  }, [act('guyong', 'bingyi', '秉壹', '摸2张主牌调整手牌结构', { kind: 'draw', count: 2 })], [82, 54]),

  def('sunluban', '孙鲁班', '吴', 'female', '将', 3, ['谮毁', '骄矜'], '【谮毁】弃1牌发动【决斗】；防守战力+1。', undefined, {
    defenseRankBonus: 1,
  }, [act('sunluban', 'zenhui', '谮毁', '弃1牌令敌方决斗', { kind: 'duel_targets' }, { cost: { discardCount: 1 }, allowsSelfTarget: true })], [80, 62]),

  def('zhuhuan', '朱桓', '吴', 'male', '将', 4, ['诱敌'], '【诱敌】弃1牌打击敌方1枚营外棋子或拆牌。', undefined, undefined, [
    act('zhuhuan', 'youdi', '诱敌', '弃1牌打击敌方1枚营外棋子', { kind: 'damage_enemy', count: 1 }, { cost: { discardCount: 1 } }),
  ], [82, 50]),

  def('jushou_qun', '沮授', '群', 'male', '将', 3, ['渐营', '矢北'], '摸牌阶段多摸1张；己方棋损摸1张。', undefined, {
    drawBonus: 1,
    onPieceLost: { draw: 1 },
  }, undefined, [86, 70]),

  def('caifuren', '蔡夫人', '群', 'female', '将', 3, ['窃听', '献州'], '回合结束摸1张；【献州】夺取敌方1张手牌。', undefined, {
    onTurnEnd: { draw: 1 },
  }, [act('caifuren', 'xianzhou', '献州', '从敌方夺取1张手牌', { kind: 'steal_hand', count: 1 })], [80, 56]),

  def('caorui', '曹叡', '魏', 'male', '将', 3, ['恢拓', '明鉴', '兴衰'], '己方棋损判定♥复活1子；【明鉴】给队友摸1并+1免费杀；【限定技·兴衰】复活1子。', { lordSkills: ['兴衰'], limitedSkills: ['xingshuai'] }, {
    onPieceLost: { reviveOnHeartJudge: true },
  }, [
    act('caorui', 'mingjian', '明鉴', '摸1张且+1免费杀', { kind: 'grant_move_sha', shas: 1, alsoDraw: 1 }),
    act('caorui', 'xingshuai', '兴衰(限定)', '限定技：复活己方1枚棋子', { kind: 'revive_self' }, { isLimited: true, limitedKey: 'xingshuai' }),
  ], [86, 80]),

  def('caoxiu', '曹休', '魏', 'male', '将', 4, ['千驹', '倾袭'], '进攻战力随阵亡棋子数提升；击杀敌子摸1张。', undefined, {
    attackRankBonus: 1,
    onEnemyKilled: { draw: 1 },
  }, undefined, [84, 52]),

  def('zhongyao', '钟繇', '魏', 'male', '将', 3, ['活墨', '佐定'], '黑色非基本牌可当【杀】；摸牌阶段多摸1张。', undefined, {
    cardAsSha: 'black',
    drawBonus: 1,
  }, undefined, [86, 54]),

  def('liuchen', '刘谌', '蜀', 'male', '将', 4, ['战绝', '勤王'], '【战绝】弃1牌发起【决斗】并摸1张；【限定技·勤王】复活1子。', { lordSkills: ['勤王'], limitedSkills: ['qinwang'] }, undefined, [
    act('liuchen', 'zhanjue', '战绝', '弃1牌发动【决斗】并摸1张', { kind: 'duel_targets', alsoDraw: 1 }, { cost: { discardCount: 1 }, allowsSelfTarget: true }),
    act('liuchen', 'qinwang', '勤王(限定)', '限定技：复活1枚己方棋子', { kind: 'revive_self' }, { isLimited: true, limitedKey: 'qinwang' }),
  ], [86, 54]),

  def('xiahoushi', '夏侯氏', '蜀', 'female', '将', 3, ['樵拾', '燕语'], '回合结束摸1张；【燕语】弃1牌令队友/自己摸2张。', undefined, {
    onTurnEnd: { draw: 1 },
  }, [act('xiahoushi', 'yanyu', '燕语', '弃1牌摸2张主牌', { kind: 'draw', count: 2 }, { cost: { discardCount: 1 } })], [78, 56]),

  def('zhangyi', '张嶷', '蜀', 'male', '将', 4, ['怃戎', '矢志'], '【怃戎】从敌方夺取1张牌；进攻战力+1。', undefined, {
    attackRankBonus: 1,
  }, [act('zhangyi', 'wurong', '怃戎', '从敌方夺取1张手牌', { kind: 'steal_hand', count: 1 })], [82, 48]),

  def('sunxiu', '孙休', '吴', 'male', '将', 3, ['宴诛', '兴学', '诏缚'], '【宴诛】弃置敌方1张牌；回合结束摸1张；手牌上限+1。', { lordSkills: ['诏缚'] }, {
    handLimitBonus: 1,
    onTurnEnd: { draw: 1 },
  }, [act('sunxiu', 'yanzhu', '宴诛', '令敌方弃置1张牌并摸1张', { kind: 'discard_enemy', count: 1, alsoDraw: 1 })], [82, 58]),

  def('zhuzhi', '朱治', '吴', 'male', '将', 4, ['安国'], '【安国】每回合限1次从敌方夺取1张手牌并摸1张。', undefined, undefined, [
    act('zhuzhi', 'anguo', '安国', '夺敌1牌并摸1张', { kind: 'steal_hand', count: 1, alsoDraw: 1 }),
  ], [80, 48]),

  def('gongsunyuan', '公孙渊', '群', 'male', '将', 4, ['怀异'], '【怀异】重铸手牌并摸1张，若敌手牌多则夺1牌。', undefined, undefined, [
    act('gongsunyuan', 'huaiyi', '怀异', '重铸手牌并从敌夺取1张牌', { kind: 'steal_hand', count: 1, alsoDraw: 1 }),
  ], [80, 46]),

  def('guotufengji', '郭图逢纪', '群', 'male', '将', 3, ['急攻', '饰非'], '【急攻】摸2张牌；进攻战力+1。', undefined, {
    attackRankBonus: 1,
  }, [act('guotufengji', 'jigong', '急攻', '摸2张主牌爆发', { kind: 'draw', count: 2 })], [84, 52]),

  def('quancong', '全琮', '吴', 'male', '将', 4, ['邀名'], '【邀名】弃1牌令敌方弃1牌并自身摸1张。', undefined, undefined, [
    act('quancong', 'yaoming', '邀名', '弃1牌令敌弃1牌并摸1张', { kind: 'discard_enemy', count: 1, alsoDraw: 1 }, { cost: { discardCount: 1 } }),
  ], [78, 50]),

  // ==================== 原创之魂 (16) ====================
  def('guohuanghou', '郭皇后', '魏', 'female', '原', 3, ['矫诏', '殚心'], '【矫诏】弃1牌摸2张；己方棋损摸1张。', undefined, {
    onPieceLost: { draw: 1 },
  }, [act('guohuanghou', 'jiaozhao', '矫诏', '弃1牌摸2张主牌', { kind: 'draw', count: 2 }, { cost: { discardCount: 1 } })], [78, 66]),

  def('sunziliufang', '孙资刘放', '魏', 'male', '原', 3, ['瑰藻', '讥谀'], '摸牌阶段多摸1张；【讥谀】令敌方弃置1张手牌。', undefined, {
    drawBonus: 1,
  }, [act('sunziliufang', 'jiyu', '讥谀', '令敌方弃置1张手牌', { kind: 'discard_enemy', count: 1 })], [82, 54]),

  def('huanghao', '黄皓', '蜀', 'male', '原', 3, ['寝情', '贿生', '存畏'], '己方棋损夺来源1牌；【寝情】摸1并令敌弃1。', undefined, {
    onPieceLost: { stealFromKiller: true },
  }, [act('huanghao', 'qinqing', '寝情', '从敌方夺1牌', { kind: 'steal_hand', count: 1 })], [76, 70]),

  def('liyan', '李严', '蜀', 'male', '原', 3, ['督粮', '腹鳞'], '【督粮】给队友摸1并自身摸2；手牌上限+2。', undefined, {
    handLimitBonus: 2,
  }, [act('liyan', 'duliang', '督粮', '摸2张主牌补给', { kind: 'draw', count: 2 })], [82, 54]),

  def('cenhun', '岑昏', '吴', 'male', '原', 3, ['极奢', '链祸'], '【极奢】横置1名敌方并摸2张；回合结束横置敌方。', undefined, {
    onTurnEnd: { chainEnemy: true },
  }, [act('cenhun', 'jishe', '极奢', '横置1名敌方并摸2张', { kind: 'chain_enemy', alsoDraw: 2 })], [86, 56]),

  def('sundeng', '孙登', '吴', 'male', '原', 4, ['匡弼'], '【匡弼】摸2张牌并置1枚「计」标记。', undefined, undefined, [
    act('sundeng', 'kuangbi', '匡弼', '摸2张主牌并叠1枚「计」', { kind: 'add_marker', markerKey: '计', count: 1, alsoDraw: 2 }),
  ], [86, 52]),

  def('liuyu', '刘虞', '群', 'male', '原', 2, ['止戈', '宗祚'], '手牌上限+2；【止戈】令敌弃1牌；防守战力+1。', undefined, {
    handLimitBonus: 2,
    defenseRankBonus: 1,
  }, [act('liuyu', 'zhige', '止戈', '令敌方弃置1张手牌', { kind: 'discard_enemy', count: 1 })], [74, 72]),

  def('zhangrang', '张让', '群', 'male', '原', 3, ['滔乱'], '【滔乱】弃1牌发动【顺手牵羊】或【过河拆桥】并摸1张。', undefined, undefined, [
    act('zhangrang', 'taoluan', '滔乱', '弃1牌发动【顺手牵羊】', { kind: 'snatch_trick' }, { cost: { discardCount: 1 } }),
  ], [88, 56]),

  def('xinxianying', '辛宪英', '魏', 'female', '原', 3, ['忠鉴', '才识'], '回合开始观星3张；【才识】摸1张并+1手牌上限。', undefined, {
    onTurnStart: { guanxing: 3 },
    handLimitBonus: 1,
  }, [act('xinxianying', 'caishi', '才识', '摸1张主牌并+1移动', { kind: 'draw', count: 1, moves: 1 })], [90, 62]),

  def('jikang', '嵇康', '魏', 'male', '原', 3, ['清弦', '绝响'], '【清弦】自损1子打击敌方1子并摸2；阵亡棋子摸1。', undefined, {
    onPieceLost: { draw: 1 },
  }, [act('jikang', 'qingxian', '清弦', '自损1子摸2张并打击敌1子', { kind: 'damage_enemy', count: 1, alsoDraw: 2 }, { cost: { sacrificePieces: 1 } })], [82, 74]),

  def('wuxian', '吴苋', '蜀', 'female', '原', 3, ['福绵', '怠宴'], '摸牌阶段多摸1张；回合结束摸1张。', undefined, {
    drawBonus: 1,
    onTurnEnd: { draw: 1 },
  }, undefined, [84, 56]),

  def('qinmi', '秦宓', '蜀', 'male', '原', 3, ['谏征', '专对', '天辩'], '【专对】与敌拼点，赢则打击敌方1子！', undefined, {
    defenseRankBonus: 1,
  }, [act('qinmi', 'zhuandui', '专对', '与敌拼点，赢则打击敌方1枚营外棋子', { kind: 'pindian_strike' })], [84, 72]),

  def('xushi', '徐氏', '吴', 'female', '原', 3, ['问卦', '伏诛'], '【问卦】观星并叠「卦」；【限定技·伏诛】弃2牌发动【万箭齐发】。', { limitedSkills: ['fuzhu'] }, {
    initMarkers: [{ key: '卦', count: 1 }],
    onTurnStart: { guanxing: 2 },
  }, [
    act('xushi', 'wengua', '问卦', '耗1枚「卦」摸2张主牌', { kind: 'draw', count: 2 }, { cost: { consumeMarker: { key: '卦', count: 1 } } }),
    act('xushi', 'fuzhu', '伏诛(限定)', '限定技：发动群体【万箭齐发】', { kind: 'wanjian_trick' }, { isLimited: true, limitedKey: 'fuzhu' }),
  ], [88, 60]),

  def('xuezong', '薛综', '吴', 'male', '原', 3, ['复难', '诫训'], '使用锦囊摸1张；【诫训】令敌弃1牌。', undefined, {
    onPlayCard: { drawOnTrick: true },
  }, [act('xuezong', 'jiexun', '诫训', '令敌方弃置1张手牌', { kind: 'discard_enemy', count: 1 })], [82, 56]),

  def('caojie', '曹节', '群', 'female', '原', 3, ['守玺', '惠民'], '己方棋损叠「玺」并摸1；【惠民】耗1「玺」复活1子。', undefined, {
    initMarkers: [{ key: '玺', count: 1 }],
    onPieceLost: { draw: 1, addMarker: '玺' },
  }, [act('caojie', 'huimin', '惠民', '耗1枚「玺」复活己方1枚棋子', { kind: 'revive_self' }, { cost: { consumeMarker: { key: '玺', count: 1 } } })], [84, 82]),

  def('caiyong', '蔡邕', '群', 'male', '原', 3, ['辟撰', '通博'], '使用锦囊摸1并叠「撰」；【通博】耗1「撰」摸2张。', undefined, {
    initMarkers: [{ key: '撰', count: 1 }],
    onPlayCard: { drawOnTrick: true },
  }, [act('caiyong', 'tongbo', '通博', '耗1枚「撰」摸2张主牌', { kind: 'draw', count: 2 }, { cost: { consumeMarker: { key: '撰', count: 1 } } })], [86, 58]),
];
