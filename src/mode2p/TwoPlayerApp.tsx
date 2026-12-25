import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GameAction,
  GameConfig,
  GameState,
  GeneralId,
  GeneralPack,
  LogCategory,
  PIECE_META,
  PieceKind,
  SEAT_SHORT,
  Seat,
  formatSeatLabel,
  isEnemy,
} from './engine/types';
import { canBonusAttackWithChess, createInitialState, dispatchAction, getPendingActorSeat, getRemainingChessMoves, pickBestGeneralForSeat } from './engine/gameEngine';
import {
  generatePresetFormation,
  getLegalMoves,
  getMobileNonFlagNodes,
  getNonFlagNodes,
  getTrickEligibleTargets,
} from './engine/boardTopology';
import { GENERALS, PLAYABLE_GENERAL_IDS } from './engine/generals';
import { computeBotAction } from './ai/botController';
import {
  P2PGuestSession,
  P2PHostSession,
  P2PMessage,
  ROOM_PRESET_LABELS,
  RoomLobbyState,
  RoomPresetKey,
  applyRoomPreset,
  createPresetSlots,
  generateRoomCode,
} from './net/p2pRoom';
import { LobbyDirectoryClient, PublicRoomSummary } from '../net/lobbyDirectory';
import {
  ActiveNetSession,
  PromotedHostPayload,
  clearActiveNetSession,
  clearAwayBaseline,
  getOrCreateClientToken,
  loadAwayBaseline,
  saveActiveNetSession,
  saveAwayBaseline,
  setActiveNetSessionPaused,
  touchActiveNetSession,
} from '../net/relayTransport';
import {
  SavedMatchRecord,
  saveGameMatch,
} from '../net/saveStore';
import { getSeatPieceCount } from './engine/boardTopology';
import { SetupScreen } from './ui/SetupScreen';
import { LuzhanqiBoard } from './ui/LuzhanqiBoard';
import { InspectInfo, PlayerPanels, PlayerTargetSession } from './ui/PlayerPanels';
import { ActionCockpit, BoardTargetSession } from './ui/ActionCockpit';
import { FormationBenchDock } from './ui/FormationBenchDock';
import { RulesModal } from './ui/RulesModal';
import { BossKeyOverlay } from './ui/BossKeyOverlay';
import { OpeningDiceModal } from './ui/OpeningDiceModal';
import { GeneralPortrait } from './ui/GeneralPortrait';
import {
  AwayRecapData,
  AwayRecapModal,
  FloatingEventToasts,
  PauseOverlay,
  TurnRecapPanel,
  buildAwayRecap,
  captureBoardPieceCounts,
} from '../ui/TurnActivityHud';
import { PushNotifyModal } from '../ui/PushNotifyModal';
import { getSavedPushPrefs, notifyRoomPush, syncExistingPushSubscription } from '../net/pushClient';
import { setAudioMuted, sfx } from './ui/sound';

const GAME_TITLE = '五合一终极牌桌（2人极速版）';
const BOSS_TITLE = '中华人民共和国最高人民法院公报';
const PIECE_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(PIECE_META).map(([k, v]) => [k, v.label])
);

const PROMPT_HINTS: Record<string, string> = {
  SGS_RESPONSE: '请出杀/闪响应',
  SGS_TRICK_REVERSE: '可出无懈/UNO反转',
  HUOGONG_SHOW: '火攻展示手牌',
  HUOGONG_DISCARD: '火攻弃牌点燃',
  PICK_OUTSIDE_PIECE: '点选消灭前线棋子',
  SCOUT_PIECE_PICK: '点选侦察暗棋',
  WUGU_PICK: '五谷丰登选牌',
  TRICK_ZONE_PICK: '自选目标牌',
  MISSILE_TARGET: '发射导弹',
  MAHJONG_CLAIM: '麻将碰/杠/胡',
  MAHJONG_PENG_DISCARD: '碰后出牌',
  MAHJONG_GANG_DISCARD: '杠后出牌',
  MAHJONG_MOQIE_DISCARD: '换牌先打1张',
  DDZ_CHAIN: '斗地主接龙',
  DISCARD_HAND: '弃牌阶段',
  FLAG_DYING_RESCUE: '军旗濒死求桃',
  REVIVE_PIECE_PICK: '选择复活棋子',
  REVIVE_NODE_PICK: '选择复活位置',
  SACRIFICE_PIECE_PICK: '自损牺牲棋子（含营内）',
  PINDIAN_PICK: '拼点选牌',
  SIMAYI_GUICAI: '司马懿鬼才改判',
  GUANXING_PICK: '诸葛亮观星调序',
  TUXI_CHOICE: '张辽突袭抽牌',
  GUANSHI_AXE: '贯石斧强命',
  CIXIONG_CHOICE: '雌雄双股剑',
  QILIN_HORSE_PICK: '麒麟弓弃马',
};

const LOG_TAG: Record<LogCategory, string> = {
  system: '系统',
  chess: '军棋',
  sgs: '三国杀',
  ddz: '斗地主',
  uno: 'UNO',
  mahjong: '麻将',
  missile: '导弹',
  general: '武将',
};

function isWaitingForBot(state: GameState): boolean {
  if (state.phase === 'ended') return false;
  if (state.turn === 0) {
    const sess = state.openingDiceSession;
    if (sess && sess.winnerSeat === null) {
      const active = sess.contenders[sess.queueIdx];
      return active !== undefined && state.players[active].isBot;
    }
    return false;
  }
  const p = state.pendingPrompt;
  if (p) {
    if (p.kind === 'MISSILE_TARGET') return state.players[p.queue[0]].isBot;
    if (p.kind === 'PICK_OUTSIDE_PIECE') return state.players[p.pickerSeat].isBot;
    if (p.kind === 'HUOGONG_SHOW') return state.players[p.targetSeat].isBot;
    if (p.kind === 'HUOGONG_DISCARD') return state.players[p.casterSeat].isBot;
    if (p.kind === 'SCOUT_PIECE_PICK') return state.players[p.pickerSeat].isBot;
    if (p.kind === 'WUGU_PICK') return state.players[p.queue[0]].isBot;
    if (p.kind === 'TRICK_ZONE_PICK') return state.players[p.casterSeat].isBot;
    if (p.kind === 'GUANSHI_AXE') return state.players[p.attackerSeat].isBot;
    if (p.kind === 'CIXIONG_CHOICE') return state.players[p.targetSeat].isBot;
    if (p.kind === 'QILIN_HORSE_PICK') return state.players[p.attackerSeat].isBot;
    if (p.kind === 'REVIVE_PIECE_PICK') return state.players[p.pickerSeat].isBot;
    if (p.kind === 'REVIVE_NODE_PICK') return state.players[p.pickerSeat].isBot;
  if (p.kind === 'SACRIFICE_PIECE_PICK') return state.players[p.seat].isBot;
  if (p.kind === 'PINDIAN_PICK') return state.players[p.step === 'initiator' ? p.initiatorSeat : p.targetSeat].isBot;
    if (p.kind === 'FLAG_DYING_RESCUE') return state.players[p.queue[0]].isBot;
    if (p.kind === 'MAHJONG_GANG_DISCARD') return state.players[p.seat].isBot;
    if (p.kind === 'DISCARD_HAND') return state.players[p.seat].isBot;
    if (p.kind === 'SIMAYI_GUICAI') return state.players[p.simayiSeat].isBot;
    if (p.kind === 'GUANXING_PICK') return state.players[p.seat].isBot;
    if (p.kind === 'TUXI_CHOICE') return state.players[p.seat].isBot;
    if (p.kind === 'MAHJONG_CLAIM') {
      const nextOpt = p.options.find((o) => !p.decidedSeats.includes(o.seat));
      return Boolean(nextOpt && state.players[nextOpt.seat].isBot);
    }
    if (p.kind === 'MAHJONG_PENG_DISCARD') return state.players[p.seat].isBot;
    if (p.kind === 'MAHJONG_MOQIE_DISCARD') return state.players[p.seat].isBot;
    if (p.kind === 'DDZ_CHAIN') return state.players[p.chain.pendingSeat].isBot;
    if (p.kind === 'SGS_TRICK_REVERSE') return state.players[p.targetSeat].isBot;
    if (p.kind === 'SGS_RESPONSE') return state.players[p.targetSeat].isBot;
    return false;
  }
  return state.players[state.currentSeat].isBot;
}

function getActionActorSeat(action: GameAction): Seat | null {
  if ('catcherSeat' in action) return action.catcherSeat;
  if ('seat' in action) return action.seat;
  return null;
}

function playActionSfx(prev: GameState | null, action: GameAction) {
  if (action.type === 'MOVE_PIECE') {
    if (prev?.board[action.toId]) sfx.combat();
    else sfx.move();
  } else if (action.type === 'LAUNCH_MISSILE') {
    sfx.missile();
  } else if (action.type === 'PLAY_UNO_CARD' || action.type === 'CALL_UNO') {
    sfx.uno();
  } else if (action.type === 'DISCARD_MAHJONG') {
    sfx.mahjong();
  } else if (action.type === 'CLAIM_MAHJONG' && action.decision === 'hu') {
    sfx.hu();
  } else if (action.type === 'SELF_MAHJONG_ACTION' && action.action === 'zimo_hu') {
    sfx.hu();
  } else {
    sfx.card();
  }
}

const GENERAL_PICK_SECONDS = 20;

export type TwoPlayerLaunchRequest =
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
        preset: RoomPresetKey;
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
  | { mode: 'resume_room'; save: SavedMatchRecord; nickname: string };

export interface TwoPlayerAppProps {
  officeMode: boolean;
  onToggleOfficeMode: () => void;
  launch: TwoPlayerLaunchRequest;
  onExitToUnifiedLobby: () => void;
}

export const App: React.FC<TwoPlayerAppProps> = ({
  officeMode,
  onToggleOfficeMode,
  launch,
  onExitToUnifiedLobby,
}) => {
  const initialRoomCode = launch.mode === 'join' ? launch.roomCode : '';

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [selectedPieceNodeId, setSelectedPieceNodeId] = useState<string | null>(null);
  const [selectedShaCardIds, setSelectedShaCardIds] = useState<string[]>([]);
  const [godView, setGodView] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [mobileLogOpen, setMobileLogOpen] = useState(false);
  const [skillLogOnly, setSkillLogOnly] = useState(false);
  const [showFormationHands, setShowFormationHands] = useState(false);
  const [inspectInfo, setInspectInfo] = useState<InspectInfo | null>(null);
  const [aiSpeed, setAiSpeed] = useState<number>(520);
  const [bossKeyActive, setBossKeyActive] = useState(false);
  const [desktopNotify, setDesktopNotify] = useState<boolean>(() => {
    try { return localStorage.getItem('ft_desktop_notify') === '1'; } catch { return false; }
  });
  const [showPushModal, setShowPushModal] = useState(false);
  const [pushEnabled, setPushEnabled] = useState<boolean>(() => getSavedPushPrefs().enabled);
  const [openingStep, setOpeningStep] = useState<'none' | 'dice' | 'general'>('none');
  const [generalCandidates, setGeneralCandidates] = useState<GeneralId[]>([]);
  const [pickTimeLeft, setPickTimeLeft] = useState<number>(GENERAL_PICK_SECONDS);
  const [boardTargetSession, setBoardTargetSession] = useState<BoardTargetSession | null>(null);
  const [playerTargetSession, setPlayerTargetSession] = useState<PlayerTargetSession | null>(null);
  const [ddzShaArmed, setDdzShaArmed] = useState<boolean>(false);

  // Multiplayer / Room Lobby state
  const [netRole, setNetRole] = useState<'solo' | 'host' | 'guest'>('solo');
  const [mySeat, setMySeat] = useState<Seat>(0);
  const [lobbyState, setLobbyState] = useState<RoomLobbyState | null>(null);
  const [myLobbySeat, setMyLobbySeat] = useState<Seat | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [lobbyStatus, setLobbyStatus] = useState<'connecting' | 'hub' | 'connected' | 'offline'>('offline');
  const [netError, setNetError] = useState<string | null>(null);
  const [reconnectBanner, setReconnectBanner] = useState<string | null>(null);
  const [disconnectedSeats, setDisconnectedSeats] = useState<Seat[]>([]);
  const [autoBotOnAway, setAutoBotOnAway] = useState<boolean>(() => {
    try { return localStorage.getItem('ft_auto_bot_away') === '1'; } catch { return false; }
  });
  const [awayRecap, setAwayRecap] = useState<AwayRecapData | null>(null);
  const [savedMatchCode, setSavedMatchCode] = useState<string | null>(null);
  const [saveModalInfo, setSaveModalInfo] = useState<{
    code: string;
    storage: 'server' | 'local';
    turn: number;
    copied?: boolean;
  } | null>(null);
  const [draftTimeLeft, setDraftTimeLeft] = useState<number>(GENERAL_PICK_SECONDS);
  const [showTopMore, setShowTopMore] = useState(false);
  const loadedSaveStateRef = useRef<GameState | null>(null);
  const loadedSaveMetaRef = useRef<RoomLobbyState['savedMatch'] | undefined>(undefined);

  const timerRef = useRef<number | null>(null);
  const hostSessionRef = useRef<P2PHostSession | null>(null);
  const guestSessionRef = useRef<P2PGuestSession | null>(null);
  const lobbyDirRef = useRef<LobbyDirectoryClient | null>(null);
  const lobbyRef = useRef<RoomLobbyState | null>(null);
  const gameStateRef = useRef<GameState | null>(null);
  const netRoleRef = useRef<'solo' | 'host' | 'guest'>('solo');
  const mySeatRef = useRef<Seat>(0);
  const peerSeatMapRef = useRef<Map<string, Seat>>(new Map());
  const seatTokenMapRef = useRef<Map<Seat, string>>(new Map());
  const hostPeerIdRef = useRef<string>('host');
  const bannerTimerRef = useRef<number | null>(null);
  const autoBotOnAwayRef = useRef(autoBotOnAway);
  const formationAwayAutoRef = useRef(false);
  const normalAwayAutoRef = useRef(false);
  const formationHostManualRef = useRef(false);
  const syncedAutoBotKeyRef = useRef<string | null>(null);
  const pendingRecapRoomRef = useRef<string | null>(null);
  const lastTurnPushKeyRef = useRef<string>('');

  lobbyRef.current = lobbyState;
  gameStateRef.current = gameState;
  netRoleRef.current = netRole;
  mySeatRef.current = mySeat;
  autoBotOnAwayRef.current = autoBotOnAway;

  const tryBuildAndShowRecap = useCallback(
    (roomCode: string, state: GameState, seat: Seat, wasAutoBotOverride?: boolean) => {
      const code = roomCode.trim().toUpperCase();
      const base = loadAwayBaseline(code);
      if (base && state.turn > 0) {
        const recap = buildAwayRecap(base, state, {
          mySeat: seat,
          isEnemySeat: (s) => isEnemy(seat, s as Seat),
          pieceLabels: PIECE_LABELS,
          seatShort: SEAT_SHORT,
          myPlayerName: state.players[seat]?.name,
          wasAutoBotOverride: wasAutoBotOverride ?? base.wasAutoBot,
        });
        if (recap) setAwayRecap(recap);
      }
      pendingRecapRoomRef.current = null;
      if (state.turn > 0 && state.phase === 'playing') {
        const lastLogId = state.logs.reduce((m, e) => (e.id > m ? e.id : m), 0);
        saveAwayBaseline({
          roomCode: code,
          mySeat: seat,
          turn: state.turn,
          lastLogId,
          wasAutoBot: autoBotOnAwayRef.current,
          pieceCountsBySeat: captureBoardPieceCounts(state.board),
          savedAt: Date.now(),
        });
      }
    },
    []
  );

  useEffect(() => {
    const code = lobbyState?.roomCode;
    if (!code || netRole === 'solo' || !gameState || gameState.turn <= 0) return;
    if (gameState.phase === 'ended') {
      clearAwayBaseline(code);
      return;
    }
    if (pendingRecapRoomRef.current === code) return;
    const lastLogId = gameState.logs.reduce((m, e) => (e.id > m ? e.id : m), 0);
    saveAwayBaseline({
      roomCode: code,
      mySeat,
      turn: gameState.turn,
      lastLogId,
      wasAutoBot: autoBotOnAway,
      pieceCountsBySeat: captureBoardPieceCounts(gameState.board),
      savedAt: Date.now(),
    });
  }, [gameState, lobbyState?.roomCode, netRole, mySeat, autoBotOnAway]);

  useEffect(() => {
    if (netRole !== 'host' || !gameState || !lobbyState || gameState.phase !== 'playing' || gameState.pausedBy || gameState.turn <= 0) {
      return;
    }
    const promptActor = getPendingActorSeat(gameState);
    const targetSeat = promptActor ?? gameState.currentSeat;
    if (!disconnectedSeats.includes(targetSeat)) return;
    if (gameState.players[targetSeat]?.isBot) return;
    const targetToken = seatTokenMapRef.current.get(targetSeat);
    if (!targetToken) return;
    const kind = promptActor !== null ? 'urgent_prompt' : 'your_turn';
    const key = `${lobbyState.roomCode}:${gameState.turn}:${targetSeat}:${kind}:${gameState.pendingPrompt?.kind ?? ''}`;
    if (lastTurnPushKeyRef.current === key) return;
    lastTurnPushKeyRef.current = key;
    void notifyRoomPush(lobbyState.roomCode, kind, [targetToken]);
  }, [netRole, gameState, lobbyState, disconnectedSeats]);

  const flashReconnectBanner = useCallback((msg: string, durationMs = 4500) => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setReconnectBanner(msg);
    if (durationMs > 0) {
      bannerTimerRef.current = window.setTimeout(() => {
        setReconnectBanner((cur) => (cur === msg ? null : cur));
        bannerTimerRef.current = null;
      }, durationMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      hostSessionRef.current?.destroy(false);
      guestSessionRef.current?.destroy();
      lobbyDirRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    if (netRole !== 'solo' && gameState && gameState.phase === 'playing') {
      setActiveNetSessionPaused(Boolean(gameState.pausedBy), lobbyState?.roomCode);
    }
  }, [gameState?.pausedBy, gameState?.phase, lobbyState?.roomCode, netRole]);

  useEffect(() => {
    if (gameState?.phase === 'ended' && netRole !== 'solo') {
      clearActiveNetSession();
    }
  }, [gameState?.phase, netRole]);

  const isPvpMatch = Boolean(
    gameState &&
      (gameState.players.some(
        (p) => isEnemy(mySeat, p.seat) && (!p.isBot || Boolean(p.isManaged))
      ) ||
        lobbyState?.slots.some(
          (s) => isEnemy(mySeat, s.seat) && s.kind === 'human'
        ))
  );
  const effectiveGodView = !isPvpMatch && godView;

  useEffect(() => {
    if (isPvpMatch && godView) setGodView(false);
  }, [isPvpMatch, godView]);

  useEffect(() => {
    setAudioMuted(officeMode);
    try { localStorage.setItem('fusion_office_mode_2p', officeMode ? '1' : '0'); } catch { /* ignore */ }
  }, [officeMode]);

  useEffect(() => {
    if (bossKeyActive) document.title = BOSS_TITLE;
    else document.title = GAME_TITLE;
  }, [bossKeyActive]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2' || (e.altKey && (e.key === 'b' || e.key === 'B'))) {
        e.preventDefault();
        setBossKeyActive((v) => !v);
      } else if (e.altKey && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        onToggleOfficeMode();
      } else if (e.key === 'Escape') {
        if (inspectInfo) setInspectInfo(null);
        else if (bossKeyActive) setBossKeyActive(false);
        else if (showRules) setShowRules(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bossKeyActive, showRules, inspectInfo, onToggleOfficeMode]);

  const toPublicSummary = (lobby: RoomLobbyState): PublicRoomSummary => ({
    roomCode: lobby.roomCode,
    gameMode: '2p',
    roomName: lobby.roomName,
    hostName: lobby.slots.find((s) => s.peerId === hostPeerIdRef.current)?.name || lobby.slots[0].name,
    presetLabel: ROOM_PRESET_LABELS[lobby.preset].label,
    humanCount: lobby.slots.filter((s) => s.kind === 'human').length,
    aiCount: lobby.slots.filter((s) => s.kind === 'ai').length,
    maxPlayers: 2,
    enableGenerals: lobby.enableGenerals,
    updatedAt: Date.now(),
  });

  const pushHostSnapshot = useCallback((lobby: RoomLobbyState | null, state: GameState | null) => {
    if (netRoleRef.current !== 'host' || !hostSessionRef.current) return;
    if (!lobby && !state) return;
    const seatTokens: Record<string, string> = {};
    for (const [st, tk] of seatTokenMapRef.current.entries()) {
      seatTokens[String(st)] = tk;
    }
    hostSessionRef.current.syncSnapshot({
      lobby,
      gameState: state,
      seatTokens,
    });
  }, []);

  const syncLobbyToGuests = useCallback((nextLobby: RoomLobbyState) => {
    setLobbyState(nextLobby);
    lobbyRef.current = nextLobby;
    const host = hostSessionRef.current;
    if (host) {
      for (const [peerId, conn] of host.conns.entries()) {
        if (conn.open) {
          const assigned = peerSeatMapRef.current.get(peerId) ?? null;
          conn.send({ type: 'LOBBY_SYNC', lobby: nextLobby, yourSeat: assigned } satisfies P2PMessage);
        }
      }
      pushHostSnapshot(nextLobby, gameStateRef.current);
    }
    const dir = lobbyDirRef.current;
    if (dir) {
      if (nextLobby.isPublic && !nextLobby.started) dir.announceRoom(toPublicSummary(nextLobby));
      else dir.removeRoom(nextLobby.roomCode);
    }
  }, [pushHostSnapshot]);

  const applyAndBroadcastHostAction = useCallback((action: GameAction) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const next = dispatchAction(prev, action);
      if (next !== prev) {
        playActionSfx(prev, action);
        if (netRoleRef.current === 'host' && hostSessionRef.current) {
          hostSessionRef.current.broadcast({ type: 'GAME_STATE_SYNC', state: next });
          pushHostSnapshot(lobbyRef.current, next);
          if (next.phase !== 'ended') touchActiveNetSession();
        }
      }
      return next;
    });
    if (action.type === 'MOVE_PIECE' || action.type === 'END_TURN') {
      setSelectedPieceNodeId(null);
      setDdzShaArmed(false);
    }
    if (action.type === 'END_TURN') setPlayerTargetSession(null);
  }, [pushHostSnapshot]);

  const handleDispatch = useCallback(
    (action: GameAction) => {
      if (action.type === 'TOGGLE_PAUSE' && lobbyRef.current?.roomCode) {
        void notifyRoomPush(lobbyRef.current.roomCode, action.paused ? 'pause' : 'resume');
      }
      if (netRoleRef.current === 'guest') {
        guestSessionRef.current?.send({ type: 'CLIENT_ACTION', action });
        if (action.type === 'MOVE_PIECE' || action.type === 'END_TURN') {
          setSelectedPieceNodeId(null);
          setDdzShaArmed(false);
        }
        if (action.type === 'END_TURN') setPlayerTargetSession(null);
        return;
      }
      applyAndBroadcastHostAction(action);
    },
    [applyAndBroadcastHostAction]
  );

  const ensureLobbyDirectory = useCallback(() => {
    if (lobbyDirRef.current) return lobbyDirRef.current;
    const dir = new LobbyDirectoryClient(
      (rooms) => setPublicRooms(rooms),
      (status) => setLobbyStatus(status)
    );
    lobbyDirRef.current = dir;
    return dir;
  }, []);

  const handleLeaveRoom = useCallback((clearSaved = false, closeServerRoom = false) => {
    const prevCode = lobbyRef.current?.roomCode;
    if (clearSaved) {
      clearActiveNetSession();
      if (prevCode) clearAwayBaseline(prevCode);
    }
    if (lobbyRef.current && lobbyDirRef.current) {
      lobbyDirRef.current.removeRoom(lobbyRef.current.roomCode);
    }
    hostSessionRef.current?.destroy(closeServerRoom);
    hostSessionRef.current = null;
    guestSessionRef.current?.destroy();
    guestSessionRef.current = null;
    peerSeatMapRef.current.clear();
    seatTokenMapRef.current.clear();
    syncedAutoBotKeyRef.current = null;
    pendingRecapRoomRef.current = null;
    setAwayRecap(null);
    setLobbyState(null);
    lobbyRef.current = null;
    setMyLobbySeat(null);
    setNetRole('solo');
    netRoleRef.current = 'solo';
    setMySeat(0);
    setNetError(null);
    setReconnectBanner(null);
    setDisconnectedSeats([]);
  }, []);

  const createHostCallbacks = useCallback(
    (nickname: string, initialLobby?: RoomLobbyState, isPublic?: boolean) => ({
      onReady: (peerId: string, roomCode: string) => {
        hostPeerIdRef.current = peerId;
        seatTokenMapRef.current.set(mySeatRef.current, getOrCreateClientToken());
        if (initialLobby) {
          const updatedSlots = initialLobby.slots.map((s) =>
            s.seat === 0 ? { ...s, peerId, name: nickname, autoBotOnAway: autoBotOnAwayRef.current } : s
          ) as RoomLobbyState['slots'];
          const readyLobby = { ...initialLobby, slots: updatedSlots };
          setLobbyState(readyLobby);
          lobbyRef.current = readyLobby;
          setMyLobbySeat(0);
          setMySeat(0);
          mySeatRef.current = 0;
          setNetRole('host');
          netRoleRef.current = 'host';
          saveActiveNetSession({
            roomCode,
            gameMode: '2p',
            role: 'host',
            mySeat: 0,
            nickname,
            hostToken: hostSessionRef.current?.hostToken,
          });
          pushHostSnapshot(readyLobby, gameStateRef.current);
          void syncExistingPushSubscription(roomCode);
          if (isPublic) lobbyDirRef.current?.announceRoom(toPublicSummary(readyLobby));
        }
      },
      onClientMessage: (peerId: string, msg: P2PMessage) => {
        const curLobby = lobbyRef.current;
        const session = hostSessionRef.current;
        if (!curLobby || !session) return;
        if (msg.type === 'JOIN_HELLO') {
          const token = msg.clientToken;
          let rejoinSeat: Seat | null = null;
          if (token) {
            for (const [st, tk] of seatTokenMapRef.current.entries()) {
              if (tk === token) { rejoinSeat = st; break; }
            }
          }
          if (rejoinSeat === null && curLobby.started) {
            const disc = curLobby.slots.find(
              (s) => s.kind === 'human' && !s.connected && s.seat !== mySeatRef.current && s.name === msg.name
            );
            if (disc) rejoinSeat = disc.seat;
          }
          if (rejoinSeat !== null && rejoinSeat === mySeatRef.current) {
            return;
          }
          if (rejoinSeat !== null) {
            peerSeatMapRef.current.set(peerId, rejoinSeat);
            if (token) seatTokenMapRef.current.set(rejoinSeat, token);
            const nextSlots = curLobby.slots.map((s) =>
              s.seat === rejoinSeat ? { ...s, kind: 'human' as const, name: msg.name || s.name, peerId, connected: true } : s
            ) as RoomLobbyState['slots'];
            const nextLobby = { ...curLobby, slots: nextSlots };
            syncLobbyToGuests(nextLobby);
            session.sendTo(peerId, { type: 'LOBBY_SYNC', lobby: nextLobby, yourSeat: rejoinSeat });
            setDisconnectedSeats((prev) => prev.filter((x) => x !== rejoinSeat));
            const curGame = gameStateRef.current;
            if (curGame) {
              if (curGame.players[rejoinSeat].isBot && !curGame.formationMode) {
                applyAndBroadcastHostAction({ type: 'TOGGLE_SEAT_BOT', seat: rejoinSeat, isBot: false });
              } else {
                session.sendTo(peerId, { type: 'GAME_STATE_SYNC', state: curGame });
              }
            }
            return;
          }
          if (curLobby.started) {
            session.sendTo(peerId, { type: 'ERROR_MSG', message: '该房间已开始对局' });
            return;
          }
          const emptySlot = curLobby.slots.find((s) => s.kind === 'empty');
          if (!emptySlot) {
            session.sendTo(peerId, { type: 'ERROR_MSG', message: '房间已满' });
            return;
          }
          const nextSlots = curLobby.slots.map((s) =>
            s.seat === emptySlot.seat ? { ...s, kind: 'human' as const, name: msg.name, peerId, connected: true } : s
          ) as RoomLobbyState['slots'];
          peerSeatMapRef.current.set(peerId, emptySlot.seat);
          if (token) seatTokenMapRef.current.set(emptySlot.seat, token);
          syncLobbyToGuests({ ...curLobby, slots: nextSlots });
          return;
        }
        if (msg.type === 'CLAIM_SEAT') {
          if (curLobby.started) return;
          const target = curLobby.slots[msg.seat];
          if (!target || target.kind !== 'empty') return;
          const oldSeat = peerSeatMapRef.current.get(peerId);
          const nextSlots = curLobby.slots.map((s) => {
            if (oldSeat !== undefined && s.seat === oldSeat) {
              return { ...s, kind: 'empty' as const, name: `空位(${SEAT_SHORT[s.seat]}军)`, peerId: undefined, formation: undefined, connected: false };
            }
            if (s.seat === msg.seat) {
              return { ...s, kind: 'human' as const, name: msg.name, peerId, connected: true };
            }
            return s;
          }) as RoomLobbyState['slots'];
          peerSeatMapRef.current.set(peerId, msg.seat);
          if (oldSeat !== undefined) {
            const oldTk = seatTokenMapRef.current.get(oldSeat);
            seatTokenMapRef.current.delete(oldSeat);
            if (oldTk) seatTokenMapRef.current.set(msg.seat, oldTk);
          }
          syncLobbyToGuests({ ...curLobby, slots: nextSlots });
          return;
        }
        if (msg.type === 'UPDATE_MY_SETUP') {
          const owned = peerSeatMapRef.current.get(peerId);
          if (owned === undefined || owned !== msg.seat) return;
          const takenByOther = curLobby.slots.some(
            (s) => s.seat !== msg.seat && s.kind !== 'empty' && s.generalId === msg.generalId
          );
          const nextSlots = curLobby.slots.map((s) =>
            s.seat === msg.seat
              ? { ...s, formation: msg.formation, generalId: takenByOther ? s.generalId : msg.generalId }
              : s
          ) as RoomLobbyState['slots'];
          syncLobbyToGuests({ ...curLobby, slots: nextSlots });
          return;
        }
        if (msg.type === 'SET_AUTO_BOT') {
          const owned = peerSeatMapRef.current.get(peerId);
          if (owned === undefined || owned !== msg.seat) return;
          const nextSlots = curLobby.slots.map((s) =>
            s.seat === msg.seat ? { ...s, autoBotOnAway: Boolean(msg.enabled) } : s
          ) as RoomLobbyState['slots'];
          syncLobbyToGuests({ ...curLobby, slots: nextSlots });
          return;
        }
        if (msg.type === 'CLIENT_ACTION') {
          const owned =
            peerSeatMapRef.current.get(peerId) ??
            curLobby.slots.find((s) => s.peerId === peerId)?.seat;
          if (msg.action.type === 'TOGGLE_PAUSE') {
            const actorSeat = (owned ?? msg.action.seat) as Seat;
            applyAndBroadcastHostAction({ ...msg.action, seat: actorSeat });
            return;
          }
          if (owned === undefined) return;
          const actor = getActionActorSeat(msg.action);
          if (actor !== null && actor !== owned) return;
          applyAndBroadcastHostAction(msg.action);
        }
      },
      onPeerDisconnected: (peerId: string) => {
        const seat = peerSeatMapRef.current.get(peerId);
        peerSeatMapRef.current.delete(peerId);
        if (seat === undefined) return;
        const curGame = gameStateRef.current;
        const curLobby = lobbyRef.current;
        if (curGame && curGame.phase !== 'ended') {
          setDisconnectedSeats((prev) => (prev.includes(seat) ? prev : [...prev, seat]));
          const shouldAutoBot = Boolean(curGame.formationMode || curLobby?.slots[seat]?.autoBotOnAway);
          if (curLobby) {
            const nextSlots = curLobby.slots.map((s) =>
              s.seat === seat ? { ...s, connected: false, peerId: undefined } : s
            ) as RoomLobbyState['slots'];
            syncLobbyToGuests({ ...curLobby, slots: nextSlots });
          }
          if (shouldAutoBot && !curGame.players[seat].isBot) {
            applyAndBroadcastHostAction({ type: 'TOGGLE_SEAT_BOT', seat, isBot: true });
          }
          if (curGame.formationMode && !curGame.players[seat].autoSwapGenerals) {
            applyAndBroadcastHostAction({ type: 'TOGGLE_AUTO_SWAP_GENERALS', seat, enabled: true });
          }
          return;
        }
        if (curLobby && !curLobby.started) {
          seatTokenMapRef.current.delete(seat);
          const nextSlots = curLobby.slots.map((s) =>
            s.seat === seat ? { ...s, kind: 'empty' as const, name: `空位(${SEAT_SHORT[seat]}军)`, peerId: undefined, formation: undefined, connected: false } : s
          ) as RoomLobbyState['slots'];
          syncLobbyToGuests({ ...curLobby, slots: nextSlots });
        }
      },
      onReconnecting: (attempt: number) =>
        setReconnectBanner(`🔄 网络波动，正在自动重连服务器（第 ${attempt} 次）…`),
      onReconnected: () => {
        flashReconnectBanner('✅ 已恢复连接，状态已同步', 3000);
        if (lobbyRef.current) syncLobbyToGuests(lobbyRef.current);
        if (gameStateRef.current) {
          hostSessionRef.current?.broadcast({ type: 'GAME_STATE_SYNC', state: gameStateRef.current });
          pushHostSnapshot(lobbyRef.current, gameStateRef.current);
        }
      },
      onError: (err: string) => setNetError(err),
    }),
    [syncLobbyToGuests, applyAndBroadcastHostAction, pushHostSnapshot, flashReconnectBanner]
  );

  const adoptAsHost = useCallback(
    (info: PromotedHostPayload, myNickname: string) => {
      guestSessionRef.current = null;
      peerSeatMapRef.current.clear();

      const snap = info.snapshot;
      const snapLobby = (snap?.lobby as RoomLobbyState | null | undefined) ?? lobbyRef.current;
      const snapGame = (snap?.gameState as GameState | null | undefined) ?? gameStateRef.current;

      const resolvedSeat = ((info.yourSeat ?? mySeatRef.current ?? 0) as Seat);
      seatTokenMapRef.current.clear();
      if (snap?.seatTokens && typeof snap.seatTokens === 'object') {
        for (const [k, v] of Object.entries(snap.seatTokens)) {
          const s = Number(k);
          if (Number.isInteger(s) && v) seatTokenMapRef.current.set(s as Seat, v);
        }
      }
      seatTokenMapRef.current.set(resolvedSeat, getOrCreateClientToken());

      hostPeerIdRef.current = info.peerId;
      setNetRole('host');
      netRoleRef.current = 'host';
      setMySeat(resolvedSeat);
      mySeatRef.current = resolvedSeat;
      setMyLobbySeat(resolvedSeat);
      setNetError(null);

      const offlineSeats: Seat[] = [];
      let nextLobby: RoomLobbyState | null = null;
      if (snapLobby) {
        const nextSlots = snapLobby.slots.map((sl) => {
          if (sl.seat === resolvedSeat) {
            return {
              ...sl,
              kind: 'human' as const,
              name: myNickname || sl.name,
              peerId: info.peerId,
              connected: true,
              autoBotOnAway: autoBotOnAwayRef.current,
            };
          }
          if (sl.kind === 'human') {
            offlineSeats.push(sl.seat);
            return { ...sl, connected: false, peerId: undefined };
          }
          return sl;
        }) as RoomLobbyState['slots'];
        nextLobby = { ...snapLobby, slots: nextSlots };
        setLobbyState(nextLobby);
        lobbyRef.current = nextLobby;
      }

      let restoredGame = snapGame ? (JSON.parse(JSON.stringify(snapGame)) as GameState) : null;
      const wasMySeatBot = Boolean(restoredGame?.players[resolvedSeat]?.isBot);
      if (restoredGame) {
        if (restoredGame.players[resolvedSeat].isBot && !restoredGame.formationMode) {
          restoredGame = dispatchAction(restoredGame, { type: 'TOGGLE_SEAT_BOT', seat: resolvedSeat, isBot: false });
        }
        if (restoredGame.phase === 'playing' && nextLobby) {
          for (const os of offlineSeats) {
            if ((restoredGame.formationMode || nextLobby.slots[os]?.autoBotOnAway) && !restoredGame.players[os].isBot) {
              restoredGame = dispatchAction(restoredGame, { type: 'TOGGLE_SEAT_BOT', seat: os, isBot: true });
            }
            if (restoredGame.formationMode && !restoredGame.players[os].autoSwapGenerals) {
              restoredGame = dispatchAction(restoredGame, { type: 'TOGGLE_AUTO_SWAP_GENERALS', seat: os, enabled: true });
            }
          }
        }
        setOpeningStep('none');
        setGameState(restoredGame);
        gameStateRef.current = restoredGame;
        setDisconnectedSeats(restoredGame.phase === 'playing' ? offlineSeats : []);
        tryBuildAndShowRecap(info.roomCode, restoredGame, resolvedSeat, wasMySeatBot || undefined);
      }

      const hostSession = new P2PHostSession(
        info.roomCode,
        createHostCallbacks(myNickname),
        info.hostToken,
        {
          adoptedWs: info.ws,
          peerId: info.peerId,
          reattachedGuests: info.reattachedGuests,
          clientToken: getOrCreateClientToken(),
          hostName: myNickname,
        }
      );
      hostSessionRef.current = hostSession;

      saveActiveNetSession({
        roomCode: info.roomCode,
        gameMode: '2p',
        role: 'host',
        mySeat: resolvedSeat,
        nickname: myNickname,
        hostToken: info.hostToken,
      });

      if (nextLobby || restoredGame) {
        pushHostSnapshot(nextLobby, restoredGame ?? null);
      }
      flashReconnectBanner(
        `🔄 已自动联回对局 #${info.roomCode}（可直接出子，对方回来后自动回应，对局保留 1 小时）`,
        5500
      );
    },
    [createHostCallbacks, pushHostSnapshot, flashReconnectBanner, tryBuildAndShowRecap]
  );

  const handleCreateRoom = useCallback(
    (
      opts: {
        nickname: string;
        roomName: string;
        isPublic: boolean;
        preset: RoomPresetKey;
        enableGenerals: boolean;
        enabledPacks?: GeneralPack[];
        formationMode?: boolean;
        dualGenerals?: boolean;
        benchMode?: 'all12' | 'split6';
        playerManualControl?: boolean;
      },
      savedMatch?: RoomLobbyState['savedMatch'],
      savedState?: GameState
    ) => {
      ensureLobbyDirectory();
      handleLeaveRoom(false, true);
      setNetError(null);
      loadedSaveStateRef.current = savedState ?? null;
      loadedSaveMetaRef.current = savedMatch;
      formationHostManualRef.current = Boolean(opts.formationMode && opts.playerManualControl);
      const code = generateRoomCode();
      const tempHostId = `host-${code}`;
      hostPeerIdRef.current = tempHostId;
      const initialLobby: RoomLobbyState = {
        roomCode: code,
        roomName: opts.roomName,
        isPublic: opts.isPublic,
        preset: opts.preset,
        enableGenerals: opts.enableGenerals || Boolean(opts.formationMode),
        enabledPacks: opts.enabledPacks,
        formationMode: Boolean(opts.formationMode),
        dualGenerals: Boolean(opts.dualGenerals),
        benchMode: opts.benchMode,
        slots: createPresetSlots(opts.nickname, tempHostId, opts.preset),
        started: false,
        savedMatch,
      };

      const session = new P2PHostSession(
        code,
        createHostCallbacks(opts.nickname, initialLobby, opts.isPublic),
        undefined,
        { clientToken: getOrCreateClientToken(), hostName: opts.nickname }
      );

      hostSessionRef.current = session;
      setLobbyState(initialLobby);
      lobbyRef.current = initialLobby;
      setMyLobbySeat(0);
      setMySeat(0);
      mySeatRef.current = 0;
      setNetRole('host');
      netRoleRef.current = 'host';
    },
    [ensureLobbyDirectory, handleLeaveRoom, createHostCallbacks]
  );

  const handleJoinRoom = useCallback(
    (roomCode: string, nickname: string, rejoinOpts?: { mode: 'rejoin'; preferredSeat?: number }) => {
      ensureLobbyDirectory();
      handleLeaveRoom(false, false);
      setNetError(null);
      const normCode = roomCode.trim().toUpperCase();
      pendingRecapRoomRef.current = normCode;
      syncedAutoBotKeyRef.current = null;
      const guest = new P2PGuestSession(
        roomCode,
        nickname,
        {
          onConnected: () => {
            setNetRole('guest');
            netRoleRef.current = 'guest';
            setReconnectBanner(null);
            void syncExistingPushSubscription(normCode);
            saveActiveNetSession({
              roomCode: normCode,
              gameMode: '2p',
              role: 'guest',
              mySeat: rejoinOpts?.preferredSeat ?? mySeatRef.current,
              nickname,
            });
          },
          onMessage: (msg) => {
            if (msg.type === 'ERROR_MSG') { setNetError(msg.message); return; }
            if (msg.type === 'LOBBY_SYNC') {
              setLobbyState(msg.lobby);
              lobbyRef.current = msg.lobby;
              if (msg.yourSeat !== undefined && msg.yourSeat !== null) {
                setMyLobbySeat(msg.yourSeat);
                setMySeat(msg.yourSeat);
                mySeatRef.current = msg.yourSeat;
                const syncKey = `${msg.lobby.roomCode}:${msg.yourSeat}`;
                if (syncedAutoBotKeyRef.current !== syncKey) {
                  syncedAutoBotKeyRef.current = syncKey;
                  guestSessionRef.current?.send({
                    type: 'SET_AUTO_BOT',
                    seat: msg.yourSeat,
                    enabled: autoBotOnAwayRef.current,
                  });
                }
                saveActiveNetSession({
                  roomCode: msg.lobby.roomCode,
                  gameMode: '2p',
                  role: 'guest',
                  mySeat: msg.yourSeat,
                  nickname,
                });
              }
              return;
            }
            if (msg.type === 'GAME_STATE_SYNC') {
              setOpeningStep('none');
              setReconnectBanner(null);
              touchActiveNetSession();
              if (pendingRecapRoomRef.current === normCode && msg.state.turn > 0) {
                tryBuildAndShowRecap(normCode, msg.state, mySeatRef.current);
              }
              setGameState(msg.state);
            }
          },
          onPromotedToHost: (info) => adoptAsHost(info, nickname),
          onReconnecting: (attempt) => {
            pendingRecapRoomRef.current = normCode;
            setReconnectBanner(
              attempt === 0
                ? '⏳ 房主暂离（对局保留 1 小时），等待房主回来继续…'
                : `🔄 网络断开，正在自动重连（第 ${attempt} 次）…`
            );
          },
          onReconnected: () => setReconnectBanner(null),
          onDisconnected: () => {
            setReconnectBanner(null);
            setNetError('与房主断开连接');
          },
          onError: (err) => {
            if (rejoinOpts?.mode === 'rejoin') {
              clearActiveNetSession();
              onExitToUnifiedLobby();
              return;
            }
            setNetError(err);
          },
        },
        rejoinOpts
      );
      guestSessionRef.current = guest;
    },
    [ensureLobbyDirectory, handleLeaveRoom, adoptAsHost, onExitToUnifiedLobby, tryBuildAndShowRecap]
  );

  const handleToggleSelfBot = useCallback(() => {
    const cur = gameStateRef.current;
    if (!cur || cur.phase !== 'playing') return;
    const seat = mySeatRef.current;
    const me = cur.players[seat];
    const nextBot = !(me.isBot && me.isManaged);
    if (nextBot) {
      const code = lobbyRef.current?.roomCode;
      if (code && cur.turn > 0) {
        const lastLogId = cur.logs.reduce((m, e) => (e.id > m ? e.id : m), 0);
        saveAwayBaseline({
          roomCode: code,
          mySeat: seat,
          turn: cur.turn,
          lastLogId,
          wasAutoBot: true,
          pieceCountsBySeat: captureBoardPieceCounts(cur.board),
          savedAt: Date.now(),
        });
      }
      handleDispatch({ type: 'TOGGLE_SEAT_BOT', seat, isBot: true });
    } else {
      handleDispatch({ type: 'TOGGLE_SEAT_BOT', seat, isBot: false });
      const code = lobbyRef.current?.roomCode;
      if (code && cur.turn > 0) {
        tryBuildAndShowRecap(code, cur, seat, true);
      }
    }
  }, [handleDispatch, tryBuildAndShowRecap]);

  const handleToggleFormationManual = useCallback(() => {
    const cur = gameStateRef.current;
    if (!cur || cur.phase !== 'playing' || !cur.formationMode) return;
    const seat = mySeatRef.current;
    const nextBot = !cur.players[seat].isBot;
    setSelectedPieceNodeId(null);
    setBoardTargetSession(null);
    setPlayerTargetSession(null);
    if (nextBot) {
      const code = lobbyRef.current?.roomCode;
      if (code && cur.turn > 0) {
        const lastLogId = cur.logs.reduce((m, e) => (e.id > m ? e.id : m), 0);
        saveAwayBaseline({
          roomCode: code,
          mySeat: seat,
          turn: cur.turn,
          lastLogId,
          wasAutoBot: true,
          pieceCountsBySeat: captureBoardPieceCounts(cur.board),
          savedAt: Date.now(),
        });
      }
      handleDispatch({ type: 'TOGGLE_SEAT_BOT', seat, isBot: true });
    } else {
      handleDispatch({ type: 'TOGGLE_SEAT_BOT', seat, isBot: false });
    }
  }, [handleDispatch]);

  // 排兵布阵模式默认离席自动开启 AI 托管与 AI 自动选将；普通模式按「离席自动托管」开关自动开启 AI 托管（单机与联机均生效）
  useEffect(() => {
    const triggerAwayAuto = () => {
      const cur = gameStateRef.current;
      if (!cur || cur.phase !== 'playing') return;
      const seat = mySeatRef.current;
      const me = cur.players[seat];
      if (!me || me.eliminated) return;

      if (cur.formationMode) {
        let changed = false;
        if (!me.isBot) {
          const code = lobbyRef.current?.roomCode;
          if (code && cur.turn > 0) {
            const lastLogId = cur.logs.reduce((m, e) => (e.id > m ? e.id : m), 0);
            saveAwayBaseline({
              roomCode: code,
              mySeat: seat,
              turn: cur.turn,
              lastLogId,
              wasAutoBot: true,
              pieceCountsBySeat: captureBoardPieceCounts(cur.board),
              savedAt: Date.now(),
            });
          }
          handleDispatch({ type: 'TOGGLE_SEAT_BOT', seat, isBot: true });
          setSelectedPieceNodeId(null);
          setBoardTargetSession(null);
          setPlayerTargetSession(null);
          changed = true;
        }
        if (!me.autoSwapGenerals) {
          handleDispatch({ type: 'TOGGLE_AUTO_SWAP_GENERALS', seat, enabled: true });
          changed = true;
        }
        if (changed) formationAwayAutoRef.current = true;
      } else if (autoBotOnAwayRef.current && cur.turn > 0 && !me.isBot) {
        const code = lobbyRef.current?.roomCode;
        if (code) {
          const lastLogId = cur.logs.reduce((m, e) => (e.id > m ? e.id : m), 0);
          saveAwayBaseline({
            roomCode: code,
            mySeat: seat,
            turn: cur.turn,
            lastLogId,
            wasAutoBot: true,
            pieceCountsBySeat: captureBoardPieceCounts(cur.board),
            savedAt: Date.now(),
          });
        }
        handleDispatch({ type: 'TOGGLE_SEAT_BOT', seat, isBot: true });
        setSelectedPieceNodeId(null);
        setBoardTargetSession(null);
        setPlayerTargetSession(null);
        normalAwayAutoRef.current = true;
      }
    };

    const onVisChange = () => {
      if (document.hidden) {
        triggerAwayAuto();
      } else if (formationAwayAutoRef.current) {
        formationAwayAutoRef.current = false;
        flashReconnectBanner(
          '🤖 检测到离席，排兵布阵已自动开启 AI 托管与自动选将；随时可点「✋ 手动接管」恢复手操',
          4500
        );
      } else if (normalAwayAutoRef.current) {
        normalAwayAutoRef.current = false;
        flashReconnectBanner(
          '🤖 离席期间已开启 AI 托管，可随时点击「✋ 取消托管」恢复手操',
          4500
        );
      }
    };
    const onPageHide = () => {
      triggerAwayAuto();
    };

    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [handleDispatch, flashReconnectBanner]);

  const handleToggleAutoBotOnAway = useCallback(() => {
    setAutoBotOnAway((prev) => {
      const next = !prev;
      autoBotOnAwayRef.current = next;
      try { localStorage.setItem('ft_auto_bot_away', next ? '1' : '0'); } catch { /* ignore */ }
      const seat = mySeatRef.current;
      if (netRoleRef.current === 'host' && lobbyRef.current) {
        const nextSlots = lobbyRef.current.slots.map((s) =>
          s.seat === seat ? { ...s, autoBotOnAway: next } : s
        ) as RoomLobbyState['slots'];
        syncLobbyToGuests({ ...lobbyRef.current, slots: nextSlots });
      } else if (netRoleRef.current === 'guest') {
        guestSessionRef.current?.send({ type: 'SET_AUTO_BOT', seat, enabled: next });
      }
      return next;
    });
  }, [syncLobbyToGuests]);

  const handleStartLobbyGame = useCallback(() => {
    const cur = lobbyRef.current;
    if (!cur || netRoleRef.current !== 'host') return;
    if (!cur.slots.every((s) => s.kind !== 'empty')) return;
    const hostSeat = myLobbySeat ?? 0;

    let started: GameState;
    if (loadedSaveStateRef.current) {
      started = JSON.parse(JSON.stringify(loadedSaveStateRef.current)) as GameState;
      for (const sl of cur.slots) {
        started.players[sl.seat].isBot = sl.kind === 'ai';
        started.players[sl.seat].name = sl.name;
      }
      setSavedMatchCode(cur.savedMatch?.code ?? null);
      loadedSaveStateRef.current = null;
      loadedSaveMetaRef.current = undefined;
    } else {
      const seatBots: [boolean, boolean] = cur.formationMode
        ? [formationHostManualRef.current ? false : true, true]
        : [cur.slots[0].kind === 'ai', cur.slots[1].kind === 'ai'];
      const seatNames: [string, string] = [cur.slots[0].name, cur.slots[1].name];
      const seatGenerals: Partial<Record<Seat, GeneralId>> = {};
      const seatFormations: Partial<Record<Seat, Record<string, PieceKind>>> = {};
      for (const sl of cur.slots) {
        if (sl.kind === 'human') {
          seatGenerals[sl.seat] = sl.generalId;
          if (sl.formation) seatFormations[sl.seat] = sl.formation;
        }
      }
      setSavedMatchCode(null);
      if (cur.formationMode) setAiSpeed(1350);
      started = createInitialState({
        enableGenerals: cur.enableGenerals || Boolean(cur.formationMode),
        enabledPacks: cur.enabledPacks,
        formationMode: Boolean(cur.formationMode),
        dualGenerals: Boolean(cur.dualGenerals),
        benchMode: cur.benchMode ?? 'all12',
        enemyAutoSwap: Boolean(cur.formationMode && cur.slots[1].kind === 'ai'),
        playerGeneral: cur.slots[hostSeat].generalId,
        southFormation: cur.slots[0].formation ?? generatePresetFormation(0, 'balanced', 2026),
        southDingque: null,
        seatBots,
        seatNames,
        seatGenerals,
        seatFormations,
        deferFirstTurn: !cur.formationMode,
      });
    }
    const startedLobby = { ...cur, started: true };
    syncLobbyToGuests(startedLobby);
    lobbyDirRef.current?.removeRoom(cur.roomCode);

    setMySeat(hostSeat);
    mySeatRef.current = hostSeat;
    setGameState(started);
    gameStateRef.current = started;
    setSelectedPieceNodeId(null);
    setBoardTargetSession(null);
    setDisconnectedSeats([]);
    hostSessionRef.current?.broadcast({ type: 'GAME_STATE_SYNC', state: started });
    pushHostSnapshot(startedLobby, started);
    setOpeningStep('none');
  }, [myLobbySeat, syncLobbyToGuests, pushHostSnapshot]);

  const handleSaveCurrentMatch = useCallback(async (forceNewCode = false) => {
    const cur = gameStateRef.current;
    if (!cur || cur.turn <= 0) return;
    const res = await saveGameMatch({
      code: forceNewCode ? undefined : (savedMatchCode ?? undefined),
      gameMode: '2p',
      roomName: lobbyRef.current?.roomName || '1v1 对局',
      hostName: lobbyRef.current?.slots[0]?.name || cur.players[0].name,
      state: cur,
    });
    if (res.ok) {
      setSavedMatchCode(res.code);
      setSaveModalInfo({ code: res.code, storage: res.storage, turn: res.turn });
    } else {
      setNetError(res.error);
    }
  }, [savedMatchCode]);

  const launchedRef = useRef(false);
  useEffect(() => {
    if (launchedRef.current) return;
    launchedRef.current = true;
    if (launch.mode === 'create') {
      handleCreateRoom(launch.opts);
    } else if (launch.mode === 'formation_solo') {
      const initial = createInitialState({
        enableGenerals: true,
        enabledPacks: launch.opts.enabledPacks,
        formationMode: true,
        dualGenerals: launch.opts.dualGenerals,
        benchMode: launch.opts.benchMode,
        enemyAutoSwap: launch.opts.enemyAutoSwap,
        playerAutoSwap: launch.opts.playerAutoSwap,
        playerGeneral: launch.opts.initialPrimary,
        seatGenerals: { 0: launch.opts.initialPrimary },
        seatSecondaryGenerals: launch.opts.dualGenerals ? { 0: launch.opts.initialSecondary } : undefined,
        southFormation: launch.opts.formation,
        southDingque: null,
        seatBots: [launch.opts.playerManualControl ? false : true, true],
        deferFirstTurn: false,
      });
      setMySeat(0);
      mySeatRef.current = 0;
      setNetRole('solo');
      netRoleRef.current = 'solo';
      setAiSpeed(1350);
      setGameState(initial);
      gameStateRef.current = initial;
      setOpeningStep('none');
      setShowFormationHands(false);
    } else if (launch.mode === 'join') {
      handleJoinRoom(launch.roomCode, launch.nickname);
    } else if (launch.mode === 'auto_rejoin') {
      handleJoinRoom(launch.session.roomCode, launch.session.nickname, {
        mode: 'rejoin',
        preferredSeat: launch.session.mySeat,
      });
    } else if (launch.mode === 'resume_solo') {
      const cloned = JSON.parse(JSON.stringify(launch.save.state)) as GameState;
      cloned.players[0].isBot = Boolean(cloned.formationMode);
      cloned.players[1].isBot = true;
      setSavedMatchCode(launch.save.code);
      setMySeat(0);
      setNetRole('solo');
      netRoleRef.current = 'solo';
      setGameState(cloned);
      gameStateRef.current = cloned;
      setOpeningStep('none');
    } else if (launch.mode === 'resume_room') {
      const cloned = JSON.parse(JSON.stringify(launch.save.state)) as GameState;
      const summary: RoomLobbyState['savedMatch'] = {
        code: launch.save.code,
        turn: launch.save.turn,
        seatSummaries: ([0, 1] as Seat[]).map((s) => ({
          seat: s,
          generalId: cloned.players[s].generalId,
          alivePieces: getSeatPieceCount(cloned.board, s),
          handCount: cloned.players[s].mainHand.length,
          huCount: cloned.players[s].huCount,
        })),
      };
      handleCreateRoom(
        {
          nickname: launch.nickname,
          roomName: `续玩存档 #${launch.save.code}`,
          isPublic: true,
          preset: '2h',
          enableGenerals: cloned.enableGenerals,
        },
        summary,
        cloned
      );
    }
  }, [launch, handleCreateRoom, handleJoinRoom]);

  // Synchronized opening general draft countdown (20s)
  const draftActive = Boolean(
    gameState &&
      gameState.turn === 0 &&
      gameState.openingGeneralSession &&
      openingStep === 'none'
  );
  const isPaused = Boolean(gameState?.pausedBy);
  useEffect(() => {
    if (!draftActive || bossKeyActive || isPaused) return;
    setDraftTimeLeft(GENERAL_PICK_SECONDS);
    const id = window.setInterval(() => {
      setDraftTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [draftActive, bossKeyActive, isPaused]);

  useEffect(() => {
    if (!draftActive || bossKeyActive || isPaused || draftTimeLeft > 0 || !gameState?.openingGeneralSession) return;
    const gs = gameState.openingGeneralSession;
    if (gs.pickedSeats.includes(mySeat)) return;
    const auto = gs.candidates[mySeat]?.[0];
    if (auto) {
      handleDispatch({ type: 'PICK_OPENING_GENERAL', seat: mySeat, generalId: auto });
    }
  }, [draftActive, bossKeyActive, isPaused, draftTimeLeft, gameState, mySeat, handleDispatch]);

  useEffect(() => {
    if (netRole === 'guest' || !gameState || bossKeyActive || isPaused || openingStep !== 'none' || !isWaitingForBot(gameState)) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const delay = gameState.turn === 0 ? Math.max(aiSpeed, 1300) : aiSpeed;
    timerRef.current = window.setTimeout(() => {
      const botAction = computeBotAction(gameState);
      if (botAction) applyAndBroadcastHostAction(botAction);
    }, delay);
    return () => { if (timerRef.current) window.clearTimeout(timerRef.current); };
  }, [netRole, gameState, bossKeyActive, isPaused, openingStep, aiSpeed, applyAndBroadcastHostAction]);

  useEffect(() => {
    if (!gameState || bossKeyActive || isPaused || openingStep !== 'general') return;
    const id = window.setInterval(() => {
      setPickTimeLeft((prev) => { if (prev <= 1) { window.clearInterval(id); return 0; } return prev - 1; });
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState, bossKeyActive, isPaused, openingStep]);

  useEffect(() => {
    if (!gameState || bossKeyActive || isPaused || pickTimeLeft > 0 || openingStep !== 'general') return;
    const autoGen = generalCandidates[0] ?? gameState.players[mySeat].generalId;
    handleDispatch({ type: 'SET_GENERAL', seat: mySeat, generalId: autoGen });
    setOpeningStep('none');
  }, [pickTimeLeft, openingStep, gameState, bossKeyActive, generalCandidates, mySeat, handleDispatch]);

  const handleSelectTargetSeat = useCallback((seat: Seat) => {
    setPlayerTargetSession((prev) => {
      if (!prev || !prev.eligibleSeats.includes(seat)) return prev;
      if (prev.maxTargets === 1) {
        if (prev.cardId) handleDispatch({ type: 'PLAY_SGS_CARD', seat: mySeatRef.current, cardId: prev.cardId, targetSeat: seat });
        return null;
      }
      const already = prev.selectedSeats.includes(seat);
      const nextSeats = already ? prev.selectedSeats.filter((x) => x !== seat) : [...prev.selectedSeats, seat].slice(-prev.maxTargets);
      sfx.click();
      return { ...prev, selectedSeats: nextSeats };
    });
  }, [handleDispatch]);

  const handleConfirmPlayerTarget = useCallback(() => {
    setPlayerTargetSession((prev) => {
      if (!prev || !prev.cardId) return null;
      if (prev.kind === 'tiesuo') {
        if (prev.selectedSeats.length === 0) handleDispatch({ type: 'PLAY_SGS_CARD', seat: mySeatRef.current, cardId: prev.cardId, recast: true });
        else handleDispatch({ type: 'PLAY_SGS_CARD', seat: mySeatRef.current, cardId: prev.cardId, targetSeat: prev.selectedSeats[0], secondTargetSeat: prev.selectedSeats[1] });
      }
      return null;
    });
  }, [handleDispatch]);

  const handleStartSolo = (config: GameConfig) => {
    handleLeaveRoom();
    const initial = createInitialState({ ...config, southDingque: null, deferFirstTurn: true });
    if (config.enableGenerals) {
      const botGen = initial.players[1].generalId;
      const pool = PLAYABLE_GENERAL_IDS.filter((id) => id !== botGen && id !== config.playerGeneral);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      setGeneralCandidates([config.playerGeneral, ...pool.slice(0, 4)].filter((id) => id !== 'none'));
    } else {
      setGeneralCandidates([]);
    }
    setMySeat(0);
    setNetRole('solo');
    netRoleRef.current = 'solo';
    setGameState(initial);
    setSelectedPieceNodeId(null);
    setBoardTargetSession(null);
    setOpeningStep('dice');
  };

  const targetHighlightIds = useMemo(() => {
    if (!gameState || !boardTargetSession) return new Set<string>();
    const s = boardTargetSession;
    const enemySeat: Seat = mySeat === 0 ? 1 : 0;
    if (s.trickName === '决斗') {
      if (s.step === 'pick_mine') return new Set(getNonFlagNodes(gameState.board, mySeat));
      if (s.step === 'pick_enemy') {
        const e = gameState.players[enemySeat];
        if (gameState.enableGenerals && e.generalId === 'zhugeliang' && e.mainHand.length === 0) return new Set<string>();
        return new Set(getTrickEligibleTargets(gameState.board, enemySeat));
      }
    } else if (s.trickName === '火攻') {
      const e = gameState.players[enemySeat];
      return e.mainHand.length > 0 ? new Set(getTrickEligibleTargets(gameState.board, enemySeat)) : new Set<string>();
    } else if (s.trickName === '借刀杀人') {
      if (s.step === 'pick_armed_enemy_piece') {
        const e = gameState.players[enemySeat];
        return e.equipment.weapon ? new Set(getMobileNonFlagNodes(gameState.board, enemySeat)) : new Set<string>();
      }
      if (s.step === 'pick_victim_piece' && s.sourceSeat !== undefined) {
        const victim: Seat = s.sourceSeat === 0 ? 1 : 0;
        return new Set(getTrickEligibleTargets(gameState.board, victim));
      }
    }
    return new Set<string>();
  }, [gameState, boardTargetSession, mySeat]);

  const handleNodeClick = (nodeId: string) => {
    if (!gameState) return;
    if (gameState.players[mySeat].isBot) return;
    if (boardTargetSession) {
      if (!targetHighlightIds.has(nodeId)) return;
      const piece = gameState.board[nodeId];
      if (!piece) return;
      if (boardTargetSession.trickName === '决斗') {
        if (boardTargetSession.step === 'pick_mine') {
          setBoardTargetSession({ ...boardTargetSession, step: 'pick_enemy', sourceNodeId: nodeId });
          sfx.click();
          return;
        }
        handleDispatch({ type: 'PLAY_SGS_CARD', seat: mySeat, cardId: boardTargetSession.cardId, targetSeat: piece.owner, sourceNodeId: boardTargetSession.sourceNodeId, targetNodeId: nodeId });
        setBoardTargetSession(null);
        return;
      }
      if (boardTargetSession.trickName === '火攻') {
        handleDispatch({ type: 'PLAY_SGS_CARD', seat: mySeat, cardId: boardTargetSession.cardId, targetSeat: piece.owner, targetNodeId: nodeId });
        setBoardTargetSession(null);
        return;
      }
      if (boardTargetSession.trickName === '借刀杀人') {
        if (boardTargetSession.step === 'pick_armed_enemy_piece') {
          setBoardTargetSession({ ...boardTargetSession, step: 'pick_victim_piece', sourceNodeId: nodeId, sourceSeat: piece.owner });
          sfx.click();
          return;
        }
        handleDispatch({ type: 'PLAY_SGS_CARD', seat: mySeat, cardId: boardTargetSession.cardId, targetSeat: boardTargetSession.sourceSeat, sourceNodeId: boardTargetSession.sourceNodeId, targetNodeId: nodeId });
        setBoardTargetSession(null);
        return;
      }
    }

    if (gameState.pendingPrompt?.kind === 'MISSILE_TARGET' && gameState.pendingPrompt.queue[0] === mySeat) {
      handleDispatch({ type: 'LAUNCH_MISSILE', seat: mySeat, targetNodeId: nodeId });
      return;
    }
    if (gameState.pendingPrompt?.kind === 'PICK_OUTSIDE_PIECE' && gameState.pendingPrompt.pickerSeat === mySeat) {
      handleDispatch({ type: 'PICK_OUTSIDE_PIECE', seat: mySeat, targetNodeId: nodeId });
      return;
    }
    if (gameState.pendingPrompt?.kind === 'SCOUT_PIECE_PICK' && gameState.pendingPrompt.pickerSeat === mySeat) {
      handleDispatch({ type: 'PICK_SCOUT_PIECE', seat: mySeat, targetNodeId: nodeId });
      return;
    }
    if (gameState.pendingPrompt?.kind === 'REVIVE_NODE_PICK' && gameState.pendingPrompt.pickerSeat === mySeat) {
      handleDispatch({ type: 'PLACE_REVIVE_PIECE', seat: mySeat, targetNodeId: nodeId });
      return;
    }
    if (gameState.pendingPrompt?.kind === 'SACRIFICE_PIECE_PICK' && gameState.pendingPrompt.seat === mySeat) {
      handleDispatch({ type: 'PICK_SACRIFICE_PIECE', seat: mySeat, targetNodeId: nodeId });
      return;
    }

    if (gameState.pendingPrompt || gameState.currentSeat !== mySeat || gameState.turnPhase !== 'action') return;
    const me = gameState.players[mySeat];
    const hasMoveQuota = getRemainingChessMoves(gameState, mySeat) > 0;
    const canBonusAttack = canBonusAttackWithChess(gameState, mySeat);
    if (!hasMoveQuota && !canBonusAttack) return;

    const clickedPiece = gameState.board[nodeId];
    if (selectedPieceNodeId) {
      if (selectedPieceNodeId === nodeId) { setSelectedPieceNodeId(null); return; }
      const legal = getLegalMoves(gameState.board, selectedPieceNodeId, mySeat, me.engineerBuffRounds > 0);
      if (legal.includes(nodeId) && (hasMoveQuota || Boolean(gameState.board[nodeId]))) {
        const targetOcc = gameState.board[nodeId];
        handleDispatch({
          type: 'MOVE_PIECE',
          seat: mySeat,
          fromId: selectedPieceNodeId,
          toId: nodeId,
          useDdzStack: targetOcc && ddzShaArmed ? true : undefined,
          shaCardId: targetOcc && !ddzShaArmed && selectedShaCardIds.length === 1 ? selectedShaCardIds[0] : undefined,
          shaCardIds: targetOcc && !ddzShaArmed && selectedShaCardIds.length === 2 ? [selectedShaCardIds[0], selectedShaCardIds[1]] : undefined,
        });
        setSelectedShaCardIds([]);
        return;
      }
    }
    if (clickedPiece && clickedPiece.owner === mySeat) {
      setSelectedPieceNodeId(nodeId);
      sfx.click();
    }
  };

  return (
    <div className="app-shell">
      {!gameState ? (
        <SetupScreen
          officeMode={officeMode}
          onToggleOfficeMode={onToggleOfficeMode}
          onStart={handleStartSolo}
          initialModeTab={launch.mode === 'solo' ? 'solo' : 'lobby'}
          onExitToUnifiedLobby={() => { handleLeaveRoom(); onExitToUnifiedLobby(); }}
          lobbyState={lobbyState}
          myLobbySeat={myLobbySeat}
          netRole={netRole}
          publicRooms={publicRooms}
          lobbyStatus={lobbyStatus}
          netError={netError}
          initialRoomCode={initialRoomCode}
          onEnterLobbyTab={() => ensureLobbyDirectory()}
          onLeaveLobbyTab={() => {
            if (netRoleRef.current === 'solo' && !lobbyRef.current && lobbyDirRef.current) {
              lobbyDirRef.current.destroy();
              lobbyDirRef.current = null;
              setPublicRooms([]);
              setLobbyStatus('offline');
            }
          }}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={() =>
            handleLeaveRoom(true, netRoleRef.current === 'host' && !lobbyRef.current?.started)
          }
          onRefreshLobby={() => lobbyDirRef.current?.refresh()}
          onApplyPreset={(preset) => {
            const cur = lobbyRef.current;
            if (!cur || netRoleRef.current !== 'host') return;
            syncLobbyToGuests({ ...cur, preset, slots: applyRoomPreset(cur.slots, preset, hostPeerIdRef.current) });
          }}
          onToggleLobbyGenerals={(enabled) => {
            const cur = lobbyRef.current;
            if (!cur || netRoleRef.current !== 'host') return;
            syncLobbyToGuests({ ...cur, enableGenerals: enabled });
          }}
          onUpdateLobbyPacks={(packs) => {
            const cur = lobbyRef.current;
            if (!cur || netRoleRef.current !== 'host') return;
            syncLobbyToGuests({ ...cur, enabledPacks: packs });
          }}
          onClaimSeat={(seat) => {
            const cur = lobbyRef.current;
            if (!cur || cur.slots[seat].kind !== 'empty') return;
            if (netRoleRef.current === 'host') {
              const myOld = cur.slots.find((s) => s.peerId === hostPeerIdRef.current)?.seat;
              const myName = myOld !== undefined ? cur.slots[myOld].name : '房主';
              const nextSlots = cur.slots.map((s) => {
                if (myOld !== undefined && s.seat === myOld) return { ...s, kind: 'empty' as const, name: `空位(${SEAT_SHORT[s.seat]}军)`, peerId: undefined, formation: undefined, connected: false };
                if (s.seat === seat) return { ...s, kind: 'human' as const, name: myName, peerId: hostPeerIdRef.current, connected: true };
                return s;
              }) as RoomLobbyState['slots'];
              setMyLobbySeat(seat);
              setMySeat(seat);
              mySeatRef.current = seat;
              if (myOld !== undefined) seatTokenMapRef.current.delete(myOld);
              seatTokenMapRef.current.set(seat, getOrCreateClientToken());
              if (hostSessionRef.current) {
                saveActiveNetSession({
                  roomCode: cur.roomCode,
                  gameMode: '2p',
                  role: 'host',
                  mySeat: seat,
                  nickname: myName,
                  hostToken: hostSessionRef.current.hostToken,
                });
              }
              syncLobbyToGuests({ ...cur, slots: nextSlots });
            } else if (netRoleRef.current === 'guest') {
              guestSessionRef.current?.send({ type: 'CLAIM_SEAT', seat, name: myLobbySeat !== null ? cur.slots[myLobbySeat]?.name || '访客' : '访客' });
            }
          }}
          onSetSeatAi={(seat, asAi) => {
            const cur = lobbyRef.current;
            if (!cur || netRoleRef.current !== 'host') return;
            const nextSlots = cur.slots.map((s) =>
              s.seat !== seat ? s : asAi
                ? { ...s, kind: 'ai' as const, name: `AI ${SEAT_SHORT[seat]}军`, peerId: undefined, formation: undefined, connected: true }
                : { ...s, kind: 'empty' as const, name: `空位(${SEAT_SHORT[seat]}军)`, peerId: undefined, formation: undefined, connected: false }
            ) as RoomLobbyState['slots'];
            syncLobbyToGuests({ ...cur, preset: asAi ? '1h1ai' : '2h', slots: nextSlots });
          }}
          onKickSeat={(seat) => {
            const cur = lobbyRef.current;
            if (!cur || netRoleRef.current !== 'host') return;
            const slot = cur.slots[seat];
            if (slot.peerId) {
              hostSessionRef.current?.sendTo(slot.peerId, { type: 'ERROR_MSG', message: '你已被房主请出房间' });
              hostSessionRef.current?.conns.get(slot.peerId)?.close();
              peerSeatMapRef.current.delete(slot.peerId);
            }
            const nextSlots = cur.slots.map((s) =>
              s.seat === seat ? { ...s, kind: 'empty' as const, name: `空位(${SEAT_SHORT[seat]}军)`, peerId: undefined, formation: undefined, connected: false } : s
            ) as RoomLobbyState['slots'];
            syncLobbyToGuests({ ...cur, slots: nextSlots });
          }}
          onUpdateMyLobbySetup={(formation, generalId) => {
            const seat = myLobbySeat;
            if (seat === null) return;
            if (netRoleRef.current === 'host' && lobbyRef.current) {
              const takenByOther = lobbyRef.current.slots.some(
                (s) => s.seat !== seat && s.kind !== 'empty' && s.generalId === generalId
              );
              const nextSlots = lobbyRef.current.slots.map((s) =>
                s.seat === seat ? { ...s, formation, generalId: takenByOther ? s.generalId : generalId } : s
              ) as RoomLobbyState['slots'];
              syncLobbyToGuests({ ...lobbyRef.current, slots: nextSlots });
            } else if (netRoleRef.current === 'guest') {
              guestSessionRef.current?.send({ type: 'UPDATE_MY_SETUP', seat, formation, generalId });
            }
          }}
          onStartLobbyGame={handleStartLobbyGame}
          autoBotOnAway={autoBotOnAway}
          onToggleAutoBotOnAway={handleToggleAutoBotOnAway}
        />
      ) : (
        <div className="game-layout">
          <header className="top-bar">
            <div className="top-title">
              <button
                type="button"
                className="btn btn-sm btn-exit-lobby"
                onClick={() => {
                  const ended = gameState.phase === 'ended';
                  handleLeaveRoom(true, ended);
                  setGameState(null);
                  setOpeningStep('none');
                  onExitToUnifiedLobby();
                }}
                title="退出当前对局并返回大厅"
              >
                🚪 返回大厅
              </button>
              <strong className="top-brand-title">五合一终极牌桌 · 2人极速版</strong>
              {gameState.turn === 0 ? (
                <span className="turn-chip">🎲 开局掷骰定先手中</span>
              ) : (
                <span className={`turn-chip ${gameState.currentSeat === mySeat ? 'is-my-turn' : 'is-other-turn'}`}>
                  第 {gameState.turn} 回合 ·{' '}
                  {gameState.currentSeat === mySeat
                    ? gameState.formationMode
                      ? `🟢 你的回合（${gameState.players[mySeat].isBot ? '🤖 自动操作中' : '✋ 手动接管中'}）`
                      : `🟢 你的回合（${gameState.players[mySeat].isBot && gameState.players[mySeat].isManaged ? '🤖 托管中' : gameState.turnPhase === 'end_mahjong' ? '结束打麻将' : '出牌阶段'}）`
                    : `⏳ ${formatSeatLabel(gameState.currentSeat, mySeat, gameState.players[gameState.currentSeat].isBot, gameState.players[gameState.currentSeat].name)}${gameState.players[gameState.currentSeat].isBot && gameState.players[gameState.currentSeat].isManaged ? '（🤖 正在托管中）' : ''}`}
                </span>
              )}
              <span className="my-seat-chip">我是 {SEAT_SHORT[mySeat]}军</span>
              {gameState.formationMode && (
                <span className="live-ttl-chip">
                  ♟️ 排兵布阵 · {gameState.dualGenerals ? '双将' : '单将'}
                </span>
              )}
              {netRole !== 'solo' && (
                <span className="live-ttl-chip">
                  {gameState.pausedBy ? '⏸ 暂停留局3天' : '⏱ 1小时留局'}
                </span>
              )}
              {gameState.phase === 'ended' && <span className="winner-chip">{gameState.winReason}</span>}
            </div>
            <div className="top-controls">
              <button className="btn btn-sm mobile-log-toggle" onClick={() => setMobileLogOpen((v) => !v)}>📜 战报</button>
              {gameState.turn > 0 && gameState.phase === 'playing' && !gameState.formationMode && (
                <button
                  className={`btn btn-sm btn-takeover-primary ${gameState.players[mySeat].isBot && gameState.players[mySeat].isManaged ? 'btn-danger' : 'btn-gold'}`}
                  onClick={handleToggleSelfBot}
                  title="开启后由 AI 接管你的角色（联机时对手可见「正在托管中」），随时可取消恢复手操"
                >
                  {gameState.players[mySeat].isBot && gameState.players[mySeat].isManaged ? '✋ 取消托管' : '🤖 AI托管'}
                </button>
              )}
              {gameState.phase === 'playing' && gameState.formationMode && (
                <button
                  className={`btn btn-sm btn-takeover-primary ${gameState.players[mySeat].isBot ? 'btn-gold' : 'btn-danger'}`}
                  onClick={handleToggleFormationManual}
                  title={
                    gameState.players[mySeat].isBot
                      ? '暂停本方 AI 自动操作，改为你亲自走棋、出牌与打麻将（切后台/离席自动恢复托管）'
                      : '交还给满级 AI 自动执行走棋、出牌与打麻将'
                  }
                >
                  {gameState.players[mySeat].isBot ? '✋ 手动接管' : '🤖 恢复自动'}
                </button>
              )}
              {gameState.phase === 'playing' && (
                <button
                  className={`btn btn-sm ${gameState.pausedBy ? 'btn-gold' : ''}`}
                  onClick={() =>
                    handleDispatch({
                      type: 'TOGGLE_PAUSE',
                      seat: mySeat,
                      paused: !gameState.pausedBy,
                    })
                  }
                  title="暂停后画面变暗并冻结 AI 与倒计时，双方均可暂停与解除暂停"
                >
                  {gameState.pausedBy ? '▶ 继续' : '⏸ 暂停'}
                </button>
              )}
              <button
                className="btn btn-sm"
                onClick={() => setBossKeyActive(true)}
                title="F2 或 Alt+B 一键切换最高人民法院公报并暂停 AI"
              >
                ⚖️ 老板键
              </button>
              <div className="top-more-wrap">
                <button
                  type="button"
                  className={`btn btn-sm ${showTopMore ? 'btn-primary' : ''}`}
                  onClick={() => setShowTopMore((v) => !v)}
                  title="音效、离席托管、推送提醒、AI速度、保存与规则"
                >
                  ⚙️ 更多
                </button>
                {showTopMore && (
                  <>
                    <div className="top-more-backdrop" onClick={() => setShowTopMore(false)} />
                    <div className="top-more-menu" onMouseLeave={() => setShowTopMore(false)}>
                    <button
                      type="button"
                      className={`btn btn-sm top-more-item ${officeMode ? 'btn-primary' : ''}`}
                      onClick={() => { onToggleOfficeMode(); setShowTopMore(false); }}
                    >
                      {officeMode ? '🔇 已静音（Alt+M）' : '🔊 音效开（Alt+M）'}
                    </button>
                    {gameState.formationMode ? (
                      <button type="button" className="btn btn-sm btn-gold top-more-item" disabled>
                        📡 离席自动托管：常开
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`btn btn-sm top-more-item ${autoBotOnAway ? 'btn-gold' : ''}`}
                        onClick={() => { handleToggleAutoBotOnAway(); setShowTopMore(false); }}
                      >
                        {autoBotOnAway ? '📡 离席自动托管：开' : '📡 离席自动托管：关'}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`btn btn-sm top-more-item ${pushEnabled || desktopNotify ? 'btn-primary' : ''}`}
                      onClick={() => { setShowPushModal(true); setShowTopMore(false); }}
                    >
                      {pushEnabled ? '🔔 锁屏推送：开' : '🔔 锁屏推送提醒'}
                    </button>
                    {!isPvpMatch && (
                      <button
                        type="button"
                        className={`btn btn-sm top-more-item ${effectiveGodView ? 'btn-gold' : ''}`}
                        onClick={() => { setGodView((v) => !v); setShowTopMore(false); }}
                      >
                        {effectiveGodView ? '👁 透视暗棋：开' : '👁 透视暗棋：关'}
                      </button>
                    )}
                    {netRole !== 'guest' && (
                      <div className="top-more-row">
                        <span>AI 速度</span>
                        <select className="speed-select" value={aiSpeed} onChange={(e) => setAiSpeed(Number(e.target.value))}>
                          {gameState.formationMode ? (
                            <>
                              <option value={320}>极速测试 (0.3s)</option>
                              <option value={650}>较快 (0.65s)</option>
                              <option value={1350}>观战慢速 (1.35s)</option>
                              <option value={2200}>细看技能 (2.2s)</option>
                            </>
                          ) : (
                            <>
                              <option value={220}>极快</option>
                              <option value={520}>正常</option>
                              <option value={950}>悠闲</option>
                            </>
                          )}
                        </select>
                      </div>
                    )}
                    {gameState.turn > 0 && gameState.phase === 'playing' && netRole !== 'guest' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-gold top-more-item"
                        onClick={() => { void handleSaveCurrentMatch(false); setShowTopMore(false); }}
                      >
                        💾 保存当前对局
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm top-more-item"
                      onClick={() => { setShowRules(true); setShowTopMore(false); }}
                    >
                      📖 规则速查
                    </button>
                    </div>
                  </>
                )}
              </div>
              <span
                className={`mj-draw-chip ${gameState.mahjongWall.length <= 6 ? 'low-wall' : ''}`}
                title={`麻将第 ${gameState.mahjongRound ?? 1} 局：本局已摸 ${gameState.mahjongDrawCount ?? 0} 张，牌墙剩余 ${gameState.mahjongWall.length} 张；牌墙摸空将流局重新发牌并重置计数`}
              >
                🀄 {(gameState.mahjongRound ?? 1) > 1 ? `第${gameState.mahjongRound}局·` : ''}已摸 {gameState.mahjongDrawCount ?? 0} · 余 {gameState.mahjongWall.length}
              </span>
            </div>
          </header>

          {reconnectBanner && <div className="reconnect-banner">{reconnectBanner}</div>}

          {gameState.phase === 'playing' && !gameState.formationMode && gameState.players[mySeat].isBot && gameState.players[mySeat].isManaged && (
            <div className="my-managed-banner">
              <span>🤖 当前正在【AI 托管中】（联机时对手可见），随时可点上方「✋ 取消托管」恢复手操</span>
            </div>
          )}

          {gameState.phase === 'playing' && gameState.formationMode && !gameState.players[mySeat].isBot && (
            <div className="my-managed-banner">
              <span>
                {gameState.currentSeat === mySeat
                  ? '✋ 手动接管中 — 现在是你的回合，可直接点击棋盘与下方手牌操作（切后台/离席自动恢复托管）'
                  : '✋ 手动接管中 — 等待对手回合结束后即由你亲自控制（切后台/离席自动恢复托管）'}
              </span>
            </div>
          )}

          {netRole === 'host' && disconnectedSeats.length > 0 && (
            <div className="disconnect-banner">
              {disconnectedSeats.map((ds) => {
                const isBotOn = Boolean(gameState.formationMode || lobbyState?.slots[ds]?.autoBotOnAway || gameState.players[ds].isBot);
                return (
                  <span key={ds} className="disc-item">
                    {isBotOn
                      ? `🤖 ${SEAT_SHORT[ds]}军已离席，按其设置由 AI 自动托管中（联回自动交还并展示战报）`
                      : `⏳ ${SEAT_SHORT[ds]}军暂离（未开启离席托管，对局保留 1 小时，你可先操作己方回合，等待对方联回）`}
                  </span>
                );
              })}
            </div>
          )}

          <div className="main-grid">
            <div className="play-area">
              <PlayerPanels
                state={gameState}
                mySeat={mySeat}
                officeMode={false}
                playerTargetSession={playerTargetSession}
                onSelectTargetSeat={handleSelectTargetSeat}
                onInspect={setInspectInfo}
                onCatchUno={(targetSeat) => handleDispatch({ type: 'CATCH_UNO', catcherSeat: mySeat, targetSeat })}
              />

              {gameState.phase === 'playing' && (
                <FloatingEventToasts
                  turn={gameState.turn}
                  logs={gameState.logs}
                  isMyTurn={gameState.turn > 0 && !gameState.pendingPrompt && gameState.currentSeat === mySeat}
                  isMyPrompt={getPendingActorSeat(gameState) === mySeat}
                  promptHint={gameState.pendingPrompt ? (PROMPT_HINTS[gameState.pendingPrompt.kind] ?? null) : null}
                  bossKeyActive={bossKeyActive}
                  desktopNotify={desktopNotify}
                  baseTitle={GAME_TITLE}
                />
              )}

              <div className="board-center">
                <LuzhanqiBoard
                  state={gameState}
                  mySeat={mySeat}
                  selectedPieceNodeId={selectedPieceNodeId}
                  godView={effectiveGodView}
                  officeMode={false}
                  targetHighlightIds={targetHighlightIds}
                  targetSourceNodeId={boardTargetSession?.sourceNodeId ?? null}
                  onNodeClick={handleNodeClick}
                />
              </div>

              {gameState.turn > 0 && (
                <TurnRecapPanel turn={gameState.turn} logs={gameState.logs} />
              )}

              {gameState.formationMode ? (
                !gameState.players[mySeat].isBot ? (
                  <>
                    <ActionCockpit
                      state={gameState}
                      mySeat={mySeat}
                      onDispatch={handleDispatch}
                      onSelectShaCards={setSelectedShaCardIds}
                      onArmDdzSha={setDdzShaArmed}
                      boardTargetSession={boardTargetSession}
                      onStartBoardTargeting={(session) => { setSelectedPieceNodeId(null); setPlayerTargetSession(null); setBoardTargetSession(session); }}
                      onCancelBoardTargeting={() => setBoardTargetSession(null)}
                      playerTargetSession={playerTargetSession}
                      onStartPlayerTargeting={(session) => { setSelectedPieceNodeId(null); setBoardTargetSession(null); setPlayerTargetSession(session); }}
                      onSelectTargetSeat={handleSelectTargetSeat}
                      onConfirmPlayerTarget={handleConfirmPlayerTarget}
                      onCancelPlayerTargeting={() => setPlayerTargetSession(null)}
                      onInspect={setInspectInfo}
                      officeMode={false}
                    />
                    <FormationBenchDock
                      state={gameState}
                      mySeat={mySeat}
                      isSolo={netRole === 'solo'}
                      onDispatch={handleDispatch}
                      showHandInspector={showFormationHands}
                      onToggleHandInspector={() => setShowFormationHands((v) => !v)}
                    />
                  </>
                ) : (
                  <>
                    <FormationBenchDock
                      state={gameState}
                      mySeat={mySeat}
                      isSolo={netRole === 'solo'}
                      onDispatch={handleDispatch}
                      showHandInspector={showFormationHands}
                      onToggleHandInspector={() => setShowFormationHands((v) => !v)}
                    />
                    {showFormationHands && (
                      <ActionCockpit
                        state={gameState}
                        mySeat={mySeat}
                        onDispatch={handleDispatch}
                        onSelectShaCards={setSelectedShaCardIds}
                        onArmDdzSha={setDdzShaArmed}
                        boardTargetSession={boardTargetSession}
                        onStartBoardTargeting={(session) => { setSelectedPieceNodeId(null); setPlayerTargetSession(null); setBoardTargetSession(session); }}
                        onCancelBoardTargeting={() => setBoardTargetSession(null)}
                        playerTargetSession={playerTargetSession}
                        onStartPlayerTargeting={(session) => { setSelectedPieceNodeId(null); setBoardTargetSession(null); setPlayerTargetSession(session); }}
                        onSelectTargetSeat={handleSelectTargetSeat}
                        onConfirmPlayerTarget={handleConfirmPlayerTarget}
                        onCancelPlayerTargeting={() => setPlayerTargetSession(null)}
                        onInspect={setInspectInfo}
                        officeMode={false}
                      />
                    )}
                  </>
                )
              ) : (
                <ActionCockpit
                  state={gameState}
                  mySeat={mySeat}
                  onDispatch={handleDispatch}
                  onSelectShaCards={setSelectedShaCardIds}
                  onArmDdzSha={setDdzShaArmed}
                  boardTargetSession={boardTargetSession}
                  onStartBoardTargeting={(session) => { setSelectedPieceNodeId(null); setPlayerTargetSession(null); setBoardTargetSession(session); }}
                  onCancelBoardTargeting={() => setBoardTargetSession(null)}
                  playerTargetSession={playerTargetSession}
                  onStartPlayerTargeting={(session) => { setSelectedPieceNodeId(null); setBoardTargetSession(null); setPlayerTargetSession(session); }}
                  onSelectTargetSeat={handleSelectTargetSeat}
                  onConfirmPlayerTarget={handleConfirmPlayerTarget}
                  onCancelPlayerTargeting={() => setPlayerTargetSession(null)}
                  onInspect={setInspectInfo}
                  officeMode={false}
                />
              )}
            </div>

            <aside className={`log-sidebar ${mobileLogOpen ? 'mobile-open' : ''}`}>
              <div className="log-head">
                <strong>战局实况</strong>
                <span className="deck-counts">
                  主牌 {gameState.mainDeck.length} · 麻将已摸 {gameState.mahjongDrawCount ?? 0} / 余 {gameState.mahjongWall.length}
                  {(gameState.mahjongRound ?? 1) > 1 ? ` · 第${gameState.mahjongRound}局` : ''}
                </span>
                <button
                  type="button"
                  className={`btn btn-xs ${skillLogOnly ? 'btn-gold' : ''}`}
                  onClick={() => setSkillLogOnly((v) => !v)}
                  title="只显示武将技能触发与换将记录"
                >
                  {skillLogOnly ? '👑 仅技能' : '全部战报'}
                </button>
                <button className="btn btn-xs mobile-log-close" onClick={() => setMobileLogOpen(false)}>关闭</button>
              </div>
              <div className="log-list">
                {(skillLogOnly ? gameState.logs.filter((e) => e.category === 'general') : gameState.logs).map((entry) => (
                  <div key={entry.id} className={`log-item cat-${entry.category}`}>
                    <span className="log-badge">{LOG_TAG[entry.category]}</span>
                    <span className="log-text">{entry.text}</span>
                  </div>
                ))}
              </div>
            </aside>
          </div>

          {gameState.phase === 'ended' && (
            <div className="modal-backdrop">
              <div className="modal-card end-card">
                <h2>{gameState.winnerTeam === mySeat ? '🎉 胜利！' : '⚔ 对局结束'}</h2>
                <p>{gameState.winReason}</p>
                <div className="end-stats">
                  <div>总回合：{gameState.turn}</div>
                  <div>倍率：×{gameState.multiplier}</div>
                  <div>我方胡牌：{gameState.players[mySeat].huCount} 次（导弹命中 {gameState.players[mySeat].missileHits} 次）</div>
                </div>
                <button className="btn btn-primary btn-lg" onClick={() => { handleLeaveRoom(true, true); setGameState(null); setOpeningStep('none'); onExitToUnifiedLobby(); }}>
                  返回大厅再来一局
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {gameState && gameState.turn === 0 && gameState.openingDiceSession && openingStep === 'none' && (
        <OpeningDiceModal
          officeMode={false}
          session={gameState.openingDiceSession}
          mySeat={mySeat}
          players={gameState.players}
          onRollSeat={(seat, power, dirX, dirY) =>
            handleDispatch({ type: 'ROLL_OPENING_DICE', seat, power, dirX, dirY })
          }
          onConfirmWinner={() => handleDispatch({ type: 'CONFIRM_OPENING_DICE', seat: mySeat })}
        />
      )}

      {gameState && openingStep === 'dice' && (
        <OpeningDiceModal
          officeMode={false}
          onComplete={(res) => {
            handleDispatch({ type: 'SET_OPENING_DICE', ...res });
            if (gameState.enableGenerals && generalCandidates.length > 0) {
              setPickTimeLeft(GENERAL_PICK_SECONDS);
              setOpeningStep('general');
            } else {
              setOpeningStep('none'); // NO opening dingque modal in 2P!
            }
          }}
        />
      )}

      {gameState && openingStep === 'general' && (() => {
        const pct = Math.max(0, Math.min(100, (pickTimeLeft / GENERAL_PICK_SECONDS) * 100));
        return (
          <div className="modal-backdrop">
            <div className="modal-card general-pick-modal">
              <div className="timed-modal-head">
                <h2>👑 开局限时选将（5 选 1）</h2>
                <span className={`timer-badge ${pickTimeLeft <= 5 ? 'timer-urgent' : ''}`}>剩余 {pickTimeLeft}s</span>
              </div>
              <div className="timer-bar-wrap">
                <div className={`timer-bar-fill ${pickTimeLeft <= 5 ? 'timer-urgent' : ''}`} style={{ width: `${pct}%` }} />
              </div>
              <p className="dice-note">
                先手已定（{SEAT_SHORT[gameState.openingDice.winnerSeat]}军率先行动）！选将完毕直接开战（极速麻将无定缺）。
                <button
                  type="button"
                  className="btn btn-xs btn-gold"
                  style={{ marginLeft: 8 }}
                  onClick={() => {
                    const pick = pickBestGeneralForSeat(gameState, mySeat, generalCandidates, gameState.openingDice.winnerSeat === mySeat);
                    if (pick !== 'none') {
                      handleDispatch({ type: 'SET_GENERAL', seat: mySeat, generalId: pick });
                      setOpeningStep('none');
                    }
                  }}
                >
                  🤖 AI 自动选将
                </button>
              </p>
              <div className="general-pick-grid">
                {generalCandidates.map((gid, idx) => {
                  const g = GENERALS[gid];
                  return (
                    <button
                      key={gid}
                      className={`gen-card gen-pick-card ${idx === 0 ? 'default-pick' : ''}`}
                      onClick={() => {
                        handleDispatch({ type: 'SET_GENERAL', seat: mySeat, generalId: gid });
                        setOpeningStep('none'); // NO dingque modal in 2P!
                      }}
                    >
                      <GeneralPortrait generalId={gid} size="md" officeMode={false} />
                      <div className="gen-top">
                        <span className={`kingdom k-${g.kingdom}`}>{g.kingdom}</span>
                        <strong className="gen-name">{g.name}</strong>
                        <span className="gen-hp">上限{g.handLimit}</span>
                      </div>
                      <div className="gen-skills">{g.skillNames.join(' · ')}</div>
                      <div className="gen-desc">{g.summary}</div>
                      {idx === 0 && <span className="dq-rec-tag">默认</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {inspectInfo && (
        <div className="modal-backdrop" onClick={() => setInspectInfo(null)}>
          <div className="modal-card inspect-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{inspectInfo.title}</h3>
              <button className="btn btn-sm" onClick={() => setInspectInfo(null)}>关闭</button>
            </div>
            {inspectInfo.subtitle && <div className="inspect-sub">{inspectInfo.subtitle}</div>}
            <p className="inspect-desc">{inspectInfo.description}</p>
          </div>
        </div>
      )}

      {gameState && gameState.turn === 0 && gameState.openingGeneralSession && openingStep === 'none' && (() => {
        const gs = gameState.openingGeneralSession;
        const alreadyPicked = gs.pickedSeats.includes(mySeat);
        const myPool = gs.candidates[mySeat] ?? [];
        const pct = Math.max(0, Math.min(100, (draftTimeLeft / GENERAL_PICK_SECONDS) * 100));
        return (
          <div className="modal-backdrop">
            <div className="modal-card general-pick-modal">
              <div className="timed-modal-head">
                <h2>👑 全体同步选将（{myPool.length} 选 1）</h2>
                <span className={`timer-badge ${draftTimeLeft <= 5 ? 'timer-urgent' : ''}`}>剩余 {draftTimeLeft}s</span>
              </div>
              <div className="timer-bar-wrap">
                <div className={`timer-bar-fill ${draftTimeLeft <= 5 ? 'timer-urgent' : ''}`} style={{ width: `${pct}%` }} />
              </div>
              <div className="draft-status-bar">
                {([0, 1] as Seat[]).map((s) => {
                  const done = gs.pickedSeats.includes(s);
                  return (
                    <span key={s} className={`draft-status-pill ${done ? 'done' : ''}`}>
                      {formatSeatLabel(s, mySeat, gameState.players[s].isBot, gameState.players[s].name)}：
                      {done ? '✅ 已锁定' : '⏳ 选将中'}
                    </span>
                  );
                })}
              </div>
              {alreadyPicked ? (
                <div className="draft-waiting-box">
                  ✅ 你已选定主将 <strong>【{GENERALS[gameState.players[mySeat].generalId].name}】</strong>，正在等待对手完成选将后开战…
                </div>
              ) : (
                <>
                  <p className="dice-note">
                    先手已定（{SEAT_SHORT[gameState.openingDice.winnerSeat]}军率先行动）！双方武将池互斥无重复，选完立即开战：
                    <button
                      type="button"
                      className="btn btn-xs btn-gold"
                      style={{ marginLeft: 8 }}
                      onClick={() => {
                        const pick = pickBestGeneralForSeat(gameState, mySeat, myPool, gameState.openingDice.winnerSeat === mySeat);
                        if (pick !== 'none') handleDispatch({ type: 'PICK_OPENING_GENERAL', seat: mySeat, generalId: pick });
                      }}
                    >
                      🤖 AI 自动选将
                    </button>
                  </p>
                  <div className="general-pick-grid">
                    {myPool.map((gid, idx) => {
                      const g = GENERALS[gid];
                      return (
                        <button
                          key={gid}
                          className={`gen-card gen-pick-card ${idx === 0 ? 'default-pick' : ''}`}
                          onClick={() => handleDispatch({ type: 'PICK_OPENING_GENERAL', seat: mySeat, generalId: gid })}
                        >
                          <GeneralPortrait generalId={gid} size="md" officeMode={false} />
                          <div className="gen-top">
                            <span className={`kingdom k-${g.kingdom}`}>{g.kingdom}</span>
                            <strong className="gen-name">{g.name}</strong>
                            <span className="gen-hp">上限{g.handLimit}</span>
                          </div>
                          <div className="gen-skills">{g.skillNames.join(' · ')}</div>
                          <div className="gen-desc">{g.summary}</div>
                          {idx === 0 && <span className="dq-rec-tag">默认</span>}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {saveModalInfo && (
        <div className="modal-backdrop" onClick={() => setSaveModalInfo(null)}>
          <div className="modal-card save-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>💾 对局已保存</h2>
              <button className="btn btn-sm" onClick={() => setSaveModalInfo(null)}>关闭</button>
            </div>
            <p className="dice-note">
              下次在大厅「读取存档」输入下方<strong>对局序号</strong>即可继续当前第 <strong>{saveModalInfo.turn}</strong> 回合（支持单人续玩或联机开房续玩）：
            </p>
            <div className="save-code-display">
              <strong>{saveModalInfo.code}</strong>
              <span className="save-storage-tag">
                {saveModalInfo.storage === 'server' ? '已存至服务器磁盘' : '已存至本机浏览器'}
              </span>
            </div>
            <div className="prompt-actions modal-footer-actions">
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  navigator.clipboard?.writeText(saveModalInfo.code).catch(() => {});
                  setSaveModalInfo((prev) => (prev ? { ...prev, copied: true } : null));
                }}
              >
                {saveModalInfo.copied ? '✓ 已复制序号' : '📋 复制对局序号'}
              </button>
              <button
                className="btn btn-sm"
                onClick={() => void handleSaveCurrentMatch(true)}
              >
                另存为新序号
              </button>
            </div>
          </div>
        </div>
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {showPushModal && (
        <PushNotifyModal
          roomCode={lobbyState?.roomCode ?? null}
          desktopNotify={desktopNotify}
          onToggleDesktopNotify={() => {
            const next = !desktopNotify;
            setDesktopNotify(next);
            try { localStorage.setItem('ft_desktop_notify', next ? '1' : '0'); } catch { /* ignore */ }
            if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
              Notification.requestPermission().catch(() => {});
            }
          }}
          onPushEnabledChange={setPushEnabled}
          onClose={() => setShowPushModal(false)}
        />
      )}
      {awayRecap && <AwayRecapModal recap={awayRecap} onClose={() => setAwayRecap(null)} />}
      {gameState && gameState.phase === 'playing' && gameState.pausedBy && !bossKeyActive && (
        <PauseOverlay
          seatLabel={formatSeatLabel(
            gameState.pausedBy.seat,
            mySeat,
            false,
            gameState.pausedBy.name
          )}
          pausedAt={gameState.pausedBy.pausedAt}
          onResume={() => handleDispatch({ type: 'TOGGLE_PAUSE', seat: mySeat, paused: false })}
          onBossKey={() => setBossKeyActive(true)}
        />
      )}
      {bossKeyActive && <BossKeyOverlay onDismiss={() => setBossKeyActive(false)} />}
    </div>
  );
};

export default App;
