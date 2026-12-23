// Herní simulace. Běží na serveru (online) i v prohlížeči (offline režimy).
export const TILE = 32, COLS = 30, ROWS = 20;
export const W = COLS * TILE, H = ROWS * TILE;
export const DT = 1 / 60;
export const RADIUS = 12;
export const MAX_PLAYERS = 8;
export const FRAG_LIMIT = 15;
export const MATCH_TIME = 240;
export const COLORS = ['#ff5d73', '#4cc9f0', '#ffd166', '#80ed99', '#c77dff', '#ff9f1c', '#f1f5f9', '#f472b6'];

export const WEAPONS = {
  pistol:  { name: 'Prskavka',    cd: 0.32, speed: 520, dmg: 20, ammo: Infinity, pellets: 1, spread: 0.02, life: 1.1 },
  smg:     { name: 'Hrachomet',   cd: 0.09, speed: 600, dmg: 11, ammo: 50, pellets: 1, spread: 0.11, life: 0.9 },
  shotgun: { name: 'Rozprašovač', cd: 0.75, speed: 520, dmg: 14, ammo: 10, pellets: 6, spread: 0.30, life: 0.42 },
  rocket:  { name: 'Dělobuch',    cd: 1.0,  speed: 330, dmg: 70, ammo: 5,  pellets: 1, spread: 0,    life: 2.0, blast: 70 },
  mine:    { name: 'Lepík',       cd: 0.6,  speed: 0,   dmg: 80, ammo: 4,  pellets: 1, spread: 0,    life: 30,  blast: 62 },
};

const PICKUP_KINDS = ['smg', 'shotgun', 'rocket', 'mine', 'health', 'shield', 'speed'];

// # zeď, x bedna (rozstřílitelná), . volno
export const MAPS = [
  { name: 'Dvorek', floor: '#2f4a3a', rows: [
    '##############################',
    '#............................#',
    '#.xx.....x..........x.....xx.#',
    '#.x..####....xx....####....x.#',
    '#....#......................x#',
    '#....#...x....##....x...#....#',
    '#...........x.##.x......#....#',
    '#..x....##..........##.......#',
    '#..xx.....................xx.#',
    '######....x...####...x...#####',
    '#....................x.......#',
    '#..x......................xx.#',
    '#..x....##..........##....x..#',
    '#....#......x.##.x...........#',
    '#....#...x....##....x...#....#',
    '#x......................#....#',
    '#.x..####....xx....####....x.#',
    '#.xx.....x..........x.....xx.#',
    '#............................#',
    '##############################',
  ] },
  { name: 'Sklad', floor: '#3b3550', rows: [
    '##############################',
    '#............................#',
    '#.##.xx.##.xx....xx.##.xx.##.#',
    '#.##....##..........##....##.#',
    '#......................x.....#',
    '#xx..######..xxxx..######..xx#',
    '#..........x......x..........#',
    '#.##.....................##..#',
    '#.##..x....##....##....x.##..#',
    '#.....x....#......#....x.....#',
    '#.....x....#......#....x.....#',
    '#.##..x....##....##....x.##..#',
    '#.##.....................##..#',
    '#..........x......x..........#',
    '#xx..######..xxxx..######..xx#',
    '#.....x......................#',
    '#.##....##..........##....##.#',
    '#.##.xx.##.xx....xx.##.xx.##.#',
    '#............................#',
    '##############################',
  ] },
];

export const emptyInput = () => ({ mx: 0, my: 0, fire: false, aim: null });

export function createGame({ map = 0, seed = Date.now() } = {}) {
  const g = {
    map, tiles: [], crates: new Map(), players: new Map(), bullets: [], pickups: [],
    events: [], time: MATCH_TIME, over: 0, nextId: 1, seed: seed >>> 0 || 1, pickupTimer: 2,
  };
  loadMap(g, map);
  return g;
}

function loadMap(g, index) {
  g.map = index % MAPS.length;
  g.tiles = MAPS[g.map].rows.map((r) => r.split(''));
  g.crates = new Map();
  g.bullets = [];
  g.pickups = [];
  g.time = MATCH_TIME;
  g.over = 0;
}

export function rand(g) {
  let s = g.seed;
  s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
  g.seed = s;
  return s / 4294967296;
}

export const tileAt = (g, x, y) => g.tiles[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? '#';
export const solidAt = (g, x, y) => tileAt(g, x, y) !== '.';

function blocked(g, x, y, r) {
  return solidAt(g, x - r, y - r) || solidAt(g, x + r, y - r) ||
         solidAt(g, x - r, y + r) || solidAt(g, x + r, y + r);
}

function freeSpot(g) {
  let best = null, bestDist = -1;
  for (let i = 0; i < 40; i++) {
    const x = (1 + Math.floor(rand(g) * (COLS - 2)) + 0.5) * TILE;
    const y = (1 + Math.floor(rand(g) * (ROWS - 2)) + 0.5) * TILE;
    if (solidAt(g, x, y)) continue;
    let d = 9999;
    for (const p of g.players.values()) if (!p.dead) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
    if (d > bestDist) { best = { x, y }; bestDist = d; }
    if (d > 260) break;
  }
  return best ?? { x: 1.5 * TILE, y: 1.5 * TILE };
}

function spawn(g, p) {
  const s = freeSpot(g);
  Object.assign(p, { x: s.x, y: s.y, hp: 100, shield: 0, speedT: 0, dead: 0, weapon: 'pistol', ammo: Infinity, cd: 0.2, safe: 1.5 });
}

export function addPlayer(g, { name, bot = false }) {
  if (g.players.size >= MAX_PLAYERS) return null;
  const used = new Set([...g.players.values()].map((p) => p.color));
  const color = COLORS.findIndex((_, i) => !used.has(i));
  const p = { id: g.nextId++, name, bot, color, frags: 0, deaths: 0, dir: 0, moving: false, input: emptyInput(), brain: {} };
  spawn(g, p);
  g.players.set(p.id, p);
  return p;
}

export const removePlayer = (g, id) => g.players.delete(id);

function restart(g) {
  loadMap(g, g.map + 1);
  for (const p of g.players.values()) { p.frags = 0; p.deaths = 0; p.dead = 1; }
  for (const p of g.players.values()) spawn(g, p);
  g.events.push({ t: 'map' });
}

function damage(g, p, dmg, ownerId) {
  if (p.dead || p.safe > 0 || g.over) return;
  if (p.shield > 0) {
    const soak = Math.min(p.shield, dmg);
    p.shield -= soak; dmg -= soak;
  }
  p.hp -= dmg;
  g.events.push({ t: 'hit', x: p.x, y: p.y, c: p.color });
  if (p.hp > 0) return;
  p.hp = 0; p.dead = 2.5; p.deaths++;
  const killer = g.players.get(ownerId);
  if (killer && killer !== p) killer.frags++;
  else p.frags--;
  g.events.push({ t: 'die', x: p.x, y: p.y, c: p.color, who: p.name, by: killer && killer !== p ? killer.name : null });
  if (killer && killer.frags >= FRAG_LIMIT) endMatch(g);
}

function endMatch(g) {
  if (g.over) return;
  g.over = 6;
  const top = [...g.players.values()].sort((a, b) => b.frags - a.frags)[0];
  g.events.push({ t: 'win', who: top?.name ?? '' });
}

function breakCrate(g, x, y) {
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  if (g.tiles[r]?.[c] !== 'x') return;
  g.tiles[r][c] = '.';
  g.crates.set(r * COLS + c, 20);
  g.events.push({ t: 'crate', x: (c + 0.5) * TILE, y: (r + 0.5) * TILE });
}

function explode(g, b) {
  const R = WEAPONS[b.w].blast;
  g.events.push({ t: 'boom', x: b.x, y: b.y, r: R });
  for (const p of g.players.values()) {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < R + RADIUS) damage(g, p, Math.round(WEAPONS[b.w].dmg * (1 - 0.5 * Math.min(1, d / R))), b.owner);
  }
  for (let dx = -R; dx <= R; dx += TILE / 2)
    for (let dy = -R; dy <= R; dy += TILE / 2)
      if (dx * dx + dy * dy <= R * R) breakCrate(g, b.x + dx, b.y + dy);
}

function fire(g, p) {
  const w = WEAPONS[p.weapon];
  p.cd = w.cd;
  p.safe = 0;
  for (let i = 0; i < w.pellets; i++) {
    const a = p.dir + (rand(g) - 0.5) * w.spread * 2;
    g.bullets.push({
      id: g.nextId++, w: p.weapon, owner: p.id, x: p.x, y: p.y,
      vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed,
      life: w.life, arm: p.weapon === 'mine' ? 0.9 : 0,
    });
  }
  g.events.push({ t: 'shot', x: p.x, y: p.y, w: p.weapon });
  if (--p.ammo <= 0) { p.weapon = 'pistol'; p.ammo = Infinity; }
}

function move(g, p, dx, dy) {
  if (!blocked(g, p.x + dx, p.y, RADIUS)) p.x += dx;
  else if (!dy) slide(g, p, 'y', dx, 0);
  if (!blocked(g, p.x, p.y + dy, RADIUS)) p.y += dy;
  else if (!dx) slide(g, p, 'x', 0, dy);
}

// pomůže projít rohem, když hráč vrazí do hrany dlaždice
function slide(g, p, axis, dx, dy) {
  const centre = (Math.floor(p[axis] / TILE) + 0.5) * TILE;
  const off = centre - p[axis];
  if (Math.abs(off) < 0.5) return;
  const probe = { x: p.x + dx, y: p.y + dy, [axis]: centre };
  if (!blocked(g, probe.x, probe.y, RADIUS)) p[axis] += Math.sign(off) * Math.min(Math.abs(off), 2);
}

function updatePlayer(g, p) {
  if (p.dead) {
    p.dead -= DT;
    if (p.dead <= 0) spawn(g, p);
    return;
  }
  const { mx, my, aim } = p.input;
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) {
    const sp = (p.speedT > 0 ? 210 : 150) * DT / len;
    move(g, p, mx * sp, my * sp);
  }
  if (aim !== null) p.dir = aim;
  else if (len > 0) p.dir = Math.atan2(my, mx);
  p.cd = Math.max(0, p.cd - DT);
  p.safe = Math.max(0, p.safe - DT);
  p.speedT = Math.max(0, p.speedT - DT);
  if (p.input.fire && p.cd <= 0) fire(g, p);
}

function updateBullet(g, b) {
  b.life -= DT;
  if (b.w === 'mine') {
    b.arm -= DT;
    if (b.arm <= 0) for (const p of g.players.values())
      if (!p.dead && Math.hypot(p.x - b.x, p.y - b.y) < RADIUS + 12) { explode(g, b); return false; }
    if (b.life <= 0) { explode(g, b); return false; }
    return true;
  }
  const w = WEAPONS[b.w];
  // po menších krocích, aby rychlá střela nic nepřeskočila
  for (let i = 0; i < 2; i++) {
    b.x += b.vx * DT / 2; b.y += b.vy * DT / 2;
    for (const p of g.players.values()) {
      if (p.dead || p.id === b.owner || Math.hypot(p.x - b.x, p.y - b.y) > RADIUS + 3) continue;
      if (w.blast) explode(g, b); else damage(g, p, w.dmg, b.owner);
      return false;
    }
    if (solidAt(g, b.x, b.y)) {
      if (w.blast) explode(g, b);
      else { breakCrate(g, b.x, b.y); g.events.push({ t: 'spark', x: b.x, y: b.y }); }
      return false;
    }
  }
  if (b.life > 0) return true;
  if (w.blast) explode(g, b);
  return false;
}

function updatePickups(g) {
  g.pickupTimer -= DT;
  if (g.pickupTimer <= 0 && g.pickups.length < 6) {
    const s = freeSpot(g);
    g.pickups.push({ id: g.nextId++, kind: PICKUP_KINDS[Math.floor(rand(g) * PICKUP_KINDS.length)], x: s.x, y: s.y });
    g.pickupTimer = 4;
  }
  g.pickups = g.pickups.filter((k) => {
    for (const p of g.players.values()) {
      if (p.dead || Math.hypot(p.x - k.x, p.y - k.y) > RADIUS + 11) continue;
      if (k.kind === 'health') p.hp = Math.min(100, p.hp + 50);
      else if (k.kind === 'shield') p.shield = 50;
      else if (k.kind === 'speed') p.speedT = 8;
      else { p.weapon = k.kind; p.ammo = WEAPONS[k.kind].ammo; }
      g.events.push({ t: 'pickup', x: k.x, y: k.y, k: k.kind });
      return false;
    }
    return true;
  });
}

export function step(g) {
  if (g.over) {
    g.over -= DT;
    if (g.over <= 0) restart(g);
    return;
  }
  g.time -= DT;
  if (g.time <= 0) { g.time = 0; endMatch(g); return; }
  for (const p of g.players.values()) updatePlayer(g, p);
  g.bullets = g.bullets.filter((b) => updateBullet(g, b));
  updatePickups(g);
  for (const [key, t] of g.crates) {
    const left = t - DT;
    const c = key % COLS, r = Math.floor(key / COLS);
    const occupied = [...g.players.values()].some((p) =>
      Math.abs(p.x - (c + 0.5) * TILE) < TILE && Math.abs(p.y - (r + 0.5) * TILE) < TILE);
    if (left <= 0 && !occupied) { g.tiles[r][c] = 'x'; g.crates.delete(key); }
    else g.crates.set(key, left);
  }
}

const r1 = (n) => Math.round(n * 10) / 10;

export function snapshot(g) {
  return {
    map: g.map, time: Math.ceil(g.time), over: g.over > 0,
    tiles: g.tiles.map((r) => r.join('')),
    players: [...g.players.values()].map((p) => ({
      id: p.id, name: p.name, c: p.color, x: r1(p.x), y: r1(p.y), dir: Math.round(p.dir * 100) / 100,
      hp: p.hp, sh: p.shield, fast: p.speedT > 0, dead: p.dead > 0, safe: p.safe > 0, mv: p.moving,
      w: p.weapon, ammo: Number.isFinite(p.ammo) ? p.ammo : -1, f: p.frags, d: p.deaths,
    })),
    bullets: g.bullets.map((b) => ({ id: b.id, w: b.w, x: r1(b.x), y: r1(b.y) })),
    pickups: g.pickups.map((k) => ({ id: k.id, kind: k.kind, x: k.x, y: k.y })),
  };
}
