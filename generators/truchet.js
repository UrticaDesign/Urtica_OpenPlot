// generators/truchet.js
// Truchet-fliser (Kategori 3 #4): kvadratiske fliser med kvartsirkelbuer, diagonaler, konsentriske
// buer, flerskala-fliser eller trekanter med skravering. Orienteringen er tilfeldig eller styrt av støy.

import { clipPolyline } from '../core/clipper.js';

export const meta = {
  id: 'truchet',
  name: 'Truchet-fliser',
  category: 'Geometri og matte',
  params: [
    { key: 'tileSizeMm', label: 'Flisstørrelse (mm)', type: 'range', min: 3, max: 40, step: 0.5, default: 10 },
    { key: 'style', label: 'Stil', type: 'select', options: ['quarter-arcs', 'concentric-arcs', 'diagonals', 'multi-scale', 'triangular'], labels: { 'quarter-arcs': 'Kvartsirkler', 'concentric-arcs': 'Konsentriske buer', diagonals: 'Diagonaler', 'multi-scale': 'Flerskala', triangular: 'Trekanter med skravering' }, default: 'concentric-arcs' },
    { key: 'concentricCount', label: 'Antall buer per hjørne', type: 'range', min: 1, max: 8, step: 1, default: 3, showIf: { style: ['concentric-arcs', 'multi-scale'] } },
    { key: 'arcSegments', label: 'Punkter per bue', type: 'range', min: 6, max: 32, step: 1, default: 12, showIf: { style: ['quarter-arcs', 'concentric-arcs', 'multi-scale'] } },
    { key: 'multiScaleLevels', label: 'Flerskala: nivåer', type: 'range', min: 1, max: 3, step: 1, default: 2, showIf: { style: 'multi-scale' } },
    { key: 'orientationBias', label: 'Skjevhet i orienteringen', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'noiseControlled', label: 'Styr orienteringen med støy', type: 'checkbox', default: false },
    { key: 'noiseScale', label: 'Støyskala', type: 'range', min: 0.005, max: 0.2, step: 0.005, default: 0.04, showIf: { noiseControlled: true } },
    { key: 'hatchSpacingMm', label: 'Skravering: avstand (mm)', type: 'range', min: 0.5, max: 3, step: 0.05, default: 1, showIf: { style: 'triangular' } },
    { key: 'showTileGrid', label: 'Vis flisrutenett', type: 'checkbox', default: false },
    { key: 'separateLayers', label: 'Rutenett og skravering på egne lag', type: 'checkbox', default: true },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const s = p.tileSizeMm;
  const cols = Math.max(1, Math.floor(b.w / s));
  const rows = Math.max(1, Math.floor(b.h / s));
  const ox = b.x + (b.w - cols * s) / 2;
  const oy = b.y + (b.h - rows * s) / 2;
  const main = [];
  const hatch = [];
  const grid = [];
  const flip = (x, y) => (p.noiseControlled ? noise.noise01(x * p.noiseScale, y * p.noiseScale) : rng.random()) < p.orientationBias;
  const arc = (cx, cy, r, a0, a1) => {
    const n = Math.max(3, Math.round(p.arcSegments * Math.min(1.5, r / (s / 2))));
    return Array.from({ length: n + 1 }, (_, k) => {
      const a = a0 + ((a1 - a0) * k) / n;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    });
  };
  const H = Math.PI / 2;
  const arcsTile = (x, y, size, f, count) => {
    // To motstående hjørner får buer; f bytter hvilket par
    const corners = f ? [[x, y, 0], [x + size, y + size, 2]] : [[x + size, y, 1], [x, y + size, 3]];
    for (const [cx, cy, q] of corners) {
      for (let c = 1; c <= count; c++) {
        const r = (size * c) / (count + 1);
        main.push(arc(cx, cy, r, q * H, (q + 1) * H));
      }
    }
  };
  const tile = (x, y, size, depth) => {
    if (p.style === 'multi-scale' && depth < p.multiScaleLevels - 1 && rng.random() < 0.35) {
      const h = size / 2;
      for (const [dx, dy] of [[0, 0], [h, 0], [0, h], [h, h]]) tile(x + dx, y + dy, h, depth + 1);
      return;
    }
    const f = flip(x + size / 2, y + size / 2);
    if (p.showTileGrid) grid.push([[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]);
    if (p.style === 'diagonals') main.push(f ? [[x, y], [x + size, y + size]] : [[x + size, y], [x, y + size]]);
    else if (p.style === 'triangular') {
      main.push(f ? [[x, y], [x + size, y + size]] : [[x + size, y], [x, y + size]]);
      // Skraver den ene trekanten med linjer parallelle med en side
      const sp = p.hatchSpacingMm;
      for (let t = sp; t < size; t += sp) {
        if (f) hatch.push([[x + t, y], [x + size, y + size - t]].map(([a, c]) => [a, c]));
        else hatch.push([[x, y + t], [x + size - t, y + size]]);
      }
    } else arcsTile(x, y, size, f, p.style === 'quarter-arcs' ? 1 : Math.round(p.concentricCount));
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) tile(ox + i * s, oy + j * s, s, 0);
  const clip = (a) => a.flatMap((pl) => clipPolyline(pl, b));
  if (!p.separateLayers) return [{ layerIndex: 0, name: 'Truchet', polylines: clip([...main, ...hatch, ...grid]) }];
  return [
    { layerIndex: 0, name: 'Fliser', polylines: clip(main) },
    { layerIndex: 1, name: 'Skravering', polylines: clip(hatch) },
    { layerIndex: 2, name: 'Rutenett', polylines: clip(grid) },
  ].filter((l) => l.polylines.length);
}
