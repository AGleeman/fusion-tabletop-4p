import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createGameServer } from '../index.mjs';

function openWs(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

function nextJson(ws: WebSocket): Promise<Record<string, any>> {
  return new Promise((resolve) => {
    ws.once('message', (raw) => resolve(JSON.parse(raw.toString())));
  });
}

describe('Self-hosted WebSocket game relay server', () => {
  let srv: ReturnType<typeof createGameServer> | null = null;

  afterEach(async () => {
    if (srv) {
      await srv.close();
      srv = null;
    }
  });

  it('serves /api/health with self-host mode and rejects joining missing rooms', async () => {
    srv = createGameServer({ port: 0, keepaliveMs: 0 });
    const { port } = await srv.start();

    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    expect(res.ok).toBe(true);
    const health = (await res.json()) as { ok: boolean; mode: string; wsPath: string };
    expect(health.ok).toBe(true);
    expect(health.mode).toBe('self-host');
    expect(health.wsPath).toBe('/ws');

    const guest = await openWs(`ws://127.0.0.1:${port}/ws`);
    const errPromise = nextJson(guest);
    guest.send(JSON.stringify({ type: 'GUEST_JOIN', roomCode: '4NOPE1', guestName: '小明' }));
    const errMsg = await errPromise;
    expect(errMsg.type).toBe('ERROR');
    guest.close();
  });

  it('relays lobby announce/remove and cleans up rooms on host disconnect', async () => {
    srv = createGameServer({ port: 0, keepaliveMs: 0 });
    const { port } = await srv.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const viewer = await openWs(wsUrl);
    const initialListP = nextJson(viewer);
    viewer.send(JSON.stringify({ type: 'LOBBY_SUB' }));
    expect((await initialListP).rooms).toEqual([]);

    const host = await openWs(wsUrl);
    const afterAnnounceP = nextJson(viewer);
    host.send(
      JSON.stringify({
        type: 'LOBBY_ANNOUNCE',
        room: {
          roomCode: '4TEST1',
          gameMode: '4p',
          roomName: '测试房',
          hostName: '房主',
          presetLabel: '4人全真人',
          humanCount: 1,
          aiCount: 0,
          maxPlayers: 4,
          enableGenerals: true,
          updatedAt: Date.now(),
        },
      })
    );
    const announced = await afterAnnounceP;
    expect(announced.type).toBe('LOBBY_LIST');
    expect(announced.rooms.map((r: any) => r.roomCode)).toEqual(['4TEST1']);

    const afterCloseP = nextJson(viewer);
    host.close();
    const pruned = await afterCloseP;
    expect(pruned.type).toBe('LOBBY_LIST');
    expect(pruned.rooms).toEqual([]);

    viewer.close();
  });

  it('supports HOST_OPEN -> GUEST_JOIN -> TO_HOST -> TO_GUEST -> BROADCAST -> KICK_GUEST', async () => {
    srv = createGameServer({ port: 0, keepaliveMs: 0 });
    const { port } = await srv.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const host = await openWs(wsUrl);
    const readyP = nextJson(host);
    host.send(JSON.stringify({ type: 'HOST_OPEN', roomCode: '2ROOM9' }));
    const ready = await readyP;
    expect(ready.type).toBe('HOST_READY');

    const guest = await openWs(wsUrl);
    const gConnP = nextJson(guest);
    const helloP = nextJson(host);
    guest.send(JSON.stringify({ type: 'GUEST_JOIN', roomCode: '2ROOM9', guestName: '老王' }));
    const gConn = await gConnP;
    const hello = await helloP;
    expect(gConn.type).toBe('GUEST_CONNECTED');
    expect(hello.type).toBe('FROM_GUEST');
    expect(hello.peerId).toBe(gConn.peerId);
    expect(hello.payload.type).toBe('JOIN_HELLO');
    expect(hello.payload.name).toBe('老王');

    const toHostP = nextJson(host);
    guest.send(JSON.stringify({ type: 'TO_HOST', roomCode: '2ROOM9', payload: { type: 'CLAIM_SEAT', seat: 1, name: '老王' } }));
    expect((await toHostP).payload.type).toBe('CLAIM_SEAT');

    const toGuestP = nextJson(guest);
    host.send(
      JSON.stringify({
        type: 'TO_GUEST',
        roomCode: '2ROOM9',
        targetPeerId: gConn.peerId,
        payload: { type: 'LOBBY_SYNC', lobby: { roomCode: '2ROOM9' } },
      })
    );
    expect((await toGuestP).payload.type).toBe('LOBBY_SYNC');

    const bcastP = nextJson(guest);
    host.send(JSON.stringify({ type: 'BROADCAST', roomCode: '2ROOM9', payload: { type: 'GAME_STATE_SYNC', state: { turn: 1 } } }));
    expect((await bcastP).payload.state.turn).toBe(1);

    const kickP = nextJson(guest);
    host.send(JSON.stringify({ type: 'KICK_GUEST', roomCode: '2ROOM9', targetPeerId: gConn.peerId }));
    expect((await kickP).type).toBe('DISCONNECTED');

    host.close();
    guest.close();
  });

  it('keeps room alive during host grace period and reattaches guests on hostToken reconnect', async () => {
    srv = createGameServer({ port: 0, keepaliveMs: 0, hostGraceMs: 5000 });
    const { port } = await srv.start();
    const wsUrl = `ws://127.0.0.1:${port}/ws`;

    const host1 = await openWs(wsUrl);
    const ready1P = nextJson(host1);
    host1.send(JSON.stringify({ type: 'HOST_OPEN', roomCode: '2RECON', hostToken: 'secret-tok-1' }));
    await ready1P;

    const guest = await openWs(wsUrl);
    const gConnP = nextJson(guest);
    const helloP = nextJson(host1);
    guest.send(JSON.stringify({ type: 'GUEST_JOIN', roomCode: '2RECON', guestName: '小明', clientToken: 'guest-tok-9' }));
    const gConn = await gConnP;
    const hello = await helloP;
    expect(hello.payload.clientToken).toBe('guest-tok-9');

    // Host drops unexpectedly -> guest gets HOST_OFFLINE (not permanently disconnected!)
    const offlineP = nextJson(guest);
    host1.close();
    const offlineMsg = await offlineP;
    expect(offlineMsg.type).toBe('HOST_OFFLINE');

    // Host reconnects with matching hostToken -> reattaches guest & sends HOST_BACK
    const host2 = await openWs(wsUrl);
    const ready2P = nextJson(host2);
    const backP = nextJson(guest);
    host2.send(JSON.stringify({ type: 'HOST_OPEN', roomCode: '2RECON', hostToken: 'secret-tok-1' }));
    const ready2 = await ready2P;
    expect(ready2.type).toBe('HOST_READY');
    expect(ready2.reattachedGuests).toContain(gConn.peerId);
    expect((await backP).type).toBe('HOST_BACK');

    host2.close();
    guest.close();
  });

  it('supports POST /api/saves, GET /api/saves list, GET /api/saves/:code and 404 on missing code', async () => {
    const tmpSaves = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-saves-'));
    try {
      srv = createGameServer({ port: 0, keepaliveMs: 0, savesDir: tmpSaves });
      const { port } = await srv.start();
      const base = `http://127.0.0.1:${port}`;

      // Missing code -> 404
      const missRes = await fetch(`${base}/api/saves/S2NONE`);
      expect(missRes.status).toBe(404);

      // Create save
      const postRes = await fetch(`${base}/api/saves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameMode: '2p',
          roomName: '摸鱼局',
          hostName: '房主A',
          state: { turn: 5, marker: 'ok' },
        }),
      });
      expect(postRes.status).toBe(200);
      const created = (await postRes.json()) as { ok: boolean; code: string; turn: number };
      expect(created.ok).toBe(true);
      expect(created.code).toMatch(/^S2/);
      expect(created.turn).toBe(5);

      // Fetch by code
      const getRes = await fetch(`${base}/api/saves/${created.code}`);
      expect(getRes.status).toBe(200);
      const loaded = (await getRes.json()) as { ok: boolean; save: { code: string; state: { marker: string } } };
      expect(loaded.save.code).toBe(created.code);
      expect(loaded.save.state.marker).toBe('ok');

      // List
      const listRes = await fetch(`${base}/api/saves`);
      const list = (await listRes.json()) as { ok: boolean; saves: Array<{ code: string }> };
      expect(list.saves.some((x) => x.code === created.code)).toBe(true);
    } finally {
      fs.rmSync(tmpSaves, { recursive: true, force: true });
    }
  });

  it('persists live snapshot for 1h, slides TTL, promotes returning guest first, then reattaches original host', async () => {
    const tmpSaves = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-live-'));
    try {
      srv = createGameServer({ port: 0, keepaliveMs: 0, savesDir: tmpSaves, hostGraceMs: 60 * 60 * 1000 });
      const { port } = await srv.start();
      const base = `http://127.0.0.1:${port}`;
      const wsUrl = `ws://127.0.0.1:${port}/ws`;

      const host1 = await openWs(wsUrl);
      const r1P = nextJson(host1);
      host1.send(JSON.stringify({ type: 'HOST_OPEN', roomCode: '2ASYNC', hostToken: 'ht-1', clientToken: 'tok-host', hostName: '房主A' }));
      await r1P;

      const guest1 = await openWs(wsUrl);
      const g1ConnP = nextJson(guest1);
      const helloP = nextJson(host1);
      guest1.send(JSON.stringify({ type: 'GUEST_JOIN', roomCode: '2ASYNC', guestName: '访客B', clientToken: 'tok-guest' }));
      await g1ConnP;
      await helloP;

      host1.send(
        JSON.stringify({
          type: 'SYNC_SNAPSHOT',
          roomCode: '2ASYNC',
          lobby: {
            roomCode: '2ASYNC',
            started: true,
            slots: [
              { seat: 0, kind: 'human', name: '房主A', connected: true },
              { seat: 1, kind: 'human', name: '访客B', connected: true },
            ],
          },
          gameState: { turn: 3, currentSeat: 1 },
          seatTokens: { '0': 'tok-host', '1': 'tok-guest' },
        })
      );
      await new Promise((r) => setTimeout(r, 40));

      // Verify _live_ file exists and does NOT pollute GET /api/saves
      expect(fs.existsSync(path.join(tmpSaves, '_live_2ASYNC.json'))).toBe(true);
      const savesList = (await (await fetch(`${base}/api/saves`)).json()) as { saves: Array<{ code: string }> };
      expect(savesList.saves).toEqual([]);

      // Both players close tabs without HOST_CLOSE
      guest1.close();
      await new Promise((r) => setTimeout(r, 30));
      host1.close();
      await new Promise((r) => setTimeout(r, 40));

      const statusRes = (await (await fetch(`${base}/api/rooms/2ASYNC/status`)).json()) as {
        alive: boolean;
        hostOnline: boolean;
        started: boolean;
        remainingSeconds: number;
      };
      expect(statusRes.alive).toBe(true);
      expect(statusRes.hostOnline).toBe(false);
      expect(statusRes.started).toBe(true);
      expect(statusRes.remainingSeconds).toBeGreaterThan(3500);

      // Guest returns FIRST -> promoted to host with exact seat=1 & snapshot
      const guest2 = await openWs(wsUrl);
      const promoP = nextJson(guest2);
      guest2.send(
        JSON.stringify({
          type: 'REJOIN_ROOM',
          roomCode: '2ASYNC',
          nickname: '访客B',
          clientToken: 'tok-guest',
          preferredSeat: 1,
        })
      );
      const promo = await promoP;
      expect(promo.type).toBe('REJOIN_AS_HOST');
      expect(promo.yourSeat).toBe(1);
      expect(promo.snapshot.gameState.turn).toBe(3);

      // Returning guest plays a move and refreshes snapshot (turn 3 -> 4)
      guest2.send(
        JSON.stringify({
          type: 'SYNC_SNAPSHOT',
          roomCode: '2ASYNC',
          lobby: promo.snapshot.lobby,
          gameState: { turn: 4, currentSeat: 0 },
          seatTokens: promo.snapshot.seatTokens,
        })
      );
      await new Promise((r) => setTimeout(r, 30));

      // Original host returns SECOND -> joins as guest under promoted host
      const host2 = await openWs(wsUrl);
      const h2ConnP = nextJson(host2);
      const h2HelloP = nextJson(guest2);
      host2.send(
        JSON.stringify({
          type: 'REJOIN_ROOM',
          roomCode: '2ASYNC',
          nickname: '房主A',
          clientToken: 'tok-host',
          preferredSeat: 0,
        })
      );
      const h2Conn = await h2ConnP;
      const h2Hello = await h2HelloP;
      expect(h2Conn.type).toBe('GUEST_CONNECTED');
      expect(h2Hello.type).toBe('FROM_GUEST');
      expect(h2Hello.payload.type).toBe('JOIN_HELLO');
      expect(h2Hello.payload.clientToken).toBe('tok-host');

      // Explicit HOST_CLOSE deletes live file & status becomes alive: false
      guest2.send(JSON.stringify({ type: 'HOST_CLOSE', roomCode: '2ASYNC' }));
      await new Promise((r) => setTimeout(r, 40));
      expect(fs.existsSync(path.join(tmpSaves, '_live_2ASYNC.json'))).toBe(false);
      const goneStatus = (await (await fetch(`${base}/api/rooms/2ASYNC/status`)).json()) as { alive: boolean };
      expect(goneStatus.alive).toBe(false);

      host2.close();
      guest2.close();
    } finally {
      fs.rmSync(tmpSaves, { recursive: true, force: true });
    }
  });

  it('promotes online guest immediately when host drops mid-game and restores live room after server restart', async () => {
    const tmpSaves = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-restart-'));
    try {
      srv = createGameServer({ port: 0, keepaliveMs: 0, savesDir: tmpSaves, hostGraceMs: 60 * 60 * 1000 });
      const { port } = await srv.start();
      const wsUrl = `ws://127.0.0.1:${port}/ws`;

      const host = await openWs(wsUrl);
      const readyP = nextJson(host);
      host.send(JSON.stringify({ type: 'HOST_OPEN', roomCode: '4LIVE1', hostToken: 'ht-r' }));
      await readyP;

      const guest = await openWs(wsUrl);
      const gConnP = nextJson(guest);
      const gHelloP = nextJson(host);
      guest.send(JSON.stringify({ type: 'GUEST_JOIN', roomCode: '4LIVE1', guestName: '队友C', clientToken: 'tok-c' }));
      await gConnP;
      await gHelloP;

      host.send(
        JSON.stringify({
          type: 'SYNC_SNAPSHOT',
          roomCode: '4LIVE1',
          lobby: { roomCode: '4LIVE1', started: true, slots: [{ seat: 0, kind: 'human', name: 'H', connected: true }, { seat: 2, kind: 'human', name: '队友C', connected: true }] },
          gameState: { turn: 7, currentSeat: 2 },
          seatTokens: { '0': 'tok-h', '2': 'tok-c' },
        })
      );
      await new Promise((r) => setTimeout(r, 30));

      // Host closes unexpectedly while guest is online -> guest gets PROMOTED_TO_HOST immediately!
      const promotedP = nextJson(guest);
      host.close();
      const promoted = await promotedP;
      expect(promoted.type).toBe('PROMOTED_TO_HOST');
      expect(promoted.yourSeat).toBe(2);
      expect(promoted.snapshot.gameState.turn).toBe(7);

      // Simulate full Linux server restart
      guest.close();
      await srv.close();
      srv = createGameServer({ port: 0, keepaliveMs: 0, savesDir: tmpSaves, hostGraceMs: 60 * 60 * 1000 });
      const restarted = await srv.start();
      const status = (await (await fetch(`http://127.0.0.1:${restarted.port}/api/rooms/4LIVE1/status`)).json()) as {
        alive: boolean;
        started: boolean;
      };
      expect(status.alive).toBe(true);
      expect(status.started).toBe(true);

      const clientAfter = await openWs(`ws://127.0.0.1:${restarted.port}/ws`);
      const rejoinP = nextJson(clientAfter);
      clientAfter.send(JSON.stringify({ type: 'REJOIN_ROOM', roomCode: '4LIVE1', nickname: '队友C', clientToken: 'tok-c' }));
      const rejoined = await rejoinP;
      expect(rejoined.type).toBe('REJOIN_AS_HOST');
      expect(rejoined.snapshot.gameState.turn).toBe(7);
      clientAfter.close();
    } finally {
      fs.rmSync(tmpSaves, { recursive: true, force: true });
    }
  });

  it('exposes anonymous Web Push VAPID key, filters sender/targets, disguises copy, and hides _vapid_keys.json', async () => {
    const tmpSaves = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-push-'));
    const sentCalls: Array<{ endpoint: string; payload: Record<string, any> }> = [];
    try {
      srv = createGameServer({
        port: 0,
        keepaliveMs: 0,
        savesDir: tmpSaves,
        sendPushNotification: async (sub: any, data: string) => {
          sentCalls.push({ endpoint: sub.endpoint, payload: JSON.parse(data) });
        },
      });
      const { port } = await srv.start();
      const base = `http://127.0.0.1:${port}`;

      // VAPID key generated and excluded from /api/saves
      const vk = (await (await fetch(`${base}/api/push/vapid-key`)).json()) as {
        ok: boolean;
        enabled: boolean;
        publicKey: string;
      };
      expect(vk.ok).toBe(true);
      expect(vk.enabled).toBe(true);
      expect(vk.publicKey.length).toBeGreaterThan(20);
      expect(fs.existsSync(path.join(tmpSaves, '_vapid_keys.json'))).toBe(true);
      const saves = (await (await fetch(`${base}/api/saves`)).json()) as { saves: unknown[] };
      expect(saves.saves).toEqual([]);

      // Subscribe player A (disguised: true) and player B (disguised: false)
      await fetch(`${base}/api/push/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: '2PUSH1',
          clientToken: 'tok-a',
          subscription: { endpoint: 'https://push.example/a', keys: { p256dh: 'x', auth: 'y' } },
          disguised: true,
        }),
      });
      await fetch(`${base}/api/push/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: '2PUSH1',
          clientToken: 'tok-b',
          subscription: { endpoint: 'https://push.example/b', keys: { p256dh: 'x', auth: 'y' } },
          disguised: false,
        }),
      });

      // Notify room on resume from tok-a -> only tok-b receives it (plain text because disguised=false)
      const n1 = (await (
        await fetch(`${base}/api/push/notify-room`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode: '2PUSH1', senderClientToken: 'tok-a', eventType: 'resume' }),
        })
      ).json()) as { sent: number };
      expect(n1.sent).toBe(1);
      expect(sentCalls[0].endpoint).toBe('https://push.example/b');
      expect(sentCalls[0].payload.title).toBe('对局已恢复');

      // Notify room on resume from tok-b -> only tok-a receives it (disguised office copy!)
      const n2 = (await (
        await fetch(`${base}/api/push/notify-room`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode: '2PUSH1', senderClientToken: 'tok-b', eventType: 'resume' }),
        })
      ).json()) as { sent: number };
      expect(n2.sent).toBe(1);
      expect(sentCalls[1].endpoint).toBe('https://push.example/a');
      expect(sentCalls[1].payload.title).toBe('日程状态更新');

      // Unsubscribe tok-a -> no longer notified
      await fetch(`${base}/api/push/unsubscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode: '2PUSH1', clientToken: 'tok-a' }),
      });
      const n3 = (await (
        await fetch(`${base}/api/push/notify-room`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode: '2PUSH1', senderClientToken: 'tok-b', eventType: 'pause' }),
        })
      ).json()) as { sent: number };
      expect(n3.sent).toBe(0);
    } finally {
      fs.rmSync(tmpSaves, { recursive: true, force: true });
    }
  });

  it('keeps paused matches alive past 1h hostGraceMs up to pausedGraceMs (3 days default) and across restart', async () => {
    const tmpSaves = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-paused-'));
    try {
      srv = createGameServer({
        port: 0,
        keepaliveMs: 0,
        savesDir: tmpSaves,
        hostGraceMs: 120,
        pausedGraceMs: 700,
      });
      const { port } = await srv.start();
      const base = `http://127.0.0.1:${port}`;
      const wsUrl = `ws://127.0.0.1:${port}/ws`;

      const host = await openWs(wsUrl);
      const readyP = nextJson(host);
      host.send(JSON.stringify({ type: 'HOST_OPEN', roomCode: '2PAUS1', hostToken: 'ht-p' }));
      await readyP;

      host.send(
        JSON.stringify({
          type: 'SYNC_SNAPSHOT',
          roomCode: '2PAUS1',
          lobby: { roomCode: '2PAUS1', started: true, slots: [] },
          gameState: { turn: 2, pausedBy: { seat: 0, name: '房主', pausedAt: Date.now() } },
          seatTokens: {},
        })
      );
      await new Promise((r) => setTimeout(r, 30));
      host.close();

      // Wait longer than hostGraceMs (120ms) -> still alive because paused!
      await new Promise((r) => setTimeout(r, 250));
      const st1 = (await (await fetch(`${base}/api/rooms/2PAUS1/status`)).json()) as {
        alive: boolean;
        paused: boolean;
      };
      expect(st1.alive).toBe(true);
      expect(st1.paused).toBe(true);

      // Restart server while paused -> still alive!
      await srv.close();
      srv = createGameServer({
        port: 0,
        keepaliveMs: 0,
        savesDir: tmpSaves,
        hostGraceMs: 120,
        pausedGraceMs: 700,
      });
      const restarted = await srv.start();
      const st2 = (await (await fetch(`http://127.0.0.1:${restarted.port}/api/rooms/2PAUS1/status`)).json()) as {
        alive: boolean;
        paused: boolean;
      };
      expect(st2.alive).toBe(true);
      expect(st2.paused).toBe(true);

      // After pausedGraceMs elapses -> automatically expired!
      await new Promise((r) => setTimeout(r, 600));
      const st3 = (await (await fetch(`http://127.0.0.1:${restarted.port}/api/rooms/2PAUS1/status`)).json()) as {
        alive: boolean;
      };
      expect(st3.alive).toBe(false);
    } finally {
      fs.rmSync(tmpSaves, { recursive: true, force: true });
    }
  });
});
