import React, { useEffect, useMemo, useState } from 'react';
import {
  FormationStyle,
  GameConfig,
  GeneralId,
  GeneralPack,
  PIECE_META,
  PieceKind,
  SEAT_SHORT,
  Seat,
} from '../engine/types';
import {
  campLocalToGlobal,
  generatePresetFormation,
  nodeId,
  validateCampFormation,
} from '../engine/boardTopology';
import { ALL_GENERAL_PACKS, GENERAL_PACKS, GENERAL_PACK_COLOR, GeneralPackFilter, GENERALS, getEnabledGeneralIds, PLAYABLE_GENERAL_IDS } from '../engine/generals';
import {
  SavedFormationEntry,
  deleteFormationPreset,
  formationToLocal,
  loadSavedFormations,
  localToFormation,
  parseImportedFormation,
  saveFormationPreset,
  serializeFormationForExport,
} from '../engine/formationStorage';
import {
  ROOM_PRESET_LABELS,
  RoomLobbyState,
  RoomPresetKey,
  RoomSeatSlot,
} from '../net/p2pRoom';
import { PublicRoomSummary } from '../net/lobbyDirectory';
import {
  ActiveNetSession,
  clearActiveNetSession,
  getRelayModeLabel,
  loadActiveNetSession,
} from '../net/relayTransport';
import {
  SavedMatchMeta,
  SavedMatchRecord,
  listSavedMatches,
} from '../net/saveStore';
import { GeneralPortrait } from './GeneralPortrait';
import { PushNotifyModal } from './PushNotifyModal';

export type UnifiedCreatePresetKey =
  | `4p:${RoomPresetKey}`
  | '2p:1h1ai'
  | '2p:2h';

interface Props {
  officeMode: boolean;
  onToggleOfficeMode: () => void;
  onStart: (config: GameConfig) => void;
  onLaunch2P: (
    req:
      | { mode: 'solo' }
      | {
          mode: 'formation_solo';
          opts: {
            dualGenerals: boolean;
            benchMode: 'all12' | 'split6';
            enemyAutoSwap: boolean;
            playerAutoSwap?: boolean;
            playerManualControl?: boolean;
            formation: Record<string, PieceKind>;
            initialPrimary: GeneralId;
            initialSecondary: GeneralId;
            enabledPacks?: GeneralPack[];
          };
        }
      | {
          mode: 'create';
          opts: {
            nickname: string;
            roomName: string;
            isPublic: boolean;
            preset: '1h1ai' | '2h';
            enableGenerals: boolean;
            enabledPacks?: GeneralPack[];
            formationMode?: boolean;
            dualGenerals?: boolean;
            benchMode?: 'all12' | 'split6';
            playerManualControl?: boolean;
          };
        }
      | { mode: 'join'; roomCode: string; nickname: string }
      | { mode: 'auto_rejoin'; session: ActiveNetSession }
      | { mode: 'resume_solo'; save: SavedMatchRecord }
      | { mode: 'resume_room'; save: SavedMatchRecord; nickname: string }
  ) => void;
  // Multiplayer / Room Lobby bindings
  lobbyState: RoomLobbyState | null;
  myLobbySeat: Seat | null;
  netRole: 'solo' | 'host' | 'guest';
  publicRooms: PublicRoomSummary[];
  lobbyStatus: 'connecting' | 'hub' | 'connected' | 'offline';
  netError: string | null;
  initialRoomCode?: string;
  onEnterLobbyTab: () => void;
  onLeaveLobbyTab: () => void;
  onCreateRoom: (opts: {
    nickname: string;
    roomName: string;
    isPublic: boolean;
    preset: RoomPresetKey;
    enableGenerals: boolean;
    enabledPacks?: GeneralPack[];
  }) => void;
  onJoinRoom: (roomCode: string, nickname: string, rejoinOpts?: { mode: 'rejoin'; preferredSeat?: number }) => void;
  onLeaveRoom: () => void;
  onRefreshLobby: () => void;
  onApplyPreset: (preset: RoomPresetKey) => void;
  onToggleLobbyGenerals: (enabled: boolean) => void;
  onUpdateLobbyPacks?: (packs: GeneralPack[]) => void;
  onClaimSeat: (seat: Seat) => void;
  onSetSeatAi: (seat: Seat, asAi: boolean) => void;
  onKickSeat: (seat: Seat) => void;
  onUpdateMyLobbySetup: (formation: Record<string, PieceKind>, generalId: GeneralId) => void;
  onStartLobbyGame: () => void;
  onResumeSaveSolo: (code: string) => Promise<string | null>;
  onResumeSaveRoom: (code: string, nickname: string) => Promise<string | null>;
  autoBotOnAway?: boolean;
  onToggleAutoBotOnAway?: () => void;
  desktopNotify?: boolean;
  onToggleDesktopNotify?: () => void;
}

const isCampLocal = (lr: number, lc: number) =>
  (lr === 1 && (lc === 1 || lc === 3)) ||
  (lr === 2 && lc === 2) ||
  (lr === 3 && (lc === 1 || lc === 3));

const PRESET_ORDER: RoomPresetKey[] = ['1h3ai', '2h2ai_coop', '2h2ai_vs', '3h1ai', '4h'];

export const SetupScreen: React.FC<Props> = ({
  officeMode,
  onToggleOfficeMode,
  onStart,
  onLaunch2P,
  lobbyState,
  myLobbySeat,
  netRole,
  publicRooms,
  lobbyStatus,
  netError,
  initialRoomCode = '',
  onEnterLobbyTab,
  onLeaveLobbyTab,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onRefreshLobby,
  onApplyPreset,
  onToggleLobbyGenerals,
  onUpdateLobbyPacks,
  onClaimSeat,
  onSetSeatAi,
  onKickSeat,
  onUpdateMyLobbySetup,
  onStartLobbyGame,
  onResumeSaveSolo,
  onResumeSaveRoom,
  autoBotOnAway = false,
  onToggleAutoBotOnAway,
  desktopNotify = false,
  onToggleDesktopNotify,
}) => {
  const [modeTab, setModeTab] = useState<'solo' | 'lobby' | 'formation'>(initialRoomCode ? 'lobby' : 'lobby');
  const [enableGenerals, setEnableGenerals] = useState(true);
  const [playerGeneral, setPlayerGeneral] = useState<GeneralId>('zhangfei');
  const [secondaryGeneral, setSecondaryGeneral] = useState<GeneralId>('caocao');
  const [fmDualGenerals, setFmDualGenerals] = useState(true);
  const [fmBenchMode, setFmBenchMode] = useState<'all12' | 'split6'>('all12');
  const [fmEnemyAutoSwap, setFmEnemyAutoSwap] = useState(true);
  const [fmPlayerAutoSwap, setFmPlayerAutoSwap] = useState(false);
  const [fmPlayerManual, setFmPlayerManual] = useState(false);
  const [packFilter, setPackFilter] = useState<GeneralPackFilter>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [enabledPacks, setEnabledPacks] = useState<GeneralPack[]>([...ALL_GENERAL_PACKS]);
  const [savedFormations, setSavedFormations] = useState<SavedFormationEntry[]>(() => loadSavedFormations());
  const [formationSaveName, setFormationSaveName] = useState('');
  const [formationIoMsg, setFormationIoMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [showPasteImport, setShowPasteImport] = useState(false);
  const [pasteImportText, setPasteImportText] = useState('');

  const effectiveEnabledPacks: GeneralPack[] =
    modeTab === 'lobby' && lobbyState?.enabledPacks && lobbyState.enabledPacks.length > 0
      ? lobbyState.enabledPacks
      : enabledPacks;
  const enabledGeneralIds = useMemo(
    () => getEnabledGeneralIds(effectiveEnabledPacks),
    [effectiveEnabledPacks]
  );
  const applyPacksChange = (next: GeneralPack[]) => {
    if (next.length === 0) return;
    if (modeTab === 'lobby' && lobbyState) {
      if (netRole === 'host') onUpdateLobbyPacks?.(next);
    } else {
      setEnabledPacks(next);
      const allowed = getEnabledGeneralIds(next);
      if (!allowed.includes(playerGeneral)) setPlayerGeneral(allowed[0]);
      if (!allowed.includes(secondaryGeneral)) {
        setSecondaryGeneral(allowed.find((id) => id !== allowed[0]) ?? allowed[0]);
      }
      if (packFilter !== '全部' && !next.includes(packFilter)) setPackFilter('全部');
    }
  };
  const togglePack = (pk: GeneralPack) => {
    if (effectiveEnabledPacks.includes(pk)) {
      if (effectiveEnabledPacks.length <= 1) return;
      applyPacksChange(effectiveEnabledPacks.filter((x) => x !== pk));
    } else {
      applyPacksChange([...effectiveEnabledPacks, pk]);
    }
  };
  const renderPackToggleBar = (readOnly = false) => (
    <div className="pack-toggle-bar">
      <span className="pack-toggle-title">📦 启用武将包（{enabledGeneralIds.length}将）：</span>
      {ALL_GENERAL_PACKS.map((pk) => {
        const checked = effectiveEnabledPacks.includes(pk);
        return (
          <button
            key={`en_${pk}`}
            type="button"
            disabled={readOnly}
            className={`pack-toggle-chip ${checked ? 'active' : ''}`}
            onClick={() => togglePack(pk)}
          >
            {checked ? '✓' : '○'} {pk}
          </button>
        );
      })}
      {!readOnly && (
        <div className="pack-quick-btns">
          <button type="button" className="btn btn-xs" onClick={() => applyPacksChange([...ALL_GENERAL_PACKS])}>全选</button>
          <button type="button" className="btn btn-xs" onClick={() => applyPacksChange(['标准'])}>仅标准</button>
          <button type="button" className="btn btn-xs" onClick={() => applyPacksChange(['标准', '风', '火', '林', '山'])}>标准+风火林山</button>
        </div>
      )}
    </div>
  );
  const [seedCounter, setSeedCounter] = useState(1);
  const [formation, setFormation] = useState<Record<string, PieceKind>>(() =>
    generatePresetFormation(0, 'balanced', 2026)
  );
  const [selectedCell, setSelectedCell] = useState<string | null>(null);

  // Lobby form inputs
  const [nickname, setNickname] = useState<string>(() => {
    try {
      return localStorage.getItem('ft_nickname') || `玩家${Math.floor(100 + Math.random() * 899)}`;
    } catch {
      return '牌桌玩家';
    }
  });
  const [roomName, setRoomName] = useState('欢聚五合一开黑房');
  const [isPublic, setIsPublic] = useState(true);
  const [createPreset, setCreatePreset] = useState<UnifiedCreatePresetKey>('2p:2h');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [saveCodeInput, setSaveCodeInput] = useState('');
  const [saveLoadErr, setSaveLoadErr] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);
  const [recentSaves, setRecentSaves] = useState<SavedMatchMeta[]>([]);
  const [copiedTip, setCopiedTip] = useState(false);
  const [showPushGuide, setShowPushGuide] = useState(false);
  const [savedSession, setSavedSession] = useState<ActiveNetSession | null>(() => loadActiveNetSession());

  useEffect(() => {
    if (modeTab === 'lobby' && !lobbyState) {
      void listSavedMatches().then(setRecentSaves);
    }
  }, [modeTab, lobbyState]);

  // Lobby formation state bound to active seat (host/guest)
  const activeEditSeat: Seat = modeTab === 'lobby' && lobbyState && myLobbySeat !== null ? myLobbySeat : 0;
  const [lobbyFormation, setLobbyFormation] = useState<Record<string, PieceKind>>(() =>
    generatePresetFormation(0, 'balanced', 2026)
  );
  const [lobbyGeneral, setLobbyGeneral] = useState<GeneralId>('zhangfei');
  const [lastSeatSynced, setLastSeatSynced] = useState<Seat | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('ft_nickname', nickname);
    } catch {
      /* ignore */
    }
  }, [nickname]);

  useEffect(() => {
    if (modeTab === 'lobby') onEnterLobbyTab();
    else if (!lobbyState) onLeaveLobbyTab();
  }, [modeTab]);

  // Regenerate my camp formation cleanly whenever my assigned seat changes in the room
  useEffect(() => {
    if (lobbyState && myLobbySeat !== null && lastSeatSynced !== myLobbySeat) {
      const fresh = generatePresetFormation(myLobbySeat, 'balanced', 2026 + myLobbySeat * 97);
      const gen = lobbyState.slots[myLobbySeat]?.generalId ?? 'zhangfei';
      setLobbyFormation(fresh);
      setLobbyGeneral(gen);
      setLastSeatSynced(myLobbySeat);
      setSelectedCell(null);
      onUpdateMyLobbySetup(fresh, gen);
    }
    if (!lobbyState && lastSeatSynced !== null) {
      setLastSeatSynced(null);
    }
  }, [lobbyState, myLobbySeat, lastSeatSynced]);

  const currentFormation = modeTab === 'lobby' && lobbyState ? lobbyFormation : formation;
  const currentGeneral = modeTab === 'lobby' && lobbyState ? lobbyGeneral : playerGeneral;
  const validation = useMemo(
    () => validateCampFormation(activeEditSeat, currentFormation),
    [activeEditSeat, currentFormation]
  );

  const applyPresetFormation = (style: FormationStyle) => {
    const nextSeed = 2026 + seedCounter * 137;
    setSeedCounter((v) => v + 1);
    const next = generatePresetFormation(activeEditSeat, style, nextSeed);
    setSelectedCell(null);
    if (modeTab === 'lobby' && lobbyState) {
      setLobbyFormation(next);
      onUpdateMyLobbySetup(next, lobbyGeneral);
    } else {
      setFormation(next);
    }
  };

  const handleCellClick = (lr: number, lc: number) => {
    if (isCampLocal(lr, lc)) return;
    const id = nodeId(...campLocalToGlobal(activeEditSeat, lr, lc));
    if (!selectedCell) {
      if (currentFormation[id]) setSelectedCell(id);
      return;
    }
    if (selectedCell === id) {
      setSelectedCell(null);
      return;
    }
    const next = { ...currentFormation };
    const a = next[selectedCell];
    const b = next[id];
    if (b) {
      next[selectedCell] = b;
      next[id] = a;
    } else {
      next[id] = a;
      delete next[selectedCell];
    }
    setSelectedCell(null);
    if (modeTab === 'lobby' && lobbyState) {
      setLobbyFormation(next);
      onUpdateMyLobbySetup(next, lobbyGeneral);
    } else {
      setFormation(next);
    }
  };

  const handleGeneralPick = (gid: GeneralId) => {
    if (modeTab === 'lobby' && lobbyState) {
      setLobbyGeneral(gid);
      onUpdateMyLobbySetup(lobbyFormation, gid);
    } else {
      setPlayerGeneral(gid);
    }
  };

  const copyInviteLink = () => {
    if (!lobbyState) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', lobbyState.roomCode);
    const text = url.toString();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        setCopiedTip(true);
        window.setTimeout(() => setCopiedTip(false), 1800);
      }).catch(() => {});
    }
  };

  const renderFormationEditor = () => (
    <div className="setup-panel">
      <div className="panel-title-row">
        <h3>{SEAT_SHORT[activeEditSeat]}军军棋布阵（点击两格互换）</h3>
        <span className={`valid-pill ${validation.valid ? 'ok' : 'err'}`}>
          {validation.valid ? '✓ 阵型合法' : `✗ ${validation.errors[0]}`}
        </span>
      </div>
      <div className="preset-row">
        <button className="btn btn-sm" onClick={() => applyPresetFormation('balanced')}>经典均衡阵</button>
        <button className="btn btn-sm" onClick={() => applyPresetFormation('aggressive')}>重兵强攻阵</button>
        <button className="btn btn-sm" onClick={() => applyPresetFormation('defensive')}>铁桶防守阵</button>
        <button className="btn btn-sm" onClick={() => applyPresetFormation('random')}>随机合法阵</button>
      </div>
      <div className="formation-io-bar">
        <div className="fm-io-row">
          <input
            type="text"
            className="text-input fm-name-input"
            placeholder="输入布局名称（如：铁血防线）"
            value={formationSaveName}
            maxLength={24}
            onChange={(e) => setFormationSaveName(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-sm btn-gold"
            disabled={!validation.valid}
            onClick={() => {
              const cells = formationToLocal(currentFormation, activeEditSeat, '4p');
              const next = saveFormationPreset(formationSaveName, cells);
              setSavedFormations(next);
              setFormationIoMsg({ kind: 'ok', text: `已保存布局「${next[0]?.name}」` });
              setFormationSaveName('');
            }}
          >
            💾 保存布局
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!validation.valid}
            onClick={() => {
              const cells = formationToLocal(currentFormation, activeEditSeat, '4p');
              const json = serializeFormationForExport(formationSaveName || '我的军棋布局', cells);
              const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${(formationSaveName || 'junqi-formation').trim()}.json`;
              a.click();
              URL.revokeObjectURL(url);
              navigator.clipboard?.writeText(json).catch(() => {});
              setFormationIoMsg({ kind: 'ok', text: '已导出 JSON 文件（并尝试复制文本）' });
            }}
          >
            📤 导出JSON
          </button>
          <label className="btn btn-sm fm-import-label">
            📥 导入文件
            <input
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const res = parseImportedFormation(String(reader.result ?? ''));
                  if (!res.ok) {
                    setFormationIoMsg({ kind: 'err', text: res.error });
                    return;
                  }
                  const mapped = localToFormation(res.cells, activeEditSeat, '4p');
                  if (modeTab === 'lobby' && lobbyState) {
                    setLobbyFormation(mapped);
                    onUpdateMyLobbySetup(mapped, lobbyGeneral);
                  } else {
                    setFormation(mapped);
                  }
                  setSavedFormations(saveFormationPreset(res.name, res.cells));
                  setFormationIoMsg({ kind: 'ok', text: `已导入并应用「${res.name}」` });
                };
                reader.readAsText(file);
              }}
            />
          </label>
          <button
            type="button"
            className={`btn btn-sm ${showPasteImport ? 'btn-primary' : ''}`}
            onClick={() => setShowPasteImport((v) => !v)}
          >
            📋 粘贴导入
          </button>
        </div>
        {showPasteImport && (
          <div className="fm-paste-box">
            <textarea
              className="fm-paste-area"
              rows={3}
              placeholder="在此粘贴导出的布局 JSON 文本..."
              value={pasteImportText}
              onChange={(e) => setPasteImportText(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-xs btn-primary"
              onClick={() => {
                const res = parseImportedFormation(pasteImportText);
                if (!res.ok) {
                  setFormationIoMsg({ kind: 'err', text: res.error });
                  return;
                }
                const mapped = localToFormation(res.cells, activeEditSeat, '4p');
                if (modeTab === 'lobby' && lobbyState) {
                  setLobbyFormation(mapped);
                  onUpdateMyLobbySetup(mapped, lobbyGeneral);
                } else {
                  setFormation(mapped);
                }
                setSavedFormations(saveFormationPreset(res.name, res.cells));
                setPasteImportText('');
                setShowPasteImport(false);
                setFormationIoMsg({ kind: 'ok', text: `已导入并应用「${res.name}」` });
              }}
            >
              ✓ 确认导入
            </button>
          </div>
        )}
        {savedFormations.length > 0 && (
          <div className="fm-saved-list">
            {savedFormations.map((entry) => (
              <span key={entry.id} className="fm-saved-chip">
                <button
                  type="button"
                  className="fm-saved-load"
                  onClick={() => {
                    const mapped = localToFormation(entry.cells, activeEditSeat, '4p');
                    if (modeTab === 'lobby' && lobbyState) {
                      setLobbyFormation(mapped);
                      onUpdateMyLobbySetup(mapped, lobbyGeneral);
                    } else {
                      setFormation(mapped);
                    }
                    setFormationIoMsg({ kind: 'ok', text: `已载入布局「${entry.name}」` });
                  }}
                >
                  {entry.name}
                </button>
                <button
                  type="button"
                  className="fm-saved-del"
                  title="删除此布局"
                  onClick={() => setSavedFormations(deleteFormationPreset(entry.id))}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
        {formationIoMsg && (
          <div className={`fm-io-msg ${formationIoMsg.kind}`}>{formationIoMsg.text}</div>
        )}
      </div>
      <div className="formation-grid">
        {Array.from({ length: 6 }, (_, lr) =>
          Array.from({ length: 5 }, (_, lc) => {
            const id = nodeId(...campLocalToGlobal(activeEditSeat, lr, lc));
            const camp = isCampLocal(lr, lc);
            const hq = lr === 5 && (lc === 1 || lc === 3);
            const kind = currentFormation[id];
            const isSel = selectedCell === id;
            return (
              <button
                key={`${lr}-${lc}`}
                disabled={camp}
                onClick={() => handleCellClick(lr, lc)}
                className={`fm-cell ${camp ? 'camp' : ''} ${hq ? 'hq' : ''} ${isSel ? 'sel' : ''} ${kind ? `kind-${kind}` : ''}`}
                title={camp ? '行营（不可布子）' : hq ? '大本营' : `第${lr + 1}排第${lc + 1}列`}
              >
                {camp ? '行营' : kind ? PIECE_META[kind].label : hq ? '大本营' : '空'}
              </button>
            );
          })
        )}
      </div>
      <p className="hint-text">军旗须在大本营 · 地雷须在后两排 · 炸弹不可放第一排 · 行营留空</p>
      <div className="dingque-box">
        <span className="dq-label">🀄 四川血流麻将定缺将在开局发牌后弹窗选择（看清手牌再定缺）</span>
      </div>
    </div>
  );

  const renderGeneralPicker = (enabled: boolean, onToggle?: (val: boolean) => void) => {
    const takenBySeat = new Map<GeneralId, Seat>();
    if (modeTab === 'lobby' && lobbyState) {
      for (const sl of lobbyState.slots) {
        if (sl.seat !== activeEditSeat && sl.kind !== 'empty') {
          takenBySeat.set(sl.generalId, sl.seat);
        }
      }
    }
    return (
      <div className="setup-panel">
        <div className="panel-title-row">
          <h3>可选规则：三国杀武将扩展（标准+风火林山+钟会 · {PLAYABLE_GENERAL_IDS.length}将）</h3>
          {onToggle && (
            <label className="switch-label">
              <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
              <span>{enabled ? '已启用' : '关闭（全员白板统帅）'}</span>
            </label>
          )}
        </div>
        {enabled ? (
          <>
            {modeTab === 'lobby' && lobbyState && (
              <p className="hint-text">
                👑 各席位武将不可重复；开局掷骰后还会自动分配完全互斥的武将池，确保绝对不会选重。
              </p>
            )}
            {renderPackToggleBar(Boolean(modeTab === 'lobby' && lobbyState && netRole !== 'host'))}
            <div className="pack-filter-row">
              {GENERAL_PACKS.filter((pk) => pk === '全部' || effectiveEnabledPacks.includes(pk)).map((pk) => (
                <button
                  key={pk}
                  type="button"
                  className={`pack-pill ${packFilter === pk ? 'active' : ''}`}
                  onClick={() => setPackFilter(pk)}
                >
                  {pk}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-xs btn-gold"
                onClick={() => {
                  const available = enabledGeneralIds.filter((gid) => {
                    if (packFilter !== '全部' && GENERALS[gid].pack !== packFilter) return false;
                    return !takenBySeat.has(gid) || currentGeneral === gid;
                  });
                  const pool = available.length > 0 ? available : enabledGeneralIds.filter((gid) => !takenBySeat.has(gid));
                  if (pool.length === 0) return;
                  const alt = pool.filter((gid) => gid !== currentGeneral);
                  const pickPool = alt.length > 0 ? alt : pool;
                  handleGeneralPick(pickPool[Math.floor(Math.random() * pickPool.length)]);
                }}
                title="随机挑选一名可用的武将（自动避开其他席位已选武将）"
              >
                🤖 AI自动选将
              </button>
              <input
                type="search"
                className="gen-search-input"
                placeholder="搜武将/技能…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <span className="pack-count-hint">
                共 {enabledGeneralIds.filter((id) => {
                  if (packFilter !== '全部' && GENERALS[id].pack !== packFilter) return false;
                  const q = searchQuery.trim();
                  if (!q) return true;
                  const g = GENERALS[id];
                  return g.name.includes(q) || g.skillNames.some((s) => s.includes(q)) || g.summary.includes(q);
                }).length} 将
              </span>
            </div>
            <div className="general-grid">
              {enabledGeneralIds.filter((gid) => {
                if (packFilter !== '全部' && GENERALS[gid].pack !== packFilter) return false;
                const q = searchQuery.trim();
                if (!q) return true;
                const g = GENERALS[gid];
                return g.name.includes(q) || g.skillNames.some((s) => s.includes(q)) || g.summary.includes(q);
              }).map((gid) => {
                const g = GENERALS[gid];
                const active = currentGeneral === gid;
                const takenSeat = takenBySeat.get(gid);
                const disabled = takenSeat !== undefined && !active;
                return (
                  <button
                    key={gid}
                    disabled={disabled}
                    onClick={() => handleGeneralPick(gid)}
                    className={`gen-card ${active ? 'active' : ''} ${disabled ? 'taken-disabled' : ''}`}
                    title={disabled ? `已被${SEAT_SHORT[takenSeat!]}军选中，不可重复` : undefined}
                  >
                    <div className="gen-card-inner">
                      <GeneralPortrait generalId={gid} size="sm" officeMode={officeMode} />
                      <div className="gen-card-text">
                        <div className="gen-top">
                          <span className={`kingdom k-${g.kingdom}`}>{g.kingdom}</span>
                          <span className={`gender-tag g-${g.gender}`}>{g.gender === 'female' ? '♀' : '♂'}</span>
                          <strong className="gen-name">{g.name}</strong>
                          {g.pack !== '标准' && (
                            <span className="pack-badge" style={{ background: GENERAL_PACK_COLOR[g.pack] }}>{g.pack}</span>
                          )}
                          <span className="gen-hp">{disabled ? `已被${SEAT_SHORT[takenSeat!]}军选` : `上限${g.handLimit}`}</span>
                        </div>
                        <div className="gen-skills">{g.skillNames.join(' · ')}</div>
                        <div className="gen-desc">{g.summary}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="empty-gen-box">
            <p>当前未启用武将扩展，4 名玩家均为【白板统帅】，专注于纯粹的五合一牌桌对决。</p>
          </div>
        )}
      </div>
    );
  };

  const renderSeatSlotCard = (slot: RoomSeatSlot) => {
    const isMe = myLobbySeat === slot.seat;
    const isHost = netRole === 'host';
    const canSit = slot.kind === 'empty' && !isMe;
    return (
      <div key={slot.seat} className={`lobby-seat-card kind-${slot.kind} ${isMe ? 'is-me' : ''}`}>
        <div className="ls-head">
          <strong>{SEAT_SHORT[slot.seat]}军</strong>
          <span className={`ls-badge ${slot.kind}`}>
            {slot.kind === 'human' ? (isMe ? '👤 我' : '👤 真人') : slot.kind === 'ai' ? '🤖 AI' : '空位'}
          </span>
        </div>
        <div className="ls-name">{slot.name}</div>
        {lobbyState?.enableGenerals && slot.kind !== 'empty' && (
          <div className="ls-gen">主将：{GENERALS[slot.generalId].name}</div>
        )}
        <div className="ls-actions">
          {canSit && (
            <button className="btn btn-xs btn-primary" onClick={() => onClaimSeat(slot.seat)}>
              坐此位置
            </button>
          )}
          {isHost && !isMe && slot.kind === 'empty' && (
            <button className="btn btn-xs" onClick={() => onSetSeatAi(slot.seat, true)}>
              + 设为 AI
            </button>
          )}
          {isHost && !isMe && slot.kind === 'ai' && (
            <button className="btn btn-xs" onClick={() => onSetSeatAi(slot.seat, false)}>
              清空为真人位
            </button>
          )}
          {isHost && !isMe && slot.kind === 'human' && (
            <button className="btn btn-xs btn-danger" onClick={() => onKickSeat(slot.seat)}>
              请离
            </button>
          )}
        </div>
      </div>
    );
  };

  const allSeatsFilled = Boolean(lobbyState && lobbyState.slots.every((s) => s.kind !== 'empty'));
  const statusLabel =
    lobbyStatus === 'hub' || lobbyStatus === 'connected'
      ? `🟢 ${getRelayModeLabel()}已在线`
      : lobbyStatus === 'connecting'
        ? '🟡 连接大厅中…'
        : '⚪ 离线（仅本机同浏览器）';

  return (
    <div className="setup-screen">
      <div className="setup-card">
        <header className="setup-header">
          <div>
            <h1>五合一终极牌桌</h1>
            <p className="setup-sub">
              统一入口：1v1 极速单双人 &amp; 2v2 四人标准模式 · 军棋 × 三国杀 × 斗地主 × 血流麻将 × UNO
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-sm btn-gold"
              onClick={() => setShowPushGuide(true)}
              title="查看 iPhone/安卓添加桌面与开启匿名锁屏提醒步骤"
            >
              📱 锁屏提醒与桌面指南
            </button>
            <label className="office-toggle-pill" title="仅静音游戏音效，不改变画面配色">
              <input type="checkbox" checked={officeMode} onChange={onToggleOfficeMode} />
              <span>{officeMode ? '🔇 已静音' : '🔊 音效开'}</span>
            </label>
          </div>
        </header>
        {showPushGuide && (
          <PushNotifyModal
            roomCode={lobbyState?.roomCode ?? null}
            desktopNotify={desktopNotify}
            onToggleDesktopNotify={() => onToggleDesktopNotify?.()}
            onClose={() => setShowPushGuide(false)}
          />
        )}

        {/* Primary Mode Tabs (Unified 1v1 + 2v2) */}
        <div className="setup-mode-bar">
          <div className="mode-tabs">
            <button
              className={`mode-tab ${modeTab === 'lobby' ? 'active' : ''}`}
              onClick={() => setModeTab('lobby')}
            >
              🌐 房间大厅 &amp; 建房
            </button>
            <button
              className="mode-tab mode-tab-pvp"
              onClick={() =>
                onLaunch2P({
                  mode: 'create',
                  opts: {
                    nickname: nickname.trim() || '房主',
                    roomName: '玩家对玩家 1v1 约战房',
                    isPublic,
                    preset: '2h',
                    enableGenerals,
                  },
                })
              }
            >
              🤝 玩家对玩家 1v1（快速建房）
            </button>
            <button
              className="mode-tab"
              onClick={() => onLaunch2P({ mode: 'solo' })}
            >
              ⚡ 单人 1v1（1人 vs 1AI）
            </button>
            <button
              className={`mode-tab ${modeTab === 'formation' ? 'active' : ''}`}
              onClick={() => setModeTab('formation')}
            >
              ♟️ 排兵布阵（全自动武将）
            </button>
            <button
              className={`mode-tab ${modeTab === 'solo' ? 'active' : ''}`}
              onClick={() => setModeTab('solo')}
            >
              ⚔ 单人 2v2（1人+3AI）
            </button>
          </div>
        </div>

        {/* ===== TAB: 排兵布阵（挂机换将 & 双将测试） ===== */}
        {modeTab === 'formation' && (
          <div className="formation-setup-card">
            <div className="setup-grid">
              {renderFormationEditor()}
              <div className="setup-panel">
                <div className="panel-title-row">
                  <h3>♟️ 排兵布阵规则配置</h3>
                  <span className="valid-pill ok">满级 AI 全自动托管</span>
                </div>
                <p className="panel-desc" style={{ margin: '2px 0 8px', fontSize: 12, color: 'var(--muted)' }}>
                  开局后双方全部棋战/出牌/麻将/结束回合均由 <strong>最智能 AI</strong> 自动执行，AI 出牌节奏放慢便于观战与测试武将技能。你只需随时点击更换武将，<strong>下一回合开始前生效</strong>；局内随时可点顶部<strong>「✋ 手动接管」</strong>亲自控制自己回合，切后台/离席自动恢复 AI 托管。
                </p>
                <div className="preset-row" style={{ marginBottom: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${fmDualGenerals ? 'btn-gold' : ''}`}
                    onClick={() => setFmDualGenerals(true)}
                  >
                    👑⚔ 双将模式（主将 + 副将叠加）
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${!fmDualGenerals ? 'btn-gold' : ''}`}
                    onClick={() => setFmDualGenerals(false)}
                  >
                    👑 单将模式（每回合轮换）
                  </button>
                </div>
                <div className="preset-row" style={{ marginBottom: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${fmBenchMode === 'all12' ? 'btn-primary' : ''}`}
                    onClick={() => setFmBenchMode('all12')}
                  >
                    全 {PLAYABLE_GENERAL_IDS.length} 武将自由池（标准+风火林山+钟会）
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${fmBenchMode === 'split6' ? 'btn-primary' : ''}`}
                    onClick={() => setFmBenchMode('split6')}
                  >
                    双方随机平分武将池
                  </button>
                </div>
                <label className="switch-label" style={{ marginBottom: 6 }}>
                  <input
                    type="checkbox"
                    checked={fmEnemyAutoSwap}
                    onChange={(e) => setFmEnemyAutoSwap(e.target.checked)}
                  />
                  <span>允许敌方 AI 根据局势自动轮换武将（单人模式也可随时手动指定敌方武将测试）</span>
                </label>
                <label className="switch-label" style={{ marginBottom: 6 }}>
                  <input
                    type="checkbox"
                    checked={fmPlayerAutoSwap}
                    onChange={(e) => setFmPlayerAutoSwap(e.target.checked)}
                  />
                  <span>🤖 我方也开启 AI 自动选将（全托管观战，局内可随时开关或手动换将）</span>
                </label>
                <label className="switch-label" style={{ marginBottom: 10 }}>
                  <input
                    type="checkbox"
                    checked={fmPlayerManual}
                    onChange={(e) => setFmPlayerManual(e.target.checked)}
                  />
                  <span>✋ 开局直接由我手动控制自己回合（不勾选则默认 AI 全托管，局内随时可切换）</span>
                </label>

                <div className="panel-title-row" style={{ marginTop: 4 }}>
                  <h3>初始主将：{GENERALS[playerGeneral].name}</h3>
                  {fmDualGenerals && (
                    <span className="dq-tag">初始副将：{GENERALS[secondaryGeneral].name}</span>
                  )}
                  <button
                    type="button"
                    className="btn btn-xs btn-gold"
                    onClick={() => {
                      const pool = enabledGeneralIds.filter((gid) => packFilter === '全部' || GENERALS[gid].pack === packFilter);
                      const usePool = pool.length >= 2 ? pool : enabledGeneralIds;
                      if (usePool.length === 0) return;
                      const p1 = usePool[Math.floor(Math.random() * usePool.length)];
                      setPlayerGeneral(p1);
                      if (fmDualGenerals) {
                        const rest = usePool.filter((id) => id !== p1);
                        if (rest.length > 0) setSecondaryGeneral(rest[Math.floor(Math.random() * rest.length)]);
                      }
                    }}
                    title="随机挑选初始主将（双将模式下自动配一名不重复副将）"
                  >
                    🤖 AI自动选将
                  </button>
                </div>
                {renderPackToggleBar(false)}
                <div className="pack-filter-row">
                  {GENERAL_PACKS.filter((pk) => pk === '全部' || effectiveEnabledPacks.includes(pk)).map((pk) => (
                    <button
                      key={`fm_pk_${pk}`}
                      type="button"
                      className={`pack-pill ${packFilter === pk ? 'active' : ''}`}
                      onClick={() => setPackFilter(pk)}
                    >
                      {pk}
                    </button>
                  ))}
                </div>
                <div className="general-grid compact-gen-grid">
                  {enabledGeneralIds.filter((gid) => packFilter === '全部' || GENERALS[gid].pack === packFilter).map((gid) => {
                    const g = GENERALS[gid];
                    const isP = playerGeneral === gid;
                    const isS = fmDualGenerals && secondaryGeneral === gid;
                    return (
                      <button
                        key={`fm_${gid}`}
                        type="button"
                        className={`general-card ${isP ? 'active' : ''} ${isS ? 'is-sec-selected' : ''}`}
                        onClick={() => {
                          if (!fmDualGenerals) {
                            setPlayerGeneral(gid);
                          } else if (isP) {
                            return;
                          } else if (isS) {
                            setSecondaryGeneral(playerGeneral);
                            setPlayerGeneral(gid);
                          } else {
                            setSecondaryGeneral(playerGeneral);
                            setPlayerGeneral(gid);
                          }
                        }}
                      >
                        <div className="gc-head">
                          <GeneralPortrait generalId={gid} size="sm" />
                          <div>
                            <div className="gc-name">
                              {g.name}
                              {isP && <span className="bc-flag primary" style={{ marginLeft: 4 }}>主</span>}
                              {isS && <span className="bc-flag secondary" style={{ marginLeft: 4 }}>副</span>}
                            </div>
                            <div className="gc-sub">{g.skillNames.join(' · ')}</div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="setup-footer">
              <div className="quick-rules">
                <span>• 支持实时过滤战报「👑 仅技能」，精准核验武将技能触发与双将联动</span>
                <span>• 支持单人挂机测试（含敌方指定武将工具），也可建房联机 1v1 排兵布阵</span>
              </div>
              <div className="preset-row">
                <button
                  className="btn btn-gold btn-lg"
                  disabled={!validation.valid}
                  onClick={() => {
                    const formation2P: Record<string, PieceKind> = {};
                    for (const [id, kind] of Object.entries(formation)) {
                      const [r, c] = id.split(',').map(Number);
                      formation2P[`${r - 5},${c - 6}`] = kind;
                    }
                    onLaunch2P({
                      mode: 'formation_solo',
                      opts: {
                        dualGenerals: fmDualGenerals,
                        benchMode: fmBenchMode,
                        enemyAutoSwap: fmEnemyAutoSwap,
                        playerAutoSwap: fmPlayerAutoSwap,
                        playerManualControl: fmPlayerManual,
                        formation: formation2P,
                        initialPrimary: playerGeneral,
                        initialSecondary: secondaryGeneral === playerGeneral
                          ? (enabledGeneralIds.find((id) => id !== playerGeneral) ?? 'caocao')
                          : secondaryGeneral,
                        enabledPacks,
                      },
                    });
                  }}
                >
                  ▶ 开始单人排兵布阵
                </button>
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() =>
                    onLaunch2P({
                      mode: 'create',
                      opts: {
                        nickname: nickname.trim() || '房主',
                        roomName: `排兵布阵·${fmDualGenerals ? '双将' : '单将'}测试房`,
                        isPublic,
                        preset: '2h',
                        enableGenerals: true,
                        enabledPacks,
                        formationMode: true,
                        dualGenerals: fmDualGenerals,
                        benchMode: fmBenchMode,
                        playerManualControl: fmPlayerManual,
                      },
                    })
                  }
                >
                  🌐 建房联机 1v1 排兵布阵
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===== TAB 1: SOLO 2v2 ===== */}
        {modeTab === 'solo' && (
          <>
            <div className="setup-grid">
              {renderFormationEditor()}
              {renderGeneralPicker(enableGenerals, setEnableGenerals)}
            </div>
            <div className="setup-footer">
              <div className="quick-rules">
                <span>• 开局流程：物理蓄力掷骰定先手 → 限时 20 秒选将（5选1）→ 限时 15 秒看牌定缺</span>
                <span>• 1次基础移动 + 1次免费【杀】· 司马懿可用三国杀/扑克改判 · UNO叠层+1手牌上限</span>
              </div>
              <button
                className="btn btn-primary btn-lg"
                disabled={!validation.valid}
                onClick={() =>
                  onStart({
                    enableGenerals,
                    enabledPacks,
                    playerGeneral,
                    southFormation: formation,
                  })
                }
              >
                开始 4 人对决（1人+3AI）
              </button>
            </div>
          </>
        )}

        {/* ===== TAB 2: ROOM LOBBY & CREATE ROOM ===== */}
        {modeTab === 'lobby' && !lobbyState && (
          <div className="lobby-dir-wrap">
            {savedSession && (
              <div className="resume-session-banner">
                <span>
                  🔄 检测到你之前掉线或刷新的房间：<strong>#{savedSession.roomCode}</strong>（
                  {savedSession.gameMode === '2p' ? '1v1' : '2v2'} · 昵称 {savedSession.nickname}）
                </span>
                <div className="prompt-actions">
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      const s = savedSession;
                      setSavedSession(null);
                      if (s.gameMode === '2p' || s.roomCode.startsWith('2')) {
                        onLaunch2P({ mode: 'auto_rejoin', session: s });
                      } else {
                        onJoinRoom(s.roomCode, s.nickname, { mode: 'rejoin', preferredSeat: s.mySeat });
                      }
                    }}
                  >
                    立即重连原座位
                  </button>
                  <button
                    className="btn btn-xs"
                    onClick={() => {
                      clearActiveNetSession();
                      setSavedSession(null);
                    }}
                  >
                    忽略
                  </button>
                </div>
              </div>
            )}
            {netError && <div className="lobby-error-banner">⚠ {netError}</div>}

            <div className="lobby-top-actions">
              <div className="lobby-card create-room-box">
                <div className="panel-title-row">
                  <h3>➕ 创建联机房间（自由配置人机）</h3>
                  <span className="lobby-status-chip">{statusLabel}</span>
                </div>
                <div className="lobby-form-grid">
                  <label>
                    <span>我的昵称</span>
                    <input
                      className="lobby-input"
                      maxLength={12}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="输入昵称"
                    />
                  </label>
                  <label>
                    <span>房间名称</span>
                    <input
                      className="lobby-input"
                      maxLength={20}
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="输入房间标题"
                    />
                  </label>
                </div>
                <div className="create-preset-groups">
                  <div className="cpg-row">
                    <span className="cpg-label">1v1 极速（60格 · 48张极速麻将）</span>
                    <div className="preset-row">
                      <button
                        type="button"
                        className={`btn btn-sm ${createPreset === '2p:2h' ? 'btn-primary' : ''}`}
                        onClick={() => setCreatePreset('2p:2h')}
                      >
                        🤝 玩家对玩家 1v1
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${createPreset === '2p:1h1ai' ? 'btn-primary' : ''}`}
                        onClick={() => setCreatePreset('2p:1h1ai')}
                      >
                        ⚡ 1人 vs 1AI
                      </button>
                    </div>
                  </div>
                  <div className="cpg-row">
                    <span className="cpg-label">2v2 四人（129格 · 108张血流）</span>
                    <div className="preset-row">
                      {PRESET_ORDER.map((pk) => (
                        <button
                          key={pk}
                          type="button"
                          className={`btn btn-sm ${createPreset === `4p:${pk}` ? 'btn-primary' : ''}`}
                          onClick={() => setCreatePreset(`4p:${pk}`)}
                          title={ROOM_PRESET_LABELS[pk].desc}
                        >
                          {ROOM_PRESET_LABELS[pk].label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="create-room-foot">
                  <label className="switch-label">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                    />
                    <span>公开到房间大厅（关闭则为私密房，凭房号/链接加入）</span>
                  </label>
                  <button
                    className="btn btn-primary btn-lg"
                    onClick={() => {
                      const cleanName = nickname.trim() || '房主';
                      const cleanRoom = roomName.trim() || '欢聚五合一开黑房';
                      if (createPreset.startsWith('2p:')) {
                        const preset2p = createPreset.slice(3) as '1h1ai' | '2h';
                        onLaunch2P({
                          mode: 'create',
                          opts: {
                            nickname: cleanName,
                            roomName: cleanRoom,
                            isPublic,
                            preset: preset2p,
                            enableGenerals,
                            enabledPacks,
                          },
                        });
                      } else {
                        const preset4p = createPreset.slice(3) as RoomPresetKey;
                        onCreateRoom({
                          nickname: cleanName,
                          roomName: cleanRoom,
                          isPublic,
                          preset: preset4p,
                          enableGenerals,
                        });
                      }
                    }}
                  >
                    ➕ 建房
                  </button>
                </div>
              </div>

              <div className="lobby-card join-code-box">
                <h3>🔑 输入房间号快速加入</h3>
                <div className="join-code-row">
                  <input
                    className="lobby-input code-input"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="如 ABC234"
                  />
                  <button
                    className="btn btn-gold"
                    disabled={joinCode.trim().length < 4}
                    onClick={() => {
                      const code = joinCode.trim().toUpperCase();
                      const cleanName = nickname.trim() || '访客';
                      if (code.startsWith('2')) {
                        onLaunch2P({ mode: 'join', roomCode: code, nickname: cleanName });
                      } else {
                        onJoinRoom(code, cleanName);
                      }
                    }}
                  >
                    加入房间
                  </button>
                </div>
                <p className="hint-text">房号以 2 开头自动进入 1v1 极速房，以 4 开头自动进入 2v2 四人房！</p>
              </div>
            </div>

            <div className="lobby-card save-load-box">
              <div className="panel-title-row">
                <h3>💾 读取存档（输入对局序号续玩）</h3>
                <button className="btn btn-xs" onClick={() => void listSavedMatches().then(setRecentSaves)}>
                  刷新存档列表
                </button>
              </div>
              <div className="join-code-row">
                <input
                  className="lobby-input code-input"
                  maxLength={12}
                  value={saveCodeInput}
                  onChange={(e) => {
                    setSaveCodeInput(e.target.value.toUpperCase());
                    setSaveLoadErr(null);
                  }}
                  placeholder="如 S2A8K3"
                />
                <button
                  className="btn btn-primary"
                  disabled={saveLoading || saveCodeInput.trim().length < 4}
                  onClick={async () => {
                    setSaveLoading(true);
                    setSaveLoadErr(null);
                    const err = await onResumeSaveRoom(saveCodeInput.trim(), nickname.trim() || '房主');
                    setSaveLoading(false);
                    if (err) setSaveLoadErr(err);
                  }}
                >
                  📂 读档开房（联机续玩）
                </button>
                <button
                  className="btn btn-gold"
                  disabled={saveLoading || saveCodeInput.trim().length < 4}
                  onClick={async () => {
                    setSaveLoading(true);
                    setSaveLoadErr(null);
                    const err = await onResumeSaveSolo(saveCodeInput.trim());
                    setSaveLoading(false);
                    if (err) setSaveLoadErr(err);
                  }}
                >
                  ⚡ 单人续玩（带AI）
                </button>
              </div>
              {saveLoadErr && <div className="lobby-error-banner">⚠ {saveLoadErr}</div>}
              {recentSaves.length > 0 && (
                <div className="recent-saves-row">
                  <span className="hint-text">最近存档：</span>
                  {recentSaves.slice(0, 6).map((sv) => (
                    <button
                      key={sv.code}
                      type="button"
                      className="recent-save-chip"
                      onClick={() => {
                        setSaveCodeInput(sv.code);
                        setSaveLoadErr(null);
                      }}
                    >
                      #{sv.code} · {sv.gameMode === '2p' ? '1v1' : '2v2'} · 第{sv.turn}回合
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lobby-card room-list-box">
              <div className="panel-title-row">
                <h3>🌐 公开房间大厅（{publicRooms.length} 个房间等待中）</h3>
                <button className="btn btn-sm" onClick={onRefreshLobby}>
                  🔄 刷新
                </button>
              </div>
              {publicRooms.length === 0 ? (
                <div className="lobby-empty-rooms">
                  当前大厅暂无公开等待中的房间。点击上方 <strong>「➕ 建房」</strong> 立即创建，或输入好友的房间号加入！
                </div>
              ) : (
                <div className="room-list-grid">
                  {publicRooms.map((r) => (
                    <div key={r.roomCode} className="room-item-card">
                      <div className="ri-top">
                        <div className="ri-title-group">
                          <span className={r.gameMode === '2p' ? 'mode-pill-2p' : 'mode-pill-4p'}>
                            {r.gameMode === '2p' ? '⚡1v1' : '⚔2v2'}
                          </span>
                          <strong>{r.roomName}</strong>
                        </div>
                        <span className="room-code-pill">#{r.roomCode}</span>
                      </div>
                      <div className="ri-meta">
                        <span>房主：{r.hostName}</span>
                        <span>模式：{r.presetLabel}</span>
                        <span>
                          席位：👤{r.humanCount} / 🤖{r.aiCount} / 共{r.maxPlayers}
                        </span>
                        <span>{r.enableGenerals ? '含武将' : '白板'}</span>
                      </div>
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          const cleanName = nickname.trim() || '访客';
                          if (r.gameMode === '2p' || r.roomCode.startsWith('2')) {
                            onLaunch2P({ mode: 'join', roomCode: r.roomCode, nickname: cleanName });
                          } else {
                            onJoinRoom(r.roomCode, cleanName);
                          }
                        }}
                      >
                        加入
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===== TAB 2: INSIDE WAITING ROOM ===== */}
        {modeTab === 'lobby' && lobbyState && (
          <div className="room-waiting-wrap">
            {netError && <div className="lobby-error-banner">⚠ {netError}</div>}

            <div className="room-header-bar">
              <div className="room-id-group">
                <strong>{lobbyState.roomName}</strong>
                <span className="room-code-pill">房间号：{lobbyState.roomCode}</span>
                <span className="ls-badge">{lobbyState.isPublic ? '🌐 公开房' : '🔒 私密房'}</span>
              </div>
              <div className="room-header-btns">
                {onToggleAutoBotOnAway && (
                  <button
                    className={`btn btn-sm ${autoBotOnAway ? 'btn-gold' : ''}`}
                    onClick={onToggleAutoBotOnAway}
                    title="开启后若你关页面或断线，系统会自动启用 AI 代打；联回后立即交还并弹出战局总结"
                  >
                    {autoBotOnAway ? '🤖 离席托管：开' : '🤖 离席托管：关'}
                  </button>
                )}
                <button className="btn btn-sm btn-gold" onClick={copyInviteLink}>
                  {copiedTip ? '✓ 已复制链接' : '📋 复制邀请链接'}
                </button>
                <button className="btn btn-sm" onClick={onLeaveRoom}>
                  退出房间
                </button>
              </div>
            </div>

            {netRole === 'host' && (
              <div className="preset-bar-box">
                <span className="preset-bar-label">一键人机组合：</span>
                <div className="preset-row">
                  {PRESET_ORDER.map((pk) => (
                    <button
                      key={pk}
                      className={`btn btn-sm ${lobbyState.preset === pk ? 'btn-primary' : ''}`}
                      onClick={() => onApplyPreset(pk)}
                      title={ROOM_PRESET_LABELS[pk].desc}
                    >
                      {ROOM_PRESET_LABELS[pk].label}
                    </button>
                  ))}
                </div>
                <label className="switch-label">
                  <input
                    type="checkbox"
                    checked={lobbyState.enableGenerals}
                    onChange={(e) => onToggleLobbyGenerals(e.target.checked)}
                  />
                  <span>启用武将扩展</span>
                </label>
              </div>
            )}

            <div className="team-groups-grid">
              <div className="team-box team-a">
                <div className="team-title">🔴 A队（南军 + 北军 同盟）</div>
                <div className="team-seats">
                  {renderSeatSlotCard(lobbyState.slots[0])}
                  {renderSeatSlotCard(lobbyState.slots[2])}
                </div>
              </div>
              <div className="team-box team-b">
                <div className="team-title">🔵 B队（东军 + 西军 同盟）</div>
                <div className="team-seats">
                  {renderSeatSlotCard(lobbyState.slots[1])}
                  {renderSeatSlotCard(lobbyState.slots[3])}
                </div>
              </div>
            </div>

            {lobbyState.savedMatch ? (
              <div className="saved-room-banner">
                <strong>💾 续玩存档 #{lobbyState.savedMatch.code}（第 {lobbyState.savedMatch.turn} 回合）</strong>
                <span>请各位玩家选择各自原先的阵营席位，未入座席位可设为 AI，点击开始即可无缝续玩！</span>
                <div className="saved-seat-summary-grid">
                  {lobbyState.savedMatch.seatSummaries.map((ss) => (
                    <div key={ss.seat} className="saved-seat-chip">
                      <strong>{SEAT_SHORT[ss.seat as Seat]}军</strong> · {GENERALS[ss.generalId]?.name || '统帅'} · 棋{ss.alivePieces} · 牌{ss.handCount} · 胡{ss.huCount}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="setup-grid">
                {renderFormationEditor()}
                {renderGeneralPicker(lobbyState.enableGenerals)}
              </div>
            )}

            <div className="setup-footer">
              <div className="quick-rules">
                <span>• 你当前位于：<strong>{myLobbySeat !== null ? `${SEAT_SHORT[myLobbySeat]}军` : '未入座'}</strong>（可点击上方任意空位自由换座）</span>
                <span>• 多人开局自动同步掷骰定先手，每位真人独立弹窗选择本方麻将定缺</span>
              </div>
              {netRole === 'host' ? (
                <button
                  className="btn btn-primary btn-lg"
                  disabled={!allSeatsFilled || !validation.valid}
                  onClick={onStartLobbyGame}
                >
                  {allSeatsFilled ? '🚀 开始对局' : '等待空位补满或设为 AI…'}
                </button>
              ) : (
                <span className="waiting-host-chip">等待房主点击开始对局…</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
