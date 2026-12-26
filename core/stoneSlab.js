// core/stoneSlab.js
// En steinplate rundt fossiler: ujevn kant, sprekker og korn. DOM-fri.

import { createNoise } from './noise.js';
import { createRng } from './prng.js';
import { cutAway } from './woodDetails.js';

/** Platen er litt større enn fossilene, og aldri veldig smal. things: [{ ring, box: [x0, y0, x1, y1] }] */
export function stoneAround(b, things, seed, level) {
  const c = things.reduce((m, { box }) => [Math.min(m[0], box[0]), Math.min(m[1], box[1]), Math.max(m[2], box[2]), Math.max(m[3], box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  const [mw, mh] = [(c[2] - c[0]) * 1.17, (c[3] - c[1]) * 1.17];
  const w = Math.min(b.w, Math.max(mw + 6, mh * 0.6));
  const h = Math.min(b.h, Math.max(mh + 6, mw * 0.6));
  return slab({ x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h }, things, seed, level);
}

/** Steinplaten: en ujevn kant, sprekker og korn rundt knoklene. */
function slab(b, holes, seed, level) {
  const rng = createRng(seed);
  const noise = createNoise(seed);
  const at = (t) => {
    const a = t * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = 1 / (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (1 / 7);
    const rough = 0.955 + 0.03 * noise.simplex2(c * 2.4, s * 2.4) + 0.012 * noise.simplex2(c * 11, s * 11);
    return [b.x + b.w / 2 + (b.w / 2) * c * k * rough, b.y + b.h / 2 + (b.h / 2) * s * k * rough];
  };
  const rim = Array.from({ length: 241 }, (_, i) => at((i % 240) / 240));
  const lines = [];
  if (level > 1) {
    for (let i = 0; i < 4; i++) {
      // Sprekker som starter i kanten og vandrer innover
      const from = at(rng.random());
      let a = Math.atan2(b.y + b.h / 2 - from[1], b.x + b.w / 2 - from[0]) + rng.range(-0.5, 0.5);
      const crack = [from];
      const steps = Math.round(rng.range(10, 24));
      for (let k = 0; k < steps; k++) {
        a += rng.range(-0.45, 0.45);
        const far = Math.min(b.w, b.h) * 0.022;
        crack.push([crack[k][0] + Math.cos(a) * far, crack[k][1] + Math.sin(a) * far]);
      }
      lines.push(crack);
    }
    const step = level > 2 ? 2.4 : 3.2;
    for (let y = b.y + step; y < b.y + b.h; y += step) for (let x = b.x + step; x < b.x + b.w; x += step) {
      const [u, v, l] = [x + rng.range(-0.5, 0.5) * step, y + rng.range(-0.5, 0.5) * step, rng.range(0.3, 1.5)];
      const c = Math.hypot((u - b.x - b.w / 2) / (b.w / 2), (v - b.y - b.h / 2) / (b.h / 2));
      const edge = Math.max(Math.abs(u - b.x - b.w / 2) / (b.w / 2), Math.abs(v - b.y - b.h / 2) / (b.h / 2));
      if (edge < 0.9 && c < 1.24 && noise.simplex2(u * 0.02, v * 0.02) > -0.35) lines.push([[u, v], [u + l, v + rng.range(-0.25, 0.25)]]);
    }
  }
  return [rim, ...cutAway(lines, holes, 0.25)];
}
