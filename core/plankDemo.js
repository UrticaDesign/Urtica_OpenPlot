// core/plankDemo.js
// Testbilder av planker, regnet ut av programmet selv (ingen foto, ingen kilder å klarere).
// age(x, y) er fasiten: hvor mange årringer det er fra margen til punktet. Heltallene er årsgrensene.

import { createRng } from './prng.js';
import { createNoise } from './noise.js';

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const PLANK_DEMOS = {
  // Katedralmønster med to kvister
  cathedral: { seed: 5, ring: 0.036, depth: 0.05, slope: 0.62, wave: 0.02, contrast: 1, light: 0.15, noise: 0.05, knots: [[0.3, 0.36, 0.05], [0.72, 0.7, 0.035]], early: [228, 192, 142], late: [150, 92, 50] },
  // Stående årringer
  quarter: { seed: 8, ring: 0.034, depth: 0, slope: 0, wave: 0.03, contrast: 0.7, light: 0.2, noise: 0.06, knots: [], early: [206, 172, 124], late: [140, 100, 62] },
  // Lys bjørk: svake grenser, korn og skjevt lys
  faint: { seed: 13, ring: 0.05, depth: 0.08, slope: 0.4, wave: 0.03, contrast: 0.3, light: 0.4, noise: 0.07, knots: [[0.6, 0.45, 0.03]], early: [232, 212, 178], late: [150, 116, 78] },
};

/** Lager et testbilde: { data, width, height, truth: { age(x, y), inKnot(x, y) } }, der x og y er piksler. */
export function plankDemo(kind = 'cathedral', width = 700, height = 1000) {
  const o = PLANK_DEMOS[kind] || PLANK_DEMOS.cathedral;
  const rng = createRng(o.seed);
  const noise = createNoise(o.seed);
  const W = width;
  const knots = o.knots.map(([x, y, r]) => ({ x: x * width, y: y * height, r: r * W }));
  const LONG = 1.5; // kvister er avlange på langs av planken
  const at = (k, x, y) => Math.hypot(x - k.x, (y - k.y) / LONG) / k.r;
  const inKnot = (x, y) => knots.some((k) => at(k, x, y) < 1.15);
  const age = (x, y) => {
    // Fibrene går rundt kvisten, som vann rundt en stein
    let s = x;
    for (const k of knots) {
      const q = Math.max(1, at(k, x, y));
      s -= (x - k.x) / (q * q);
    }
    s += o.wave * W * noise.simplex2(y / height * 1.6, 3 + (s / W) * 0.6);
    if (!o.slope) return s / (o.ring * W);
    const d = o.depth * W + o.slope * (height - y) * 0.6 + o.wave * W * noise.simplex2(9, (y / height) * 3);
    return Math.hypot(s - W * 0.48, d) / (o.ring * W);
  };
  const lightAng = rng.range(0, Math.PI * 2);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = age(x + 0.5, y + 0.5);
      const f = a - Math.floor(a);
      let late = smooth(0.35, 0.86, f) * (1 - smooth(0.94, 1, f)) * o.contrast;
      let shade = 1;
      for (const k of knots) {
        const q = at(k, x, y);
        if (q < 1) {
          const g = q * k.r * 0.16;
          late = 0.75 + 0.35 * smooth(0.4, 0.9, g - Math.floor(g));
          shade = 0.82;
        }
      }
      const u = (x / width - 0.5) * Math.cos(lightAng) + (y / height - 0.5) * Math.sin(lightAng);
      // Fiberkorn: støy som er strukket på langs
      const grain = noise.simplex2(x * 0.35, y * 0.02) * 0.5 + rng.range(-1, 1) * 0.6;
      const gain = shade * (1 + o.light * u + o.noise * grain);
      const p = (y * width + x) * 4;
      for (let n = 0; n < 3; n++) data[p + n] = (o.early[n] + (o.late[n] - o.early[n]) * late) * gain;
      data[p + 3] = 255;
    }
  }
  return { id: `plank-${kind}`, name: `plank-${kind}`, data, width, height, truth: { age, inKnot } };
}
