// generators/tspArt.js
// TSP-kunst (Kategori 5C): punkter fordeles etter mørkhet (vektet stippling) og bindes sammen til
// én lang, sammenhengende linje uten kryssinger (nærmeste nabo + 2-opt). Hele bildet plottes
// uten ett eneste pennelløft. Valgfritt: løft pennen der linja ville krysset hvit bakgrunn eller gjort
// lange hopp, eller del bildet i flere linjer (områder), hver på eget lag om ønsket.

import { weightedStipple } from '../core/stipple.js';
import { nearestNeighborTour, twoOpt } from '../core/tsp.js';
import { densityGrid, cleanPoints } from './stippling.js';
import { TONE_PARAMS } from '../core/toneControls.js';

export const meta = {
  id: 'tspArt',
  name: 'TSP-kunst (én sammenhengende linje)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'pointCount', label: 'Antall punkter', type: 'range', min: 200, max: 20000, step: 100, default: 4000 },
    { key: 'iterations', label: 'Utjevning (Lloyd-runder)', type: 'range', min: 0, max: 60, step: 1, default: 20 },
    { key: 'densityResolutionMm', label: 'Detalj i tonen (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.25, max: 3, step: 0.05, default: 0.6 },
    { key: 'toneCurve', label: 'Tonekurve (høyere = mer kontrast)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1.4 },
    { key: 'whiteThreshold', label: 'Ingen punkter der mørkhet er under', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.04 },
    ...TONE_PARAMS,
    { key: 'cleanBackground', label: 'Fjern løse punkter i lyse områder', type: 'checkbox', default: true },
    { key: 'cleanLightness', label: 'Fjern punkter der omgivelsen er lysere enn (mørkhet under)', type: 'range', min: 0, max: 0.4, step: 0.005, default: 0.08, showIf: { cleanBackground: true } },
    { key: 'cleanRadiusMm', label: 'Nabo-radius (mm, minst; øker av seg selv når punktene er glisne)', type: 'range', min: 0.5, max: 8, step: 0.1, default: 2.5, showIf: { cleanBackground: true } },
    { key: 'cleanMinNeighbors', label: 'Fjern punkter med færre naboer enn', type: 'range', min: 0, max: 8, step: 1, default: 2, showIf: { cleanBackground: true } },
    { type: 'heading', label: 'Linjen' },
    { key: 'lineMode', label: 'Antall linjer', type: 'select', options: ['one', 'avoid-background', 'several'], labels: { one: 'Én sammenhengende linje', 'avoid-background': 'Løft pennen over hvit bakgrunn og lange hopp', several: 'Flere linjer (én per område)' }, default: 'avoid-background' },
    { key: 'maxJumpMm', label: 'Løft ved hopp lengre enn (mm)', type: 'range', min: 1, max: 40, step: 0.5, default: 6, showIf: { lineMode: ['avoid-background', 'several'] } },
    { key: 'lineCount', label: 'Antall linjer', type: 'range', min: 2, max: 24, step: 1, default: 4, showIf: { lineMode: 'several' } },
    { key: 'linesOnOwnLayers', label: 'Hver linje på eget lag (egen penn)', type: 'checkbox', default: false, showIf: { lineMode: 'several' } },
    { key: 'minPiecePoints', label: 'Dropp små biter med færre punkter enn', type: 'range', min: 1, max: 40, step: 1, default: 4, showIf: { lineMode: ['avoid-background', 'several'] } },
    { key: 'optimizePasses', label: 'Fjern kryssinger (2-opt-runder)', type: 'range', min: 0, max: 100, step: 1, default: 30 },
    { key: 'closedLoop', label: 'Lukket sløyfe (slutter der den starter)', type: 'checkbox', default: false, showIf: { lineMode: 'one' } },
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

function tourOf(xy, p, progress) {
  if (xy.length < 2) return xy.slice();
  const tour = nearestNeighborTour(xy);
  twoOpt(xy, tour, Math.round(p.optimizePasses), !!p.closedLoop, progress);
  const line = tour.map((i) => xy[i]);
  if (p.closedLoop && p.lineMode === 'one') line.push(line[0]);
  return line;
}

/** Deler linja der den krysser hvitt (lyst) eller hopper langt. */
function splitLine(line, p, img) {
  const out = [];
  let cur = [line[0]];
  const thr = Math.max(0.02, p.whiteThreshold + 0.03);
  const crossesWhite = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(2, Math.ceil(L / 0.8));
    let light = 0;
    for (let k = 1; k < n; k++) {
      const t = k / n;
      if (img.sampleDarkness(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < thr) light++;
      if (light >= 2) return true;
    }
    return false;
  };
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > p.maxJumpMm || (L > 1.2 && crossesWhite(a, b))) {
      out.push(cur);
      cur = [b];
    } else cur.push(b);
  }
  out.push(cur);
  return out.filter((pl) => pl.length >= Math.max(2, Math.round(p.minPiecePoints || 1)));
}

/** Enkel k-means på punktene: gir sammenhengende områder til hver sin linje. */
function clusters(xy, k, rng) {
  const cs = Array.from({ length: k }, () => xy[Math.floor(rng.random() * xy.length)].slice());
  const lab = new Int32Array(xy.length);
  for (let it = 0; it < 12; it++) {
    const sx = new Float64Array(k), sy = new Float64Array(k), sn = new Float64Array(k);
    for (let i = 0; i < xy.length; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < k; c++) { const d = (xy[i][0] - cs[c][0]) ** 2 + (xy[i][1] - cs[c][1]) ** 2; if (d < bd) (bd = d), (best = c); }
      lab[i] = best; sx[best] += xy[i][0]; sy[best] += xy[i][1]; sn[best]++;
    }
    for (let c = 0; c < k; c++) if (sn[c]) cs[c] = [sx[c] / sn[c], sy[c] / sn[c]];
  }
  const groups = Array.from({ length: k }, () => []);
  xy.forEach((pt, i) => groups[lab[i]].push(pt));
  return groups.filter((g) => g.length > 1);
}

export function generate({ boundsMm, params: p, imageSampler: img, rng, progress }) {
  progress?.(0.02);
  const grid = densityGrid(boundsMm, img, p);
  const pts = weightedStipple(grid, Math.round(p.pointCount), Math.round(p.iterations), rng, (f) => progress?.(0.05 + 0.6 * f));
  if (pts.length < 2) return [{ layerIndex: 0, color: '#000000', name: 'TSP-linje', polylines: [] }];
  const xy = cleanPoints(pts, p, img, grid).map(([x, y]) => [x, y]);
  if (xy.length < 2) return [{ layerIndex: 0, color: '#000000', name: 'TSP-linje', polylines: [] }];
  const smooth = (line, closed) => (p.smoothing > 0 && line.length > 2 ? chaikin(closed ? line.slice(0, -1) : line, Math.round(p.smoothing), closed) : line);
  const mode = p.lineMode || 'one';
  progress?.(0.7);
  if (mode === 'several') {
    const k = Math.max(2, Math.round(p.lineCount));
    const groups = clusters(xy, k, rng);
    const layers = [];
    groups.forEach((g, gi) => {
      const line = tourOf(g, p, (f) => progress?.(0.7 + (0.28 * (gi + f)) / groups.length));
      const pieces = splitLine(line, p, img).map((pl) => smooth(pl, false));
      const li = p.linesOnOwnLayers ? gi % 6 : 0;
      if (!layers[li]) layers[li] = { layerIndex: li, color: '#000000', name: p.linesOnOwnLayers ? `Linje ${li + 1}` : 'TSP-linjer', polylines: [] };
      layers[li].polylines.push(...pieces);
    });
    progress?.(1);
    return layers.filter(Boolean);
  }
  let line = tourOf(xy, p, (f) => progress?.(0.75 + 0.2 * f));
  progress?.(1);
  if (mode === 'avoid-background') return [{ layerIndex: 0, color: '#000000', name: 'TSP-linje', polylines: splitLine(line, p, img).map((pl) => smooth(pl, false)) }];
  return [{ layerIndex: 0, color: '#000000', name: 'TSP-linje', polylines: [smooth(line, !!p.closedLoop)] }];
}
