import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DIST_DIR = path.resolve(__dirname, '../dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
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
  const hostGraceMs = options.hostGraceMs ?? 30000;

  /** @type {Set<WebSocket>} */
  const lobbySubs = new Set();
  /** @type {Map<string, { room: any, ownerWs: WebSocket }>} */
  const lobbyRooms = new Map();
  /** @type {Map<string, { roomCode: string, hostWs: WebSocket | null, hostPeerId: string, hostToken: string, graceTimer: ReturnType<typeof setTimeout> | null, guests: Map<string, WebSocket> }>} */
  const gameRooms = new Map();
  /** @type {WeakMap<WebSocket, { role?: 'host' | 'guest', roomCode?: string, peerId?: string, announcedCodes: Set<string>, isAlive: boolean }>} */
  const metaMap = new WeakMap();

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
      safeSend(room.hostWs, { type: 'GUEST_LEFT', peerId: meta.peerId });
    }
  }

  function cleanupHostRoom(ws, meta, force = false) {
    if (!meta.roomCode) return;
    const room = gameRooms.get(meta.roomCode);
    if (!room || room.hostWs !== ws) return;

    if (!force && hostGraceMs > 0 && room.guests.size > 0) {
      room.hostWs = null;
      const graceSeconds = Math.max(1, Math.round(hostGraceMs / 1000));
      for (const guestWs of room.guests.values()) {
        safeSend(guestWs, { type: 'HOST_OFFLINE', graceSeconds });
      }
      if (room.graceTimer) clearTimeout(room.graceTimer);
      const code = meta.roomCode;
      room.graceTimer = setTimeout(() => {
        const cur = gameRooms.get(code);
        if (!cur || cur.hostWs) return;
        for (const guestWs of cur.guests.values()) {
          safeSend(guestWs, { type: 'DISCONNECTED', reason: '房主长时间离线，房间已关闭' });
        }
        cur.guests.clear();
        gameRooms.delete(code);
        if (removeLobbyRoomByCode(code, ws)) {
          broadcastLobbyList();
        }
      }, hostGraceMs);
      return;
    }

    if (room.graceTimer) {
      clearTimeout(room.graceTimer);
      room.graceTimer = null;
    }
    for (const guestWs of room.guests.values()) {
      safeSend(guestWs, { type: 'DISCONNECTED', reason: '房主已离开房间' });
    }
    room.guests.clear();
    gameRooms.delete(meta.roomCode);
    if (removeLobbyRoomByCode(meta.roomCode, ws)) {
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

    if (pathname === '/api/saves' && req.method === 'GET') {
      const list = [];
      try {
        if (fs.existsSync(savesDir)) {
          for (const fname of fs.readdirSync(savesDir)) {
            if (!fname.endsWith('.json')) continue;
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
    const isHtml = ext === '.html';
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=604800, immutable',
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
          const existing = gameRooms.get(roomCode);
          // Reattach host inside grace period when hostToken matches!
          if (
            existing &&
            !existing.hostWs &&
            incomingToken &&
            existing.hostToken &&
            existing.hostToken === incomingToken
          ) {
            if (existing.graceTimer) {
              clearTimeout(existing.graceTimer);
              existing.graceTimer = null;
            }
            existing.hostWs = ws;
            meta.role = 'host';
            meta.roomCode = roomCode;
            meta.peerId = existing.hostPeerId;
            safeSend(ws, {
              type: 'HOST_READY',
              peerId: existing.hostPeerId,
              roomCode,
              reattachedGuests: Array.from(existing.guests.keys()),
            });
            for (const guestWs of existing.guests.values()) {
              safeSend(guestWs, { type: 'HOST_BACK' });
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
          gameRooms.set(roomCode, {
            roomCode,
            hostWs: ws,
            hostPeerId,
            hostToken: incomingToken || randomId('htok'),
            graceTimer: null,
            guests: new Map(),
          });
          safeSend(ws, { type: 'HOST_READY', peerId: hostPeerId, roomCode, reattachedGuests: [] });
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
          if (!room || (!room.hostWs && !room.graceTimer)) {
            safeSend(ws, { type: 'ERROR', message: '房间不存在或房主已离开，请核对房间号' });
            break;
          }
          if (!room.hostWs && room.graceTimer) {
            safeSend(ws, { type: 'HOST_OFFLINE', graceSeconds: Math.max(1, Math.round(hostGraceMs / 1000)) });
            break;
          }
          if (room.hostWs.readyState !== WebSocket.OPEN) {
            safeSend(ws, { type: 'ERROR', message: '房间不存在或房主已离开，请核对房间号' });
            break;
          }
          const guestPeerId = randomId('guest');
          meta.role = 'guest';
          meta.roomCode = roomCode;
          meta.peerId = guestPeerId;
          room.guests.set(guestPeerId, ws);
          safeSend(ws, { type: 'GUEST_CONNECTED', peerId: guestPeerId, roomCode });
          safeSend(room.hostWs, {
            type: 'FROM_GUEST',
            peerId: guestPeerId,
            payload: {
              type: 'JOIN_HELLO',
              name: msg.guestName || '访客玩家',
              clientToken: msg.clientToken ? String(msg.clientToken) : undefined,
            },
          });
          break;
        }
        case 'TO_HOST': {
          if (meta.role !== 'guest' || !meta.roomCode || !meta.peerId) break;
          const room = gameRooms.get(meta.roomCode);
          if (!room || (!room.hostWs && !room.graceTimer)) {
            safeSend(ws, { type: 'DISCONNECTED', reason: '房主已离开房间' });
            break;
          }
          if (!room.hostWs || room.hostWs.readyState !== WebSocket.OPEN) {
            safeSend(ws, { type: 'HOST_OFFLINE', graceSeconds: Math.max(1, Math.round(hostGraceMs / 1000)) });
            break;
          }
          safeSend(room.hostWs, { type: 'FROM_GUEST', peerId: meta.peerId, payload: msg.payload });
          break;
        }
        case 'TO_GUEST': {
          if (meta.role !== 'host' || !meta.roomCode) break;
          const room = gameRooms.get(meta.roomCode);
          if (!room || room.hostWs !== ws) break;
          const targetWs = room.guests.get(msg.targetPeerId);
          safeSend(targetWs, { type: 'FROM_HOST', payload: msg.payload });
          break;
        }
        case 'BROADCAST': {
          if (meta.role !== 'host' || !meta.roomCode) break;
          const room = gameRooms.get(meta.roomCode);
          if (!room || room.hostWs !== ws) break;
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
          if (room.graceTimer) clearTimeout(room.graceTimer);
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
