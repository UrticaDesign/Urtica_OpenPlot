// generators/stippling.js
// Punktering / stippling (Kategori 5C): vektet Voronoi-stippling. Mange små punkter, tettest der
// bildet er mørkt. Hvert punkt tegnes som en liten sirkel, et kryss eller en kort strek, så pennen
// faktisk setter et merke.

import { sampleGrid } from '../core/edgeTrace.js';
import { weightedStipple } from '../core/stipple.js';

export const meta = {
  id: 'stippling',
  name: 'Punktering (stippling)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'pointCount', label: 'Antall punkter', type: 'range', min: 200, max: 30000, step: 100, default: 6000 },
    { key: 'iterations', label: 'Utjevning (Lloyd-runder)', type: 'range', min: 0, max: 60, step: 1, default: 20 },
    { key: 'densityResolutionMm', label: 'Oppløsning på tonen (mm)', type: 'range', min: 0.25, max: 3, step: 0.05, default: 0.6 },
    { key: 'toneCurve', label: 'Tonekurve (høyere = mer kontrast)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1.4 },
    { key: 'whiteThreshold', label: 'Ingen punkter der mørkhet er under', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.04 },
    { type: 'heading', label: 'Punktene' },
    { key: 'dotStyle', label: 'Punktform', type: 'select', options: ['circle', 'tick', 'cross'], labels: { circle: 'Liten sirkel', tick: 'Kort strek', cross: 'Kryss' }, default: 'circle' },
    { key: 'dotSizeMinMm', label: 'Minste punkt (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: 0.15 },
    { key: 'dotSizeMaxMm', label: 'Største punkt (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.5 },
    { key: 'tickAngleDeg', label: 'Strekvinkel (°)', type: 'range', min: 0, max: 180, step: 1, default: 45, showIf: { dotStyle: ['tick', 'cross'] } },
    { key: 'angleJitterDeg', label: 'Vinkelvariasjon (°)', type: 'range', min: 0, max: 90, step: 1, default: 20, showIf: { dotStyle: ['tick', 'cross'] } },
  ],
};

/** Tonen som punktene fordeles etter (0..1, 0 = ingen punkter). */
export function densityGrid(boundsMm, img, p) {
  const grid = sampleGrid(boundsMm, p.densityResolutionMm, (x, y) => img.sampleDarkness(x, y));
  const d = grid.data;
  for (let i = 0; i < d.length; i++) {
    const v = Math.max(0, Math.min(1, d[i]));
    d[i] = v < p.whiteThreshold ? 0 : Math.pow(v, p.toneCurve);
  }
  return grid;
}

function dotShape(style, x, y, r, angle) {
  if (style === 'tick') {
    const c = Math.cos(angle) * Math.max(r, 0.08);
    const s = Math.sin(angle) * Math.max(r, 0.08);
    return [[[x - c, y - s], [x + c, y + s]]];
  }
  if (style === 'cross') {
    const rr = Math.max(r, 0.08);
    const c = Math.cos(angle) * rr;
    const s = Math.sin(angle) * rr;
    return [[[x - c, y - s], [x + c, y + s]], [[x + s, y - c], [x - s, y + c]]];
  }
  if (r < 0.06) return [[[x, y], [x + 0.05, y]]];
  const n = Math.max(8, Math.ceil(r * 20));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = angle + (i / n) * Math.PI * 2;
    pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  return [pts];
}

export function generate({ boundsMm, params: p, imageSampler: img, rng, progress }) {
  progress?.(0.02);
  const grid = densityGrid(boundsMm, img, p);
  const pts = weightedStipple(grid, Math.round(p.pointCount), Math.round(p.iterations), rng, (f) => progress?.(0.05 + 0.85 * f));
  const lo = Math.min(p.dotSizeMinMm, p.dotSizeMaxMm);
  const hi = Math.max(p.dotSizeMinMm, p.dotSizeMaxMm);
  const out = [];
  const base = (p.tickAngleDeg * Math.PI) / 180;
  const jit = (p.angleJitterDeg * Math.PI) / 180;
  for (const [x, y, d] of pts) {
    const r = (lo + (hi - lo) * Math.max(0, Math.min(1, d))) / 2;
    out.push(...dotShape(p.dotStyle, x, y, r, base + rng.range(-1, 1) * jit));
  }
  progress?.(1);
  return [{ layerIndex: 0, color: '#000000', name: 'Punkter', polylines: out }];
}
