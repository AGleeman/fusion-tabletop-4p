import type { ExpansionGeneralEntry } from './expansionSpec';

/**
 * Batch 5: 蚀心入魔(36) + 海外英文版(4) + 线上采用版(44) = 84 new generals
 * Generated deterministically from D:\Desktop\三国杀线下实体扩展包武将技能版本汇编.txt
 * Count: 84
 */
export const BATCH5_ENTRIES: ExpansionGeneralEntry[] = [
  {
    "def": {
      "id": "mo_001",
      "name": "蚀荀彧",
      "kingdom": "魏",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "回策",
        "异合",
        "赍志"
      ],
      "summary": "【牌桌适配：战力+1 / 拼点】〖回策〗：出牌阶段限一次，你可以依次进行两次拼点（目标不能相同），均结束后，赢的角色各对另一次拼点中没赢的角色造成1点伤害。 〖异合〗：锁定技，你的回合内各限一次，当一名角色受到伤害时，若其和…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_001_pd",
        "gid": "mo_001",
        "label": "回策",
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
      "id": "mo_002",
      "name": "蚀曹丕",
      "kingdom": "魏",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "争嗣",
        "承命"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖争嗣〗：出牌阶段，你可以选择包含你在内三名有手牌的角色，令其中一名角色先展示一张手牌，其余角色再同时展示一张手牌：点数最大的角色弃置两张手牌；点数最小的角色失去1点体力。 〖承命〗：出牌阶段…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_002_sac",
        "gid": "mo_002",
        "label": "争嗣",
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
      "id": "mo_003",
      "name": "蚀蒋干",
      "kingdom": "魏",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "纵横",
        "对辩"
      ],
      "summary": "【牌桌适配：拼点】〖纵横〗：准备阶段，你可以观看两名其他角色的手牌，你展示并获得其中一名角色一张手牌，然后你弃置另一名角色与展示牌类别、花色、点数相同的至多各一张手牌。 〖对辩〗：当你每回合首次受到伤害时，你可…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_003_pd",
        "gid": "mo_003",
        "label": "纵横",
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
      "id": "mo_004",
      "name": "王垕",
      "kingdom": "魏",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "聚谷"
      ],
      "summary": "【牌桌适配：整备进军】〖聚谷〗：准备阶段，你可以依次选择任意角色的共计至多五张牌，将这些牌按你选择的顺序正面朝上置于牌堆顶，此回合结束时，这些角色获得牌堆顶各自被放置的牌（没有则跳过），然后各摸一张牌。"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_004_cmd",
        "gid": "mo_004",
        "label": "聚谷",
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
      "id": "mo_005",
      "name": "蚀华佗",
      "kingdom": "群",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "灭害"
      ],
      "summary": "【牌桌适配：复活棋子】〖灭害〗：你可以将两张牌当无距离和次数限制的刺【杀】使用。此牌结算结束后，于此牌结算流程中正面朝上失去过黑桃牌且已受伤的角色各摸两张牌并回复1点体力。"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_005_rev",
        "gid": "mo_005",
        "label": "灭害",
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
      "id": "mo_006",
      "name": "蚀伏皇后",
      "kingdom": "群",
      "gender": "female",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "密图",
        "潜流"
      ],
      "summary": "【牌桌适配：拼点】〖密图〗：准备阶段，你可以令至多三名已受伤角色各摸一张牌并展示之，这些角色可以与你指定的另一名角色拼点，赢的角色视为对没赢的角色使用一张【杀】，然后你减X点体力上限（X为其中未用展示牌拼点的角…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_006_pd",
        "gid": "mo_006",
        "label": "密图",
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
      "id": "mo_007",
      "name": "蚀刘备",
      "kingdom": "群",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "乘变"
      ],
      "summary": "【牌桌适配：拼点】〖乘变〗：准备阶段和结束阶段，你可以与一名角色延时拼点并视为对其使用一张【决斗】，结算中双方可以将至少一半数量的手牌当【杀】打出；结算后公开结果，拼点赢的角色将手牌摸至体力上限。"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_007_pd",
        "gid": "mo_007",
        "label": "乘变",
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
      "id": "mo_008",
      "name": "蚀吕伯奢",
      "kingdom": "群",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "请君"
      ],
      "summary": "【牌桌适配：叠「伏兵」】〖请君〗：每轮结束时，你可以选择一名其他角色，然后你与攻击范围内包含其的角色各摸两张牌并将一张牌扣置于武将牌上（称为“伏兵”，有“伏兵”的角色可以于不为自己的角色使用手牌时移去一张颜色和类别均…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "伏兵",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_008_mk",
        "gid": "mo_008",
        "label": "请君",
        "tip": "摸1张主牌并叠1枚「伏兵」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "伏兵",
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
      "id": "mo_caocao",
      "name": "魔曹操",
      "kingdom": "魔",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "枯心",
        "似故",
        "智迟"
      ],
      "summary": "【魔曹操·BOSS】棋损摸2夺伤且防守+1；【枯心】自损1子群体打击敌方并获额外回合(限定)！",
      "limitedSkills": [
        "mo_caocao_aoe"
      ]
    },
    "passive": {
      "onPieceLost": {
        "draw": 2,
        "stealFromKiller": true
      },
      "defenseRankBonus": 1,
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_caocao_sigu",
        "gid": "mo_caocao",
        "label": "似故",
        "tip": "从敌方夺取1张手牌并叠「魔」",
        "effect": {
          "kind": "steal_hand",
          "count": 1,
          "markerKey": "魔"
        }
      },
      {
        "skillId": "exp_mo_caocao_kuxin",
        "gid": "mo_caocao",
        "label": "枯心",
        "tip": "限定技：自损1子群攻全敌并摸3张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 3
        },
        "isLimited": true,
        "limitedKey": "mo_caocao_aoe",
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      96,
      94
    ]
  },
  {
    "def": {
      "id": "mo_010",
      "name": "蚀庞德",
      "kingdom": "魏",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "搦战"
      ],
      "summary": "【牌桌适配：战力+1 / 自损棋子爆发】〖搦（）战〗：准备阶段，你可以摸一张牌并令一名其他角色声明一种伤害类牌，然后你选择你或其视为对对方使用伤害+1的声明牌，若此牌未对目标造成伤害，使用者失去1点体力且你可以对相同角色重复此流程。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_010_sac",
        "gid": "mo_010",
        "label": "搦战",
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
      "id": "mo_011",
      "name": "蚀刘封",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "怀兵"
      ],
      "summary": "【牌桌适配：整备进军】〖怀兵〗：准备阶段，你可以选择两名角色，获得这些角色各一张手牌，然后你展示所有手牌，令其中体力值较小的角色下个摸牌阶段摸牌数、出牌阶段使用【杀】的次数上限、弃牌阶段手牌上限改为其中红色牌的数量…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_011_cmd",
        "gid": "mo_011",
        "label": "怀兵",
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
      "id": "mo_012",
      "name": "蚀关银屏",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "姻谋",
        "驱斥"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖姻谋〗：男性角色的结束阶段，其可以连接你与其各一张未被连接的手牌。当你每回合首次失去连接牌后，本次一同失去连接牌的角色各摸X张牌（X为这些角色数且至多为5）。 〖驱斥〗：出牌阶段限一次，你可…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_012_dmg",
        "gid": "mo_012",
        "label": "姻谋",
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
      "id": "mo_013",
      "name": "糜芳",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "火厄",
        "贪惰"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖火厄〗：结束阶段，你可以视为对至多四名其他角色使用一张【火攻】，结算流程中若你：能造成伤害，你须造成伤害并取消其余目标；不能造成伤害，当前目标角色观看你的手牌。然后你分配因此展示的牌，若这些…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_013_sac",
        "gid": "mo_013",
        "label": "火厄",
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
      "id": "mo_014",
      "name": "蚀于禁",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "肃伍",
        "仁王"
      ],
      "summary": "【牌桌适配：♥当桃 / 整备进军】〖肃伍〗：准备阶段，你可以连接至多四名角色各一张手牌。若你有连接牌，有连接牌的角色每回合首次使用的伤害类牌不能被响应且结算结束后其摸两张牌。 〖仁王〗：每回合限一次，你可以将一张连接牌当【桃】…"
    },
    "passive": {
      "cardAsPeach": "heart"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_014_cmd",
        "gid": "mo_014",
        "label": "肃伍",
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
      "id": "mo_015",
      "name": "蚀吕蒙",
      "kingdom": "吴",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "空志",
        "鄙诈"
      ],
      "summary": "【牌桌适配：回合结束摸牌 / 拼点】〖空志〗：锁定技，当你使用【杀】指定一名角色为唯一目标后，你获得其至多三张牌。若你已受伤，普通锦囊牌对你无效且你的基本牌均视为【闪】。 〖鄙诈〗：结束阶段，你可以摸一张牌并与一名角色拼点：若其…"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_015_pd",
        "gid": "mo_015",
        "label": "空志",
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
      "id": "mo_016",
      "name": "蚀陆逊",
      "kingdom": "吴",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "谄谀",
        "从风"
      ],
      "summary": "【牌桌适配：转换技【从风】 / 拼点】〖谄谀〗：出牌阶段限一次，你可以令一名其他角色摸其体力值张牌并与其用各自点数最小的手牌拼点，然后双方展示手牌：赢的角色可以交换双方一种颜色或类别的所有手牌。 〖从风〗：转换技，当你使用牌指定目…",
      "conversionSkills": [
        "mo_016_cv"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_016_conv",
        "gid": "mo_016",
        "label": "从风",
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
        "conversionKey": "mo_016_cv"
      },
      {
        "skillId": "exp_mo_016_pd",
        "gid": "mo_016",
        "label": "谄谀",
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
      "id": "mo_017",
      "name": "蚀颜良文丑",
      "kingdom": "群",
      "gender": "male",
      "pack": "魔",
      "handLimit": 10,
      "skillNames": [
        "骇变",
        "怯亡"
      ],
      "summary": "【牌桌适配：棋损摸牌 / 决斗】〖骇变〗：每回合开始时，若你上回合使用过手牌，上回合最后一张黑色牌和红色牌的使用者各可以视为使用一张【决斗】。 〖怯亡〗：锁定技，当与你距离1以内的角色受到伤害后，你摸一张牌且你的手牌本回合均…"
    },
    "passive": {
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_017_duel",
        "gid": "mo_017",
        "label": "骇变",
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
      78
    ]
  },
  {
    "def": {
      "id": "mo_guanyu",
      "name": "魔关羽",
      "kingdom": "魔",
      "gender": "male",
      "pack": "魔",
      "handLimit": 10,
      "skillNames": [
        "撼国",
        "唯我",
        "武神"
      ],
      "summary": "【魔关羽·BOSS】红牌当杀且进攻+2无双；【唯我】自损1子打击敌方并+2免费杀！"
    },
    "passive": {
      "cardAsSha": "red",
      "wushuang": true,
      "attackRankBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_guanyu_hanguo",
        "gid": "mo_guanyu",
        "label": "撼国",
        "tip": "弃1红牌雷电打击敌方1子并+1免费杀",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "element": "thunder",
          "shas": 1
        },
        "cost": {
          "discardColor": "red"
        }
      }
    ],
    "benchScore": [
      97,
      68
    ]
  },
  {
    "def": {
      "id": "mo_019",
      "name": "蚀曹操",
      "kingdom": "魏",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "揽娇"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖揽娇〗：出牌阶段对每名角色限一次，你可以展示一名其他角色两张手牌，然后你获得展示的牌；其可以于展示时失去1点体力并摸一张牌，令你重新展示。若你于一回合内因此获得过红桃和方块牌，此技能本回合失…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_019_sac",
        "gid": "mo_019",
        "label": "揽娇",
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
      "id": "mo_020",
      "name": "蚀曹仁",
      "kingdom": "魏",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "佯北",
        "阴锋"
      ],
      "summary": "【牌桌适配：回合结束摸牌 / 直接打击】〖佯北〗：准备阶段或结束阶段，你可以翻面并摸三张牌。当你使用【杀】或普通锦囊牌指定一名角色为唯一目标后，其可以弃置所有手牌，令此技能本回合失效。 〖阴锋〗：锁定技，当你每回合首次造成伤害后，直…"
    },
    "passive": {
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_020_dmg",
        "gid": "mo_020",
        "label": "佯北",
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
      "id": "mo_sheng_zhugeliang",
      "name": "蚀神诸葛亮",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "并驱",
        "燔心",
        "狂暴"
      ],
      "summary": "【燔心】弃1红牌火焰打击敌方并摸2；【并驱】回合开始观星5张。"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      },
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_sheng_zhugeliang_fanxin",
        "gid": "mo_sheng_zhugeliang",
        "label": "燔心",
        "tip": "弃1红牌火焰打击敌方并摸1张",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "element": "fire",
          "alsoDraw": 1
        },
        "cost": {
          "discardColor": "red"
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
      "id": "mo_022",
      "name": "蚀赵云",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "诈夺"
      ],
      "summary": "【牌桌适配：支援队友】〖诈夺〗：结束阶段，你可以获得两名其他角色各一张牌，视为对其中一名角色使用一张【杀】，然后另一名角色视为对你使用一张【决斗】；与其中一名角色的结算流程中，你视为拥有另一名角色的所有技能。"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_022_sup",
        "gid": "mo_022",
        "label": "诈夺",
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
      "id": "mo_023",
      "name": "蚀孙尚香",
      "kingdom": "吴",
      "gender": "female",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "骄纵",
        "妇随",
        "比翼",
        "枭姬"
      ],
      "summary": "【牌桌适配：战力+1 / 转换技【比翼】 / 限定【妇随·群攻】】〖骄纵〗：准备阶段或当你成为【杀】的目标后，你可以将场上的一张装备牌移动至一名角色的装备区，其本回合不能使用与之颜色相同的牌且受到的伤害+1。 〖妇随〗：限定技，出牌阶段，你可以令一名男性角色…",
      "limitedSkills": [
        "mo_023_lim"
      ],
      "conversionSkills": [
        "mo_023_cv"
      ]
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_023_conv",
        "gid": "mo_023",
        "label": "比翼",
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
        "conversionKey": "mo_023_cv"
      },
      {
        "skillId": "exp_mo_023_lim",
        "gid": "mo_023",
        "label": "妇随",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "mo_023_lim"
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "mo_024",
      "name": "蚀鲁肃",
      "kingdom": "吴",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "万利",
        "理说"
      ],
      "summary": "【牌桌适配：摸牌+1 / 拼点】〖万利〗：首轮开始时，你可以交给一名其他角色任意张牌；第四轮结束时，其交给你三倍数量的牌（此前其称为“万利”角色；不足则全给并失去所有技能）；若其不为“万利”角色或已死亡，摸牌阶段，你多摸三张…"
    },
    "passive": {
      "drawBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_024_pd",
        "gid": "mo_024",
        "label": "万利",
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
      "id": "mo_025",
      "name": "张昭",
      "kingdom": "吴",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "挟众",
        "乞施"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖挟众〗：准备阶段，你可以令场上半数角色（向上取整）依次选择一项：1.摸两张牌，失去1点体力；2.将两张牌当【杀】使用。然后你可以令另一名角色执行两次被选择次数较多的一项。 〖乞施〗：契定技，…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_025_sac",
        "gid": "mo_025",
        "label": "挟众",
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
      "id": "mo_026",
      "name": "贾华",
      "kingdom": "吴",
      "gender": "male",
      "pack": "魔",
      "handLimit": 10,
      "skillNames": [
        "伏备",
        "殚瘁"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖伏备〗：出牌阶段限一次，你可以将手牌摸至体力上限，然后将两张牌正面朝上置于牌堆顶前十张的任意位置；一名角色回合结束时，若牌堆顶的牌正面朝上，你对其造成1点伤害。 〖殚瘁〗：契定技，当你造成伤…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_026_dmg",
        "gid": "mo_026",
        "label": "伏备",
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
      "id": "mo_zhouyu",
      "name": "魔周瑜",
      "kingdom": "魔",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "劫火",
        "香饵",
        "灭虢"
      ],
      "summary": "【魔周瑜·BOSS】火焰主宰！出锦囊摸1并压敌；【限定技·劫火】群敌火焰打击并摸2！",
      "limitedSkills": [
        "mo_jiehuo"
      ]
    },
    "passive": {
      "drawBonus": 1,
      "onPlayCard": {
        "drawOnTrick": true,
        "disruptEnemyOnTrick": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_zhouyu_jiehuo",
        "gid": "mo_zhouyu",
        "label": "劫火",
        "tip": "限定技：对全体敌方造成火焰打击并摸2张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "element": "fire",
          "alsoDraw": 2
        },
        "isLimited": true,
        "limitedKey": "mo_jiehuo"
      }
    ],
    "benchScore": [
      96,
      70
    ]
  },
  {
    "def": {
      "id": "mo_lvbu_wei",
      "name": "蚀吕布",
      "kingdom": "魏",
      "gender": "male",
      "pack": "魔",
      "handLimit": 10,
      "skillNames": [
        "辘辘",
        "择主",
        "累勋"
      ],
      "summary": "【累勋】击杀叠「勋」；【辘辘】弃1牌获+1移动+1免费杀并战力+1。"
    },
    "passive": {
      "attackRankBonus": 1,
      "onEnemyKilled": {
        "addMarker": "勋",
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_lvbu_wei_lulu",
        "gid": "mo_lvbu_wei",
        "label": "辘辘",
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
      }
    ],
    "benchScore": [
      91,
      56
    ]
  },
  {
    "def": {
      "id": "mo_diaochan",
      "name": "蚀貂蝉",
      "kingdom": "群",
      "gender": "female",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "秘会",
        "死志"
      ],
      "summary": "【秘会】弃1牌令两名角色决斗（可指定自己）；【死志】己方棋损摸2。"
    },
    "passive": {
      "onPieceLost": {
        "draw": 2
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_diaochan_mihui",
        "gid": "mo_diaochan",
        "label": "秘会",
        "tip": "弃1牌令两名角色【决斗】（可指定自己）",
        "effect": {
          "kind": "duel_targets"
        },
        "allowsSelfTarget": true,
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      84,
      82
    ]
  },
  {
    "def": {
      "id": "mo_030",
      "name": "蚀陈宫",
      "kingdom": "群",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "狭策",
        "莽伏"
      ],
      "summary": "【牌桌适配：叠「伏兵」】〖狭策〗：准备阶段，你可以令一名角色于其下个出牌阶段仅能使用一张手牌（此牌额外结算两次）。 〖莽伏〗：其他角色准备阶段，你可以获得其至多两张手牌并将等量的牌扣置于武将牌上（称为“伏兵”，你可以…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "伏兵",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_030_mk",
        "gid": "mo_030",
        "label": "狭策",
        "tip": "摸1张主牌并叠1枚「伏兵」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "伏兵",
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
      "id": "mo_031",
      "name": "李肃",
      "kingdom": "群",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "挥断",
        "善诱"
      ],
      "summary": "【牌桌适配：夺牌】〖挥断〗：其他角色出牌阶段开始时，你可以交给其一张牌令其整肃；当其选择整肃奖励时，其可以背水：减1点体力上限且你获得相同奖励，此技能本轮失效。 〖善诱〗：结束阶段，你可以选择一项执行并移除，然…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_031_stl",
        "gid": "mo_031",
        "label": "挥断",
        "tip": "从敌方夺取1张手牌",
        "effect": {
          "kind": "steal_hand",
          "count": 1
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
      "id": "mo_032",
      "name": "蚀吕玲绮",
      "kingdom": "群",
      "gender": "female",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "嫁衣",
        "绝情",
        "饲骨"
      ],
      "summary": "【牌桌适配：支援队友】〖嫁衣〗：准备阶段，你可以摸两张牌，然后使用游戏外或弃牌堆中拥有〖绝情〗的【女装】。 〖饲骨〗：出牌阶段限一次，你可以令一名男性角色占有你的装备区，然后你获得其至多X张牌并将其中任意张牌交给其…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_032_sup",
        "gid": "mo_032",
        "label": "嫁衣",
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
      "id": "mo_033",
      "name": "丁原",
      "kingdom": "群",
      "gender": "male",
      "pack": "魔",
      "handLimit": 8,
      "skillNames": [
        "羁缚"
      ],
      "summary": "【牌桌适配：夺牌】〖羁缚〗：每轮开始时，你可以获得一名其他角色所有手牌并占有其装备区直到本轮结束；期间其使用牌无距离次数限制且当其摸牌时，改为获得你等量的牌（不足则改为对你造成等量的伤害）。"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_033_stl",
        "gid": "mo_033",
        "label": "羁缚",
        "tip": "从敌方夺取1张手牌",
        "effect": {
          "kind": "steal_hand",
          "count": 1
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
      "id": "mo_034",
      "name": "陈珪陈登",
      "kingdom": "群",
      "gender": "male",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "鬻主",
        "请丧"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖鬻主〗：每轮开始时，你可以选择两名角色，你令其中一名角色本轮视为同时装备着【仁王盾】、【八卦阵】和【藤甲】且受到1点伤害后交给你与伤害来源各一张牌，另一名角色本轮视为装备着【青釭剑】。 〖请…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_034_dmg",
        "gid": "mo_034",
        "label": "鬻主",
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
      "id": "mo_035",
      "name": "蚀严夫人",
      "kingdom": "群",
      "gender": "female",
      "pack": "魔",
      "handLimit": 6,
      "skillNames": [
        "保城",
        "长醉"
      ],
      "summary": "【牌桌适配：整备进军】〖保城〗：当与你距离1以内的角色每回合首次成为【杀】的唯一目标后，你可以将之改为【兵临城下】；当牌因此【兵临城下】的效果而被亮出后，若这些牌中有红桃牌，你可以令其获得这些红桃牌，然后使用者再亮…"
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_035_cmd",
        "gid": "mo_035",
        "label": "保城",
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
      "id": "mo_lvbu",
      "name": "魔吕布",
      "kingdom": "魔",
      "gender": "male",
      "pack": "魔",
      "handLimit": 10,
      "skillNames": [
        "无厌",
        "无前",
        "神愤",
        "噬啮"
      ],
      "summary": "【魔吕布·BOSS】无双+2战力，每回合叠「暴怒」；【神愤】耗3枚暴怒群攻全敌并弃牌！"
    },
    "passive": {
      "wushuang": true,
      "attackRankBonus": 2,
      "onEnemyKilled": {
        "addMarker": "暴怒",
        "bonusSha": true
      },
      "onTurnEnd": {
        "addMarker": "暴怒"
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_mo_lvbu_shenfen",
        "gid": "mo_lvbu",
        "label": "魔神愤",
        "tip": "耗3枚「暴怒」群攻全敌并弃置敌方1牌",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1
        },
        "cost": {
          "consumeMarker": {
            "key": "暴怒",
            "count": 3
          }
        }
      }
    ],
    "benchScore": [
      97,
      64
    ]
  },
  {
    "def": {
      "id": "hw_caesar",
      "name": "恺撒",
      "kingdom": "西",
      "gender": "male",
      "pack": "海外",
      "handLimit": 8,
      "skillNames": [
        "独裁",
        "集权"
      ],
      "summary": "【独裁】罗马独裁官！摸牌+1、上限+2，每回合可令全敌弃1牌并自获+1战力。",
      "lordSkills": [
        "集权"
      ]
    },
    "passive": {
      "drawBonus": 1,
      "handLimitBonus": 2,
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_hw_caesar_ducai",
        "gid": "hw_caesar",
        "label": "独裁",
        "tip": "令敌方弃置1张手牌并获+1免费杀",
        "effect": {
          "kind": "discard_enemy",
          "count": 1,
          "shas": 1
        }
      }
    ],
    "benchScore": [
      92,
      72
    ]
  },
  {
    "def": {
      "id": "hw_makang",
      "name": "马抗",
      "kingdom": "西",
      "gender": "male",
      "pack": "海外",
      "handLimit": 8,
      "skillNames": [
        "西入",
        "马术"
      ],
      "summary": "【马术】进攻战力+1；【西入】弃1牌翻面并打击敌方1枚营外棋子。"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_hw_makang_xiru",
        "gid": "hw_makang",
        "label": "西入",
        "tip": "弃1牌获得+1移动+1免费杀",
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
      54
    ]
  },
  {
    "def": {
      "id": "hw_macrinus",
      "name": "马克里努斯",
      "kingdom": "西",
      "gender": "male",
      "pack": "海外",
      "handLimit": 8,
      "skillNames": [
        "角斗"
      ],
      "summary": "【角斗】弃1牌发起强力【决斗】；决斗与击杀均获+1战力。"
    },
    "passive": {
      "attackRankBonus": 1,
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_hw_macrinus_jiaodou",
        "gid": "hw_macrinus",
        "label": "角斗",
        "tip": "弃1牌令自己与敌方【决斗】并+1战力",
        "effect": {
          "kind": "duel_targets",
          "combatBonus": 1
        },
        "allowsSelfTarget": true,
        "cost": {
          "discardCount": 1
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
      "id": "hw_ardashir",
      "name": "阿尔达希尔I",
      "kingdom": "西",
      "gender": "male",
      "pack": "海外",
      "handLimit": 8,
      "skillNames": [
        "萨珊",
        "纳贡"
      ],
      "summary": "【纳贡】从敌方夺取1张手牌；【萨珊】手牌上限+2且己方棋损摸1。"
    },
    "passive": {
      "handLimitBonus": 2,
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_hw_ardashir_nagong",
        "gid": "hw_ardashir",
        "label": "纳贡",
        "tip": "从敌方夺取1张手牌",
        "effect": {
          "kind": "steal_hand",
          "count": 1
        }
      }
    ],
    "benchScore": [
      84,
      70
    ]
  },
  {
    "def": {
      "id": "xs_hujinding",
      "name": "胡金定",
      "kingdom": "蜀",
      "gender": "female",
      "pack": "线上",
      "handLimit": 10,
      "skillNames": [
        "仁释",
        "武缘",
        "轻缘"
      ],
      "summary": "【武缘】手牌上限+2且己方棋损摸1；【仁释】弃1牌复活己方1枚阵亡棋子。"
    },
    "passive": {
      "handLimitBonus": 2,
      "onPieceLost": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_hujinding_renshi",
        "gid": "xs_hujinding",
        "label": "仁释",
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
      78,
      86
    ]
  },
  {
    "def": {
      "id": "xs_002",
      "name": "霍峻",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "伺怠",
        "竭御"
      ],
      "summary": "【牌桌适配：直接打击 / 限定【伺怠·群攻】】〖伺怠〗：限定技，出牌阶段，你可以展示所有手牌，然后将所有基本牌当一张【杀】使用（此【杀】无距离和次数限制）。若这些基本牌中有：【酒】，此【杀】造成伤害时伤害翻倍；【桃】，此【杀】造成伤害后受…",
      "limitedSkills": [
        "xs_002_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_002_dmg",
        "gid": "xs_002",
        "label": "伺怠",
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
        "skillId": "exp_xs_002_lim",
        "gid": "xs_002",
        "label": "伺怠",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "xs_002_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "xs_003",
      "name": "阎象",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "苦谏",
        "睿敛"
      ],
      "summary": "【牌桌适配：支援队友】〖苦谏〗：每轮限一次，其他角色出牌阶段开始时，你可以展示并交给其至多两张手牌。若如此做，当其此阶段使用或打出这些牌时，你与其各摸两张牌；此阶段结束时，你与其各弃置X张牌（X为这些牌中未被使用或…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_003_sup",
        "gid": "xs_003",
        "label": "苦谏",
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
      "id": "xs_004",
      "name": "杨阜",
      "kingdom": "魏",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "扞难",
        "借兵"
      ],
      "summary": "【牌桌适配：拼点】〖扞难〗：出牌阶段限一次，你可以与一名其他角色拼点，赢的角色对没赢的角色造成1点伤害。 〖借兵〗：锁定技，当你受到伤害后，你选择不为伤害来源的一名其他角色，获得其每个区域里各一张牌并展示之，然…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_004_pd",
        "gid": "xs_004",
        "label": "扞难",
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
      "id": "xs_005",
      "name": "木鹿大王",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "兽法",
        "咒鳞",
        "御象"
      ],
      "summary": "【牌桌适配：战力+1 / 距折战力+1 / 防距折+1 / 直接打击】〖兽法〗：当你造成/受到伤害后，你可以令一名与你距离不大于/不小于2的角色进行判定，若结果为：黑桃，其受到1点无来源伤害；红桃，你获得其一张手牌；梅花，你弃置其装备区里的一张牌；方块，其摸一张…",
      "limitedSkills": [
        "xs_005_lim"
      ]
    },
    "passive": {
      "attackRankBonus": 2,
      "defenseRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_005_dmg",
        "gid": "xs_005",
        "label": "兽法",
        "tip": "弃1牌火焰打击敌方1子",
        "effect": {
          "kind": "damage_enemy",
          "count": 1,
          "element": "fire"
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_xs_005_lim",
        "gid": "xs_005",
        "label": "咒鳞",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "xs_005_lim"
      }
    ],
    "benchScore": [
      86,
      72
    ]
  },
  {
    "def": {
      "id": "xs_006",
      "name": "曹嵩",
      "kingdom": "魏",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "礼赂",
        "翊正"
      ],
      "summary": "【牌桌适配：复活棋子】〖礼赂〗：摸牌阶段，你可以改为将手牌摸至体力上限（至多摸至五张），然后交给一名其他角色至少一张手牌。若你交出的牌数大于你上次以此法交出的牌数，你加1点体力上限并回复1点体力。 〖翊正〗：结束阶…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_006_rev",
        "gid": "xs_006",
        "label": "礼赂",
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
      "id": "xs_007",
      "name": "段煨",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "狼灭"
      ],
      "summary": "【牌桌适配：直接打击】〖狼灭〗：其他角色的结束阶段，你可以选择一项：1.若其本回合使用过至少两张类别相同的牌，你弃置一张牌，然后摸两张牌；2.若其本回合造成过至少2点伤害，你弃置一张牌，然后对其造成1点伤害。"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_007_dmg",
        "gid": "xs_007",
        "label": "狼灭",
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
      "id": "xs_008",
      "name": "李婉",
      "kingdom": "魏",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "联对",
        "别君"
      ],
      "summary": "【牌桌适配：支援队友】〖联对〗：当你使用牌时，若上一张牌的使用者不为你，你可以令其摸两张牌；当其他角色使用牌时，若上一张牌的使用者为你，其可以令你摸两张牌。 〖别君〗：其他角色的出牌阶段限一次，其可以展示并交给你一…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_008_sup",
        "gid": "xs_008",
        "label": "联对",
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
      "id": "xs_puyuan",
      "name": "蒲元",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "天淬",
        "铸刃"
      ],
      "summary": "【铸刃】神匠锻造！每回合弃1牌摸2张并+1战力；出装备额外摸1张。"
    },
    "passive": {
      "onPlayCard": {
        "drawOnEquip": true
      },
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_puyuan_zhuren",
        "gid": "xs_puyuan",
        "label": "铸刃",
        "tip": "弃1牌摸2张并本回合战力+1",
        "effect": {
          "kind": "draw",
          "count": 2,
          "combatBonus": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      88,
      62
    ]
  },
  {
    "def": {
      "id": "xs_010",
      "name": "薛灵芸",
      "kingdom": "魏",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "思泣",
        "巧织"
      ],
      "summary": "【牌桌适配：支援队友】〖思泣〗：当你的红色牌进入弃牌堆后，你将之置于牌堆底。当你受到伤害后，你可以连续亮出牌堆底的牌直到亮出黑色牌或三张牌，然后使用其中的【桃】、【无中生有】与装备牌（可以对其他角色使用），最后摸X…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_010_sup",
        "gid": "xs_010",
        "label": "思泣",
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
      "id": "xs_011",
      "name": "吴班",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "诱战"
      ],
      "summary": "【牌桌适配：上限+2 / 战力+1 / 支援队友】〖诱战〗：锁定技，当其他角色于你的回合内失去牌后，你摸一张牌且你本回合的手牌上限+1，其本回合下次受到的伤害+1。然后结束阶段，若其本回合未受到过伤害，其摸X张牌（X为其本回合失去牌的次数且至…"
    },
    "passive": {
      "handLimitBonus": 2,
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_011_sup",
        "gid": "xs_011",
        "label": "诱战",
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
      70
    ]
  },
  {
    "def": {
      "id": "xs_012",
      "name": "滕芳兰",
      "kingdom": "吴",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "落宠",
        "哀尘"
      ],
      "summary": "【牌桌适配：克己蓄牌 / 整备进军】〖落宠〗：每轮开始时，你可以弃置一名角色区域内的任意张牌，然后你可以重复此流程（至多以此法弃置四张牌）。若你此次共计弃置了一名角色区域内的至少三张牌，此技能弃置牌的上限数-1。 〖哀尘〗：锁定…"
    },
    "passive": {
      "onDiscardPhase": {
        "skipIfNoSha": true
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_012_cmd",
        "gid": "xs_012",
        "label": "落宠",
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
      "id": "xs_013",
      "name": "陆凯",
      "kingdom": "吴",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "卜筮",
        "忠壮"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖卜筮〗：你使用黑桃牌无次数限制；当你使用或打出红桃牌时，你摸一张牌；当你成为梅花牌的目标后，你可以弃置一张手牌，令此牌对你无效；结束阶段，你连续亮出牌堆顶的牌直至出现方块牌，然后你获得之。准…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_013_dmg",
        "gid": "xs_013",
        "label": "卜筮",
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
      "id": "xs_014",
      "name": "芮姬",
      "kingdom": "吴",
      "gender": "female",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "妄缘",
        "铃音",
        "俐影"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖妄缘〗：当你于回合外失去牌后，你可以亮出牌堆顶的两张牌，然后将其中一张与已有“妄”牌名均不同的基本牌或锦囊牌置于你的武将牌上，称为“妄”（至多为游戏人数）。 〖铃音〗：出牌阶段开始时，你可以…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_014_dmg",
        "gid": "xs_014",
        "label": "妄缘",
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
      "id": "xs_015",
      "name": "张曼成",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "蜂集",
        "蚁聚",
        "布道"
      ],
      "summary": "【牌桌适配：战力+1 / 观星5张 / 复活棋子 / 限定【布道·复活】】〖蜂集〗：出牌阶段开始时，若你没有“示”，你可以将一张基本牌或锦囊牌置于武将牌上，称为“示”并施法：展示牌堆顶的2X张牌，获得其中至多X张与“示”类别相同的牌，然后移去“示”。 〖蚁聚〗：锁定…",
      "limitedSkills": [
        "xs_015_lim"
      ]
    },
    "passive": {
      "attackRankBonus": 1,
      "onTurnStart": {
        "guanxing": 5
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_015_rev",
        "gid": "xs_015",
        "label": "蜂集",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_xs_015_lim",
        "gid": "xs_015",
        "label": "布道",
        "tip": "限定技：复活1枚己方棋子并摸2张",
        "effect": {
          "kind": "revive_self",
          "alsoDraw": 2
        },
        "isLimited": true,
        "limitedKey": "xs_015_lim"
      }
    ],
    "benchScore": [
      79,
      64
    ]
  },
  {
    "def": {
      "id": "xs_016",
      "name": "董贵人",
      "kingdom": "群",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "连枝",
        "受责",
        "凌芳",
        "风影"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖连枝〗：游戏开始时，你选择一名其他角色：1.每回合限一次，当你进入濒死状态时，若其未死亡，你回复1点体力并与其各摸一张牌；2.当其死亡后，你可以与一名其他角色均获得〖受责〗，然后其获得X枚“…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_016_sac",
        "gid": "xs_016",
        "label": "连枝",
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
      "id": "xs_017",
      "name": "王荣",
      "kingdom": "群",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "丰姿",
        "吉占",
        "赋颂"
      ],
      "summary": "【牌桌适配：整备进军】〖丰姿〗：出牌阶段内限一次，当你使用基本牌或普通锦囊牌时，你可以弃置一张同类别手牌，然后令此牌的效果额外结算一次。 〖吉占〗：摸牌阶段开始时，你可以改为展示牌堆顶的一张牌，猜测牌堆顶的下一张牌…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_017_cmd",
        "gid": "xs_017",
        "label": "丰姿",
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
      "id": "xs_018",
      "name": "陆郁生",
      "kingdom": "吴",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "藏心",
        "润微"
      ],
      "summary": "【牌桌适配：上限+2 / 整备进军】〖藏心〗：锁定技，摸牌阶段开始时，你展示牌堆底三张牌并摸与其中红桃牌数等量张牌。当你每回合首次受到伤害时，你展示牌堆底三张牌并将其中任意张牌置入弃牌堆，然后此伤害-X（X为你以此法置入弃牌堆的…"
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_018_cmd",
        "gid": "xs_018",
        "label": "藏心",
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
      "id": "xs_xiahouxuan",
      "name": "夏侯玄",
      "kingdom": "魏",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "博图",
        "辨析",
        "名仕"
      ],
      "summary": "【博图】观星5张并额外摸1；【辨析】重铸全部手牌并额外摸1张。"
    },
    "passive": {
      "onTurnStart": {
        "guanxing": 5
      },
      "drawBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_xiahouxuan_bianxi",
        "gid": "xs_xiahouxuan",
        "label": "辨析",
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
      "id": "xs_020",
      "name": "管亥",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "卸尾",
        "诱阙"
      ],
      "summary": "【牌桌适配：击杀摸牌 / 拼点】〖卸尾〗：你可以将两张手牌置于武将牌上（称为“饵”），视为使用一张【杀】或【闪】。 〖诱阙〗：出牌阶段，你可以用一张点数最小的“饵”与一名角色拼点：没赢的角色展示手牌并弃置其中点数大于其拼点牌…"
    },
    "passive": {
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_020_pd",
        "gid": "xs_020",
        "label": "卸尾",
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
      "id": "xs_sunhanhua",
      "name": "孙寒华",
      "kingdom": "吴",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "冲虚",
        "妙剑",
        "莲华"
      ],
      "summary": "【妙剑】弃1牌视为【过河拆桥】并摸1；【莲华】防守战力+1且免疫黑色锦囊。"
    },
    "passive": {
      "defenseRankBonus": 1,
      "immunities": [
        "black_trick"
      ],
      "onTurnEnd": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_sunhanhua_miaojian",
        "gid": "xs_sunhanhua",
        "label": "妙剑",
        "tip": "弃1牌视为【过河拆桥】并摸1张",
        "effect": {
          "kind": "dismantle_trick",
          "alsoDraw": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      90,
      88
    ]
  },
  {
    "def": {
      "id": "xs_caochun",
      "name": "曹纯",
      "kingdom": "魏",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "缮甲"
      ],
      "summary": "【缮甲】虎豹骑！回合开始叠「甲」，出装备额外摸1；耗1「甲」获+1移动+1免费杀+1战力！"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "甲",
          "count": 2
        }
      ],
      "onPlayCard": {
        "drawOnEquip": true
      },
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_caochun_shanjia",
        "gid": "xs_caochun",
        "label": "缮甲",
        "tip": "耗1枚「甲」获+1移动+1免费杀+1战力",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 1,
          "combatBonus": 1
        },
        "cost": {
          "consumeMarker": {
            "key": "甲",
            "count": 1
          }
        }
      }
    ],
    "benchScore": [
      93,
      56
    ]
  },
  {
    "def": {
      "id": "xs_023",
      "name": "石韬",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "劫囚",
        "恩仇"
      ],
      "summary": "【牌桌适配：支援队友】〖劫囚〗：出牌阶段限一次，你可以废除一名其他角色的所有装备栏，然后其摸两张牌。其弃牌阶段结束时，其恢复等同于此阶段弃置手牌数的装备栏。其回合结束时，若其仍有装备栏被废除，你可以执行一个额外回合…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_023_sup",
        "gid": "xs_023",
        "label": "劫囚",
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
      "id": "xs_024",
      "name": "崔钧",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "顺逸",
        "鄙位",
        "共砺"
      ],
      "summary": "【牌桌适配：支援队友】〖顺逸〗：当你使用点数唯一最小的手牌时，若此牌花色为红桃且点数大于X（X为此技能本回合发动次数），你可以展示所有手牌，将此花色的所有手牌置于武将牌上直至当前回合结束，然后摸一张牌。 〖鄙位〗：…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_024_sup",
        "gid": "xs_024",
        "label": "顺逸",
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
      "id": "xs_025",
      "name": "曹性",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "劲镞",
        "暗弦"
      ],
      "summary": "【牌桌适配：战力+1 / 击杀摸牌 / 直接打击】〖劲镞〗：出牌阶段限一次，你可以选择一名其他角色，与其分别同时展示一张、两张手牌，若你展示牌的点数在所有展示牌中：为中间值，你本回合使用的下一张【杀】对其造成的伤害+1且其不能响应；为最值，你…"
    },
    "passive": {
      "attackRankBonus": 1,
      "onEnemyKilled": {
        "draw": 1
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_025_dmg",
        "gid": "xs_025",
        "label": "劲镞",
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
      "id": "xs_026",
      "name": "夏侯徽",
      "kingdom": "晋",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "宝箧",
        "宜室",
        "识度"
      ],
      "summary": "【牌桌适配：拼点】〖宝箧〗：隐匿技，锁定技，当你登场后，你从额外牌堆中获得一张防具牌，然后可以使用之。 〖宜室〗：每回合限一次，当一名其他角色于其出牌阶段内弃置手牌后，你可以令其获得其中的一张牌，然后你获得其余…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_026_pd",
        "gid": "xs_026",
        "label": "宝箧",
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
      "id": "xs_caomao",
      "name": "曹髦",
      "kingdom": "魏",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "潜龙",
        "清正",
        "决进"
      ],
      "summary": "【潜龙】叠「道心」觉醒强化；【限定技·决进】自损1子群攻全敌并获+2战力！",
      "limitedSkills": [
        "xs_juejin"
      ],
      "awakeningSkills": [
        "xs_qianlong"
      ]
    },
    "passive": {
      "initMarkers": [
        {
          "key": "道",
          "count": 2
        }
      ],
      "onPieceLost": {
        "addMarker": "道",
        "draw": 1
      },
      "onTurnStart": {
        "awake": {
          "key": "xs_qianlong",
          "label": "潜龙",
          "markerKey": "道",
          "markerMin": 4,
          "drawOnAwake": 3
        }
      }
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_caomao_juejin",
        "gid": "xs_caomao",
        "label": "决进",
        "tip": "限定技：自损1子对全敌打击并摸2张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 2,
          "combatBonus": 2
        },
        "isLimited": true,
        "limitedKey": "xs_juejin",
        "cost": {
          "sacrificePieces": 1
        }
      }
    ],
    "benchScore": [
      92,
      82
    ]
  },
  {
    "def": {
      "id": "xs_028",
      "name": "成济",
      "kingdom": "魏",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "狂戾",
        "凶肆"
      ],
      "summary": "【牌桌适配：自损棋子爆发 / 限定【凶肆·群攻】】〖狂戾〗：锁定技，出牌阶段开始时，所有其他角色进行判定，结果点数最大和最小的角色获得“狂戾”直到回合结束。出牌阶段内限两次，当你使用牌指定一名拥有“狂戾”的角色为目标后，你弃置你与其各一张牌，…",
      "limitedSkills": [
        "xs_028_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_028_sac",
        "gid": "xs_028",
        "label": "狂戾",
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
        "skillId": "exp_xs_028_lim",
        "gid": "xs_028",
        "label": "凶肆",
        "tip": "限定技：对全体敌方造成1次打击并摸1张",
        "effect": {
          "kind": "aoe_enemies",
          "count": 1,
          "alsoDraw": 1
        },
        "isLimited": true,
        "limitedKey": "xs_028_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "xs_029",
      "name": "史阿",
      "kingdom": "魏",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "登剑",
        "心授"
      ],
      "summary": "【牌桌适配：直接打击】〖登剑〗：每轮限两次，其他角色的结束阶段，你可以将弃牌堆中一张本回合造成过伤害的【杀】置于武将牌上，称为“剑法”。你可以将一张“剑法”当不计入次数的【杀】使用或打出。 〖心授〗：当你每回合首次…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_029_dmg",
        "gid": "xs_029",
        "label": "登剑",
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
      "id": "xs_030",
      "name": "玉真子",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "化境",
        "天授"
      ],
      "summary": "【牌桌适配：直接打击】〖化境〗：游戏开始时，你获得六个额外武器栏。出牌阶段限一次，你可以展示至多四张手牌，然后从游戏外将至多X张专属武器牌置入装备区（X为其中的花色数）。 〖天授〗：锁定技，回合结束时，若你本回合使…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_030_dmg",
        "gid": "xs_030",
        "label": "化境",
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
      "id": "xs_031",
      "name": "夏侯紫萼",
      "kingdom": "群",
      "gender": "female",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "血偿",
        "夺刃"
      ],
      "summary": "【牌桌适配：战力+1 / 拼点】〖血偿〗：出牌阶段限一次，你可以与一名角色拼点，若你：赢，你展示并获得其一张牌，若此牌为装备牌，你视为对其使用一张无距离和次数限制且不计入次数的【杀】；没赢，其对你造成1点伤害，然后你本回合对…",
      "lordSkills": [
        "夺刃"
      ]
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_031_pd",
        "gid": "xs_031",
        "label": "血偿",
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
      "id": "xs_032",
      "name": "张葳",
      "kingdom": "群",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "护众",
        "焚亡"
      ],
      "summary": "【牌桌适配：战力+1 / 直接打击】〖护众〗：当你于出牌阶段内使用【杀】指定其他角色为唯一目标时，你可以摸一张牌并选择一项：1.此【杀】可以多指定一个目标；2.弃置其一张手牌。若此【杀】造成伤害，你本阶段使用【杀】的次数上限+1…"
    },
    "passive": {
      "attackRankBonus": 1
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_032_dmg",
        "gid": "xs_032",
        "label": "护众",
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
      "id": "xs_wangyue",
      "name": "王越",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "剑术",
        "决胜"
      ],
      "summary": "【剑术】帝师剑圣！进攻战力+2且无双；【决胜】与敌拼点赢则打击敌子。"
    },
    "passive": {
      "wushuang": true,
      "attackRankBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_wangyue_jianshu",
        "gid": "xs_wangyue",
        "label": "剑术",
        "tip": "与敌拼点，赢则打击敌方1子",
        "effect": {
          "kind": "pindian_strike"
        }
      }
    ],
    "benchScore": [
      93,
      56
    ]
  },
  {
    "def": {
      "id": "xs_034",
      "name": "李遗",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "教化"
      ],
      "summary": "【牌桌适配：整备进军】〖教化〗：当你或体力值全场最低的角色摸牌后，你可以令其展示所有手牌，然后其从额外牌堆中获得一张本次摸牌未获得的类别的牌（每种类别每回合限一次）。"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_034_cmd",
        "gid": "xs_034",
        "label": "教化",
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
      "id": "xs_035",
      "name": "桥蕤",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 10,
      "skillNames": [
        "狭威",
        "穷技"
      ],
      "summary": "【牌桌适配：战力+1 / 叠「威」】〖狭威〗：游戏开始时，你摸两张牌，然后将两张牌置于武将牌上，称为“威”；你可以如手牌般使用或打出“威”；回合开始时，你移去所有“威”。妄行：准备阶段，你可以将牌堆顶的X+1张牌置于武将牌上，称…"
    },
    "passive": {
      "attackRankBonus": 1,
      "initMarkers": [
        {
          "key": "威",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_035_mk",
        "gid": "xs_035",
        "label": "狭威",
        "tip": "摸1张主牌并叠1枚「威」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "威",
          "count": 1,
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
      "id": "xs_036",
      "name": "诸葛均",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "受嘱",
        "待归",
        "才濡"
      ],
      "summary": "【牌桌适配：铁索横置】〖受嘱〗：出牌阶段开始时，你的同心角色可以交给你两张牌并摸两张牌，然后执行同心：观看牌堆顶的两张牌，然后将其中任意张牌置于牌堆底，将其余牌置入弃牌堆。 〖待归〗：出牌阶段结束时，若你的手牌颜色…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_036_chn",
        "gid": "xs_036",
        "label": "受嘱",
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
      "id": "xs_037",
      "name": "张纮",
      "kingdom": "吴",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "劝迁",
        "柔克"
      ],
      "summary": "【牌桌适配：支援队友】〖劝迁〗：昂扬技，出牌阶段限一次，你可以将至多四张花色各不同的牌展示并交给一名其他角色，若给出的牌数不小于2，你从额外牌堆中获得一张装备牌。然后你选择一项：1.将手牌摸至与其手牌数相同；2.观…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_037_sup",
        "gid": "xs_037",
        "label": "劝迁",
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
      "id": "xs_038",
      "name": "葛玄",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "丹法",
        "灵宝",
        "司道"
      ],
      "summary": "【牌桌适配：叠「丹」】〖丹法〗：当你使用或打出的牌结算结束后，若此牌花色与“丹”均不同，你可以将此牌置于武将牌上，称为“丹”。 〖灵宝〗：出牌阶段，你可以移去两张花色不同的“丹”并摸两张牌，若这两张“丹”：均为红色…"
    },
    "passive": {
      "initMarkers": [
        {
          "key": "丹",
          "count": 1
        }
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_038_mk",
        "gid": "xs_038",
        "label": "丹法",
        "tip": "摸1张主牌并叠1枚「丹」",
        "effect": {
          "kind": "add_marker",
          "markerKey": "丹",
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
      "id": "xs_039",
      "name": "杨众",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "绝途",
        "苦渡",
        "去惑"
      ],
      "summary": "【牌桌适配：复活棋子 / 限定【苦渡·额外回合】】〖绝途〗：锁定技，弃牌阶段开始时，你选择每种花色的手牌各一张，将其余手牌置入弃牌堆。然后你令一名角色弃置一张手牌且你展示手牌，若你没有此花色的手牌，你对其造成1点伤害。 〖苦渡〗：限定技，结束…",
      "limitedSkills": [
        "xs_039_lim"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_039_rev",
        "gid": "xs_039",
        "label": "绝途",
        "tip": "弃1牌复活1枚己方阵亡棋子",
        "effect": {
          "kind": "revive_self"
        },
        "cost": {
          "discardCount": 1
        }
      },
      {
        "skillId": "exp_xs_039_lim",
        "gid": "xs_039",
        "label": "苦渡",
        "tip": "限定技：获得1个额外回合",
        "effect": {
          "kind": "extra_turn"
        },
        "isLimited": true,
        "limitedKey": "xs_039_lim"
      }
    ],
    "benchScore": [
      72,
      64
    ]
  },
  {
    "def": {
      "id": "xs_040",
      "name": "荀淑",
      "kingdom": "群",
      "gender": "male",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "神君",
        "八龙",
        "蹈节"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖神君〗：当一名角色使用【杀】或普通锦囊牌时，你可以展示所有手牌，其中与此牌同名的牌本阶段均称为“神君”牌。本阶段结束时，你可以将“神君”牌数张牌当任意“神君”牌使用。 〖八龙〗：锁定技，当你…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_040_sac",
        "gid": "xs_040",
        "label": "神君",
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
      "id": "xs_041",
      "name": "荀采",
      "kingdom": "群",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "烈誓",
        "点盏",
        "还阴",
        "蹈节"
      ],
      "summary": "【牌桌适配：自损棋子爆发】〖烈誓〗：出牌阶段，你可以选择一项：1.废除判定区并受到你造成的1点火焰伤害；2.展示所有手牌并弃置所有【闪】；3.展示所有手牌并弃置所有【杀】。然后令一名角色选择另一项。 〖点盏〗：锁定技，…"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_041_sac",
        "gid": "xs_041",
        "label": "烈誓",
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
      "id": "xs_042",
      "name": "荀莳",
      "kingdom": "魏",
      "gender": "female",
      "pack": "线上",
      "handLimit": 6,
      "skillNames": [
        "清绝",
        "萦香",
        "蹈节"
      ],
      "summary": "【牌桌适配：上限+2 / 自损棋子爆发】〖清绝〗：锁定技，弃牌阶段开始时，你展示所有手牌，令你每种花色仅一张的手牌本阶段不计入手牌上限。当你的体力值每回合首次变化后，你展示所有手牌并弃置任意张手牌（不能是每种花色仅一张的手牌），然后…"
    },
    "passive": {
      "handLimitBonus": 2
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_042_sac",
        "gid": "xs_042",
        "label": "清绝",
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
      70
    ]
  },
  {
    "def": {
      "id": "xs_wuhu",
      "name": "五虎",
      "kingdom": "蜀",
      "gender": "male",
      "pack": "线上",
      "handLimit": 8,
      "skillNames": [
        "五虎同心"
      ],
      "summary": "【五虎】蜀汉五虎合璧！进攻战力+2、无双、杀闪互换；每回合弃1牌获+1移动+2免费杀！"
    },
    "passive": {
      "wushuang": true,
      "attackRankBonus": 2,
      "cardAsSha": "red",
      "cardAsShan": "sha"
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_wuhu_wuhu",
        "gid": "xs_wuhu",
        "label": "五虎击",
        "tip": "弃1牌获+1移动+2免费杀+1战力",
        "effect": {
          "kind": "grant_move_sha",
          "moves": 1,
          "shas": 2,
          "combatBonus": 1
        },
        "cost": {
          "discardCount": 1
        }
      }
    ],
    "benchScore": [
      98,
      72
    ]
  },
  {
    "def": {
      "id": "xs_044",
      "name": "神庞统",
      "kingdom": "神",
      "gender": "male",
      "pack": "线上",
      "handLimit": 4,
      "skillNames": [
        "鸾锁",
        "凤燎",
        "鹍浴"
      ],
      "summary": "【牌桌适配：转换技【凤燎】 / 铁索横置】〖鸾锁〗：锁定技，你的回合内，所有角色不能弃置手牌且与本回合进入弃牌堆的牌花色均不同的非本回合获得的手牌视为【铁索连环】。 〖凤燎〗：转换技，锁定技，当你使用牌指定一名角色为唯一目标后，阳：你…",
      "conversionSkills": [
        "xs_044_cv"
      ]
    },
    "activeSkills": [
      {
        "skillId": "exp_xs_044_conv",
        "gid": "xs_044",
        "label": "凤燎",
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
        "conversionKey": "xs_044_cv"
      },
      {
        "skillId": "exp_xs_044_chn",
        "gid": "xs_044",
        "label": "鸾锁",
        "tip": "横置敌方并摸1张牌",
        "effect": {
          "kind": "chain_enemy",
          "alsoDraw": 1
        }
      }
    ],
    "benchScore": [
      80,
      72
    ]
  }
];
