// core/noise.js
// Ren-JS 2D Simplex- og Perlin-støy med fBm, ridged og billow.
// Uavhengig av p5.js og DOM, så den kan kjøres i Web Worker.
// Alle grunnfunksjoner returnerer omtrent [-1, 1]; *01-variantene returnerer [0, 1].

import { mulberry32, hashSeed } from './prng.js';

const GRAD2 = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

function buildPermutation(seed) {
  const rand = mulberry32(hashSeed(seed, 7));
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  return perm;
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * createNoise(seed) -> {
 *   simplex2(x, y), perlin2(x, y),
 *   fbm2(x, y, opts), noise01(x, y, opts)
 * }
 * opts: { type: 'perlin'|'simplex'|'ridged'|'billow', octaves, persistence, lacunarity }
 */
export function createNoise(seed) {
  const perm = buildPermutation(seed >>> 0);

  function simplex2(xin, yin) {
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255;
    const jj = j & 255;

    let n0 = 0;
    let n1 = 0;
    let n2 = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) {
      const g = GRAD2[perm[ii + perm[jj]] & 7];
      t0 *= t0;
      n0 = t0 * t0 * (g[0] * x0 + g[1] * y0);
    }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) {
      const g = GRAD2[perm[ii + i1 + perm[jj + j1]] & 7];
      t1 *= t1;
      n1 = t1 * t1 * (g[0] * x1 + g[1] * y1);
    }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) {
      const g = GRAD2[perm[ii + 1 + perm[jj + 1]] & 7];
      t2 *= t2;
      n2 = t2 * t2 * (g[0] * x2 + g[1] * y2);
    }
    // Skaleres til omtrent [-1, 1]
    return 70 * (n0 + n1 + n2);
  }

  function grad(hash, x, y) {
    const g = GRAD2[hash & 7];
    return g[0] * x + g[1] * y;
  }

  function perlin2(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const X = xi & 255;
    const Y = yi & 255;
    const u = fade(xf);
    const v = fade(yf);
    const aa = perm[X + perm[Y]];
    const ab = perm[X + perm[Y + 1]];
    const ba = perm[X + 1 + perm[Y]];
    const bb = perm[X + 1 + perm[Y + 1]];
    const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
    const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
    // Perlin 2D har amplitude ca. ±0.7 – skaler opp til ca. ±1
    return Math.max(-1, Math.min(1, lerp(x1, x2, v) * 1.42));
  }

  /** Fraktal Brownsk bevegelse. Returnerer omtrent [-1, 1] (ridged/billow: [0, 1]). */
  function fbm2(x, y, opts = {}) {
    const type = opts.type || 'simplex';
    const octaves = Math.max(1, Math.round(opts.octaves ?? 1));
    const persistence = opts.persistence ?? 0.5;
    const lacunarity = opts.lacunarity ?? 2;
    const base = type === 'perlin' ? perlin2 : simplex2;

    let sum = 0;
    let amp = 1;
    let freq = 1;
    let norm = 0;
    let weight = 1;
    for (let o = 0; o < octaves; o++) {
      // Forskyv hver oktav litt så origo-artefakter ikke stables
      const n = base(x * freq + o * 31.7, y * freq - o * 17.3);
      if (type === 'ridged') {
        let r = 1 - Math.abs(n);
        r *= r;
        r *= weight;
        weight = Math.min(1, Math.max(0, r * 2));
        sum += r * amp;
      } else if (type === 'billow') {
        sum += Math.abs(n) * amp;
      } else {
        sum += n * amp;
      }
      norm += amp;
      amp *= persistence;
      freq *= lacunarity;
    }
    return sum / norm;
  }

  /** Samme som fbm2, men alltid normalisert til [0, 1]. */
  function noise01(x, y, opts = {}) {
    const type = opts.type || 'simplex';
    const v = fbm2(x, y, opts);
    if (type === 'ridged' || type === 'billow') return Math.max(0, Math.min(1, v));
    return Math.max(0, Math.min(1, v * 0.5 + 0.5));
  }

  return { simplex2, perlin2, fbm2, noise01 };
}
