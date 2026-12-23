import { COLS, ROWS, TILE, rand, solidAt } from './sim.js';

// Směr k dalšímu políčku na nejkratší cestě (BFS). Bedny jdou rozstřílet.
function nextStep(g, from, to) {
  const id = (x, y) => Math.floor(y / TILE) * COLS + Math.floor(x / TILE);
  const start = id(from.x, from.y), goal = id(to.x, to.y);
  if (start === goal) return to;
  const prev = new Int16Array(COLS * ROWS).fill(-1);
  prev[goal] = goal;
  const queue = [goal];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const n of [cur - 1, cur + 1, cur - COLS, cur + COLS]) {
      if (n < 0 || n >= prev.length || prev[n] !== -1) continue;
      if (g.tiles[Math.floor(n / COLS)][n % COLS] === '#') continue;
      prev[n] = cur;
      if (n === start) return { x: (cur % COLS + 0.5) * TILE, y: (Math.floor(cur / COLS) + 0.5) * TILE };
      queue.push(n);
    }
  }
  return to;
}

function clearShot(g, a, b) {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  for (let s = 0; s < d; s += 10)
    if (solidAt(g, a.x + (b.x - a.x) * s / d, a.y + (b.y - a.y) * s / d)) return false;
  return true;
}

const nearest = (from, list) => list.reduce((best, o) =>
  !best || Math.hypot(o.x - from.x, o.y - from.y) < Math.hypot(best.x - from.x, best.y - from.y) ? o : best, null);

export function think(g, me) {
  if (me.dead) return;
  const foe = nearest(me, [...g.players.values()].filter((p) => p !== me && !p.dead));
  const wanted = g.pickups.filter((k) => (k.kind === 'health' ? me.hp < 70 : me.weapon === 'pistol'));
  const loot = nearest(me, wanted);
  const dist = foe ? Math.hypot(foe.x - me.x, foe.y - me.y) : Infinity;
  const sees = foe && dist < 380 && clearShot(g, me, foe);
  const goal = loot && (!sees || me.hp < 50) ? loot : foe;
  const input = me.input;
  input.mx = 0; input.my = 0; input.fire = false; input.aim = null;
  if (!goal) return;

  const b = me.brain;
  b.strafe ??= 1;
  if (rand(g) < 0.015) b.strafe *= -1;

  if (sees) {
    if (rand(g) < 0.08 || b.err === undefined) b.err = (rand(g) - 0.5) * 0.3;
    input.aim = Math.atan2(foe.y - me.y, foe.x - me.x) + b.err;
    input.fire = true;
  }
  let dx, dy;
  if (sees && goal === foe && dist < 170) {
    dx = -(foe.y - me.y) * b.strafe; dy = (foe.x - me.x) * b.strafe;
  } else {
    const n = nextStep(g, me, goal);
    dx = n.x - me.x; dy = n.y - me.y;
    // bedna v cestě: rozstřílet
    const len = Math.hypot(dx, dy) || 1;
    if (!sees && solidAt(g, me.x + dx / len * 22, me.y + dy / len * 22)) {
      input.aim = Math.atan2(dy, dx);
      input.fire = me.weapon !== 'mine' && me.weapon !== 'rocket';
    }
  }
  input.mx = Math.abs(dx) > 3 ? Math.sign(dx) : 0;
  input.my = Math.abs(dy) > 3 ? Math.sign(dy) : 0;
}
