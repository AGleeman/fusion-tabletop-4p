import mqtt, { type MqttClient } from 'mqtt';
import {
  EMQX_CN_WSS,
  MQTT_PREFIX,
  type RelayMode,
  detectRelayMode,
  getSelfHostWsUrl,
} from './relayTransport';

export interface PublicRoomSummary {
  roomCode: string;
  gameMode: '2p' | '4p';
  roomName: string;
  hostName: string;
  presetLabel: string;
  humanCount: number;
  aiCount: number;
  maxPlayers: number;
  enableGenerals: boolean;
  updatedAt: number;
}

type DirectoryMessage =
  | { type: 'ANNOUNCE'; room: PublicRoomSummary }
  | { type: 'REMOVE'; roomCode: string }
  | { type: 'REQUEST_LIST' }
  | { type: 'ROOM_LIST'; rooms: PublicRoomSummary[] };

const BC_NAME = 'ft-unified-lobby-bc-v2';
const LOBBY_TOPIC_PREFIX = `${MQTT_PREFIX}/lobby/`;
const STALE_MS = 40000;

/**
 * Dual-mode Public Room Directory:
 * 1) Same-browser BroadcastChannel for instant multi-tab sync
 * 2) Self-hosted WebSocket `/ws` on Linux Mint / Sakura Frp deployments
 * 3) Mainland China EMQX public WSS (`broker-cn.emqx.io:8084`) with Retained messages on static hosts
 */
export class LobbyDirectoryClient {
  private onRoomsUpdate: (rooms: PublicRoomSummary[]) => void;
  private onStatus?: (status: 'connecting' | 'hub' | 'connected' | 'offline') => void;
  private bc: BroadcastChannel | null = null;
  private rooms = new Map<string, PublicRoomSummary>();
  private mode: RelayMode | null = null;
  private ws: WebSocket | null = null;
  private mqttClient: MqttClient | null = null;
  private destroyed = false;
  private myAnnouncedRoom: PublicRoomSummary | null = null;
  private retryTimer: number | null = null;
  private pruneTimer: number | null = null;
  private heartbeatTimer: number | null = null;

  constructor(
    onRoomsUpdate: (rooms: PublicRoomSummary[]) => void,
    onStatus?: (status: 'connecting' | 'hub' | 'connected' | 'offline') => void
  ) {
    this.onRoomsUpdate = onRoomsUpdate;
    this.onStatus = onStatus;

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.bc = new BroadcastChannel(BC_NAME);
        this.bc.onmessage = (ev) => this.handleBcMessage(ev.data as DirectoryMessage);
      }
    } catch {
      this.bc = null;
    }

    this.pruneTimer = window.setInterval(() => {
      if (this.pruneStale()) this.emitLocal();
    }, 6000);

    this.heartbeatTimer = window.setInterval(() => {
      if (this.myAnnouncedRoom && !this.destroyed) {
        this.publishAnnounce({ ...this.myAnnouncedRoom, updatedAt: Date.now() });
      }
    }, 12000);

    void this.connect();
  }

  private pruneStale(): boolean {
    const now = Date.now();
    let changed = false;
    for (const [code, room] of this.rooms.entries()) {
      if (now - room.updatedAt > STALE_MS) {
        this.rooms.delete(code);
        changed = true;
      }
    }
    return changed;
  }

  private getSortedRooms(): PublicRoomSummary[] {
    this.pruneStale();
    return Array.from(this.rooms.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  private emitLocal(): void {
    this.onRoomsUpdate(this.getSortedRooms());
  }

  private scheduleReconnect(): void {
    if (this.destroyed) return;
    if (this.retryTimer) window.clearTimeout(this.retryTimer);
    this.retryTimer = window.setTimeout(() => {
      if (!this.destroyed) void this.connect();
    }, 2500);
  }

  private async connect(): Promise<void> {
    if (this.destroyed) return;
    this.onStatus?.('connecting');
    const mode = await detectRelayMode();
    if (this.destroyed) return;
    this.mode = mode;

    if (mode === 'self-host') {
      this.connectWs();
    } else {
      this.connectMqtt();
    }
  }

  private connectWs(): void {
    try {
      if (this.ws) this.ws.close();
    } catch {
      /* ignore */
    }
    let ws: WebSocket;
    try {
      ws = new WebSocket(getSelfHostWsUrl());
    } catch {
      this.onStatus?.('offline');
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed) return;
      this.onStatus?.('connected');
      ws.send(JSON.stringify({ type: 'LOBBY_SUB' }));
      if (this.myAnnouncedRoom) {
        ws.send(
          JSON.stringify({
            type: 'LOBBY_ANNOUNCE',
            room: { ...this.myAnnouncedRoom, updatedAt: Date.now() },
          })
        );
      }
    };

    ws.onmessage = (ev) => {
      if (this.destroyed) return;
      let msg: { type?: string; rooms?: PublicRoomSummary[] };
      try {
        msg = JSON.parse(String(ev.data)) as { type?: string; rooms?: PublicRoomSummary[] };
      } catch {
        return;
      }
      if (msg.type === 'LOBBY_LIST' && Array.isArray(msg.rooms)) {
        this.rooms.clear();
        for (const r of msg.rooms) {
          if (r?.roomCode) this.rooms.set(r.roomCode, r);
        }
        this.emitLocal();
      }
    };

    ws.onclose = () => {
      if (this.destroyed) return;
      this.ws = null;
      this.onStatus?.('offline');
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      if (this.destroyed) return;
      this.onStatus?.('offline');
    };
  }

  private connectMqtt(): void {
    try {
      this.mqttClient?.end(true);
    } catch {
      /* ignore */
    }
    const client = mqtt.connect(EMQX_CN_WSS, {
      clientId: `lobby-${Math.random().toString(36).slice(2, 10)}`,
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 8000,
      keepalive: 30,
    });
    this.mqttClient = client;

    client.on('connect', () => {
      if (this.destroyed) return;
      this.onStatus?.('connected');
      client.subscribe(`${LOBBY_TOPIC_PREFIX}+`, { qos: 0 });
      if (this.myAnnouncedRoom) {
        this.publishAnnounce({ ...this.myAnnouncedRoom, updatedAt: Date.now() });
      }
    });

    client.on('message', (topic, raw) => {
      if (this.destroyed || !topic.startsWith(LOBBY_TOPIC_PREFIX)) return;
      const roomCode = topic.slice(LOBBY_TOPIC_PREFIX.length);
      if (!roomCode) return;
      const text = raw.toString().trim();
      if (!text) {
        this.rooms.delete(roomCode);
        this.emitLocal();
        return;
      }
      try {
        const room = JSON.parse(text) as PublicRoomSummary;
        if (room?.roomCode && Date.now() - (room.updatedAt || 0) <= STALE_MS) {
          this.rooms.set(room.roomCode, room);
          this.emitLocal();
        } else {
          this.rooms.delete(roomCode);
          this.emitLocal();
        }
      } catch {
        /* ignore malformed retained message */
      }
    });

    client.on('offline', () => {
      if (!this.destroyed) this.onStatus?.('offline');
    });

    client.on('error', () => {
      if (!this.destroyed) this.onStatus?.('offline');
    });
  }

  private handleBcMessage(msg: DirectoryMessage): void {
    if (!msg || this.destroyed) return;
    if (msg.type === 'ANNOUNCE' && msg.room?.roomCode) {
      this.rooms.set(msg.room.roomCode, { ...msg.room, updatedAt: msg.room.updatedAt || Date.now() });
      this.emitLocal();
      return;
    }
    if (msg.type === 'REMOVE' && msg.roomCode) {
      this.rooms.delete(msg.roomCode);
      this.emitLocal();
      return;
    }
    if (msg.type === 'REQUEST_LIST' && this.myAnnouncedRoom) {
      try {
        this.bc?.postMessage({
          type: 'ANNOUNCE',
          room: { ...this.myAnnouncedRoom, updatedAt: Date.now() },
        } satisfies DirectoryMessage);
      } catch {
        /* ignore */
      }
      return;
    }
    if (msg.type === 'ROOM_LIST' && Array.isArray(msg.rooms)) {
      const now = Date.now();
      for (const r of msg.rooms) {
        if (r?.roomCode && now - (r.updatedAt || 0) <= STALE_MS) {
          this.rooms.set(r.roomCode, r);
        }
      }
      this.emitLocal();
    }
  }

  private publishAnnounce(room: PublicRoomSummary): void {
    this.rooms.set(room.roomCode, room);
    this.emitLocal();
    try {
      this.bc?.postMessage({ type: 'ANNOUNCE', room } satisfies DirectoryMessage);
    } catch {
      /* ignore */
    }
    if (this.mode === 'self-host') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'LOBBY_ANNOUNCE', room }));
      }
    } else if (this.mqttClient?.connected) {
      this.mqttClient.publish(`${LOBBY_TOPIC_PREFIX}${room.roomCode}`, JSON.stringify(room), {
        qos: 0,
        retain: true,
      });
    }
  }

  announceRoom(room: PublicRoomSummary): void {
    this.myAnnouncedRoom = { ...room, updatedAt: Date.now() };
    this.publishAnnounce(this.myAnnouncedRoom);
  }

  removeRoom(roomCode: string): void {
    if (this.myAnnouncedRoom?.roomCode === roomCode) {
      this.myAnnouncedRoom = null;
    }
    this.rooms.delete(roomCode);
    this.emitLocal();
    try {
      this.bc?.postMessage({ type: 'REMOVE', roomCode } satisfies DirectoryMessage);
    } catch {
      /* ignore */
    }
    if (this.mode === 'self-host') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'LOBBY_REMOVE', roomCode }));
      }
    } else if (this.mqttClient?.connected) {
      this.mqttClient.publish(`${LOBBY_TOPIC_PREFIX}${roomCode}`, '', {
        qos: 0,
        retain: true,
      });
    }
  }

  refresh(): void {
    try {
      this.bc?.postMessage({ type: 'REQUEST_LIST' } satisfies DirectoryMessage);
    } catch {
      /* ignore */
    }
    if (this.mode === 'self-host') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'LOBBY_SUB' }));
      } else {
        void this.connect();
      }
    } else if (this.mqttClient && !this.mqttClient.connected) {
      void this.connect();
    }
    this.emitLocal();
  }

  destroy(): void {
    if (this.destroyed) return;
    if (this.myAnnouncedRoom) {
      this.removeRoom(this.myAnnouncedRoom.roomCode);
    }
    this.destroyed = true;
    if (this.retryTimer) window.clearTimeout(this.retryTimer);
    if (this.pruneTimer) window.clearInterval(this.pruneTimer);
    if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
    try {
      this.bc?.close();
    } catch {
      /* ignore */
    }
    this.bc = null;
    try {
      this.ws?.close();
    } catch {
      /* ignore */
    }
    this.ws = null;
    try {
      this.mqttClient?.end(true);
    } catch {
      /* ignore */
    }
    this.mqttClient = null;
  }
}
