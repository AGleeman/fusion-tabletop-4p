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
    setToasts((prev) => [...prev, toast].slice(-3));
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

  if (bossKeyActive || toasts.length === 0) return null;

  return (
    <div className="event-toast-stack" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.key} className={`event-toast kind-${t.kind}`}>
          <span className="et-tag">{t.tag}</span>
          <span className="et-text">{t.text}</span>
        </div>
      ))}
    </div>
  );
};
