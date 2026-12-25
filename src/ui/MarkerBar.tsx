import React, { useState } from 'react';
import { AWAKENING_SKILL_LABEL, CONVERSION_SKILL_LABEL, GENERALS, LIMITED_SKILL_LABEL } from '../engine/generals';
import { EquipSlot, GeneralId, SgsCard } from '../engine/types';

export interface MarkerBarPlayerLike {
  generalId: string;
  secondaryGeneralId?: string;
  markerPiles?: Record<string, SgsCard[]>;
  usedLimitedSkills?: string[];
  awakenedSkills?: string[];
  conversionState?: Record<string, 'yang' | 'yin'>;
  missionState?: Record<string, 'active' | 'succeeded' | 'failed'>;
  abolishedEquipSlots?: EquipSlot[];
  abolishedJudgeZone?: boolean;
  turnCombatBonus?: number;
  extraTurnsQueued?: number;
  zuociAvatarGeneralId?: string;
  shuangxiongColor?: 'red' | 'black' | null;
  jushouHandBonus?: number;
  caocaoBonusSha?: number;
}

interface MarkerBarProps {
  player: MarkerBarPlayerLike;
  enableGenerals: boolean;
  compact?: boolean;
}

const PILE_ICON: Record<string, string> = {
  权: '⚖',
  田: '🌾',
  创: '🩸',
  橘: '🍊',
  任: '📜',
  荣: '🏅',
  箜: '🪕',
  梦魇: '💀',
  星: '⭐',
  暴怒: '🔥',
  忍: '🥷',
  军略: '🧭',
  营: '⛺',
  醇: '🍶',
  嗣: '⚔',
  撰: '📜',
  司: '🛡',
  鉴: '🔍',
  琴: '🎵',
  卦: '☯',
  玺: '👑',
  箭: '🏹',
  勇: '🔥',
  军: '🪖',
  计: '🧠',
  策: '📜',
  佐: '⭐',
  灵: '🌿',
  围: '⚔',
  库: '🏛',
  备: '🛡',
  著: '📖',
  志: '🔥',
  伏: '👁',
  魔: '😈',
  勋: '🏅',
  骨: '💀',
  甲: '🛡',
  道: '☯',
  傀: '🎭',
  影: '🌸',
};

const SLOT_ZH: Record<EquipSlot, string> = {
  weapon: '武器',
  armor: '防具',
  horsePlus: '+1马',
  horseMinus: '-1马',
};

function suitLabel(card: SgsCard): string {
  switch (card.suit) {
    case 'spade':
      return '♠';
    case 'heart':
      return '♥';
    case 'club':
      return '♣';
    case 'diamond':
      return '♦';
    case 'uno':
      return card.unoColor === 'red'
        ? '🔴'
        : card.unoColor === 'blue'
          ? '🔵'
          : card.unoColor === 'green'
            ? '🟢'
            : card.unoColor === 'yellow'
              ? '🟡'
              : '🌈';
    default:
      return '🃏';
  }
}

function rankLabel(card: SgsCard): string {
  if (!card.rank) return '';
  if (card.rank === 1) return 'A';
  if (card.rank === 11) return 'J';
  if (card.rank === 12) return 'Q';
  if (card.rank === 13) return 'K';
  if (card.rank === 14) return 'A';
  if (card.rank === 15) return '2';
  return String(card.rank);
}

function isRedSuit(card: SgsCard): boolean {
  return (
    card.suit === 'heart' ||
    card.suit === 'diamond' ||
    (card.suit === 'uno' && (card.unoColor === 'red' || card.unoColor === 'yellow'))
  );
}

export const MarkerBar: React.FC<MarkerBarProps> = ({ player, enableGenerals, compact }) => {
  const [inspectKey, setInspectKey] = useState<string | null>(null);

  if (!enableGenerals) return null;

  const hasId = (id: string) =>
    player.generalId === id ||
    player.secondaryGeneralId === id ||
    (id !== 'zuoci' && player.zuociAvatarGeneralId === id);

  const piles = Object.entries(player.markerPiles ?? {}).filter(([, cards]) => cards && cards.length > 0);
  const limitedUsed = player.usedLimitedSkills ?? [];
  const awakened = player.awakenedSkills ?? [];

  const limitedBadges: Array<{ key: string; label: string; used: boolean }> = [];
  if (hasId('pangtong')) {
    limitedBadges.push({ key: 'niepan', label: '涅槃', used: limitedUsed.includes('niepan') });
  }
  if (hasId('jiaxu')) {
    limitedBadges.push({ key: 'luanwu', label: '乱武', used: limitedUsed.includes('luanwu') });
  }
  if (hasId('zhangxiu')) {
    limitedBadges.push({ key: 'xiongluan', label: '雄乱', used: limitedUsed.includes('xiongluan') });
  }
  if (hasId('shengzhouyu')) {
    limitedBadges.push({ key: 'yeyan', label: '业炎', used: limitedUsed.includes('yeyan') });
  }
  if (hasId('shengluxun')) {
    limitedBadges.push({ key: 'zhanhuo', label: '绽火', used: limitedUsed.includes('zhanhuo') });
  }
  // Auto-add Batch 2+ limited skills from GENERALS metadata
  const seenLim = new Set(limitedBadges.map((x) => x.key));
  for (const gid of [player.generalId, player.secondaryGeneralId]) {
    if (!gid || gid === 'none') continue;
    for (const lk of GENERALS[gid as GeneralId]?.limitedSkills ?? []) {
      if (seenLim.has(lk)) continue;
      seenLim.add(lk);
      limitedBadges.push({ key: lk, label: LIMITED_SKILL_LABEL[lk] ?? lk.replace(/^jie_/, ''), used: limitedUsed.includes(lk) });
    }
  }

  const awakeningBadges: Array<{ key: string; label: string; done: boolean }> = [];
  if (hasId('zhonghui')) {
    const qLen = player.markerPiles?.['权']?.length ?? 0;
    const done = awakened.includes('zili');
    awakeningBadges.push({ key: 'zili', label: done ? '自立已觉醒' : `自立(权${qLen}/3)`, done });
  }
  if (hasId('dengai')) {
    const tLen = player.markerPiles?.['田']?.length ?? 0;
    const done = awakened.includes('zaoxian');
    awakeningBadges.push({ key: 'zaoxian', label: done ? '凿险已觉醒' : `凿险(田${tLen}/3)`, done });
  }
  if (hasId('jiangwei')) {
    const done = awakened.includes('zhiji');
    awakeningBadges.push({ key: 'zhiji', label: done ? '志继已觉醒' : '志继(空手)', done });
  }
  if (hasId('sunce')) {
    const done = awakened.includes('hunzi');
    awakeningBadges.push({ key: 'hunzi', label: done ? '魂姿已觉醒' : '魂姿(亡4子)', done });
  }
  if (hasId('guanqiujian')) {
    const rLen = player.markerPiles?.['荣']?.length ?? 0;
    const done = awakened.includes('hongju');
    awakeningBadges.push({ key: 'hongju', label: done ? '鸿举已觉醒' : `鸿举(荣${rLen}/3)`, done });
  }
  if (hasId('lukang')) {
    const aLen = player.abolishedEquipSlots?.length ?? 0;
    const done = awakened.includes('poshi');
    awakeningBadges.push({ key: 'poshi', label: done ? '破势已觉醒' : `破势(废${aLen}/4)`, done });
  }
  if (hasId('shengsimayi')) {
    const nLen = player.markerPiles?.['忍']?.length ?? 0;
    const done = awakened.includes('baiyin');
    awakeningBadges.push({ key: 'baiyin', label: done ? '拜印已觉醒' : `拜印(忍${nLen}/4)`, done });
  }
  // Auto-add Batch 2+ awakening skills from GENERALS metadata
  const seenAwk = new Set(awakeningBadges.map((x) => x.key));
  for (const gid of [player.generalId, player.secondaryGeneralId]) {
    if (!gid || gid === 'none') continue;
    for (const ak of GENERALS[gid as GeneralId]?.awakeningSkills ?? []) {
      if (seenAwk.has(ak)) continue;
      seenAwk.add(ak);
      const done = awakened.includes(ak);
      const akLabel = AWAKENING_SKILL_LABEL[ak] ?? ak.replace(/^jie_/, '');
      awakeningBadges.push({ key: ak, label: done ? `${akLabel}已觉醒` : akLabel, done });
    }
  }

  const conversionBadges = Object.entries(player.conversionState ?? {}).map(([k, st]) => ({
    key: k,
    label: `${CONVERSION_SKILL_LABEL[k] ?? k}·${st === 'yang' ? '阳' : '阴'}`,
    state: st,
  }));
  const missionLabelMap = new Map<string, string>();
  for (const gid of [player.generalId, player.secondaryGeneralId]) {
    if (!gid || gid === 'none') continue;
    const gd = GENERALS[gid as GeneralId];
    for (const mk of gd?.missionSkills ?? []) {
      missionLabelMap.set(mk, gd?.skillNames?.[0] ?? mk);
    }
  }
  const missionBadges = Object.entries(player.missionState ?? {}).map(([k, st]) => ({
    key: k,
    label: `${missionLabelMap.get(k) ?? k}·${st === 'succeeded' ? '成' : st === 'failed' ? '败' : '行'}`,
    state: st,
  }));
  const abolishedSlots = player.abolishedEquipSlots ?? [];

  const avatarName =
    hasId('zuoci') && player.zuociAvatarGeneralId && player.zuociAvatarGeneralId !== 'none'
      ? GENERALS[player.zuociAvatarGeneralId as GeneralId]?.name
      : undefined;

  const hasAny =
    piles.length > 0 ||
    limitedBadges.length > 0 ||
    awakeningBadges.length > 0 ||
    conversionBadges.length > 0 ||
    missionBadges.length > 0 ||
    abolishedSlots.length > 0 ||
    Boolean(player.abolishedJudgeZone) ||
    Boolean(player.turnCombatBonus && player.turnCombatBonus > 0) ||
    Boolean(player.extraTurnsQueued && player.extraTurnsQueued > 0) ||
    Boolean(avatarName) ||
    Boolean(player.shuangxiongColor) ||
    Boolean(player.jushouHandBonus && player.jushouHandBonus > 0) ||
    Boolean(player.caocaoBonusSha && player.caocaoBonusSha > 0);

  if (!hasAny) return null;

  const inspectedCards = inspectKey ? player.markerPiles?.[inspectKey] ?? [] : [];

  return (
    <div className={`marker-bar ${compact ? 'compact' : ''}`}>
      {piles.map(([key, cards]) => (
        <button
          key={`pile-${key}`}
          type="button"
          className={`marker-chip pile ${inspectKey === key ? 'active' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setInspectKey((prev) => (prev === key ? null : key));
          }}
          title={`点击查看「${key}」叠置牌明细（共 ${cards.length} 张）`}
        >
          {PILE_ICON[key] ?? '📌'} {key} ×{cards.length}
        </button>
      ))}
      {limitedBadges.map((b) => (
        <span
          key={`lim-${b.key}`}
          className={`marker-chip limited ${b.used ? 'used' : 'ready'}`}
          title={b.used ? `限定技【${b.label}】已发动` : `限定技【${b.label}】可用`}
        >
          {b.used ? `✖ ${b.label}·已用` : `🔥 ${b.label}·限定`}
        </span>
      ))}
      {awakeningBadges.map((b) => (
        <span
          key={`awk-${b.key}`}
          className={`marker-chip awakening ${b.done ? 'done' : 'pending'}`}
          title={b.done ? `觉醒技【${b.label}】已觉醒生效` : `觉醒技条件：${b.label}`}
        >
          {b.done ? `⚡ ${b.label}` : `⏳ ${b.label}`}
        </span>
      ))}
      {conversionBadges.map((c) => (
        <span key={`conv-${c.key}`} className={`marker-chip conversion ${c.state}`} title="转换技当前状态">
          ☯ {c.label}
        </span>
      ))}
      {missionBadges.map((m) => (
        <span key={`mis-${m.key}`} className="marker-chip status" title="使命技进度">
          📜 {m.label}
        </span>
      ))}
      {(abolishedSlots.length > 0 || player.abolishedJudgeZone) && (
        <span className="marker-chip abolished" title="已废除栏位（无法装备/置入延时锦囊）">
          🚫 废:{abolishedSlots.map((s) => SLOT_ZH[s]).join('/')}
          {player.abolishedJudgeZone ? `${abolishedSlots.length > 0 ? '/' : ''}判定区` : ''}
        </span>
      )}
      {Boolean(player.turnCombatBonus && player.turnCombatBonus > 0) && (
        <span className="marker-chip status">
          ⚔ 战力+{player.turnCombatBonus}
        </span>
      )}
      {Boolean(player.extraTurnsQueued && player.extraTurnsQueued > 0) && (
        <span className="marker-chip awakening done">
          ⚡ 额外回合×{player.extraTurnsQueued}
        </span>
      )}
      {avatarName && (
        <span className="marker-chip status" title="左慈当前【化身】武将">
          🎭 化身·{avatarName}
        </span>
      )}
      {player.shuangxiongColor && (
        <span className={`marker-chip status ${player.shuangxiongColor === 'red' ? 'red' : 'black'}`}>
          ⚔ 双雄·{player.shuangxiongColor === 'red' ? '红' : '黑'}
        </span>
      )}
      {Boolean(player.jushouHandBonus && player.jushouHandBonus > 0) && (
        <span className="marker-chip status">
          🛡 据守+{player.jushouHandBonus}上限
        </span>
      )}
      {Boolean(player.caocaoBonusSha && player.caocaoBonusSha > 0) && (
        <span className="marker-chip status">
          ⚔ 蓄杀×{player.caocaoBonusSha}
        </span>
      )}
      {inspectKey && inspectedCards.length > 0 && (
        <div className="marker-popover" onClick={(e) => e.stopPropagation()}>
          <div className="marker-popover-head">
            <span>
              {PILE_ICON[inspectKey] ?? '📌'} 「{inspectKey}」标记牌（{inspectedCards.length} 张）
            </span>
            <button type="button" className="marker-popover-close" onClick={() => setInspectKey(null)}>
              ✕
            </button>
          </div>
          <div className="marker-popover-cards">
            {inspectedCards.map((c) => (
              <span key={c.id} className={`marker-card-tag ${isRedSuit(c) ? 'red' : 'black'}`}>
                {suitLabel(c)}
                {rankLabel(c)} {c.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
