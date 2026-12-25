import React, { useMemo } from 'react';
import {
  GameState,
  PIECE_META,
  SEAT_SHORT,
  Seat,
  isEnemy,
} from '../engine/types';
import { getOwnSacrificeEligibleNodes } from '../engine/batch1Generals';
import { TOPOLOGY, getLegalMoves, getMissileEligibleTargets, getReviveEligibleNodeIds, getTrickEligibleTargets } from '../engine/boardTopology';
import { canAttackWithChess, canBonusAttackWithChess, getRemainingChessMoves, getScoutEligibleNodeIds } from '../engine/gameEngine';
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

const CELL = 38;
const PAD = 30;
const SIZE = PAD * 2 + 16 * CELL;

const coordX = (c: number) => PAD + c * CELL;
const coordY = (r: number) => PAD + r * CELL;

const GUOFENG_SEAT_COLORS: Record<Seat, string> = {
  0: '#a83228', // 朱砂红
  1: '#264d73', // 靛青蓝
  2: '#2d6a4f', // 竹翠绿
  3: '#b07d24', // 赭石黄
};

const GUOFENG_DARK_COLORS: Record<Seat, string> = {
  0: '#64201a',
  1: '#193552',
  2: '#1b4332',
  3: '#684815',
};

const OFFICE_SEAT_COLORS: Record<Seat, string> = {
  0: '#a83228',
  1: '#264d73',
  2: '#2d6a4f',
  3: '#b07d24',
};

const OFFICE_DARK_COLORS: Record<Seat, string> = {
  0: '#f1d4d0',
  1: '#cfe0ee',
  2: '#cde8da',
  3: '#f2e1be',
};

const SEAT_ANCHOR: Record<Seat, [number, number]> = {
  0: [coordX(8), coordY(16)],
  1: [coordX(16), coordY(8)],
  2: [coordX(8), coordY(0)],
  3: [coordX(0), coordY(8)],
};

function seatRelLabel(mySeat: Seat, targetSeat: Seat): string {
  const base = `${SEAT_SHORT[targetSeat]}军`;
  if (targetSeat === mySeat) return `${base}（我方）`;
  if (!isEnemy(mySeat, targetSeat)) return `${base}（队友）`;
  return `${base}（敌）`;
}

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
  const isMissileMode =
    state.pendingPrompt?.kind === 'MISSILE_TARGET' &&
    state.pendingPrompt.queue[0] === mySeat;
  const isPickOutsideMode =
    state.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE' &&
    state.pendingPrompt.pickerSeat === mySeat;
  const isReviveNodeMode =
    state.pendingPrompt?.kind === 'REVIVE_NODE_PICK' &&
    state.pendingPrompt.pickerSeat === mySeat;
  const isScoutMode =
    state.pendingPrompt?.kind === 'SCOUT_PIECE_PICK' &&
    state.pendingPrompt.pickerSeat === mySeat;
  const isSacrificeMode =
    state.pendingPrompt?.kind === 'SACRIFICE_PIECE_PICK' &&
    state.pendingPrompt.seat === mySeat;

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
      if (tgt === 'any_enemy') {
        const union = new Set<string>();
        for (const pl of state.players) {
          if (!pl.eliminated && isEnemy(mySeat, pl.seat)) {
            for (const nid of getTrickEligibleTargets(state.board, pl.seat)) union.add(nid);
          }
        }
        return union;
      }
      return new Set(getTrickEligibleTargets(state.board, tgt));
    }
    return new Set<string>();
  }, [isMissileMode, isPickOutsideMode, state.board, state.pendingPrompt, mySeat, state.players]);

  const hasTrickHighlights = Boolean(targetHighlightIds && targetHighlightIds.size > 0);

  const allowAttack = useMemo(() => canAttackWithChess(state, mySeat), [state, mySeat]);

  const legalMoves = useMemo(() => {
    if (!selectedPieceNodeId || state.pendingPrompt || state.currentSeat !== mySeat || state.turnPhase !== 'action') {
      return new Set<string>();
    }
    const p = state.players[mySeat];
    const hasMoveQuota = getRemainingChessMoves(state, mySeat) > 0;
    const canBonusAttack = canBonusAttackWithChess(state, mySeat);
    if (!hasMoveQuota && !canBonusAttack) {
      return new Set<string>();
    }
    const all = getLegalMoves(state.board, selectedPieceNodeId, mySeat, p.engineerBuffRounds > 0);
    return new Set(hasMoveQuota ? all : all.filter((toId) => Boolean(state.board[toId])));
  }, [selectedPieceNodeId, state, mySeat]);

  const edges = useMemo(() => {
    const roadLines: Array<{ x1: number; y1: number; x2: number; y2: number; key: string }> = [];
    const railLines: Array<{ x1: number; y1: number; x2: number; y2: number; key: string }> = [];
    const seenRoad = new Set<string>();
    const seenRail = new Set<string>();

    const cornerKeys = new Set(
      TOPOLOGY.cornerPairs.map(([a, b]) => [a, b].sort().join('|'))
    );

    for (const node of TOPOLOGY.nodeList) {
      for (const nb of TOPOLOGY.roadAdj[node.id] || []) {
        const key = [node.id, nb].sort().join('|');
        if (seenRoad.has(key) || cornerKeys.has(key)) continue;
        seenRoad.add(key);
        const target = TOPOLOGY.nodes[nb];
        roadLines.push({
          key,
          x1: coordX(node.c),
          y1: coordY(node.r),
          x2: coordX(target.c),
          y2: coordY(target.r),
        });
      }
      for (const nb of TOPOLOGY.railAdj[node.id] || []) {
        const key = [node.id, nb].sort().join('|');
        if (seenRail.has(key) || cornerKeys.has(key)) continue;
        seenRail.add(key);
        const target = TOPOLOGY.nodes[nb];
        railLines.push({
          key,
          x1: coordX(node.c),
          y1: coordY(node.r),
          x2: coordX(target.c),
          y2: coordY(target.r),
        });
      }
    }
    return { roadLines, railLines };
  }, []);

  const cornerArcs = useMemo(() => {
    return TOPOLOGY.cornerPairs.map(([a, b], i) => {
      const na = TOPOLOGY.nodes[a];
      const nb = TOPOLOGY.nodes[b];
      const x1 = coordX(na.c);
      const y1 = coordY(na.r);
      const x2 = coordX(nb.c);
      const y2 = coordY(nb.r);
      const cx = (x1 + x2) / 2 + (na.c < 8 ? -16 : 16);
      const cy = (y1 + y2) / 2 + (na.r > 8 ? 16 : -16);
      return { key: `arc_${i}`, d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}` };
    });
  }, []);

  const palette = officeMode ? OFFICE_SEAT_COLORS : GUOFENG_SEAT_COLORS;
  const darkPalette = officeMode ? OFFICE_DARK_COLORS : GUOFENG_DARK_COLORS;
  const engineerBuff = state.players[mySeat].engineerBuffRounds > 0;
  const lastMissile = state.lastMissile;
  const showMissileAnim =
    lastMissile && !officeMode && Date.now() - lastMissile.timestamp < 1400;

  return (
    <div className={`board-wrap ${isMissileMode || isPickOutsideMode || isReviveNodeMode || isScoutMode || hasTrickHighlights ? 'missile-cursor' : ''}`}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="lzq-svg">
        {/* 国风红木鎏金外框 + 宣纸古卷棋盘 */}
        <rect
          x={0}
          y={0}
          width={SIZE}
          height={SIZE}
          rx={12}
          fill={officeMode ? '#f8fafc' : '#e7dac0'}
          stroke={officeMode ? '#cbd5e1' : '#cfa454'}
          strokeWidth={officeMode ? 2 : 5}
        />
        {!officeMode && (
          <rect
            x={8}
            y={8}
            width={SIZE - 16}
            height={SIZE - 16}
            rx={8}
            fill="none"
            stroke="#8a6536"
            strokeWidth={1.5}
          />
        )}

        {/* Subtle camp territory shading */}
        {[
          { x: coordX(5.6), y: coordY(10.6), w: CELL * 4.8, h: CELL * 5.8, fill: officeMode ? '#eef2f6' : 'rgba(168,50,40,0.09)' },
          { x: coordX(10.6), y: coordY(5.6), w: CELL * 5.8, h: CELL * 4.8, fill: officeMode ? '#eef2f6' : 'rgba(38,77,115,0.09)' },
          { x: coordX(5.6), y: coordY(-0.4), w: CELL * 4.8, h: CELL * 5.8, fill: officeMode ? '#eef2f6' : 'rgba(45,106,79,0.09)' },
          { x: coordX(-0.4), y: coordY(5.6), w: CELL * 5.8, h: CELL * 4.8, fill: officeMode ? '#eef2f6' : 'rgba(176,125,36,0.1)' },
        ].map((box, idx) => (
          <rect key={idx} x={box.x} y={box.y} width={box.w} height={box.h} rx={8} fill={box.fill} />
        ))}

        {/* Roads */}
        {edges.roadLines.map((l) => (
          <line
            key={`rd_${l.key}`}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke={officeMode ? '#cbd5e1' : '#8b7355'}
            strokeWidth={1.6}
          />
        ))}

        {/* Railways */}
        {edges.railLines.map((l) => (
          <g key={`rl_${l.key}`}>
            <line
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke={officeMode ? '#64748b' : '#4a3b2c'}
              strokeWidth={4.2}
              strokeLinecap="round"
            />
            <line
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke={officeMode ? '#f8fafc' : '#efe3cb'}
              strokeWidth={1.8}
              strokeDasharray="5 4"
            />
          </g>
        ))}

        {/* Outer curved corner rail arcs */}
        {cornerArcs.map((arc) => (
          <g key={arc.key}>
            <path
              d={arc.d}
              fill="none"
              stroke={officeMode ? '#64748b' : '#9c6e26'}
              strokeWidth={4.2}
            />
            <path
              d={arc.d}
              fill="none"
              stroke={officeMode ? '#f8fafc' : '#efe3cb'}
              strokeWidth={1.8}
              strokeDasharray="5 4"
            />
          </g>
        ))}

        {/* Camp seat labels relative to mySeat */}
        <text x={coordX(8)} y={coordY(16) + 22} textAnchor="middle" className="board-seat-tag">
          {seatRelLabel(mySeat, 0)}
        </text>
        <text x={coordX(8)} y={coordY(0) - 14} textAnchor="middle" className="board-seat-tag">
          {seatRelLabel(mySeat, 2)}
        </text>
        <text x={coordX(0) - 16} y={coordY(8)} textAnchor="middle" transform={`rotate(-90 ${coordX(0) - 16} ${coordY(8)})`} className="board-seat-tag">
          {seatRelLabel(mySeat, 3)}
        </text>
        <text x={coordX(16) + 16} y={coordY(8)} textAnchor="middle" transform={`rotate(90 ${coordX(16) + 16} ${coordY(8)})`} className="board-seat-tag">
          {seatRelLabel(mySeat, 1)}
        </text>

        {/* Nodes & Pieces */}
        {TOPOLOGY.nodeList.map((node) => {
          const x = coordX(node.c);
          const y = coordY(node.r);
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

          const showFace =
            !piece
              ? false
              : godView ||
                !isEnemy(mySeat, piece.owner) ||
                piece.revealed;

          return (
            <g
              key={node.id}
              transform={`translate(${x}, ${y})`}
              onClick={() => onNodeClick(node.id)}
              style={{ cursor: piece || isLegal || isMissileTgt || isReviveTgt || isScoutTgt || isTrickTgt ? 'pointer' : 'default' }}
            >
              {node.kind === 'camp' && (
                <circle
                  r={14}
                  fill={officeMode ? '#e2e8f0' : '#f3e7ce'}
                  stroke={officeMode ? '#94a3b8' : '#a83228'}
                  strokeWidth={2}
                />
              )}
              {node.kind === 'hq' && (
                <polygon
                  points="-15,-12 15,-12 12,13 0,16 -12,13"
                  fill={officeMode ? '#e2e8f0' : '#4a2c18'}
                  stroke={officeMode ? '#64748b' : '#d8b263'}
                  strokeWidth={2.2}
                />
              )}
              {node.kind === 'center' && (
                <rect
                  x={-11}
                  y={-11}
                  width={22}
                  height={22}
                  rx={4}
                  fill={officeMode ? '#f1f5f9' : '#dfd0b0'}
                  stroke={officeMode ? '#94a3b8' : '#7a5c38'}
                  strokeWidth={1.5}
                />
              )}
              {node.kind === 'normal' && (
                <rect
                  x={-13}
                  y={-10}
                  width={26}
                  height={20}
                  rx={3}
                  fill={officeMode ? '#ffffff' : '#f3e8cf'}
                  stroke={isLastCombat ? '#c2410c' : officeMode ? '#cbd5e1' : '#8b7355'}
                  strokeWidth={isLastCombat ? 2.2 : 1.1}
                />
              )}

              {isLegal && !piece && (
                <circle
                  r={8}
                  fill={engineerBuff ? 'rgba(56,189,248,0.45)' : 'rgba(52,211,153,0.45)'}
                  stroke={engineerBuff ? '#38bdf8' : '#34d399'}
                  strokeWidth={2}
                />
              )}

              {isReviveTgt && !piece && (
                <g pointerEvents="none">
                  <circle
                    r={node.kind === 'camp' ? 15 : 12}
                    fill="rgba(250,204,21,0.32)"
                    stroke="#10b981"
                    strokeWidth={2.6}
                    className={!officeMode ? 'pulse-target' : undefined}
                  />
                  <text y={4} textAnchor="middle" fontSize={11} fontWeight={800} fill={officeMode ? '#0f172a' : '#fef08a'}>
                    复
                  </text>
                </g>
              )}

              {piece && (
                <g>
                  <rect
                    x={-15}
                    y={-12}
                    width={30}
                    height={24}
                    rx={4}
                    fill={
                      showFace
                        ? officeMode
                          ? '#f8fafc'
                          : palette[piece.owner]
                        : darkPalette[piece.owner]
                    }
                    stroke={
                      isMissileTgt || isTrickTgt
                        ? '#ef4444'
                        : isTrickSrc || isSelected
                          ? '#fde047'
                          : isLegal && isEnemyTarget
                            ? allowAttack
                              ? '#fb7185'
                              : '#f59e0b'
                            : officeMode
                              ? palette[piece.owner]
                              : showFace
                                ? '#f1f5f9'
                                : palette[piece.owner]
                    }
                    strokeWidth={isSelected || isMissileTgt || isTrickTgt || isTrickSrc || (isLegal && isEnemyTarget) ? 2.8 : 1.5}
                    strokeDasharray={isLegal && isEnemyTarget && !allowAttack ? '4 2' : undefined}
                    className={
                      !officeMode && (isMissileTgt || isTrickTgt)
                        ? 'pulse-target'
                        : undefined
                    }
                  />
                  {officeMode && (
                    <rect x={-14} y={-11} width={28} height={3.5} rx={1} fill={palette[piece.owner]} />
                  )}
                  <text
                    y={4}
                    textAnchor="middle"
                    fontSize={showFace ? 11 : 10}
                    fontWeight={700}
                    fill={
                      officeMode
                        ? '#1e293b'
                        : showFace
                          ? '#ffffff'
                          : '#e2e8f0'
                    }
                    style={{ userSelect: 'none', pointerEvents: 'none' }}
                  >
                    {showFace ? PIECE_META[piece.kind].label : '暗'}
                  </text>
                  {piece.revealed && isEnemy(mySeat, piece.owner) && !officeMode && (
                    <circle cx={12} cy={-9} r={3} fill="#fde047" />
                  )}
                  {isLegal && isEnemyTarget && (
                    <text x={11} y={-8} fontSize={9} fill={allowAttack ? '#fef08a' : '#fdba74'} textAnchor="middle" pointerEvents="none">
                      {allowAttack ? '⚔' : '↩'}
                    </text>
                  )}
                </g>
              )}

              {(isMissileTgt || isTrickTgt) && (
                <g pointerEvents="none">
                  <circle r={16} fill="none" stroke="#ef4444" strokeWidth={1.6} strokeDasharray="3 3" />
                  <line x1={-19} y1={0} x2={-11} y2={0} stroke="#ef4444" strokeWidth={1.5} />
                  <line x1={11} y1={0} x2={19} y2={0} stroke="#ef4444" strokeWidth={1.5} />
                </g>
              )}
              {isScoutTgt && (
                <g pointerEvents="none">
                  <circle
                    r={17}
                    fill="rgba(20,184,166,0.22)"
                    stroke="#14b8a6"
                    strokeWidth={2.4}
                    strokeDasharray="4 2"
                    className={!officeMode ? 'pulse-target' : undefined}
                  />
                  <text y={-15} textAnchor="middle" fontSize={11}>
                    {officeMode ? '查' : '🔍'}
                  </text>
                </g>
              )}
              {isTrickSrc && (
                <g pointerEvents="none">
                  <circle r={18} fill="none" stroke="#fde047" strokeWidth={2} />
                </g>
              )}
            </g>
          );
        })}

        {/* Missile Flight Animation */}
        {showMissileAnim && lastMissile && TOPOLOGY.nodes[lastMissile.targetNodeId] && (() => {
          const [sx, sy] = SEAT_ANCHOR[lastMissile.fromSeat];
          const tn = TOPOLOGY.nodes[lastMissile.targetNodeId];
          const tx = coordX(tn.c);
          const ty = coordY(tn.r);
          return (
            <g pointerEvents="none" className="missile-fx">
              <line
                x1={sx}
                y1={sy}
                x2={tx}
                y2={ty}
                stroke="#fb923c"
                strokeWidth={3}
                strokeDasharray="8 6"
              />
              <circle cx={tx} cy={ty} r={22} fill="rgba(239,68,68,0.35)" stroke="#fbbf24" strokeWidth={3} />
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
