// Zvuky se syntetizují, žádné soubory nejsou potřeba.
let ac = null, muted = false;

export const unlock = () => { ac ??= new AudioContext(); ac.resume(); };
export const toggleMute = () => { muted = !muted; };

function tone(from, to, dur, type, vol) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + dur);
}

export function play(e) {
  if (!ac || muted) return;
  if (e.t === 'shot') {
    if (e.w === 'mine') tone(300, 200, 0.1, 'sine', 0.08);
    else tone(e.w === 'smg' ? 620 : 440, 90, e.w === 'shotgun' ? 0.18 : 0.09, 'square', 0.035);
  } else if (e.t === 'boom') tone(130, 25, 0.5, 'sawtooth', 0.18);
  else if (e.t === 'die') tone(700, 80, 0.35, 'triangle', 0.14);
  else if (e.t === 'hit') tone(220, 140, 0.05, 'triangle', 0.07);
  else if (e.t === 'pickup') tone(500, 1100, 0.14, 'sine', 0.1);
  else if (e.t === 'win') tone(330, 990, 0.8, 'triangle', 0.15);
}
