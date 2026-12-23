import { TILE, W, H, RADIUS, COLORS, MAPS, WEAPONS } from './shared/sim.js';

const ICONS = { health: ['#ff5d73', '+'], shield: ['#4cc9f0', '◈'], speed: ['#ffd166', '»'], smg: ['#80ed99', 'H'], shotgun: ['#ff9f1c', 'R'], rocket: ['#c77dff', 'D'], mine: ['#cbd5e1', 'L'] };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let particles = [], splats = [], feed = [], shake = 0, banner = null;

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, v = speed * (0.3 + Math.random());
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + Math.random() * 0.4, color, size: 2 + Math.random() * 3 });
    }
  }

  function effect(e) {
    if (e.t === 'hit') burst(e.x, e.y, COLORS[e.c], 6, 90);
    else if (e.t === 'die') {
      burst(e.x, e.y, COLORS[e.c], 30, 180);
      splats.push({ x: e.x, y: e.y, c: COLORS[e.c] });
      if (splats.length > 40) splats.shift();
      feed.push({ text: e.by ? `${e.by} ✸ ${e.who}` : `${e.who} se odpálil`, life: 4 });
    } else if (e.t === 'boom') { burst(e.x, e.y, '#ffb703', 36, 220); burst(e.x, e.y, '#fff', 10, 120); shake = 10; }
    else if (e.t === 'crate') burst(e.x, e.y, '#c08457', 14, 130);
    else if (e.t === 'spark') burst(e.x, e.y, '#fde68a', 3, 70);
    else if (e.t === 'pickup') burst(e.x, e.y, ICONS[e.k][0], 10, 80);
    else if (e.t === 'map') { splats = []; particles = []; banner = null; }
    else if (e.t === 'win') banner = e.who;
  }

  function rrect(x, y, w, h, r, fill) {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  }
  function circle(x, y, r, fill) {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  function text(str, x, y, size, color, align = 'center') {
    ctx.font = `700 ${size}px system-ui, sans-serif`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = '#000a'; ctx.strokeText(str, x, y);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }

  function critter(p, t) {
    const color = COLORS[p.c];
    const bob = p.mv ? Math.sin(t * 16 + p.id) * 1.8 : Math.sin(t * 3 + p.id) * 0.6;
    ctx.globalAlpha = p.safe ? 0.55 + 0.3 * Math.sin(t * 20) : 1;
    ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 12, 5, 0, 0, 7); ctx.fill();
    const y = p.y + bob;
    // nožky a tykadla
    circle(p.x - 6, p.y + 11 - Math.max(0, bob), 4, color);
    circle(p.x + 6, p.y + 11 - Math.max(0, -bob), 4, color);
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(p.x + s * 4, y - 10); ctx.quadraticCurveTo(p.x + s * 6, y - 18, p.x + s * 10, y - 18); ctx.stroke();
      circle(p.x + s * 10, y - 18, 2.5, color);
    }
    circle(p.x, y, RADIUS + 1, color);
    circle(p.x - 4, y - 5, 4, '#ffffff40');
    const dx = Math.cos(p.dir), dy = Math.sin(p.dir);
    for (const s of [-1, 1]) {
      const ex = p.x + dx * 4 - dy * s * 4.5, ey = y - 2 + dy * 3 + dx * s * 2;
      circle(ex, ey, 3.6, '#fff'); circle(ex + dx * 1.5, ey + dy * 1.5, 1.8, '#111');
    }
    ctx.save(); ctx.translate(p.x, y + 4); ctx.rotate(p.dir);
    const len = p.w === 'rocket' ? 16 : p.w === 'shotgun' ? 14 : 10;
    rrect(9, -3, len, p.w === 'rocket' ? 7 : 5, 2, '#20232f');
    ctx.restore();
    if (p.sh > 0) { ctx.strokeStyle = '#7dd3fc'; ctx.beginPath(); ctx.arc(p.x, y, RADIUS + 6, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
    rrect(p.x - 15, p.y - 27, 30, 4, 2, '#0009');
    rrect(p.x - 15, p.y - 27, 30 * p.hp / 100, 4, 2, p.hp > 40 ? '#80ed99' : '#ff5d73');
    text(p.name, p.x, p.y - 35, 11, '#fff');
  }

  function draw(s, meIds, dt, t, code) {
    ctx.save();
    if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake = Math.max(0, shake - dt * 30); }
    ctx.fillStyle = MAPS[s.map].floor; ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.fillStyle = '#ffffff08';
    for (let y = 0; y < H / TILE; y++) for (let x = y % 2; x < W / TILE; x += 2) ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    ctx.globalAlpha = 0.45;
    for (const q of splats) { circle(q.x, q.y, 13, q.c); circle(q.x + 11, q.y + 7, 5, q.c); circle(q.x - 12, q.y - 5, 4, q.c); }
    ctx.globalAlpha = 1;
    s.tiles.forEach((row, r) => [...row].forEach((tile, c) => {
      const x = c * TILE, y = r * TILE;
      if (tile === '#') { rrect(x, y, TILE, TILE, 5, '#1b1d2b'); rrect(x + 2, y + 1, TILE - 4, TILE - 7, 4, '#565b7a'); }
      else if (tile === 'x') {
        rrect(x + 1, y + 1, TILE - 2, TILE - 2, 4, '#7c4a27'); rrect(x + 4, y + 4, TILE - 8, TILE - 8, 2, '#c08457');
        ctx.strokeStyle = '#7c4a27'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 5, y + 5); ctx.lineTo(x + TILE - 5, y + TILE - 5); ctx.stroke();
      }
    }));
    for (const k of s.pickups) {
      const y = k.y + Math.sin(t * 4 + k.id) * 2, [color, icon] = ICONS[k.kind];
      circle(k.x, y, 14, color + '40'); rrect(k.x - 10, y - 10, 20, 20, 6, color);
      text(icon, k.x, y + 1, 14, '#fff');
    }
    for (const b of s.bullets) {
      if (b.w === 'mine') { circle(b.x, b.y, 7, '#20232f'); circle(b.x, b.y, 2.5, Math.sin(t * 10) > 0 ? '#ff5d73' : '#666'); }
      else if (b.w === 'rocket') { circle(b.x, b.y, 6, '#c77dff'); burst(b.x, b.y, '#ff9f1c', 1, 30); }
      else { circle(b.x, b.y, 5, '#fde68a55'); circle(b.x, b.y, 2.8, '#fff7cc'); }
    }
    for (const p of [...s.players].sort((a, b) => a.y - b.y)) {
      if (p.dead) continue;
      if (meIds.includes(p.id)) { ctx.strokeStyle = '#fff9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 17, 8, 0, 0, 7); ctx.stroke(); }
      critter(p, t);
    }
    particles = particles.filter((q) => (q.life -= dt) > 0);
    for (const q of particles) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.92; q.vy *= 0.92;
      ctx.globalAlpha = Math.min(1, q.life * 3); circle(q.x, q.y, q.size, q.color);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    const ranked = [...s.players].sort((a, b) => b.f - a.f);
    rrect(6, 6, 170, 12 + ranked.length * 18, 8, '#0008');
    ranked.forEach((p, i) => {
      text(p.name, 16, 21 + i * 18, 13, COLORS[p.c], 'left');
      text(String(p.f), 164, 21 + i * 18, 13, '#fff', 'right');
    });
    text(`${Math.floor(s.time / 60)}:${String(s.time % 60).padStart(2, '0')}`, W / 2, 18, 22, '#fff');
    if (code) text(`Kód místnosti: ${code}`, W / 2, 42, 14, '#ffd166');
    feed = feed.filter((f) => (f.life -= dt) > 0).slice(-5);
    feed.forEach((f, i) => text(f.text, W - 12, 20 + i * 18, 13, '#fff', 'right'));
    s.players.filter((p) => meIds.includes(p.id)).forEach((p, i) => {
      const label = `${p.name}: ${WEAPONS[p.w].name}${p.ammo < 0 ? '' : ` ${p.ammo}`}${p.dead ? ' · vracíš se…' : ''}`;
      text(label, i ? W - 12 : 12, H - 14, 15, COLORS[p.c], i ? 'right' : 'left');
    });
    if (s.over && banner !== null) {
      rrect(W / 2 - 220, H / 2 - 60, 440, 120, 18, '#000c');
      text(`Vyhrává ${banner}!`, W / 2, H / 2 - 12, 34, '#ffd166');
      text('Další kolo za chvíli…', W / 2, H / 2 + 30, 16, '#fff');
    }
  }

  return { draw, effect, reset: () => { particles = []; splats = []; feed = []; banner = null; } };
}
