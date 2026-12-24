import React, { useState } from 'react';
import { GENERALS } from '../engine/generals';
import { GeneralId, SgsCard } from '../engine/types';

export interface MarkerBarPlayerLike {
  generalId: string;
  secondaryGeneralId?: string;
  markerPiles?: Record<string, SgsCard[]>;
  usedLimitedSkills?: string[];
  awakenedSkills?: string[];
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

  const avatarName =
    hasId('zuoci') && player.zuociAvatarGeneralId && player.zuociAvatarGeneralId !== 'none'
      ? GENERALS[player.zuociAvatarGeneralId as GeneralId]?.name
      : undefined;

  const hasAny =
    piles.length > 0 ||
    limitedBadges.length > 0 ||
    awakeningBadges.length > 0 ||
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
