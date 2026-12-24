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
    expect(hello.payload).toEqual({ type: 'JOIN_HELLO', name: '老王' });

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
});
