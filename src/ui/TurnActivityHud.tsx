import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface ActivityLogEntry {
  id: number;
  turn: number;
  category: string;
  text: string;
}

const CAT_LABEL: Record<string, string> = {
  system: '系统',
  chess: '军棋',
  sgs: '三国杀',
  ddz: '斗地主',
  uno: 'UNO',
  mahjong: '麻将',
  missile: '导弹',
  general: '武将',
};

const GAME_BASE_TITLE = '五合一终极牌桌';

export const TurnRecapPanel: React.FC<{
  turn: number;
  logs: ActivityLogEntry[];
}> = ({ turn, logs }) => {
  const [viewMode, setViewMode] = useState<'current' | 'prev'>('current');
  const [expanded, setExpanded] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > 640 : true
  );
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setViewMode('current');
  }, [turn]);

  const targetTurn = viewMode === 'prev' && turn > 1 ? turn - 1 : turn;

  const items = useMemo(() => {
    const filtered = logs.filter(
      (e) => e.turn === targetTurn && !e.text.startsWith('—— 第 ')
    );
    // Engine unshifts newest log to index 0; reverse for chronological 1, 2, 3... order
    return filtered.reverse();
  }, [logs, targetTurn]);

  useEffect(() => {
    if (expanded && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [items.length, expanded, targetTurn]);

  if (turn <= 0) return null;
  const latest = items[items.length - 1];

  return (
    <div className={`turn-recap-bar ${expanded ? 'is-open' : 'is-collapsed'}`}>
      <div className="trb-head">
        <div className="trb-title-row">
          <strong>
            📋 {viewMode === 'prev' && turn > 1 ? '上一回合' : '本回合'}动态（第 {targetTurn} 回合 · {items.length} 条）
          </strong>
          {!expanded && latest && (
            <span className="trb-collapsed-preview">
              最新：{latest.text}
            </span>
          )}
        </div>
        <div className="trb-tabs">
          {turn > 1 && (
            <>
              <button
                type="button"
                className={`trb-tab ${viewMode === 'current' ? 'active' : ''}`}
                onClick={() => setViewMode('current')}
              >
                本回合
              </button>
              <button
                type="button"
                className={`trb-tab ${viewMode === 'prev' ? 'active' : ''}`}
                onClick={() => setViewMode('prev')}
              >
                上一回合
              </button>
            </>
          )}
          <button
            type="button"
            className="trb-tab"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? '收起' : '展开'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="trb-list" ref={listRef}>
          {items.length === 0 ? (
            <div className="trb-empty">本回合暂无操作记录</div>
          ) : (
            items.map((item, idx) => (
              <div key={item.id} className={`trb-item cat-${item.category}`}>
                <span className="trb-step">{idx + 1}.</span>
                <span className="trb-cat">{CAT_LABEL[item.category] || '记录'}</span>
                <span className="trb-text">{item.text}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

interface ToastItem {
  key: string;
  kind: 'turn' | 'urgent' | 'event';
  tag: string;
  text: string;
}

export const FloatingEventToasts: React.FC<{
  turn: number;
  logs: ActivityLogEntry[];
  isMyTurn: boolean;
  isMyPrompt: boolean;
  promptHint?: string | null;
  bossKeyActive: boolean;
  desktopNotify: boolean;
  baseTitle?: string;
}> = ({
  turn,
  logs,
  isMyTurn,
  isMyPrompt,
  promptHint,
  bossKeyActive,
  desktopNotify,
  baseTitle = GAME_BASE_TITLE,
}) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const lastSeenLogIdRef = useRef<number | null>(null);
  const prevTurnRef = useRef(false);
  const prevPromptRef = useRef(false);
  const timersRef = useRef<Map<string, number>>(new Map());
  const lastNotifyAtRef = useRef(0);

  const pushToast = (toast: ToastItem, durationMs: number) => {
    setToasts((prev) => [...prev, toast].slice(-2));
    const t = window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.key !== toast.key));
      timersRef.current.delete(toast.key);
    }, durationMs);
    timersRef.current.set(toast.key, t);
  };

  useEffect(() => {
    return () => {
      for (const t of timersRef.current.values()) window.clearTimeout(t);
      timersRef.current.clear();
    };
  }, []);

  // Reset tab title when user switches back to this tab
  useEffect(() => {
    const onVis = () => {
      if (!document.hidden && !bossKeyActive) {
        document.title = baseTitle;
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [bossKeyActive, baseTitle]);

  const fireTabAwayAlert = (titlePrefix: string, body: string) => {
    if (bossKeyActive || typeof document === 'undefined' || !document.hidden) return;
    document.title = `${titlePrefix} ${baseTitle}`;
    const now = Date.now();
    if (
      desktopNotify &&
      now - lastNotifyAtRef.current > 4000 &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      lastNotifyAtRef.current = now;
      try {
        const n = new Notification(titlePrefix, { body, silent: true });
        window.setTimeout(() => n.close(), 4500);
      } catch {
        /* ignore */
      }
    }
  };

  // Detect urgent prompt transition
  useEffect(() => {
    if (isMyPrompt && !prevPromptRef.current && !bossKeyActive) {
      const msg = `请你立即响应${promptHint ? `（${promptHint}）` : ''}`;
      pushToast(
        { key: `prompt-${Date.now()}-${Math.random()}`, kind: 'urgent', tag: '⚡ 响应', text: msg },
        4600
      );
      fireTabAwayAlert('⚡ 请响应！', msg);
    }
    prevPromptRef.current = isMyPrompt;
  }, [isMyPrompt, promptHint, bossKeyActive, desktopNotify]);

  // Detect my turn transition
  useEffect(() => {
    if (turn > 0 && isMyTurn && !prevTurnRef.current && !bossKeyActive) {
      const msg = `轮到你行动了！（第 ${turn} 回合）`;
      pushToast(
        { key: `turn-${turn}-${Date.now()}`, kind: 'turn', tag: '🟢 回合', text: msg },
        4600
      );
      fireTabAwayAlert('🔔 轮到你了！', msg);
    }
    prevTurnRef.current = isMyTurn;
  }, [turn, isMyTurn, bossKeyActive, desktopNotify]);

  // Detect new log entries (skip initial batch so loading a save doesn't replay history)
  useEffect(() => {
    const maxId = logs.reduce((m, e) => (e.id > m ? e.id : m), 0);
    if (lastSeenLogIdRef.current === null) {
      lastSeenLogIdRef.current = maxId;
      return;
    }
    const prevSeen = lastSeenLogIdRef.current;
    const fresh = logs
      .filter((e) => e.id > prevSeen && !e.text.startsWith('—— 第 '))
      .reverse();
    lastSeenLogIdRef.current = Math.max(prevSeen, maxId);
    if (bossKeyActive || fresh.length === 0) return;

    // Push at most the latest 2 events per state update
    for (const e of fresh.slice(-2)) {
      pushToast(
        {
          key: `log-${e.id}`,
          kind: 'event',
          tag: CAT_LABEL[e.category] || '动态',
          text: e.text,
        },
        3600
      );
    }
  }, [logs, bossKeyActive]);

  if (bossKeyActive) return null;

  return (
    <div className="event-toast-dock" aria-live="polite">
      {toasts.length > 0 ? (
        <div className="event-toast-stack">
          {toasts.map((t) => (
            <div key={t.key} className={`event-toast kind-${t.kind}`} title={t.text}>
              <span className="et-tag">{t.tag}</span>
              <span className="et-text">{t.text}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="event-toast-idle">💬 实时战报提示栏 · 暂无新动态</div>
      )}
    </div>
  );
};

export interface AwayRecapBaselineLike {
  mySeat: number;
  turn: number;
  lastLogId: number;
  wasAutoBot: boolean;
  pieceCountsBySeat: Record<number, Record<string, number>>;
}

export interface AwayRecapPieceDiff {
  seat: number;
  seatLabel: string;
  kind: string;
  label: string;
  count: number;
}

export interface AwayRecapEvent {
  id: number;
  turn: number;
  category: string;
  text: string;
  isMyAction: boolean;
}

export interface AwayRecapData {
  fromTurn: number;
  toTurn: number;
  wasAutoBot: boolean;
  myLost: AwayRecapPieceDiff[];
  allyLost: AwayRecapPieceDiff[];
  enemyLost: AwayRecapPieceDiff[];
  myRevived: AwayRecapPieceDiff[];
  events: AwayRecapEvent[];
}

export function captureBoardPieceCounts(
  board: Record<string, { owner: number; kind: string } | null | undefined>
): Record<number, Record<string, number>> {
  const counts: Record<number, Record<string, number>> = {};
  for (const piece of Object.values(board)) {
    if (!piece) continue;
    if (!counts[piece.owner]) counts[piece.owner] = {};
    counts[piece.owner][piece.kind] = (counts[piece.owner][piece.kind] || 0) + 1;
  }
  return counts;
}

export function buildAwayRecap(
  baseline: AwayRecapBaselineLike,
  state: {
    turn: number;
    board: Record<string, { owner: number; kind: string } | null | undefined>;
    logs: ActivityLogEntry[];
  },
  opts: {
    mySeat: number;
    isEnemySeat: (seat: number) => boolean;
    pieceLabels: Record<string, string>;
    seatShort: Record<number, string>;
    myPlayerName?: string;
    wasAutoBotOverride?: boolean;
  }
): AwayRecapData | null {
  const afterCounts = captureBoardPieceCounts(state.board);
  const myLost: AwayRecapPieceDiff[] = [];
  const allyLost: AwayRecapPieceDiff[] = [];
  const enemyLost: AwayRecapPieceDiff[] = [];
  const myRevived: AwayRecapPieceDiff[] = [];

  const allSeats = new Set<number>([
    ...Object.keys(baseline.pieceCountsBySeat).map(Number),
    ...Object.keys(afterCounts).map(Number),
  ]);

  for (const seat of Array.from(allSeats).sort((a, b) => a - b)) {
    const prevMap = baseline.pieceCountsBySeat[seat] || {};
    const nextMap = afterCounts[seat] || {};
    const kinds = new Set<string>([...Object.keys(prevMap), ...Object.keys(nextMap)]);
    const seatLabel = `${opts.seatShort[seat] ?? seat}军`;
    for (const kind of kinds) {
      const diff = (prevMap[kind] || 0) - (nextMap[kind] || 0);
      const label = opts.pieceLabels[kind] || kind;
      if (diff > 0) {
        const entry: AwayRecapPieceDiff = { seat, seatLabel, kind, label, count: diff };
        if (seat === opts.mySeat) myLost.push(entry);
        else if (opts.isEnemySeat(seat)) enemyLost.push(entry);
        else allyLost.push(entry);
      } else if (diff < 0 && seat === opts.mySeat) {
        myRevived.push({ seat, seatLabel, kind, label, count: -diff });
      }
    }
  }

  const myTag = `${opts.seatShort[opts.mySeat] ?? ''}军`;
  const missedLogs = state.logs
    .filter((e) => e.id > baseline.lastLogId && !e.text.startsWith('—— 第 '))
    .reverse();

  const events: AwayRecapEvent[] = missedLogs.map((e) => ({
    id: e.id,
    turn: e.turn,
    category: e.category,
    text: e.text,
    isMyAction: Boolean(
      (myTag.length > 1 && e.text.startsWith(myTag)) ||
        (opts.myPlayerName && e.text.startsWith(opts.myPlayerName))
    ),
  }));

  if (
    events.length === 0 &&
    myLost.length === 0 &&
    allyLost.length === 0 &&
    enemyLost.length === 0 &&
    myRevived.length === 0
  ) {
    return null;
  }

  return {
    fromTurn: baseline.turn,
    toTurn: state.turn,
    wasAutoBot: opts.wasAutoBotOverride ?? baseline.wasAutoBot,
    myLost,
    allyLost,
    enemyLost,
    myRevived,
    events,
  };
}

function formatDiffChips(list: AwayRecapPieceDiff[], emptyText: string): string {
  if (list.length === 0) return emptyText;
  return list.map((d) => `${d.label}${d.count > 1 ? `×${d.count}` : ''}`).join('、');
}

function formatDiffWithSeat(list: AwayRecapPieceDiff[], emptyText: string): string {
  if (list.length === 0) return emptyText;
  return list
    .map((d) => `${d.seatLabel}${d.label}${d.count > 1 ? `×${d.count}` : ''}`)
    .join('、');
}

export const AwayRecapModal: React.FC<{
  recap: AwayRecapData;
  onClose: () => void;
}> = ({ recap, onClose }) => {
  const myLostCount = recap.myLost.reduce((s, d) => s + d.count, 0);
  const enemyLostCount = recap.enemyLost.reduce((s, d) => s + d.count, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card away-recap-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>
            {recap.wasAutoBot ? '🤖 托管归来战报' : '🔄 归来战局速览'}（第 {recap.fromTurn} → {recap.toTurn} 回合）
          </h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭
          </button>
        </div>
        <p className="dice-note">
          {recap.wasAutoBot
            ? '你已重新接管控制权，以下是托管期间的阵亡、复活与关键效果汇总：'
            : '欢迎回来！以下是你暂离期间棋盘变化与已触发效果汇总：'}
        </p>

        <div className="recap-summary-grid">
          <div className="recap-stat-card lost">
            <div className="rsc-title">💀 我方阵亡（{myLostCount}）</div>
            <div className="rsc-body">{formatDiffChips(recap.myLost, '无阵亡')}</div>
            {recap.allyLost.length > 0 && (
              <div className="rsc-sub">友军阵亡：{formatDiffWithSeat(recap.allyLost, '')}</div>
            )}
            {recap.myRevived.length > 0 && (
              <div className="rsc-sub rsc-revive">✨ 复活：{formatDiffChips(recap.myRevived, '')}</div>
            )}
          </div>
          <div className="recap-stat-card kill">
            <div className="rsc-title">🎯 敌方阵亡（{enemyLostCount}）</div>
            <div className="rsc-body">{formatDiffWithSeat(recap.enemyLost, '无阵亡')}</div>
          </div>
          <div className="recap-stat-card fx">
            <div className="rsc-title">⚡ 期间效果 / 动作</div>
            <div className="rsc-body">共 {recap.events.length} 条记录</div>
            <div className="rsc-sub">
              我方{recap.wasAutoBot ? '托管' : ''}参与：{recap.events.filter((e) => e.isMyAction).length} 条
            </div>
          </div>
        </div>

        {recap.events.length > 0 && (
          <div className="recap-events-wrap">
            <div className="recap-events-title">📋 期间发动的效果与关键交锋（按时间顺序）</div>
            <div className="recap-events-list">
              {recap.events.map((ev) => (
                <div
                  key={ev.id}
                  className={`recap-event-row cat-${ev.category} ${ev.isMyAction ? 'is-mine' : ''}`}
                >
                  <span className="trb-cat">{CAT_LABEL[ev.category] || '记录'}</span>
                  {ev.isMyAction && recap.wasAutoBot && (
                    <span className="recap-bot-pill">🤖 托管</span>
                  )}
                  <span className="recap-event-text">{ev.text}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="prompt-actions modal-footer-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onClose}>
            知道了，继续对局
          </button>
        </div>
      </div>
    </div>
  );
};

export const PauseOverlay: React.FC<{
  seatLabel: string;
  pausedAt: number;
  onResume: () => void;
  onBossKey: () => void;
}> = ({ seatLabel, pausedAt, onResume, onBossKey }) => {
  const [elapsedSec, setElapsedSec] = useState(() =>
    Math.max(0, Math.floor((Date.now() - pausedAt) / 1000))
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - pausedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [pausedAt]);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="pause-overlay-backdrop" role="dialog" aria-modal="true" aria-label="对局已暂停">
      <div className="pause-overlay-card">
        <div className="pause-icon">⏸</div>
        <h2>对局已暂停</h2>
        <div className="pause-by-text">
          发起方：<strong>{seatLabel}</strong>
        </div>
        <div className="pause-timer">已暂停 {mins}:{secs}</div>
        <p className="pause-hint">
          暂停期间 AI 与倒计时已冻结，对局最长连续保留 <strong>3 天（72 小时）</strong>；<strong>双方随时均可</strong>暂停或点击下方按钮解除暂停，解除后重新开始 1 小时活跃留局。
        </p>
        <div className="pause-actions">
          <button type="button" className="btn btn-primary btn-lg pause-resume-btn" onClick={onResume}>
            ▶ 解除暂停，继续对局
          </button>
          <button type="button" className="btn btn-sm" onClick={onBossKey}>
            ⚖️ 老板键 (F2)
          </button>
        </div>
      </div>
    </div>
  );
};
