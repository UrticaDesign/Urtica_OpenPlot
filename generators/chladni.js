// generators/chladni.js
// Chladni-figurer (Kategori 8 #2): knutelinjene der en vibrerende plate står stille.
// Kvadratisk plate: cos(nπx)cos(mπy) ± cos(mπx)cos(nπy). Rund plate: Jₙ(k·r)·cos(nθ).
// Tegnes som knutelinjer (nivå 0), som ekstra konturbånd eller som «sand» (prikker nær linjene).

import { sampleGrid } from '../core/edgeTrace.js';
import { isolines } from '../core/marchingSquares.js';
import { chaikin, simplify, length } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { TAU } from '../core/machine.js';

export const meta = {
  id: 'chladni',
  name: 'Chladni-figurer',
  category: 'Fysikk og felt',
  seedless: true,
  params: [
    { key: 'plate', label: 'Plate', type: 'select', options: ['square', 'circle'], labels: { square: 'Kvadratisk', circle: 'Rund' }, default: 'square' },
    { key: 'n', label: 'Modus n', type: 'range', min: 1, max: 20, step: 1, default: 4 },
    { key: 'm', label: 'Modus m', type: 'range', min: 1, max: 20, step: 1, default: 9 },
    { key: 'mix', label: 'Blanding (−1 … 1)', type: 'range', min: -1, max: 1, step: 0.01, default: -1 },
    { key: 'drawMode', label: 'Tegn', type: 'select', options: ['nodal', 'contours', 'sand'], labels: { nodal: 'Knutelinjer', contours: 'Knutelinjer og konturbånd', sand: 'Sand (prikker)' }, default: 'nodal' },
    { key: 'contourCount', label: 'Konturbånd på hver side', type: 'range', min: 1, max: 20, step: 1, default: 6, showIf: { drawMode: 'contours' } },
    { key: 'contourSpread', label: 'Avstand mellom bånd', type: 'range', min: 0.02, max: 0.5, step: 0.01, default: 0.12, showIf: { drawMode: 'contours' } },
    { key: 'sandDots', label: 'Sandkorn', type: 'range', min: 1000, max: 60000, step: 500, default: 14000, showIf: { drawMode: 'sand' } },
    { key: 'sandWidth', label: 'Sandbredde', type: 'range', min: 0.01, max: 0.3, step: 0.005, default: 0.06, showIf: { drawMode: 'sand' } },
    { key: 'resolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.2, max: 2, step: 0.05, default: 0.5 },
    { key: 'drawPlate', label: 'Tegn plata', type: 'checkbox', default: true },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'nodal-separate'], labels: { single: 'Ett lag', 'nodal-separate': 'Knutelinjer, bånd og plate hver for seg' }, default: 'nodal-separate' },
  ],
};

// Besselfunksjon Jₙ(x) via integralformen (trapes, 48 punkter)
function besselJ(n, x) {
  const K = 48;
  let s = 0;
  for (let i = 0; i <= K; i++) {
    const t = (i / K) * Math.PI;
    s += (i === 0 || i === K ? 0.5 : 1) * Math.cos(n * t - x * Math.sin(t));
  }
  return s / K;
}

// Omtrentlig m-te nullpunkt av Jₙ (McMahon) – brukes for å få rand = knutelinje på den runde plata
function besselZero(n, m) {
  const beta = (m + n / 2 - 0.25) * Math.PI;
  const mu = 4 * n * n;
  let x = beta - (mu - 1) / (8 * beta);
  // Newton-forfining
  for (let i = 0; i < 8; i++) {
    const f = besselJ(n, x);
    const d = (besselJ(n - 1, x) - besselJ(n + 1, x)) / 2;
    if (Math.abs(d) < 1e-9) break;
    x -= f / d;
  }
  return x;
}

export function generate({ boundsMm: b, params: p, rng }) {
  const S = Math.min(b.w, b.h) * 0.96;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const half = S / 2;
  const n = Math.round(p.n);
  const m = Math.round(p.m);
  let field;
  let inside;
  if (p.plate === 'circle') {
    const k = besselZero(n, m);
    // Tabell over Jₙ(k·r) for fart
    const T = 2048;
    const tab = new Float32Array(T + 1);
    for (let i = 0; i <= T; i++) tab[i] = besselJ(n, (i / T) * k * 1.2);
    field = (x, y) => {
      const dx = (x - cx) / half;
      const dy = (y - cy) / half;
      const r = Math.hypot(dx, dy);
      const j = tab[Math.min(T, Math.round((r / 1.2) * T))];
      const th = Math.atan2(dy, dx);
      return j * (Math.cos(n * th) + p.mix * 0.5 * Math.sin(n * th)) * 3;
    };
    inside = (x, y) => Math.hypot(x - cx, y - cy) <= half;
  } else {
    field = (x, y) => {
      const u = (x - (cx - half)) / S;
      const v = (y - (cy - half)) / S;
      return Math.cos(n * Math.PI * u) * Math.cos(m * Math.PI * v) + p.mix * Math.cos(m * Math.PI * u) * Math.cos(n * Math.PI * v);
    };
    inside = (x, y) => Math.abs(x - cx) <= half && Math.abs(y - cy) <= half;
  }

  const plateLines = [];
  if (p.plate === 'circle') {
    const ring = [];
    for (let i = 0; i <= 360; i++) ring.push([cx + half * Math.cos((i / 360) * TAU), cy + half * Math.sin((i / 360) * TAU)]);
    plateLines.push(ring);
  } else
    plateLines.push([
      [cx - half, cy - half],
      [cx + half, cy - half],
      [cx + half, cy + half],
      [cx - half, cy + half],
      [cx - half, cy - half],
    ]);

  const nodal = [];
  const bands = [];
  const sand = [];
  if (p.drawMode === 'sand') {
    const N = Math.round(p.sandDots);
    const w = p.sandWidth;
    const d = 0.15;
    let tries = 0;
    while (sand.length < N && tries < N * 60) {
      tries++;
      const x = cx + rng.range(-half, half);
      const y = cy + rng.range(-half, half);
      if (!inside(x, y)) continue;
      const f = field(x, y);
      if (rng.random() < Math.exp(-(f * f) / (2 * w * w))) {
        const a = rng.range(0, Math.PI);
        sand.push([[x - d * Math.cos(a), y - d * Math.sin(a)], [x + d * Math.cos(a), y + d * Math.sin(a)]]);
      }
    }
  } else {
    // Skjevt plassert rutenett unngår at gitterpunkter havner nøyaktig på symmetriske knutelinjer
    const box = { x: cx - half - 1.137, y: cy - half - 1.291, w: S + 2.6, h: S + 2.6 };
    // Feltet regnes også litt utenfor plata, så linjene går rent ut til kanten før de klippes
    const grid = sampleGrid(box, p.resolutionMm, field);
    const tidy = (pls) =>
      pls
        .map((pl) => simplify(chaikin(pl, 1), 0.04))
        .flatMap((pl) => clipToPlate(pl, inside))
        .filter((pl) => length(pl) > 1);
    nodal.push(...tidy(isolines(grid, 1e-7)));
    if (p.drawMode === 'contours') {
      for (let k = 1; k <= Math.round(p.contourCount); k++)
        for (const s of [-1, 1]) bands.push(...tidy(isolines(grid, s * k * p.contourSpread + 1e-7)));
    }
  }
  const clip = (pls) => pls.flatMap((pl) => clipPolyline(pl, b));
  if (p.layerMode === 'nodal-separate')
    return [
      { layerIndex: 0, name: p.drawMode === 'sand' ? 'Sand' : 'Knutelinjer', polylines: clip(p.drawMode === 'sand' ? sand : nodal) },
      { layerIndex: 1, name: 'Konturbånd', polylines: clip(bands) },
      { layerIndex: 2, name: 'Plate', polylines: p.drawPlate ? clip(plateLines) : [] },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Chladni', polylines: clip([...nodal, ...bands, ...sand, ...(p.drawPlate ? plateLines : [])]) }];
}

// Klipper en linje mot plata (bare biter som ligger inne)
function clipToPlate(pl, inside) {
  const out = [];
  let cur = [];
  for (const q of pl) {
    if (inside(q[0], q[1])) cur.push(q);
    else if (cur.length) {
      if (cur.length > 1) out.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}
