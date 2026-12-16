// generators/tspArt.js
// TSP-kunst (Kategori 5C): punkter fordeles etter mørkhet (vektet stippling) og bindes sammen til
// én lang, sammenhengende linje uten kryssinger (nærmeste nabo + 2-opt). Hele bildet plottes
// uten ett eneste pennelløft.

import { weightedStipple } from '../core/stipple.js';
import { nearestNeighborTour, twoOpt } from '../core/tsp.js';
import { densityGrid } from './stippling.js';

export const meta = {
  id: 'tspArt',
  name: 'TSP-kunst (én sammenhengende linje)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'pointCount', label: 'Antall punkter', type: 'range', min: 200, max: 20000, step: 100, default: 4000 },
    { key: 'iterations', label: 'Utjevning (Lloyd-runder)', type: 'range', min: 0, max: 60, step: 1, default: 20 },
    { key: 'densityResolutionMm', label: 'Oppløsning på tonen (mm)', type: 'range', min: 0.25, max: 3, step: 0.05, default: 0.6 },
    { key: 'toneCurve', label: 'Tonekurve (høyere = mer kontrast)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1.4 },
    { key: 'whiteThreshold', label: 'Ingen punkter der mørkhet er under', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.04 },
    { type: 'heading', label: 'Linjen' },
    { key: 'optimizePasses', label: 'Fjern kryssinger (2-opt-runder)', type: 'range', min: 0, max: 100, step: 1, default: 30 },
    { key: 'closedLoop', label: 'Lukket sløyfe (slutter der den starter)', type: 'checkbox', default: false },
    { key: 'smoothing', label: 'Myke hjørner', type: 'range', min: 0, max: 4, step: 1, default: 0 },
  ],
};

/** Chaikin-utjevning: runder hjørnene, linjen går fortsatt nær alle punktene. */
function chaikin(pts, rounds, closed) {
  let p = pts;
  for (let r = 0; r < rounds; r++) {
    const out = closed ? [] : [p[0]];
    const n = p.length;
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const a = p[i];
      const b = p[(i + 1) % n];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (closed) out.push(out[0]);
    else out.push(p[n - 1]);
    p = out;
  }
  return p;
}

export function generate({ boundsMm, params: p, imageSampler: img, rng, progress }) {
  progress?.(0.02);
  const grid = densityGrid(boundsMm, img, p);
  const pts = weightedStipple(grid, Math.round(p.pointCount), Math.round(p.iterations), rng, (f) => progress?.(0.05 + 0.6 * f));
  if (pts.length < 2) return [{ layerIndex: 0, color: '#000000', name: 'TSP-linje', polylines: [] }];
  const xy = pts.map(([x, y]) => [x, y]);
  const tour = nearestNeighborTour(xy);
  progress?.(0.75);
  twoOpt(xy, tour, Math.round(p.optimizePasses), !!p.closedLoop, (f) => progress?.(0.75 + 0.2 * f));
  let line = tour.map((i) => xy[i]);
  if (p.closedLoop) line.push(line[0]);
  if (p.smoothing > 0) line = chaikin(p.closedLoop ? line.slice(0, -1) : line, Math.round(p.smoothing), !!p.closedLoop);
  progress?.(1);
  return [{ layerIndex: 0, color: '#000000', name: 'TSP-linje', polylines: [line] }];
}
