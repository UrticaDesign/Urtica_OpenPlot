// generators/topoContours.js
// Ekte topografisk kart (Kategori 10 #2): høydekoter fra ekte høydedata (Terrarium) med
// marching squares. Tellekurver (hver n-te kote) og havnivå på egne lag for tykkere penn.

import { sampleGrid } from '../core/edgeTrace.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';

export const meta = {
  id: 'topoContours',
  name: 'Ekte høydekoter',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['dem'],
  params: [
    { key: 'autoInterval', label: 'Automatisk ekvidistanse (passer til flatt og bratt land)', type: 'checkbox', default: true },
    { key: 'autoContourCount', label: 'Automatisk: omtrent antall kotenivåer', type: 'range', min: 5, max: 60, step: 1, default: 20, showIf: { autoInterval: true } },
    { key: 'contourIntervalM', label: 'Ekvidistanse når automatikk er av (m)', type: 'range', min: 1, max: 200, step: 1, default: 50, showIf: { autoInterval: false } },
    { key: 'indexContourEvery', label: 'Tellekurve hver n-te kote (eget lag)', type: 'range', min: 3, max: 10, step: 1, default: 4 },
    { key: 'seaLevelContour', label: 'Strandlinje ved 0 m (eget lag)', type: 'checkbox', default: true },
    { key: 'gridResolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.3, max: 3, step: 0.05, default: 0.6 },
    { key: 'smoothingPasses', label: 'Utjevning', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { key: 'minElevationM', label: 'Laveste kote (m)', type: 'range', min: 0, max: 2500, step: 5, default: 0 },
    { key: 'maxElevationM', label: 'Høyeste kote (m)', type: 'range', min: 100, max: 2500, step: 10, default: 2500 },
    { key: 'minLengthMm', label: 'Fjern koter kortere enn (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 2 },
    { key: 'overlayWaterFromOSM', label: 'Vann og elver fra OSM (når kartdata har det)', type: 'checkbox', default: true },
  ],
};

const lengthOf = (pl) => {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
};

/**
 * Høyderutenett i mm over tegneområdet (NaN utenfor data blir litt under havet).
 * Rutenettet går 3 celler utenfor tegneområdet, så kotene som lukkes langs kanten av
 * rutenettet havner utenfor og klippes bort, i stedet for å tegne en strek langs kanten.
 */
export function elevationGrid(map, b, res, smoothing = 0) {
  const m = res * 3;
  const grid = sampleGrid({ x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }, res, (x, y) => {
    const [lat, lon] = map.view.unproject(x, y);
    const e = map.elevation(lat, lon);
    return Number.isFinite(e) ? e : -1;
  });
  if (smoothing > 0) grid.data = gaussianBlur(grid.data, grid.cols, grid.rows, smoothing * 0.8);
  return grid;
}

// «Pent» kotesteg (1, 2, 2,5, 5, 10, 20, 25, 50 …) nær ønsket verdi
function niceStep(raw) {
  const r = Math.max(0.5, raw);
  const pow = 10 ** Math.floor(Math.log10(r));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= r * 0.8) return m * pow;
  return 10 * pow;
}

export function generate({ boundsMm: b, params: p, mapData: map, progress }) {
  if (!map?.elevation) return [];
  const grid = elevationGrid(map, b, p.gridResolutionMm, p.smoothingPasses);
  progress?.(0.2);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of grid.data) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const step = p.autoInterval === false ? p.contourIntervalM : niceStep((hi - Math.max(0, lo)) / Math.max(2, p.autoContourCount ?? 20));
  const minL = Math.max(step, Math.ceil(Math.max(p.minElevationM, lo) / step) * step);
  const maxL = Math.min(p.maxElevationM, hi);
  const regular = [];
  const index = [];
  // Klipp først (rutenettet går utenfor arket), så forenkle og glatt hver bit
  const smoothAll = (pl) =>
    clipPolyline(pl, b).map((q) => {
      const s = simplify(q, map.simplifyMm);
      return p.smoothingPasses > 0 && s.length > 3 ? chaikin(s, 1) : s;
    });
  const levels = [];
  for (let i = 0; minL + i * step <= maxL + 1e-9; i++) levels.push(Math.round((minL + i * step) * 100) / 100);
  levels.forEach((L, k) => {
    const isIndex = Math.round(L / step) % Math.max(1, p.indexContourEvery) === 0;
    for (const pl of isolines(grid, L, { padValue: lo - 1 })) {
      if (lengthOf(pl) < p.minLengthMm) continue;
      (isIndex ? index : regular).push(...smoothAll(pl));
    }
    progress?.(0.2 + 0.7 * ((k + 1) / levels.length));
  });
  const layers = [
    { layerIndex: 0, color: '#000000', name: 'Høydekurver', polylines: regular },
    { layerIndex: 1, color: '#000000', name: 'Tellekurver', polylines: index },
  ];
  const water = [];
  if (p.seaLevelContour && lo < 0.5) for (const pl of isolines(grid, 0.5, { padValue: lo - 1 })) if (lengthOf(pl) >= p.minLengthMm) water.push(...smoothAll(pl));
  if (p.overlayWaterFromOSM) water.push(...map.project(['water', 'waterway', 'coastline']));
  if (water.length) layers.push({ layerIndex: 2, color: '#1c7ed6', name: 'Vann', polylines: water });
  progress?.(1);
  return layers;
}
