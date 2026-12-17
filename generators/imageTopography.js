// generators/imageTopography.js
// Bilde-topografi (Kategori 5 #13): bildets lyshet behandles som et høydekart, og Marching
// Squares trekker isolinjer («koter») gjennom det. Mørke partier får tette koter. Hver n-te kote
// kan legges på et eget lag som tellekurve.

import { sampleGrid } from '../core/edgeTrace.js';
import { isolines } from '../core/marchingSquares.js';
import { chaikin, simplify, length } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';

export const meta = {
  id: 'imageTopography',
  name: 'Bilde-topografi (koter)',
  category: 'Bilde til plotter',
  usesImage: true,
  seedless: true,
  params: [
    { key: 'levels', label: 'Antall koter', type: 'range', min: 3, max: 60, step: 1, default: 12 },
    { key: 'gamma', label: 'Fordeling (høyere = flere koter i mørke partier)', type: 'range', min: 0.4, max: 2.5, step: 0.05, default: 1 },
    { key: 'resolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.2, max: 2, step: 0.05, default: 0.6 },
    { key: 'smoothingCells', label: 'Utjevning av bildet', type: 'range', min: 0, max: 8, step: 1, default: 3 },
    { key: 'curveSmoothing', label: 'Glatte linjer', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { key: 'indexEvery', label: 'Tellekurve hver n-te kote (0 = av)', type: 'range', min: 0, max: 10, step: 1, default: 5 },
    { key: 'skipLightest', label: 'Hopp over de lyseste kotene', type: 'range', min: 0, max: 10, step: 1, default: 1 },
    { key: 'minLengthMm', label: 'Fjern koter kortere enn (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 2 },
  ],
};

function blur(grid, r) {
  if (r <= 0) return grid;
  const { cols, rows } = grid;
  let src = grid.data;
  for (let pass = 0; pass < 2; pass++) {
    const out = new Float32Array(src.length);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        let s = 0;
        let n = 0;
        for (let k = -r; k <= r; k++) {
          const ii = pass === 0 ? Math.max(0, Math.min(cols - 1, i + k)) : i;
          const jj = pass === 1 ? Math.max(0, Math.min(rows - 1, j + k)) : j;
          s += src[jj * cols + ii];
          n++;
        }
        out[j * cols + i] = s / n;
      }
    src = out;
  }
  return { ...grid, data: src };
}

export function generate({ boundsMm: b, params: p, imageSampler: img, progress }) {
  const grid = blur(sampleGrid(b, p.resolutionMm, (x, y) => img.sampleDarkness(x, y)), Math.round(p.smoothingCells));
  progress?.(0.3);
  const n = Math.round(p.levels);
  const regular = [];
  const index = [];
  for (let k = 1 + Math.round(p.skipLightest); k <= n; k++) {
    const level = (k / (n + 1)) ** p.gamma;
    const isIndex = p.indexEvery > 0 && k % Math.round(p.indexEvery) === 0;
    for (const pl of isolines(grid, level)) {
      for (const q of clipPolyline(pl, b)) {
        const s = simplify(p.curveSmoothing > 0 ? chaikin(q, Math.round(p.curveSmoothing)) : q, p.resolutionMm * 0.15);
        if (s.length >= 2 && length(s) >= p.minLengthMm) (isIndex ? index : regular).push(s);
      }
    }
    progress?.(0.3 + (0.7 * k) / n);
  }
  return [
    { layerIndex: 0, name: 'Koter', polylines: regular },
    { layerIndex: 1, name: 'Tellekurver', polylines: index },
  ].filter((l) => l.polylines.length);
}
