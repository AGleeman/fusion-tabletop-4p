import React from 'react';
import { GameState, Seat, SgsCard, formatSeatLabel, isEnemy } from '../engine/types';
import { getSeatPieceCount } from '../engine/boardTopology';
import { getEffectiveHandLimit } from '../engine/gameEngine';
import { GENERALS } from '../engine/generals';
import { SUIT_LABEL, formatTile } from '../engine/mahjong';
import { rankLabel, suitSymbol } from '../engine/junzhengDeck';
import { GeneralPortrait } from './GeneralPortrait';
import { MarkerBar } from './MarkerBar';

export interface InspectInfo {
  title: string;
  subtitle?: string;
  description: string;
}

export interface PlayerTargetSession {
  kind: 'tiesuo' | 'single_trick';
  label: string;
  cardId?: string;
  minTargets: number; // 0 for tiesuo (0 selected = recast!), 1 for others
  maxTargets: number; // 2 for tiesuo, 1 for others
  eligibleSeats: Seat[];
  selectedSeats: Seat[];
}

interface Props {
  state: GameState;
  mySeat?: Seat;
  officeMode: boolean;
  playerTargetSession?: PlayerTargetSession | null;
  onSelectTargetSeat?: (seat: Seat) => void;
  onCatchUno: (targetSeat: Seat) => void;
  onInspect?: (info: InspectInfo) => void;
}

function EquipMiniSlot({
  icon,
  label,
  card,
  onInspect,
}: {
  icon: string;
  label: string;
  card: SgsCard | null;
  onInspect?: (info: InspectInfo) => void;
}) {
  return (
    <div
      className={`opp-eq-slot ${card ? 'filled tappable' : 'empty'} hover-tip-wrap`}
      onClick={
        card && onInspect
          ? (e) => {
              e.stopPropagation();
              onInspect({
                title: `${suitSymbol(card.suit)}${rankLabel(card.rank)} ${card.name}`,
                subtitle: `装备 · ${label}`,
                description: card.description,
              });
            }
          : undefined
      }
    >
      <span className="eq-icon">{icon}</span>
      <span className="eq-name">{card ? card.name : label}</span>
      {card && (
        <div className="hover-tip-card tip-below">
          <div className="ht-title">
            {suitSymbol(card.suit)}{rankLabel(card.rank)} {card.name}
          </div>
          <div className="ht-desc">{card.description}</div>
        </div>
      )}
    </div>
  );
}

export const PlayerPanels: React.FC<Props> = ({
  state,
  mySeat = 0,
  officeMode,
  playerTargetSession,
  onSelectTargetSeat,
  onCatchUno,
  onInspect,
}) => {
  // Relative order: teammate (top), left rival, right rival
  const orderedSeats: Seat[] = [
    ((mySeat + 2) % 4) as Seat,
    ((mySeat + 3) % 4) as Seat,
    ((mySeat + 1) % 4) as Seat,
  ];

  return (
    <div className="opponents-row">
      {orderedSeats.map((s) => {
        const p = state.players[s];
        const gen = GENERALS[p.generalId];
        const secGen = state.dualGenerals && p.secondaryGeneralId && p.secondaryGeneralId !== 'none'
          ? GENERALS[p.secondaryGeneralId]
          : null;
        const displayGenName = secGen ? `${gen.name} + ${secGen.name}` : gen.name;
        const displaySkills = secGen
          ? `${gen.skillNames.join('·')} / ${secGen.skillNames.join('·')}`
          : gen.skillNames.join(' · ');
        const displaySummary = secGen
          ? `【主】${gen.name}：${gen.summary}\n【副】${secGen.name}：${secGen.summary}`
          : gen.summary;
        const canSeePending = Boolean(state.formationMode && (p.seat === mySeat || p.isBot));
        const pieces = getSeatPieceCount(state.board, s);
        const effLimit = getEffectiveHandLimit(p);
        const isCurrent = state.turn > 0 && state.currentSeat === s;
        const seatLabel = formatSeatLabel(s, mySeat, p.isBot, p.name);
        const canCatch = p.mainHand.length === 1 && !p.unoCalled && !p.eliminated;
        const skipped = state.skipSeats.includes(s);
        const isTargetEligible = Boolean(playerTargetSession?.eligibleSeats.includes(s));
        const pickedIdx = playerTargetSession ? playerTargetSession.selectedSeats.indexOf(s) : -1;
        const isTargetPicked = pickedIdx !== -1;
        const dimForTarget = Boolean(playerTargetSession && !isTargetEligible);

        return (
          <div
            key={s}
            onClick={isTargetEligible ? () => onSelectTargetSeat?.(s) : undefined}
            className={`opp-card seat-${s} ${isCurrent ? 'current' : ''} ${p.eliminated ? 'eliminated' : ''} ${isEnemy(mySeat, s) ? 'enemy' : 'ally'} ${isTargetEligible ? 'targetable' : ''} ${isTargetPicked ? 'picked-target' : ''} ${dimForTarget ? 'not-targetable' : ''}`}
          >
            {isTargetEligible && (
              <div className={`target-pick-pill ${isTargetPicked ? 'picked' : ''}`}>
                {isTargetPicked
                  ? `✓ 已选${playerTargetSession!.maxTargets > 1 ? ` ${pickedIdx + 1}` : ''}`
                  : '🎯 点击选中'}
              </div>
            )}
            <div className="opp-top-grid">
              <div
                className="hover-tip-wrap tappable"
                onClick={
                  onInspect
                    ? (e) => {
                        e.stopPropagation();
                        onInspect({
                          title: `${displayGenName} (${gen.gender === 'female' ? '♀' : '♂'}) · [${gen.kingdom}${secGen && secGen.kingdom !== gen.kingdom ? `/${secGen.kingdom}` : ''}]`,
                          subtitle: `手牌上限 ${effLimit}（基础${p.handLimit}${p.unoStack > 0 ? `+UNO叠层${p.unoStack}` : ''}） · ${displaySkills}`,
                          description: displaySummary,
                        });
                      }
                    : undefined
                }
              >
                <div className={secGen ? 'dual-portrait-stack' : ''}>
                  <GeneralPortrait generalId={p.generalId} size="sm" officeMode={officeMode} />
                  {secGen && <GeneralPortrait generalId={p.secondaryGeneralId!} size="sm" officeMode={officeMode} />}
                </div>
                <div className="hover-tip-card tip-below">
                  <div className="ht-title">
                    {displayGenName} · 手牌上限 {effLimit}
                  </div>
                  <div className="ht-skill">{displaySkills}</div>
                  <div className="ht-desc">{displaySummary}</div>
                </div>
              </div>

              <div className="opp-info">
                <div className="opp-head">
                  <div className="opp-title">
                    <span className="opp-dot" />
                    <strong>{seatLabel}</strong>
                    {state.enableGenerals && <span className="opp-gen">{displayGenName}</span>}
                    {canSeePending && p.pendingGeneralId && (
                      <span className="pending-swap-tag">🔄下回→{GENERALS[p.pendingGeneralId].name}</span>
                    )}
                    {canSeePending && state.dualGenerals && p.pendingSecondaryGeneralId && (
                      <span className="pending-swap-tag">🔄副→{GENERALS[p.pendingSecondaryGeneralId].name}</span>
                    )}
                    {p.isBot && p.isManaged ? (
                      <span className="managed-tag">🤖 正在托管中</span>
                    ) : (
                      p.isBot && <span className="bot-tag">AI</span>
                    )}
                    {isCurrent && <span className="turn-now-badge">▶ 当前回合</span>}
                  </div>
                  <div className="opp-hp">
                    {p.eliminated ? '已出局' : `棋:${pieces} · 亡:${p.fallenPieces.length}`}
                  </div>
                </div>

                <div className="opp-stats">
                  <span>主牌:{p.mainHand.length}/{effLimit}</span>
                  <span>麻将:{p.mahjongHand.length}</span>
                  <span className="dq-tag">缺{SUIT_LABEL[p.dingque]}</span>
                  {p.huCount > 0 && <span className="hu-badge">胡×{p.huCount} 🚀</span>}
                  {p.engineerBuffRounds > 0 && (
                    <span className="buff-badge">
                      {p.engineerBuffRounds >= 999 ? '✈️永久工兵' : `✈️工兵${p.engineerBuffRounds}`}
                    </span>
                  )}
                  {p.chained && <span className="chain-badge">⛓连环</span>}
                  {skipped && <span className="skip-badge">⊘下回跳过</span>}
                  {p.flagRevealed && !p.eliminated && <span className="flag-badge">🚩明旗</span>}
                  {p.mainHand.length === 1 && p.unoCalled && <span className="uno-ok-badge">UNO!</span>}
                  {p.unoStack > 0 && <span className="uno-ok-badge">🎴叠×{p.unoStack}</span>}
                  {(p.caocaoBonusSha ?? 0) > 0 && <span className="next-turn-badge">👑蓄杀×{p.caocaoBonusSha}</span>}
                </div>
                <MarkerBar player={p} enableGenerals={state.enableGenerals} compact />
              </div>
            </div>

            <div className="opp-equip-grid">
              <EquipMiniSlot icon="⚔" label="武器" card={p.equipment.weapon} onInspect={onInspect} />
              <EquipMiniSlot icon="🛡" label="防具" card={p.equipment.armor} onInspect={onInspect} />
              <EquipMiniSlot icon="🐎" label="+1马" card={p.equipment.horsePlus} onInspect={onInspect} />
              <EquipMiniSlot icon="🏇" label="-1马" card={p.equipment.horseMinus} onInspect={onInspect} />
            </div>

            <div className="opp-judge-row">
              <span className="zone-mini-label">判定区:</span>
              {p.delayTricks.length === 0 ? (
                <span className="judge-empty">无</span>
              ) : (
                p.delayTricks.map((d) => (
                  <span
                    key={d.id}
                    className="judge-chip hover-tip-wrap tappable"
                    onClick={
                      onInspect
                        ? (e) => {
                            e.stopPropagation();
                            onInspect({
                              title: `⏳ ${d.name}`,
                              subtitle: `延时锦囊（${seatLabel}判定区）`,
                              description: d.description,
                            });
                          }
                        : undefined
                    }
                  >
                    ⏳{d.name}
                    <div className="hover-tip-card tip-below">
                      <div className="ht-title">{d.name}</div>
                      <div className="ht-desc">{d.description}</div>
                    </div>
                  </span>
                ))
              )}
              {p.huTiles && p.huTiles.length > 0 && (
                <span className="opp-meld-set opp-hu-tiles" title="已公开展示的胡牌">
                  <span className="opp-meld-tag hu-tag">胡牌</span>
                  {p.huTiles.map((ht, hi) => (
                    <span key={ht.id || hi} className={`opp-meld-mini suit-${ht.suit} hu-shown`}>
                      {ht.value}{SUIT_LABEL[ht.suit]}
                    </span>
                  ))}
                </span>
              )}
              {p.mahjongMelds.map((m, idx) => {
                const label = m.type === 'peng' ? '碰' : m.type === 'an_gang' ? '暗杠' : m.type === 'bu_gang' ? '补杠' : '明杠';
                return (
                  <span key={idx} className="opp-meld-set" title={`${label}：${formatTile(m.tiles[0])}`}>
                    <span className="opp-meld-tag">{label}</span>
                    {m.tiles.map((mt, ti) => {
                      const faceDown = m.type === 'an_gang' && (ti === 0 || ti === m.tiles.length - 1);
                      return (
                        <span key={mt.id || ti} className={`opp-meld-mini suit-${mt.suit} ${faceDown ? 'facedown' : ''}`}>
                          {faceDown ? '▪' : `${mt.value}${SUIT_LABEL[mt.suit]}`}
                        </span>
                      );
                    })}
                  </span>
                );
              })}
            </div>

            {canCatch && (
              <button
                className="btn btn-danger btn-xs catch-uno-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onCatchUno(s);
                }}
              >
                抓包忘喊 UNO (+2牌)
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
