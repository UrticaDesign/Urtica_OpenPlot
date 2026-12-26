// core/thinDemo.js
// Testbilde av et tynnslip mellom kryssede polarisatorer, regnet ut av programmet selv (ingen foto, ingen kilder å
// klarere). Fasiten følger med: kornene med omriss i piksler.

import { createNoise } from './noise.js';
import { createRng } from './prng.js';
import { grains, interference, MINERALS, retardation, ROCKS } from './thinSection.js';

export function thinDemo(rock = 'gabbro', width = 840, height = 840, seed = 6) {
  const [W, H] = [width, height];
  const k = W / 200;
  const [rng, noise] = [createRng(seed), createNoise(seed)];
  const list = grains({ x: 0, y: 0, w: 200, h: (200 * H) / W }, ROCKS[rock], { size: 30, natural: 0.6, rng, noise, seed });
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  const owner = new Int32Array(W * H).fill(-1);
  // De nederste males først, så kornene øverst dekker dem
  [...list].reverse().forEach((g, back) => {
    const i = list.length - 1 - back;
    const ring = g.ring.map(([x, y]) => [x * k, y * k]);
    const ys = ring.map((q) => q[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(H - 1, Math.ceil(Math.max(...ys))); y++) {
      const hits = [];
      for (let a = 0; a < ring.length; a++) {
        const [P, Q] = [ring[a], ring[(a + 1) % ring.length]];
        if (P[1] > y + 0.5 !== Q[1] > y + 0.5) hits.push(P[0] + ((y + 0.5 - P[1]) * (Q[0] - P[0])) / (Q[1] - P[1]));
      }
      hits.sort((a, b) => a - b);
      for (let a = 0; a + 1 < hits.length; a += 2) for (let x = Math.max(0, Math.round(hits[a])); x < Math.min(W, Math.round(hits[a + 1])); x++) owner[y * W + x] = i;
    }
  });
  const colours = list.map((g) => {
    const m = MINERALS[g.mineral];
    if (!m.bire) return [14, 14, 16];
    const bright = 0.08 + 0.92 * Math.sin(2 * (g.axis + ((m.out ?? 0) * Math.PI) / 180)) ** 2;
    return interference(retardation(30, m.bire * g.tilt)).map((v) => 12 + 236 * v * bright);
  });
  owner.forEach((i, p) => {
    const [x, y] = [p % W, Math.floor(p / W)];
    const c = i < 0 ? [20, 20, 22] : colours[i];
    // Mørk kant mellom kornene, og litt ulikt lys
    const edge = (x && owner[p - 1] !== i) || (y >= 1 && owner[p - W] !== i) ? 0.55 : 1;
    const light = edge * (1 + 0.05 * noise.simplex2(x / 90, y / 90));
    for (let q = 0; q < 3; q++) data[p * 4 + q] = c[q] * light + rng.range(-5, 5);
  });
  return { data, width: W, height: H, truth: { owner, colours, grains: list.length } };
}
