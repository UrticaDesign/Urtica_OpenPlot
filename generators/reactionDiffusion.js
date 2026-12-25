// generators/reactionDiffusion.js
// Reaksjon–diffusjon (Kategori 6 #4): Gray–Scott-simulering av to stoffer på et rutenett. Når
// mønsteret (korall, celledeling, labyrint, flekker, ormer, fingeravtrykk) har satt seg, trekker
// Marching Squares skarpe, lukkede konturer ut av B-feltet.

import { isolines } from '../core/marchingSquares.js';
import { chaikin, simplify, length } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';

const PRESETS = {
  coral: [0.0545, 0.062],
  mitosis: [0.0367, 0.0649],
  maze: [0.029, 0.057],
  spots: [0.03, 0.062],
  stripes: [0.022, 0.051],
  worms: [0.078, 0.061],
  fingerprints: [0.037, 0.06],
};
const presets = Object.fromEntries(Object.entries(PRESETS).map(([k, [f, kk]]) => [k, { feedRate: f, killRate: kk }]));

export const meta = {
  id: 'reactionDiffusion',
  name: 'Reaksjon–diffusjon (Turing-mønstre)',
  category: 'Organisk vekst',
  presets,
  params: [
    { key: 'preset', label: 'Mønster', type: 'select', options: Object.keys(PRESETS), labels: { coral: 'Korall', mitosis: 'Celledeling', maze: 'Labyrint', spots: 'Flekker', stripes: 'Striper', worms: 'Ormer', fingerprints: 'Fingeravtrykk' }, default: 'coral', preset: true },
    { key: 'feedRate', label: 'Tilførsel (feed)', type: 'range', min: 0.01, max: 0.09, step: 0.0005, default: 0.0545 },
    { key: 'killRate', label: 'Fjerning (kill)', type: 'range', min: 0.03, max: 0.075, step: 0.0005, default: 0.062 },
    { key: 'gridWidth', label: 'Rutenett (celler i bredden)', type: 'range', min: 60, max: 260, step: 5, default: 140 },
    { key: 'iterations', label: 'Iterasjoner', type: 'range', min: 300, max: 8000, step: 100, default: 3000 },
    { key: 'seedPattern', label: 'Start', type: 'select', options: ['center-circle', 'random-spots', 'ring', 'line', 'noise'], labels: { 'center-circle': 'Sirkel i midten', 'random-spots': 'Tilfeldige flekker', ring: 'Ring', line: 'Linje', noise: 'Støy' }, default: 'random-spots' },
    { key: 'contourLevels', label: 'Antall konturer', type: 'range', min: 1, max: 6, step: 1, default: 2 },
    { key: 'thresholdMin', label: 'Laveste nivå', type: 'range', min: 0.05, max: 0.45, step: 0.01, default: 0.2 },
    { key: 'thresholdMax', label: 'Høyeste nivå', type: 'range', min: 0.25, max: 0.8, step: 0.01, default: 0.35 },
    { key: 'smoothingPasses', label: 'Utjevning', type: 'range', min: 0, max: 3, step: 1, default: 2 },
    { key: 'minContourLengthMm', label: 'Fjern konturer kortere enn (mm)', type: 'range', min: 0, max: 15, step: 0.5, default: 1.5 },
  ],
};

/** Har stoff B dødd ut eller løpt løpsk (NaN)? */
function dead(B) {
  let max = 0;
  for (const v of B) {
    if (v !== v) return true;
    if (v > max) max = v;
  }
  return max < 0.05;
}

export function generate({ boundsMm: b, params: p, rng, noise, progress }) {
  const W = Math.round(p.gridWidth);
  const cell = b.w / W;
  const H = Math.max(10, Math.round(b.h / cell));
  const N = W * H;
  // Full styrke i starten (A = B = 1) får noen mønstre (labyrint, striper, flekker, fingeravtrykk) til å løpe
  // løpsk og ende som et tomt ark. Da startes det på nytt med større felt og halv styrke, som er stabilt.
  // Mønstre som virker med første start, beholder den, så lagrede design og seed gir samme tegning som før.
  const B = run(rng, 1) || run(rng.fork(1), 0.5) || new Float32Array(N);

  function run(rnd, strength) {
    const soft = strength < 1;
    let A = new Float32Array(N).fill(1);
    let B = new Float32Array(N);
    const set = (k) => {
      B[k] = strength;
      if (soft) A[k] = strength;
    };
    const blob = (cx, cy, r0) => {
      const r = soft ? r0 * 2 : r0;
      for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(H - 1, Math.ceil(cy + r)); j++)
        for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(W - 1, Math.ceil(cx + r)); i++)
          if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r) set(j * W + i);
    };
    if (p.seedPattern === 'center-circle') blob(W / 2, H / 2, Math.min(W, H) * 0.08);
    else if (p.seedPattern === 'ring') {
      for (let k = 0; k < 60; k++) {
        const a = (k / 60) * 2 * Math.PI;
        blob(W / 2 + Math.cos(a) * W * 0.3, H / 2 + Math.sin(a) * W * 0.3, 2);
      }
    } else if (p.seedPattern === 'line') {
      for (let i = Math.round(W * 0.15); i < W * 0.85; i++) blob(i, H / 2, 2);
    } else if (p.seedPattern === 'noise') {
      for (let k = 0; k < N; k++) if (noise.noise01((k % W) * 0.08, Math.floor(k / W) * 0.08) > 0.62) set(k);
    } else {
      const n = Math.max(6, Math.round((W * H) / 900));
      for (let k = 0; k < n; k++) blob(rnd.range(5, W - 5), rnd.range(5, H - 5), rnd.range(2, 4));
    }
    const f = p.feedRate;
    const kk = p.killRate;
    const dA = 1;
    const dB = 0.5;
    let A2 = new Float32Array(N);
    let B2 = new Float32Array(N);
    const its = Math.round(p.iterations);
    for (let it = 0; it < its; it++) {
      for (let j = 0; j < H; j++) {
        const jm = (j === 0 ? H - 1 : j - 1) * W;
        const jp = (j === H - 1 ? 0 : j + 1) * W;
        const jr = j * W;
        for (let i = 0; i < W; i++) {
          const im = i === 0 ? W - 1 : i - 1;
          const ip = i === W - 1 ? 0 : i + 1;
          const k = jr + i;
          const a = A[k];
          const bb = B[k];
          const lapA = 0.2 * (A[jr + im] + A[jr + ip] + A[jm + i] + A[jp + i]) + 0.05 * (A[jm + im] + A[jm + ip] + A[jp + im] + A[jp + ip]) - a;
          const lapB = 0.2 * (B[jr + im] + B[jr + ip] + B[jm + i] + B[jp + i]) + 0.05 * (B[jm + im] + B[jm + ip] + B[jp + im] + B[jp + ip]) - bb;
          const abb = a * bb * bb;
          A2[k] = a + dA * lapA - abb + f * (1 - a);
          B2[k] = bb + dB * lapB + abb - (kk + f) * bb;
        }
      }
      [A, A2] = [A2, A];
      [B, B2] = [B2, B];
      if ((it & 127) === 0) {
        progress?.((0.9 * it) / its);
        if (it > 0 && dead(B)) return null;
      }
    }
    return dead(B) ? null : B;
  }
  const grid = { cols: W, rows: H, cellMm: cell, x0: b.x, y0: b.y + (b.h - H * cell) / 2, data: B };
  const levels = Math.round(p.contourLevels);
  const lo = Math.min(p.thresholdMin, p.thresholdMax);
  const hi = Math.max(p.thresholdMin, p.thresholdMax);
  const out = Array.from({ length: Math.min(levels, 4) }, () => []);
  for (let l = 0; l < levels; l++) {
    const t = levels === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * l) / (levels - 1);
    for (const pl of isolines(grid, t, { padValue: 0 }))
      for (const q of clipPolyline(pl, b)) {
        const s = simplify(p.smoothingPasses > 0 && q.length > 3 ? chaikin(q, Math.round(p.smoothingPasses)) : q, cell * 0.1);
        if (s.length >= 2 && length(s) >= p.minContourLengthMm) out[Math.min(l, 3)].push(s);
      }
  }
  return out.map((pls, i) => ({ layerIndex: i, name: `Kontur ${i + 1}`, polylines: pls })).filter((x) => x.polylines.length);
}
