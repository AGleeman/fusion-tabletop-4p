import React, { useEffect, useState } from 'react';
import { CombatEffectEvent, Seat } from '../engine/types';
import { TOPOLOGY } from '../engine/boardTopology';

const CELL = 38;
const PAD = 30;
const SIZE = PAD * 2 + 16 * CELL;
const cx = (c: number) => PAD + c * CELL;
const cy = (r: number) => PAD + r * CELL;

const SEAT_ANCHOR: Record<Seat, [number, number]> = {
  0: [cx(8), cy(15.2)],
  1: [cx(15.2), cy(8)],
  2: [cx(8), cy(0.8)],
  3: [cx(0.8), cy(8)],
};

interface Props {
  effect: CombatEffectEvent | null;
  officeMode: boolean;
}

/**
 * Rich Chinese-style (国风) illustrated combat VFX overlay for:
 * 杀 / 火杀 / 雷杀 / 闪 / 决斗 / 锦囊 / 桃 / 酒 / 反转
 * Completely disabled when `officeMode` is active.
 */
export const BattleEffectOverlay: React.FC<Props> = ({ effect, officeMode }) => {
  const [active, setActive] = useState<CombatEffectEvent | null>(null);

  useEffect(() => {
    if (!effect || officeMode) {
      setActive(null);
      return;
    }
    setActive(effect);
    const ms =
      effect.kind === 'pindian'
        ? 2150
        : effect.kind === 'card_clash'
          ? (effect.cards?.length ?? 0) >= 3
            ? 2100
            : 1750
          : 1350;
    const t = window.setTimeout(() => setActive(null), ms);
    return () => window.clearTimeout(t);
  }, [effect?.id, officeMode]);

  if (!active || officeMode) return null;

  const effectiveKind =
    active.kind === 'trick' && active.label.includes('决斗') ? 'duel' : active.kind;

  const fromNode = active.fromNodeId ? TOPOLOGY.nodes[active.fromNodeId] : null;
  const toNode = active.toNodeId ? TOPOLOGY.nodes[active.toNodeId] : null;
  const [x1, y1] = fromNode ? [cx(fromNode.c), cy(fromNode.r)] : SEAT_ANCHOR[active.fromSeat];
  const [x2, y2] = toNode ? [cx(toNode.c), cy(toNode.r)] : SEAT_ANCHOR[active.toSeat];
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;

  const colorMap: Record<CombatEffectEvent['kind'], string> = {
    sha: '#c82820',
    fire_sha: '#ea580c',
    thunder_sha: '#0ea5e9',
    duel: '#d97706',
    pindian: '#f59e0b',
    card_clash: '#38bdf8',
    shan: '#059669',
    peach: '#e11d48',
    wine: '#d97706',
    trick: '#b45309',
    uno_reverse: '#7c3aed',
    mj_chi: '#10b981',
    mj_peng: '#0ea5e9',
    mj_gang: '#a855f7',
    mj_hu: '#f59e0b',
  };
  const col = colorMap[effectiveKind];
  const isMahjongVfx = effectiveKind.startsWith('mj_');

  // Build jagged multi-branch lightning paths for thunder_sha / 闪电
  const buildBolt = (sx: number, sy: number, ex: number, ey: number, amp = 22, seed = 1) => {
    const dx = ex - sx;
    const dy = ey - sy;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = 7;
    const pts: string[] = [`${sx},${sy}`];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const sign = (i + seed) % 2 === 0 ? 1 : -1;
      const mag = amp * (0.55 + ((i * 37 + seed * 13) % 10) / 15);
      pts.push(`${sx + dx * t + nx * sign * mag},${sy + dy * t + ny * sign * mag}`);
    }
    pts.push(`${ex},${ey}`);
    return pts.join(' ');
  };

  const isSelf = active.fromSeat === active.toSeat && !fromNode && !toNode;
  const slashAngle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
  const label = active.label;

  // Detect trick sub-art
  const isWanjian = effectiveKind === 'trick' && label.includes('万箭');
  const isNanman = effectiveKind === 'trick' && label.includes('南蛮');
  const isHuogong = effectiveKind === 'trick' && label.includes('火攻');
  const isJiedao = effectiveKind === 'trick' && label.includes('借刀');
  const isShandian = effectiveKind === 'trick' && label.includes('闪电');

  return (
    <svg
      key={active.id}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="vfx-overlay"
      pointerEvents="none"
    >
      <defs>
        <marker id={`arrow_${active.id}`} markerWidth="11" markerHeight="11" refX="8" refY="4" orient="auto">
          <polygon points="0 0, 10 4, 0 8" fill={col} />
        </marker>
        <radialGradient id={`ink_${active.id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={col} stopOpacity="0.45" />
          <stop offset="55%" stopColor="#1c120d" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#1c120d" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`fireCore_${active.id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef9c3" stopOpacity="1" />
          <stop offset="45%" stopColor="#fb923c" stopOpacity="0.92" />
          <stop offset="80%" stopColor="#dc2626" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`jadeGlow_${active.id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ecfdf5" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#10b981" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#065f46" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`goldBlade_${active.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="45%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
        <linearGradient id={`sealGrad_${active.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>

      {/* Directional trajectory ribbon */}
      {!isSelf && !isMahjongVfx && effectiveKind !== 'thunder_sha' && effectiveKind !== 'duel' && effectiveKind !== 'pindian' && effectiveKind !== 'card_clash' && (
        <g>
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={col}
            strokeWidth={effectiveKind === 'fire_sha' ? 9 : 6}
            strokeOpacity={0.35}
            strokeLinecap="round"
            className="vfx-beam"
          />
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={effectiveKind === 'shan' ? '#a7f3d0' : '#fef08a'}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeDasharray="18 10"
            markerEnd={`url(#arrow_${active.id})`}
            className="vfx-beam"
          />
        </g>
      )}

      {/* ============ 1. 【杀】 — Ink Splash + Crescent Blade Slash + Calligraphy 殺 ============ */}
      {effectiveKind === 'sha' && (
        <g transform={`translate(${x2}, ${y2})`}>
          {/* Ink wash impact ring */}
          <circle r={66} fill={`url(#ink_${active.id})`} className="vfx-burst" />
          {/* Curved ink-steel blade sweep */}
          <g transform={`rotate(${isSelf ? -28 : slashAngle - 18})`} className="vfx-slash-sweep">
            <path
              d="M-74 28 Q0 -34 78 -16 Q14 -6 -62 42 Z"
              fill="#7f1d1d"
              opacity={0.78}
            />
            <path
              d="M-78 24 Q0 -42 82 -20 Q12 -14 -68 34 Z"
              fill={`url(#goldBlade_${active.id})`}
            />
            <path
              d="M-66 18 Q2 -32 70 -18"
              fill="none"
              stroke="#ef4444"
              strokeWidth={3}
              strokeLinecap="round"
            />
          </g>
          {/* Radial crimson sparks */}
          <g className="vfx-spark-burst">
            {[0, 48, 102, 165, 224, 290, 332].map((deg) => (
              <line
                key={deg}
                x1={Math.cos((deg * Math.PI) / 180) * 18}
                y1={Math.sin((deg * Math.PI) / 180) * 18}
                x2={Math.cos((deg * Math.PI) / 180) * 56}
                y2={Math.sin((deg * Math.PI) / 180) * 56}
                stroke={deg % 2 === 0 ? '#fde047' : '#ef4444'}
                strokeWidth={deg % 2 === 0 ? 3 : 2}
                strokeLinecap="round"
              />
            ))}
          </g>
          {/* Calligraphy Seal Stamp: 殺 */}
          <g className="vfx-slam-in">
            <rect
              x={-30}
              y={-30}
              width={60}
              height={60}
              rx={10}
              fill="rgba(127,29,29,0.92)"
              stroke="#fde047"
              strokeWidth={3}
              transform="rotate(-8)"
            />
            <text
              y={14}
              textAnchor="middle"
              fontSize="40"
              fontWeight="900"
              fill="#fef3c7"
              stroke="#450a0a"
              strokeWidth={1.5}
              fontFamily="KaiTi, STKaiti, 'Songti SC', serif"
            >
              殺
            </text>
          </g>
        </g>
      )}

      {/* ============ 2. 【火杀】 — Flame Vortex + Embers + 火殺 ============ */}
      {effectiveKind === 'fire_sha' && (
        <g transform={`translate(${x2}, ${y2})`}>
          <circle r={74} fill={`url(#fireCore_${active.id})`} className="vfx-burst" />
          <g className="vfx-fire">
            <path d="M0 -64 C24 -30, 44 -4, 30 28 C16 50, -16 50, -30 28 C-44 -4, -24 -30, 0 -64 Z" fill="#dc2626" opacity="0.88" />
            <path d="M-24 -44 C-4 -18, 10 -2, 4 22 C-2 36, -24 34, -32 16 C-38 -2, -32 -24, -24 -44 Z" fill="#f97316" opacity="0.85" />
            <path d="M22 -42 C36 -18, 36 8, 22 24 C12 36, -6 32, -2 12 C2 -6, 12 -24, 22 -42 Z" fill="#fb923c" opacity="0.85" />
            <path d="M0 -34 C12 -14, 18 2, 10 18 C4 28, -4 28, -10 18 C-18 2, -12 -14, 0 -34 Z" fill="#fef08a" opacity="0.95" />
          </g>
          <g className="vfx-spark-burst">
            {[-40, -18, 8, 32, 54, -62].map((ox, i) => (
              <circle key={i} cx={ox} cy={-18 - (i % 3) * 18} r={4 + (i % 2) * 2} fill={i % 2 === 0 ? '#fef08a' : '#fb923c'} />
            ))}
          </g>
          <g className="vfx-slam-in">
            <circle r={34} fill="rgba(124,45,18,0.88)" stroke="#fde047" strokeWidth={3} />
            <text
              y={11}
              textAnchor="middle"
              fontSize="28"
              fontWeight="900"
              fill="#fef9c3"
              stroke="#7c2d12"
              strokeWidth={1.2}
              fontFamily="KaiTi, STKaiti, serif"
            >
              火殺
            </text>
          </g>
        </g>
      )}

      {/* ============ 3. 【雷杀】 — Multi-branch Lightning + 雷殺 ============ */}
      {effectiveKind === 'thunder_sha' && (
        <g className="vfx-thunder">
          <polyline points={buildBolt(x1, y1, x2, y2, 24, 1)} fill="none" stroke="#bae6fd" strokeWidth={13} opacity={0.42} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={buildBolt(x1, y1, x2, y2, 24, 1)} fill="none" stroke="#0ea5e9" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={buildBolt(x1, y1, x2, y2, 24, 1)} fill="none" stroke="#ffffff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={buildBolt(x1 + 12, y1 - 12, x2, y2, 34, 2)} fill="none" stroke="#7dd3fc" strokeWidth={2.5} opacity={0.85} />
          <g transform={`translate(${x2}, ${y2})`}>
            <circle r={62} fill="rgba(14,165,233,0.26)" stroke="#bae6fd" strokeWidth={3} strokeDasharray="10 6" />
            <circle r={42} fill="rgba(2,132,199,0.25)" stroke="#fef08a" strokeWidth={2.5} />
            <g className="vfx-slam-in">
              <circle r={34} fill="rgba(12,74,110,0.9)" stroke="#7dd3fc" strokeWidth={3} />
              <text
                y={11}
                textAnchor="middle"
                fontSize="28"
                fontWeight="900"
                fill="#e0f2fe"
                stroke="#082f49"
                strokeWidth={1.2}
                fontFamily="KaiTi, STKaiti, serif"
              >
                雷殺
              </text>
            </g>
          </g>
        </g>
      )}

      {/* ============ 4. 【闪】 — Bagua Jade Shield + Wind-Brush Arcs + 閃 ============ */}
      {effectiveKind === 'shan' && (
        <g transform={`translate(${x1}, ${y1})`}>
          <circle r={68} fill={`url(#jadeGlow_${active.id})`} className="vfx-shield-ripple" />
          {/* Sweeping wind-brush dodge crescents */}
          <path d="M-54 10 A56 56 0 0 1 48 -28" fill="none" stroke="#a7f3d0" strokeWidth={4} strokeLinecap="round" className="vfx-shield-ripple" />
          <path d="M54 -8 A56 56 0 0 1 -44 34" fill="none" stroke="#10b981" strokeWidth={3.5} strokeLinecap="round" className="vfx-shield-ripple" />
          {/* Ornate octagonal shield crest */}
          <g className="vfx-slam-in">
            <polygon
              points="0,-40 28,-28 40,0 28,28 0,40 -28,28 -40,0 -28,-28"
              fill="rgba(6,78,59,0.88)"
              stroke="#fde68a"
              strokeWidth={3}
            />
            <polygon
              points="0,-31 22,-22 31,0 22,22 0,31 -22,22 -31,0 -22,-22"
              fill="rgba(16,185,129,0.38)"
              stroke="#a7f3d0"
              strokeWidth={1.5}
            />
            <text
              y={14}
              textAnchor="middle"
              fontSize="38"
              fontWeight="900"
              fill="#ecfdf5"
              stroke="#064e3b"
              strokeWidth={1.2}
              fontFamily="KaiTi, STKaiti, serif"
            >
              閃
            </text>
          </g>
        </g>
      )}

      {/* ============ 5. 【决斗】 — Crossed Blades Clash + Shockwave + 決鬥 ============ */}
      {effectiveKind === 'duel' && (
        <g transform={`translate(${mx}, ${my})`}>
          {/* Crimson vs Indigo clash halves */}
          <circle r={88} fill="rgba(245,158,11,0.18)" className="vfx-burst" />
          <path d="M-82 0 A82 82 0 0 1 0 -82 L0 82 A82 82 0 0 1 -82 0 Z" fill="rgba(185,28,28,0.22)" className="vfx-burst" />
          <path d="M82 0 A82 82 0 0 1 0 82 L0 -82 A82 82 0 0 1 82 0 Z" fill="rgba(30,64,175,0.22)" className="vfx-burst" />
          {/* Golden clash shockwave ring */}
          <circle r={64} fill="none" stroke="#fde047" strokeWidth={4} strokeDasharray="16 8" className="vfx-shield-ripple" />

          {/* Left Blade sweeping in */}
          <g className="vfx-duel-left">
            <g transform="rotate(38)">
              <rect x={-12} y={-80} width={10} height={82} rx={3} fill={`url(#goldBlade_${active.id})`} stroke="#7f1d1d" strokeWidth={1.5} />
              <polygon points="-7,-94 -13,-78 -1,-78" fill="#ffffff" stroke="#7f1d1d" strokeWidth={1} />
              <rect x={-22} y={2} width={30} height={7} rx={3} fill="#d97706" stroke="#451a03" strokeWidth={1.5} />
              <rect x={-11} y={9} width={8} height={24} rx={2} fill="#7f1d1d" />
              <circle cx={-7} cy={35} r={5} fill="#fde047" />
            </g>
          </g>
          {/* Right Blade sweeping in */}
          <g className="vfx-duel-right">
            <g transform="rotate(-38)">
              <rect x={2} y={-80} width={10} height={82} rx={3} fill={`url(#goldBlade_${active.id})`} stroke="#1e3a8a" strokeWidth={1.5} />
              <polygon points="7,-94 1,-78 13,-78" fill="#ffffff" stroke="#1e3a8a" strokeWidth={1} />
              <rect x={-8} y={2} width={30} height={7} rx={3} fill="#d97706" stroke="#451a03" strokeWidth={1.5} />
              <rect x={3} y={9} width={8} height={24} rx={2} fill="#1e3a8a" />
              <circle cx={7} cy={35} r={5} fill="#fde047" />
            </g>
          </g>
          {/* Clash star sparks */}
          <g className="vfx-spark-burst">
            <polygon
              points="0,-32 7,-9 30,-6 11,8 17,30 0,16 -17,30 -11,8 -30,-6 -7,-9"
              fill="#fef08a"
              stroke="#ea580c"
              strokeWidth={1.8}
              opacity={0.9}
            />
          </g>
          {/* Imperial War-Scroll Emblem: 決鬥 */}
          <g className="vfx-slam-in">
            <rect
              x={-54}
              y={-26}
              width={108}
              height={52}
              rx={10}
              fill="rgba(42,20,10,0.92)"
              stroke={`url(#sealGrad_${active.id})`}
              strokeWidth={3.5}
            />
            <text
              y={13}
              textAnchor="middle"
              fontSize="36"
              fontWeight="900"
              fill="#fef3c7"
              stroke="#78350f"
              strokeWidth={1.2}
              fontFamily="KaiTi, STKaiti, serif"
            >
              決鬥
            </text>
          </g>
        </g>
      )}

      {/* ============ 6. 【锦囊】 — Ornate Scroll + Trick-Specific Art ============ */}
      {effectiveKind === 'trick' && (
        <g transform={`translate(${mx}, ${my})`}>
          <circle r={66} fill={`url(#ink_${active.id})`} className="vfx-burst" />
          {isWanjian && (
            <g className="vfx-slash-sweep">
              {[-36, -12, 12, 36].map((dy, idx) => (
                <g key={idx} transform={`translate(0, ${dy}) rotate(-22)`}>
                  <line x1={-60} y1={0} x2={48} y2={0} stroke="#fde68a" strokeWidth={3.5} />
                  <polygon points="56,0 44,-6 44,6" fill="#fef08a" />
                  <polygon points="-60,0 -48,-6 -52,0 -48,6" fill="#dc2626" />
                </g>
              ))}
            </g>
          )}
          {isHuogong && (
            <g className="vfx-fire">
              <circle r={42} fill={`url(#fireCore_${active.id})`} />
            </g>
          )}
          {isShandian && (
            <polyline points={buildBolt(-48, -68, 22, 46, 18, 3)} fill="none" stroke="#38bdf8" strokeWidth={5} />
          )}
          {(isNanman || isJiedao) && (
            <circle r={50} fill="none" stroke="#fde047" strokeWidth={3.5} strokeDasharray="10 6" className="vfx-shield-ripple" />
          )}
          <g className="vfx-slam-in">
            <rect
              x={-58}
              y={-24}
              width={116}
              height={48}
              rx={8}
              fill="rgba(60,34,16,0.92)"
              stroke="#eab308"
              strokeWidth={3}
            />
            <rect x={-64} y={-28} width={10} height={56} rx={3} fill="#d97706" />
            <rect x={54} y={-28} width={10} height={56} rx={3} fill="#d97706" />
            <text
              y={10}
              textAnchor="middle"
              fontSize="26"
              fontWeight="900"
              fill="#fef3c7"
              fontFamily="KaiTi, STKaiti, serif"
            >
              {isWanjian ? '萬箭齊發' : isNanman ? '南蠻入侵' : isHuogong ? '火攻' : isJiedao ? '借刀殺人' : isShandian ? '閃電' : '錦囊'}
            </text>
          </g>
        </g>
      )}

      {/* ============ 7. 【桃】 — Blossom Aura + 桃 ============ */}
      {effectiveKind === 'peach' && (
        <g transform={`translate(${x2}, ${y2})`}>
          <circle r={52} fill="rgba(244,63,94,0.22)" stroke="#fda4af" strokeWidth={2.5} className="vfx-shield-ripple" />
          <g className="vfx-slam-in">
            <circle r={30} fill="rgba(136,19,55,0.88)" stroke="#fbcfe8" strokeWidth={2.5} />
            <text y={11} textAnchor="middle" fontSize="32" fontWeight="900" fill="#ffe4e6" fontFamily="KaiTi, STKaiti, serif">
              桃
            </text>
          </g>
        </g>
      )}

      {/* ============ 8. 【酒】 — Golden Flame Aura + 酒 ============ */}
      {effectiveKind === 'wine' && (
        <g transform={`translate(${x1}, ${y1})`}>
          <circle r={52} fill="rgba(245,158,11,0.24)" stroke="#fde047" strokeWidth={3} strokeDasharray="8 5" className="vfx-burst" />
          <g className="vfx-slam-in">
            <circle r={30} fill="rgba(120,53,15,0.9)" stroke="#fde047" strokeWidth={2.5} />
            <text y={11} textAnchor="middle" fontSize="32" fontWeight="900" fill="#fef08a" fontFamily="KaiTi, STKaiti, serif">
              酒
            </text>
          </g>
        </g>
      )}

      {/* ============ 9. 【反转】 — Twin Violet Swirl + 反轉 ============ */}
      {effectiveKind === 'uno_reverse' && (
        <g transform={`translate(${mx}, ${my})`}>
          <circle r={48} fill="rgba(124,58,237,0.26)" stroke="#ddd6fe" strokeWidth={3} className="vfx-shield-ripple" />
          <g className="vfx-slam-in">
            <circle r={32} fill="rgba(76,29,149,0.92)" stroke="#c4b5fd" strokeWidth={3} />
            <text y={10} textAnchor="middle" fontSize="24" fontWeight="900" fill="#f5f3ff" fontFamily="KaiTi, STKaiti, serif">
              反轉
            </text>
          </g>
        </g>
      )}

      {/* ============ 10. 麻将【吃 / 碰 / 杠 / 胡】国风动态特效 ============ */}
      {(effectiveKind === 'mj_chi' || effectiveKind === 'mj_peng' || effectiveKind === 'mj_gang' || effectiveKind === 'mj_hu') && (() => {
        const isHu = effectiveKind === 'mj_hu';
        const isGang = effectiveKind === 'mj_gang';
        const isChi = effectiveKind === 'mj_chi';
        const stamp = isHu ? '胡' : isGang ? '杠' : isChi ? '吃' : '碰';
        const tileCount = isHu ? 5 : isGang ? 4 : 3;
        const fillBg = isHu ? 'rgba(153,27,27,0.94)' : isGang ? 'rgba(88,28,135,0.94)' : isChi ? 'rgba(6,78,59,0.94)' : 'rgba(7,89,133,0.94)';
        const ringCol = isHu ? '#fde047' : isGang ? '#e879f9' : isChi ? '#6ee7b7' : '#7dd3fc';
        return (
          <g transform={`translate(${SIZE / 2}, ${SIZE / 2})`}>
            {isHu && (
              <g className="vfx-mj-sunburst">
                {Array.from({ length: 12 }, (_, idx) => (
                  <polygon
                    key={idx}
                    points="0,0 -14,-138 14,-138"
                    fill="rgba(251,191,36,0.22)"
                    transform={`rotate(${idx * 30})`}
                  />
                ))}
              </g>
            )}
            <circle r={isHu ? 102 : 76} fill="none" stroke={ringCol} strokeWidth={isHu ? 5 : 3.5} strokeDasharray={isHu ? '18 10' : '12 7'} className="vfx-mj-ring" />
            <circle r={isHu ? 78 : 58} fill={col} opacity={0.22} className="vfx-burst" />
            {/* Fanned Mahjong tiles behind stamp */}
            <g className="vfx-mj-tiles">
              {Array.from({ length: tileCount }, (_, i) => {
                const offset = i - (tileCount - 1) / 2;
                return (
                  <rect
                    key={i}
                    x={-16}
                    y={-28}
                    width={32}
                    height={44}
                    rx={6}
                    fill="#fffbeb"
                    stroke={ringCol}
                    strokeWidth={2}
                    transform={`rotate(${offset * 14}) translate(${offset * 22}, ${Math.abs(offset) * 4 - 8})`}
                  />
                );
              })}
            </g>
            <g className="vfx-mj-stamp">
              <circle r={isHu ? 52 : 40} fill={fillBg} stroke={ringCol} strokeWidth={isHu ? 4.5 : 3.5} />
              <text
                y={isHu ? 22 : 16}
                textAnchor="middle"
                fontSize={isHu ? 64 : 46}
                fontWeight="900"
                fill={isHu ? '#fef08a' : '#ffffff'}
                stroke="#1c1917"
                strokeWidth={1.6}
                fontFamily="KaiTi, STKaiti, serif"
              >
                {stamp}
              </text>
            </g>
          </g>
        );
      })()}

      {/* ============ 拼点对决 Dual-Card Clash ============ */}
      {effectiveKind === 'pindian' && (() => {
        const cLeft = active.cards?.[0];
        const cRight = active.cards?.[1];
        const renderCard = (c: NonNullable<typeof cLeft>, xOff: number, cls: string) => {
          const isWin = c.winner === true;
          const isLose = c.winner === false;
          const ink = c.isRed ? '#dc2626' : '#0f172a';
          return (
            <g transform={`translate(${xOff}, 0)`}>
              <g className={cls}>
                <rect x={-62} y={-84} width={124} height={168} rx={12} fill="#fffbeb" stroke={isWin ? '#f59e0b' : '#64748b'} strokeWidth={isWin ? 4.5 : 2.5} />
                <rect x={-55} y={-77} width={110} height={154} rx={8} fill="none" stroke={isWin ? '#fde68a' : '#cbd5e1'} strokeWidth={1.5} />
                <rect x={-48} y={-98} width={96} height={24} rx={12} fill="rgba(15,23,42,0.92)" stroke={isWin ? '#fbbf24' : '#94a3b8'} strokeWidth={1.6} />
                <text y={-82} textAnchor="middle" fontSize="13" fontWeight="800" fill={isWin ? '#fde68a' : '#e2e8f0'}>{c.seatLabel}</text>
                <text x={-44} y={-50} fontSize="22" fontWeight="900" fill={ink}>{c.suit}</text>
                <text x={-44} y={-24} fontSize="24" fontWeight="900" fill={ink}>{c.rank}</text>
                <text y={22} textAnchor="middle" fontSize="24" fontWeight="900" fill="#1c1917" fontFamily="KaiTi, STKaiti, serif">{c.name.slice(0, 4)}</text>
                {isLose && (
                  <>
                    <rect x={-62} y={-84} width={124} height={168} rx={12} fill="rgba(15,23,42,0.34)" />
                    <line x1={-46} y1={-56} x2={46} y2={56} stroke="rgba(239,68,68,0.82)" strokeWidth={5} strokeLinecap="round" />
                  </>
                )}
                {(isWin || isLose) && (
                  <g transform="translate(34, 52)">
                    <circle r={20} fill={isWin ? '#b91c1c' : '#334155'} stroke={isWin ? '#fde047' : '#94a3b8'} strokeWidth={2.5} />
                    <text y={7} textAnchor="middle" fontSize="22" fontWeight="900" fill={isWin ? '#fef08a' : '#cbd5e1'} fontFamily="KaiTi, STKaiti, serif">
                      {isWin ? '勝' : '負'}
                    </text>
                  </g>
                )}
              </g>
            </g>
          );
        };
        return (
          <g transform={`translate(${SIZE / 2}, ${SIZE / 2})`}>
            <rect x={-SIZE / 2} y={-SIZE / 2} width={SIZE} height={SIZE} fill="rgba(15,10,8,0.48)" />
            <circle r={175} fill={`url(#ink_${active.id})`} className="vfx-burst" />
            <circle r={126} fill="none" stroke="#fde047" strokeWidth={3} strokeDasharray="14 8" className="vfx-shield-ripple" />
            {cLeft && renderCard(cLeft, -118, 'vfx-card-left')}
            {cRight && renderCard(cRight, 118, 'vfx-card-right')}
            <g className="vfx-slam-in">
              <circle r={34} fill="rgba(120,53,15,0.94)" stroke="#fde047" strokeWidth={3.5} />
              <text y={10} textAnchor="middle" fontSize="24" fontWeight="900" fill="#fef08a" fontFamily="KaiTi, STKaiti, serif">VS</text>
            </g>
            {active.outcomeText && (
              <g transform="translate(0, 128)" className="vfx-card-reveal">
                <rect x={-168} y={-20} width={336} height={40} rx={20} fill="rgba(23,18,14,0.94)" stroke="#f59e0b" strokeWidth={2.4} />
                <text y={6} textAnchor="middle" fontSize="16" fontWeight="900" fill="#fef3c7" fontFamily="KaiTi, STKaiti, serif">{active.outcomeText}</text>
              </g>
            )}
          </g>
        );
      })()}

      {/* ============ 亮牌/选牌/夺牌 Card Reveal & Clash (1-5 cards fan) ============ */}
      {effectiveKind === 'card_clash' && (() => {
        const cards = (active.cards ?? []).slice(0, 5);
        const n = cards.length;
        const cw = n <= 2 ? 112 : n === 3 ? 104 : 96;
        const ch = n <= 2 ? 148 : n === 3 ? 138 : 130;
        const step = n <= 1 ? 0 : n === 2 ? 148 : n === 3 ? 124 : n === 4 ? 112 : 104;
        return (
          <g transform={`translate(${SIZE / 2}, ${SIZE / 2})`}>
            <circle r={n >= 3 ? 190 : 135} fill="rgba(56,189,248,0.2)" className="vfx-burst" />
            <circle r={n >= 3 ? 150 : 96} fill="none" stroke="#7dd3fc" strokeWidth={2.6} strokeDasharray="12 6" className="vfx-shield-ripple" />
            <g className="vfx-card-reveal">
              {n > 0 ? (
                cards.map((c, idx) => {
                  const offset = idx - (n - 1) / 2;
                  const xOff = offset * step;
                  const yOff = Math.abs(offset) * 4 - 8;
                  const rot = offset * (n >= 4 ? 3 : 5);
                  const ink = c.isRed ? '#dc2626' : '#0f172a';
                  const isKeep = c.winner === true;
                  const isDrop = c.winner === false;
                  return (
                    <g key={idx} transform={`translate(${xOff}, ${yOff}) rotate(${rot})`}>
                      <rect
                        x={-cw / 2}
                        y={-ch / 2}
                        width={cw}
                        height={ch}
                        rx={11}
                        fill="#fffbeb"
                        stroke={isKeep ? '#f59e0b' : isDrop ? '#64748b' : '#38bdf8'}
                        strokeWidth={isKeep ? 4 : 2.4}
                      />
                      <rect
                        x={-Math.min(cw - 8, 88) / 2}
                        y={-ch / 2 - 14}
                        width={Math.min(cw - 8, 88)}
                        height={21}
                        rx={10.5}
                        fill="rgba(15,23,42,0.92)"
                        stroke={isKeep ? '#fbbf24' : '#7dd3fc'}
                        strokeWidth={1.3}
                      />
                      <text y={-ch / 2} textAnchor="middle" fontSize="11" fontWeight="800" fill={isKeep ? '#fde68a' : '#e0f2fe'}>
                        {c.seatLabel}
                      </text>
                      <text x={-cw / 2 + 12} y={-ch / 2 + 28} fontSize={n >= 4 ? 17 : 20} fontWeight="900" fill={ink}>{c.suit}</text>
                      <text x={-cw / 2 + 12} y={-ch / 2 + 50} fontSize={n >= 4 ? 18 : 22} fontWeight="900" fill={ink}>{c.rank}</text>
                      <text y={18} textAnchor="middle" fontSize={n >= 4 ? 18 : 22} fontWeight="900" fill="#1c1917" fontFamily="KaiTi, STKaiti, serif">
                        {c.name.slice(0, 4)}
                      </text>
                      {isDrop && (
                        <>
                          <rect x={-cw / 2} y={-ch / 2} width={cw} height={ch} rx={11} fill="rgba(15,23,42,0.36)" />
                          <line x1={-cw / 2 + 14} y1={-ch / 2 + 22} x2={cw / 2 - 14} y2={ch / 2 - 16} stroke="rgba(239,68,68,0.82)" strokeWidth={4} strokeLinecap="round" />
                        </>
                      )}
                      {isKeep && (
                        <g transform={`translate(${cw / 2 - 20}, ${ch / 2 - 20})`}>
                          <circle r={14} fill="#b91c1c" stroke="#fde047" strokeWidth={2} />
                          <text y={5} textAnchor="middle" fontSize="15" fontWeight="900" fill="#fef08a" fontFamily="KaiTi, STKaiti, serif">得</text>
                        </g>
                      )}
                    </g>
                  );
                })
              ) : (
                <g>
                  <rect x={-96} y={-42} width={192} height={84} rx={14} fill="rgba(15,23,42,0.92)" stroke="#7dd3fc" strokeWidth={3} />
                  <text y={8} textAnchor="middle" fontSize="26" fontWeight="900" fill="#e0f2fe" fontFamily="KaiTi, STKaiti, serif">
                    {active.subTitle ?? active.label}
                  </text>
                </g>
              )}
              {active.outcomeText && (
                <g transform={`translate(0, ${n >= 3 ? 114 : 108})`}>
                  <rect x={-186} y={-20} width={372} height={40} rx={20} fill="rgba(15,23,42,0.94)" stroke="#38bdf8" strokeWidth={2.2} />
                  <text y={6} textAnchor="middle" fontSize="15" fontWeight="800" fill="#e0f2fe" fontFamily="KaiTi, STKaiti, serif">{active.outcomeText}</text>
                </g>
              )}
            </g>
          </g>
        );
      })()}

      {/* Floating who-hit-whom scroll banner at top */}
      <g className="vfx-banner" transform={`translate(${SIZE / 2}, ${52})`}>
        <rect
          x={-178}
          y={-22}
          width={356}
          height={42}
          rx={21}
          fill="rgba(23,18,14,0.92)"
          stroke={col}
          strokeWidth={2.5}
        />
        <text
          y={6}
          textAnchor="middle"
          fontSize="16"
          fontWeight="900"
          fill="#fef3c7"
          fontFamily="KaiTi, STKaiti, serif"
        >
          {active.subTitle ?? active.label}
        </text>
      </g>
    </svg>
  );
};
