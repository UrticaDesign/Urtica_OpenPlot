// generators/noiseTopo.js
// Topografisk kart fra støy (Kategori 1 #2): et høydefelt av fBm-støy (valgfritt domenevridd og
// med øymaske) gjennom Marching Squares på L nivåer. Tellekurver eller fargeovergang på egne lag.

import { sampleGrid } from '../core/edgeTrace.js';
import { isolines } from '../core/marchingSquares.js';
import { chaikin, simplify, length } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';

export const meta = {
  id: 'noiseTopo',
  name: 'Topografisk kart (støy)',
  category: 'Terreng og bølger',
  params: [
    { key: 'levels', label: 'Antall koter', type: 'range', min: 4, max: 60, step: 1, default: 22 },
    { key: 'noiseType', label: 'Støytype', type: 'select', options: ['simplex', 'perlin', 'ridged', 'billow'], labels: { simplex: 'Simplex', perlin: 'Perlin', ridged: 'Rygget (fjell)', billow: 'Bølget (åser)' }, default: 'simplex' },
    { key: 'noiseScale', label: 'Støyskala', type: 'range', min: 0.002, max: 0.08, step: 0.001, default: 0.012 },
    { key: 'octaves', label: 'Oktaver', type: 'range', min: 1, max: 7, step: 1, default: 4 },
    { key: 'persistence', label: 'Persistens', type: 'range', min: 0.2, max: 0.8, step: 0.01, default: 0.5 },
    { key: 'lacunarity', label: 'Lakunaritet', type: 'range', min: 1.5, max: 3, step: 0.05, default: 2 },
    { key: 'domainWarpStrengthMm', label: 'Domenevridning (mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 8 },
    { key: 'islandMask', label: 'Øymaske (lavt mot kantene)', type: 'checkbox', default: false },
    { key: 'minThreshold', label: 'Laveste nivå', type: 'range', min: 0, max: 0.45, step: 0.01, default: 0.05 },
    { key: 'maxThreshold', label: 'Høyeste nivå', type: 'range', min: 0.55, max: 1, step: 0.01, default: 0.95 },
    { key: 'gridResolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.3, max: 4, step: 0.05, default: 0.8 },
    { key: 'smoothingPasses', label: 'Utjevning', type: 'range', min: 0, max: 4, step: 1, default: 2 },
    { key: 'minContourLengthMm', label: 'Fjern koter kortere enn (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 2 },
    { key: 'indexContourEvery', label: 'Tellekurve hver n-te kote (0 = av)', type: 'range', min: 0, max: 10, step: 1, default: 5, showIf: { layerMode: 'index-separate' } },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'index-separate', 'gradient-layers'], labels: { single: 'Ett lag', 'index-separate': 'Tellekurver på eget lag', 'gradient-layers': 'Høydebånd på tre lag' }, default: 'index-separate' },
  ],
};

export function generate({ boundsMm: b, params: p, noise }) {
  const s = p.noiseScale;
  const opt = { type: p.noiseType, octaves: p.octaves, persistence: p.persistence, lacunarity: p.lacunarity };
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const signed = p.noiseType === 'simplex' || p.noiseType === 'perlin';
  const height = (x, y) => {
    let wx = x;
    let wy = y;
    if (p.domainWarpStrengthMm > 0) {
      wx += p.domainWarpStrengthMm * noise.simplex2(x * s * 0.7 + 13.1, y * s * 0.7 - 7.7);
      wy += p.domainWarpStrengthMm * noise.simplex2(x * s * 0.7 - 21.4, y * s * 0.7 + 3.9);
    }
    let v = noise.fbm2(wx * s, wy * s, opt);
    if (signed) v = 0.5 + 0.5 * v * 1.3;
    if (p.islandMask) {
      const dx = (x - cx) / (b.w / 2);
      const dy = (y - cy) / (b.h / 2);
      v = v * 0.75 + 0.4 - 0.55 * (dx * dx + dy * dy);
    }
    return v;
  };
  const pad = p.gridResolutionMm * 2;
  const grid = sampleGrid({ x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad }, p.gridResolutionMm, height);
  const L = Math.round(p.levels);
  const lo = Math.min(p.minThreshold, p.maxThreshold);
  const hi = Math.max(p.minThreshold, p.maxThreshold);
  const layers = [[], [], []];
  const names = p.layerMode === 'gradient-layers' ? ['Lavland', 'Midt', 'Høyland'] : p.layerMode === 'index-separate' ? ['Koter', 'Tellekurver'] : ['Koter'];
  for (let k = 0; k < L; k++) {
    const level = lo + ((hi - lo) * (k + 0.5)) / L;
    let li = 0;
    if (p.layerMode === 'gradient-layers') li = Math.min(2, Math.floor((k / L) * 3));
    else if (p.layerMode === 'index-separate' && p.indexContourEvery > 0 && (k + 1) % Math.round(p.indexContourEvery) === 0) li = 1;
    for (const pl of isolines(grid, level))
      for (const q of clipPolyline(pl, b)) {
        const sm = simplify(p.smoothingPasses > 0 && q.length > 3 ? chaikin(q, Math.round(p.smoothingPasses)) : q, p.gridResolutionMm * 0.1);
        if (sm.length >= 2 && length(sm) >= p.minContourLengthMm) layers[li].push(sm);
      }
  }
  return names.map((name, i) => ({ layerIndex: i, name, polylines: layers[i] })).filter((l) => l.polylines.length);
}
