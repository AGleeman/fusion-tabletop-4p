import React, { useMemo } from 'react';
import { GameState, PIECE_META, SEAT_SHORT, Seat, isEnemy } from '../engine/types';
import { getOwnSacrificeEligibleNodes } from '../../engine/batch1Generals';
import {
  TOPOLOGY,
  getLegalMoves,
  getMissileEligibleTargets,
  getReviveEligibleNodeIds,
  getTrickEligibleTargets,
} from '../engine/boardTopology';
import {
  canAttackWithChess,
  canBonusAttackWithChess,
  getRemainingChessMoves,
  getScoutEligibleNodeIds,
} from '../engine/gameEngine';
import { BattleEffectOverlay } from './BattleEffectOverlay';

interface Props {
  state: GameState;
  mySeat?: Seat;
  selectedPieceNodeId: string | null;
  godView: boolean;
  officeMode: boolean;
  targetHighlightIds?: Set<string>;
  targetSourceNodeId?: string | null;
  onNodeClick: (nodeId: string) => void;
}

const CELL_X = 68;
const CELL_Y = 44;
const PAD_X = 48;
const PAD_Y = 34;
const GAP_Y = 26;
const VIEW_W = PAD_X * 2 + 4 * CELL_X;
const VIEW_H = PAD_Y * 2 + 11 * CELL_Y + GAP_Y;

const coordX = (c: number) => PAD_X + c * CELL_X;
const coordY = (r: number) => PAD_Y + r * CELL_Y + (r >= 6 ? GAP_Y : 0);

const GUOFENG_SEAT_COLORS: Record<Seat, string> = {
  0: '#a83228',
  1: '#264d73',
};

const GUOFENG_DARK_COLORS: Record<Seat, string> = {
  0: '#64201a',
  1: '#193552',
};

const OFFICE_SEAT_COLORS: Record<Seat, string> = {
  0: '#a83228',
  1: '#264d73',
};

const OFFICE_DARK_COLORS: Record<Seat, string> = {
  0: '#f1d4d0',
  1: '#cfe0ee',
};

export const LuzhanqiBoard: React.FC<Props> = ({
  state,
  mySeat = 0,
  selectedPieceNodeId,
  godView,
  officeMode,
  targetHighlightIds,
  targetSourceNodeId,
  onNodeClick,
}) => {
  const enemySeat: Seat = mySeat === 0 ? 1 : 0;
  const flip = mySeat === 1;
  const nodeX = (c: number) => coordX(flip ? 4 - c : c);
  const nodeY = (r: number) => coordY(flip ? 11 - r : r);
  const seatAnchor: Record<Seat, [number, number]> = {
    0: [nodeX(2), nodeY(11)],
    1: [nodeX(2), nodeY(0)],
  };

  const isMissileMode =
    state.pendingPrompt?.kind === 'MISSILE_TARGET' && state.pendingPrompt.queue[0] === mySeat;
  const isPickOutsideMode =
    state.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE' && state.pendingPrompt.pickerSeat === mySeat;
  const isReviveNodeMode =
    state.pendingPrompt?.kind === 'REVIVE_NODE_PICK' && state.pendingPrompt.pickerSeat === mySeat;
  const isScoutMode =
    state.pendingPrompt?.kind === 'SCOUT_PIECE_PICK' && state.pendingPrompt.pickerSeat === mySeat;
  const isSacrificeMode =
    state.pendingPrompt?.kind === 'SACRIFICE_PIECE_PICK' && state.pendingPrompt.seat === mySeat;

  const scoutTargets = useMemo(() => {
    if (isScoutMode) return new Set(getScoutEligibleNodeIds(state.board, mySeat));
    return new Set<string>();
  }, [isScoutMode, state.board, mySeat]);

  const reviveTargets = useMemo(() => {
    if (isReviveNodeMode && state.pendingPrompt?.kind === 'REVIVE_NODE_PICK') {
      return new Set(getReviveEligibleNodeIds(state.board, state.pendingPrompt.targetSeat, state.pendingPrompt.pieceKind));
    }
    return new Set<string>();
  }, [isReviveNodeMode, state.board, state.pendingPrompt]);

  const missileTargets = useMemo(() => {
    if (isSacrificeMode) return new Set(getOwnSacrificeEligibleNodes(state.board, mySeat));
    if (isMissileMode) return new Set(getMissileEligibleTargets(state.board, mySeat));
    if (isPickOutsideMode && state.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE') {
      const tgt = state.pendingPrompt.targetSeat;
      if (tgt === 'any_enemy') return new Set(getTrickEligibleTargets(state.board, enemySeat));
      return new Set(getTrickEligibleTargets(state.board, tgt));
    }
    return new Set<string>();
  }, [isMissileMode, isPickOutsideMode, state.board, state.pendingPrompt, mySeat, enemySeat]);

  const hasTrickHighlights = Boolean(targetHighlightIds && targetHighlightIds.size > 0);
  const allowAttack = useMemo(() => canAttackWithChess(state, mySeat), [state, mySeat]);

  const legalMoves = useMemo(() => {
    if (!selectedPieceNodeId || state.pendingPrompt || state.currentSeat !== mySeat || state.turnPhase !== 'action') {
      return new Set<string>();
    }
    const p = state.players[mySeat];
    const hasMoveQuota = getRemainingChessMoves(state, mySeat) > 0;
    const canBonusAttack = canBonusAttackWithChess(state, mySeat);
    if (!hasMoveQuota && !canBonusAttack) return new Set<string>();
    const all = getLegalMoves(state.board, selectedPieceNodeId, mySeat, p.engineerBuffRounds > 0);
    return new Set(hasMoveQuota ? all : all.filter((toId) => Boolean(state.board[toId])));
  }, [selectedPieceNodeId, state, mySeat]);

  const edges = useMemo(() => {
    const roadLines: Array<{ x1: number; y1: number; x2: number; y2: number; key: string }> = [];
    const railLines: Array<{ x1: number; y1: number; x2: number; y2: number; key: string }> = [];
    const seenRoad = new Set<string>();
    const seenRail = new Set<string>();

    for (const node of TOPOLOGY.nodeList) {
      for (const nb of TOPOLOGY.roadAdj[node.id] || []) {
        const key = [node.id, nb].sort().join('|');
        if (seenRoad.has(key)) continue;
        seenRoad.add(key);
        const t = TOPOLOGY.nodes[nb];
        roadLines.push({ key, x1: nodeX(node.c), y1: nodeY(node.r), x2: nodeX(t.c), y2: nodeY(t.r) });
      }
      for (const nb of TOPOLOGY.railAdj[node.id] || []) {
        const key = [node.id, nb].sort().join('|');
        if (seenRail.has(key)) continue;
        seenRail.add(key);
        const t = TOPOLOGY.nodes[nb];
        railLines.push({ key, x1: nodeX(node.c), y1: nodeY(node.r), x2: nodeX(t.c), y2: nodeY(t.r) });
      }
    }
    return { roadLines, railLines };
  }, [flip]);

  const palette = officeMode ? OFFICE_SEAT_COLORS : GUOFENG_SEAT_COLORS;
  const darkPalette = officeMode ? OFFICE_DARK_COLORS : GUOFENG_DARK_COLORS;
  const engineerBuff = state.players[mySeat].engineerBuffRounds > 0;
  const lastMissile = state.lastMissile;
  const showMissileAnim = lastMissile && !officeMode && Date.now() - lastMissile.timestamp < 1400;
  const riverY = (coordY(5) + coordY(6)) / 2;

  return (
    <div className={`board-wrap board-2p-wrap ${isMissileMode || isPickOutsideMode || isReviveNodeMode || isScoutMode || hasTrickHighlights ? 'missile-cursor' : ''}`}>
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="lzq-svg lzq-svg-2p">
        <rect
          x={0}
          y={0}
          width={VIEW_W}
          height={VIEW_H}
          rx={12}
          fill={officeMode ? '#f8fafc' : '#e7dac0'}
          stroke={officeMode ? '#cbd5e1' : '#cfa454'}
          strokeWidth={officeMode ? 2 : 5}
        />
        {!officeMode && (
          <rect
            x={8}
            y={8}
            width={VIEW_W - 16}
            height={VIEW_H - 16}
            rx={8}
            fill="none"
            stroke="#8a6536"
            strokeWidth={1.5}
          />
        )}

        <rect
          x={coordX(0) - 30}
          y={coordY(0) - 22}
          width={4 * CELL_X + 60}
          height={5 * CELL_Y + 44}
          rx={8}
          fill={officeMode ? '#eef2f6' : enemySeat === 1 ? 'rgba(38,77,115,0.09)' : 'rgba(168,50,40,0.09)'}
        />
        <rect
          x={coordX(0) - 30}
          y={coordY(6) - 22}
          width={4 * CELL_X + 60}
          height={5 * CELL_Y + 44}
          rx={8}
          fill={officeMode ? '#eef2f6' : mySeat === 0 ? 'rgba(168,50,40,0.09)' : 'rgba(38,77,115,0.09)'}
        />

        {edges.roadLines.map((l) => (
          <line
            key={`rd_${l.key}`}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke={officeMode ? '#cbd5e1' : '#8b7355'}
            strokeWidth={1.8}
          />
        ))}

        {edges.railLines.map((l) => (
          <g key={`rl_${l.key}`}>
            <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={officeMode ? '#64748b' : '#4a3b2c'} strokeWidth={4.6} strokeLinecap="round" />
            <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={officeMode ? '#f8fafc' : '#efe3cb'} strokeWidth={2} strokeDasharray="6 4" />
          </g>
        ))}

        {TOPOLOGY.mountainGaps.map((m, idx) => (
          <g key={idx} transform={`translate(${nodeX(m.c)}, ${riverY})`}>
            <rect x={-24} y={-12} width={48} height={24} rx={5} fill={officeMode ? '#e2e8f0' : '#6c584c'} stroke={officeMode ? '#94a3b8' : '#3a2d24'} strokeWidth={1.5} />
            <text y={4} textAnchor="middle" fontSize={11} fontWeight={800} fill={officeMode ? '#334155' : '#fef3c7'}>山界</text>
          </g>
        ))}

        <text x={coordX(2)} y={coordY(0) - 18} textAnchor="middle" className="board-seat-tag">
          {SEAT_SHORT[enemySeat]}军（{state.players[enemySeat].isBot ? 'AI' : '对手'}）
        </text>
        <text x={coordX(2)} y={coordY(11) + 27} textAnchor="middle" className="board-seat-tag">
          {SEAT_SHORT[mySeat]}军（我方）
        </text>

        {TOPOLOGY.nodeList.map((node) => {
          const x = nodeX(node.c);
          const y = nodeY(node.r);
          const piece = state.board[node.id];
          const isSelected = selectedPieceNodeId === node.id;
          const isLegal = legalMoves.has(node.id);
          const isMissileTgt = missileTargets.has(node.id);
          const isReviveTgt = reviveTargets.has(node.id);
          const isScoutTgt = scoutTargets.has(node.id);
          const isTrickTgt = Boolean(targetHighlightIds?.has(node.id));
          const isTrickSrc = targetSourceNodeId === node.id;
          const isLastCombat = state.lastCombatNodeId === node.id;
          const isEnemyTarget = Boolean(piece && isEnemy(mySeat, piece.owner));

          const showFace = !piece ? false : godView || piece.owner === mySeat || piece.revealed;

          return (
            <g
              key={node.id}
              transform={`translate(${x}, ${y})`}
              onClick={() => onNodeClick(node.id)}
              style={{ cursor: piece || isLegal || isMissileTgt || isReviveTgt || isScoutTgt || isTrickTgt ? 'pointer' : 'default' }}
            >
              {node.kind === 'camp' && (
                <circle r={17} fill={officeMode ? '#e2e8f0' : '#f3e7ce'} stroke={officeMode ? '#94a3b8' : '#a83228'} strokeWidth={2.2} />
              )}
              {node.kind === 'hq' && (
                <polygon points="-22,-14 22,-14 18,14 0,18 -18,14" fill={officeMode ? '#e2e8f0' : '#4a2c18'} stroke={officeMode ? '#64748b' : '#d8b263'} strokeWidth={2.4} />
              )}
              {node.kind === 'normal' && (
                <rect x={-22} y={-13} width={44} height={26} rx={4} fill={officeMode ? '#ffffff' : '#f3e8cf'} stroke={isLastCombat ? '#c2410c' : officeMode ? '#cbd5e1' : '#8b7355'} strokeWidth={isLastCombat ? 2.4 : 1.2} />
              )}

              {isLegal && !piece && (
                <circle r={10} fill={engineerBuff ? 'rgba(56,189,248,0.45)' : 'rgba(52,211,153,0.45)'} stroke={engineerBuff ? '#38bdf8' : '#34d399'} strokeWidth={2.2} />
              )}

              {isReviveTgt && !piece && (
                <g pointerEvents="none">
                  <circle
                    r={node.kind === 'camp' ? 18 : 14}
                    fill="rgba(250,204,21,0.32)"
                    stroke="#10b981"
                    strokeWidth={2.8}
                    className={!officeMode ? 'pulse-target' : undefined}
                  />
                  <text y={4} textAnchor="middle" fontSize={12} fontWeight={800} fill={officeMode ? '#0f172a' : '#fef08a'}>
                    复
                  </text>
                </g>
              )}

              {piece && (
                <g>
                  <rect
                    x={-24}
                    y={-14}
                    width={48}
                    height={28}
                    rx={5}
                    fill={showFace ? (officeMode ? '#f8fafc' : palette[piece.owner]) : darkPalette[piece.owner]}
                    stroke={
                      isMissileTgt || isTrickTgt
                        ? '#ef4444'
                        : isTrickSrc || isSelected
                          ? '#fde047'
                          : isLegal && isEnemyTarget
                            ? allowAttack ? '#fb7185' : '#f59e0b'
                            : officeMode ? palette[piece.owner] : showFace ? '#f1f5f9' : palette[piece.owner]
                    }
                    strokeWidth={isSelected || isMissileTgt || isTrickTgt || isTrickSrc || (isLegal && isEnemyTarget) ? 3 : 1.6}
                    strokeDasharray={isLegal && isEnemyTarget && !allowAttack ? '4 2' : undefined}
                    className={!officeMode && (isMissileTgt || isTrickTgt) ? 'pulse-target' : undefined}
                  />
                  {officeMode && (
                    <rect x={-23} y={-13} width={46} height={4} rx={1} fill={palette[piece.owner]} />
                  )}
                  <text y={4} textAnchor="middle" fontSize={showFace ? 12.5 : 11} fontWeight={700} fill={officeMode ? '#1e293b' : showFace ? '#ffffff' : '#e2e8f0'} style={{ userSelect: 'none', pointerEvents: 'none' }}>
                    {showFace ? PIECE_META[piece.kind].label : '暗棋'}
                  </text>
                  {piece.revealed && isEnemy(mySeat, piece.owner) && !officeMode && (
                    <circle cx={19} cy={-10} r={3.2} fill="#fde047" />
                  )}
                  {isLegal && isEnemyTarget && (
                    <text x={18} y={-8} fontSize={10} fill={allowAttack ? '#fef08a' : '#fdba74'} textAnchor="middle" pointerEvents="none">
                      {allowAttack ? '⚔' : '↩'}
                    </text>
                  )}
                </g>
              )}

              {(isMissileTgt || isTrickTgt) && (
                <g pointerEvents="none">
                  <rect x={-27} y={-17} width={54} height={34} rx={6} fill="none" stroke="#ef4444" strokeWidth={1.8} strokeDasharray="4 3" />
                </g>
              )}
              {isScoutTgt && (
                <g pointerEvents="none">
                  <rect
                    x={-27}
                    y={-17}
                    width={54}
                    height={34}
                    rx={6}
                    fill="rgba(20,184,166,0.2)"
                    stroke="#14b8a6"
                    strokeWidth={2.5}
                    strokeDasharray="4 2"
                    className={!officeMode ? 'pulse-target' : undefined}
                  />
                  <text y={-19} textAnchor="middle" fontSize={11}>
                    {officeMode ? '查' : '🔍'}
                  </text>
                </g>
              )}
              {isTrickSrc && (
                <g pointerEvents="none">
                  <rect x={-27} y={-17} width={54} height={34} rx={6} fill="none" stroke="#fde047" strokeWidth={2.2} />
                </g>
              )}
            </g>
          );
        })}

        {showMissileAnim && lastMissile && TOPOLOGY.nodes[lastMissile.targetNodeId] && (() => {
          const [sx, sy] = seatAnchor[lastMissile.fromSeat];
          const tn = TOPOLOGY.nodes[lastMissile.targetNodeId];
          const tx = nodeX(tn.c);
          const ty = nodeY(tn.r);
          return (
            <g pointerEvents="none" className="missile-fx">
              <line x1={sx} y1={sy} x2={tx} y2={ty} stroke="#fb923c" strokeWidth={3} strokeDasharray="8 6" />
              <circle cx={tx} cy={ty} r={24} fill="rgba(239,68,68,0.35)" stroke="#fbbf24" strokeWidth={3} />
              <text x={tx} y={ty - 24} textAnchor="middle" fill="#fef08a" fontSize={12} fontWeight={700}>
                💥 {lastMissile.destroyedLabel}
              </text>
            </g>
          );
        })()}
      </svg>

      <BattleEffectOverlay effect={state.lastEffect} officeMode={officeMode} />
    </div>
  );
};
