// core/cutDemo.js
// Testbilder av løk, rødkål og kongler, regnet ut av programmet selv (ingen foto, ingen kilder å klarere).
// Fasiten følger med: omrisset og linjene.

import { bulbCut } from './bulbCut.js';
import { makeCone } from './cones.js';
import { fillMask } from './leafDemo.js';
import { createNoise } from './noise.js';
import { createRng } from './prng.js';

export const CUT_DEMOS = {
  // Rødkål: lyse blader med mørk hud
  cabbage: { seed: 5, kind: 'cabbage', flesh: [214, 188, 214], line: [92, 34, 98], back: [240, 238, 232], grain: 7, width: 1.9 },
  // Rødløk på en mørk fjøl
  onion: { seed: 9, kind: 'onion', flesh: [236, 218, 228], line: [146, 52, 108], back: [66, 60, 56], grain: 6, width: 2.2 },
};
export const CONE_DEMOS = {
  // Furukongle på lyst papir
  pine: { seed: 4, species: 'pine', open: 0, tilt: 0, scale: [156, 108, 68], back: [236, 233, 226], grain: 7 },
  // Åpen kongle sett rett på stilken
  below: { seed: 8, species: 'pine', open: 0.4, tilt: 1, scale: [142, 96, 60], back: [205, 212, 208], grain: 8 },
};

/** Hvor mye hver piksel dekkes av strekene, 0–1. */
export function strokes(lines, W, H, r) {
  const out = new Float32Array(W * H);
  for (const pl of lines) for (let i = 1; i < pl.length; i++) {
    const [p, q] = [pl[i - 1], pl[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.8));
    for (let s = 0; s <= n; s++) {
      const [x, y] = [p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n];
      for (let j = Math.max(0, Math.floor(y - r - 1)); j <= Math.min(H - 1, y + r + 1); j++)
        for (let l = Math.max(0, Math.floor(x - r - 1)); l <= Math.min(W - 1, x + r + 1); l++) {
          const c = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(l + 0.5 - x, j + 0.5 - y)));
          if (c > out[j * W + l]) out[j * W + l] = c;
        }
    }
  }
  return out;
}

export function paint(id, o, W, H, colorAt, truth) {
  const rng = createRng(o.seed + 50);
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    const g = rng.range(-o.grain, o.grain);
    const c = colorAt(p, x, y);
    for (let k = 0; k < 3; k++) data[p * 4 + k] = c[k] + g;
    data[p * 4 + 3] = 255;
  }
  return { id, name: id, data, width: W, height: H, truth };
}

export function cutDemo(kind = 'cabbage', width = 900, height = 900) {
  const o = CUT_DEMOS[kind] || CUT_DEMOS.cabbage;
  const [W, H] = [width, height];
  const noise = createNoise(o.seed);
  const cut = bulbCut({ kind: o.kind, center: [W / 2, H / 2], radius: W * 0.41, layers: o.kind === 'cabbage' ? 0.75 : 1, level: 2, folds: 0.8, rng: createRng(o.seed), noise });
  // Kålhodet er åpent i kanten på toppen, så omrisset er alle bladene til sammen
  const body = new Uint8Array(W * H);
  for (const [ring] of o.kind === 'cabbage' ? cut.bands.map((b) => [b[0].slice(0, Math.floor(b[0].length / 2))]) : [[cut.rim[0]]]) fillMask(ring, W, H).forEach((v, i) => { if (v) body[i] = 1; });
  for (const ring of cut.core) fillMask(ring, W, H).forEach((v, i) => { if (v) body[i] = 1; });
  const lines = [...cut.rim, ...cut.lines];
  const ink = strokes([...lines, ...cut.core], W, H, o.width * (W / 900));
  return paint(`cut-${kind}`, o, W, H, (p, x, y) => {
    const v = ink[p];
    const shade = 1 + 0.07 * noise.simplex2(x / 180, y / 180);
    const under = body[p] ? o.flesh : o.back;
    return under.map((c, k) => (c * (1 - v) + o.line[k] * v) * (body[p] || v > 0.5 ? shade : 1));
  }, { lines, rim: cut.rim, core: cut.core });
}

export function coneDemo(kind = 'pine', width = 800, height = 1000) {
  const o = CONE_DEMOS[kind] || CONE_DEMOS.pine;
  const [W, H] = [width, height];
  const noise = createNoise(o.seed);
  const cone = makeCone({ species: o.species, size: 100, open: o.open, tilt: o.tilt, level: 1, rng: createRng(o.seed) });
  const [x0, y0, x1, y1] = cone.box;
  const k = Math.min((W * 0.84) / (x1 - x0), (H * 0.84) / (y1 - y0));
  const at = ([x, y]) => [W / 2 + (x - (x0 + x1) / 2) * k, H / 2 + (y - (y0 + y1) / 2) * k];
  const tone = new Float32Array(W * H);
  // Bakerst først, så skjellene foran dekker dem bak. Hvert skjell er lysest i tuppen.
  for (const s of [...cone.scales].reverse()) {
    const ring = s.ring.map(at);
    const ys = ring.map((q) => q[1]);
    const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
    const own = 0.92 + 0.16 * ((s.k * 0.618) % 1);
    fillMask(ring, W, H).forEach((v, i) => {
      if (v) tone[i] = own * (o.tilt > 0.5 ? 1 : 1.12 - 0.3 * ((Math.floor(i / W) - lo) / (hi - lo)));
    });
  }
  const lines = cone.lines.map((pl) => pl.map(at));
  const ink = strokes([...lines, ...cone.stem.map((pl) => pl.map(at))], W, H, 2.2 * (W / 800));
  return paint(`cone-${kind}`, o, W, H, (p, x, y) => {
    const v = ink[p] * 0.85;
    const t = tone[p] * (1 + 0.08 * noise.simplex2(x / 25, y / 25));
    return (tone[p] ? o.scale.map((c) => c * t) : o.back).map((c, i) => c * (1 - v) + [46, 28, 18][i] * v);
  }, { lines });
}
