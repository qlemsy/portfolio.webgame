let ctx, master, on = true;

export function unlock() {
  if (ctx) { ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ctx = new A();
  master = ctx.createGain();
  master.gain.value = on ? 0.35 : 0;
  master.connect(ctx.destination);
}
export function setSound(v) {
  on = v;
  if (master) master.gain.setTargetAtTime(v ? 0.35 : 0, ctx.currentTime, 0.02);
}

function tone(type, from, to, dur, vol, delay = 0) {
  if (!ctx || !on) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq) {
  if (!ctx || !on) return;
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(master);
  s.start();
}

export const play = {
  step: () => noise(0.06, 0.18, 700),
  jump: () => tone('sine', 260, 520, 0.16, 0.3),
  land: () => noise(0.18, 0.7, 420),
  key: () => { noise(0.035, 0.5, 3800); tone('square', 190, 120, 0.03, 0.12); },
  cookie: n => { const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12][n % 6] / 12); tone('triangle', f, f, 0.14, 0.5); tone('triangle', f * 1.5, f * 1.5, 0.22, 0.45, 0.08); noise(0.09, 0.4, 2600); },
  bark: () => { tone('sawtooth', 620, 300, 0.11, 0.5); tone('square', 880, 420, 0.08, 0.16); },
  open: () => { tone('sine', 330, 440, 0.1, 0.3); tone('sine', 494, 660, 0.14, 0.3, 0.07); },
  bump: () => tone('sine', 170, 90, 0.12, 0.5),
  win: () => [0, 4, 7, 12, 16, 19].forEach((s, i) => tone('triangle', 392 * 2 ** (s / 12), 392 * 2 ** (s / 12), 0.3, 0.4, i * 0.09)),
};
