// generators/mondrian.js
// Rekursiv inndeling (Kategori 4 #2): arket deles rekursivt i rektangler (Mondrian), og hvert blad
// får ramme og fyll: skravering, kryss-skravering, nøstede rektangler, diagonaler eller en blanding.

import { hatchConvex, closed } from '../core/convex.js';
import { patternFill, EXTRA_FILLS, EXTRA_FILL_LABELS } from '../core/fillEngine.js';

export const meta = {
  id: 'mondrian',
  name: 'Rekursiv inndeling (Mondrian)',
  category: 'Organisk og fraktal',
  params: [
    { key: 'maxDepth', label: 'Maks dybde', type: 'range', min: 1, max: 10, step: 1, default: 6 },
    { key: 'splitProbability', label: 'Sannsynlighet for deling', type: 'range', min: 0.3, max: 1, step: 0.01, default: 0.82 },
    { key: 'minSizeMm', label: 'Minste rute (mm)', type: 'range', min: 4, max: 60, step: 1, default: 14 },
    { key: 'splitRatioMin', label: 'Delingspunkt min', type: 'range', min: 0.15, max: 0.45, step: 0.01, default: 0.3 },
    { key: 'splitRatioMax', label: 'Delingspunkt maks', type: 'range', min: 0.55, max: 0.85, step: 0.01, default: 0.7 },
    { key: 'splitDirectionBias', label: 'Delingsretning', type: 'select', options: ['longest-side', 'random', 'alternating'], labels: { 'longest-side': 'Lengste side', random: 'Tilfeldig', alternating: 'Annenhver' }, default: 'longest-side' },
    { key: 'paddingMm', label: 'Luft mellom rutene (mm)', type: 'range', min: 0, max: 6, step: 0.1, default: 1 },
    { key: 'drawBorders', label: 'Tegn rammer', type: 'checkbox', default: true },
    { key: 'fillMode', label: 'Fyll', type: 'select', options: ['none', 'hatch', 'cross-hatch', 'concentric-rects', 'diagonals', ...EXTRA_FILLS.filter((f) => f !== 'concentric'), 'mixed', 'mixed-all'], labels: { none: 'Ingen', hatch: 'Skravering', 'cross-hatch': 'Kryss-skravering', 'concentric-rects': 'Nøstede rektangler', diagonals: 'Diagonaler', ...EXTRA_FILL_LABELS, mixed: 'Blandet (skravering)', 'mixed-all': 'Blandet (alle mønstre)' }, default: 'mixed' },
    { key: 'emptyCellProbability', label: 'Andel tomme ruter', type: 'range', min: 0, max: 0.8, step: 0.01, default: 0.35, showIf: { fillMode: '!none' } },
    { key: 'hatchSpacingMinMm', label: 'Tettest skravering (mm)', type: 'range', min: 0.4, max: 2, step: 0.05, default: 0.8, showIf: { fillMode: '!none' } },
    { key: 'hatchSpacingMaxMm', label: 'Glissest skravering (mm)', type: 'range', min: 2, max: 8, step: 0.1, default: 3, showIf: { fillMode: '!none' } },
    { key: 'layerAssignment', label: 'Lag', type: 'select', options: ['single', 'by-angle', 'by-depth', 'random'], labels: { single: 'Ett lag', 'by-angle': 'Etter vinkel', 'by-depth': 'Etter dybde', random: 'Tilfeldig' }, default: 'random' },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const leaves = [];
  const split = (x, y, w, h, d, vertPrev) => {
    const can = d < p.maxDepth && Math.max(w, h) > p.minSizeMm * 2;
    if (!can || (d > 0 && rng.random() > p.splitProbability)) {
      leaves.push({ x, y, w, h, d });
      return;
    }
    let vertical;
    if (p.splitDirectionBias === 'longest-side') vertical = w > h ? true : w < h ? false : rng.random() < 0.5;
    else if (p.splitDirectionBias === 'alternating') vertical = !vertPrev;
    else vertical = rng.random() < 0.5;
    if (vertical && w < p.minSizeMm * 2) vertical = false;
    if (!vertical && h < p.minSizeMm * 2) vertical = true;
    const lo = Math.min(p.splitRatioMin, p.splitRatioMax);
    const hi = Math.max(p.splitRatioMin, p.splitRatioMax);
    const t = rng.range(lo, hi);
    if (vertical) {
      const a = Math.max(p.minSizeMm, Math.min(w - p.minSizeMm, w * t));
      split(x, y, a, h, d + 1, true);
      split(x + a, y, w - a, h, d + 1, true);
    } else {
      const a = Math.max(p.minSizeMm, Math.min(h - p.minSizeMm, h * t));
      split(x, y, w, a, d + 1, false);
      split(x, y + a, w, h - a, d + 1, false);
    }
  };
  split(b.x, b.y, b.w, b.h, 0, false);
  const layers = [[], [], [], []];
  const angles = [0, 45, 90, 135];
  const pad = p.paddingMm / 2;
  for (const L of leaves) {
    const x = L.x + pad;
    const y = L.y + pad;
    const w = L.w - 2 * pad;
    const h = L.h - 2 * pad;
    if (w < 1 || h < 1) continue;
    const poly = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const pickLayer = (angIdx) => (p.layerAssignment === 'single' ? 0 : p.layerAssignment === 'by-angle' ? angIdx % 4 : p.layerAssignment === 'by-depth' ? L.d % 4 : rng.int(0, 3));
    if (p.drawBorders) layers[0].push(closed(poly));
    if (p.fillMode === 'none' || rng.random() < p.emptyCellProbability) continue;
    const mode = p.fillMode === 'mixed' ? rng.pick(['hatch', 'cross-hatch', 'concentric-rects', 'diagonals', 'hatch']) : p.fillMode === 'mixed-all' ? rng.pick(['hatch', 'cross-hatch', 'concentric-rects', ...EXTRA_FILLS]) : p.fillMode;
    const sp = rng.range(Math.min(p.hatchSpacingMinMm, p.hatchSpacingMaxMm), Math.max(p.hatchSpacingMinMm, p.hatchSpacingMaxMm));
    const inner = [[x + 0.5, y + 0.5], [x + w - 0.5, y + 0.5], [x + w - 0.5, y + h - 0.5], [x + 0.5, y + h - 0.5]];
    if (EXTRA_FILLS.includes(mode)) {
      const ai = rng.int(0, 3);
      layers[pickLayer(ai)].push(...patternFill(inner, mode, sp, (angles[ai] * Math.PI) / 180, rng, noise));
    } else if (mode === 'concentric-rects') {
      const li = pickLayer(0);
      for (let k = sp; k < Math.min(w, h) / 2; k += sp) layers[li].push(closed([[x + k, y + k], [x + w - k, y + k], [x + w - k, y + h - k], [x + k, y + h - k]]));
    } else if (mode === 'diagonals') {
      const li = pickLayer(1);
      layers[li].push([[x, y], [x + w, y + h]], [[x + w, y], [x, y + h]]);
    } else {
      const ai = rng.int(0, 3);
      layers[pickLayer(ai)].push(...hatchConvex(inner, (angles[ai] * Math.PI) / 180, sp));
      if (mode === 'cross-hatch') {
        const bi = (ai + 2) % 4;
        layers[pickLayer(bi)].push(...hatchConvex(inner, (angles[bi] * Math.PI) / 180, sp));
      }
    }
  }
  return layers.map((pl, i) => ({ layerIndex: i, name: i === 0 ? 'Rammer og fyll' : `Fyll ${i + 1}`, polylines: pl })).filter((l) => l.polylines.length);
}
