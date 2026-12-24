import {
  PromotedHostPayload,
  RelayGuestSession,
  RelayGuestSessionOptions,
  RelayHostSession,
  RelayHostSessionOptions,
  RoomSnapshotPayload,
} from '../../net/relayTransport';
import {
  FormationStyle,
  GameAction,
  GameState,
  GeneralId,
  GeneralPack,
  PieceKind,
  SEAT_SHORT,
  Seat,
} from '../engine/types';

export type RoomPresetKey = '1h1ai' | '2h';

export const ROOM_PRESET_LABELS: Record<RoomPresetKey, { label: string; desc: string }> = {
  '1h1ai': { label: '1人 vs 1AI', desc: '单人挑战 AI 统帅' },
  '2h': { label: '玩家对玩家 1v1', desc: '2人联机正面对决' },
};

export interface RoomSeatSlot {
  seat: Seat;
  kind: 'empty' | 'human' | 'ai';
  name: string;
  peerId?: string;
  formationStyle: FormationStyle;
  formation?: Record<string, PieceKind>;
  generalId: GeneralId;
  connected: boolean;
  autoBotOnAway?: boolean;
}

export interface SavedRoomSummary {
  code: string;
  turn: number;
  seatSummaries: Array<{
    seat: number;
    generalId: GeneralId;
    alivePieces: number;
    handCount: number;
    huCount: number;
  }>;
}

export interface RoomLobbyState {
  roomCode: string;
  roomName: string;
  isPublic: boolean;
  preset: RoomPresetKey;
  enableGenerals: boolean;
  enabledPacks?: GeneralPack[];
  formationMode?: boolean;
  dualGenerals?: boolean;
  benchMode?: 'all12' | 'split6';
  slots: [RoomSeatSlot, RoomSeatSlot];
  started: boolean;
  savedMatch?: SavedRoomSummary;
}

export type P2PMessage =
  | { type: 'JOIN_HELLO'; name: string; clientToken?: string }
  | { type: 'CLAIM_SEAT'; seat: Seat; name: string }
  | { type: 'UPDATE_MY_SETUP'; seat: Seat; formation: Record<string, PieceKind>; generalId: GeneralId }
  | { type: 'SET_AUTO_BOT'; seat: Seat; enabled: boolean }
  | { type: 'LOBBY_SYNC'; lobby: RoomLobbyState; yourSeat?: Seat | null }
  | { type: 'GAME_STATE_SYNC'; state: GameState }
  | { type: 'CLIENT_ACTION'; action: GameAction }
  | { type: 'ERROR_MSG'; message: string };

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '2'; // Prefix '2' = 2P 1v1 mode
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function createPresetSlots(
  hostName: string,
  hostPeerId: string,
  preset: RoomPresetKey
): [RoomSeatSlot, RoomSeatSlot] {
  const base: [RoomSeatSlot, RoomSeatSlot] = [
    {
      seat: 0,
      kind: 'human',
      name: hostName || '房主(南军)',
      peerId: hostPeerId,
      formationStyle: 'balanced',
      generalId: 'zhangfei',
      connected: true,
    },
    {
      seat: 1,
      kind: 'empty',
      name: '空位(北军)',
      formationStyle: 'aggressive',
      generalId: 'guanyu',
      connected: false,
    },
  ];
  return applyRoomPreset(base, preset, hostPeerId);
}

export function applyRoomPreset(
  prevSlots: [RoomSeatSlot, RoomSeatSlot],
  preset: RoomPresetKey,
  hostPeerId: string
): [RoomSeatSlot, RoomSeatSlot] {
  return prevSlots.map((slot) => {
    if (slot.kind === 'human' && (slot.peerId === hostPeerId || slot.connected)) {
      return { ...slot };
    }
    if (preset === '1h1ai') {
      return {
        ...slot,
        kind: 'ai',
        name: `AI ${SEAT_SHORT[slot.seat]}军`,
        peerId: undefined,
        formation: undefined,
        connected: true,
      };
    }
    return {
      ...slot,
      kind: 'empty',
      name: `空位(${SEAT_SHORT[slot.seat]}军)`,
      peerId: undefined,
      formation: undefined,
      connected: false,
    };
  }) as [RoomSeatSlot, RoomSeatSlot];
}

export interface HostCallbacks {
  onReady: (peerId: string, roomCode: string, snapshot?: RoomSnapshotPayload | null) => void;
  onClientMessage: (peerId: string, msg: P2PMessage) => void;
  onPeerDisconnected: (peerId: string) => void;
  onError: (err: string) => void;
  onReconnecting?: (attempt: number) => void;
  onReconnected?: () => void;
}

export interface GuestCallbacks {
  onConnected: (myPeerId: string) => void;
  onMessage: (msg: P2PMessage) => void;
  onDisconnected: () => void;
  onError: (err: string) => void;
  onReconnecting?: (attempt: number) => void;
  onReconnected?: () => void;
  onPromotedToHost?: (info: PromotedHostPayload) => void;
}

export class P2PHostSession extends RelayHostSession<P2PMessage> {
  constructor(
    roomCode: string,
    cb: HostCallbacks,
    hostToken?: string,
    opts?: RelayHostSessionOptions
  ) {
    super(roomCode, cb, hostToken, opts);
  }
}

export class P2PGuestSession extends RelayGuestSession<P2PMessage> {
  constructor(
    roomCode: string,
    guestName: string,
    cb: GuestCallbacks,
    opts?: RelayGuestSessionOptions
  ) {
    super(roomCode, guestName, cb, opts);
  }
}
