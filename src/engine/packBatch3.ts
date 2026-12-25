import type { ExpansionGeneralEntry } from './expansionSpec';

/**
 * Batch 3: 标准补全(5) + SP(126) + 江山如故(44) = 175 new generals
 * Generated deterministically from D:\Desktop\三国杀线下实体扩展包武将技能版本汇编.txt
 * Count: 175
 */
export const BATCH3_ENTRIES: ExpansionGeneralEntry[] = [
  {
    "def": {
      "id": "std_yiji",
      "name": "伊籍",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "标准",
      "handLimit": 6,
      "skillNames": [
        "机捷",
        "急援"
      ],
      "summary": "【机捷】每回合从牌堆底观摸1张牌；【急援】己方阵亡或救援时额外摸1张并可支援队友。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      },
      "drawBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_std_yiji_jijie",
        "gid": "std_yiji",
        "label": "机捷",
        "tip": "摸1张牌并可交队友整备再摸1",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      78,
      72
    ]
  },
  {
    "def": {
      "id": "std_gongsunzan",
      "name": "公孙瓒",
      "kingdom": "群",
      "gender": "male",
      "pack": "标准",
      "handLimit": 8,
      "skillNames": [
        "义从"
      ],
      "summary": "【义从】按棋战战力折算：己方阵亡≤2枚时进攻战力+1；阵亡≥3枚时防守战力+1（铁骑机动）。"
    },
    "passive": {
      "attackRankBonus": 1,
      "defenseRankBonus": 1,
      "handLimitBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_std_gongsunzan_yicong",
        "gid": "std_gongsunzan",
        "label": "义从驰",
        "tip": "弃1牌获得+1移动与+1本回合战力",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "combatBonus": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      82,
      74
    ]
  },
  {
    "def": {
      "id": "std_yuejin",
      "name": "乐进",
      "kingdom": "魏",
      "gender": "male",
      "pack": "标准",
      "handLimit": 8,
      "skillNames": [
        "骁果"
      ],
      "summary": "【骁果】回合结束可弃1张基本牌令敌方弃1装备或受1次棋损。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_std_yuejin_xiaoguo",
        "gid": "std_yuejin",
        "label": "骁果",
        "tip": "弃1张基本牌打击敌方1枚营外棋子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCategory": "basic"
        }
      }
    ],
    "benchScore": [
      84,
      52
    ]
  },
  {
    "def": {
      "id": "std_ganfuren",
      "name": "甘夫人",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "标准",
      "handLimit": 6,
      "skillNames": [
        "淑慎",
        "神智"
      ],
      "summary": "【淑慎】复活棋子时令队友/己方摸1；【神智】弃2张牌复活1枚己方阵亡棋子。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_std_ganfuren_shenzhi",
        "gid": "std_ganfuren",
        "label": "神智",
        "tip": "弃2张手牌复活1枚阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 2
        }
      }
    ],
    "benchScore": [
      72,
      82
    ]
  },
  {
    "def": {
      "id": "std_panfeng",
      "name": "潘凤",
      "kingdom": "群",
      "gender": "male",
      "pack": "标准",
      "handLimit": 8,
      "skillNames": [
        "狂斧"
      ],
      "summary": "【狂斧】无双上将！进攻战力+1；【狂斧】弃1牌拆除敌方1张装备/牌并获+1免费杀。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_std_panfeng_kuangfu",
        "gid": "std_panfeng",
        "label": "狂斧",
        "tip": "弃1牌视为【过河拆桥】并+1免费杀",
        "effect": {
          "kind": "dismantle_trick",
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      85,
      48
    ]
  },
  {
    "def": {
      "id": "sp_yangxiu",
      "name": "杨修",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "啖酪",
        "鸡肋"
      ],
      "summary": "【啖酪】使用/被锦囊影响摸1张；【鸡肋】己方棋损令来源本回合难续攻并弃1牌。"
    },
    "passive": {
      "onPlayCard": {
        "drawOnTrick": true
      },
      "onPieceLost": {
        "draw": 1,
        "flipKiller": false
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_yangxiu_jilei",
        "gid": "sp_yangxiu",
        "label": "鸡肋",
        "tip": "弃1牌令敌方弃置1张手牌并封印主动技",
        "effect": {
          "kind": "silence_enemy"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      76,
      86
    ]
  },
  {
    "def": {
      "id": "sp_002",
      "name": "SP庞德",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "马术",
        "决死"
      ],
      "summary": "【牌桌适配：距折战力+1 / 支援队友】〖马术〗：锁定技，你计算与其他角色的距离-1。 〖决死〗：出牌阶段，你可以弃置一张【杀】并选择攻击范围内的一名其他角色，然后令其弃置一张牌。若其弃置的牌不为【杀】且其体力值不小于你，你视为对其…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_002_sup",
        "gid": "sp_002",
        "label": "马术",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "sp_sunshangxiang",
      "name": "SP孙尚香",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "良助",
        "返乡"
      ],
      "summary": "【良助】己方复活棋子或支援队友摸2；【返乡】觉醒后获额外摸牌与枭姬。",
      "awakeningSkills": [
        "sp_fanxiang"
      ]
    },
    "passive": {
      "drawBonus": 1,
      "onEquipLost": {
        "draw": 2
      },
      "onTurnStart": {
        "awake": {
          "key": "sp_fanxiang",
          "label": "返乡",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_sunshangxiang_liangzhu",
        "gid": "sp_sunshangxiang",
        "label": "良助",
        "tip": "支援己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        }
      }
    ],
    "benchScore": [
      82,
      72
    ]
  },
  {
    "def": {
      "id": "sp_004",
      "name": "SP公孙瓒",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "义从"
      ],
      "summary": "【牌桌适配：距折战力+1 / 防距折+1 / 支援队友】〖义从〗：锁定技，若你的体力值：大于2，你计算与其他角色的距离-1；不大于2，其他角色计算与你的距离+1。"
    },
    "passive": {
      "attackRankBonus": 1,
      "defenseRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_004_sup",
        "gid": "sp_004",
        "label": "义从",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      72
    ]
  },
  {
    "def": {
      "id": "sp_005",
      "name": "SP袁术",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "庸肆",
        "觊玺",
        "妄尊"
      ],
      "summary": "【牌桌适配：觉醒【觊玺】 / 自损棋子爆发】〖庸肆〗：锁定技，摸牌阶段，你改为摸X张牌（X为势力数）；弃牌阶段开始时，你弃置一张牌或失去1点体力。 〖觊玺〗：觉醒技，回合结束时，若你已连续三个自己的回合内未失去过体力，你加1点体力上限，…",
      "lordSkills": [
        "妄尊"
      ],
      "awakeningSkills": [
        "sp_005_awk"
      ]
    },
    "passive": {
      "onTurnStart": {
        "awake": {
          "key": "sp_005_awk",
          "label": "觊玺",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_005_sac",
        "gid": "sp_005",
        "label": "庸肆",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_006",
      "name": "曹洪",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "援护"
      ],
      "summary": "【牌桌适配：复活棋子】〖援护〗：结束阶段，你可以将一张装备牌置入一名角色的装备区，若此牌为：武器牌，你弃置其距离为1的一名角色区域里的一张牌；防具牌，其摸一张牌；坐骑牌，其回复1点体力。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_006_rev",
        "gid": "sp_006",
        "label": "援护",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_007",
      "name": "SP曹仁",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "溃围",
        "严整"
      ],
      "summary": "【牌桌适配：回合结束摸牌 / 整备进军】〖溃围〗：结束阶段，你可以摸X+2张牌，然后翻面。若如此做，你的下个摸牌阶段开始时，你弃置X张牌。X等于当时场上装备区内的武器牌的数量。（X为场上的武器牌数） 〖严整〗：若你的手牌数大于你的体…"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_007_cmd",
        "gid": "sp_007",
        "label": "溃围",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_008",
      "name": "SP夏侯惇",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "愤勇",
        "雪恨"
      ],
      "summary": "【牌桌适配：铁索横置】〖愤勇〗：每当你受到一次伤害后，你可以竖置你的体力牌；当你的体力牌为竖置状态时，防止你受到的所有伤害。 〖雪恨〗：每个角色的回合结束阶段开始时，若你的体力牌为竖置状态，你须横置之，然后选择一项…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_008_chn",
        "gid": "sp_008",
        "label": "愤勇",
        "tip": "横置敌方并摸1张牌",
        "effect": {
          "kind": "chain_enemy",
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_009",
      "name": "SP吕蒙",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "探虎",
        "谋断",
        "激昂",
        "谦逊",
        "英姿"
      ],
      "summary": "【牌桌适配：摸牌+1 / 锦囊/效果抗性 / 克己蓄牌 / 拼点】〖探虎〗：出牌阶段限一次，你可以与一名其他角色拼点。若你赢，你获得以下效果直到回合结束：你与该角色的距离为1，你对该角色使用的普通锦囊牌不能被【无懈可击】抵消。 〖谋断〗：转化技，游戏开始时，…"
    },
    "passive": {
      "drawBonus": 1,
      "immunities": [
        "shunshou",
        "lebusishu"
      ],
      "onDiscardPhase": {
        "skipIfNoSha": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_009_pd",
        "gid": "sp_009",
        "label": "探虎",
        "tip": "与敌拼点，赢则打击敌方1枚营外棋子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      78,
      76
    ]
  },
  {
    "def": {
      "id": "sp_010",
      "name": "SP甘宁",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "银铃",
        "军威"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖银铃〗：出牌阶段，你可以弃置一张黑色牌并指定一名其他角色。若如此做，你获得其一张牌并置于你的武将牌上，称为“锦”（数量最多为四）。 〖军威〗：回合结束阶段开始时，你可以将三张“锦”置入弃牌堆…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_010_sac",
        "gid": "sp_010",
        "label": "银铃",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_chenlin",
      "name": "陈琳",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "笔伐",
        "颂词"
      ],
      "summary": "【笔伐】令敌方弃1牌或失1子；【颂词】每回合令敌弃2或己方摸2（手牌差策略）。"
    },
    "passive": {
      "drawBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_chenlin_bifa",
        "gid": "sp_chenlin",
        "label": "笔伐",
        "tip": "弃1牌打击敌方1枚营外棋子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_sp_chenlin_songci",
        "gid": "sp_chenlin",
        "label": "颂词",
        "tip": "令敌方弃置2张手牌",
        "effect": {
          "kind": "discard_enemy",
          "count": 2
        }
      }
    ],
    "benchScore": [
      86,
      56
    ]
  },
  {
    "def": {
      "id": "sp_012",
      "name": "SP乐进",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "骁果"
      ],
      "summary": "【牌桌适配：直接打击】〖骁果〗：其他角色的结束阶段，你可以弃置一张基本牌，然后其选择一项：1.弃置一张装备牌，你摸一张牌；2.受到你造成的1点伤害。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_012_dmg",
        "gid": "sp_012",
        "label": "骁果",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_013",
      "name": "曹昂",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "慷忾"
      ],
      "summary": "【牌桌适配：支援队友】〖慷忾（）〗：当一名角色成为【杀】的目标后，若你与其距离1以内，你可以摸一张牌，然后交给其一张牌并展示之。若此牌为装备牌，其可以使用之。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_013_sup",
        "gid": "sp_013",
        "label": "慷忾",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_014",
      "name": "夏侯霸",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "豹变",
        "挑衅",
        "咆哮",
        "神速"
      ],
      "summary": "【牌桌适配：克己蓄牌 / 直接打击】〖豹变〗：锁定技，若你的体力值：不大于3，你视为拥有〖挑衅〗；不大于2，你视为拥有〖咆哮〗；为1，你视为拥有〖神速〗。 〖挑衅〗：出牌阶段限一次，你可以选择一名你在其攻击范围内的角色，然后除非…"
    },
    "passive": {
      "onDiscardPhase": {
        "skipIfNoSha": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_014_dmg",
        "gid": "sp_014",
        "label": "豹变",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_015",
      "name": "SP夏侯氏",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "燕语",
        "孝德"
      ],
      "summary": "【牌桌适配：觉醒【孝德】 / 支援队友】〖燕语〗：一名角色的出牌阶段开始时，你可以弃置一张牌。若如此做，本回合限三次，当一张与你弃置牌类别相同的其他牌于出牌阶段内进入弃牌堆后，你可以令一名角色获得之。 〖孝德〗：当一名其他角色死亡后…",
      "lordSkills": [
        "孝德"
      ],
      "awakeningSkills": [
        "sp_015_awk"
      ]
    },
    "passive": {
      "onTurnStart": {
        "awake": {
          "key": "sp_015_awk",
          "label": "孝德",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_015_sup",
        "gid": "sp_015",
        "label": "燕语",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_zhugeke",
      "name": "诸葛恪",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "傲才",
        "黩武"
      ],
      "summary": "【傲才】回合外防守摸牌；【黩武】自损1枚己方非军旗棋子（含营内）打击敌方1枚营外棋子。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      },
      "defenseRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_zhugeke_duwu",
        "gid": "sp_zhugeke",
        "label": "黩武",
        "tip": "自损1枚己方非军旗棋子打击敌方1子并+1战力",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      84,
      78
    ]
  },
  {
    "def": {
      "id": "sp_017",
      "name": "灵雎",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "竭缘",
        "焚心"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击 / 限定【焚心·群攻】】〖竭缘〗：当你对体力值不小于你的其他角色造成伤害时，你可以弃置一张黑色手牌，令此伤害+1。当你受到体力值不小于你的其他角色造成的伤害时，你可以弃置一张红色手牌，令此伤害-1。 〖焚心〗：限定技…",
      "limitedSkills": [
        "sp_017_lim"
      ]
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_017_dmg",
        "gid": "sp_017",
        "label": "竭缘",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_sp_017_lim",
        "gid": "sp_017",
        "label": "焚心",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "sp_017_lim"
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "sp_018",
      "name": "伏完",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "谋溃"
      ],
      "summary": "【牌桌适配：整备进军】〖谋溃〗：当你使用【杀】指定一名角色为目标后，你可以选择一项：1.摸一张牌；2.弃置其一张牌。若如此做，当此【杀】被其的【闪】抵消后，其弃置你一张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_018_cmd",
        "gid": "sp_018",
        "label": "谋溃",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_019",
      "name": "张宝",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "咒缚",
        "影兵"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖咒缚〗：出牌阶段每种花色限一次，你可以将一张手牌置于一名没有“咒”的角色的武将牌旁，称为“咒”。当有“咒”的角色判定时，将“咒”作为判定牌；每回合结束时，你可以令本回合失去过“咒”的角色各失…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_019_sac",
        "gid": "sp_019",
        "label": "咒缚",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_020",
      "name": "诸葛诞",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "功獒",
        "举义",
        "崩坏",
        "威重"
      ],
      "summary": "【牌桌适配：觉醒【举义】 / 自损棋子爆发】〖功獒〗：锁定技，当其他角色死亡后，你加1点体力上限，然后回复1点体力。 〖举义〗：觉醒技，准备阶段，若你已受伤且体力上限大于全场角色数，你将手牌摸至体力上限，然后获得〖崩坏〗和〖威重〗。 〖…",
      "awakeningSkills": [
        "sp_020_awk"
      ]
    },
    "passive": {
      "onTurnStart": {
        "awake": {
          "key": "sp_020_awk",
          "label": "举义",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_020_sac",
        "gid": "sp_020",
        "label": "功獒",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_021",
      "name": "文聘",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "镇卫"
      ],
      "summary": "【牌桌适配：支援队友】〖镇卫〗：当其他角色成为【杀】或黑色锦囊牌的唯一目标时，若其体力值小于你且使用者不为你，你可以弃置一张牌并选择一项：1.摸一张牌，然后将此牌转移给你；2.令此牌无效，当前回合结束后，使用者获得…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_021_sup",
        "gid": "sp_021",
        "label": "镇卫",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_022",
      "name": "司马朗",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "郡兵",
        "去疾"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖郡兵〗：一名角色的结束阶段，若其手牌数小于2，其可以摸一张牌，然后交给你所有手牌。若如此做，你交给其等量的牌。 〖去疾〗：出牌阶段限一次，若你已受伤，你可以弃置X张牌并选择至多X名已受伤的角…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_022_sac",
        "gid": "sp_022",
        "label": "郡兵",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_023",
      "name": "马良",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "协穆",
        "纳蛮"
      ],
      "summary": "【牌桌适配：支援队友】〖协穆〗：出牌阶段限一次，你可以弃置一张【杀】并选择一个势力，然后直到你的下回合开始，当你成为该势力的其他角色使用黑色牌的目标后，你可以摸两张牌。 〖纳蛮〗：当其他角色打出的【杀】进入弃牌堆后…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_023_sup",
        "gid": "sp_023",
        "label": "协穆",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_024",
      "name": "SP甘夫人",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "淑慎",
        "神智"
      ],
      "summary": "【牌桌适配：复活棋子】〖淑慎〗：当你回复1点体力后，你可以令一名其他角色回复1点体力或摸两张牌。 〖神智〗：准备阶段，你可以弃置所有手牌，若你以此法弃置的手牌数不小于X（X为你的体力值），你回复1点体力。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_024_rev",
        "gid": "sp_024",
        "label": "淑慎",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_025",
      "name": "诸葛瑾",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "缓释",
        "弘援",
        "明哲"
      ],
      "summary": "【牌桌适配：支援队友】〖缓释〗：当一名角色的判定牌生效前，你可以令其观看你的手牌并选择你的一张牌，然后你打出此牌代替判定牌。 〖弘援〗：摸牌阶段，你可以少摸一张牌，然后令至多两名其他角色各摸一张牌。 〖明哲〗：当你…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_025_sup",
        "gid": "sp_025",
        "label": "缓释",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_026",
      "name": "祖茂",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "引兵",
        "绝地"
      ],
      "summary": "【牌桌适配：复活棋子】〖引兵〗：结束阶段，你可以将任意名攻击范围内包含你的角色的各一张手牌置于你的武将牌上；当你受到【杀】或【决斗】造成的伤害后，伤害来源可以获得一张“引兵”牌。 〖绝地〗：锁定技，准备阶段，若你的…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_026_rev",
        "gid": "sp_026",
        "label": "引兵",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_027",
      "name": "丁奉",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "短兵",
        "奋迅"
      ],
      "summary": "【牌桌适配：无双 / 击杀摸牌 / 直接打击】〖短兵〗：你使用【杀】可以多选择一名距离为1的角色为目标。你对距离为1的角色使用【杀】需两张【闪】才能抵消。 〖奋迅〗：出牌阶段限一次，你可以弃置至少一张牌并选择一名其他角色，然后本回合你计算…"
    },
    "passive": {
      "wushuang": true,
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_027_dmg",
        "gid": "sp_027",
        "label": "短兵",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      78,
      64
    ]
  },
  {
    "def": {
      "id": "sp_028",
      "name": "孙鲁育",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "魅步",
        "止息",
        "穆穆"
      ],
      "summary": "【牌桌适配：支援队友】〖魅步〗：其他角色的出牌阶段开始时，若你不在其攻击范围内，你可以令其本回合视为拥有〖止息〗。若如此做，本回合你视为在其攻击范围内。 〖穆穆〗：出牌阶段限一次，你可以弃置一张牌并选择一项：1.弃…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_028_sup",
        "gid": "sp_028",
        "label": "魅步",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_029",
      "name": "何太后",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "鸩毒",
        "戚乱"
      ],
      "summary": "【牌桌适配：直接打击】〖鸩毒〗：其他角色的出牌阶段开始时，你可以弃置一张手牌。若如此做，其视为使用一张【酒】，然后你对其造成1点伤害。 〖戚乱〗：每回合结束时，你可以摸3X张牌（X为你本回合杀死过的角色数）。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_029_dmg",
        "gid": "sp_029",
        "label": "鸩毒",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_030",
      "name": "黄巾雷使",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "符箓",
        "助祭"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖符箓〗：你可以将【杀】当雷【杀】使用。 〖助祭〗：当一名角色造成雷电伤害时，你可以令其进行判定，若结果为：黑色，此伤害+1；红色，其获得此牌。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_030_dmg",
        "gid": "sp_030",
        "label": "符箓",
        "tip": "弃1牌雷电打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "element": "thunder"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "sp_031",
      "name": "SP潘凤",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "狂斧"
      ],
      "summary": "【牌桌适配：直接打击】〖狂斧〗：当你使用【杀】对目标角色造成伤害后，你可以将其装备区里的一张牌移动到你的装备区里或弃置之。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_031_dmg",
        "gid": "sp_031",
        "label": "狂斧",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_mayunlu",
      "name": "马云騄",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "马术",
        "凤魄"
      ],
      "summary": "【马术】进攻战力+1；【凤魄】每回合可摸1张并依据方片优势获+1免费杀。"
    },
    "passive": {
      "attackRankBonus": 1,
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_mayunlu_fengpo",
        "gid": "sp_mayunlu",
        "label": "凤魄",
        "tip": "弃1牌摸2张并获+1免费杀",
        "effect": {
          "kind": "draw",
          "count": 2,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      86,
      52
    ]
  },
  {
    "def": {
      "id": "sp_quyi",
      "name": "麹义",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "伏骑",
        "骄恣"
      ],
      "summary": "【伏骑】先登死士！进攻战力+2且首杀不可响应；【骄恣】手牌较多时防守受压。"
    },
    "passive": {
      "attackRankBonus": 2,
      "unblockableRule": "first_sha",
      "drawBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_quyi_jiaozi",
        "gid": "sp_quyi",
        "label": "骄恣",
        "tip": "弃1牌获+1免费杀与+1战力",
        "effect": {
          "kind": "grant_move_sha",
          "shas": 1,
          "combatBonus": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      93,
      44
    ]
  },
  {
    "def": {
      "id": "sp_beimihu",
      "name": "卑弥呼",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "纵傀",
        "骨疽",
        "拜假"
      ],
      "summary": "【纵傀】给敌「傀」压制；【骨疽】棋损摸1；【觉醒·拜假】积满标记摸3。",
      "awakeningSkills": [
        "sp_baijia"
      ]
    },
    "passive": {
      "onPieceLost": {
        "draw": 1,
        "addMarker": "傀"
      },
      "onTurnStart": {
        "awake": {
          "key": "sp_baijia",
          "label": "拜假",
          "markerKey": "傀",
          "markerMin": 3,
          "drawOnAwake": 3
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_beimihu_zongkui",
        "gid": "sp_beimihu",
        "label": "纵傀",
        "tip": "叠1枚「傀」并令敌弃1张手牌",
        "effect": {
          "kind": "discard_enemy",
          "count": 1,
          "markerKey": "傀"
        }
      }
    ],
    "benchScore": [
      78,
      86
    ]
  },
  {
    "def": {
      "id": "sp_035",
      "name": "曹爽",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "擅专",
        "托孤"
      ],
      "summary": "【牌桌适配：觉醒【托孤】 / 直接打击 / 限定【托孤·群攻】】〖擅专〗：当你对一名其他角色造成伤害后，若其判定区里没有牌，你可以将其一张牌置于其判定区：若此牌不为延时锦囊牌，则红色牌视为【乐不思蜀】、黑色牌视为【兵粮寸断】。结束阶段，若你本回合未造成过伤…",
      "lordSkills": [
        "托孤"
      ],
      "limitedSkills": [
        "sp_035_lim"
      ],
      "awakeningSkills": [
        "sp_035_awk"
      ]
    },
    "passive": {
      "onTurnStart": {
        "awake": {
          "key": "sp_035_awk",
          "label": "托孤",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_035_dmg",
        "gid": "sp_035",
        "label": "擅专",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_sp_035_lim",
        "gid": "sp_035",
        "label": "托孤",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "sp_035_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_036",
      "name": "邓忠",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "勘破",
        "更战"
      ],
      "summary": "【牌桌适配：击杀摸牌 / 直接打击】〖勘破〗：当你使用【杀】对目标角色造成伤害后，你可以观看其手牌并获得其中一张与此【杀】花色相同的牌。每回合限一次，你可以将一张手牌当【杀】使用。 〖更战〗：其他角色的出牌阶段内限一次，当一张【…"
    },
    "passive": {
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_036_dmg",
        "gid": "sp_036",
        "label": "勘破",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_037",
      "name": "严夫人",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "谗逆",
        "匿伏"
      ],
      "summary": "【牌桌适配：击杀摸牌 / 直接打击】〖谗逆〗：出牌阶段限一次，你可以交给一名其他角色任意张手牌，然后其可以将至多等量张手牌当一张【决斗】使用。其因此【决斗】：造成伤害后，其摸X张牌（X为其转化此【决斗】的牌数）；受到伤害后，你弃…"
    },
    "passive": {
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_037_dmg",
        "gid": "sp_037",
        "label": "谗逆",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_038",
      "name": "阚泽",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "下书",
        "宽释"
      ],
      "summary": "【牌桌适配：复活棋子】〖下书〗：出牌阶段开始时，你可以将所有手牌交给一名其他角色，然后其展示任意张手牌，你选择一项：1.获得其展示的手牌；2.获得其未展示的手牌。 〖宽释〗：结束阶段，你可以选择一名角色，直到你的下…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_038_rev",
        "gid": "sp_038",
        "label": "下书",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_039",
      "name": "文钦",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "犷骜",
        "彗企",
        "偕举"
      ],
      "summary": "【牌桌适配：黑牌当杀 / 觉醒【彗企】 / 复活棋子】〖犷骜〗：你使用【杀】可以多指定一个目标，其他角色使用【杀】可以多指定你为目标。然后若你的手牌数为偶数，你摸一张牌且可以令此【杀】对任意目标无效。 〖彗企〗：觉醒技，每回合结束后，若本回合包括…",
      "awakeningSkills": [
        "sp_039_awk"
      ]
    },
    "passive": {
      "cardAsSha": "black",
      "onTurnStart": {
        "awake": {
          "key": "sp_039_awk",
          "label": "彗企",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_039_rev",
        "gid": "sp_039",
        "label": "犷骜",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_040",
      "name": "张昌蒲",
      "kingdom": "魏",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "严教",
        "省身"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 支援队友】〖严教〗：出牌阶段限一次，你可以选择一名其他角色并亮出牌堆顶的四张牌，然后其将其中任意张牌分为点数之和相等的两组，将这两组牌分配给你与其。若未分组的牌数大于1，你本回合手牌上限-1。 〖省身〗…"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_040_sup",
        "gid": "sp_040",
        "label": "严教",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      78
    ]
  },
  {
    "def": {
      "id": "sp_041",
      "name": "蔡瑁张允",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "连舟",
        "惊澜"
      ],
      "summary": "【牌桌适配：复活棋子】〖连舟〗：锁定技，准备阶段，你横置，然后你横置任意名体力值等于你的角色。 〖惊澜〗：锁定技，当你造成伤害后，若你的手牌数：大于体力值，你弃置四张手牌；等于体力值，你弃置一张牌并回复1点体力；小…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_041_rev",
        "gid": "sp_041",
        "label": "连舟",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_042",
      "name": "陈泰",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "救陷",
        "沉勇"
      ],
      "summary": "【牌桌适配：回合结束摸牌 / 决斗】〖救陷〗：出牌阶段限一次，你可以重铸一半的手牌（向上取整），视为使用一张【决斗】（此牌对目标角色造成伤害后，你可以令其攻击范围内的一名其他角色回复1点体力）。 〖沉勇〗：结束阶段，你可以摸X张…"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_042_duel",
        "gid": "sp_042",
        "label": "救陷",
        "tip": "弃1牌发起【决斗】",
        "effect": {
          "kind": "duel_targets"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_043",
      "name": "SP孙资刘放",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "勤慎",
        "伪谠"
      ],
      "summary": "【牌桌适配：支援队友】〖勤慎〗：弃牌阶段结束时，你可以摸X张牌（X为本回合未进入弃牌堆的花色数）。 〖伪谠〗：其他角色的结束阶段，你可以使用一张牌名字数为X的牌（X为本回合未进入弃牌堆的花色数）。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_043_sup",
        "gid": "sp_043",
        "label": "勤慎",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_044",
      "name": "诸葛尚",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "三顾",
        "轶祖"
      ],
      "summary": "【牌桌适配：观星5张 / 复活棋子】〖三顾〗：一名角色的出牌阶段开始时，若其手牌数不小于其体力上限，你可以观看牌堆顶的三张牌并亮出任意张牌名各不相同的基本牌或普通锦囊牌。若如此做，此阶段每种牌名限一次，该角色可以将一张手牌当你亮…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_044_rev",
        "gid": "sp_044",
        "label": "三顾",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_045",
      "name": "韩龙",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "独往",
        "刺北"
      ],
      "summary": "【牌桌适配：防距折+1 / 观星5张 / 直接打击】〖独往〗：锁定技，游戏开始时，你将牌堆顶五张不为【杀】的牌置于武将牌上，称为“刺”；若你有“刺”，你与其他角色互相计算距离时+1。 〖刺北〗：当一名角色使用的【杀】进入弃牌堆时，若此【杀】造成…"
    },
    "passive": {
      "defenseRankBonus": 1,
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_045_dmg",
        "gid": "sp_045",
        "label": "独往",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      72
    ]
  },
  {
    "def": {
      "id": "sp_046",
      "name": "田畴",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "善刀"
      ],
      "summary": "【牌桌适配：支援队友】〖善刀〗：出牌阶段限一次，你可以将任意名角色的各一张牌置于牌堆顶，视为对这些角色使用一张【五谷丰登】，然后视为对除这些角色外的其他角色使用一张【万箭齐发】。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_046_sup",
        "gid": "sp_046",
        "label": "善刀",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_caoying",
      "name": "曹婴",
      "kingdom": "魏",
      "gender": "female",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "凌人",
        "伏间"
      ],
      "summary": "【凌人】猜牌/压制敌方获+1战力与摸2；【伏间】检视敌手牌并夺取1张。"
    },
    "passive": {
      "attackRankBonus": 1,
      "onEnemyKilled": {
        "draw": 1,
        "bonusSha": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_caoying_lingren",
        "gid": "sp_caoying",
        "label": "凌人",
        "tip": "夺取敌方1张手牌并获+1战力",
        "effect": {
          "kind": "steal_hand",
          "count": 1,
          "combatBonus": 1
        }
      }
    ],
    "benchScore": [
      92,
      66
    ]
  },
  {
    "def": {
      "id": "sp_048",
      "name": "曹芳",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "置民",
        "拒谏"
      ],
      "summary": "【牌桌适配：叠「民」】〖置民〗：锁定技，每轮开始时，你获得至多X名其他角色的各一张手牌（X为你的体力值）。当你于回合外获得牌后，展示之并将这些牌标记为“民”。当你失去“民”后，你将手牌摸至体力上限。 〖拒谏〗：主公…",
      "lordSkills": [
        "拒谏"
      ]
    },
    "passive": {
      "initMarkers": [
        {
          "key": "民",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_048_mk",
        "gid": "sp_048",
        "label": "置民",
        "tip": "摸1张主牌并叠1枚「民」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "民",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_049",
      "name": "段巧笑",
      "kingdom": "魏",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "彩妆",
        "华衣"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 支援队友】〖彩妆〗：出牌阶段限一次，你可以弃置任意张牌并令你的手牌对其他角色可见直到此技能结算结束，然后连续摸牌直到手牌中包含的花色数与弃置牌的花色数相同。 〖华衣〗：结束阶段，你可以进行判定，若结果为…"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_049_sup",
        "gid": "sp_049",
        "label": "彩妆",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      78
    ]
  },
  {
    "def": {
      "id": "sp_050",
      "name": "诸葛梦雪",
      "kingdom": "魏",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "寄春",
        "寒英"
      ],
      "summary": "【牌桌适配：拆牌】〖寄春〗：出牌阶段各限一次，你可以展示一张牌，然后选择一项：1.将此牌交给一名手牌数小于你的角色，然后你摸X张牌；2.弃置此牌，然后弃置一名手牌数大于你的角色区域内至多X张牌（X为此牌牌名字数…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_050_ctl",
        "gid": "sp_050",
        "label": "寄春",
        "tip": "弃1牌视为发动【过河拆桥】",
        "effect": {
          "kind": "dismantle_trick"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_051",
      "name": "卞喜",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "钝袭"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖钝袭〗：当你使用伤害牌时，你可以令其中一名目标角色获得1枚“钝”。当有“钝”的角色于其出牌阶段内使用基本牌或锦囊牌指定唯一目标后，其弃1枚“钝”，然后所有角色各进行判定，目标改为你选择的一名…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_051_sac",
        "gid": "sp_051",
        "label": "钝袭",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_052",
      "name": "费曜",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "镇锋"
      ],
      "summary": "【牌桌适配：支援队友】〖镇锋〗：每回合限一次，当一名其他角色于其回合内使用一张牌时，若其手牌数不大于体力值，你可以猜测其手牌中与此牌类别相同的牌数，然后其展示手牌。若你：猜对，你摸X张牌并视为对其使用一张【杀】（X…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_052_sup",
        "gid": "sp_052",
        "label": "镇锋",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_053",
      "name": "杨婉",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "诱言",
        "追还"
      ],
      "summary": "【牌桌适配：观星5张 / 直接打击】〖诱言〗：出牌阶段和弃牌阶段各限一次，当你的牌因弃置进入弃牌堆后，你可以亮出牌堆顶的五张牌，然后获得其中与弃置牌花色不同的牌各一张。 〖追还〗：结束阶段，你可以选择一名角色。其下个准备阶段，此…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_053_dmg",
        "gid": "sp_053",
        "label": "诱言",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_054",
      "name": "关宁",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "修文",
        "龙诵"
      ],
      "summary": "【牌桌适配：支援队友】〖修文〗：当你使用牌时，若你的武将牌上没有同名牌，你可以将此牌置于武将牌上，然后摸一张牌。 〖龙诵〗：出牌阶段开始时，你可以展示并交给一名其他角色一张红色牌，或令一名其他角色展示并交给你一张红…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_054_sup",
        "gid": "sp_054",
        "label": "修文",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_055",
      "name": "王桃",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "护关",
        "摇佩"
      ],
      "summary": "【牌桌适配：复活棋子】〖护关〗：当一名角色于其出牌阶段内使用第一张牌时，若此牌为红色，你可以声明一种花色，其于本回合的弃牌阶段展示手牌并令此花色的牌本阶段不计入其手牌上限。 〖摇佩〗：其他角色的弃牌阶段结束时，若你…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_055_rev",
        "gid": "sp_055",
        "label": "护关",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_056",
      "name": "王悦",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "护关",
        "鸣鸾"
      ],
      "summary": "【牌桌适配：支援队友】〖护关〗：当一名角色于其出牌阶段内使用第一张牌时，若此牌为红色，你可以声明一种花色，其于本回合的弃牌阶段展示手牌并令此花色的牌本阶段不计入其手牌上限。 〖鸣鸾〗：其他角色的结束阶段，若本回合有…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_056_sup",
        "gid": "sp_056",
        "label": "护关",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_057",
      "name": "李翠莲全定",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "慈荫",
        "成龙"
      ],
      "summary": "【牌桌适配：观星5张 / 觉醒【成龙】 / 复活棋子】〖慈荫〗：回合开始时，你选择一名其他角色。你或其的准备阶段，你可以展示牌堆顶的X张牌（X为当前回合角色体力值的两倍且至多为10），将其中任意张黑桃或红桃牌置于你的武将牌上，称为“荫”。你每将三…",
      "awakeningSkills": [
        "sp_057_awk"
      ]
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5,
        "awake": {
          "key": "sp_057_awk",
          "label": "成龙",
          "markerKey": "荫",
          "markerMin": 3,
          "drawOnAwake": 2
        }
      },
      "initMarkers": [
        {
          "key": "荫",
          "count": 1
        }
      ],
      "onTurnEnd": {
        "addMarker": "荫"
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_057_rev",
        "gid": "sp_057",
        "label": "慈荫",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_058",
      "name": "柳婒",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "经音",
        "迟行"
      ],
      "summary": "【牌桌适配：整备进军】〖经音〗：每回合限一次，当一名角色于其回合外使用的【杀】进入弃牌堆后，你可以令另一名角色获得此【杀】，然后若此时为获得此牌的角色的出牌阶段内/外，其本阶段/下个出牌阶段使用【杀】的次数上限+1…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_058_cmd",
        "gid": "sp_058",
        "label": "经音",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_059",
      "name": "步骘",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "弘德",
        "定叛"
      ],
      "summary": "【牌桌适配：直接打击】〖弘德〗：每回合每名角色限一次，当你一次性获得或失去至少两张牌后，你可以令一名其他角色摸等量张牌。 〖定叛〗：出牌阶段限X次（X为场上反贼数），你可以令一名装备区里有牌的角色摸一张牌并选择一项…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_059_dmg",
        "gid": "sp_059",
        "label": "弘德",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_060",
      "name": "严畯",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "观潮",
        "逊贤"
      ],
      "summary": "【牌桌适配：支援队友】〖观潮〗：当你于出牌阶段内使用牌时，若你此阶段使用过的所有牌的点数严格递增或递减，你摸一张牌或弃置其他角色一张牌。 〖逊贤〗：每回合限一次，当你使用或打出的牌置入弃牌堆时，你可以将之交给一名手…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_060_sup",
        "gid": "sp_060",
        "label": "观潮",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_061",
      "name": "赵嫣",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "锦绘",
        "轻幔"
      ],
      "summary": "【牌桌适配：观星5张 / 支援队友】〖锦绘〗：出牌阶段限一次，你可以连续亮出牌堆顶的牌直到出现三张牌名各不相同且额定目标数可为1的非伤害牌，然后选择一名其他角色。其使用其中一张，然后你可以使用其余两张牌中的任意张（因此使用的牌无…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_061_sup",
        "gid": "sp_061",
        "label": "锦绘",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_062",
      "name": "SP徐氏",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "龙谶",
        "天泣",
        "守心"
      ],
      "summary": "【牌桌适配：觉醒【天泣】 / 复活棋子】〖龙谶〗：出牌阶段限一次，你可以选择一项：1.对一名角色造成1点雷电伤害；2.令一名角色摸一张牌并回复1点体力。在执行效果前，你投掷龙鳞贝询问神明。 ◆询问结果： 圣贝：一阴一阳，执行两次所选…",
      "awakeningSkills": [
        "sp_062_awk"
      ]
    },
    "passive": {
      "initMarkers": [
        {
          "key": "龙怒",
          "count": 1
        }
      ],
      "onTurnEnd": {
        "addMarker": "龙怒"
      },
      "onTurnStart": {
        "awake": {
          "key": "sp_062_awk",
          "label": "天泣",
          "markerKey": "龙怒",
          "markerMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_062_rev",
        "gid": "sp_062",
        "label": "龙谶",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_063",
      "name": "SP周妃",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "灵箜",
        "贤淑"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖灵箜〗：锁定技，游戏开始时，你的起始手牌增加“箜篌”标记。“箜篌”不计入你的手牌上限。当你每回合首次于摸牌阶段外获得牌后，将这些牌标记为“箜篌”。当“箜篌”进入弃牌堆后，移去此牌的“箜篌”标…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_063_sac",
        "gid": "sp_063",
        "label": "灵箜",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_064",
      "name": "全惠解",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "慧淑",
        "易数",
        "离宫"
      ],
      "summary": "【牌桌适配：觉醒【易数】 / 复活棋子】〖慧淑〗：摸牌阶段结束时，你可以摸3张牌，然后弃置1张手牌。若如此做，当你本回合弃置牌的总数第一次大于2时，你摸此数字张牌。 〖易数〗：锁定技，当你于出牌阶段外失去牌后，你令〖慧淑〗中最小的一…",
      "awakeningSkills": [
        "sp_064_awk"
      ]
    },
    "passive": {
      "onTurnStart": {
        "awake": {
          "key": "sp_064_awk",
          "label": "易数",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_064_rev",
        "gid": "sp_064",
        "label": "慧淑",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_065",
      "name": "张琪瑛",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "法箓",
        "真仪",
        "点化"
      ],
      "summary": "【牌桌适配：战力+1 / ♥当桃 / 观星5张 / 直接打击】〖法箓〗：锁定技，当你的牌因弃置而置入弃牌堆后，根据这些牌的花色，你获得对应标记：黑桃，“紫微”；梅花，“后土”；红桃，“玉清”；方块，“勾陈”（每种标记限拥有1枚，均称为“法箓”标记）。游戏…"
    },
    "passive": {
      "attackRankBonus": 1,
      "cardAsPeach": "heart",
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_065_dmg",
        "gid": "sp_065",
        "label": "法箓",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "sp_066",
      "name": "牛辅董翓",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "军屯",
        "凶军",
        "凶袭",
        "黠凤"
      ],
      "summary": "【牌桌适配：上限+2 / 击杀摸牌 / 直接打击】〖军屯〗：游戏开始时或当其他角色死亡后，你可以令一名角色获得〖凶军〗。当有〖凶军〗的其他角色造成伤害后，你获得等量的暴虐值。 〖凶袭〗：出牌阶段限一次，你可以弃置两张牌，对一名其他角色造成1点…"
    },
    "passive": {
      "handLimitBonus": 2,
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_066_dmg",
        "gid": "sp_066",
        "label": "军屯",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      70
    ]
  },
  {
    "def": {
      "id": "sp_067",
      "name": "公孙范",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "回援",
        "收绶"
      ],
      "summary": "【牌桌适配：距折战力+1 / 防距折+1 / 直接打击】〖回援〗：出牌阶段内每种类别限一次，当你使用牌结算结束后，你可以展示一名角色的一张手牌，若此牌与你使用的牌类别：相同，你获得此牌；不同，你弃置此牌，然后其摸一张牌。游击：对其造成1点伤害。 〖…"
    },
    "passive": {
      "attackRankBonus": 1,
      "defenseRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_067_dmg",
        "gid": "sp_067",
        "label": "回援",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      72
    ]
  },
  {
    "def": {
      "id": "sp_068",
      "name": "神左慈",
      "kingdom": "神",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "幻术",
        "幻化",
        "幻境"
      ],
      "summary": "【牌桌适配：观星5张 / 叠「幻术」 / 限定【幻境·群攻】】〖幻术〗：锁定技，当你受到1点伤害或每轮开始时，你将牌堆顶的两张牌置于武将牌上，称为“幻术”牌。出牌阶段开始时，你可以移去任意张“幻术”牌，然后将牌堆顶等量的牌置为“幻术”牌。 〖幻化〗：每回…",
      "limitedSkills": [
        "sp_068_lim"
      ]
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      },
      "initMarkers": [
        {
          "key": "幻术",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_068_mk",
        "gid": "sp_068",
        "label": "幻术",
        "tip": "摸1张主牌并叠1枚「幻术」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "幻术",
          "count": 1,
          "alsoDraw": 1
        }
      },
      {
        "skillId": "exp_sp_068_lim",
        "gid": "sp_068",
        "label": "幻境",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "sp_068_lim"
      }
    ],
    "benchScore": [
      80,
      72
    ]
  },
  {
    "def": {
      "id": "sp_069",
      "name": "卞玥",
      "kingdom": "魏",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "庇族",
        "无胁"
      ],
      "summary": "【牌桌适配：复活棋子】〖庇族〗：出牌阶段，你可以令所有手牌数与你相同的角色各摸一张牌。若本回合存在两次技能目标完全相同，你回复1点体力，此技能本回合失效。 〖无胁〗：回合结束时，你可以与一名其他角色交换手牌，然后你…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_069_rev",
        "gid": "sp_069",
        "label": "庇族",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_070",
      "name": "张怀",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "劳燕",
        "诀言"
      ],
      "summary": "【牌桌适配：观星5张 / 拼点】〖劳燕〗：锁定技，当其他角色使用牌指定包括你在内的多名角色为目标后，你令此牌对其他目标角色无效，然后你亮出牌堆顶的X张牌（X为此牌无效的目标数），获得其中点数小于此牌的所有牌（当前回合结束时，…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_070_pd",
        "gid": "sp_070",
        "label": "劳燕",
        "tip": "与敌拼点，赢则打击敌方1枚营外棋子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_071",
      "name": "SP蔡邕",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "焦尾",
        "飞白"
      ],
      "summary": "【牌桌适配：叠「弦」】〖焦尾〗：锁定技，游戏开始时，你的起始手牌增加“弦”标记。“弦”不计入你的手牌上限。当你失去手牌后，你展示之，若其中有“弦”，你移去这些牌的“弦”标记并防止你本回合下次受到的伤害。 〖飞白〗：…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "弦",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_071_mk",
        "gid": "sp_071",
        "label": "焦尾",
        "tip": "摸1张主牌并叠1枚「弦」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "弦",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_072",
      "name": "曹媛",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "妩艳",
        "占欲"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖妩艳〗：出牌阶段或当你受到伤害后，你可以选择一名男性角色，令其可以对你选择的另一名其他角色使用一张手牌，若其：使用牌，你摸两张牌；未造成伤害，此技能本阶段失效且你可以令其失去1点体力。 〖占…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_072_sac",
        "gid": "sp_072",
        "label": "妩艳",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_073",
      "name": "管辂",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "推演",
        "卜算",
        "命戒"
      ],
      "summary": "【牌桌适配：回合结束摸牌 / 观星5张 / 自损棋子爆发】〖推演〗：出牌阶段开始时，你可以观看牌堆顶的三张牌。 〖卜算〗：出牌阶段限一次，你可以选择一名其他角色并选择至多两张不同的非装备牌。其下次于摸牌阶段摸牌时改为从额外牌堆中获得你选择的牌（没有则…"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      },
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_073_sac",
        "gid": "sp_073",
        "label": "推演",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_074",
      "name": "辛毗",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "持节",
        "引裾"
      ],
      "summary": "【牌桌适配：直接打击】〖持节〗：每回合各限一次：1.当其他角色使用牌对你生效时，你可以令此牌对其他角色无效；2.当其他角色使用牌结算结束后，若你为此牌目标且此牌未造成过伤害，你可以获得之。 〖引裾〗：每名角色限一次…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_074_dmg",
        "gid": "sp_074",
        "label": "持节",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_075",
      "name": "张虎",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "摧坚",
        "同援"
      ],
      "summary": "【牌桌适配：支援队友】〖摧坚〗：出牌阶段限一次，你可以令一名其他角色展示所有手牌，若其中有【闪】，则其将所有【闪】和防具牌交给你，否则你摸两张牌。 〖同援〗：锁定技，当你使用过红色锦囊牌和基本牌后，你本局游戏使用红…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_075_sup",
        "gid": "sp_075",
        "label": "摧坚",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_076",
      "name": "蔡瑁",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "佐练",
        "精舟"
      ],
      "summary": "【牌桌适配：铁索横置】〖佐练〗：出牌阶段限一次，你可以弃置至多X名角色各一张手牌（X为你的体力值），然后这些角色各获得弃牌堆中的一张属性【杀】（若无则改为摸一张牌）。 〖精舟〗：当你受到伤害时，你可以令至多X名角色…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_076_chn",
        "gid": "sp_076",
        "label": "佐练",
        "tip": "横置敌方并摸1张牌",
        "effect": {
          "kind": "chain_enemy",
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_077",
      "name": "夏侯令女",
      "kingdom": "魏",
      "gender": "female",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "浮萍",
        "炜烈"
      ],
      "summary": "【牌桌适配：废除栏位】〖浮萍〗：当其他角色对你使用牌后，若你没有此牌名的“浮萍”牌，你可以废除一个装备栏，将此牌置于武将牌上，称为“浮萍”牌。每种牌名每回合限一次，你可以将一张非基本牌当任意“浮萍”牌使用或打出。若…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_077_ab",
        "gid": "sp_077",
        "label": "浮萍",
        "tip": "废除1个装备栏摸2张并+1免费杀",
        "effect": {
          "kind": "draw",
          "count": 2,
          "shas": 1
        },
        "cost": {
          "abolishEquipSlot": true
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_078",
      "name": "曹轶",
      "kingdom": "魏",
      "gender": "female",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "蜜饴",
        "寅君"
      ],
      "summary": "【牌桌适配：复活棋子】〖蜜饴〗：回合开始时，你可以选择一项，令任意名角色依次执行：1.回复1点体力；2.受到你造成的1点伤害。若如此做，回合结束时，这些角色依次执行另一项。 〖寅君〗：每回合限X次（X为你的体力值）…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_078_rev",
        "gid": "sp_078",
        "label": "蜜饴",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_079",
      "name": "王瓘",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "谬焰",
        "失路"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 转换技【谬焰】 / 直接打击】〖谬焰〗：转换技，阳：你可以将一张黑色牌当【火攻】使用，若此牌造成伤害，你获得本阶段展示过的所有手牌；阴：你可以将一张黑色牌当【火攻】使用，若此牌未造成伤害，此技能本轮失效。 〖失路〗：锁定技…",
      "conversionSkills": [
        "sp_079_cv"
      ]
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_079_conv",
        "gid": "sp_079",
        "label": "谬焰",
        "tip": "转换技：阳→摸2张 / 阴→打击敌方1子",
        "effect": {
          "kind": "convert_yang_yin",
          "yangEffect": {
            "kind": "draw",
            "count": 2
          },
          "yinEffect": {
            "kind": "damage_enemy",
            "count": 1
          }
        },
        "isConversion": true,
        "conversionKey": "sp_079_cv"
      },
      {
        "skillId": "exp_sp_079_dmg",
        "gid": "sp_079",
        "label": "谬焰",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      78
    ]
  },
  {
    "def": {
      "id": "sp_080",
      "name": "庞山民",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "才思",
        "擢吏"
      ],
      "summary": "【牌桌适配：复活棋子】〖才思〗：当你于回合内/回合外使用基本牌后，你可以连续亮出牌堆顶的牌直到亮出非基本牌，然后你获得之/获得弃牌堆中一张本轮未以此法获得过的非基本牌。然后若此技能本回合发动次数不大于你的体力上限，…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_080_rev",
        "gid": "sp_080",
        "label": "才思",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_081",
      "name": "蒯祺",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "良秀",
        "殉节"
      ],
      "summary": "【牌桌适配：支援队友】〖良秀〗：出牌阶段，你可以弃置两张不同类别的牌，然后连续亮出牌堆顶的牌直到亮出两张与你弃置牌类别均不同的牌，将这两张牌交给任意角色（每种类别限一次）。 〖殉节〗：每轮各限一次，每回合结束时，若…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_081_sup",
        "gid": "sp_081",
        "label": "良秀",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_082",
      "name": "车胄",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "慑伏",
        "披挂"
      ],
      "summary": "【牌桌适配：上限+2 / 直接打击】〖慑伏〗：锁定技，你使用牌造成的伤害与其他角色使用牌对你造成的伤害改为X（X为轮数且至多为3）。 〖披挂〗：当你对其他角色造成大于1点的伤害后，你可以获得其至多轮数张手牌（这些牌本回合不计入手…"
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_082_dmg",
        "gid": "sp_082",
        "label": "慑伏",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      70
    ]
  },
  {
    "def": {
      "id": "sp_083",
      "name": "乐綝",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "破锐",
        "共护"
      ],
      "summary": "【牌桌适配：直接打击】〖破锐〗：每轮限两次，其他角色的结束阶段，你可以弃置一张牌并选择本回合失去过牌的另一名其他角色，视为对其使用X+1张【杀】（X为其本回合失去的牌数且至多为5）。 〖共护〗：锁定技，当你于回合外…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_083_dmg",
        "gid": "sp_083",
        "label": "破锐",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_084",
      "name": "王经",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "阻进",
        "节谏"
      ],
      "summary": "【牌桌适配：叠「节谏」】〖阻进〗：每回合每种牌名限一次，若你未受伤或体力值不为全场最低，你可以将一张基本牌当【杀】使用或打出；若你已受伤，你可以将一张基本牌当【闪】或【无懈可击】使用或打出。 〖节谏〗：准备阶段，你可…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "节谏",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_084_mk",
        "gid": "sp_084",
        "label": "阻进",
        "tip": "摸1张主牌并叠1枚「节谏」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "节谏",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_085",
      "name": "苏越",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "宫图",
        "夯筑"
      ],
      "summary": "【牌桌适配：叠「基」】〖宫图〗：游戏开始时，你可以依次选择两种类别。当连续两张被使用的牌的类别与你选择类别的顺序相同时，你摸两张牌。 〖夯筑〗：出牌阶段限一次，你可以将任意张牌置于武将牌上（称为“基”），然后令一名…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "基",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_085_mk",
        "gid": "sp_085",
        "label": "宫图",
        "tip": "摸1张主牌并叠1枚「基」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "基",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_086",
      "name": "蒋琬费祎",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "生息",
        "守成"
      ],
      "summary": "【牌桌适配：直接打击】〖生息〗：结束阶段，若你本回合未造成过伤害，你可以摸两张牌。 〖守成〗：每回合限一次，当一名角色于其回合外失去手牌后，若其手牌数小于你或没有手牌，你可以令其摸两张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_086_dmg",
        "gid": "sp_086",
        "label": "生息",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_087",
      "name": "吕凯",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "图南",
        "闭境"
      ],
      "summary": "【牌桌适配：叠「闭境」】〖图南〗：每个你失去过牌的出牌阶段结束时，你可以将一张牌置于牌堆顶，令一名其他角色展示牌堆顶的两张牌，然后其选择一项：1.获得这两张牌并使用其中一张（无距离限制）；2.将其中一张牌当【杀】使用…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "闭境",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_087_mk",
        "gid": "sp_087",
        "label": "图南",
        "tip": "摸1张主牌并叠1枚「闭境」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "闭境",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_088",
      "name": "宗预",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "气傲",
        "承赏"
      ],
      "summary": "【牌桌适配：直接打击】〖气傲〗：每回合限两次，当你成为其他角色使用牌的目标后，你可以弃置其一张牌，然后你弃置一张牌。 〖承赏〗：当你于出牌阶段内对其他角色使用的牌结算结束后，若此牌未造成过伤害，你可以令其中一名角色…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_088_dmg",
        "gid": "sp_088",
        "label": "气傲",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_089",
      "name": "刘理",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "抚黎",
        "德化"
      ],
      "summary": "【牌桌适配：上限+2 / 整备进军】〖抚黎〗：出牌阶段限一次，你可以展示所有手牌，弃置其中一种类别的所有牌，然后摸X张牌（X为所有弃置牌的牌名字数之和，且至多为5）。若你以此法{未弃置/弃置了}伤害牌，你可以令一名角色的攻击范围…"
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_089_cmd",
        "gid": "sp_089",
        "label": "抚黎",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      70
    ]
  },
  {
    "def": {
      "id": "sp_090",
      "name": "赵直",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "统观",
        "梦解"
      ],
      "summary": "【牌桌适配：复活棋子】〖统观〗：锁定技，一名角色的第一个回合开始时，你选择三个不重复的梦境（每个梦境各有两张标记牌），然后令其获得一个梦境。 〖梦解〗：一名角色的回合结束时，若其符合其梦境的对应条件，你执行对应效果…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_090_rev",
        "gid": "sp_090",
        "label": "统观",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_091",
      "name": "庞凤衣",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "异瞳",
        "醅酿"
      ],
      "summary": "【牌桌适配：整备进军】〖异瞳〗：锁定技，游戏开始时，你选择一种花色。当此花色的牌每回合首次因使用而进入弃牌堆后，你摸四张牌并展示之，然后弃置其中此花色的牌。 〖醅酿〗：你可以将一张〖异瞳〗选择花色的牌当无次数限制的…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_091_cmd",
        "gid": "sp_091",
        "label": "异瞳",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_092",
      "name": "吴范",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "天运",
        "预言",
        "奋音"
      ],
      "summary": "【牌桌适配：观星5张 / 自损棋子爆发】〖天运〗：游戏开始时，你可以展示所有手牌，然后摸4-X张牌。一名角色的回合开始时，若其座位号和游戏轮数相同，你可以观看牌堆顶的X张牌，然后将这些牌以任意顺序置于牌堆顶或牌堆底；若你将这些牌均置…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_092_sac",
        "gid": "sp_092",
        "label": "天运",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_093",
      "name": "张嫙",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "同礼",
        "奢葬"
      ],
      "summary": "【牌桌适配：整备进军】〖同礼〗：当你于出牌阶段内使用牌指定目标后，若你本阶段已使用过的牌数等于X，你可以展示所有手牌，令此牌效果额外执行X次。（X为你手牌中的花色数） 〖奢葬〗：每轮限一次，当你或你回合内有角色进入…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_093_cmd",
        "gid": "sp_093",
        "label": "同礼",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_094",
      "name": "徐馨",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "育贤",
        "愍善"
      ],
      "summary": "【牌桌适配：观星5张 / 支援队友】〖育贤〗：每轮开始时，你可以依次展示至多四张手牌并记录此牌花色；当其他角色于其出牌阶段内使用前四张牌时，若此牌花色与你对应顺序的记录花色相同，你可以与其各摸一张牌。 〖愍善〗：当你受到1点伤害…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_094_sup",
        "gid": "sp_094",
        "label": "育贤",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_095",
      "name": "朱建平",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "相面",
        "天机"
      ],
      "summary": "【牌桌适配：支援队友】〖相面〗：出牌阶段限一次，你可以令一名本局游戏未以此法选择过的其他角色进行判定。若如此做，当其使用与判定结果花色相同的牌或使用此后第X张牌结算结束后（X为判定结果的点数），其失去所有体力（限一…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_095_sup",
        "gid": "sp_095",
        "label": "相面",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_096",
      "name": "李傕",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 10,
      "skillNames": [
        "狼袭",
        "亦算"
      ],
      "summary": "【牌桌适配：直接打击】〖狼袭〗：准备阶段，你可以对一名体力值不大于你的其他角色造成0-2点随机伤害。 〖亦算〗：出牌阶段内限一次，当你使用的普通锦囊牌结算结束后，你可以减1点体力上限，获得之。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_096_dmg",
        "gid": "sp_096",
        "label": "狼袭",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_dongbai",
      "name": "董白",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "连诛",
        "黠慧"
      ],
      "summary": "【连诛】交1牌令敌弃2牌并横置；【黠慧】黑牌不计上限且受击摸1。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      },
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_dongbai_lianzhu",
        "gid": "sp_dongbai",
        "label": "连诛",
        "tip": "弃1牌令敌方横置并弃2张手牌",
        "effect": {
          "kind": "discard_enemy",
          "count": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      78,
      80
    ]
  },
  {
    "def": {
      "id": "js_wangyun",
      "name": "王允",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "连计",
        "矜功"
      ],
      "summary": "【连计】令两名角色【决斗】；【矜功】弃1锦囊摸2牌并获+1杀。"
    },
    "passive": {
      "onPlayCard": {
        "drawOnTrick": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_js_wangyun_lianji",
        "gid": "js_wangyun",
        "label": "连计",
        "tip": "弃1牌令两名角色【决斗】（可指定自己）",
        "effect": {
          "kind": "duel_targets"
        },
        "allowsSelfTarget": true,
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_js_wangyun_jingong",
        "gid": "js_wangyun",
        "label": "矜功",
        "tip": "弃1锦囊牌摸2张主牌",
        "effect": {
          "kind": "draw",
          "count": 2
        },
        "cost": {
          "discardCategory": "trick"
        }
      }
    ],
    "benchScore": [
      85,
      62
    ]
  },
  {
    "def": {
      "id": "sp_099",
      "name": "高干",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "拒关"
      ],
      "summary": "【牌桌适配：直接打击】〖拒关〗：出牌阶段限一次，你可以将一张手牌当【杀】或【决斗】使用。因此受到伤害的角色的回合结束时，若其此期间未对你造成过伤害，你摸两张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_099_dmg",
        "gid": "sp_099",
        "label": "拒关",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_100",
      "name": "李采薇",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "异教",
        "泣别"
      ],
      "summary": "【牌桌适配：复活棋子】〖异教〗：出牌阶段限一次，你可以选择一名其他角色并在1~4之间声明一个数字。其下回合结束后，若其本回合使用牌的点数之和：小于声明数字的十倍，你弃置其两张手牌；等于声明数字的十倍，你摸两张牌，其…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_100_rev",
        "gid": "sp_100",
        "label": "异教",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_101",
      "name": "阿会喃",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "蟨蛮"
      ],
      "summary": "【牌桌适配：整备进军】〖蟨蛮〗：锁定技，每回合结束时，若本回合前两张基本牌的使用者：均不为你，你视为使用其中任意张牌；仅有其中之一为你，你摸一张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_101_cmd",
        "gid": "sp_101",
        "label": "蟨蛮",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_102",
      "name": "孟节",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "引路",
        "幽栖"
      ],
      "summary": "【牌桌适配：回合结束摸牌 / 自损棋子爆发】〖引路〗：游戏开始时，你令三名角色依次获得“乐泉”、“藿溪”、“瘴气”，然后你获得“芸香（1）”；准备阶段，你可以移动〖引路〗的标记；当有〖引路〗的标记的角色死亡时，你可以移动其〖引路〗的标记…"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_102_sac",
        "gid": "sp_102",
        "label": "引路",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_103",
      "name": "侯成",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 10,
      "skillNames": [
        "献酿"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖献酿〗：每轮各限一次，当你的牌被其他角色弃置后，或当你受到伤害后，你可以选择一名手牌数不小于你的角色的至多两张牌，获得这些牌，然后可以展示并交给另一名其他角色至多等量张牌（因此获得或交出的基…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_103_sac",
        "gid": "sp_103",
        "label": "献酿",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_104",
      "name": "公孙修",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "干蛊",
        "溃阵"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖干蛊〗：锁定技，每回合限一次，当其他角色失去体力后，你摸三张牌并失去1点体力。 〖溃阵〗：出牌阶段限一次，你可以令一名手牌数或体力值不小于你的角色视为对你使用一张【决斗】，然后若你：因此受到…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_104_sac",
        "gid": "sp_104",
        "label": "干蛊",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_105",
      "name": "张梁",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "集军",
        "方统"
      ],
      "summary": "【牌桌适配：整备进军】〖集军〗：出牌阶段，你可以将任意张手牌置于武将牌上。 〖方统〗：锁定技，结束阶段，若你武将牌上的牌数不小于36，你所在阵营获得胜利。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_105_cmd",
        "gid": "sp_105",
        "label": "集军",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_106",
      "name": "SP关羽",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "武圣",
        "单骑",
        "马术"
      ],
      "summary": "【牌桌适配：距折战力+1 / 红牌当杀 / 觉醒【单骑】 / 支援队友】〖武圣〗：你可以将一张红色牌当【杀】使用或打出。 〖单骑〗：觉醒技，准备阶段，若你的手牌数大于体力值且本局游戏的主公为曹操，你减1点体力上限并获得〖马术〗。 〖马术〗：锁定技，你计算与其他角色…",
      "awakeningSkills": [
        "sp_106_awk"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "cardAsSha": "red",
      "onTurnStart": {
        "awake": {
          "key": "sp_106_awk",
          "label": "单骑",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_106_sup",
        "gid": "sp_106",
        "label": "武圣",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "sp_107",
      "name": "SP蔡文姬",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "霜笳",
        "悲愤"
      ],
      "summary": "【牌桌适配：观星5张 / 叠「胡笳」】〖霜笳〗：锁定技，游戏开始时，你的起始手牌增加“胡笳”标记且不计入你的手牌上限。其他角色计算与你的距离+X（X为“胡笳”数且至多为5）。当你失去“胡笳”后，移去此牌的“胡笳”标记。 〖悲愤〗：…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      },
      "initMarkers": [
        {
          "key": "胡笳",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_107_mk",
        "gid": "sp_107",
        "label": "霜笳",
        "tip": "摸1张主牌并叠1枚「胡笳」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "胡笳",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_108",
      "name": "SP贾诩",
      "kingdom": "魏",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "缜略",
        "间书",
        "拥嫡"
      ],
      "summary": "【牌桌适配：拼点 / 限定【间书·群攻】】〖缜略〗：锁定技，你使用的普通锦囊牌不能被【无懈可击】响应；你不能成为延时锦囊牌的目标。 〖间书〗：限定技，出牌阶段，你可以将一张黑色手牌交给一名其他角色，并选择一名攻击范围内含有其的其他角色…",
      "lordSkills": [
        "拥嫡"
      ],
      "limitedSkills": [
        "sp_108_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_108_pd",
        "gid": "sp_108",
        "label": "缜略",
        "tip": "与敌拼点，赢则打击敌方1枚营外棋子",
        "effect": {
          "kind": "pindian_strike"
        }
      },
      {
        "skillId": "exp_sp_108_lim",
        "gid": "sp_108",
        "label": "间书",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "sp_108_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_diaochan",
      "name": "SP貂蝉",
      "kingdom": "群",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "离魂",
        "闭月"
      ],
      "summary": "【离魂】弃1牌翻面夺取敌方全部手牌中的最多2张并回合结束摸1（离间风华）。"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_diaochan_lihun",
        "gid": "sp_diaochan",
        "label": "离魂",
        "tip": "弃1牌翻面自己并夺取敌方2张手牌",
        "effect": {
          "kind": "steal_hand",
          "count": 2
        },
        "cost": {
          "discardCount": 1,
          "flipSelf": true
        }
      }
    ],
    "benchScore": [
      86,
      68
    ]
  },
  {
    "def": {
      "id": "sp_machao",
      "name": "SP马超",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "追击",
        "誓仇"
      ],
      "summary": "【追击】进攻战力+1且首杀不可闪；【限定技·誓仇】弃2牌对敌方发动决斗并+2战力。",
      "limitedSkills": [
        "sp_shichou"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "unblockableRule": "first_sha"
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_machao_shichou",
        "gid": "sp_machao",
        "label": "誓仇",
        "tip": "限定技：弃1牌发起强力【决斗】并战力+2",
        "effect": {
          "kind": "duel_targets",
          "combatBonus": 2
        },
        "isLimited": true,
        "limitedKey": "sp_shichou",
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      90,
      48
    ]
  },
  {
    "def": {
      "id": "sp_guanyinping",
      "name": "关银屏",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "血祭",
        "虎啸",
        "武继"
      ],
      "summary": "【血祭】弃1红牌打击敌子并令自身+1战力；【虎啸】+1免费杀；【武继】击杀觉醒摸2。",
      "awakeningSkills": [
        "sp_wuji"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "onEnemyKilled": {
        "bonusSha": true,
        "draw": 1
      },
      "onTurnStart": {
        "awake": {
          "key": "sp_wuji",
          "label": "武继",
          "fallenMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_guanyinping_xueji",
        "gid": "sp_guanyinping",
        "label": "血祭",
        "tip": "弃1张红牌打击敌方1枚营外棋子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardColor": "red"
        }
      }
    ],
    "benchScore": [
      91,
      52
    ]
  },
  {
    "def": {
      "id": "sp_112",
      "name": "SP张飞",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "嫉恶",
        "大喝"
      ],
      "summary": "【牌桌适配：战力+1 / 拼点】〖嫉恶〗：锁定技，你使用的红色【杀】造成的伤害+1。 〖大喝〗：出牌阶段，你可以与一名其他角色拼点；若你赢，该角色的非红桃【闪】无效直到回合结束，你可将该角色拼点的牌交给场上一名体力不多于你的…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_112_pd",
        "gid": "sp_112",
        "label": "嫉恶",
        "tip": "与敌拼点，赢则打击敌方1枚营外棋子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "sp_113",
      "name": "SP刘备",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "昭烈",
        "誓仇"
      ],
      "summary": "【牌桌适配：观星5张 / 直接打击 / 限定【誓仇·群攻】】〖昭烈〗：摸牌阶段，你可以少摸一张牌，选择你攻击范围内的一名角色并亮出牌堆顶的三张牌，将其中的非基本牌和【桃】置于弃牌堆，令该角色选择：1.受到你对其造成的X点伤害，然后其获得这些基本牌；2.…",
      "lordSkills": [
        "誓仇"
      ],
      "limitedSkills": [
        "sp_113_lim"
      ]
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_113_dmg",
        "gid": "sp_113",
        "label": "昭烈",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_sp_113_lim",
        "gid": "sp_113",
        "label": "誓仇",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "sp_113_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_114",
      "name": "SP大乔",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "绮琴",
        "姊希"
      ],
      "summary": "【牌桌适配：上限+2 / 直接打击】〖绮琴〗：锁定技，游戏开始时，你的起始手牌增加“琴”标记。准备阶段，你获得弃牌堆中所有“琴”。弃牌阶段开始时，你选择是否展示任意张“琴”，令这些牌此阶段不计入手牌上限。 〖姊希〗：出牌阶段开始…"
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_114_dmg",
        "gid": "sp_114",
        "label": "绮琴",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      70
    ]
  },
  {
    "def": {
      "id": "sp_zhaoyun",
      "name": "SP赵云",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "龙胆",
        "冲阵"
      ],
      "summary": "【龙胆】杀闪互换；【冲阵】主动打杀/闪时可从敌方夺取1张手牌。"
    },
    "passive": {
      "cardAsSha": "shan",
      "cardAsShan": "sha",
      "onEnemyKilled": {
        "steal": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_zhaoyun_chongzhen",
        "gid": "sp_zhaoyun",
        "label": "冲阵",
        "tip": "弃1牌夺取敌方1张手牌并+1免费杀",
        "effect": {
          "kind": "steal_hand",
          "count": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      88,
      80
    ]
  },
  {
    "def": {
      "id": "sp_116",
      "name": "SP庞统",
      "kingdom": "吴",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "过论",
        "送丧",
        "展骥"
      ],
      "summary": "【牌桌适配：复活棋子 / 限定【送丧·复活】】〖过论〗：当你于出牌阶段内使用牌指定其他角色为唯一目标后，你可以展示其一张手牌。若如此做，你可以展示一张牌交换之，然后令展示牌点数较小的角色摸一张牌。 〖送丧〗：限定技，当一名角色死亡后，你可…",
      "limitedSkills": [
        "sp_116_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_116_rev",
        "gid": "sp_116",
        "label": "过论",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_sp_116_lim",
        "gid": "sp_116",
        "label": "送丧",
        "tip": "限定技：复活1枚己方棋子并摸2张",
        "effect": {
          "kind": "revive_self",
          "alsoDraw": 2
        },
        "isLimited": true,
        "limitedKey": "sp_116_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sp_daqiaoxiaoqiao",
      "name": "大乔小乔",
      "kingdom": "吴",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "星舞",
        "落雁"
      ],
      "summary": "【星舞】弃1牌置「星舞」；攒满2枚打击敌方1子并令其翻面！"
    },
    "passive": {
      "onTurnEnd": {
        "addMarker": "星"
      },
      "handLimitBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_daqiaoxiaoqiao_xingwu",
        "gid": "sp_daqiaoxiaoqiao",
        "label": "星舞",
        "tip": "耗2枚「星」打击敌方1子并翻面",
        "effect": {
          "kind": "flip_enemy"
        },
        "cost": {
          "consumeMarker": {
            "key": "星",
            "count": 2
          }
        }
      }
    ],
    "benchScore": [
      80,
      74
    ]
  },
  {
    "def": {
      "id": "sp_liuxie",
      "name": "刘协",
      "kingdom": "群",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "天命",
        "密诏"
      ],
      "summary": "【天命】受击弃牌重摸2张；【密诏】弃1牌令己方与敌方【决斗】（可联动队友）。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 2
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_liuxie_mizhao",
        "gid": "sp_liuxie",
        "label": "密诏",
        "tip": "弃1牌发起【决斗】并摸1张",
        "effect": {
          "kind": "duel_targets",
          "alsoDraw": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      76,
      86
    ]
  },
  {
    "def": {
      "id": "sp_zhangxingcai",
      "name": "张星彩",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "甚贤",
        "枪舞"
      ],
      "summary": "【甚贤】回合外损失棋子或敌方弃牌摸1；【枪舞】判定获+1移动+1免费杀。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_zhangxingcai_qiangwu",
        "gid": "sp_zhangxingcai",
        "label": "枪舞",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      84,
      72
    ]
  },
  {
    "def": {
      "id": "sp_120",
      "name": "神马超",
      "kingdom": "神",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "狩骊",
        "横骛"
      ],
      "summary": "【牌桌适配：战力+1 / 整备进军】〖狩骊〗：游戏开始时，从你的下家开始，所有角色随机使用额外牌堆中的一张坐骑牌。当你需要使用或打出【杀】/【闪】时，你可以选择一名角色装备区里的一张进攻坐骑牌/防御坐骑牌，令其本回合所有非锁定技…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_120_cmd",
        "gid": "sp_120",
        "label": "狩骊",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      87,
      72
    ]
  },
  {
    "def": {
      "id": "sp_121",
      "name": "神张角",
      "kingdom": "神",
      "gender": "male",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "异兆",
        "三首",
        "肆军",
        "天劫"
      ],
      "summary": "【牌桌适配：观星5张 / 直接打击】〖异兆〗：锁定技，当你使用或打出牌后，你获得等同于此牌点数的“黄”，然后若“黄”数的十位数因此变化，你观看牌堆顶的十张牌，展示并获得其中任意张点数为变化后十位数的牌。 〖三首〗：当你受到伤害时…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_121_dmg",
        "gid": "sp_121",
        "label": "异兆",
        "tip": "弃1牌雷电打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "element": "thunder"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      80,
      72
    ]
  },
  {
    "def": {
      "id": "sp_zhugeguo",
      "name": "诸葛果",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "祈禳",
        "羽化"
      ],
      "summary": "【祈禳】使用装备牌摸1张锦囊；【羽化】非基本牌不计入手牌上限（上限+2）。"
    },
    "passive": {
      "onPlayCard": {
        "drawOnEquip": true
      },
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_zhugeguo_qirang",
        "gid": "sp_zhugeguo",
        "label": "祈禳",
        "tip": "摸1张主牌并叠「星」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "星",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      82,
      76
    ]
  },
  {
    "def": {
      "id": "sp_zhaoxiang",
      "name": "赵襄",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "芳魂",
        "扶汉"
      ],
      "summary": "【芳魂】进攻叠「梅影」并杀闪互换；【限定技·扶汉】清标记复活1子并摸2张。",
      "limitedSkills": [
        "sp_fuhan"
      ]
    },
    "passive": {
      "cardAsSha": "shan",
      "cardAsShan": "sha",
      "onEnemyKilled": {
        "addMarker": "影"
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_zhaoxiang_fuhan",
        "gid": "sp_zhaoxiang",
        "label": "扶汉",
        "tip": "限定技：复活1枚己方棋子并摸2张",
        "effect": {
          "kind": "revive_self",
          "alsoDraw": 2
        },
        "isLimited": true,
        "limitedKey": "sp_fuhan"
      }
    ],
    "benchScore": [
      86,
      78
    ]
  },
  {
    "def": {
      "id": "sp_124",
      "name": "神姜维",
      "kingdom": "神",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "天任",
        "九伐",
        "平襄"
      ],
      "summary": "【牌桌适配：叠「天任」 / 限定【平襄·群攻】】〖天任〗：锁定技，当一张基本牌或普通锦囊牌非因使用而置入弃牌堆后，你获得1枚“天任”，然后若“天任”数不小于X，你弃X枚“天任”，加1点体力上限并摸两张牌（X为你的体力上限）。 〖九伐〗：当你…",
      "limitedSkills": [
        "sp_124_lim"
      ]
    },
    "passive": {
      "initMarkers": [
        {
          "key": "天任",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_124_mk",
        "gid": "sp_124",
        "label": "天任",
        "tip": "摸1张主牌并叠1枚「天任」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "天任",
          "count": 1,
          "alsoDraw": 1
        }
      },
      {
        "skillId": "exp_sp_124_lim",
        "gid": "sp_124",
        "label": "平襄",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "sp_124_lim"
      }
    ],
    "benchScore": [
      80,
      72
    ]
  },
  {
    "def": {
      "id": "sp_125",
      "name": "神黄月英",
      "kingdom": "神",
      "gender": "female",
      "pack": "SP",
      "handLimit": 6,
      "skillNames": [
        "藏巧",
        "神机",
        "化朽"
      ],
      "summary": "【牌桌适配：叠「藏巧」】〖藏巧〗：每轮开始时，你可以获得游戏外或弃牌堆中的【折戟】、【女装】、【驽马】各至多一张；当你使用上述牌时，你可以将手牌摸至体力上限。 〖神机〗：每回合限一次，当以你为唯一目标的黑色牌结算结束…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "藏巧",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_125_mk",
        "gid": "sp_125",
        "label": "藏巧",
        "tip": "摸1张主牌并叠1枚「藏巧」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "藏巧",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      80,
      72
    ]
  },
  {
    "def": {
      "id": "sp_126",
      "name": "神张飞",
      "kingdom": "神",
      "gender": "male",
      "pack": "SP",
      "handLimit": 8,
      "skillNames": [
        "神裁",
        "巡使"
      ],
      "summary": "【牌桌适配：叠「死」】〖神裁〗：出牌阶段限一次，你可以摸一张牌，然后转动“五刑鼓”审判一名其他角色。若结果不为“死”，其弃以下四种标记并获得对应标记： “笞”，受到伤害后失去等量体力； “杖”，不能响应【杀】； “…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "死",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sp_126_mk",
        "gid": "sp_126",
        "label": "神裁",
        "tip": "摸1张主牌并叠1枚「死」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "死",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      80,
      72
    ]
  },
  {
    "def": {
      "id": "js_001",
      "name": "夏侯恩",
      "kingdom": "魏",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "护剑",
        "恃力"
      ],
      "summary": "【牌桌适配：整备进军】〖护剑〗：游戏开始时，你从游戏外获得一张【赤血青锋】。每回合结束时，此回合最后一名使用或打出过牌的角色可以获得弃牌堆中的【赤血青锋】。 〖恃力〗：出牌阶段限一次，你可以将一张手牌中的装备牌当【…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_001_cmd",
        "gid": "js_001",
        "label": "护剑",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_002",
      "name": "夏侯荣",
      "kingdom": "魏",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "奋剑"
      ],
      "summary": "【牌桌适配：战力+1 / 支援队友】〖奋剑〗：每回合各限一次，当你需要对其他角色使用【决斗】或【桃】时，你可以令你受到的伤害+1直到本回合结束，然后你视为使用之。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_002_sup",
        "gid": "js_002",
        "label": "奋剑",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "js_003",
      "name": "娄圭",
      "kingdom": "魏",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "沙城",
        "凝寒"
      ],
      "summary": "【牌桌适配：直接打击】〖沙城〗：游戏开始时，你将牌堆顶的两张牌置于你的武将牌上（称为“沙城”）；当一名角色使用一张【杀】结算后，你可以移去一张“沙城”，令其中一名目标角色摸X张牌（X为该目标本回合失去的牌数且至多为…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_003_dmg",
        "gid": "js_003",
        "label": "沙城",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_004",
      "name": "范疆张达",
      "kingdom": "吴",
      "gender": "male",
      "pack": "江山",
      "handLimit": 10,
      "skillNames": [
        "负山"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖负山〗：出牌阶段开始时，所有其他角色依次可以交给你一张牌并令你本阶段使用【杀】的次数上限+1。本阶段结束时，若你使用【杀】的次数未达上限且本阶段以此法交给你牌的角色均存活，则你失去2点体力，…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_004_sac",
        "gid": "js_004",
        "label": "负山",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_005",
      "name": "张任",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "伏匿",
        "穿心"
      ],
      "summary": "【牌桌适配：整备进军】〖伏匿〗：锁定技，你的攻击范围始终为0；每轮开始时，你令任意名角色获得共计X张【影】（X为存活角色数的一半，向上取整）；当一张【影】被置入弃牌堆时，你本回合使用牌无距离限制且不能被响应。 〖穿…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_005_cmd",
        "gid": "js_005",
        "label": "伏匿",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_006",
      "name": "韩遂",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "逆乱",
        "互雠",
        "皆盟"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖逆乱〗：准备阶段，你可以选择至多两项依次执行：1.弃置一张牌，对一名未对你造成过伤害的角色造成1点伤害；2.令一名对你造成过伤害的角色摸两张牌。 〖互雠〗：锁定技，当上一名对你使用伤害类牌的…",
      "lordSkills": [
        "皆盟"
      ]
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_006_dmg",
        "gid": "js_006",
        "label": "逆乱",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "js_007",
      "name": "张楚",
      "kingdom": "群",
      "gender": "female",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "惑众",
        "日彗"
      ],
      "summary": "【牌桌适配：直接打击】〖惑众〗：每名角色出牌阶段限一次，其可以将一张黑色非锦囊牌当【兵粮寸断】置入其判定区，然后令你摸两张牌。 〖日彗〗：当你使用【杀】对目标角色造成伤害后，你可以令所有判定区里有牌的其他角色各摸一…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_007_dmg",
        "gid": "js_007",
        "label": "惑众",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_008",
      "name": "许贡",
      "kingdom": "吴",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "表召",
        "业仇"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖表召〗：准备阶段，你可以选择一名其他角色，直到你下回合开始或你进入濒死状态，除其外的角色对其使用牌无次数限制，且其对你使用的牌造成的伤害+1。 〖业仇〗：当你死亡时，你可以选择一名其他角色，…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_008_dmg",
        "gid": "js_008",
        "label": "表召",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "js_009",
      "name": "邹氏",
      "kingdom": "群",
      "gender": "female",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "孤吟",
        "帐灯"
      ],
      "summary": "【牌桌适配：整备进军】〖孤吟〗：准备阶段，你可以翻面，然后令所有其他男性角色各选择其是否翻面。若如此做，你和所有选择翻面的角色轮流各摸一张牌直到以此法摸牌数达到X张（X为本局游戏开始时的男性角色数）。 〖帐灯〗：当…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_009_cmd",
        "gid": "js_009",
        "label": "孤吟",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_010",
      "name": "陶谦",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "招祸",
        "义襄",
        "揖让"
      ],
      "summary": "【牌桌适配：复活棋子】〖招祸〗：锁定技，当其他角色进入濒死状态时，若你的体力上限大于1，你将体力上限减至1点，然后摸等同于体力上限减少数张牌。 〖义襄〗：锁定技，其他角色的出牌阶段内：当你受到其使用的第一张牌造成的…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_010_rev",
        "gid": "js_010",
        "label": "招祸",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_011",
      "name": "袁谭袁尚",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "内伐"
      ],
      "summary": "【牌桌适配：装备摸牌 / 整备进军】〖内伐〗：出牌阶段开始时，你可以摸两张牌，然后弃置一张牌并展示所有手牌直到本回合结束。若弃置的牌：为基本牌，本回合你不能使用锦囊牌和装备牌，使用【杀】的次数上限+X且使用时可以增加一个目标；不…"
    },
    "passive": {
      "onPlayCard": {
        "drawOnEquip": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_js_011_cmd",
        "gid": "js_011",
        "label": "内伐",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_012",
      "name": "淳于琼",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "仓储",
        "失守"
      ],
      "summary": "【牌桌适配：整备进军】〖仓储〗：一名角色的结束阶段，若X：不大于存活角色数，你可以令至多X名角色各摸一张牌；大于存活角色数，你可以令任意名角色各摸两张牌。（X为你本回合得到的牌数） 〖失守〗：锁定技，当你使用【酒】…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_012_cmd",
        "gid": "js_012",
        "label": "仓储",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_013",
      "name": "陈登",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "论势",
        "诡图"
      ],
      "summary": "【牌桌适配：直接打击】〖论势〗：出牌阶段限一次，你可以令一名角色摸等同于其攻击范围内角色数的牌（至多摸至五张），然后令其弃置等同于攻击范围内含有其的角色数的牌。 〖诡图〗：准备阶段，你可以交换场上的两张武器牌，然后…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_013_dmg",
        "gid": "js_013",
        "label": "论势",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_014",
      "name": "孔融",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "礼让",
        "争义"
      ],
      "summary": "【牌桌适配：叠「礼让」】〖礼让〗：每轮开始时，你可以选择至多两名其他角色并亮出牌堆顶的四张牌，这些角色依次可以获得其中任意张牌，然后你获得其余牌。 〖争义〗：当本轮获得牌数唯一最少的“礼让”角色每回合首次受到伤害时，…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "礼让",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_js_014_mk",
        "gid": "js_014",
        "label": "礼让",
        "tip": "摸1张主牌并叠1枚「礼让」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "礼让",
          "count": 1,
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_015",
      "name": "何进",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "诏兵",
        "诛宦",
        "延祸"
      ],
      "summary": "【牌桌适配：战力+1 / 自损棋子爆发】〖诏兵〗：结束阶段，你可以弃置所有手牌，然后令至多X名其他角色各选择一项（X为你此次弃置的牌数）：1.展示并交给你一张【杀】；2.失去1点体力。 〖诛宦〗：准备阶段，你可以展示所有手牌并弃置其…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_015_sac",
        "gid": "js_015",
        "label": "诏兵",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "js_huangfusong",
      "name": "皇甫嵩",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "奋钺",
        "讨乱"
      ],
      "summary": "【奋钺】与敌拼点赢则打击敌方1子并摸1；【讨乱】敌方受锦囊时可顺手拆牌。"
    },
    "passive": {
      "onPlayCard": {
        "disruptEnemyOnTrick": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_js_huangfusong_fenyue",
        "gid": "js_huangfusong",
        "label": "奋钺",
        "tip": "与敌拼点，赢则打击敌方1子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      86,
      56
    ]
  },
  {
    "def": {
      "id": "js_xushao",
      "name": "许劭",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "评荐"
      ],
      "summary": "【评荐】月旦评！每回合可自选增益：摸2牌、+1杀+1战力或拆敌1牌！"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_js_xushao_pingjian_atk",
        "gid": "js_xushao",
        "label": "评荐·攻",
        "tip": "弃1牌获+1移动+1免费杀+1战力",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1,
          "combatBonus": 1
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_js_xushao_pingjian_ctl",
        "gid": "js_xushao",
        "label": "评荐·策",
        "tip": "视为发动【过河拆桥】",
        "effect": {
          "kind": "dismantle_trick"
        }
      }
    ],
    "benchScore": [
      92,
      68
    ]
  },
  {
    "def": {
      "id": "js_liuyan",
      "name": "刘焉",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "图射",
        "立牧"
      ],
      "summary": "【图射】出锦囊额外摸牌；【立牧】贴己方【乐不思蜀】换自损1子并获无限爆发摸2+杀。"
    },
    "passive": {
      "onPlayCard": {
        "drawOnTrick": true
      },
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_liuyan_limu",
        "gid": "js_liuyan",
        "label": "立牧",
        "tip": "自损1子摸2张并获+1移动+2免费杀",
        "effect": {
          "kind": "draw",
          "count": 2,
          "moves": 1,
          "shas": 2
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      93,
      46
    ]
  },
  {
    "def": {
      "id": "js_zhujun",
      "name": "朱儁",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "阳球/围攻",
        "决剿"
      ],
      "summary": "【决剿】强攻重兵：每回合弃1牌横置敌方并获+1免费杀与+1战力。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_zhujun_juejiao",
        "gid": "js_zhujun",
        "label": "决剿",
        "tip": "弃1牌打击敌方1子并+1免费杀",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      87,
      50
    ]
  },
  {
    "def": {
      "id": "js_nanhualaoxian",
      "name": "南华老仙",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "羽化",
        "仙授",
        "天书"
      ],
      "summary": "【羽化】上限+2；【仙授】令己方摸2；【天书】弃1牌雷击敌方1枚营外棋子。"
    },
    "passive": {
      "handLimitBonus": 2,
      "drawBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_nanhualaoxian_xianshou",
        "gid": "js_nanhualaoxian",
        "label": "仙授",
        "tip": "令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        }
      },
      {
        "skillId": "exp_js_nanhualaoxian_tianshu",
        "gid": "js_nanhualaoxian",
        "label": "天书",
        "tip": "弃1牌雷电打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "element": "thunder"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      88,
      82
    ]
  },
  {
    "def": {
      "id": "js_liuhong",
      "name": "刘宏",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "聚敛",
        "卖官"
      ],
      "summary": "【聚敛】每回合夺取敌方2张手牌；【卖官】弃2牌复活1枚阵亡棋子。"
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_js_liuhong_julian",
        "gid": "js_liuhong",
        "label": "聚敛",
        "tip": "从敌方夺取1张手牌",
        "effect": {
          "kind": "steal_hand",
          "count": 1
        }
      },
      {
        "skillId": "exp_js_liuhong_maiguan",
        "gid": "js_liuhong",
        "label": "卖官",
        "tip": "弃2张牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 2
        }
      }
    ],
    "benchScore": [
      84,
      62
    ]
  },
  {
    "def": {
      "id": "js_yangbiao",
      "name": "杨彪",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "昭汉",
        "让节",
        "义争"
      ],
      "summary": "【义争】与敌拼点赢则压制敌方；【让节】己方棋损摸2张或复活判定。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 2
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_js_yangbiao_yizheng",
        "gid": "js_yangbiao",
        "label": "义争",
        "tip": "与敌拼点，赢则+1移动与+1免费杀",
        "effect": {
          "kind": "pindian_buff"
        }
      }
    ],
    "benchScore": [
      76,
      90
    ]
  },
  {
    "def": {
      "id": "js_023",
      "name": "桥玄",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "绝质",
        "急召"
      ],
      "summary": "【牌桌适配：战力+1 / 废除栏位】〖绝质〗：当你失去装备区里的一张牌后，你可以废除对应装备栏，然后摸两张牌；当一名角色于你的回合内受到伤害时，若其装备区里有与你已废除装备栏对应的装备牌，你可以令此伤害+1。 〖急召〗：准备阶段…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_023_ab",
        "gid": "js_023",
        "label": "绝质",
        "tip": "废除1个装备栏摸2张并+1免费杀",
        "effect": {
          "kind": "draw",
          "count": 2,
          "shas": 1
        },
        "cost": {
          "abolishEquipSlot": true
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "js_simazhao",
      "name": "司马昭",
      "kingdom": "魏",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "昭心",
        "怠攻",
        "权谋"
      ],
      "summary": "【怠攻】免疫部分低手牌杀伤并摸1；【昭心】自损1子换取全盘强攻+3牌与战力+2！"
    },
    "passive": {
      "defenseRankBonus": 1,
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_js_simazhao_zhaoxin",
        "gid": "js_simazhao",
        "label": "昭心",
        "tip": "自损1枚己方棋子摸3张并战力+2",
        "effect": {
          "kind": "draw",
          "count": 3,
          "combatBonus": 2
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      88,
      78
    ]
  },
  {
    "def": {
      "id": "js_wenyang",
      "name": "文鸯",
      "kingdom": "魏",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "却敌",
        "椎锋"
      ],
      "summary": "【椎锋】七进七出！自损1枚棋子（含营内）发起【决斗】并获+1移动+1免费杀+1战力。"
    },
    "passive": {
      "attackRankBonus": 1,
      "wushuang": true
    },
    "activeSkills": [
      {
        "skillId": "exp_js_wenyang_chuifeng",
        "gid": "js_wenyang",
        "label": "椎锋",
        "tip": "自损1子发动【决斗】并+1移动+1免费杀",
        "effect": {
          "kind": "duel_targets",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      93,
      48
    ]
  },
  {
    "def": {
      "id": "js_026",
      "name": "李密",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "辞应",
        "陈笃"
      ],
      "summary": "【牌桌适配：支援队友】〖辞应〗：每回合限一次，你可以将至少X张牌当任意基本牌使用或打出（X为本回合未进入过弃牌堆的花色数且至少为1）。此牌结算流程结束后，若本回合所有花色的牌均进入过弃牌堆，你将手牌摸至体力上限。 …"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_026_sup",
        "gid": "js_026",
        "label": "辞应",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_027",
      "name": "秃发树机能",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "侵扰",
        "复燃"
      ],
      "summary": "【牌桌适配：复活棋子】〖侵扰〗：其他角色的出牌阶段开始时，你可以将一张牌当【决斗】对其使用，结算流程中若其手牌中有可以打出的【杀】，其须打出响应，否则其展示所有手牌。 〖复燃〗：当你受到伤害后，若你不在伤害来源的攻…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_027_rev",
        "gid": "js_027",
        "label": "侵扰",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_028",
      "name": "司马亮",
      "kingdom": "晋",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "慑惧",
        "族望"
      ],
      "summary": "【牌桌适配：回合结束摸牌 / 整备进军】〖慑惧〗：锁定技，当你使用【杀】指定唯一目标后或成为【杀】的唯一目标后，你与对方议事：若结果为黑色，双方各减1点体力上限；否则意见为黑色的角色摸两张牌。 〖族望〗：锁定技，准备阶段和结束阶段，…"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_js_028_cmd",
        "gid": "js_028",
        "label": "慑惧",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_029",
      "name": "王濬",
      "kingdom": "晋",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "乘流",
        "舰楼"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖乘流〗：准备阶段，你可以对一名装备区里的牌数小于你的角色造成1点伤害并令本回合接下来以此法造成的伤害+1，然后你可以弃置装备区里的一张牌，对一名本回合未以此法选择过的角色重复此流程。 〖舰楼…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_029_dmg",
        "gid": "js_029",
        "label": "乘流",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "js_030",
      "name": "马隆",
      "kingdom": "晋",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "奋难",
        "勋济"
      ],
      "summary": "【牌桌适配：翻面跳过】〖奋难〗：出牌阶段限两次，你可以令一名角色选择一项：1.令你翻面，然后你移动其场上一张本回合未移动过的牌；2.令你观看其手牌并重铸其中至多三张。 〖勋济〗：结束阶段，若你本回合对本回合你使用牌…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_030_flp",
        "gid": "js_030",
        "label": "奋难",
        "tip": "弃1牌令敌方翻面（跳过下回合）",
        "effect": {
          "kind": "flip_enemy"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_jiananfeng",
      "name": "贾南风",
      "kingdom": "晋",
      "gender": "female",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "筹伐",
        "昭恶"
      ],
      "summary": "【筹伐】令敌方弃2张手牌并横置；【昭恶】造成棋损额外摸1牌。"
    },
    "passive": {
      "onEnemyKilled": {
        "draw": 1
      },
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_jiananfeng_choufa",
        "gid": "js_jiananfeng",
        "label": "筹伐",
        "tip": "弃1牌令敌方弃2张牌",
        "effect": {
          "kind": "discard_enemy",
          "count": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      86,
      54
    ]
  },
  {
    "def": {
      "id": "js_032",
      "name": "郭照",
      "kingdom": "魏",
      "gender": "female",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "偏宠",
        "尊位"
      ],
      "summary": "【牌桌适配：支援队友】〖偏宠〗：一名角色的结束阶段，若你于此回合内失去过牌，你可以进行判定，若结果为红色/黑色，你摸你此回合进入弃牌堆的红色/黑色牌数量的牌。 〖尊位〗：出牌阶段限一次，你可以选择一名其他角色并选择…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_032_sup",
        "gid": "js_032",
        "label": "偏宠",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_033",
      "name": "郭循",
      "kingdom": "魏",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "遏前",
        "伏杀"
      ],
      "summary": "【牌桌适配：直接打击 / 限定【伏杀·群攻】】〖遏前〗：结束阶段，你可以蓄谋任意次；当你使用【杀】或蓄谋牌指定其他角色为唯一目标后，你可以令此牌不计入次数限制并获得目标一张牌，然后目标可以令你本回合计算与其的距离+2。 〖伏杀〗：限定技，…",
      "limitedSkills": [
        "js_033_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_js_033_dmg",
        "gid": "js_033",
        "label": "遏前",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_js_033_lim",
        "gid": "js_033",
        "label": "伏杀",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "js_033_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_034",
      "name": "刘永",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "丹心",
        "封乡"
      ],
      "summary": "【牌桌适配：防距折+1 / 复活棋子】〖丹心〗：你可以将X张牌当【推心置腹】使用（X为此技能本回合发动次数），你须展示获得和给出的牌，以此法得到红桃牌的角色回复1点体力并摸一张牌，此牌结算结束后，本回合你计算与目标角色的距离+1。…"
    },
    "passive": {
      "defenseRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_js_034_rev",
        "gid": "js_034",
        "label": "丹心",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      72
    ]
  },
  {
    "def": {
      "id": "js_035",
      "name": "高翔",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "驰应"
      ],
      "summary": "【牌桌适配：支援队友】〖驰应〗：出牌阶段限一次，你可以选择一名角色，令其攻击范围内的其他角色各弃置一张牌。若弃置的基本牌数不大于其体力值，其获得这些基本牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_035_sup",
        "gid": "js_035",
        "label": "驰应",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_036",
      "name": "孙鲁班孙鲁育",
      "kingdom": "吴",
      "gender": "female",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "殆谋",
        "芳洁"
      ],
      "summary": "【牌桌适配：复活棋子】〖殆谋〗：每回合各限一次，当一名角色使用【杀】指定其他角色/你为目标时，你可以用牌堆顶的牌蓄谋/你须弃置你区域里的一张蓄谋牌。 〖芳洁〗：准备阶段，若你：没有蓄谋牌，你回复1点体力并摸一张牌；…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_036_rev",
        "gid": "js_036",
        "label": "殆谋",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_037",
      "name": "卫温诸葛直",
      "kingdom": "吴",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "浮海"
      ],
      "summary": "【牌桌适配：支援队友】〖浮海〗：出牌阶段限一次，你可以令所有其他角色同时展示一张手牌（没有则跳过），然后你选择顺时针或逆时针方向并摸X张牌（X为从你开始，该方向上的角色展示的点数连续严格递增或严格递减的牌数且至少为…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_037_sup",
        "gid": "js_037",
        "label": "浮海",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_038",
      "name": "孙峻",
      "kingdom": "吴",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "邀宴",
        "霸政"
      ],
      "summary": "【牌桌适配：直接打击】〖邀宴〗：准备阶段，你可以令所有角色依次选择是否于本回合结束时参与议事，若此议事结果为：红色，你获得任意名未参与议事的角色各一张手牌；黑色，你可以对一名参与议事的角色造成2点伤害。 〖霸政〗：…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_038_dmg",
        "gid": "js_038",
        "label": "邀宴",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_039",
      "name": "张举",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "起乱",
        "相假"
      ],
      "summary": "【牌桌适配：支援队友】〖起乱〗：每回合限两次，当你需要使用【杀】或【闪】时，你可以弃置任意张牌，令至多等量名其他角色选择是否替你使用之，当有角色响应时，你摸等同于你弃置数量的牌。 〖相假〗：出牌阶段限一次，若你装备…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_039_sup",
        "gid": "js_039",
        "label": "起乱",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_040",
      "name": "宋皇后",
      "kingdom": "群",
      "gender": "female",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "众谮",
        "虚宠"
      ],
      "summary": "【牌桌适配：上限+2 / 支援队友】〖众谮〗：锁定技，弃牌阶段开始时，手牌数小于你的角色各交给你一张手牌，本阶段结束时，若你本阶段弃置的黑桃牌数大于体力值，你弃置所有牌。 〖虚宠〗：当你成为牌的目标后，你可以选择一项：1.摸一张…"
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_js_040_sup",
        "gid": "js_040",
        "label": "众谮",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      72,
      70
    ]
  },
  {
    "def": {
      "id": "js_041",
      "name": "陈蕃",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "刚忿",
        "当仁"
      ],
      "summary": "【牌桌适配：♥当桃 / 转换技【当仁】】〖刚忿〗：手牌数大于你的角色使用【杀】指定目标后，你可以成为此【杀】的额外目标，并令所有其他角色也可以如此做。然后使用者展示所有手牌：若黑色手牌数小于目标数，则取消所有目标。 〖当仁〗：转换技…",
      "conversionSkills": [
        "js_041_cv"
      ]
    },
    "passive": {
      "cardAsPeach": "heart"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_041_conv",
        "gid": "js_041",
        "label": "当仁",
        "tip": "转换技：阳→摸2张 / 阴→令敌弃1牌并+1战力",
        "effect": {
          "kind": "convert_yang_yin",
          "yangEffect": {
            "kind": "draw",
            "count": 2
          },
          "yinEffect": {
            "kind": "discard_enemy",
            "count": 1,
            "combatBonus": 1
          }
        },
        "isConversion": true,
        "conversionKey": "js_041_cv"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_042",
      "name": "曹节王甫",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 6,
      "skillNames": [
        "纵害",
        "绝禋"
      ],
      "summary": "【牌桌适配：战力+1 / 棋损摸牌 / 直接打击】〖纵害〗：每轮限一次，当其他角色进入濒死状态时，你可以令其选择至多两名角色，仅被选择的角色可以于此次濒死结算中使用牌；其脱离濒死状态或死亡后，你对其选择的角色各造成1点伤害。 〖绝禋（）〗：当…"
    },
    "passive": {
      "attackRankBonus": 1,
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_js_042_dmg",
        "gid": "js_042",
        "label": "纵害",
        "tip": "弃1牌打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      79,
      78
    ]
  },
  {
    "def": {
      "id": "js_043",
      "name": "张奂",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "诛首",
        "扬戈",
        "密诏"
      ],
      "summary": "【牌桌适配：拼点】〖诛首〗：每回合结束时，若你于本回合内失去过牌，你可以选择弃牌堆中本回合置入的点数唯一最大的牌，然后对本回合最后正面朝上失去此牌的角色造成1点伤害。 〖扬戈〗：每轮限一次，体力值最低的其他角色…"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_043_pd",
        "gid": "js_043",
        "label": "诛首",
        "tip": "与敌拼点，赢则打击敌方1枚营外棋子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "js_044",
      "name": "阳球",
      "kingdom": "群",
      "gender": "male",
      "pack": "江山",
      "handLimit": 8,
      "skillNames": [
        "扫奸"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖扫奸〗：出牌阶段限一次，你可以观看一名其他角色的手牌并向其以外的角色展示其中一张，然后其重复弃置一张手牌（至多五张）直至其弃置了你展示的牌。然后若其手牌数大于你，你失去1点体力。"
    },
    "activeSkills": [
      {
        "skillId": "exp_js_044_sac",
        "gid": "js_044",
        "label": "扫奸",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      72,
      64
    ]
  }
];
