import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createGame, addPlayer, removePlayer, step, snapshot, emptyInput, DT, MAX_PLAYERS } from './public/shared/sim.js';
import { think } from './public/shared/bot.js';

const PUBLIC = fileURLToPath(new URL('./public', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' };
const MAX_ROOMS = 100;

export function startServer(port = Number(process.env.PORT) || 3000) {
  const rooms = new Map();

  const http = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
      if (!file.startsWith(PUBLIC + sep)) throw new Error('forbidden');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('Nenalezeno');
    }
  });

  const wss = new WebSocketServer({ server: http, maxPayload: 1024 });
  const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));

  function newCode() {
    let code;
    do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
    while (rooms.has(code));
    return code;
  }

  // boti doplňují místnost na zvolený počet hráčů
  function fillBots(room) {
    const players = [...room.game.players.values()];
    const bots = players.filter((p) => p.bot);
    const humans = players.length - bots.length;
    const want = Math.max(0, Math.min(MAX_PLAYERS, room.target) - humans);
    for (let i = bots.length; i > want; i--) removePlayer(room.game, bots[i - 1].id);
    for (let i = bots.length; i < want; i++) addPlayer(room.game, { name: `Bot ${i + 1}`, bot: true });
  }

  function joinRoom(ws, msg) {
    const name = String(msg.name ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 14) || 'Pidi';
    let room;
    if (msg.code) {
      room = rooms.get(String(msg.code).toUpperCase());
      if (!room) return send(ws, { t: 'error', text: 'Místnost neexistuje.' });
    } else {
      if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', text: 'Server je plný.' });
      const target = Math.max(0, Math.min(MAX_PLAYERS, msg.target | 0));
      room = { code: newCode(), game: createGame({ map: msg.map === 1 ? 1 : 0 }), clients: new Map(), target, tick: 0 };
    }
    const humans = room.clients.size;
    if (humans >= MAX_PLAYERS) return send(ws, { t: 'error', text: 'Místnost je plná.' });
    // uvolni místo po botovi
    if (room.game.players.size >= MAX_PLAYERS) {
      const bot = [...room.game.players.values()].find((p) => p.bot);
      removePlayer(room.game, bot.id);
    }
    const player = addPlayer(room.game, { name });
    rooms.set(room.code, room);
    room.clients.set(ws, player.id);
    ws.room = room;
    fillBots(room);
    send(ws, { t: 'joined', code: room.code, id: player.id });
  }

  wss.on('connection', (ws) => {
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'join' && !ws.room) return joinRoom(ws, msg);
      if (msg.t === 'input' && ws.room) {
        const p = ws.room.game.players.get(ws.room.clients.get(ws));
        if (!p) return;
        p.input = {
          ...emptyInput(),
          mx: Math.sign(msg.mx) || 0, my: Math.sign(msg.my) || 0, fire: msg.fire === true,
          aim: Number.isFinite(msg.aim) ? msg.aim : null,
        };
      }
    });
    ws.on('close', () => {
      const room = ws.room;
      if (!room) return;
      removePlayer(room.game, room.clients.get(ws));
      room.clients.delete(ws);
      if (!room.clients.size) rooms.delete(room.code);
      else fillBots(room);
    });
  });

  let last = performance.now(), acc = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    acc = Math.min(acc + (now - last) / 1000, 0.25);
    last = now;
    for (; acc >= DT; acc -= DT) {
      for (const room of rooms.values()) {
        for (const p of room.game.players.values()) if (p.bot) think(room.game, p);
        step(room.game);
        if (++room.tick % 2) continue;
        const msg = JSON.stringify({ t: 'state', s: snapshot(room.game), ev: room.game.events.splice(0) });
        for (const ws of room.clients.keys())
          if (ws.readyState === 1 && ws.bufferedAmount < 1e6) ws.send(msg);
      }
    }
  }, 1000 / 60);

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate();
      else { ws.alive = false; ws.ping(); }
    }
  }, 15000);

  const close = () => new Promise((done) => {
    clearInterval(loop); clearInterval(heartbeat);
    for (const ws of wss.clients) ws.terminate();
    wss.close(); http.close(done);
  });

  return new Promise((resolve) => http.listen(port, () => resolve({ port: http.address().port, close })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await startServer();
  console.log(`Pidibitka běží na http://localhost:${port}`);
}
