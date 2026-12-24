import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import * as webpush from 'web-push';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DIST_DIR = path.resolve(__dirname, '../dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function randomId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function safeSend(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function generateSaveCode(savesDir, gameMode) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const prefix = gameMode === '2p' ? 'S2' : 'S4';
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = prefix;
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    if (!fs.existsSync(path.join(savesDir, `${code}.json`))) return code;
  }
  return `${prefix}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('存档体积过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve(JSON.parse(text));
      } catch {
        reject(new Error('无效的 JSON 请求体'));
      }
    });
    req.on('error', reject);
  });
}

export function createGameServer(options = {}) {
  const distDir = path.resolve(options.distDir || DEFAULT_DIST_DIR);
  const savesDir = path.resolve(options.savesDir || path.join(__dirname, 'saves'));
  const host = options.host || process.env.HOST || '0.0.0.0';
  const port = options.port !== undefined ? Number(options.port) : Number(process.env.PORT || 3000);
  const keepaliveMs = options.keepaliveMs ?? 25000;
  const hostGraceMs = options.hostGraceMs ?? 60 * 60 * 1000;
  const pausedGraceMs = options.pausedGraceMs ?? 3 * 24 * 60 * 60 * 1000; // 3 days (72 hours)

  function isRoomPaused(room) {
    return Boolean(room?.snapshot?.gameState?.pausedBy);
  }

  /** @type {Set<WebSocket>} */
  const lobbySubs = new Set();
  /** @type {Map<string, { room: any, ownerWs: WebSocket }>} */
  const lobbyRooms = new Map();
  /** @type {Map<string, {
   *   roomCode: string,
   *   gameMode: '2p' | '4p',
   *   hostWs: WebSocket | null,
   *   hostPeerId: string,
   *   hostToken: string,
   *   hostClientToken: string,
   *   hostName: string,
   *   expiresAt: number,
   *   expiryTimer: ReturnType<typeof setTimeout> | null,
   *   guests: Map<string, WebSocket>,
   *   guestInfos: Map<string, { name: string, clientToken?: string }>,
   *   snapshot: { lobby: any, gameState: any, seatTokens: Record<string, string>, updatedAt: number } | null
   * }>} */
  const gameRooms = new Map();
  /** @type {WeakMap<WebSocket, { role?: 'host' | 'guest', roomCode?: string, peerId?: string, announcedCodes: Set<string>, isAlive: boolean }>} */
  const metaMap = new WeakMap();

  /** @type {Map<string, Map<string, { subscription: any, disguised: boolean, updatedAt: number }>>} */
  const roomPushSubs = new Map();
  /** @type {Map<string, number>} */
  const pushCooldowns = new Map();

  let vapidKeys = null;
  try {
    fs.mkdirSync(savesDir, { recursive: true });
    const vapidPath = path.join(savesDir, '_vapid_keys.json');
    if (fs.existsSync(vapidPath)) {
      const parsed = JSON.parse(fs.readFileSync(vapidPath, 'utf-8'));
      if (parsed?.publicKey && parsed?.privateKey) vapidKeys = parsed;
    }
    if (!vapidKeys) {
      vapidKeys = webpush.generateVAPIDKeys();
      fs.writeFileSync(vapidPath, JSON.stringify(vapidKeys), 'utf-8');
    }
    webpush.setVapidDetails('mailto:notify@localhost.invalid', vapidKeys.publicKey, vapidKeys.privateKey);
  } catch {
    vapidKeys = null;
  }

  function buildPushPayload(eventType, disguised) {
    if (disguised !== false) {
      if (eventType === 'resume') return { title: '日程状态更新', body: '待办流程已恢复，请查收', tag: 'ft-pause' };
      if (eventType === 'pause') return { title: '日程状态更新', body: '当前事项已暂缓，稍后继续', tag: 'ft-pause' };
      if (eventType === 'urgent_prompt') return { title: '审批协同提醒', body: '有一条紧急事项需您及时回复', tag: 'ft-turn' };
      if (eventType === 'test') return { title: '日程提醒测试', body: '锁屏提醒通道已就绪（当前为低调办公伪装模式）', tag: 'ft-test' };
      return { title: '工作待办提醒', body: '有一项新的进度待您确认', tag: 'ft-turn' };
    }
    if (eventType === 'resume') return { title: '对局已恢复', body: '对方已解除暂停，请继续对局', tag: 'ft-pause' };
    if (eventType === 'pause') return { title: '对局已暂停', body: '对方暂时暂停了对局', tag: 'ft-pause' };
    if (eventType === 'urgent_prompt') return { title: '需要你响应！', body: '有待响应操作，请及时回到牌桌', tag: 'ft-turn' };
    if (eventType === 'test') return { title: '锁屏推送测试成功', body: '解除暂停或轮到你时将通过此通道提醒', tag: 'ft-test' };
    return { title: '轮到你行动了', body: '请回到牌桌继续你的回合', tag: 'ft-turn' };
  }

  function clearRoomPushData(code) {
    roomPushSubs.delete(code);
    for (const k of pushCooldowns.keys()) {
      if (k.startsWith(`${code}:`)) pushCooldowns.delete(k);
    }
  }

  function liveFilePath(code) {
    return path.join(savesDir, `_live_${code}.json`);
  }

  function deleteLiveRoomFile(code) {
    try {
      const fp = liveFilePath(code);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    } catch {
      // ignore
    }
  }

  function persistLiveRoom(room) {
    if (!room || !room.snapshot) return;
    try {
      fs.mkdirSync(savesDir, { recursive: true });
      const data = {
        roomCode: room.roomCode,
        gameMode: room.gameMode,
        hostPeerId: room.hostPeerId,
        hostToken: room.hostToken,
        hostClientToken: room.hostClientToken || '',
        hostName: room.hostName || '',
        paused: isRoomPaused(room),
        expiresAt: room.expiresAt,
        snapshot: room.snapshot,
      };
      const target = liveFilePath(room.roomCode);
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data), 'utf-8');
      fs.renameSync(tmp, target);
    } catch {
      // ignore disk write error
    }
  }

  function expireRoomNow(code) {
    const cur = gameRooms.get(code);
    if (!cur) return;
    if (cur.hostWs && cur.hostWs.readyState === WebSocket.OPEN) {
      // Keep alive while host is actively connected
      touchRoom(cur);
      return;
    }
    if (cur.expiryTimer) {
      clearTimeout(cur.expiryTimer);
      cur.expiryTimer = null;
    }
    const reason = isRoomPaused(cur)
      ? '对局已连续暂停超过3天，房间已自动关闭'
      : '对局已超过1小时无活动，房间已关闭';
    for (const guestWs of cur.guests.values()) {
      safeSend(guestWs, { type: 'DISCONNECTED', reason });
    }
    cur.guests.clear();
    cur.guestInfos.clear();
    gameRooms.delete(code);
    deleteLiveRoomFile(code);
    clearRoomPushData(code);
    if (removeLobbyRoomByCode(code)) {
      broadcastLobbyList();
    }
  }

  function touchRoom(room, ttlOverrideMs) {
    let ttl;
    if (ttlOverrideMs !== undefined) {
      ttl = ttlOverrideMs;
      room.expiresAt = Date.now() + Math.max(0, ttl);
    } else if (isRoomPaused(room)) {
      const pausedAt = Number(room.snapshot?.gameState?.pausedBy?.pausedAt) || Date.now();
      room.expiresAt = pausedAt + pausedGraceMs;
      ttl = Math.max(0, room.expiresAt - Date.now());
    } else {
      ttl = hostGraceMs;
      room.expiresAt = Date.now() + Math.max(0, ttl);
    }
    if (room.expiryTimer) {
      clearTimeout(room.expiryTimer);
      room.expiryTimer = null;
    }
    if (ttl > 0) {
      const code = room.roomCode;
      room.expiryTimer = setTimeout(() => expireRoomNow(code), ttl);
      if (typeof room.expiryTimer.unref === 'function') {
        room.expiryTimer.unref();
      }
    } else if (isRoomPaused(room)) {
      expireRoomNow(room.roomCode);
    }
  }

  function matchSeatFromSnapshot(snapshot, clientToken, nickname, preferredSeat) {
    if (!snapshot) return typeof preferredSeat === 'number' ? preferredSeat : null;
    const seatTokens = snapshot.seatTokens;
    if (clientToken && seatTokens && typeof seatTokens === 'object') {
      for (const [stKey, tkVal] of Object.entries(seatTokens)) {
        if (tkVal === clientToken) {
          const parsed = Number(stKey);
          if (Number.isInteger(parsed)) return parsed;
        }
      }
    }
    const slots = snapshot.lobby?.slots;
    if (Array.isArray(slots)) {
      if (typeof preferredSeat === 'number') {
        const pref = slots.find((s) => s && s.seat === preferredSeat && s.kind === 'human');
        if (pref) return pref.seat;
      }
      if (nickname) {
        const byName = slots.find((s) => s && s.kind === 'human' && s.name === nickname);
        if (byName) return byName.seat;
      }
    }
    return typeof preferredSeat === 'number' ? preferredSeat : null;
  }

  function promoteSocketToHost(room, ws, targetMeta, opts) {
    const { clientToken = '', nickname = '', preferredSeat, messageType = 'PROMOTED_TO_HOST' } = opts || {};
    const hostPeerId = randomId(`host-${room.roomCode}`);
    room.hostWs = ws;
    room.hostPeerId = hostPeerId;
    room.hostToken = randomId('htok');
    room.hostClientToken = clientToken;
    room.hostName = nickname;
    targetMeta.role = 'host';
    targetMeta.roomCode = room.roomCode;
    targetMeta.peerId = hostPeerId;

    touchRoom(room);
    persistLiveRoom(room);

    const yourSeat = matchSeatFromSnapshot(room.snapshot, clientToken, nickname, preferredSeat);
    const reattachedGuests = Array.from(room.guests.keys());

    safeSend(ws, {
      type: messageType,
      roomCode: room.roomCode,
      peerId: hostPeerId,
      hostToken: room.hostToken,
      yourSeat,
      snapshot: room.snapshot,
      reattachedGuests,
      expiresAt: room.expiresAt,
    });

    for (const [gid, guestWs] of room.guests.entries()) {
      safeSend(guestWs, { type: 'HOST_BACK' });
      const ginfo = room.guestInfos.get(gid) || { name: '访客玩家' };
      safeSend(ws, {
        type: 'FROM_GUEST',
        peerId: gid,
        payload: {
          type: 'JOIN_HELLO',
          name: ginfo.name,
          clientToken: ginfo.clientToken,
        },
      });
    }
  }

  // Restore non-expired live rooms from disk on startup
  try {
    if (fs.existsSync(savesDir)) {
      const now = Date.now();
      for (const fname of fs.readdirSync(savesDir)) {
        if (!fname.startsWith('_live_') || !fname.endsWith('.json')) continue;
        const fp = path.join(savesDir, fname);
        try {
          const parsed = JSON.parse(fs.readFileSync(fp, 'utf-8'));
          if (!parsed?.roomCode || !parsed?.snapshot || !parsed?.expiresAt || parsed.expiresAt <= now) {
            try { fs.unlinkSync(fp); } catch { /* ignore */ }
            continue;
          }
          const code = String(parsed.roomCode).trim().toUpperCase();
          const room = {
            roomCode: code,
            gameMode: parsed.gameMode === '2p' ? '2p' : '4p',
            hostWs: null,
            hostPeerId: parsed.hostPeerId || randomId(`host-${code}`),
            hostToken: parsed.hostToken || randomId('htok'),
            hostClientToken: parsed.hostClientToken || '',
            hostName: parsed.hostName || '',
            expiresAt: Number(parsed.expiresAt),
            expiryTimer: null,
            guests: new Map(),
            guestInfos: new Map(),
            snapshot: parsed.snapshot,
          };
          gameRooms.set(code, room);
          const remaining = Math.max(1, room.expiresAt - now);
          touchRoom(room, remaining);
        } catch {
          try { fs.unlinkSync(fp); } catch { /* ignore */ }
        }
      }
    }
  } catch {
    // ignore startup restore error
  }

  function getMeta(ws) {
    let m = metaMap.get(ws);
    if (!m) {
      m = { announcedCodes: new Set(), isAlive: true };
      metaMap.set(ws, m);
    }
    return m;
  }

  function getLobbyList() {
    return Array.from(lobbyRooms.values())
      .map((entry) => entry.room)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function broadcastLobbyList() {
    const msg = { type: 'LOBBY_LIST', rooms: getLobbyList() };
    for (const sub of lobbySubs) {
      safeSend(sub, msg);
    }
  }

  function removeLobbyRoomByCode(roomCode, ownerWs) {
    const existing = lobbyRooms.get(roomCode);
    if (!existing) return false;
    if (ownerWs && existing.ownerWs !== ownerWs) return false;
    lobbyRooms.delete(roomCode);
    return true;
  }

  function cleanupGuestFromRoom(ws, meta) {
    if (!meta.roomCode || !meta.peerId) return;
    const room = gameRooms.get(meta.roomCode);
    if (!room) return;
    if (room.guests.get(meta.peerId) === ws) {
      room.guests.delete(meta.peerId);
      room.guestInfos.delete(meta.peerId);
      safeSend(room.hostWs, { type: 'GUEST_LEFT', peerId: meta.peerId });
    }
  }

  function cleanupHostRoom(ws, meta, force = false) {
    if (!meta.roomCode) return;
    const room = gameRooms.get(meta.roomCode);
    if (!room || room.hostWs !== ws) return;
    const code = meta.roomCode;

    if (force) {
      if (room.expiryTimer) {
        clearTimeout(room.expiryTimer);
        room.expiryTimer = null;
      }
      for (const guestWs of room.guests.values()) {
        safeSend(guestWs, { type: 'DISCONNECTED', reason: '房主已离开房间' });
      }
      room.guests.clear();
      room.guestInfos.clear();
      gameRooms.delete(code);
      deleteLiveRoomFile(code);
      clearRoomPushData(code);
      if (removeLobbyRoomByCode(code, ws)) {
        broadcastLobbyList();
      }
      return;
    }

    // Passive disconnect / refresh / tab close:
    // If an active match snapshot exists and a guest is currently online, promote that guest immediately!
    if (room.snapshot && room.snapshot.gameState && room.guests.size > 0) {
      for (const [gid, gws] of room.guests.entries()) {
        if (gws && gws.readyState === WebSocket.OPEN) {
          const ginfo = room.guestInfos.get(gid) || { name: '访客玩家' };
          room.guests.delete(gid);
          room.guestInfos.delete(gid);
          const gMeta = getMeta(gws);
          promoteSocketToHost(room, gws, gMeta, {
            clientToken: ginfo.clientToken || '',
            nickname: ginfo.name || '访客玩家',
            messageType: 'PROMOTED_TO_HOST',
          });
          return;
        }
      }
    }

    // Otherwise keep the room alive for hostGraceMs (default 1 hour) if snapshot exists OR waiting guests exist
    if (hostGraceMs > 0 && (room.snapshot || room.guests.size > 0)) {
      room.hostWs = null;
      touchRoom(room);
      if (room.snapshot) {
        persistLiveRoom(room);
      }
      const graceSeconds = Math.max(1, Math.round(hostGraceMs / 1000));
      for (const guestWs of room.guests.values()) {
        safeSend(guestWs, { type: 'HOST_OFFLINE', graceSeconds });
      }
      return;
    }

    if (room.expiryTimer) {
      clearTimeout(room.expiryTimer);
      room.expiryTimer = null;
    }
    for (const guestWs of room.guests.values()) {
      safeSend(guestWs, { type: 'DISCONNECTED', reason: '房主已离开房间' });
    }
    room.guests.clear();
    room.guestInfos.clear();
    gameRooms.delete(code);
    deleteLiveRoomFile(code);
    if (removeLobbyRoomByCode(code, ws)) {
      broadcastLobbyList();
    }
  }

  const server = http.createServer((req, res) => {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = decodeURIComponent(urlObj.pathname);

    if (pathname === '/api/health') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(
        JSON.stringify({
          ok: true,
          mode: 'self-host',
          wsPath: '/ws',
          rooms: gameRooms.size,
          lobbyRooms: lobbyRooms.size,
          clients: wss.clients.size,
        })
      );
      return;
    }

    if (pathname === '/api/saves' && req.method === 'POST') {
      readJsonBody(req)
        .then((body) => {
          const gameMode = body?.gameMode === '2p' ? '2p' : body?.gameMode === '4p' ? '4p' : null;
          if (!gameMode || !body?.state || typeof body.state !== 'object') {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: '存档参数不完整' }));
            return;
          }
          fs.mkdirSync(savesDir, { recursive: true });
          const rawCode = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
          const code = /^[A-Z0-9]{4,12}$/.test(rawCode) ? rawCode : generateSaveCode(savesDir, gameMode);
          const record = {
            code,
            gameMode,
            roomName: String(body.roomName || '未命名对局').slice(0, 24),
            hostName: String(body.hostName || '房主').slice(0, 16),
            turn: Number(body.state.turn || 0),
            savedAt: Date.now(),
            state: body.state,
          };
          fs.writeFileSync(path.join(savesDir, `${code}.json`), JSON.stringify(record), 'utf-8');
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, code, gameMode, turn: record.turn, savedAt: record.savedAt }));
        })
        .catch((err) => {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: err?.message || '保存失败' }));
        });
      return;
    }

    if (pathname.startsWith('/api/rooms/') && pathname.endsWith('/status') && req.method === 'GET') {
      const code = pathname.slice('/api/rooms/'.length, pathname.length - '/status'.length).trim().toUpperCase();
      const room = gameRooms.get(code);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      if (!room || (room.expiresAt && room.expiresAt <= Date.now() && !room.hostWs)) {
        res.end(JSON.stringify({ ok: true, alive: false }));
        return;
      }
      res.end(
        JSON.stringify({
          ok: true,
          alive: true,
          roomCode: room.roomCode,
          gameMode: room.gameMode,
          hostOnline: Boolean(room.hostWs && room.hostWs.readyState === WebSocket.OPEN),
          started: Boolean(room.snapshot?.lobby?.started || room.snapshot?.gameState),
          paused: isRoomPaused(room),
          guestCount: room.guests.size,
          expiresAt: room.expiresAt,
          remainingSeconds: Math.max(0, Math.round((room.expiresAt - Date.now()) / 1000)),
        })
      );
      return;
    }

    if (pathname === '/api/push/vapid-key' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(
        JSON.stringify({
          ok: true,
          enabled: Boolean(vapidKeys?.publicKey),
          publicKey: vapidKeys?.publicKey || null,
        })
      );
      return;
    }

    if (pathname === '/api/push/subscribe' && req.method === 'POST') {
      readJsonBody(req, 64 * 1024)
        .then((body) => {
          const roomCode = String(body?.roomCode || '').trim().toUpperCase();
          const clientToken = String(body?.clientToken || '').trim();
          const subscription = body?.subscription;
          if (!roomCode || !clientToken || !subscription?.endpoint) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: '推送订阅参数不完整' }));
            return;
          }
          let map = roomPushSubs.get(roomCode);
          if (!map) {
            map = new Map();
            roomPushSubs.set(roomCode, map);
          }
          map.set(clientToken, {
            subscription,
            disguised: body.disguised !== false,
            updatedAt: Date.now(),
          });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true, count: map.size }));
        })
        .catch((err) => {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: err?.message || '订阅失败' }));
        });
      return;
    }

    if (pathname === '/api/push/unsubscribe' && req.method === 'POST') {
      readJsonBody(req, 32 * 1024)
        .then((body) => {
          const roomCode = String(body?.roomCode || '').trim().toUpperCase();
          const clientToken = String(body?.clientToken || '').trim();
          if (roomCode && clientToken) {
            roomPushSubs.get(roomCode)?.delete(clientToken);
          } else if (clientToken) {
            for (const map of roomPushSubs.values()) map.delete(clientToken);
          }
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true }));
        })
        .catch(() => {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: '取消订阅失败' }));
        });
      return;
    }

    if (pathname === '/api/push/test' && req.method === 'POST') {
      readJsonBody(req, 64 * 1024)
        .then(async (body) => {
          const subscription = body?.subscription;
          if (!vapidKeys || !subscription?.endpoint) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: '当前服务器未就绪或订阅无效' }));
            return;
          }
          const payload = JSON.stringify({
            ...buildPushPayload('test', body.disguised !== false),
            url: './',
          });
          await webpush.sendNotification(subscription, payload);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true }));
        })
        .catch((err) => {
          res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: err?.body || err?.message || '推送发送失败' }));
        });
      return;
    }

    if (pathname === '/api/push/notify-room' && req.method === 'POST') {
      readJsonBody(req, 64 * 1024)
        .then(async (body) => {
          const roomCode = String(body?.roomCode || '').trim().toUpperCase();
          const senderToken = String(body?.senderClientToken || '').trim();
          const eventType = String(body?.eventType || 'resume');
          const targetTokens = Array.isArray(body?.targetClientTokens)
            ? body.targetClientTokens.map((x) => String(x)).filter(Boolean)
            : null;
          const map = roomPushSubs.get(roomCode);
          if (!map || !vapidKeys) {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: true, targeted: 0, sent: 0 }));
            return;
          }
          const cooldownMs = eventType === 'resume' || eventType === 'pause' ? 2000 : 8000;
          const now = Date.now();
          const targets = [];
          for (const [token, entry] of map.entries()) {
            if (token === senderToken) continue;
            if (targetTokens && !targetTokens.includes(token)) continue;
            const ck = `${roomCode}:${token}:${eventType}`;
            const last = pushCooldowns.get(ck) || 0;
            if (now - last < cooldownMs) continue;
            pushCooldowns.set(ck, now);
            targets.push([token, entry]);
          }
          let sent = 0;
          const sendFn = options.sendPushNotification || ((sub, data) => webpush.sendNotification(sub, data));
          await Promise.all(
            targets.map(async ([token, entry]) => {
              const payload = JSON.stringify({
                ...buildPushPayload(eventType, entry.disguised),
                url: `./?room=${encodeURIComponent(roomCode)}`,
              });
              try {
                await sendFn(entry.subscription, payload);
                sent += 1;
              } catch (err) {
                const status = err?.statusCode;
                if (status === 404 || status === 410) {
                  map.delete(token);
                }
              }
            })
          );
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ ok: true, targeted: targets.length, sent }));
        })
        .catch((err) => {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: err?.message || '通知失败' }));
        });
      return;
    }

    if (pathname === '/api/saves' && req.method === 'GET') {
      const list = [];
      try {
        if (fs.existsSync(savesDir)) {
          for (const fname of fs.readdirSync(savesDir)) {
            if (!fname.endsWith('.json') || fname.startsWith('_live_') || fname.startsWith('_vapid_')) continue;
            try {
              const raw = fs.readFileSync(path.join(savesDir, fname), 'utf-8');
              const parsed = JSON.parse(raw);
              if (parsed?.code) {
                list.push({
                  code: parsed.code,
                  gameMode: parsed.gameMode === '2p' ? '2p' : '4p',
                  roomName: parsed.roomName || '未命名对局',
                  hostName: parsed.hostName || '房主',
                  turn: Number(parsed.turn || 0),
                  savedAt: Number(parsed.savedAt || 0),
                });
              }
            } catch {
              // ignore corrupt file
            }
          }
        }
      } catch {
        // ignore read error
      }
      list.sort((a, b) => b.savedAt - a.savedAt);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify({ ok: true, saves: list.slice(0, 20) }));
      return;
    }

    if (pathname.startsWith('/api/saves/') && req.method === 'GET') {
      const code = pathname.slice('/api/saves/'.length).trim().toUpperCase();
      if (!/^[A-Z0-9]{4,12}$/.test(code)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: '无效的对局序号' }));
        return;
      }
      const filePath = path.join(savesDir, `${code}.json`);
      if (!fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: '未找到该对局序号对应的存档' }));
        return;
      }
      try {
        const record = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ ok: true, save: record }));
      } catch {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: '存档文件读取失败' }));
      }
      return;
    }

    if (pathname.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Not Found' }));
      return;
    }

    const indexPath = path.join(distDir, 'index.html');
    if (!fs.existsSync(indexPath)) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('未找到 dist/index.html，请先在项目目录执行 npm run build 后再启动服务。');
      return;
    }

    const normalized = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let targetPath = path.join(distDir, normalized === path.sep ? 'index.html' : normalized);
    if (!targetPath.startsWith(distDir)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
      targetPath = indexPath;
    }

    const ext = path.extname(targetPath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const noCache = ext === '.html' || ext === '.webmanifest' || path.basename(targetPath) === 'sw.js';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': noCache ? 'no-cache' : 'public, max-age=604800, immutable',
    });
    fs.createReadStream(targetPath).pipe(res);
  });

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const meta = getMeta(ws);

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        safeSend(ws, { type: 'ERROR', message: '无效的消息格式' });
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'LOBBY_SUB': {
          lobbySubs.add(ws);
          safeSend(ws, { type: 'LOBBY_LIST', rooms: getLobbyList() });
          break;
        }
        case 'LOBBY_UNSUB': {
          lobbySubs.delete(ws);
          break;
        }
        case 'LOBBY_ANNOUNCE': {
          const room = msg.room;
          if (!room || !room.roomCode) break;
          const code = String(room.roomCode).trim().toUpperCase();
          lobbyRooms.set(code, {
            room: { ...room, roomCode: code, updatedAt: Date.now() },
            ownerWs: ws,
          });
          meta.announcedCodes.add(code);
          broadcastLobbyList();
          break;
        }
        case 'LOBBY_REMOVE': {
          const code = String(msg.roomCode || '').trim().toUpperCase();
          if (code && removeLobbyRoomByCode(code, ws)) {
            meta.announcedCodes.delete(code);
            broadcastLobbyList();
          }
          break;
        }
        case 'HOST_OPEN': {
          const roomCode = String(msg.roomCode || '').trim().toUpperCase();
          if (!roomCode) {
            safeSend(ws, { type: 'ERROR', message: '房间号不能为空' });
            break;
          }
          const incomingToken = msg.hostToken ? String(msg.hostToken) : '';
          const incomingClientToken = msg.clientToken ? String(msg.clientToken) : '';
          const incomingHostName = msg.hostName ? String(msg.hostName) : '';
          const existing = gameRooms.get(roomCode);
          // Reattach host inside retention window when hostToken matches!
          if (
            existing &&
            !existing.hostWs &&
            incomingToken &&
            existing.hostToken &&
            existing.hostToken === incomingToken
          ) {
            existing.hostWs = ws;
            if (incomingClientToken) existing.hostClientToken = incomingClientToken;
            if (incomingHostName) existing.hostName = incomingHostName;
            meta.role = 'host';
            meta.roomCode = roomCode;
            meta.peerId = existing.hostPeerId;
            touchRoom(existing);
            safeSend(ws, {
              type: 'HOST_READY',
              peerId: existing.hostPeerId,
              roomCode,
              reattachedGuests: Array.from(existing.guests.keys()),
              snapshot: existing.snapshot,
              expiresAt: existing.expiresAt,
            });
            for (const [gid, guestWs] of existing.guests.entries()) {
              safeSend(guestWs, { type: 'HOST_BACK' });
              const ginfo = existing.guestInfos.get(gid) || { name: '访客玩家' };
              safeSend(ws, {
                type: 'FROM_GUEST',
                peerId: gid,
                payload: {
                  type: 'JOIN_HELLO',
                  name: ginfo.name,
                  clientToken: ginfo.clientToken,
                },
              });
            }
            break;
          }
          if (existing && existing.hostWs && existing.hostWs !== ws && existing.hostWs.readyState === WebSocket.OPEN) {
            safeSend(ws, { type: 'ERROR', message: '该房间号已被占用，请重试' });
            break;
          }
          if (meta.role === 'host' && meta.roomCode && meta.roomCode !== roomCode) {
            cleanupHostRoom(ws, meta, true);
          }
          const hostPeerId = randomId(`host-${roomCode}`);
          meta.role = 'host';
          meta.roomCode = roomCode;
          meta.peerId = hostPeerId;
          const room = {
            roomCode,
            gameMode: roomCode.startsWith('2') ? '2p' : '4p',
            hostWs: ws,
            hostPeerId,
            hostToken: incomingToken || randomId('htok'),
            hostClientToken: incomingClientToken,
            hostName: incomingHostName,
            expiresAt: Date.now() + hostGraceMs,
            expiryTimer: null,
            guests: new Map(),
            guestInfos: new Map(),
            snapshot: null,
          };
          gameRooms.set(roomCode, room);
          touchRoom(room);
          safeSend(ws, {
            type: 'HOST_READY',
            peerId: hostPeerId,
            roomCode,
            reattachedGuests: [],
            expiresAt: room.expiresAt,
          });
          break;
        }
        case 'SYNC_SNAPSHOT': {
          if (meta.role !== 'host' || !meta.roomCode) break;
          const room = gameRooms.get(meta.roomCode);
          if (!room || room.hostWs !== ws) break;
          room.snapshot = {
            lobby: msg.lobby ?? null,
            gameState: msg.gameState ?? null,
            seatTokens: msg.seatTokens && typeof msg.seatTokens === 'object' ? msg.seatTokens : {},
            updatedAt: Date.now(),
          };
          touchRoom(room);
          persistLiveRoom(room);
          break;
        }
        case 'REJOIN_ROOM': {
          const roomCode = String(msg.roomCode || '').trim().toUpperCase();
          const room = gameRooms.get(roomCode);
          if (!room || (room.expiresAt && room.expiresAt <= Date.now() && !room.hostWs)) {
            safeSend(ws, { type: 'ERROR', message: '该对局已超过1小时或已结束' });
            break;
          }
          const clientToken = msg.clientToken ? String(msg.clientToken) : '';
          const nickname = msg.nickname ? String(msg.nickname) : '玩家';
          const preferredSeat = typeof msg.preferredSeat === 'number' ? msg.preferredSeat : undefined;

          if (!room.hostWs || room.hostWs.readyState !== WebSocket.OPEN) {
            promoteSocketToHost(room, ws, meta, {
              clientToken,
              nickname,
              preferredSeat,
              messageType: 'REJOIN_AS_HOST',
            });
            break;
          }

          const guestPeerId = randomId('guest');
          meta.role = 'guest';
          meta.roomCode = roomCode;
          meta.peerId = guestPeerId;
          room.guests.set(guestPeerId, ws);
          room.guestInfos.set(guestPeerId, { name: nickname, clientToken });
          touchRoom(room);
          safeSend(ws, { type: 'GUEST_CONNECTED', peerId: guestPeerId, roomCode });
          safeSend(room.hostWs, {
            type: 'FROM_GUEST',
            peerId: guestPeerId,
            payload: {
              type: 'JOIN_HELLO',
              name: nickname,
              clientToken: clientToken || undefined,
            },
          });
          break;
        }
        case 'HOST_CLOSE': {
          if (meta.role === 'host') {
            cleanupHostRoom(ws, meta, true);
            meta.role = undefined;
            meta.roomCode = undefined;
          }
          break;
        }
        case 'GUEST_JOIN': {
          const roomCode = String(msg.roomCode || '').trim().toUpperCase();
          const room = gameRooms.get(roomCode);
          if (!room || (!room.hostWs && !room.expiryTimer)) {
            safeSend(ws, { type: 'ERROR', message: '房间不存在或房主已离开，请核对房间号' });
            break;
          }
          if (!room.hostWs && room.expiryTimer) {
            if (room.snapshot && room.snapshot.gameState) {
              promoteSocketToHost(room, ws, meta, {
                clientToken: msg.clientToken ? String(msg.clientToken) : '',
                nickname: msg.guestName || '访客玩家',
                messageType: 'PROMOTED_TO_HOST',
              });
              break;
            }
            safeSend(ws, { type: 'HOST_OFFLINE', graceSeconds: Math.max(1, Math.round(hostGraceMs / 1000)) });
            break;
          }
          if (room.hostWs.readyState !== WebSocket.OPEN) {
            safeSend(ws, { type: 'ERROR', message: '房间不存在或房主已离开，请核对房间号' });
            break;
          }
          const guestPeerId = randomId('guest');
          const guestName = msg.guestName || '访客玩家';
          const guestToken = msg.clientToken ? String(msg.clientToken) : undefined;
          meta.role = 'guest';
          meta.roomCode = roomCode;
          meta.peerId = guestPeerId;
          room.guests.set(guestPeerId, ws);
          room.guestInfos.set(guestPeerId, { name: guestName, clientToken: guestToken });
          touchRoom(room);
          safeSend(ws, { type: 'GUEST_CONNECTED', peerId: guestPeerId, roomCode });
          safeSend(room.hostWs, {
            type: 'FROM_GUEST',
            peerId: guestPeerId,
            payload: {
              type: 'JOIN_HELLO',
              name: guestName,
              clientToken: guestToken,
            },
          });
          break;
        }
        case 'TO_HOST': {
          if (meta.role !== 'guest' || !meta.roomCode || !meta.peerId) break;
          const room = gameRooms.get(meta.roomCode);
          if (!room || (!room.hostWs && !room.expiryTimer)) {
            safeSend(ws, { type: 'DISCONNECTED', reason: '房主已离开房间' });
            break;
          }
          if (!room.hostWs || room.hostWs.readyState !== WebSocket.OPEN) {
            safeSend(ws, { type: 'HOST_OFFLINE', graceSeconds: Math.max(1, Math.round(hostGraceMs / 1000)) });
            break;
          }
          touchRoom(room);
          safeSend(room.hostWs, { type: 'FROM_GUEST', peerId: meta.peerId, payload: msg.payload });
          break;
        }
        case 'TO_GUEST': {
          if (meta.role !== 'host' || !meta.roomCode) break;
          const room = gameRooms.get(meta.roomCode);
          if (!room || room.hostWs !== ws) break;
          touchRoom(room);
          const targetWs = room.guests.get(msg.targetPeerId);
          safeSend(targetWs, { type: 'FROM_HOST', payload: msg.payload });
          break;
        }
        case 'BROADCAST': {
          if (meta.role !== 'host' || !meta.roomCode) break;
          const room = gameRooms.get(meta.roomCode);
          if (!room || room.hostWs !== ws) break;
          touchRoom(room);
          for (const guestWs of room.guests.values()) {
            safeSend(guestWs, { type: 'FROM_HOST', payload: msg.payload });
          }
          break;
        }
        case 'KICK_GUEST': {
          if (meta.role !== 'host' || !meta.roomCode) break;
          const room = gameRooms.get(meta.roomCode);
          if (!room || room.hostWs !== ws) break;
          const targetWs = room.guests.get(msg.targetPeerId);
          if (targetWs) {
            room.guests.delete(msg.targetPeerId);
            room.guestInfos.delete(msg.targetPeerId);
            safeSend(targetWs, { type: 'DISCONNECTED', reason: '你已被房主请出房间' });
          }
          break;
        }
        default:
          break;
      }
    });

    ws.on('close', () => {
      lobbySubs.delete(ws);
      let lobbyChanged = false;
      for (const code of meta.announcedCodes) {
        if (removeLobbyRoomByCode(code, ws)) lobbyChanged = true;
      }
      meta.announcedCodes.clear();
      if (meta.role === 'host') {
        cleanupHostRoom(ws, meta);
      } else if (meta.role === 'guest') {
        cleanupGuestFromRoom(ws, meta);
      }
      if (lobbyChanged) broadcastLobbyList();
    });
  });

  const pingTimer =
    keepaliveMs > 0
      ? setInterval(() => {
          for (const ws of wss.clients) {
            const meta = getMeta(ws);
            if (!meta.isAlive) {
              try {
                ws.terminate();
              } catch {
                // ignore
              }
              continue;
            }
            meta.isAlive = false;
            try {
              ws.ping();
            } catch {
              // ignore
            }
          }
        }, keepaliveMs)
      : null;

  server.on('close', () => {
    if (pingTimer) clearInterval(pingTimer);
  });

  return {
    server,
    wss,
    start() {
      return new Promise((resolve) => {
        server.listen(port, host, () => {
          const addr = server.address();
          const actualPort = typeof addr === 'object' && addr ? addr.port : port;
          resolve({ host, port: actualPort });
        });
      });
    },
    close() {
      return new Promise((resolve) => {
        if (pingTimer) clearInterval(pingTimer);
        for (const room of gameRooms.values()) {
          if (room.expiryTimer) clearTimeout(room.expiryTimer);
        }
        for (const ws of wss.clients) {
          try {
            ws.terminate();
          } catch {
            // ignore
          }
        }
        wss.close(() => {
          server.close(() => resolve());
        });
      });
    },
  };
}

function getLanAddresses() {
  const result = [];
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family === 'IPv4' && !info.internal) {
        result.push(info.address);
      }
    }
  }
  return result;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const app = createGameServer();
  app.start().then(({ port }) => {
    console.log('====================================================');
    console.log('  五合一终极牌桌 · 自建一体化服务器已启动！');
    console.log(`  本机访问:   http://127.0.0.1:${port}`);
    for (const ip of getLanAddresses()) {
      console.log(`  局域网访问: http://${ip}:${port}`);
    }
    console.log(`  WebSocket:  ws://127.0.0.1:${port}/ws`);
    console.log('  健康检查:   /api/health');
    console.log('  提示: Sakura Frp 创建 TCP 隧道映射本机 127.0.0.1:' + port);
    console.log('====================================================');
  });
}
