import { createGame, addPlayer, step, snapshot, emptyInput, DT } from './shared/sim.js';
import { think } from './shared/bot.js';
import { createRenderer } from './render.js';
import * as sound from './sound.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game'), renderer = createRenderer(canvas);
const keys = new Set();
const mouse = { x: 0, y: 0, down: false, active: false };
const touch = { mx: 0, my: 0, fire: false };
const isTouch = matchMedia('(pointer: coarse)').matches;
let session = null; // { local, game, humans } nebo { ws, id, code, state }

const P1 = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', fire: 'Space' };
const P2 = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', fire: 'Enter' };

function readKeys(maps) {
  const any = (k) => maps.some((m) => keys.has(m[k]));
  return { ...emptyInput(), mx: any('right') - any('left'), my: any('down') - any('up'), fire: any('fire') };
}

// vstup jediného hráče: klávesy, myš i dotyk
function soloInput(me) {
  const input = readKeys([P1, P2]);
  input.mx ||= touch.mx;
  input.my ||= touch.my;
  input.fire ||= touch.fire || mouse.down;
  if (mouse.active && me) input.aim = Math.atan2(mouse.y - me.y, mouse.x - me.x);
  return input;
}

function start(next) {
  session = next;
  renderer.reset();
  keys.clear();
  $('menu').hidden = true;
  $('touch').hidden = !isTouch;
}

function leave(error = '') {
  const old = session;
  session = null;
  old?.ws?.close();
  $('menu').hidden = false;
  $('touch').hidden = true;
  $('error').textContent = error;
}

const playerName = () => $('name').value.trim() || 'Pidi';

function playLocal(duo) {
  const game = createGame({ map: Number($('map').value) });
  const humans = [addPlayer(game, { name: playerName() })];
  if (duo) humans.push(addPlayer(game, { name: 'Hráč 2' }));
  for (let i = 1; game.players.size < Number($('count').value); i++) addPlayer(game, { name: `Bot ${i}`, bot: true });
  start({ local: true, game, humans });
}

function playOnline(code) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  $('error').textContent = 'Připojuji…';
  ws.onopen = () => ws.send(JSON.stringify({
    t: 'join', name: playerName(), code, map: Number($('map').value), target: Number($('count').value),
  }));
  let pending = null;
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.t === 'error') { ws.onclose = null; ws.close(); $('error').textContent = msg.text; }
    else if (msg.t === 'joined') { pending = { ws, id: msg.id, code: msg.code, state: null, sent: '' }; start(pending); }
    else if (msg.t === 'state' && session === pending && pending) {
      pending.prev = pending.state ?? msg.s;
      pending.state = msg.s;
      pending.at = performance.now();
      for (const e of msg.ev) { renderer.effect(e); sound.play(e); }
    }
  };
  ws.onclose = () => {
    if (session?.ws === ws) leave('Spojení se serverem bylo přerušeno.');
    else if (!session) $('error').textContent = 'Nepodařilo se připojit k serveru.';
  };
}

// plynulý pohyb mezi dvěma stavy ze serveru
function interpolate({ prev, state, at }) {
  const k = Math.min(1, (performance.now() - at) / (1000 / 30));
  const blend = (list, old) => {
    const before = new Map(old.map((o) => [o.id, o]));
    return list.map((o) => {
      const a = before.get(o.id);
      if (!a || Math.hypot(o.x - a.x, o.y - a.y) > 80) return o;
      return { ...o, x: a.x + (o.x - a.x) * k, y: a.y + (o.y - a.y) * k };
    });
  };
  return { ...state, players: blend(state.players, prev.players), bullets: blend(state.bullets, prev.bullets) };
}

let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (session?.local) {
    const { game, humans } = session;
    for (acc += dt; acc >= DT; acc -= DT) {
      if (humans.length === 1) humans[0].input = soloInput(humans[0]);
      else { humans[0].input = readKeys([P1]); humans[1].input = readKeys([P2]); }
      for (const p of game.players.values()) if (p.bot) think(game, p);
      step(game);
      for (const e of game.events.splice(0)) { renderer.effect(e); sound.play(e); }
    }
    renderer.draw(snapshot(game), humans.map((p) => p.id), dt, now / 1000);
  } else if (session?.state) {
    const view = interpolate(session);
    const { mx, my, fire, aim } = soloInput(view.players.find((p) => p.id === session.id));
    const msg = JSON.stringify({ t: 'input', mx, my, fire, aim: aim === null ? null : Math.round(aim * 50) / 50 });
    if (msg !== session.sent && session.ws.readyState === 1) { session.ws.send(msg); session.sent = msg; }
    renderer.draw(view, [session.id], dt, now / 1000, session.code);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && session) return leave();
  if (!session) return;
  if (e.code === 'KeyM') sound.toggleMute();
  if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Enter') e.preventDefault();
  if (e.code !== 'KeyM') mouse.active &&= !Object.values(P1).includes(e.code) || mouse.down;
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouse.down = false; });

const aimAt = (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * canvas.width / r.width;
  mouse.y = (e.clientY - r.top) * canvas.height / r.height;
  mouse.active = true;
};
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') aimAt(e); });
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { aimAt(e); mouse.down = true; } });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') mouse.down = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const stick = $('stick'), knob = stick.firstElementChild;
function moveStick(e) {
  const r = stick.getBoundingClientRect();
  const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
  const len = Math.hypot(x, y), k = Math.min(1, 40 / (len || 1));
  knob.style.transform = `translate(${x * k}px, ${y * k}px)`;
  touch.mx = len > 12 && Math.abs(x) > len * 0.38 ? Math.sign(x) : 0;
  touch.my = len > 12 && Math.abs(y) > len * 0.38 ? Math.sign(y) : 0;
}
const releaseStick = () => { touch.mx = touch.my = 0; knob.style.transform = ''; };
stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); moveStick(e); });
stick.addEventListener('pointermove', (e) => { if (stick.hasPointerCapture(e.pointerId)) moveStick(e); });
stick.addEventListener('pointerup', releaseStick);
stick.addEventListener('pointercancel', releaseStick);
for (const [type, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false], ['pointerleave', false]])
  $('fire').addEventListener(type, () => { touch.fire = on; });

$('solo').onclick = () => { sound.unlock(); playLocal(false); };
$('duo').onclick = () => { sound.unlock(); playLocal(true); };
$('host').onclick = () => { sound.unlock(); playOnline(''); };
$('join').onclick = () => {
  sound.unlock();
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) $('error').textContent = 'Zadej čtyřmístný kód.';
  else playOnline(code);
};
// hráč se nesmí „zaseknout“ na tlačítku z menu (mezerník by ho znovu stiskl)
for (const b of document.querySelectorAll('#menu button')) b.addEventListener('click', () => b.blur());
