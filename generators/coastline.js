// generators/coastline.js
// Kystlinje, fjorder og vannbølger (Kategori 10 #4). Strandlinjen hentes fra høydedataene
// (0 m-koten; Terrarium har havdybde), så den virker uten OSM. Bølger ut i vannet er
// avstandskoter fra land; land eller vann kan skraveres.

import { isolines, polygonArea } from '../core/marchingSquares.js';
import { hatchRegion } from '../core/hatching.js';
import { simplify, chaikin } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { elevationGrid } from './topoContours.js';

export const meta = {
  id: 'coastline',
  name: 'Kystlinje og vannbølger',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['dem'],
  params: [
    { key: 'waterRippleCount', label: 'Antall bølgelinjer', type: 'range', min: 0, max: 12, step: 1, default: 5 },
    { key: 'rippleSpacingMm', label: 'Avstand mellom bølgene (mm)', type: 'range', min: 0.8, max: 5, step: 0.1, default: 1.4 },
    { key: 'rippleGrowthFactor', label: 'Bølgene sprer seg (vekst)', type: 'range', min: 1, max: 1.5, step: 0.01, default: 1.15 },
    { key: 'hatchLand', label: 'Skraver land', type: 'checkbox', default: false },
    { key: 'hatchWater', label: 'Skraver vann', type: 'checkbox', default: false },
    { key: 'hatchSpacingMm', label: 'Skraveringsavstand (mm)', type: 'range', min: 0.8, max: 4, step: 0.1, default: 1.5, showIf: (p) => p.hatchLand || p.hatchWater },
    { key: 'hatchAngleDeg', label: 'Skraveringsvinkel (°)', type: 'range', min: 0, max: 180, step: 1, default: 45, showIf: (p) => p.hatchLand || p.hatchWater },
    { key: 'minIslandAreaMm2', label: 'Fjern øyer mindre enn (mm²)', type: 'range', min: 0, max: 20, step: 0.5, default: 1.5 },
    { key: 'gridResolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.3, max: 2, step: 0.05, default: 0.5 },
    { key: 'includeLakes', label: 'Innsjøer fra OSM (når kartdata har det)', type: 'checkbox', default: true },
  ],
};

/** Avstand (i celler) til nærmeste land-celle: to-pass chamfer-avstand. */
function distanceToLand(land, W, H) {
  const INF = 1e9;
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = land[i] ? 0 : INF;
  const a = 1;
  const c = Math.SQRT2;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      let m = d[i];
      if (x > 0) m = Math.min(m, d[i - 1] + a);
      if (y > 0) {
        m = Math.min(m, d[i - W] + a);
        if (x > 0) m = Math.min(m, d[i - W - 1] + c);
        if (x < W - 1) m = Math.min(m, d[i - W + 1] + c);
      }
      d[i] = m;
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!d[i]) continue;
      let m = d[i];
      if (x < W - 1) m = Math.min(m, d[i + 1] + a);
      if (y < H - 1) {
        m = Math.min(m, d[i + W] + a);
        if (x < W - 1) m = Math.min(m, d[i + W + 1] + c);
        if (x > 0) m = Math.min(m, d[i + W - 1] + c);
      }
      d[i] = m;
    }
  return d;
}

export function generate({ boundsMm: b, params: p, mapData: map, progress }) {
  if (!map?.elevation) return [];
  const res = p.gridResolutionMm;
  const grid = elevationGrid(map, b, res, 1);
  const W = grid.cols;
  const H = grid.rows;
  progress?.(0.25);
  // Klipp først (rutenettet går utenfor arket), så forenkle og glatt hver bit
  const smoothAll = (pl) =>
    clipPolyline(pl, b).map((q) => {
      const s = simplify(q, map.simplifyMm);
      return s.length > 3 ? chaikin(s, 1) : s;
    });
  // Strandlinjen; små øyer (lukkede kurver med lite areal) fjernes
  const coast = isolines(grid, 0.5, { padValue: -1 })
    .filter((pl) => {
      const closed = Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) < 1e-6;
      return !closed || Math.abs(polygonArea(pl)) >= p.minIslandAreaMm2;
    })
    .flatMap(smoothAll);
  const layers = [{ layerIndex: 0, color: '#000000', name: 'Kystlinje', polylines: coast }];
  const lakes = p.includeLakes ? map.project(['water', 'coastline']) : [];
  if (lakes.length) layers[0].polylines.push(...lakes);

  // Bølger: koter i avstandsfeltet ut fra land
  if (p.waterRippleCount > 0) {
    const land = new Uint8Array(W * H);
    for (let i = 0; i < land.length; i++) land[i] = grid.data[i] > 0.5 ? 1 : 0;
    const dist = distanceToLand(land, W, H);
    const dgrid = { ...grid, data: dist };
    const ripples = [];
    let off = p.rippleSpacingMm;
    let gap = p.rippleSpacingMm;
    for (let k = 0; k < p.waterRippleCount; k++) {
      for (const pl of isolines(dgrid, off / res, { padValue: 1e9 })) if (pl.length > 3) ripples.push(...smoothAll(pl));
      gap *= p.rippleGrowthFactor;
      off += gap;
    }
    layers.push({ layerIndex: 1, color: '#1c7ed6', name: 'Bølger', polylines: ripples });
  }
  progress?.(0.7);
  const isLand = (x, y) => {
    const i = Math.floor((x - b.x) / res);
    const j = Math.floor((y - b.y) / res);
    return i >= 0 && j >= 0 && i < W && j < H && grid.data[j * W + i] > 0.5;
  };
  const angle = (p.hatchAngleDeg * Math.PI) / 180;
  if (p.hatchLand) layers.push({ layerIndex: 2, color: '#000000', name: 'Skravur land', polylines: hatchRegion(b, angle, p.hatchSpacingMm, isLand, { sampleMm: res * 0.8 }) });
  if (p.hatchWater) layers.push({ layerIndex: 3, color: '#1c7ed6', name: 'Skravur vann', polylines: hatchRegion(b, angle + Math.PI / 2, p.hatchSpacingMm, (x, y) => !isLand(x, y), { sampleMm: res * 0.8 }) });
  progress?.(1);
  return layers;
}
