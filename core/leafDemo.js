// core/leafDemo.js
// Testbilder av gjennomlyste blader, regnet ut av programmet selv (ingen foto, ingen kilder å klarere).
// Fasiten følger med: omrisset og nervene.

import { makeFern } from './ferns.js';
import { makeLeaf, placeLeaf } from './leafVeins.js';
import { createNoise } from './noise.js';
import { createRng } from './prng.js';

export const LEAF_DEMOS = {
  // Lyse nerver i et grønt blad mot hvit himmel
  green: { seed: 6, species: 'beech', blade: [112, 158, 62], vein: [196, 214, 140], back: [238, 241, 243], grain: 5, cell: 0.05 },
  // Høstblad med mørke nerver
  autumn: { seed: 11, species: 'maple', blade: [226, 158, 58], vein: [120, 62, 28], back: [244, 240, 232], grain: 6, cell: 0.06 },
  // Nærbilde: bladet fyller hele bildet
  close: { seed: 3, species: 'lime', blade: [96, 140, 58], vein: [182, 204, 120], back: [96, 140, 58], grain: 7, cell: 0.03, zoom: 2.3 },
  // Bregne lagt på hvitt papir
  fern: { seed: 5, fern: 'polypody', blade: [92, 140, 66], vein: [186, 208, 138], back: [240, 240, 236], grain: 5 },
};

/** Pikslene innenfor en lukket ring, rad for rad. */
export function fillMask(ring, W, H) {
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const xs = [];
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
      if (a[1] > y + 0.5 !== b[1] > y + 0.5) xs.push(a[0] + ((y + 0.5 - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x < Math.min(W, xs[i + 1] - 0.5); x++) out[y * W + x] = 1;
  }
  return out;
}

export function leafDemo(kind = 'green', width = 800, height = 1000) {
  const o = LEAF_DEMOS[kind] || LEAF_DEMOS.green;
  const [W, H] = [width, height];
  const rng = createRng(o.seed);
  const noise = createNoise(o.seed);
  const k = width / 800;
  const zoom = o.zoom ?? 1;
  const base = o.fern ? makeFern({ species: o.fern, level: 3, mm: 150, natural: 0.4, rng, noise }) : makeLeaf({ species: o.species, level: 4, cell: o.cell, gap: 0.05, rng, noise });
  const size = W * (o.fern ? 0.78 : o.species === 'maple' ? 0.68 : 0.95) * zoom;
  const leaf = placeLeaf(base, { at: [W * 0.5, H * 0.88 + (zoom - 1) * H * 0.35], dir: -Math.PI / 2 + 0.05, size });
  const light = new Float32Array(W * H);
  const draw = (lines, r0, r1, v) => {
    for (const pl of lines) pl.forEach((q, i) => {
      if (!i) return;
      const p = pl[i - 1];
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.8));
      const r = (r0 + (r1 - r0) * (i / pl.length)) * k * Math.sqrt(zoom);
      for (let s = 0; s <= n; s++) {
        const [x, y] = [p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n];
        for (let j = Math.max(0, Math.floor(y - r - 1)); j <= Math.min(H - 1, y + r + 1); j++)
          for (let l = Math.max(0, Math.floor(x - r - 1)); l <= Math.min(W - 1, x + r + 1); l++) {
            const c = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(l + 0.5 - x, j + 0.5 - y))) * v;
            if (c > light[j * W + l]) light[j * W + l] = c;
          }
      }
    });
  };
  draw(leaf.net, 0.6, 0.6, 0.38);
  draw(leaf.fine, 0.9, 0.7, 0.5);
  draw(leaf.side, 2, 0.9, 0.85);
  draw(leaf.main, 3.6, 1.2, 1);
  const data = new Uint8ClampedArray(W * H * 4);
  const blade = fillMask(leaf.rim, W, H);
  for (const ring of leaf.rims.slice(1)) fillMask(ring, W, H).forEach((on, i) => { if (on) blade[i] = 1; });
  if (o.fern) light.forEach((v, i) => { if (v > 0.5) blade[i] = 1; });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const on = blade[p] === 1;
      const g = rng.range(-o.grain, o.grain);
      const shade = 1 + 0.12 * noise.simplex2(x / 210, y / 210) + 0.05 * noise.simplex2(x / 40, y / 40);
      const v = on ? light[p] : 0;
      for (let c = 0; c < 3; c++) data[p * 4 + c] = (on ? o.blade[c] * shade * (1 - v) + o.vein[c] * v : o.back[c]) + g;
      data[p * 4 + 3] = 255;
    }
  return { id: `leaf-${kind}`, name: `leaf-${kind}`, data, width: W, height: H, truth: { rim: leaf.rim, main: leaf.main, side: leaf.side, fine: leaf.fine } };
}
