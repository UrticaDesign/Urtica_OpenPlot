// generators/orienteeringMap.js
// Orienteringskart i ISOM-stil: brune høydekurver med tellekurver, blått vann, svarte stup, stier og
// bygninger, gul åpen mark og grønn tett vegetasjon, nordlinjer og (valgfritt) en løype med post-
// sirkler i lilla. Høydedata gir terrenget; marktype, stier og bygninger trenger kartdata fra
// OpenStreetMap (lastet opp eller hentet). Fargene og symbolene følger ISOM 2017-2 omtrent,
// men forenklet for penn (ikke en offisiell kartstandard).

import { elevationGrid } from './topoContours.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { gradients, niceStep, hatchArea, sampleAt } from '../core/demTools.js';
import { insideRings } from '../core/fillEngine.js';
import { textPolylines } from '../core/strokeFont.js';

export const ISOM = { brown: '#c2601e', blue: '#1d8fd6', black: '#1a1a1a', yellow: '#f2b01e', green: '#2f9e44', purple: '#b43fc9' };

export const meta = {
  id: 'orienteeringMap',
  name: 'Orienteringskart',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['dem'],
  params: [
    { key: 'contourM', label: 'Ekvidistanse (m, 0 = automatisk)', type: 'range', min: 0, max: 20, step: 0.5, default: 0, help: 'Orienteringskart bruker oftest 5 m (2,5 m i flatt terreng). Automatisk velger ut fra terrenget.' },
    { key: 'indexEvery', label: 'Tellekurve hver n-te kurve', type: 'range', min: 0, max: 10, step: 1, default: 5 },
    { key: 'formLines', label: 'Hjelpekurver (halv ekvidistanse) i flatt terreng', type: 'checkbox', default: true },
    { key: 'cliffDeg', label: 'Stup og bratte skrenter fra (grader)', type: 'range', min: 20, max: 80, step: 1, default: 35, help: 'Bratt terreng over denne helningen tegnes som svarte stup med tagger nedover.' },
    { key: 'seaHatchMm', label: 'Hav og innsjøer: blå streker (mm mellom, 0 = bare strandlinje)', type: 'range', min: 0, max: 6, step: 0.1, default: 2.5 },
    { key: 'gridResolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.3, max: 2, step: 0.05, default: 0.6 },
    { key: 'smoothing', label: 'Utjevning av kurvene', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { type: 'heading', label: 'Fra kartdata (OpenStreetMap)' },
    { key: 'showOpenLand', label: 'Åpen mark (gul)', type: 'checkbox', default: true },
    { key: 'showVegetation', label: 'Tett vegetasjon og kratt (grønn)', type: 'checkbox', default: true },
    { key: 'showMarsh', label: 'Myr (blå streker)', type: 'checkbox', default: true },
    { key: 'showTracks', label: 'Veier, stier og bygninger (svart)', type: 'checkbox', default: true },
    { key: 'fillSpacingMm', label: 'Tetthet i fargeflater (mm mellom strekene)', type: 'range', min: 0.4, max: 3, step: 0.05, default: 0.9 },
    { type: 'heading', label: 'Nordlinjer og løype' },
    { key: 'northLinesMm', label: 'Nordlinjer (mm mellom, 0 = av)', type: 'range', min: 0, max: 60, step: 1, default: 30, help: 'Linjene peker mot nord. På ekte kart peker de mot magnetisk nord; her mot kartets nord.' },
    { key: 'controls', label: 'Løype: antall poster (0 = ingen)', type: 'range', min: 0, max: 20, step: 1, default: 0, help: 'Lager en tilfeldig løype med start (trekant), poster (sirkler med nummer) og mål (dobbel sirkel). Ny seed gir ny løype.' },
    { key: 'controlCircleMm', label: 'Postsirkel (mm i diameter)', type: 'range', min: 4, max: 10, step: 0.5, default: 6, showIf: (p) => p.controls > 0 },
  ],
};

const lengthOf = (pl) => pl.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - pl[i - 1][0], q[1] - pl[i - 1][1]) : 0), 0);

function dashed(pl, on, off) {
  const out = [];
  let cur = [pl[0]], left = on, drawing = true;
  for (let i = 1; i < pl.length; i++) {
    let a = pl[i - 1];
    const b = pl[i];
    let seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (seg > left) {
      const t = left / seg;
      const m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (drawing) { cur.push(m); out.push(cur); } else cur = [m];
      drawing = !drawing;
      seg -= left;
      a = m;
      left = drawing ? on : off;
    }
    left -= seg;
    if (drawing) cur.push(b);
  }
  if (drawing && cur.length > 1) out.push(cur);
  return out;
}

function circle(cx, cy, r, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
  return pts;
}

export function generate({ boundsMm: b, params: p, mapData: map, rng, progress }) {
  if (!map?.elevation) return [];
  const res = p.gridResolutionMm ?? 0.6;
  const grid = elevationGrid(map, b, res, p.smoothing ?? 1);
  const mpm = map.view?.metersPerMm ?? 10;
  progress?.(0.15);
  let lo = Infinity, hi = -Infinity;
  for (const v of grid.data) { if (v > 0 && v < lo) lo = v; if (v > hi) hi = v; }
  if (!Number.isFinite(lo)) lo = 0;
  const step = p.contourM > 0 ? p.contourM : Math.max(1, Math.min(20, niceStep((hi - lo) / 22)));
  const tidy = (pl) => clipPolyline(pl, b).map((q) => { const s = simplify(q, 0.08); return s.length > 3 ? chaikin(s, 1) : s; }).filter((q) => lengthOf(q) > 1.2);

  // Høydekurver (brune), tellekurver og hjelpekurver
  const contours = [], index = [], form = [];
  const every = Math.round(p.indexEvery ?? 5);
  for (let lev = Math.ceil(Math.max(step, lo) / step) * step, n = Math.round(lev / step); lev <= hi; lev += step, n++) {
    const lines = isolines(grid, lev, { padValue: -1e9 }).flatMap(tidy);
    (every > 0 && n % every === 0 ? index : contours).push(...lines);
  }
  const grad = gradients(grid, mpm);
  if (p.formLines !== false && (hi - lo) / step < 80) {
    // Hjelpekurver bare der terrenget er flatt (kurvene ligger langt fra hverandre)
    const flatMax = Math.atan(step / (mpm * 6)) * (180 / Math.PI); // mer enn 6 mm mellom kurvene
    for (let lev = Math.ceil(lo / step) * step + step / 2; lev <= hi; lev += step) {
      for (const pl of isolines(grid, lev, { padValue: -1e9 }).flatMap(tidy)) {
        const mid = pl[Math.floor(pl.length / 2)];
        const fx = Math.floor((mid[0] - grid.x0) / grid.cellMm), fy = Math.floor((mid[1] - grid.y0) / grid.cellMm);
        const k = Math.max(0, Math.min(grid.rows - 1, fy)) * grid.cols + Math.max(0, Math.min(grid.cols - 1, fx));
        if (grad.slope[k] < flatMax) form.push(...dashed(pl, 2.5, 0.6));
      }
    }
  }
  progress?.(0.4);

  // Stup: bratte celler, som korte svarte streker langs kurvene med tagger nedover
  const black = [];
  const cliffDeg = p.cliffDeg ?? 45;
  const spacing = 1.6;
  for (let y = b.y + spacing / 2; y < b.y + b.h; y += spacing)
    for (let x = b.x + spacing / 2; x < b.x + b.w; x += spacing) {
      const i = Math.floor((x - grid.x0) / grid.cellMm), j = Math.floor((y - grid.y0) / grid.cellMm);
      const k = j * grid.cols + i;
      if (grad.slope[k] < cliffDeg || sampleAt(grid, x, y) <= 0) continue;
      const gl = Math.hypot(grad.gx[k], grad.gy[k]) || 1;
      const dx = grad.gx[k] / gl, dy = grad.gy[k] / gl; // oppover
      const tx = -dy, ty = dx;
      black.push([[x - tx * 0.9, y - ty * 0.9], [x + tx * 0.9, y + ty * 0.9]]);
      black.push([[x, y], [x - dx * 0.6, y - dy * 0.6]]);
    }

  // Vann: havet (under 0 m) og strandlinjen
  const blue = [];
  for (const pl of isolines(grid, 0, { padValue: -1e9 }).flatMap(tidy)) blue.push(pl);
  const seaTest = (x, y) => sampleAt(grid, x, y) < 0;
  const fillSp = p.fillSpacingMm ?? 0.9;
  const yellow = [], green = [];
  if (p.seaHatchMm > 0) blue.push(...hatchArea(b, 0, p.seaHatchMm, seaTest));

  // Kartdata fra OpenStreetMap
  const hasOsm = map.ways && map.ways.length;
  if (hasOsm) {
    const area = (filter) => map.project(['park', 'other', 'water', 'building'], filter).filter((pl) => pl.closed && pl.length > 3);
    if (p.showOpenLand !== false) {
      const rings = area((w) => w.land === 'open');
      if (rings.length) yellow.push(...hatchArea(b, 45, fillSp, (x, y) => insideRings(rings, x, y)));
    }
    if (p.showVegetation !== false) {
      const rings = area((w) => w.land === 'scrub');
      if (rings.length) green.push(...hatchArea(b, -45, fillSp, (x, y) => insideRings(rings, x, y)));
    }
    if (p.showMarsh !== false) {
      const rings = area((w) => w.land === 'marsh');
      if (rings.length) blue.push(...hatchArea(b, 0, fillSp * 1.4, (x, y) => insideRings(rings, x, y)).flatMap((l) => dashed(l, 1.2, 0.5)));
    }
    const water = map.project(['water']);
    for (const pl of water) blue.push(...clipPolyline(pl, b));
    const waterRings = water.filter((pl) => pl.closed && pl.length > 3);
    if (waterRings.length && p.seaHatchMm > 0) blue.push(...hatchArea(b, 0, p.seaHatchMm, (x, y) => insideRings(waterRings, x, y)));
    for (const pl of map.project(['waterway'])) blue.push(...clipPolyline(pl, b));
    for (const pl of map.project(['other'], (w) => w.land === 'cliff')) black.push(...clipPolyline(pl, b));
    if (p.showTracks !== false) {
      for (const pl of map.project(['motorway', 'primary'])) for (const q of clipPolyline(pl, b)) black.push(...offsetPair(q, 0.45));
      for (const pl of map.project(['residential'])) black.push(...clipPolyline(pl, b));
      for (const pl of map.project(['path'])) for (const q of clipPolyline(pl, b)) black.push(...dashed(q, 2, 0.5));
      for (const pl of map.project(['railway'])) black.push(...clipPolyline(pl, b));
      const houses = map.project(['building']).filter((pl) => pl.closed && pl.length > 3);
      for (const pl of houses) black.push(...clipPolyline(pl, b));
      if (houses.length) black.push(...hatchArea(b, 45, 0.3, (x, y) => insideRings(houses, x, y)));
    }
  }
  progress?.(0.75);

  // Nordlinjer (svarte eller blå på ekte kart); her blå, så de skiller seg fra stier
  const north = [];
  if (p.northLinesMm > 0 && map.view) {
    const [la, lo2] = map.view.center;
    const p0 = map.view.project(la, lo2), p1 = map.view.project(la + 0.01, lo2);
    const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    const deg = (ang * 180) / Math.PI;
    north.push(...hatchArea(b, deg, p.northLinesMm, () => true, p.northLinesMm / 2));
  }

  // Løype: start, poster og mål (lilla)
  const course = [];
  const nCtrl = Math.round(p.controls || 0);
  if (nCtrl > 0) {
    const R = typeof rng === 'function' ? rng : () => rng.random();
    const r = (p.controlCircleMm ?? 6) / 2;
    const pts = [];
    const minD = Math.min(b.w, b.h) / (Math.sqrt(nCtrl + 2) * 1.2);
    for (let tries = 0; pts.length < nCtrl + 2 && tries < 4000; tries++) {
      const q = [b.x + r * 3 + R() * (b.w - r * 6), b.y + r * 3 + R() * (b.h - r * 6)];
      if (sampleAt(grid, q[0], q[1]) <= 0.5) continue; // ikke i havet
      if (pts.every((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) > (tries > 3000 ? minD / 2 : minD))) pts.push(q);
    }
    // Rekkefølge: grådig nærmeste nabo, start først
    const order = [pts.shift()];
    while (pts.length) {
      const last = order[order.length - 1];
      let bi = 0, bd = Infinity;
      pts.forEach((q, i) => { const d = Math.hypot(q[0] - last[0], q[1] - last[1]); if (d < bd) { bd = d; bi = i; } });
      order.push(pts.splice(bi, 1)[0]);
    }
    order.forEach((q, i) => {
      if (i === 0) {
        const s = r * 1.15;
        const nx = order[1] ? Math.atan2(order[1][1] - q[1], order[1][0] - q[0]) : 0;
        const tri = [0, 1, 2, 0].map((k) => [q[0] + s * Math.cos(nx + (k * 2 * Math.PI) / 3), q[1] + s * Math.sin(nx + (k * 2 * Math.PI) / 3)]);
        course.push(tri);
      } else if (i === order.length - 1) {
        course.push(circle(q[0], q[1], r * 0.8), circle(q[0], q[1], r * 1.2));
      } else {
        course.push(circle(q[0], q[1], r));
        course.push(...textPolylines(String(i), q[0] + r * 1.1, q[1] - r * 0.7, r * 0.9, { align: 'left' }));
      }
      if (i > 0) {
        const a = order[i - 1];
        const d = Math.hypot(q[0] - a[0], q[1] - a[1]);
        const ra = i === 1 ? r * 1.2 : r, rb = i === order.length - 1 ? r * 1.3 : r;
        if (d > ra + rb + 1) {
          const ux = (q[0] - a[0]) / d, uy = (q[1] - a[1]) / d;
          course.push([[a[0] + ux * (ra + 0.4), a[1] + uy * (ra + 0.4)], [q[0] - ux * (rb + 0.4), q[1] - uy * (rb + 0.4)]]);
        }
      }
    });
  }

  const layers = [];
  const add = (layerIndex, name, color, polylines) => polylines.length && layers.push({ layerIndex, name, color, polylines });
  add(0, 'Høydekurver (brun)', ISOM.brown, [...contours, ...index.flatMap((pl) => offsetPair(pl, 0.12)), ...form]);
  add(1, 'Vann og myr (blå)', ISOM.blue, [...blue, ...north]);
  add(2, 'Stup, stier og bygninger (svart)', ISOM.black, black);
  add(3, 'Åpen mark (gul)', ISOM.yellow, yellow);
  add(4, 'Tett vegetasjon (grønn)', ISOM.green, green);
  add(5, 'Løype (lilla)', ISOM.purple, course);
  return layers;
}

/** To parallelle linjer (bred strek eller vei med kanter). */
function offsetPair(pl, d) {
  const out = [[], []];
  for (let i = 0; i < pl.length; i++) {
    const a = pl[Math.max(0, i - 1)], c = pl[Math.min(pl.length - 1, i + 1)];
    const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    out[0].push([pl[i][0] + nx * d, pl[i][1] + ny * d]);
    out[1].push([pl[i][0] - nx * d, pl[i][1] - ny * d]);
  }
  return out;
}
