// core/seedDemo.js
// Testbilder av vinterstander mot lys himmel, regnet ut av programmet selv (ingen foto, ingen kilder å klarere).
// Fasiten følger med: stenglene og de lukkede formene.

import { fillMask } from './leafDemo.js';
import { createNoise } from './noise.js';
import { createRng } from './prng.js';
import { seedHead } from './seedHeads.js';

export const SEED_DEMOS = {
  umbel: { seed: 4, plants: [['umbel', 0.5, 0.74, 0.04]], ink: [66, 52, 42], back: [226, 230, 236], grain: 4 },
  poppy: { seed: 7, plants: [['poppy', 0.3, 0.7, -0.1], ['poppy', 0.55, 0.92, 0.05], ['poppy', 0.75, 0.6, 0.12]], ink: [84, 66, 48], back: [236, 232, 224], grain: 5 },
  mist: { seed: 12, plants: [['thistle', 0.4, 0.9, 0], ['oat', 0.7, 0.75, 0.15]], ink: [112, 106, 104], back: [198, 200, 202], grain: 6 },
};

export function seedDemo(kind = 'umbel', width = 800, height = 1000) {
  const o = SEED_DEMOS[kind] || SEED_DEMOS.umbel;
  const [W, H] = [width, height];
  const rng = createRng(o.seed);
  const noise = createNoise(o.seed);
  const k = width / 800;
  const ink = new Float32Array(W * H);
  const lines = [];
  const shapes = [];
  for (const [species, x, h, lean] of o.plants) {
    const one = seedHead(species, { at: [W * x, H + 6], height: H * h, lean, level: 2, head: species === 'umbel' ? 1 : 1.25, rng });
    one.lines.forEach((pl, i) => {
      lines.push(pl);
      const r = (i === 0 ? 3 : 1.3) * k;
      for (let j = 1; j < pl.length; j++) {
        const [p, q] = [pl[j - 1], pl[j]];
        const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.8));
        for (let s = 0; s <= n; s++) {
          const [cx, cy] = [p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n];
          for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(H - 1, cy + r + 1); y++)
            for (let z = Math.max(0, Math.floor(cx - r - 1)); z <= Math.min(W - 1, cx + r + 1); z++) ink[y * W + z] = Math.max(ink[y * W + z], Math.min(1, r + 0.5 - Math.hypot(z + 0.5 - cx, y + 0.5 - cy)));
        }
      }
    });
    for (const ring of one.shapes) {
      shapes.push(ring);
      const m = fillMask(ring, W, H);
      for (let i = 0; i < m.length; i++) if (m[i]) ink[i] = 1;
    }
  }
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const g = rng.range(-o.grain, o.grain);
      const sky = 1 + 0.03 * noise.simplex2(x / 260, y / 260) - 0.06 * (y / H);
      for (let c = 0; c < 3; c++) data[p * 4 + c] = o.back[c] * sky * (1 - ink[p]) + o.ink[c] * ink[p] + g;
      data[p * 4 + 3] = 255;
    }
  return { id: `seed-${kind}`, name: `seed-${kind}`, data, width: W, height: H, truth: { lines, shapes } };
}
