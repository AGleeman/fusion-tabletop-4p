import mqtt, { type MqttClient } from 'mqtt';

export type RelayMode = 'self-host' | 'emqx-cn';

export const EMQX_CN_WSS = 'wss://broker-cn.emqx.io:8084/mqtt';
export const MQTT_PREFIX = 'ft-tabletop-v2';

const CLIENT_TOKEN_KEY = 'ft_client_token';
const ACTIVE_SESSION_KEY = 'ft_active_net_session';
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface ActiveNetSession {
  roomCode: string;
  gameMode: '2p' | '4p';
  role: 'host' | 'guest';
  mySeat: number;
  nickname: string;
  hostToken?: string;
  savedAt: number;
}

export function getOrCreateClientToken(): string {
  try {
    const existing = localStorage.getItem(CLIENT_TOKEN_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = `tok-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    localStorage.setItem(CLIENT_TOKEN_KEY, created);
    return created;
  } catch {
    return `tok-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function saveActiveNetSession(session: Omit<ActiveNetSession, 'savedAt'>): void {
  try {
    localStorage.setItem(
      ACTIVE_SESSION_KEY,
      JSON.stringify({ ...session, savedAt: Date.now() } satisfies ActiveNetSession)
    );
  } catch {
    /* ignore */
  }
}

export function loadActiveNetSession(): ActiveNetSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveNetSession;
    if (!parsed?.roomCode || Date.now() - (parsed.savedAt || 0) > SESSION_TTL_MS) {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveNetSession(): void {
  try {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

let cachedModePromise: Promise<RelayMode> | null = null;
let cachedMode: RelayMode | null = null;

export function getSelfHostWsUrl(): string {
  try {
    const custom = new URLSearchParams(window.location.search).get('ws')?.trim();
    if (custom) return custom;
  } catch {
    /* ignore */
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function getCachedRelayMode(): RelayMode | null {
  return cachedMode;
}

export function getRelayModeLabel(mode?: RelayMode | null): string {
  const m = mode ?? cachedMode;
  if (m === 'self-host') return '自建服直连';
  if (m === 'emqx-cn') return '国内 WSS 中继';
  return '检测通道中';
}

export function detectRelayMode(): Promise<RelayMode> {
  if (cachedModePromise) return cachedModePromise;
  cachedModePromise = (async () => {
    try {
      const customWs = new URLSearchParams(window.location.search).get('ws')?.trim();
      if (customWs) {
        cachedMode = 'self-host';
        return 'self-host';
      }
    } catch {
      /* ignore */
    }
    if (typeof window === 'undefined' || !window.location?.origin?.startsWith('http')) {
      cachedMode = 'emqx-cn';
      return 'emqx-cn';
    }
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = window.setTimeout(() => ctrl?.abort(), 1200);
    try {
      const url = new URL('/api/health', window.location.origin);
      const res = await fetch(url.toString(), {
        cache: 'no-store',
        signal: ctrl?.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { mode?: string };
        if (data?.mode === 'self-host') {
          cachedMode = 'self-host';
          return 'self-host';
        }
      }
    } catch {
      /* static host or timeout -> fallback to EMQX CN WSS */
    } finally {
      window.clearTimeout(timer);
    }
    cachedMode = 'emqx-cn';
    return 'emqx-cn';
  })();
  return cachedModePromise;
}

function makeClientId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface VirtualPeerConn<TMsg = unknown> {
  peer: string;
  open: boolean;
  send: (msg: TMsg) => void;
  close: () => void;
}

export interface RelayHostCallbacks<TMsg> {
  onReady: (peerId: string, roomCode: string) => void;
  onClientMessage: (peerId: string, msg: TMsg) => void;
  onPeerDisconnected: (peerId: string) => void;
  onError: (err: string) => void;
  onReconnecting?: (attempt: number) => void;
  onReconnected?: () => void;
}

export interface RelayGuestCallbacks<TMsg> {
  onConnected: (myPeerId: string) => void;
  onMessage: (msg: TMsg) => void;
  onDisconnected: () => void;
  onError: (err: string) => void;
  onReconnecting?: (attempt: number) => void;
  onReconnected?: () => void;
}

export class RelayHostSession<TMsg = unknown> {
  roomCode: string;
  hostToken: string;
  conns = new Map<string, VirtualPeerConn<TMsg>>();
  private destroyed = false;
  private mode: RelayMode | null = null;
  private ws: WebSocket | null = null;
  private mqttClient: MqttClient | null = null;
  private hostPeerId = '';
  private readyFired = false;
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private wakeHandler: (() => void) | null = null;

  constructor(roomCode: string, cb: RelayHostCallbacks<TMsg>, hostToken?: string) {
    this.roomCode = roomCode.trim().toUpperCase();
    this.hostToken = hostToken || `htok-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    void this.init(cb);
  }

  private async init(cb: RelayHostCallbacks<TMsg>): Promise<void> {
    const mode = await detectRelayMode();
    if (this.destroyed) return;
    this.mode = mode;
    if (mode === 'self-host') {
      this.bindWakeListeners(cb);
      this.startWsHost(cb);
    } else {
      this.startMqttHost(cb);
    }
  }

  private bindWakeListeners(cb: RelayHostCallbacks<TMsg>): void {
    const onWake = () => {
      if (this.destroyed || this.mode !== 'self-host') return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
        this.clearReconnectTimer();
        this.startWsHost(cb);
      }
    };
    this.wakeHandler = onWake;
    window.addEventListener('online', onWake);
    document.addEventListener('visibilitychange', onWake);
  }

  private unbindWakeListeners(): void {
    if (!this.wakeHandler) return;
    window.removeEventListener('online', this.wakeHandler);
    document.removeEventListener('visibilitychange', this.wakeHandler);
    this.wakeHandler = null;
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private ensureGuestConn(peerId: string): VirtualPeerConn<TMsg> {
    let conn = this.conns.get(peerId);
    if (!conn) {
      conn = {
        peer: peerId,
        open: true,
        send: (msg: TMsg) => this.sendTo(peerId, msg),
        close: () => this.kickGuest(peerId),
      };
      this.conns.set(peerId, conn);
    } else {
      conn.open = true;
    }
    return conn;
  }

  private startWsHost(cb: RelayHostCallbacks<TMsg>): void {
    if (this.destroyed) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(getSelfHostWsUrl());
    } catch {
      cb.onError('无法连接自建联机服务器');
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed) return;
      ws.send(
        JSON.stringify({
          type: 'HOST_OPEN',
          roomCode: this.roomCode,
          hostToken: this.hostToken,
        })
      );
    };

    ws.onmessage = (ev) => {
      if (this.destroyed) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      if (msg.type === 'HOST_READY') {
        this.hostPeerId = String(msg.peerId || `host-${this.roomCode}`);
        const reattached = Array.isArray(msg.reattachedGuests) ? (msg.reattachedGuests as string[]) : [];
        for (const gid of reattached) this.ensureGuestConn(gid);

        if (!this.readyFired) {
          this.readyFired = true;
          this.reconnectAttempt = 0;
          cb.onReady(this.hostPeerId, this.roomCode);
        } else {
          this.reconnectAttempt = 0;
          cb.onReconnected?.();
        }
        return;
      }
      if (msg.type === 'FROM_GUEST') {
        const peerId = String(msg.peerId || '');
        if (!peerId) return;
        this.ensureGuestConn(peerId);
        cb.onClientMessage(peerId, msg.payload as TMsg);
        return;
      }
      if (msg.type === 'GUEST_LEFT') {
        const peerId = String(msg.peerId || '');
        const existing = this.conns.get(peerId);
        if (existing) existing.open = false;
        this.conns.delete(peerId);
        cb.onPeerDisconnected(peerId);
        return;
      }
      if (msg.type === 'ERROR') {
        cb.onError(String(msg.message || '创建联机房间失败'));
      }
    };

    ws.onerror = () => {
      if (!this.destroyed && !this.readyFired) {
        cb.onError('连接自建 WebSocket 服务器失败，请检查服务是否已启动');
      }
    };

    ws.onclose = () => {
      if (this.destroyed) return;
      if (!this.readyFired) {
        cb.onError('与联机服务器连接已断开');
        return;
      }
      if (this.reconnectAttempt >= 15) {
        cb.onError('与服务器断开且重连失败，请刷新页面重试');
        return;
      }
      this.reconnectAttempt += 1;
      cb.onReconnecting?.(this.reconnectAttempt);
      const delay = Math.min(5000, this.reconnectAttempt * 1000);
      this.clearReconnectTimer();
      this.reconnectTimer = window.setTimeout(() => this.startWsHost(cb), delay);
    };
  }

  private startMqttHost(cb: RelayHostCallbacks<TMsg>): void {
    this.hostPeerId = makeClientId(`host-${this.roomCode}`);
    const c2hTopic = `${MQTT_PREFIX}/room/${this.roomCode}/c2h`;
    const client = mqtt.connect(EMQX_CN_WSS, {
      clientId: this.hostPeerId,
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 8000,
      keepalive: 30,
      will: {
        topic: `${MQTT_PREFIX}/room/${this.roomCode}/bcast`,
        payload: JSON.stringify({ _ctrl: 'HOST_CLOSED', reason: '房主已离开房间' }),
        qos: 0,
        retain: false,
      },
    });
    this.mqttClient = client;

    client.on('connect', () => {
      if (this.destroyed) return;
      client.subscribe(c2hTopic, { qos: 0 }, (err) => {
        if (this.destroyed) return;
        if (err) {
          cb.onError('订阅国内 WSS 房间频道失败');
          return;
        }
        if (!this.readyFired) {
          this.readyFired = true;
          cb.onReady(this.hostPeerId, this.roomCode);
        } else {
          this.reconnectAttempt = 0;
          cb.onReconnected?.();
        }
      });
    });

    client.on('reconnect', () => {
      if (this.destroyed || !this.readyFired) return;
      this.reconnectAttempt += 1;
      cb.onReconnecting?.(this.reconnectAttempt);
    });

    client.on('message', (topic, raw) => {
      if (this.destroyed || topic !== c2hTopic) return;
      let env: { from?: string; _ctrl?: string; payload?: TMsg };
      try {
        env = JSON.parse(raw.toString()) as { from?: string; _ctrl?: string; payload?: TMsg };
      } catch {
        return;
      }
      const peerId = env.from;
      if (!peerId) return;
      if (env._ctrl === 'PEER_LEAVE') {
        const existing = this.conns.get(peerId);
        if (existing) existing.open = false;
        this.conns.delete(peerId);
        cb.onPeerDisconnected(peerId);
        return;
      }
      this.ensureGuestConn(peerId);
      if (env.payload !== undefined) {
        cb.onClientMessage(peerId, env.payload);
      }
    });

    client.on('error', () => {
      if (!this.destroyed && !this.readyFired) {
        cb.onError('连接国内 WSS 中继服务器失败，请稍后重试');
      }
    });
  }

  private kickGuest(peerId: string): void {
    const conn = this.conns.get(peerId);
    if (conn) conn.open = false;
    this.conns.delete(peerId);
    if (this.mode === 'self-host') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'KICK_GUEST', roomCode: this.roomCode, targetPeerId: peerId }));
      }
    } else if (this.mqttClient?.connected) {
      this.mqttClient.publish(
        `${MQTT_PREFIX}/room/${this.roomCode}/h2c/${peerId}`,
        JSON.stringify({ _ctrl: 'KICK', reason: '你已被房主请出房间' }),
        { qos: 0 }
      );
    }
  }

  sendTo(peerId: string, msg: TMsg): void {
    if (this.destroyed) return;
    if (this.mode === 'self-host') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(
          JSON.stringify({
            type: 'TO_GUEST',
            roomCode: this.roomCode,
            targetPeerId: peerId,
            payload: msg,
          })
        );
      }
    } else if (this.mqttClient?.connected) {
      this.mqttClient.publish(
        `${MQTT_PREFIX}/room/${this.roomCode}/h2c/${peerId}`,
        JSON.stringify({ payload: msg }),
        { qos: 0 }
      );
    }
  }

  broadcast(msg: TMsg): void {
    if (this.destroyed) return;
    if (this.mode === 'self-host') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(
          JSON.stringify({
            type: 'BROADCAST',
            roomCode: this.roomCode,
            payload: msg,
          })
        );
      }
    } else if (this.mqttClient?.connected) {
      this.mqttClient.publish(
        `${MQTT_PREFIX}/room/${this.roomCode}/bcast`,
        JSON.stringify({ payload: msg }),
        { qos: 0 }
      );
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clearReconnectTimer();
    this.unbindWakeListeners();
    for (const conn of this.conns.values()) {
      conn.open = false;
    }
    this.conns.clear();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'HOST_CLOSE', roomCode: this.roomCode }));
        }
        this.ws.close();
      } catch {
        /* ignore */
      }
      this.ws = null;
    }
    if (this.mqttClient) {
      try {
        if (this.mqttClient.connected) {
          this.mqttClient.publish(
            `${MQTT_PREFIX}/room/${this.roomCode}/bcast`,
            JSON.stringify({ _ctrl: 'HOST_CLOSED', reason: '房主已离开房间' }),
            { qos: 0 }
          );
        }
        this.mqttClient.end(true);
      } catch {
        /* ignore */
      }
      this.mqttClient = null;
    }
  }
}

export class RelayGuestSession<TMsg = unknown> {
  private roomCode: string;
  private guestName: string;
  private clientToken: string;
  private destroyed = false;
  private permanentlyClosed = false;
  private mode: RelayMode | null = null;
  private ws: WebSocket | null = null;
  private mqttClient: MqttClient | null = null;
  private myPeerId = '';
  private connectedFired = false;
  private gotHostReply = false;
  private handshakeTimer: number | null = null;
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private wakeHandler: (() => void) | null = null;

  constructor(roomCode: string, guestName: string, cb: RelayGuestCallbacks<TMsg>) {
    this.roomCode = roomCode.trim().toUpperCase();
    this.guestName = guestName || '访客玩家';
    this.clientToken = getOrCreateClientToken();
    void this.init(cb);
  }

  private async init(cb: RelayGuestCallbacks<TMsg>): Promise<void> {
    const mode = await detectRelayMode();
    if (this.destroyed) return;
    this.mode = mode;
    if (mode === 'self-host') {
      this.bindWakeListeners(cb);
      this.startWsGuest(cb);
    } else {
      this.startMqttGuest(cb);
    }
  }

  private bindWakeListeners(cb: RelayGuestCallbacks<TMsg>): void {
    const onWake = () => {
      if (this.destroyed || this.permanentlyClosed || this.mode !== 'self-host') return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
        this.clearReconnectTimer();
        this.startWsGuest(cb);
      }
    };
    this.wakeHandler = onWake;
    window.addEventListener('online', onWake);
    document.addEventListener('visibilitychange', onWake);
  }

  private unbindWakeListeners(): void {
    if (!this.wakeHandler) return;
    window.removeEventListener('online', this.wakeHandler);
    document.removeEventListener('visibilitychange', this.wakeHandler);
    this.wakeHandler = null;
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearHandshakeTimer(): void {
    if (this.handshakeTimer !== null) {
      window.clearTimeout(this.handshakeTimer);
      this.handshakeTimer = null;
    }
  }

  private startWsGuest(cb: RelayGuestCallbacks<TMsg>): void {
    if (this.destroyed || this.permanentlyClosed) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(getSelfHostWsUrl());
    } catch {
      cb.onError('无法连接自建联机服务器');
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed) return;
      ws.send(
        JSON.stringify({
          type: 'GUEST_JOIN',
          roomCode: this.roomCode,
          guestName: this.guestName,
          clientToken: this.clientToken,
        })
      );
    };

    ws.onmessage = (ev) => {
      if (this.destroyed) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      if (msg.type === 'GUEST_CONNECTED') {
        this.myPeerId = String(msg.peerId || '');
        if (!this.connectedFired) {
          this.connectedFired = true;
          this.reconnectAttempt = 0;
          cb.onConnected(this.myPeerId);
        } else {
          this.reconnectAttempt = 0;
          cb.onReconnected?.();
        }
        return;
      }
      if (msg.type === 'HOST_OFFLINE') {
        cb.onReconnecting?.(0);
        return;
      }
      if (msg.type === 'HOST_BACK') {
        this.reconnectAttempt = 0;
        cb.onReconnected?.();
        return;
      }
      if (msg.type === 'FROM_HOST') {
        this.gotHostReply = true;
        this.clearHandshakeTimer();
        cb.onMessage(msg.payload as TMsg);
        return;
      }
      if (msg.type === 'DISCONNECTED') {
        this.permanentlyClosed = true;
        this.clearHandshakeTimer();
        this.clearReconnectTimer();
        cb.onError(String(msg.reason || '与房主断开连接'));
        cb.onDisconnected();
        return;
      }
      if (msg.type === 'ERROR') {
        this.permanentlyClosed = true;
        this.clearHandshakeTimer();
        this.clearReconnectTimer();
        cb.onError(String(msg.message || '加入房间失败，请检查房间号'));
      }
    };

    ws.onerror = () => {
      if (!this.destroyed && !this.connectedFired) {
        cb.onError('连接自建 WebSocket 服务器失败');
      }
    };

    ws.onclose = () => {
      this.clearHandshakeTimer();
      if (this.destroyed || this.permanentlyClosed) return;
      if (!this.connectedFired) return;
      if (this.reconnectAttempt >= 15) {
        cb.onError('网络重连失败，请检查网络后重新进入房间');
        cb.onDisconnected();
        return;
      }
      this.reconnectAttempt += 1;
      cb.onReconnecting?.(this.reconnectAttempt);
      const delay = Math.min(5000, this.reconnectAttempt * 1000);
      this.clearReconnectTimer();
      this.reconnectTimer = window.setTimeout(() => this.startWsGuest(cb), delay);
    };
  }

  private startMqttGuest(cb: RelayGuestCallbacks<TMsg>): void {
    this.myPeerId = makeClientId('guest');
    const c2hTopic = `${MQTT_PREFIX}/room/${this.roomCode}/c2h`;
    const bcastTopic = `${MQTT_PREFIX}/room/${this.roomCode}/bcast`;
    const directTopic = `${MQTT_PREFIX}/room/${this.roomCode}/h2c/${this.myPeerId}`;

    const client = mqtt.connect(EMQX_CN_WSS, {
      clientId: this.myPeerId,
      clean: true,
      reconnectPeriod: 3000,
      connectTimeout: 8000,
      keepalive: 30,
      will: {
        topic: c2hTopic,
        payload: JSON.stringify({ from: this.myPeerId, _ctrl: 'PEER_LEAVE' }),
        qos: 0,
        retain: false,
      },
    });
    this.mqttClient = client;

    client.on('connect', () => {
      if (this.destroyed || this.permanentlyClosed) return;
      client.subscribe([bcastTopic, directTopic], { qos: 0 }, (err) => {
        if (this.destroyed) return;
        if (err) {
          cb.onError('加入国内 WSS 房间频道失败');
          return;
        }
        const isRetry = this.connectedFired;
        if (!this.connectedFired) {
          this.connectedFired = true;
          cb.onConnected(this.myPeerId);
        } else {
          this.reconnectAttempt = 0;
          cb.onReconnected?.();
        }
        this.send({
          type: 'JOIN_HELLO',
          name: this.guestName,
          clientToken: this.clientToken,
        } as unknown as TMsg);
        if (!isRetry) {
          this.clearHandshakeTimer();
          this.handshakeTimer = window.setTimeout(() => {
            if (!this.destroyed && !this.gotHostReply) {
              cb.onError('连接超时：未找到该房间或房主已离线（请确认双方在同一网址/服务器）');
            }
          }, 7000);
        }
      });
    });

    client.on('reconnect', () => {
      if (this.destroyed || this.permanentlyClosed || !this.connectedFired) return;
      this.reconnectAttempt += 1;
      cb.onReconnecting?.(this.reconnectAttempt);
    });

    client.on('message', (topic, raw) => {
      if (this.destroyed || (topic !== bcastTopic && topic !== directTopic)) return;
      let env: { _ctrl?: string; reason?: string; payload?: TMsg };
      try {
        env = JSON.parse(raw.toString()) as { _ctrl?: string; reason?: string; payload?: TMsg };
      } catch {
        return;
      }
      if (env._ctrl === 'HOST_CLOSED' || env._ctrl === 'KICK') {
        this.permanentlyClosed = true;
        this.clearHandshakeTimer();
        cb.onError(env.reason || '已与房主断开连接');
        cb.onDisconnected();
        return;
      }
      if (env.payload !== undefined) {
        this.gotHostReply = true;
        this.clearHandshakeTimer();
        cb.onMessage(env.payload);
      }
    });

    client.on('error', () => {
      if (!this.destroyed && !this.connectedFired) {
        cb.onError('连接国内 WSS 中继服务器失败，请检查网络');
      }
    });
  }

  send(msg: TMsg): void {
    if (this.destroyed) return;
    if (this.mode === 'self-host') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(
          JSON.stringify({
            type: 'TO_HOST',
            roomCode: this.roomCode,
            payload: msg,
          })
        );
      }
    } else if (this.mqttClient?.connected) {
      this.mqttClient.publish(
        `${MQTT_PREFIX}/room/${this.roomCode}/c2h`,
        JSON.stringify({ from: this.myPeerId, payload: msg }),
        { qos: 0 }
      );
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clearReconnectTimer();
    this.clearHandshakeTimer();
    this.unbindWakeListeners();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* ignore */
      }
      this.ws = null;
    }
    if (this.mqttClient) {
      try {
        if (this.mqttClient.connected) {
          this.mqttClient.publish(
            `${MQTT_PREFIX}/room/${this.roomCode}/c2h`,
            JSON.stringify({ from: this.myPeerId, _ctrl: 'PEER_LEAVE' }),
            { qos: 0 }
          );
        }
        this.mqttClient.end(true);
      } catch {
        /* ignore */
      }
      this.mqttClient = null;
    }
  }
}
