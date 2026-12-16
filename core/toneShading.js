// core/toneShading.js
// Tonestyrt skravering og kryss-skravering med tilfeldighet, til å legge oppå linjer fra
// midtlinje-vektoriseringen. Tonen kommer fra et rutenett (0..1) som er glattet ut, slik at
// skraveringen følger flater og ikke enkeltstreker. DOM-fri.

import { handStroke, splitIntoStrokes } from './hatching.js';
import { gaussianBlur } from './imageFilters.js';
import { rankFilter } from './lineInk.js';

const lerp = (a, b, t) => a + (b - a) * t;
const DEG = Math.PI / 180;

/**
 * Glatter tonen og gjør den om til 0..1. Papirnivået (20-persentilen) trekkes fra, og mørkeste
 * flate (99,5-persentilen, men minst `minRef` over papiret) blir 1. Slik blir et lyst bilde
 * fortsatt lyst skravert, mens et mørkt bilde får full skala. Gamma gir kontrast.
 */
export function prepareTone(src, W, H, { blurCells = 6, contrast = 1, amount = 1, minRef = 0.5 } = {}) {
  const t = blurCells > 0.3 ? gaussianBlur(src, W, H, blurCells) : Float32Array.from(src);
  const sorted = Float32Array.from(t).sort();
  const paper = sorted[Math.floor((sorted.length - 1) * 0.2)];
  const hi = Math.max(minRef, sorted[Math.floor((sorted.length - 1) * 0.995)] - paper, 1e-4);
  const g = 1 / Math.max(0.1, contrast);
  for (let i = 0; i < t.length; i++) t[i] = Math.min(1, Math.pow(Math.max(0, Math.min(1, (t[i] - paper) / hi)), g) * amount);
  return t;
}

/** Maske (1 = for nær en linje) rundt polylinjene, i rutenettets celler. */
export function clearanceMask(lines, grid, clearanceMm) {
  const { cols: W, rows: H, cellMm, x0, y0 } = grid;
  const m = new Float32Array(W * H);
  if (clearanceMm <= 0 || !lines.length) return null;
  const step = cellMm * 0.5;
  for (const pl of lines)
    for (let i = 1; i < pl.length; i++) {
      const [ax, ay] = pl[i - 1];
      const [bx, by] = pl[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 0; k <= n; k++) {
        const cx = Math.floor((lerp(ax, bx, k / n) - x0) / cellMm);
        const cy = Math.floor((lerp(ay, by, k / n) - y0) / cellMm);
        if (cx >= 0 && cy >= 0 && cx < W && cy < H) m[cy * W + cx] = 1;
      }
    }
  return rankFilter(m, W, H, Math.round(clearanceMm / cellMm), true);
}

/**
 * Skravering over et tonerutenett.
 * o: { mode: 'hatch'|'cross-hatch', toneLevels, spacingMinMm, spacingMaxMm, angleDeg, crossOffsetDeg,
 *      angleJitterDeg, spacingJitter, lineAngleJitterDeg, strokeLengthMinMm, strokeLengthMaxMm,
 *      gapProbability, edgeNoise, handJitterMm, wobbleAmplitudeMm, curvatureAmount }
 */
export function toneHatch(grid, tone, mask, o, rng, noise) {
  const { cols: W, rows: H, cellMm, x0, y0 } = grid;
  const w = W * cellMm;
  const h = H * cellMm;
  const cx = x0 + w / 2;
  const cy = y0 + h / 2;
  const half = Math.hypot(w, h) / 2;
  const levels = Math.max(2, Math.round(o.toneLevels));
  const sample = Math.max(0.25, cellMm * 1.5);
  const toneAt = (x, y) => {
    const i = Math.floor((x - x0) / cellMm);
    const j = Math.floor((y - y0) / cellMm);
    if (i < 0 || j < 0 || i >= W || j >= H) return -1;
    if (mask && mask[j * W + i] > 0) return -1;
    return tone[j * W + i];
  };
  const hand = {
    angleJitterDeg: o.angleJitterDeg * 0.5,
    curvatureAmount: o.curvatureAmount,
    wobbleAmplitudeMm: o.wobbleAmplitudeMm,
    wobbleFrequency: 0.15,
    handJitterMm: o.handJitterMm,
  };
  const edge = o.edgeNoise ?? 0.08;
  const nOff = rng.range(0, 500);
  const strokes = [];
  for (let k = 1; k < levels; k++) {
    const threshold = k / levels;
    const t = levels <= 2 ? 1 : (k - 1) / (levels - 2);
    const spacing = Math.max(0.15, lerp(o.spacingMaxMm, o.spacingMinMm, t));
    // Kryss-skravering: annethvert nivå krysser; vanlig skravering: samme retning, forskjøvet
    const baseDeg =
      o.mode === 'cross-hatch'
        ? o.angleDeg + (k - 1) * o.crossOffsetDeg + ((k - 1) >= 2 ? 22.5 * Math.floor((k - 1) / 2) : 0)
        : o.angleDeg;
    const levelDeg = baseDeg + rng.range(-1, 1) * o.angleJitterDeg;
    const lvlNoise = nOff + k * 37.1;
    let off = -half + rng.range(0, spacing);
    while (off <= half) {
      const a = (levelDeg + rng.range(-1, 1) * (o.lineAngleJitterDeg ?? o.angleJitterDeg * 0.3)) * DEG;
      const dir = [Math.cos(a), Math.sin(a)];
      const nrm = [-dir[1], dir[0]];
      const ox = cx + nrm[0] * off;
      const oy = cy + nrm[1] * off;
      let cur = null;
      const flush = () => {
        if (cur && cur.length * sample >= Math.max(0.6, o.strokeLengthMinMm * 0.4)) {
          for (const s of splitIntoStrokes(cur, o.strokeLengthMinMm, o.strokeLengthMaxMm, rng)) {
            if (rng.random() < o.gapProbability) continue;
            strokes.push(handStroke(s, hand, rng, noise));
          }
        }
        cur = null;
      };
      const steps = Math.ceil((half * 2) / sample);
      for (let s = 0; s <= steps; s++) {
        const d = -half + s * sample;
        const px = ox + dir[0] * d;
        const py = oy + dir[1] * d;
        const tv = toneAt(px, py);
        const thr = threshold + (edge ? noise.simplex2(px * 0.12 + lvlNoise, py * 0.12) * edge : 0);
        if (tv > thr) {
          if (!cur) cur = [];
          cur.push([px, py]);
        } else flush();
      }
      flush();
      off += spacing * Math.max(0.3, 1 + rng.range(-1, 1) * o.spacingJitter);
    }
  }
  return strokes;
}
