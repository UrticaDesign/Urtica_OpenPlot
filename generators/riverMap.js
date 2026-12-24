// generators/riverMap.js
// Elver og vann: hvor regnvannet samler seg og renner, regnet ut fra høydedataene (D8-vannføring
// etter at gropene er fylt). Store elver får flere parallelle streker, innsjøer blir der gropene
// var dype, og strandlinjen kommer med. Virker uten kartdata. Med kartdata fra OpenStreetMap kan
// de kartlagte elvene og innsjøene brukes i stedet.

import { elevationGrid } from './topoContours.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { fillDepressions, flowAccumulation, niceStep } from '../core/demTools.js';

export const meta = {
  id: 'riverMap',
  name: 'Elver og vann',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['dem'],
  params: [
    { key: 'source', label: 'Elver fra', type: 'select', options: ['dem', 'osm', 'both'], labels: { dem: 'Høydedata (regnet ut)', osm: 'Kartdata (OpenStreetMap)', both: 'Begge' }, default: 'dem', help: 'Kartdata må lastes opp eller hentes under «Kart». Uten dem brukes høydedataene.' },
    { key: 'threshold', label: 'Bekker fra nedbørfelt på (km², 0 = automatisk)', type: 'range', min: 0, max: 50, step: 0.05, default: 0, help: 'Lavere tall gir flere og mindre bekker. Automatisk tilpasser seg kartets størrelse.' },
    { key: 'widthLines', label: 'Bredde: flere streker for store elver', type: 'range', min: 1, max: 5, step: 1, default: 3 },
    { key: 'lakeDepthM', label: 'Innsjøer der gropene er dypere enn (m, 0 = av)', type: 'range', min: 0, max: 20, step: 0.5, default: 2 },
    { key: 'showCoast', label: 'Strandlinje', type: 'checkbox', default: true },
    { key: 'faintContours', label: 'Svake høydekoter i bakgrunnen', type: 'checkbox', default: false },
    { key: 'gridResolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.4, max: 3, step: 0.05, default: 0.8 },
    { key: 'smoothing', label: 'Utjevning', type: 'range', min: 0, max: 3, step: 1, default: 1 },
  ],
};

function offset(pl, d) {
  return pl.map((q, i) => {
    const a = pl[Math.max(0, i - 1)], c = pl[Math.min(pl.length - 1, i + 1)];
    const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [q[0] - (dy / l) * d, q[1] + (dx / l) * d];
  });
}

export function generate({ boundsMm: b, params: p, mapData: map, progress }) {
  if (!map?.elevation) return [];
  const grid = elevationGrid(map, b, p.gridResolutionMm ?? 0.8, p.smoothing ?? 1);
  const { cols, rows } = grid;
  const mpm = map.view?.metersPerMm ?? 10;
  const cellKm2 = (grid.cellMm * mpm) ** 2 / 1e6;
  const rivers = [], lakes = [], coast = [], faint = [];
  const tidy = (pl) => clipPolyline(pl, b).map((q) => { const s = simplify(q, 0.06); return s.length > 3 ? chaikin(s, 1) : s; });

  const src = p.source || 'dem';
  const hasOsm = map.ways && map.ways.length;
  if (src !== 'osm' || !hasOsm) {
    const filled = fillDepressions(grid, 0);
    progress?.(0.35);
    const { down, acc } = flowAccumulation(filled, cols, rows);
    progress?.(0.6);
    let landCells = 0;
    for (const v of grid.data) if (v > 0) landCells++;
    const thr = p.threshold > 0 ? Math.max(4, p.threshold / cellKm2) : Math.max(8, landCells * 0.0025);
    const isStream = (k) => acc[k] >= thr && grid.data[k] > 0;
    // Kilder: bekkeceller uten bekk ovenfor. Følg nedstrøms til havet, kanten eller en elv vi har tegnet.
    const hasUp = new Uint8Array(cols * rows);
    for (let k = 0; k < down.length; k++) if (down[k] >= 0 && isStream(k)) hasUp[down[k]] = 1;
    const used = new Uint8Array(cols * rows);
    const lakeMin = Math.max(0.3, (p.lakeDepthM || 1) * 0.5);
    const inLake = (k) => filled[k] - grid.data[k] > lakeMin;
    const emit = (line, level) => {
      const s = chaikin(simplify(line, 0.05), 2);
      for (const q of clipPolyline(s, b)) {
        rivers.push(q);
        for (let w = 1; w <= level; w++) rivers.push(offset(q, 0.3 * Math.ceil(w / 2) * (w % 2 ? 1 : -1))); // 0,3 mm, −0,3 mm, 0,6 mm …
      }
    };
    const centre = (k) => [grid.x0 + ((k % cols) + 0.5) * grid.cellMm, grid.y0 + (((k / cols) | 0) + 0.5) * grid.cellMm];
    for (let k = 0; k < down.length; k++) {
      if (!isStream(k) || hasUp[k]) continue;
      // Del linjen der elva blir større, så bredden kan øke nedover
      let cur = k, line = [centre(cur)], level = 0;
      const width = (a) => Math.min((p.widthLines ?? 3) - 1, Math.floor(Math.log10(a / thr) * 1.3));
      while (cur >= 0) {
        const nxt = down[cur];
        const stop = nxt < 0 || used[cur] || grid.data[cur] <= 0;
        // Gjennom innsjøer (fylte groper) tegnes ingen elv; den fortsetter på andre siden
        if (nxt >= 0 && inLake(nxt) && !stop) {
          if (line.length > 1) emit(line, level);
          line = [];
          used[cur] = 1;
          cur = nxt;
          continue;
        }
        if (!line.length) line = [centre(cur)];
        used[cur] = 1;
        if (nxt >= 0) line.push(centre(nxt));
        const lv = nxt >= 0 ? width(acc[nxt]) : level;
        if (stop || lv !== level) {
          if (line.length > 1) emit(line, level);
          if (stop) break;
          line = [centre(nxt)];
          level = lv;
        }
        cur = nxt;
      }
    }
    if (p.lakeDepthM > 0) {
      const depth = { ...grid, data: new Float32Array(cols * rows) };
      for (let k = 0; k < depth.data.length; k++) depth.data[k] = grid.data[k] > 0 ? filled[k] - grid.data[k] : 0;
      for (const pl of isolines(depth, p.lakeDepthM, { padValue: 0 })) lakes.push(...tidy(pl));
    }
  }
  if (src !== 'dem' && hasOsm) {
    for (const pl of map.project(['waterway'])) rivers.push(...clipPolyline(pl, b));
    for (const pl of map.project(['water'])) lakes.push(...clipPolyline(pl, b));
  }
  if (p.showCoast !== false) for (const pl of isolines(grid, 0.2, { padValue: -1e9 })) coast.push(...tidy(pl));
  if (p.faintContours) {
    let hi = 0;
    for (const v of grid.data) if (v > hi) hi = v;
    const step = niceStep(hi / 12);
    for (let lev = step; lev < hi; lev += step) for (const pl of isolines(grid, lev, { padValue: -1e9 })) faint.push(...tidy(pl));
  }
  const layers = [];
  const add = (i, name, color, pls) => pls.length && layers.push({ layerIndex: i, name, color, polylines: pls.filter((q) => q.length > 1) });
  add(0, 'Elver og bekker', '#1d6fb8', rivers);
  add(1, 'Innsjøer', '#2f8fd8', lakes);
  add(2, 'Strandlinje', '#1a1a1a', coast);
  add(3, 'Høydekoter', '#c9b49a', faint);
  return layers;
}
