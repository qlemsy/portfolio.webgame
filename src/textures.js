import * as THREE from 'three';
import { quiltExtent, PATCH } from './terrain.js';

export const C = {
  ink: '#1B1A4B', cobalt: '#3D5BE0', deep: '#2F49C4', mid: '#5B79F0', sky: '#8CA6FF', pale: '#D5DFFF',
  coral: '#FF9C8A', sun: '#FFCF3F', white: '#FFFFFF', red: '#E8433F',
};
const DISPLAY = 'Unbounded, "Arial Black", sans-serif', BODY = 'Onest, system-ui, sans-serif';

export function canvas(w, h, draw) {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d'), w, h);
  return el;
}
export function texture(el, aniso = 8) {
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

function rng(a) {
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function quiltTexture(size, paths, words) {
  const { u, v } = quiltExtent, k = size / (2 * u), h = Math.round(2 * v * k);
  const rand = rng(11);
  const el = canvas(size, h, g => {
    const S = PATCH * k, bases = [C.cobalt, C.deep, C.mid, C.cobalt, C.deep, C.sky];
    const motif = {
      dots(x, y, c) { g.fillStyle = c; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + (i + 0.5 + (j % 2) * 0.5) * S / 5, y + (j + 0.5) * S / 5, S * 0.032, 0, 7); g.fill(); } },
      stripes(x, y, c) { g.fillStyle = c; for (let i = 0; i < 6; i++) g.fillRect(x + i * S / 6, y, S / 14, S); },
      checks(x, y, c) { g.fillStyle = c; g.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { g.fillRect(x + i * S / 4, y, S / 8, S); g.fillRect(x, y + i * S / 4, S, S / 8); } g.globalAlpha = 1; },
      triangles(x, y, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + S, y); g.lineTo(x, y + S); g.fill(); },
      none() {},
    };
    const names = ['none', 'dots', 'none', 'checks', 'none', 'stripes', 'triangles'];
    const x0 = u * k - Math.ceil(u / PATCH) * S, y0 = v * k - Math.ceil(v / PATCH) * S;
    for (let y = y0, r = 0; y < h; y += S, r++) for (let x = x0, q = 0; x < size; x += S, q++) {
      const pick = rand();
      const wx = (x + S / 2) / k - u, wz = (y + S / 2) / k - v;
      const calm = words.some(w => Math.abs(wx - w[1]) < 8 && Math.abs(wz - w[2]) < 3.4);
      const base = calm ? [C.cobalt, C.deep][(q + r) % 2] : pick > 0.965 ? C.coral : bases[Math.floor(rand() * bases.length)];
      g.save(); g.beginPath(); g.rect(x, y, S + 1, S + 1); g.clip();
      g.fillStyle = base; g.fillRect(x, y, S + 1, S + 1);
      const over = base === C.sky ? C.pale : base === C.mid ? C.sky : base === C.coral ? '#FFC2B5' : base === C.deep ? C.cobalt : C.mid;
      const name = names[Math.floor(rand() * names.length)];
      motif[calm ? 'none' : name](x, y, over);
      g.restore();
    }
    g.fillStyle = 'rgba(20,22,90,.3)';
    for (let x = x0; x < size; x += S) g.fillRect(x - k * 0.05, 0, k * 0.1, h);
    for (let y = y0; y < h; y += S) g.fillRect(0, y - k * 0.05, size, k * 0.1);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = k * 0.06; g.setLineDash([k * 0.26, k * 0.2]);
    for (let x = x0; x < size; x += S) for (const o of [-0.22, 0.22]) { g.beginPath(); g.moveTo(x + o * k, 0); g.lineTo(x + o * k, h); g.stroke(); }
    for (let y = y0; y < h; y += S) for (const o of [-0.22, 0.22]) { g.beginPath(); g.moveTo(0, y + o * k); g.lineTo(size, y + o * k); g.stroke(); }

    const P = p => [(p[0] + u) * k, (p[1] + v) * k];
    g.lineCap = 'round';
    for (const [style, width] of [['rgba(20,22,90,.35)', 0.34], [C.sun, 0.24]]) {
      g.strokeStyle = style; g.lineWidth = width * k; g.setLineDash([0.75 * k, 0.6 * k]);
      const off = style === C.sun ? 0 : 0.07 * k;
      for (const [a, c, b] of paths) {
        const [ax, ay] = P(a), [cx, cy] = P(c), [bx, by] = P(b);
        g.beginPath(); g.moveTo(ax + off, ay + off); g.quadraticCurveTo(cx + off, cy + off, bx + off, by + off); g.stroke();
      }
    }
  });
  return texture(el, 16);
}

export function embroidery(text, color = C.sun) {
  const size = 150, pad = 40;
  const w = canvas(8, 8, g => { g.font = `800 ${size}px ${DISPLAY}`; }).getContext('2d').measureText(text).width;
  const W = Math.ceil(w + pad * 2), H = 240;
  const el = canvas(W, H, g => {
    g.font = `800 ${size}px ${DISPLAY}`; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(20,22,90,.35)'; g.fillText(text, pad + 5, H / 2 + 8);
    g.fillStyle = color; g.fillText(text, pad, H / 2);
    g.globalCompositeOperation = 'source-atop';
    g.strokeStyle = 'rgba(160,95,0,.34)'; g.lineWidth = 2.5;
    for (let x = -H; x < W + H; x += 9) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 70, H); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    for (let x = -H + 4; x < W + H; x += 9) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 70, H); g.stroke(); }
  });
  return { map: texture(el), ratio: W / H };
}

export const pillowTexture = (a, b) => texture(canvas(512, 512, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h);
  g.fillStyle = b; for (let i = 0; i < 8; i++) g.fillRect(i * 64 + 20, 0, 24, h);
}));

export const legendAtlas = chars => texture(canvas(1024, 1024, g => {
  g.fillStyle = '#F4F6FF'; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = C.ink; g.font = `650 62px ${BODY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...chars].forEach((c, i) => g.fillText(c.toUpperCase(), (i % 8 + 0.5) * 128, (Math.floor(i / 8) + 0.5) * 128 + 4));
}));

const CODE = [
  [['const ', 1], ['andy', 0], [' = {', 0]],
  [['  builds: ', 0], ["'websites, apps, tools'", 2], [',', 0]],
  [['  likes: ', 0], ["'clean interfaces'", 2], [',', 0]],
  [['  code: ', 0], ["'open source'", 2], [',', 0]],
  [['  fuel: ', 0], ["'cookies'", 2], [',', 0]],
  [['}', 0]],
  [['function ', 1], ['hire', 3], ['(idea) {', 0]],
  [['  const ', 1], ['plan = andy.', 0], ['sketch', 3], ['(idea)', 0]],
  [['  const ', 1], ['work = andy.', 0], ['build', 3], ['(plan)', 0]],
  [['  return ', 1], ['ship', 3], ['(work)', 0]],
  [['}', 0]],
  [['hire', 3], ['(', 0], ["'your idea'", 2], [')', 0]],
];
export function drawScreen(g, found, typed) {
  const w = g.canvas.width, h = g.canvas.height, tint = [C.white, C.coral, C.sun, C.sky];
  g.fillStyle = C.ink; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2C2B6B'; g.fillRect(0, 0, w, 74);
  [C.coral, C.sun, C.sky].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(44 + i * 38, 37, 12, 0, 7); g.fill(); });
  g.fillStyle = C.white; g.font = `600 30px ${BODY}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText('andy.js', 176, 39);
  g.textAlign = 'right'; g.fillText(found === 12 ? 'Shipped' : `${found} of 12 cookies`, w - 36, 39); g.textAlign = 'left';
  const lh = 45;
  CODE.slice(0, found).forEach((line, i) => {
    const y = 110 + i * lh;
    g.fillStyle = '#7C7BC0'; g.font = `500 30px ${BODY}`; g.fillText(i + 1, 34, y);
    let x = 96;
    for (const [t, c] of line) { g.fillStyle = tint[c]; g.font = `${c === 1 ? 700 : 550} 35px ${BODY}`; g.fillText(t, x, y); x += g.measureText(t).width; }
  });
  if (!found) {
    g.fillStyle = C.white; g.font = `800 58px ${DISPLAY}`; g.fillText('Cookies help', 60, 280); g.fillText('me work', 60, 356);
    g.fillStyle = C.sky; g.font = `550 36px ${BODY}`; g.fillText('Each one you find writes a line of code.', 60, 440);
  }
  g.fillStyle = '#2C2B6B'; g.fillRect(0, h - 78, w, 78);
  g.fillStyle = C.sun; g.font = `700 34px ${BODY}`; g.fillText('>', 36, h - 38);
  g.fillStyle = C.white; g.fillText(typed ? typed.slice(-34) + '|' : 'Run on the keys to type', 72, h - 38);
}

export function phoneScreen(name, handle) {
  return texture(canvas(640, 1280, (g, w, h) => {
    g.fillStyle = '#DDE5FF'; g.fillRect(0, 0, w, h);
    g.fillStyle = C.cobalt; g.fillRect(0, 0, w, 190);
    g.fillStyle = C.sun; g.beginPath(); g.arc(100, 118, 46, 0, 7); g.fill();
    g.fillStyle = C.ink; g.font = `800 44px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name[0], 100, 120);
    g.textAlign = 'left'; g.fillStyle = C.white; g.font = `800 40px ${DISPLAY}`; g.fillText(name, 170, 100);
    g.font = `550 30px ${BODY}`; g.fillText(handle, 170, 146);
    const bubble = (x, y, bw, lines, mine) => {
      const bh = lines.length * 50 + 44;
      g.fillStyle = mine ? C.cobalt : C.white; g.beginPath(); g.roundRect(x, y, bw, bh, [30, 30, mine ? 6 : 30, mine ? 30 : 6]); g.fill();
      g.fillStyle = mine ? C.white : C.ink; g.font = `600 38px ${BODY}`;
      lines.forEach((l, i) => g.fillText(l, x + 30, y + 48 + i * 50));
    };
    bubble(36, 250, 420, ['Hi, I am ' + name + '.'], false);
    bubble(36, 366, 520, ['Need a website, an app', 'or a small tool?'], false);
    bubble(36, 532, 500, ['Write to me here.'], false);
    bubble(236, 690, 368, ['On my way!'], true);
    g.fillStyle = C.sun; g.beginPath(); g.roundRect(36, h - 190, w - 72, 130, 34); g.fill();
    g.fillStyle = C.ink; g.font = `800 44px ${DISPLAY}`; g.textAlign = 'center'; g.fillText(handle, w / 2, h - 122);
  }));
}

function fit(g, text, max, size, weight, family) {
  do { g.font = `${weight} ${size}px ${family}`; size -= 2; } while (g.measureText(text).width > max && size > 12);
}
function wrap(g, text, max) {
  const out = []; let line = '';
  for (const word of text.split(/(?<=[\s\-_])/)) {
    if (line && g.measureText((line + word).trimEnd()).width > max) { out.push(line.trimEnd()); line = word; } else line += word;
  }
  return line ? [...out, line] : out;
}

export function boxLabel(p) {
  return texture(canvas(640, 400, (g, w, h) => {
    g.fillStyle = C.white; g.fillRect(0, 0, w, h);
    g.strokeStyle = C.cobalt; g.lineWidth = 10; g.strokeRect(20, 20, w - 40, h - 40);
    g.fillStyle = C.ink; g.textBaseline = 'middle';
    let size = 72, lines;
    do { g.font = `800 ${size}px ${DISPLAY}`; lines = wrap(g, p.name, w - 100); size -= 4; } while ((lines.length > 2 || lines.some(l => g.measureText(l).width > w - 100)) && size > 24);
    lines.forEach((l, i) => g.fillText(l, 50, 110 + i * (size + 18)));
    g.font = `600 36px ${BODY}`; g.fillStyle = C.cobalt;
    g.fillText([p.lang, p.stars ? `${p.stars} ${p.stars === 1 ? 'star' : 'stars'}` : ''].filter(Boolean).join(', ') || 'Open source', 50, h - 74);
  }));
}

export function tagFace(link) {
  return texture(canvas(512, 512, (g, w) => {
    g.fillStyle = link.color; g.fillRect(0, 0, w, w);
    g.strokeStyle = C.ink; g.globalAlpha = 0.25; g.lineWidth = 8; g.beginPath(); g.arc(256, 256, 224, 0, 7); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, link.label, 380, 92, 800, DISPLAY); g.fillText(link.label, 256, 238);
    fit(g, link.handle, 360, 48, 650, BODY); g.fillText(link.handle, 256, 326);
  }));
}

export function notePages(cfg) {
  return texture(canvas(1536, 1024, (g, w, h) => {
    g.fillStyle = C.white; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#C9D6FF'; g.lineWidth = 3;
    for (let y = 150; y < h; y += 74) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = C.ink; g.textBaseline = 'alphabetic';
    g.font = `800 130px ${DISPLAY}`; g.fillText(cfg.name, 70, 214);
    g.font = `650 50px ${BODY}`;
    const col = (text, x, y, max) => wrap(g, text, max).forEach((l, i) => g.fillText(l, x, y + i * 74));
    col(cfg.role + '.', 70, 358, 600);
    col(cfg.intro, 70, 506, 600);
    g.font = `800 64px ${DISPLAY}`; g.fillText('I can make', 850, 214);
    g.font = `650 54px ${BODY}`;
    cfg.help.forEach((t, i) => { g.fillStyle = [C.coral, C.sun, C.sky][i % 3]; g.fillRect(850, 316 + i * 148, 44, 44); g.fillStyle = C.ink; wrap(g, t, 540).forEach((l, j) => g.fillText(l, 920, 358 + i * 148 + j * 74)); });
  }));
}

export const ballTexture = () => texture(canvas(512, 256, (g, w, h) => {
  g.fillStyle = '#D8EE4B'; g.fillRect(0, 0, w, h);
  g.strokeStyle = C.white; g.lineWidth = 14; g.beginPath();
  for (let x = 0; x <= w; x += 4) g.lineTo(x, h / 2 + Math.sin(x / w * Math.PI * 4) * 62);
  g.stroke();
}));
