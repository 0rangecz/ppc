import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createGame, addPlayer, step, solidAt, MAPS, COLS, ROWS, FRAG_LIMIT } from '../public/shared/sim.js';
import { think } from '../public/shared/bot.js';
import { startServer } from '../server.js';

test('mapy mají správné rozměry a zdi kolem', () => {
  for (const m of MAPS) {
    assert.equal(m.rows.length, ROWS);
    for (const r of m.rows) assert.equal(r.length, COLS);
    assert.ok([m.rows[0], m.rows.at(-1)].every((r) => /^#+$/.test(r)));
    assert.ok(m.rows.every((r) => r.startsWith('#') && r.endsWith('#')));
  }
});

test('hráč neprojde zdí', () => {
  const g = createGame({ seed: 1 });
  const p = addPlayer(g, { name: 'a' });
  p.x = p.y = 48;
  p.input.mx = -1;
  for (let i = 0; i < 120; i++) step(g);
  assert.ok(!solidAt(g, p.x - 12, p.y));
});

test('zásahy zabijí a připíší frag', () => {
  const g = createGame({ seed: 1 });
  const a = addPlayer(g, { name: 'a' }), b = addPlayer(g, { name: 'b' });
  Object.assign(a, { x: 48, y: 48 });
  Object.assign(b, { x: 148, y: 48, safe: 0 });
  a.input.fire = true; a.input.aim = 0;
  for (let i = 0; i < 110 && !b.dead; i++) step(g);
  assert.ok(b.dead > 0);
  assert.equal(a.frags, 1);
});

test('boti odehrají zápas do konce na obou mapách', () => {
  for (let map = 0; map < MAPS.length; map++) {
    const g = createGame({ map, seed: 42 });
    for (let i = 0; i < 4; i++) addPlayer(g, { name: `Bot ${i}`, bot: true });
    let winner = null;
    for (let i = 0; i < 60 * 241 && !winner; i++) {
      for (const p of g.players.values()) think(g, p);
      step(g);
      winner = g.events.splice(0).find((e) => e.t === 'win');
    }
    assert.ok(winner);
    const top = Math.max(...[...g.players.values()].map((p) => p.frags));
    assert.ok(top >= 3 && top <= FRAG_LIMIT + 1, `nejvíc fragů: ${top}`);
  }
});

test('online: založení místnosti, připojení kódem, špatný kód', async () => {
  const server = await startServer(0);
  const open = (join) => new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:${server.port}`);
    const got = {};
    ws.on('open', () => ws.send(JSON.stringify({ t: 'join', ...join })));
    ws.on('message', (d) => {
      const m = JSON.parse(d);
      got[m.t] = m;
      if (m.t === 'error' || (got.joined && got.state)) resolve(got);
    });
  });
  try {
    const host = await open({ name: 'host', target: 4 });
    const guest = await open({ name: 'host2', code: host.joined.code });
    assert.equal(guest.joined.code, host.joined.code);
    assert.equal(guest.state.s.players.length, 4);
    assert.ok((await open({ code: 'ZZZ1' })).error);
    assert.equal((await fetch(`http://localhost:${server.port}/`)).status, 200);
    assert.equal((await fetch(`http://localhost:${server.port}/%2e%2e%2fserver.js`)).status, 404);
  } finally {
    await server.close();
  }
});

test('hráči se nerodí na sobě', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const g = createGame({ seed });
    const players = [0, 1, 2, 3].map((i) => addPlayer(g, { name: `p${i}` }));
    for (const a of players) for (const b of players)
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 60);
  }
});
