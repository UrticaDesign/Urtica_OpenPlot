// core/naturalDemo.js
// Testbilder av stein og vann, regnet ut av programmet selv (ingen foto, ingen kilder å klarere). Fasiten følger med.

import { paint, strokes } from './cutDemo.js';
import { fillMask } from './leafDemo.js';
import { createNoise } from './noise.js';
import { createRng } from './prng.js';
import { layered, marble, pebbles } from './rock.js';
import { drops, reflection } from './water.js';

export const NATURAL_DEMOS = {
  gneiss: { seed: 7, light: [206, 198, 186], dark: [78, 74, 74], grain: 12, draw: (b, o) => layered(b, { band: 11, angle: 0.25, fold: 0.7, level: 2, ...o }), shapes: 'dark' },
  marble: { seed: 5, light: [232, 230, 226], dark: [112, 114, 120], grain: 5, cloud: 0.01, draw: (b, o) => marble(b, { size: 48, width: 4.5, angle: 0.8, level: 2, ...o }), shapes: 'inVeins' },
  pebbles: { seed: 5, light: [72, 66, 60], dark: [168, 162, 152], grain: 9, draw: (b, o) => pebbles(b, { size: 34, marked: 0, level: 2, ...o }), shapes: 'light' },
  drops: { seed: 9, light: [96, 122, 138], dark: [186, 204, 212], grain: 5, draw: (b, o) => drops(b, { count: 3, wave: 13, level: 2, ...o }), shapes: 'rings' },
  posts: { seed: 5, light: [178, 194, 202], dark: [54, 58, 60], grain: 6, draw: (b, o) => reflection(b, { what: 'trees', wave: 16, rough: 0.25, level: 2, ...o }), shapes: 'rings' },
};

/** Testbilde: { data, width, height, truth: { lines, rings } }, der tallene er piksler. */
export function naturalDemo(kind = 'gneiss', width = 840, height = 840) {
  const o = NATURAL_DEMOS[kind] || NATURAL_DEMOS.gneiss;
  const [W, H] = [width, height];
  const k = W / 200;
  const noise = createNoise(o.seed);
  const got = o.draw({ x: 0, y: 0, w: 200, h: (200 * H) / W }, { rng: createRng(o.seed), noise });
  const big = (list) => list.map((pl) => pl.map(([x, y]) => [x * k, y * k]));
  const lines = big([...got.main, ...(got.veins ?? [])]);
  const sets = got[o.shapes].map(big);
  const on = new Uint8Array(W * H);
  // Hull i et felt slår av igjen det som er fylt
  for (const rings of sets) {
    const own = new Uint8Array(W * H);
    for (const r of rings) fillMask(r, W, H).forEach((v, i) => { if (v) own[i] ^= 1; });
    own.forEach((v, i) => { if (v) on[i] = 1; });
  }
  const thin = kind === 'marble' ? strokes(big([...got.main, ...got.fine]), W, H, 1.1 * (W / 840)) : null;
  return paint(`natural-${kind}`, o, W, H, (p, x, y) => {
    const v = Math.max(on[p], thin ? thin[p] * 0.75 : 0);
    const shade = 1 + 0.08 * noise.simplex2(x / 200, y / 200) + (o.cloud ?? 0.03) * noise.simplex2(x / 12, y / 12);
    return o.light.map((c, i) => (c * (1 - v) + o.dark[i] * v) * shade);
  }, { lines, rings: sets });
}
