import type { ExpansionGeneralEntry } from './expansionSpec';

/**
 * Batch 4: 始计篇(30) + 谋攻篇(27) + 兵势篇(9) + 四象封印(52) = 118 new generals
 * Generated deterministically from D:\Desktop\三国杀线下实体扩展包武将技能版本汇编.txt
 * Count: 118
 */
export const BATCH4_ENTRIES: ExpansionGeneralEntry[] = [
  {
    "def": {
      "id": "sj_001",
      "name": "高览",
      "kingdom": "群",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "峻攻",
        "等力"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖峻攻〗：出牌阶段，你可以弃置X张牌或失去X点体力，视为使用一张无距离与次数限制且不计入次数限制的【杀】（X为你本阶段此前发动过此技能的次数+1），然后当此【杀】造成伤害后，此技能本回合失效。…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_001_sac",
        "gid": "sj_001",
        "label": "峻攻",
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
      "id": "sj_002",
      "name": "王双",
      "kingdom": "魏",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "异勇",
        "擅械"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖异勇〗：当你受到其他角色使用【杀】造成的伤害后，若你的装备区里有武器牌，你可以获得此【杀】，然后将此牌当无次数距离限制的【杀】对其使用，若其装备区里没有武器牌，此【杀】对其造成的伤害+1。 …"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_002_dmg",
        "gid": "sj_002",
        "label": "异勇",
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
      "id": "sj_003",
      "name": "崔琰",
      "kingdom": "魏",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "雅俊",
        "尊嫡"
      ],
      "summary": "【牌桌适配：摸牌+1 / 拼点】〖雅俊〗：摸牌阶段，你多摸一张牌。出牌阶段开始时，你可以与一名角色拼点，若你：赢，你可以将其中一张拼点牌置于牌堆顶；没赢，你本回合手牌上限-1。 〖尊嫡〗：出牌阶段限一次，你可以弃置一张手牌并…"
    },
    "passive": {
      "drawBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_003_pd",
        "gid": "sj_003",
        "label": "雅俊",
        "tip": "与敌拼点，赢则打击敌方1枚营外棋子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      78,
      68
    ]
  },
  {
    "def": {
      "id": "sj_004",
      "name": "始张昌蒲",
      "kingdom": "魏",
      "gender": "female",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "抵诽",
        "严教"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 复活棋子】〖抵诽〗：锁定技，每回合限一次，当你受到伤害后，你摸一张牌或弃置一张手牌，然后展示所有手牌，若对你造成伤害的牌无花色或你没有与对你造成伤害的牌花色相同的手牌，你回复1点体力。 〖严教〗：出牌阶…"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_004_rev",
        "gid": "sj_004",
        "label": "抵诽",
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
      78
    ]
  },
  {
    "def": {
      "id": "sj_005",
      "name": "蒋琬",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "镇庭",
        "尽瘁"
      ],
      "summary": "【牌桌适配：自损棋子爆发 / 限定【尽瘁·群攻】】〖镇庭〗：每回合限一次，当你攻击范围内的一名角色成为【杀】或延时锦囊牌的目标时，若你不是此牌使用者且不是此牌的目标之一，你可以代替其成为此牌的目标。若如此做，你可以选择一项：1.弃置此牌使用者…",
      "limitedSkills": [
        "sj_005_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_005_sac",
        "gid": "sj_005",
        "label": "镇庭",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      },
      {
        "skillId": "exp_sj_005_lim",
        "gid": "sj_005",
        "label": "尽瘁",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "sj_005_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sj_006",
      "name": "刘巴",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "锻币",
        "统度"
      ],
      "summary": "【牌桌适配：重铸 / 限定【锻币·群攻】】〖锻币〗：限定技，出牌阶段，若所有角色手牌数之和大于角色数的两倍，你可以令所有其他角色各弃置X张手牌（X为其手牌数的一半，向上取整，且至多为3），然后你将以此法弃置的三张牌交给一名角色。 〖统…",
      "limitedSkills": [
        "sj_006_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_006_rc",
        "gid": "sj_006",
        "label": "锻币",
        "tip": "重铸全部手牌并额外摸1张",
        "effect": {
          "kind": "recast_all_hand",
          "count": 1
        }
      },
      {
        "skillId": "exp_sj_006_lim",
        "gid": "sj_006",
        "label": "锻币",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "sj_006_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "sj_007",
      "name": "卞夫人",
      "kingdom": "魏",
      "gender": "female",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "抚定",
        "约俭"
      ],
      "summary": "【牌桌适配：上限+2 / 复活棋子】〖抚定〗：每轮限一次，当一名其他角色进入濒死状态时，你可以交给其至多五张牌，若如此做，当其脱离濒死状态后，你摸等量的牌并回复1点体力。 〖约俭〗：你的手牌上限+X（X为你的体力上限）。当你需要…"
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_007_rev",
        "gid": "sj_007",
        "label": "抚定",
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
      70
    ]
  },
  {
    "def": {
      "id": "sj_008",
      "name": "陈震",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "歃盟"
      ],
      "summary": "【牌桌适配：支援队友】〖歃盟〗：出牌阶段限一次，你可以展示至多两张牌，然后令一名其他角色展示至多两张牌，若如此做，你可以弃置这些牌，令你摸等同于其中花色数的牌，令该角色摸等同于其中类别数的牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_008_sup",
        "gid": "sj_008",
        "label": "歃盟",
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
      "id": "sj_009",
      "name": "孙邵",
      "kingdom": "吴",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "定仪",
        "罪辞"
      ],
      "summary": "【牌桌适配：上限+2 / 棋损摸牌 / 夺牌】〖定仪〗：每轮开始时，你可以摸一张牌，然后将一张与所有“仪”花色均不同的牌置于一名没有“仪”的角色的武将牌旁。武将牌旁有“仪”的角色根据其“仪”的花色获得对应效果：黑桃，手牌上限+4；红桃，每…"
    },
    "passive": {
      "handLimitBonus": 2,
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_009_stl",
        "gid": "sj_009",
        "label": "定仪",
        "tip": "从敌方夺取1张手牌",
        "effect": {
          "kind": "steal_hand",
          "count": 1
        }
      }
    ],
    "benchScore": [
      72,
      84
    ]
  },
  {
    "def": {
      "id": "sj_luotong",
      "name": "骆统",
      "kingdom": "吴",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "悯施",
        "显名"
      ],
      "summary": "【显名】勤政强牌！出牌阶段每回合额外摸2牌并支援队友。"
    },
    "passive": {
      "drawBonus": 1,
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_luotong_qinzh",
        "gid": "sj_luotong",
        "label": "悯施",
        "tip": "摸1张并令队友摸1张",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 1,
          "alsoDraw": 1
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
      "id": "sj_011",
      "name": "荀谌",
      "kingdom": "群",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "危迫",
        "陈势",
        "谋识"
      ],
      "summary": "【牌桌适配：观星5张 / 直接打击】〖危迫〗：每回合限一次，出牌阶段，你可以选择一名其他角色，你弃置其每个区域里的各一张牌（没有则不弃），然后你从额外牌堆中选择一张智囊牌或【兵临城下】令其获得。 〖陈势〗：当一名其他角色使用【兵…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_011_dmg",
        "gid": "sj_011",
        "label": "危迫",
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
      "id": "sj_duyu",
      "name": "杜预",
      "kingdom": "群",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "武库",
        "三陈",
        "灭吴"
      ],
      "summary": "【武库】出装备叠「库」；【觉醒·三陈】3库觉醒摸3；【灭吴】耗1库拆敌1牌并摸1。",
      "awakeningSkills": [
        "sj_sanchen"
      ]
    },
    "passive": {
      "initMarkers": [
        {
          "key": "库",
          "count": 2
        }
      ],
      "onPlayCard": {
        "drawOnEquip": true
      },
      "onTurnStart": {
        "awake": {
          "key": "sj_sanchen",
          "label": "三陈",
          "markerKey": "库",
          "markerMin": 3,
          "drawOnAwake": 3
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_duyu_miewu",
        "gid": "sj_duyu",
        "label": "灭吴",
        "tip": "耗1枚「库」视为【过河拆桥】并摸1张",
        "effect": {
          "kind": "dismantle_trick",
          "alsoDraw": 1
        },
        "cost": {
          "consumeMarker": {
            "key": "库",
            "count": 1
          }
        }
      }
    ],
    "benchScore": [
      88,
      72
    ]
  },
  {
    "def": {
      "id": "sj_sheng_xunyu",
      "name": "神荀彧",
      "kingdom": "神",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "天佐",
        "灵策",
        "定汉"
      ],
      "summary": "【天佐】免疫黑色锦囊与乐不思蜀；【灵策】出锦囊额外摸1；【定汉】回合结束摸1并叠「策」。"
    },
    "passive": {
      "immunities": [
        "black_trick",
        "lebusishu"
      ],
      "onPlayCard": {
        "drawOnTrick": true
      },
      "onTurnEnd": {
        "draw": 1,
        "addMarker": "策"
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_sheng_xunyu_dinghan",
        "gid": "sj_sheng_xunyu",
        "label": "定汉",
        "tip": "摸2张主牌并叠1枚「策」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "策",
          "count": 1,
          "alsoDraw": 2
        }
      }
    ],
    "benchScore": [
      95,
      92
    ]
  },
  {
    "def": {
      "id": "sj_sheng_guojia",
      "name": "神郭嘉",
      "kingdom": "神",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "慧识",
        "天翊",
        "辉逝",
        "佐幸"
      ],
      "summary": "【慧识】大摸牌并叠「佐」；【觉醒·天翊】叠满3枚觉醒再摸3；【限定技·辉逝】复活1子并获额外回合！",
      "limitedSkills": [
        "sj_huishi"
      ],
      "awakeningSkills": [
        "sj_tianyi"
      ]
    },
    "passive": {
      "drawBonus": 1,
      "handLimitBonus": 2,
      "onTurnStart": {
        "awake": {
          "key": "sj_tianyi",
          "label": "天翊",
          "markerKey": "佐",
          "markerMin": 3,
          "drawOnAwake": 3
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_sheng_guojia_huishi_draw",
        "gid": "sj_sheng_guojia",
        "label": "慧识",
        "tip": "摸2张并叠1枚「佐」标记",
        "effect": {
          "kind": "add_marker",
          "markerKey": "佐",
          "count": 1,
          "alsoDraw": 2
        }
      },
      {
        "skillId": "exp_sj_sheng_guojia_zuoxing",
        "gid": "sj_sheng_guojia",
        "label": "辉逝",
        "tip": "限定技：复活1子并获得1个额外回合",
        "effect": {
          "kind": "extra_turn"
        },
        "isLimited": true,
        "limitedKey": "sj_huishi"
      }
    ],
    "benchScore": [
      97,
      88
    ]
  },
  {
    "def": {
      "id": "sj_015",
      "name": "华歆",
      "kingdom": "魏",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "渊清",
        "疏陈"
      ],
      "summary": "【牌桌适配：复活棋子】〖渊清〗：锁定技，出牌阶段结束时，你从额外牌堆随机将你本回合使用过的类别的牌各一张置入“仁”区。 〖疏陈〗：锁定技，当一名角色进入濒死状态时，若“仁”牌数至少为4，你获得所有“仁”牌，然后令其…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_015_rev",
        "gid": "sj_015",
        "label": "渊清",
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
      "id": "sj_016",
      "name": "蔡贞姬",
      "kingdom": "魏",
      "gender": "female",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "舍裔",
        "天音"
      ],
      "summary": "【牌桌适配：支援队友】〖舍裔〗：每轮限一次，当一名其他角色受到伤害时，若其体力值小于你，你可以将至少X张牌交给其（X为你的体力值）。若如此做，你防止此伤害。 〖天音〗：结束阶段，你可以亮出牌堆顶的四张牌，然后获得其…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_016_sup",
        "gid": "sj_016",
        "label": "舍裔",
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
      "id": "sj_017",
      "name": "向宠",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "固营",
        "睦阵"
      ],
      "summary": "【牌桌适配：支援队友】〖固营〗：锁定技，每回合限一次，当你于回合外因使用、打出或弃置而失去牌后，若失去的牌数为1，当前回合角色须选择一项：1.交给你一张牌；2.你获得此牌（若为装备牌则使用之）。准备阶段，你须弃置X…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_017_sup",
        "gid": "sj_017",
        "label": "固营",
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
      "id": "sj_018",
      "name": "许靖",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "博名",
        "恶荐"
      ],
      "summary": "【牌桌适配：支援队友】〖博名〗：出牌阶段限两次，你可以将一张牌交给一名其他角色。结束阶段，若你本回合交给其他角色的牌数不小于2，你摸两张牌。 〖恶荐〗：当其他角色获得你的牌后，其展示所有手牌，若其有与此牌类别相同的…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_018_sup",
        "gid": "sj_018",
        "label": "博名",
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
      "id": "sj_019",
      "name": "张温",
      "kingdom": "吴",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "戈帛",
        "颂蜀"
      ],
      "summary": "【牌桌适配：叠「仁」】〖戈帛〗：锁定技，当一名角色回复体力后，你将牌堆顶的一张牌置入“仁”区。 〖颂蜀〗：一名角色的出牌阶段开始时，你可以将一张牌置入“仁”区，然后若“仁”牌数量不小于其手牌数，你令其本回合仅能使用…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "仁",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_019_mk",
        "gid": "sj_019",
        "label": "戈帛",
        "tip": "摸1张主牌并叠1枚「仁」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "仁",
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
      "id": "sj_020",
      "name": "桥公",
      "kingdom": "吴",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "遗珠",
        "鸾俦",
        "共患"
      ],
      "summary": "【牌桌适配：回合结束摸牌 / 观星5张 / 叠「遗珠」】〖遗珠〗：锁定技，结束阶段，你摸两张牌，然后将两张牌正面朝上置于牌堆顶前2X张牌的任意位置（X为存活角色数）。当其他角色于获得“遗珠”牌的回合内使用此牌指定唯一目标后，你可以修改或增加一个目标…"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      },
      "onTurnStart": {
        "guanxing": 5
      },
      "initMarkers": [
        {
          "key": "遗珠",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_020_mk",
        "gid": "sj_020",
        "label": "遗珠",
        "tip": "摸1张主牌并叠1枚「遗珠」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "遗珠",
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
      "id": "sj_021",
      "name": "刘璋",
      "kingdom": "群",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "引戈",
        "施仁",
        "据益"
      ],
      "summary": "【牌桌适配：叠「仁」】〖引戈〗：出牌阶段限一次，你可以令一名角色将一张手牌置入“仁”区，然后其可以使用一张“仁”牌，当其以此法使用伤害类牌时，若你不为此牌目标，你成为此牌的额外目标。 〖施仁〗：当你成为其他角色使用…",
      "lordSkills": [
        "据益"
      ]
    },
    "passive": {
      "initMarkers": [
        {
          "key": "仁",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_021_mk",
        "gid": "sj_021",
        "label": "引戈",
        "tip": "摸1张主牌并叠1枚「仁」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "仁",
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
      "id": "sj_zhangzhongjing",
      "name": "张仲景",
      "kingdom": "群",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "济世",
        "疗疫",
        "病论"
      ],
      "summary": "【济世】红牌可当桃；【疗疫】弃1牌复活己方或队友1枚阵亡棋子并摸1。"
    },
    "passive": {
      "cardAsPeach": "heart",
      "onPieceLost": {
        "reviveOnHeartJudge": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_zhangzhongjing_liaoyi",
        "gid": "sj_zhangzhongjing",
        "label": "疗疫",
        "tip": "弃1牌复活1枚己方棋子并摸1张",
        "effect": {
          "kind": "revive_self",
          "alsoDraw": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      76,
      88
    ]
  },
  {
    "def": {
      "id": "sj_sheng_huatuo",
      "name": "神华佗",
      "kingdom": "神",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "五灵",
        "游医"
      ],
      "summary": "【五灵】开局获「灵」标记；【游医】耗1「灵」复活1子或摸2张并红牌当桃。"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "灵",
          "count": 3
        }
      ],
      "cardAsPeach": "heart",
      "onTurnEnd": {
        "addMarker": "灵"
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_sheng_huatuo_youyi",
        "gid": "sj_sheng_huatuo",
        "label": "游医",
        "tip": "耗1枚「灵」复活1枚阵亡棋子并摸1张",
        "effect": {
          "kind": "revive_self",
          "alsoDraw": 1
        },
        "cost": {
          "consumeMarker": {
            "key": "灵",
            "count": 1
          }
        }
      }
    ],
    "benchScore": [
      90,
      94
    ]
  },
  {
    "def": {
      "id": "sj_sheng_lusu",
      "name": "神鲁肃",
      "kingdom": "神",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "榻谟",
        "定州",
        "智盟"
      ],
      "summary": "【定州】与敌重整手牌；【智盟】弃1牌摸2并令队友/己方大增援。"
    },
    "passive": {
      "drawBonus": 1,
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_sheng_lusu_dingzhou",
        "gid": "sj_sheng_lusu",
        "label": "定州",
        "tip": "与敌方互换全部主手牌",
        "effect": {
          "kind": "swap_hands"
        }
      },
      {
        "skillId": "exp_sj_sheng_lusu_zhimeng",
        "gid": "sj_sheng_lusu",
        "label": "智盟",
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
      93,
      82
    ]
  },
  {
    "def": {
      "id": "sj_wangling",
      "name": "王凌",
      "kingdom": "魏",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "星启",
        "自缚",
        "秘备",
        "谋立"
      ],
      "summary": "【使命技·谋立】攒满「备」成功摸3并复活；【星启】叠「备」并摸1。",
      "missionSkills": [
        "sj_mouli"
      ]
    },
    "passive": {
      "mission": {
        "key": "sj_mouli",
        "label": "谋立",
        "succeedOnMarker": {
          "key": "备",
          "min": 3
        },
        "failOnFallen": 9,
        "rewardDraw": 3,
        "rewardRevive": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_wangling_xingqi",
        "gid": "sj_wangling",
        "label": "星启",
        "tip": "摸1张主牌并叠1枚「备」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "备",
          "count": 1,
          "alsoDraw": 1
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
      "id": "sj_026",
      "name": "糜夫人",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "闺秀",
        "清玉",
        "悬存"
      ],
      "summary": "【牌桌适配：使命【闺秀】 / 复活棋子】〖闺秀〗：结束阶段，你可以选择一项：1.将手牌摸至体力值；2.回复1点体力。 〖清玉〗：锁定技，使命技，当你受到伤害时，你弃置两张牌并防止此伤害。 成功：准备阶段，若你未受伤且没有手牌，你获得…",
      "missionSkills": [
        "sj_026_ms"
      ]
    },
    "passive": {
      "mission": {
        "key": "sj_026_ms",
        "label": "闺秀",
        "succeedOnKills": 2,
        "failOnFallen": 10,
        "rewardDraw": 2,
        "rewardCombatBonus": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_026_rev",
        "gid": "sj_026",
        "label": "闺秀",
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
      "id": "sj_zhouchu",
      "name": "周处",
      "kingdom": "吴",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "乡害",
        "除害",
        "彰名"
      ],
      "summary": "【除害】与敌拼点赢则打击敌方并+1战力；【使命技·彰名】击杀2敌达成获摸2+战力+1。",
      "missionSkills": [
        "sj_zhangming"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "mission": {
        "key": "sj_zhangming",
        "label": "彰名",
        "succeedOnKills": 2,
        "failOnFallen": 10,
        "rewardDraw": 2,
        "rewardCombatBonus": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_zhouchu_chuhai",
        "gid": "sj_zhouchu",
        "label": "除害",
        "tip": "与敌拼点，赢则打击敌方1子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      88,
      56
    ]
  },
  {
    "def": {
      "id": "sj_028",
      "name": "吴景",
      "kingdom": "吴",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "合击",
        "流兵"
      ],
      "summary": "【牌桌适配：直接打击】〖合击〗：当一名角色使用仅指定唯一目标的【决斗】或红色【杀】结算结束后，你可以从手牌中对相同目标使用一张【杀】或【决斗】，你以此法使用非转化牌时，摸一张牌。 〖流兵〗：锁定技，你于出牌阶段内使…"
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_028_dmg",
        "gid": "sj_028",
        "label": "合击",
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
      "id": "sj_yanghu",
      "name": "羊祜",
      "kingdom": "群",
      "gender": "male",
      "pack": "始计",
      "handLimit": 6,
      "skillNames": [
        "明伐",
        "戎备"
      ],
      "summary": "【明伐】回合结束弃1或令敌方受制；【戎备】每回合摸1并叠防具韧性。"
    },
    "passive": {
      "drawBonus": 1,
      "defenseRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_yanghu_mingfa",
        "gid": "sj_yanghu",
        "label": "明伐",
        "tip": "从敌方夺取1张手牌并+1战力",
        "effect": {
          "kind": "steal_hand",
          "count": 1,
          "combatBonus": 1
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
      "id": "sj_sheng_taishici",
      "name": "神太史慈",
      "kingdom": "神",
      "gender": "male",
      "pack": "始计",
      "handLimit": 8,
      "skillNames": [
        "笃烈",
        "破围",
        "神著"
      ],
      "summary": "【使命技·破围】击杀3敌子达成使命获+2战力并摸3张；【神著】击杀额外+1杀且进攻+1！",
      "missionSkills": [
        "sj_powei"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "onEnemyKilled": {
        "bonusSha": true,
        "draw": 1,
        "addMarker": "围"
      },
      "mission": {
        "key": "sj_powei",
        "label": "破围",
        "succeedOnKills": 3,
        "failOnFallen": 10,
        "rewardDraw": 3,
        "rewardCombatBonus": 2
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_sj_sheng_taishici_shenzhu",
        "gid": "sj_sheng_taishici",
        "label": "神著",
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
      95,
      56
    ]
  },
  {
    "def": {
      "id": "mou_caocao",
      "name": "谋曹操",
      "kingdom": "魏",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "奸雄",
        "清正",
        "护驾"
      ],
      "summary": "【谋奸雄】棋损摸2并叠「治」；【清正】弃1牌令敌弃2牌并打击1子！",
      "lordSkills": [
        "护驾"
      ]
    },
    "passive": {
      "onPieceLost": {
        "draw": 2,
        "stealFromKiller": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_caocao_qingzheng",
        "gid": "mou_caocao",
        "label": "清正",
        "tip": "弃1牌令敌方弃置2张手牌并+1战力",
        "effect": {
          "kind": "discard_enemy",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      92,
      95
    ]
  },
  {
    "def": {
      "id": "mou_002",
      "name": "谋甄姬",
      "kingdom": "魏",
      "gender": "female",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "洛神",
        "倾国"
      ],
      "summary": "【牌桌适配：上限+2 / 黑牌当闪 / 洛神 / 支援队友】〖洛神〗：准备阶段，你可以选择一名角色，自其开始的X名其他角色依次展示一张手牌（X为存活角色数的一半，向上取整）：若为黑色，你获得之，然后本回合手牌上限+1；若为红色，其弃置之。 〖倾国〗：你…"
    },
    "passive": {
      "handLimitBonus": 2,
      "cardAsShan": "black",
      "onTurnStart": {
        "luoshen": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_002_sup",
        "gid": "mou_002",
        "label": "洛神",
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
      "id": "mou_003",
      "name": "谋刘备",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "仁德",
        "章武",
        "激将"
      ],
      "summary": "【牌桌适配：叠「仁望」 / 限定【章武·群攻】】〖仁德〗：出牌阶段开始时，你获得2枚“仁望”；出牌阶段，你可以将任意张牌交给一名本阶段未因此获得过牌的其他角色，然后你获得等量的“仁望”（你至多拥有8枚“仁望”）。每回合限一次，当你需要使用或…",
      "lordSkills": [
        "激将"
      ],
      "limitedSkills": [
        "mou_003_lim"
      ]
    },
    "passive": {
      "initMarkers": [
        {
          "key": "仁望",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_003_mk",
        "gid": "mou_003",
        "label": "仁德",
        "tip": "摸1张主牌并叠1枚「仁望」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "仁望",
          "count": 1,
          "alsoDraw": 1
        }
      },
      {
        "skillId": "exp_mou_003_lim",
        "gid": "mou_003",
        "label": "章武",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "mou_003_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "mou_sunquan",
      "name": "谋孙权",
      "kingdom": "吴",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "制衡",
        "救援"
      ],
      "summary": "【谋制衡】重铸全部手牌并额外多摸1张！2v2【救援】队友支援摸牌。",
      "lordSkills": [
        "救援"
      ]
    },
    "passive": {
      "handLimitBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_sunquan_zhiheng",
        "gid": "mou_sunquan",
        "label": "谋制衡",
        "tip": "重铸全部手牌并额外摸1张",
        "effect": {
          "kind": "recast_all_hand",
          "count": 1
        }
      }
    ],
    "benchScore": [
      96,
      62
    ]
  },
  {
    "def": {
      "id": "mou_005",
      "name": "谋大乔",
      "kingdom": "吴",
      "gender": "female",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "国色",
        "流离"
      ],
      "summary": "【牌桌适配：叠「流离」】〖国色〗：出牌阶段限一次，你可以选择一项：1.将一张方块牌当【乐不思蜀】使用；2.移动场上的一张【乐不思蜀】。 〖流离〗：当你成为其他角色使用【杀】的目标时，你可以弃置一张牌，将此【杀】转移给…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "流离",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_005_mk",
        "gid": "mou_005",
        "label": "国色",
        "tip": "摸1张主牌并叠1枚「流离」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "流离",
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
      "id": "mou_006",
      "name": "谋诸葛亮",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "火计",
        "看破",
        "观星",
        "空城"
      ],
      "summary": "【牌桌适配：战力+1 / 观星5张 / 使命【火计】 / 直接打击】〖火计〗：使命技，出牌阶段限一次，你可以选择一名其他角色，对其及与其同势力的其他角色各造成1点火焰伤害。 成功：准备阶段，若你本局游戏对其他角色造成过至少X点火焰伤害（X为游戏人数），你失去〖…",
      "missionSkills": [
        "mou_006_ms"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "onTurnStart": {
        "guanxing": 5
      },
      "initMarkers": [
        {
          "key": "谋",
          "count": 1
        }
      ],
      "onTurnEnd": {
        "addMarker": "谋"
      },
      "mission": {
        "key": "mou_006_ms",
        "label": "火计",
        "succeedOnMarker": {
          "key": "谋",
          "min": 3
        },
        "failOnFallen": 10,
        "rewardDraw": 2,
        "rewardRevive": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_006_dmg",
        "gid": "mou_006",
        "label": "火计",
        "tip": "弃1牌火焰打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "element": "fire"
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
      "id": "mou_007",
      "name": "谋荀彧",
      "kingdom": "魏",
      "gender": "male",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "驱虎",
        "节命"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 自损棋子爆发】〖驱虎〗：出牌阶段限一次，你可以与两名有牌的其他角色依次弃置至少一张牌，然后若有弃置牌唯一最多的其他角色，其对弃置牌最少的角色依次造成1点伤害，然后获得你弃置的牌；否则两名其他角色摸等量张牌。…"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_007_sac",
        "gid": "mou_007",
        "label": "驱虎",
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
      78
    ]
  },
  {
    "def": {
      "id": "mou_008",
      "name": "谋贾诩",
      "kingdom": "群",
      "gender": "male",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "完杀",
        "乱武",
        "帷幕"
      ],
      "summary": "【牌桌适配：锦囊/效果抗性 / 自损棋子爆发 / 限定【乱武·群攻】】〖完杀〗：你的回合内，只有你和处于濒死状态的角色才能使用【桃】。每轮限一次，当一名角色进入濒死状态时，你可以观看其手牌并展示其区域内的至多两张牌，然后其选择一项：1.将被展示的牌交给其他角色；…",
      "limitedSkills": [
        "mou_008_lim"
      ]
    },
    "passive": {
      "immunities": [
        "black_trick"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_008_sac",
        "gid": "mou_008",
        "label": "完杀",
        "tip": "自损1枚己方非军旗棋子（营内亦可）摸2张并+1战力",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      },
      {
        "skillId": "exp_mou_008_lim",
        "gid": "mou_008",
        "label": "乱武",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "mou_008_lim"
      }
    ],
    "benchScore": [
      72,
      72
    ]
  },
  {
    "def": {
      "id": "mou_009",
      "name": "谋张角",
      "kingdom": "群",
      "gender": "male",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "雷击",
        "鬼道",
        "黄天"
      ],
      "summary": "【牌桌适配：击杀摸牌 / 直接打击】〖雷击〗：出牌阶段，你可以弃4枚“道兵”，对一名其他角色造成1点雷电伤害。 〖鬼道〗：游戏开始时，你获得2枚“道兵”（“道兵”数量至多为8）。当一名角色受到属性伤害后，你获得2枚“道兵”。当你…",
      "lordSkills": [
        "黄天"
      ]
    },
    "passive": {
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_009_dmg",
        "gid": "mou_009",
        "label": "雷击",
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
      72,
      64
    ]
  },
  {
    "def": {
      "id": "mou_xuhuang",
      "name": "谋徐晃",
      "kingdom": "魏",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "断粮",
        "势迫"
      ],
      "summary": "【谋断粮】弃1黑牌贴【兵粮寸断】；【势迫】迫使敌方弃2张手牌。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_xuhuang_duanliang",
        "gid": "mou_xuhuang",
        "label": "谋断粮",
        "tip": "弃1黑牌贴【兵粮寸断】",
        "effect": {
          "kind": "attach_bingliang"
        },
        "cost": {
          "discardColor": "black"
        }
      },
      {
        "skillId": "exp_mou_xuhuang_shipo",
        "gid": "mou_xuhuang",
        "label": "势迫",
        "tip": "令敌方弃置2张手牌",
        "effect": {
          "kind": "discard_enemy",
          "count": 2
        }
      }
    ],
    "benchScore": [
      90,
      56
    ]
  },
  {
    "def": {
      "id": "mou_pangtong",
      "name": "谋庞统",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "连环",
        "涅槃"
      ],
      "summary": "【谋连环】弃1♣横置敌方并摸1；【限定技·谋涅槃】复活1子并摸3张。",
      "limitedSkills": [
        "mou_niepan"
      ]
    },
    "passive": {
      "onPlayCard": {
        "drawOnTrick": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_pangtong_lianhuan",
        "gid": "mou_pangtong",
        "label": "谋连环",
        "tip": "横置1名敌方并摸1张牌",
        "effect": {
          "kind": "chain_enemy",
          "alsoDraw": 1
        }
      },
      {
        "skillId": "exp_mou_pangtong_niepan",
        "gid": "mou_pangtong",
        "label": "谋涅槃",
        "tip": "限定技：复活1子并摸3张牌",
        "effect": {
          "kind": "revive_self",
          "alsoDraw": 3
        },
        "isLimited": true,
        "limitedKey": "mou_niepan"
      }
    ],
    "benchScore": [
      89,
      78
    ]
  },
  {
    "def": {
      "id": "mou_012",
      "name": "谋法正",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "眩惑",
        "恩怨"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖眩惑〗：出牌阶段限一次，你可以交给一名没有“眩”的其他角色一张牌并令其获得“眩”。有“眩”的角色于其摸牌阶段外获得牌后，你获得其一张手牌（每枚“眩”至多令你获得五张牌）。 〖恩怨〗：锁定技，…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_012_sac",
        "gid": "mou_012",
        "label": "眩惑",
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
      "id": "mou_013",
      "name": "谋甘宁",
      "kingdom": "吴",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "奇袭",
        "奋威"
      ],
      "summary": "【牌桌适配：支援队友 / 限定【奋威·群攻】】〖奇袭〗：出牌阶段限一次，你可以选择一张手牌，然后令一名其他角色声明一种此次未声明过的花色，若此牌的花色与其声明的花色：不同，其重复此流程；相同，你弃置你选择的手牌与其区域里的X-1张牌（X为…",
      "limitedSkills": [
        "mou_013_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_013_sup",
        "gid": "mou_013",
        "label": "奇袭",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_mou_013_lim",
        "gid": "mou_013",
        "label": "奋威",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "mou_013_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "mou_014",
      "name": "谋曹丕",
      "kingdom": "魏",
      "gender": "male",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "行殇",
        "放逐",
        "颂威"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 废除栏位】〖行殇〗：当一名角色死亡时，或当一名角色受到伤害后（每回合限一次），你获得2枚“颂”（“颂”数至多为9）。出牌阶段限两次，你可以选择一名角色，弃一定数量的“颂”并令其执行对应的操作： 2，复原…",
      "lordSkills": [
        "颂威"
      ]
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_014_ab",
        "gid": "mou_014",
        "label": "行殇",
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
      78
    ]
  },
  {
    "def": {
      "id": "mou_zhaoyun",
      "name": "谋赵云",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "龙胆",
        "积著"
      ],
      "summary": "【谋龙胆】杀闪互换；【积著】回合结束叠「著」，耗1「著」摸2并获+1免费杀。"
    },
    "passive": {
      "cardAsSha": "shan",
      "cardAsShan": "sha",
      "onTurnEnd": {
        "addMarker": "著"
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_zhaoyun_jizhu",
        "gid": "mou_zhaoyun",
        "label": "积著",
        "tip": "耗1枚「著」摸2张并获+1免费杀",
        "effect": {
          "kind": "draw",
          "count": 2,
          "shas": 1
        },
        "cost": {
          "consumeMarker": {
            "key": "著",
            "count": 1
          }
        }
      }
    ],
    "benchScore": [
      89,
      86
    ]
  },
  {
    "def": {
      "id": "mou_016",
      "name": "谋小乔",
      "kingdom": "吴",
      "gender": "female",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "天香",
        "红颜"
      ],
      "summary": "【牌桌适配：支援队友】〖天香〗：当你受到伤害时，你可以展示两张手牌，令一名其他角色选择并获得其中一张牌，若其获得的牌花色为：红桃，将此伤害转移给其；非红桃，其本回合不能使用同类别的手牌。 〖红颜〗：锁定技，你的黑桃…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_016_sup",
        "gid": "mou_016",
        "label": "天香",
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
      "id": "mou_017",
      "name": "谋杨婉",
      "kingdom": "群",
      "gender": "female",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "瞑眩",
        "陷仇"
      ],
      "summary": "【牌桌适配：复活棋子】〖瞑眩〗：锁定技，出牌阶段开始时，你展示至多X张花色各不相同的手牌（X为没有“瞑眩”的其他角色数），从你下家开始没有“瞑眩”的其他角色依次选择其中一张牌获得，然后选择一项：1.对你使用一张【杀…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_017_rev",
        "gid": "mou_017",
        "label": "瞑眩",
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
      "id": "mou_018",
      "name": "谋夏侯惇",
      "kingdom": "魏",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "刚烈",
        "清俭"
      ],
      "summary": "【牌桌适配：直接打击】〖刚烈〗：出牌阶段限一次，你可以选择任意名本局游戏中对你造成过伤害的角色，对其各造成2点伤害（每局游戏每名角色限一次）。 〖清俭〗：锁定技，当牌非因使用而进入弃牌堆后，若你的“清俭”牌数小于3…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_018_dmg",
        "gid": "mou_018",
        "label": "刚烈",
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
      "id": "mou_jiangwei",
      "name": "谋姜维",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "挑衅",
        "志继",
        "北伐"
      ],
      "summary": "【谋挑衅】弃敌1牌；【觉醒·志继】手牌空觉醒摸3；【北伐】获得+1免费杀并战力+1。",
      "awakeningSkills": [
        "mou_zhiji"
      ]
    },
    "passive": {
      "onTurnStart": {
        "awake": {
          "key": "mou_zhiji",
          "label": "谋志继",
          "handEmpty": true,
          "drawOnAwake": 3
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_jiangwei_beifa",
        "gid": "mou_jiangwei",
        "label": "北伐",
        "tip": "弃敌1牌并获+1免费杀与+1战力",
        "effect": {
          "kind": "discard_enemy",
          "count": 1,
          "shas": 1,
          "combatBonus": 1
        }
      }
    ],
    "benchScore": [
      90,
      62
    ]
  },
  {
    "def": {
      "id": "mou_020",
      "name": "谋孟获",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "祸首",
        "再起"
      ],
      "summary": "【牌桌适配：锦囊/效果抗性 / 南蛮】〖祸首〗：锁定技，【南蛮入侵】对你无效；当其他角色使用【南蛮入侵】指定目标后，你代替其成为此牌的伤害来源；出牌阶段结束时，你须弃置所有手牌，视为使用一张【南蛮入侵】。 〖再起〗：弃牌阶段结束时…"
    },
    "passive": {
      "immunities": [
        "nanman"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_020_nm",
        "gid": "mou_020",
        "label": "祸首",
        "tip": "弃2牌视为【南蛮入侵】",
        "effect": {
          "kind": "nanman_trick"
        },
        "cost": {
          "discardCount": 2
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
      "id": "mou_021",
      "name": "谋孙尚香",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "结姻",
        "良助",
        "枭姬"
      ],
      "summary": "【牌桌适配：失装摸牌 / 复活棋子】〖结姻〗：锁定技，出牌阶段开始时，你令一名手牌数不大于你的角色选择一项：1.若其有手牌，交给你两张手牌（不足则全给），然后其获得1点护甲；2.你回复1点体力并获得所有“妆”，然后减1点体力上限…"
    },
    "passive": {
      "onEquipLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_021_rev",
        "gid": "mou_021",
        "label": "结姻",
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
      "id": "mou_022",
      "name": "谋袁绍",
      "kingdom": "群",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "乱击",
        "血裔"
      ],
      "summary": "【牌桌适配：上限+2 / 支援队友】〖乱击〗：出牌阶段限一次，你可以将两张手牌当【万箭齐发】使用。当手牌数大于你的其他角色打出【闪】响应你使用的【万箭齐发】时，若你的手牌数小于体力值，你摸一张牌。 〖血裔〗：主公技，锁定技，你的…",
      "lordSkills": [
        "血裔"
      ]
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_022_sup",
        "gid": "mou_022",
        "label": "乱击",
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
      "id": "mou_guanyu",
      "name": "谋关羽",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "武圣",
        "义绝"
      ],
      "summary": "【谋武圣】红牌当杀且进攻+1；【谋义绝】与敌拼点赢则打击1子并封印主动技。"
    },
    "passive": {
      "cardAsSha": "red",
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_guanyu_yijue",
        "gid": "mou_guanyu",
        "label": "谋义绝",
        "tip": "与敌拼点，赢则打击敌方1子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      92,
      54
    ]
  },
  {
    "def": {
      "id": "mou_024",
      "name": "谋公孙瓒",
      "kingdom": "群",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "义从",
        "趫猛"
      ],
      "summary": "【牌桌适配：距折战力+1 / 防距折+1 / 击杀摸牌 / 直接打击】〖义从〗：每轮开始时，你可以选择一项：1.直至本轮结束，你计算与其他角色的距离-1，然后你亮出牌堆顶的四张牌并将其中的所有【杀】置于武将牌上，称为“扈”；2.直至本轮结束，其他角色计算与你的距…"
    },
    "passive": {
      "attackRankBonus": 1,
      "defenseRankBonus": 1,
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_024_dmg",
        "gid": "mou_024",
        "label": "义从",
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
      "id": "mou_lvbu",
      "name": "谋吕布",
      "kingdom": "群",
      "gender": "male",
      "pack": "谋",
      "handLimit": 8,
      "skillNames": [
        "无双",
        "利驭"
      ],
      "summary": "【谋无双】杀/决斗双响应；【利驭】进攻战力+2，弃1牌可发动决斗并夺牌。"
    },
    "passive": {
      "wushuang": true,
      "attackRankBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_lvbu_liyu",
        "gid": "mou_lvbu",
        "label": "利驭",
        "tip": "弃1牌从敌方夺取1张手牌并+1免费杀",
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
      96,
      58
    ]
  },
  {
    "def": {
      "id": "mou_026",
      "name": "谋黄月英",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "集智",
        "奇才"
      ],
      "summary": "【牌桌适配：上限+2 / 锦囊摸牌 / 支援队友】〖集智〗：锁定技，当你使用非转化的普通锦囊牌时，你摸一张牌，然后你本回合手牌上限+1。 〖奇才〗：你使用锦囊牌无距离限制。出牌阶段限一次，你可以展示并交给其他角色一张装备牌，然后其选择一项：1…"
    },
    "passive": {
      "handLimitBonus": 2,
      "onPlayCard": {
        "drawOnTrick": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_026_sup",
        "gid": "mou_026",
        "label": "集智",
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
      "id": "mou_027",
      "name": "谋陆逊",
      "kingdom": "吴",
      "gender": "male",
      "pack": "谋",
      "handLimit": 6,
      "skillNames": [
        "谦逊",
        "连营"
      ],
      "summary": "【牌桌适配：观星5张 / 支援队友】〖谦逊〗：当一张锦囊牌对你生效时，若此牌名未记录且你不是使用者，你记录之，然后可以将至多X张牌置于武将牌上（X为此技能记录的牌名数且至多为5）；若如此做，此回合结束时，你获得武将牌上的所有牌。…"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mou_027_sup",
        "gid": "mou_027",
        "label": "谦逊",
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
      "id": "shi_001",
      "name": "势陈震",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "势",
      "handLimit": 6,
      "skillNames": [
        "睦约",
        "察异"
      ],
      "summary": "【牌桌适配：支援队友】〖睦约〗：出牌阶段限一次，你可以弃置一张牌并声明一张基本牌或普通锦囊牌，然后令一名角色从额外牌堆中获得此牌。若你弃置的牌与此牌牌名相同，你摸一张牌。 〖察异〗：结束阶段，你可以令一名其他角色选…"
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_001_sup",
        "gid": "shi_001",
        "label": "睦约",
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
      "id": "shi_zhonghui",
      "name": "势钟会",
      "kingdom": "魏",
      "gender": "male",
      "pack": "势",
      "handLimit": 8,
      "skillNames": [
        "肆恣",
        "挟志",
        "迂难",
        "克昌"
      ],
      "summary": "【肆恣】强攻叠「志」；【使命技·克昌】积3枚「志」觉醒摸3并获战力+2。",
      "missionSkills": [
        "shi_kechang"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "onEnemyKilled": {
        "addMarker": "志"
      },
      "mission": {
        "key": "shi_kechang",
        "label": "克昌",
        "succeedOnMarker": {
          "key": "志",
          "min": 3
        },
        "failOnFallen": 10,
        "rewardDraw": 3,
        "rewardCombatBonus": 2
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_zhonghui_sizi",
        "gid": "shi_zhonghui",
        "label": "肆恣",
        "tip": "自损1子摸2张、叠「志」并+1免费杀",
        "effect": {
          "kind": "add_marker",
          "markerKey": "志",
          "count": 1,
          "alsoDraw": 2,
          "shas": 1
        },
        "cost": {
          "sacrificePieces": 1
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
      "id": "shi_003",
      "name": "庞羲",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "势",
      "handLimit": 6,
      "skillNames": [
        "蓄业",
        "匡襄"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 换牌】〖蓄业〗：每回合限一次，当手牌数全场最小的角色受到伤害后，你可以令其摸两张牌，然后若其手牌数全场最大，你将其区域里的一张牌置于牌堆顶。 〖匡襄〗：出牌阶段限一次，你可以与一名手牌数不大于你的其…"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_003_swp",
        "gid": "shi_003",
        "label": "蓄业",
        "tip": "弃1牌与敌方互换手牌",
        "effect": {
          "kind": "swap_hands"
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
      "id": "shi_xinxianying",
      "name": "势辛宪英",
      "kingdom": "魏",
      "gender": "female",
      "pack": "势",
      "handLimit": 6,
      "skillNames": [
        "诫节",
        "清识"
      ],
      "summary": "【清识】手牌上限+2；【诫节】回合开始观星并支持红牌当桃救危。"
    },
    "passive": {
      "handLimitBonus": 2,
      "cardAsPeach": "heart",
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_xinxianying_jiejie",
        "gid": "shi_xinxianying",
        "label": "诫节",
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
      80,
      86
    ]
  },
  {
    "def": {
      "id": "shi_005",
      "name": "势娄圭",
      "kingdom": "魏",
      "gender": "male",
      "pack": "势",
      "handLimit": 6,
      "skillNames": [
        "灌沙",
        "急御"
      ],
      "summary": "【牌桌适配：上限+2 / 整备进军 / 限定【灌沙·群攻】】〖灌沙〗：限定技，出牌阶段结束时，你可以将所有牌洗入牌堆，然后从额外牌堆中获得牌名不同的基本牌各一张且本回合手牌上限+4。 〖急御〗：出牌阶段限一次，你可以弃置一张手牌，然后随机从额外牌堆中获…",
      "limitedSkills": [
        "shi_005_lim"
      ]
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_005_cmd",
        "gid": "shi_005",
        "label": "灌沙",
        "tip": "弃1牌获得+1移动与+1免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_shi_005_lim",
        "gid": "shi_005",
        "label": "灌沙",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "shi_005_lim"
      }
    ],
    "benchScore": [
      72,
      70
    ]
  },
  {
    "def": {
      "id": "shi_006",
      "name": "孙韶",
      "kingdom": "吴",
      "gender": "male",
      "pack": "势",
      "handLimit": 8,
      "skillNames": [
        "敢决",
        "筑墼"
      ],
      "summary": "【牌桌适配：复活棋子】〖敢决〗：出牌阶段限一次，你可以将装备区里的一张牌当无距离和次数限制且不计入次数的【杀】使用，除非目标角色展示手牌且其中有与此【杀】花色相同的牌，否则其不能响应此【杀】。 〖筑墼〗：出牌阶段结…"
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_006_rev",
        "gid": "shi_006",
        "label": "敢决",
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
      "id": "shi_yuji",
      "name": "势于吉",
      "kingdom": "群",
      "gender": "male",
      "pack": "势",
      "handLimit": 6,
      "skillNames": [
        "符济",
        "道转"
      ],
      "summary": "【道转】转换技（阳：摸2张并叠「符」 / 阴：打击敌方1子并耗弃1敌牌）。",
      "conversionSkills": [
        "shi_daozhuan"
      ]
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_yuji_daozhuan",
        "gid": "shi_yuji",
        "label": "道转",
        "tip": "转换技：阳摸2张；阴雷电打击敌方1子",
        "effect": {
          "kind": "convert_yang_yin",
          "yangEffect": {
            "kind": "draw",
            "count": 2
          },
          "yinEffect": {
            "kind": "damage_enemy",
            "count": 1,
            "element": "thunder"
          }
        },
        "isConversion": true,
        "conversionKey": "shi_daozhuan"
      }
    ],
    "benchScore": [
      86,
      78
    ]
  },
  {
    "def": {
      "id": "shi_008",
      "name": "杨弘",
      "kingdom": "群",
      "gender": "male",
      "pack": "势",
      "handLimit": 6,
      "skillNames": [
        "间计",
        "远谟"
      ],
      "summary": "【牌桌适配：拼点】〖间计〗：出牌阶段限一次，你可以摸一张牌并将两张手牌暗置于两名角色的武将牌上，然后令这些角色拼点（此次拼点中这些角色可以改为用其武将牌上的牌拼点），赢的角色视为对没赢的角色使用一张【杀】。然后…"
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_008_pd",
        "gid": "shi_008",
        "label": "间计",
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
      "id": "shi_dengai",
      "name": "势邓艾",
      "kingdom": "魏",
      "gender": "male",
      "pack": "势",
      "handLimit": 8,
      "skillNames": [
        "屯田",
        "凿险",
        "急袭"
      ],
      "summary": "【势屯田】回合外失牌/棋损叠「田」；【急袭】耗1「田」视为【顺手牵羊】。",
      "awakeningSkills": [
        "shi_zaoxian"
      ]
    },
    "passive": {
      "initMarkers": [
        {
          "key": "田",
          "count": 1
        }
      ],
      "onPieceLost": {
        "addMarker": "田",
        "draw": 1
      },
      "onTurnStart": {
        "awake": {
          "key": "shi_zaoxian",
          "label": "势凿险",
          "markerKey": "田",
          "markerMin": 3,
          "drawOnAwake": 2
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_shi_dengai_jixi",
        "gid": "shi_dengai",
        "label": "势急袭",
        "tip": "耗1枚「田」视为【顺手牵羊】",
        "effect": {
          "kind": "snatch_trick"
        },
        "cost": {
          "consumeMarker": {
            "key": "田",
            "count": 1
          }
        }
      }
    ],
    "benchScore": [
      88,
      84
    ]
  },
  {
    "def": {
      "id": "fy_001",
      "name": "王朗",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "鼓舌",
        "激词"
      ],
      "summary": "【牌桌适配：拼点】〖鼓舌〗：出牌阶段限一次，你可以与一名角色拼点，拼点赢的角色摸一张牌，然后唯一拼点没赢的角色可以与对方重复此流程。 〖激词〗：当你亮出拼点牌时，你可以失去1点体力，令你的拼点牌点数视为K。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_001_pd",
        "gid": "fy_001",
        "label": "鼓舌",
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
      "id": "fy_wangyuanji",
      "name": "王元姬",
      "kingdom": "魏",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "谦冲",
        "尚俭"
      ],
      "summary": "【谦冲】免疫延时锦囊；【尚俭】回合结束摸1并手牌上限+2。"
    },
    "passive": {
      "immunities": [
        "delay"
      ],
      "onTurnEnd": {
        "draw": 1
      },
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_wangyuanji_qianchong",
        "gid": "fy_wangyuanji",
        "label": "谦冲",
        "tip": "清除自身1张延时锦囊或摸1张",
        "effect": {
          "kind": "draw",
          "count": 1
        }
      }
    ],
    "benchScore": [
      84,
      88
    ]
  },
  {
    "def": {
      "id": "fy_simashi",
      "name": "司马师",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "败移",
        "景略",
        "昭然"
      ],
      "summary": "【败移】强控换牌；【景略】废除1装备栏打击敌方1子并摸2张！"
    },
    "passive": {
      "onEnemyKilled": {
        "draw": 1,
        "bonusSha": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_simashi_jinglue",
        "gid": "fy_simashi",
        "label": "景略",
        "tip": "弃1牌打击敌方1子并封锁主动技",
        "effect": {
          "kind": "silence_enemy",
          "alsoDraw": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      90,
      68
    ]
  },
  {
    "def": {
      "id": "fy_004",
      "name": "关兴",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "武佑",
        "武圣"
      ],
      "summary": "【牌桌适配：红牌当杀 / 拼点】〖武佑〗：出牌阶段限一次，你可以与一名角色拼点：若你没赢，你本回合视为拥有〖武圣〗；拼点赢的角色视为对没赢的角色使用一张【决斗】。 〖武圣〗：你可以将一张红色牌当【杀】使用或打出。"
    },
    "passive": {
      "cardAsSha": "red"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_004_pd",
        "gid": "fy_004",
        "label": "武佑",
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
      "id": "fy_005",
      "name": "刘晔",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "破橹",
        "筹略"
      ],
      "summary": "【牌桌适配：直接打击】〖破橹〗：当你造成或受到伤害后，你可以弃置受伤角色装备区里的一张牌，若其为你，你摸一张牌。 〖筹略〗：出牌阶段限一次，你可以交给其他角色一张手牌，然后其可以展示并交给你一张装备牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_005_dmg",
        "gid": "fy_005",
        "label": "破橹",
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
      "id": "fy_006",
      "name": "张苞",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "角逐",
        "承继"
      ],
      "summary": "【牌桌适配：直接打击】〖角逐〗：锁定技，当你造成/受到伤害后，你本回合使用牌无次数限制/视为对伤害来源使用一张【决斗】。 〖承继〗：你可以将两张颜色不同的牌当【杀】使用或打出。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_006_dmg",
        "gid": "fy_006",
        "label": "角逐",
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
      "id": "fy_007",
      "name": "关索",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "征南"
      ],
      "summary": "【牌桌适配：红牌当杀 / 整备进军】〖征南〗：准备阶段，你可以将一张红色手牌当【杀】使用，若你因此杀死了角色，你摸两张牌。"
    },
    "passive": {
      "cardAsSha": "red"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_007_cmd",
        "gid": "fy_007",
        "label": "征南",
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
      "id": "fy_008",
      "name": "吕范",
      "kingdom": "吴",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "调度",
        "典财"
      ],
      "summary": "【牌桌适配：支援队友】〖调度〗：准备阶段，你可以将一名角色装备区里的一张牌移动至另一名其他角色的装备区，然后第一名角色摸一张牌。 〖典财〗：锁定技，当一名角色失去其装备区里的最后一张牌后，你摸一张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_008_sup",
        "gid": "fy_008",
        "label": "调度",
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
      "id": "fy_009",
      "name": "孙翊",
      "kingdom": "吴",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "躁厉"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖躁厉〗：锁定技，准备阶段，你弃置所有手牌或所有装备区里的牌，然后摸X张牌并失去1点体力（X为你弃置牌数与已损失的体力值之和）。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_009_sac",
        "gid": "fy_009",
        "label": "躁厉",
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
      "id": "fy_liuzan",
      "name": "留赞",
      "kingdom": "吴",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "奋音"
      ],
      "summary": "【奋音】出牌连贯爆发！每回合+1摸牌与+1免费杀，出锦囊额外摸1张。"
    },
    "passive": {
      "drawBonus": 1,
      "onPlayCard": {
        "drawOnTrick": true
      },
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_liuzan_fenyin",
        "gid": "fy_liuzan",
        "label": "奋音",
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
      93,
      52
    ]
  },
  {
    "def": {
      "id": "fy_011",
      "name": "纪灵",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "双刃"
      ],
      "summary": "【牌桌适配：拼点】〖双刃〗：出牌阶段开始时，你可以与一名角色拼点，若你：赢，你可以视为对与其距离1以内的至多两名角色各使用一张【杀】；没赢，你本回合不能使用【杀】。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_011_pd",
        "gid": "fy_011",
        "label": "双刃",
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
      "id": "fy_chengyu",
      "name": "程昱",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "设伏",
        "贲育"
      ],
      "summary": "【设伏】叠「伏」控场；【贲育】己方棋损摸2张并反击！"
    },
    "passive": {
      "onPieceLost": {
        "draw": 2,
        "judgePunish": true
      },
      "initMarkers": [
        {
          "key": "伏",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_chengyu_shefu",
        "gid": "fy_chengyu",
        "label": "设伏",
        "tip": "弃1牌打击敌方1子并叠「伏」",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "markerKey": "伏"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      84,
      88
    ]
  },
  {
    "def": {
      "id": "fy_013",
      "name": "蒋干",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "盗书",
        "戴罪"
      ],
      "summary": "【牌桌适配：整备进军】〖盗书〗：每轮限一次，一名角色的准备阶段，你可以展示其以外的角色一张手牌并令其获得之，然后你与其本回合不能使用与之花色相同的手牌。 〖戴罪〗：锁定技，当你受到伤害后，〖盗书〗视为未发动过。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_013_cmd",
        "gid": "fy_013",
        "label": "盗书",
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
      "id": "fy_014",
      "name": "费祎",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "调和",
        "谦素"
      ],
      "summary": "【牌桌适配：整备进军】〖调和〗：出牌阶段限一次，你可以弃置场上一张武器牌和一张防具牌（不能为同一名角色的牌）。 〖谦素〗：当你成为锦囊牌的目标后，若你的装备区里没有牌，你可以摸一张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_014_cmd",
        "gid": "fy_014",
        "label": "调和",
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
      "id": "fy_015",
      "name": "张翼",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "执义"
      ],
      "summary": "【牌桌适配：整备进军】〖执义〗：锁定技，每回合结束时，若你本回合使用过【杀】，你选择一项：1.视为使用一张【杀】；2.摸一张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_015_cmd",
        "gid": "fy_015",
        "label": "执义",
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
      "id": "fy_016",
      "name": "邓芝",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "急盟",
        "和合"
      ],
      "summary": "【牌桌适配：支援队友】〖急盟〗：准备阶段，你可以交给一名角色至少一张牌，然后其交给你至少一张牌。 〖和合〗：摸牌阶段结束时，你可以令至多两名手牌数与你相等的其他角色各摸一张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_016_sup",
        "gid": "fy_016",
        "label": "急盟",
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
      "id": "fy_sunhao",
      "name": "孙皓",
      "kingdom": "吴",
      "gender": "male",
      "pack": "封印",
      "handLimit": 10,
      "skillNames": [
        "残蚀",
        "仇海",
        "归命"
      ],
      "summary": "【残蚀】每回合大摸牌（代价为出杀/锦囊自损谨慎）；【仇海】进攻战力+1。",
      "lordSkills": [
        "归命"
      ]
    },
    "passive": {
      "drawBonus": 2,
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_sunhao_canshi",
        "gid": "fy_sunhao",
        "label": "残蚀",
        "tip": "自损1子摸3张并获+1免费杀",
        "effect": {
          "kind": "draw",
          "count": 3,
          "shas": 1
        },
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      88,
      48
    ]
  },
  {
    "def": {
      "id": "fy_018",
      "name": "马腾",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "马术",
        "雄异",
        "游骑"
      ],
      "summary": "【牌桌适配：距折战力+1 / 支援队友 / 限定【雄异·群攻】】〖马术〗：锁定技，你计算与其他角色的距离-1。 〖雄异〗：限定技，出牌阶段，你可以令任意名角色依次可以使用一张不能被响应的【杀】，然后这些角色重复此流程直至有角色不使用。 〖游骑〗：主公技，准…",
      "lordSkills": [
        "游骑"
      ],
      "limitedSkills": [
        "fy_018_lim"
      ]
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_018_sup",
        "gid": "fy_018",
        "label": "马术",
        "tip": "弃1牌令己方/队友摸2张主牌",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_fy_018_lim",
        "gid": "fy_018",
        "label": "雄异",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "fy_018_lim"
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "mo_lvlingqi",
      "name": "吕玲绮",
      "kingdom": "群",
      "gender": "female",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "嫁衣",
        "绝情",
        "饲骨"
      ],
      "summary": "【绝情】进攻+2且无双；【饲骨】击杀敌子额外摸1牌并叠「骨」。"
    },
    "passive": {
      "wushuang": true,
      "attackRankBonus": 2,
      "onEnemyKilled": {
        "draw": 1,
        "addMarker": "骨"
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_lvlingqi_sigu",
        "gid": "mo_lvlingqi",
        "label": "饲骨",
        "tip": "耗1枚「骨」复活1枚己方棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "consumeMarker": {
            "key": "骨",
            "count": 1
          }
        }
      }
    ],
    "benchScore": [
      92,
      58
    ]
  },
  {
    "def": {
      "id": "fy_020",
      "name": "樊玉凤",
      "kingdom": "群",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "把盏",
        "醮影"
      ],
      "summary": "【牌桌适配：战力+1 / 支援队友】〖把盏〗：出牌阶段限两次，你可以将一张手牌展示并交给一名男性角色，然后其可以将一张类别不同的手牌展示并交给你。 〖醮影〗：锁定技，你的回合内：手牌数大于你本回合开始时的其他角色不能使用红色手牌…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_020_sup",
        "gid": "fy_020",
        "label": "把盏",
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
      "id": "fy_jiakui",
      "name": "贾逵",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "忠佐",
        "挽澜"
      ],
      "summary": "【忠佐】进攻+1并获额外移动；【挽澜】每回合限1次弃1牌复活己方1子！",
      "limitedSkills": [
        "fy_wanlan"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "onTurnStart": {
        "extraMove": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_jiakui_wanlan",
        "gid": "fy_jiakui",
        "label": "挽澜",
        "tip": "限定技：复活1枚己方棋子并摸2张",
        "effect": {
          "kind": "revive_self",
          "alsoDraw": 2
        },
        "isLimited": true,
        "limitedKey": "fy_wanlan"
      }
    ],
    "benchScore": [
      88,
      70
    ]
  },
  {
    "def": {
      "id": "fy_022",
      "name": "董允",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "秉正",
        "笃良"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 自损棋子爆发】〖秉正〗：结束阶段，你可以令一名角色弃置一张牌，然后若其手牌数不等于体力值，你失去1点体力。 〖笃良〗：当你受到伤害后，你可以摸一张牌，然后若你的手牌数等于体力值，你回复1点体力。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_022_sac",
        "gid": "fy_022",
        "label": "秉正",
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
      78
    ]
  },
  {
    "def": {
      "id": "fy_baosanniang",
      "name": "鲍三娘",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "武娘",
        "许身",
        "镇南"
      ],
      "summary": "【武娘】进攻战力+1；【镇南】锦囊生效时额外打击敌方1子。"
    },
    "passive": {
      "attackRankBonus": 1,
      "onPlayCard": {
        "disruptEnemyOnTrick": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_baosanniang_wuniang",
        "gid": "fy_baosanniang",
        "label": "武娘",
        "tip": "从敌方夺取1张手牌并+1免费杀",
        "effect": {
          "kind": "steal_hand",
          "count": 1,
          "shas": 1
        }
      }
    ],
    "benchScore": [
      85,
      58
    ]
  },
  {
    "def": {
      "id": "fy_024",
      "name": "孟达",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "逐安"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 整备进军】〖逐安〗：锁定技，当你每回合首次受到伤害后，你摸三张牌，然后伤害来源获得你一张牌。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_024_cmd",
        "gid": "fy_024",
        "label": "逐安",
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
      78
    ]
  },
  {
    "def": {
      "id": "fy_025",
      "name": "周鲂",
      "kingdom": "吴",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "七笺",
        "诱敌"
      ],
      "summary": "【牌桌适配：整备进军】〖七笺〗：准备阶段，你可以令两名手牌数之和为7的角色依次选择一项：1.弃置对方一张牌；2.令对方摸一张牌。 〖诱敌〗：结束阶段，你可以将一张红色牌当【顺手牵羊】使用。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_025_cmd",
        "gid": "fy_025",
        "label": "七笺",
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
      "id": "fy_tianfeng",
      "name": "田丰",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "死谏",
        "随势"
      ],
      "summary": "【死谏】手牌空时令敌弃1牌；【随势】棋损联动摸牌。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      },
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_tianfeng_sijian",
        "gid": "fy_tianfeng",
        "label": "死谏",
        "tip": "弃1牌令敌方弃2张手牌",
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
      84
    ]
  },
  {
    "def": {
      "id": "fy_majun",
      "name": "马钧",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "精械",
        "巧思"
      ],
      "summary": "【巧思】每回合强化装备并摸2张主牌；【精械】出装备额外摸1且防守战力+1。"
    },
    "passive": {
      "onPlayCard": {
        "drawOnEquip": true
      },
      "defenseRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_majun_qiaosi",
        "gid": "fy_majun",
        "label": "巧思",
        "tip": "重铸全部手牌并额外摸2张",
        "effect": {
          "kind": "recast_all_hand",
          "count": 2
        }
      }
    ],
    "benchScore": [
      93,
      76
    ]
  },
  {
    "def": {
      "id": "fy_028",
      "name": "张奋",
      "kingdom": "吴",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "望橹"
      ],
      "summary": "【牌桌适配：整备进军】〖望橹〗：出牌阶段限一次，你可以弃置场上的一张装备牌，若此牌为武器牌，失去牌的角色摸X张牌（X为此武将牌的攻击范围）。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_028_cmd",
        "gid": "fy_028",
        "label": "望橹",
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
      "id": "fy_simahui",
      "name": "司马徽",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "荐杰",
        "称好",
        "隐士"
      ],
      "summary": "【隐士】免疫黑色锦囊；【称好】己方棋损摸2；【荐杰】令己方/队友摸2并+1杀。"
    },
    "passive": {
      "immunities": [
        "black_trick"
      ],
      "onPieceLost": {
        "draw": 2
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_simahui_jianjie",
        "gid": "fy_simahui",
        "label": "荐杰",
        "tip": "令己方/队友摸2张主牌并+1免费杀",
        "effect": {
          "kind": "give_ally_draw",
          "draw": 2,
          "shas": 1
        }
      }
    ],
    "benchScore": [
      88,
      92
    ]
  },
  {
    "def": {
      "id": "fy_miheng",
      "name": "祢衡",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "狂才",
        "舌剑"
      ],
      "summary": "【狂才】极致爆发！进攻战力+1且每回合可额外+2免费杀；【舌剑】弃1牌拆敌1牌。"
    },
    "passive": {
      "attackRankBonus": 1,
      "drawBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_miheng_kuangcai",
        "gid": "fy_miheng",
        "label": "狂才",
        "tip": "弃1牌获得+1移动与+2免费杀",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 2
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_fy_miheng_shejian",
        "gid": "fy_miheng",
        "label": "舌剑",
        "tip": "弃1牌视为【过河拆桥】",
        "effect": {
          "kind": "dismantle_trick"
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      94,
      48
    ]
  },
  {
    "def": {
      "id": "fy_zhengxuan",
      "name": "郑玄",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "整经"
      ],
      "summary": "【整经】经学大师：回合开始观星5张并额外摸1张主牌。"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      },
      "drawBonus": 1,
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_zhengxuan_zhengjing",
        "gid": "fy_zhengxuan",
        "label": "整经",
        "tip": "重铸全部手牌并额外摸1张",
        "effect": {
          "kind": "recast_all_hand",
          "count": 1
        }
      }
    ],
    "benchScore": [
      90,
      74
    ]
  },
  {
    "def": {
      "id": "fy_032",
      "name": "清河公主",
      "kingdom": "魏",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "谮构",
        "诽离"
      ],
      "summary": "【牌桌适配：支援队友】〖谮构〗：出牌阶段限一次，你可以观看一名其他角色的手牌并展示其中两张牌，然后除非你视为使用一张与展示牌牌名均不同的基本牌（无次数限制），否则其摸一张牌。 〖诽离〗：当你受到伤害时，你可以弃置两…"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_032_sup",
        "gid": "fy_032",
        "label": "谮构",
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
      "id": "fy_033",
      "name": "黄舞蝶",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "双锐"
      ],
      "summary": "【牌桌适配：整备进军】〖双锐〗：准备阶段，你可以将任意张手牌当一张【杀】使用，若目标角色手牌数与你相同，此【杀】不能被响应。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_033_cmd",
        "gid": "fy_033",
        "label": "双锐",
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
      "id": "fy_wenyuan",
      "name": "文鸳",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "勇毅",
        "突围"
      ],
      "summary": "【突围】锐不可当！进攻战力+2，弃1牌发动强袭打击敌子。"
    },
    "passive": {
      "attackRankBonus": 2,
      "onEnemyKilled": {
        "bonusSha": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_wenyuan_tuwei",
        "gid": "fy_wenyuan",
        "label": "突围",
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
      92,
      50
    ]
  },
  {
    "def": {
      "id": "fy_035",
      "name": "曹熊",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "无为",
        "羸弱"
      ],
      "summary": "【牌桌适配：支援队友】〖无为〗：当你受到伤害后，你可以将一张装备牌置入一名角色的装备区，然后你弃置其X张牌（X为其因此增加的攻击范围）。 〖羸弱〗：结束阶段，你可以获得一名其他角色装备区里的一张牌，然后其可以视为对…"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_035_sup",
        "gid": "fy_035",
        "label": "无为",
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
      "id": "fy_036",
      "name": "毛皇后",
      "kingdom": "魏",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "得宠",
        "荫族"
      ],
      "summary": "【牌桌适配：直接打击】〖得宠〗：其他角色的准备阶段，你可以交给其至少一张牌，然后其弃牌阶段开始时，若其手牌数不小于体力值，你可以对其造成1点伤害。 〖荫族〗：锁定技，手牌数大于/不大于体力值的角色攻击范围+1/-1…"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_036_dmg",
        "gid": "fy_036",
        "label": "得宠",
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
      "id": "fy_037",
      "name": "庞林",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "驻营",
        "忠事"
      ],
      "summary": "【牌桌适配：战力+1 / 铁索横置】〖驻营〗：当其他角色受到普通伤害时，若其未横置，你可以令其横置。 〖忠事〗：锁定技，当你对其他角色造成伤害时，若{你横置且其未横置}或{你未横置且其横置}，此伤害+1。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_037_chn",
        "gid": "fy_037",
        "label": "驻营",
        "tip": "横置敌方并摸1张牌",
        "effect": {
          "kind": "chain_enemy",
          "alsoDraw": 1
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
      "id": "fy_038",
      "name": "黄崇",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "据险",
        "励军"
      ],
      "summary": "【牌桌适配：支援队友】〖据险〗：锁定技，当其他角色获得你的牌时，你防止之。 〖励军〗：准备阶段，你可以展示至多X名角色的各一张手牌（X为你的体力值），然后这些角色依次选择一项：1.使用之；2.弃置之。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_038_sup",
        "gid": "fy_038",
        "label": "据险",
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
      "id": "fy_039",
      "name": "张媱",
      "kingdom": "吴",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "怜容",
        "怨灼"
      ],
      "summary": "【牌桌适配：支援队友】〖怜容〗：当其他角色的红桃牌因弃置进入弃牌堆后，你可以获得之。 〖怨灼〗：出牌阶段限一次，你可以弃置一名其他角色的一张牌，然后其视为对你使用一张【火攻】。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_039_sup",
        "gid": "fy_039",
        "label": "怜容",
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
      "id": "fy_040",
      "name": "王夫人",
      "kingdom": "吴",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "避尊",
        "迁宫"
      ],
      "summary": "【牌桌适配：装备当杀 / 整备进军】〖避尊〗：每回合限一次，你可以将一张装备牌当【杀】或【闪】使用，然后手牌唯一最多的角色可以移动场上一张牌。 〖迁宫〗：锁定技，当你失去场上的最后一张牌后，你摸一张牌。"
    },
    "passive": {
      "cardAsSha": "equip"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_040_cmd",
        "gid": "fy_040",
        "label": "避尊",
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
      "id": "fy_041",
      "name": "姜婕",
      "kingdom": "群",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "锋展",
        "锐袭"
      ],
      "summary": "【牌桌适配：整备进军】〖锋展〗：锁定技，游戏开始时，你获得【百辟双匕】。 〖锐袭〗：一名角色的结束阶段，若你本回合失去过牌，你可以将一张牌当无距离限制的【杀】使用。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_041_cmd",
        "gid": "fy_041",
        "label": "锋展",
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
      "id": "fy_042",
      "name": "郑聪",
      "kingdom": "群",
      "gender": "female",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "起钺",
        "劫击"
      ],
      "summary": "【牌桌适配：击杀摸牌 / 直接打击】〖起钺〗：锁定技，游戏开始时，你获得【宣花斧】。 〖劫击〗：当你每回合使用首张【杀】对一名其他角色造成伤害后，你可以获得其一张手牌，然后其视为对你使用一张无距离限制的【杀】。 --------…"
    },
    "passive": {
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_042_dmg",
        "gid": "fy_042",
        "label": "起钺",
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
      "id": "fy_043",
      "name": "庞德公",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "令荐",
        "明识"
      ],
      "summary": "【牌桌适配：复活棋子 / 限定【明识·复活】】〖令荐〗：锁定技，当你每回合首次使用【杀】结算结束后，若此牌未造成伤害，〖明识〗视为未发动过。 〖明识〗：限定技，出牌阶段，你可以选择一项：1.摸两张牌；2.回复1点体力；3.对一名角色造成1…",
      "limitedSkills": [
        "fy_043_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_043_rev",
        "gid": "fy_043",
        "label": "令荐",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_fy_043_lim",
        "gid": "fy_043",
        "label": "明识",
        "tip": "限定技：复活1枚己方棋子并摸2张",
        "effect": {
          "kind": "revive_self",
          "alsoDraw": 2
        },
        "isLimited": true,
        "limitedKey": "fy_043_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "fy_044",
      "name": "裴秀",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "制图"
      ],
      "summary": "【牌桌适配：整备进军】〖制图〗：你可以将至少两张点数之和为13的牌当任意普通锦囊牌使用。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_044_cmd",
        "gid": "fy_044",
        "label": "制图",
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
      "id": "fy_045",
      "name": "笮融",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "残肆"
      ],
      "summary": "【牌桌适配：整备进军】〖残肆〗：锁定技，准备阶段，你令攻击范围内一名角色获得你一张牌，然后视为对其依次使用【杀】和【决斗】。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_045_cmd",
        "gid": "fy_045",
        "label": "残肆",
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
      "id": "fy_046",
      "name": "鲍信",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "毅谋",
        "募讨"
      ],
      "summary": "【牌桌适配：直接打击】〖毅谋〗：当你受到伤害后，你可以将一张牌交给一名其他角色。 〖募讨〗：准备阶段，你可以令一名其他角色展示所有手牌，若其中有【杀】，你对其造成1点伤害。 --------------------…"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_046_dmg",
        "gid": "fy_046",
        "label": "毅谋",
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
      "id": "fy_047",
      "name": "牛金",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "挫锐"
      ],
      "summary": "【牌桌适配：支援队友】〖挫锐〗：游戏开始时或当你杀死其他角色时，你可以将手牌摸至X张（X为场上角色数且至多为7）。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_047_sup",
        "gid": "fy_047",
        "label": "挫锐",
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
      "id": "fy_048",
      "name": "曹金玉",
      "kingdom": "魏",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "隅泣",
        "善身"
      ],
      "summary": "【牌桌适配：复活棋子】〖隅泣〗：当与你距离X以内的一名角色受到伤害后（X为你的体力值），你可以令其摸一张牌。 〖善身〗：当一名角色死亡时，若杀死其的角色不为你，你可以回复1点体力。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_048_rev",
        "gid": "fy_048",
        "label": "隅泣",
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
      "id": "fy_049",
      "name": "王沈",
      "kingdom": "魏",
      "gender": "male",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "岸然",
        "告变"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 支援队友】〖岸然〗：当你受到伤害后，你可以摸一张牌，然后你以此法摸牌数+1（至多为4）。 〖告变〗：锁定技，其他角色回合结束时，若本回合仅有一名角色受到过伤害，你令该受伤角色选择一项：1.使用本回合进入…"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_049_sup",
        "gid": "fy_049",
        "label": "岸然",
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
      "id": "fy_050",
      "name": "吴珂",
      "kingdom": "吴",
      "gender": "female",
      "pack": "封印",
      "handLimit": 6,
      "skillNames": [
        "谙达",
        "助国"
      ],
      "summary": "【牌桌适配：复活棋子】〖谙达〗：每轮限一次，当一名角色进入濒死状态时，你可以令伤害来源选择一项：1.交给其一张牌；2.其回复1点体力。 〖助国〗：出牌阶段限一次，你可以令一名角色将手牌摸至两张。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_050_rev",
        "gid": "fy_050",
        "label": "谙达",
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
      "id": "fy_051",
      "name": "轲比能",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "寇旌"
      ],
      "summary": "【牌桌适配：换牌】〖寇旌〗：出牌阶段限一次，你可以将任意张手牌当一张无距离次数限制的【杀】使用；当其他角色受到此【杀】造成的伤害后，其可以与你交换手牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_051_swp",
        "gid": "fy_051",
        "label": "寇旌",
        "tip": "弃1牌与敌方互换手牌",
        "effect": {
          "kind": "swap_hands"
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
      "id": "fy_052",
      "name": "吕伯奢",
      "kingdom": "群",
      "gender": "male",
      "pack": "封印",
      "handLimit": 8,
      "skillNames": [
        "缚豕"
      ],
      "summary": "【牌桌适配：整备进军】〖缚豕〗：当一名角色每回合首次使用【杀】结算结束后，若你与其距离1以内，你获得之。你可以将任意张【杀】当一张可以指定至多等量个目标的【杀】使用。"
    },
    "activeSkills": [
      {
        "skillId": "exp_fy_052_cmd",
        "gid": "fy_052",
        "label": "缚豕",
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
  }
];
