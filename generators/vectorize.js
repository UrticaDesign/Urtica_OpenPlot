// generators/vectorize.js
// Vektorisering (Trace): gjør et bilde om til rene vektorkonturer, omtrent som «Trace bitmap»
// i Inkscape, men laget for penplotter:
//   - terskel: én lysstyrkegrense → konturer
//   - flere nivåer: posterisering i N toner, hvert nivå på eget lag
//   - kanter: senterlinjer langs kanter (DoG/Canny/Sobel)
//   - farger: k-means fargeseparasjon, hver farge på eget lag (egen penn)
// Alle moduser kan få skravering inni flatene, og opprydding (utjevning, forenkling, småflekker).

import { isolines, polygonArea } from '../core/marchingSquares.js';
import { sampleGrid, detectEdgeLines } from '../core/edgeTrace.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { chaikin, simplify, length, isClosed } from '../core/polyline.js';
import { hatchRegion } from '../core/hatching.js';

export const meta = {
  id: 'vectorize',
  name: 'Vektorisering (trace)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'mode', label: 'Modus', type: 'select', options: ['multilevel', 'threshold', 'edges', 'color'], labels: { threshold: 'Terskel (én grense)', multilevel: 'Flere tonenivåer', edges: 'Kanter (senterlinjer)', color: 'Farger (separasjon)' }, default: 'multilevel' },
    { key: 'resolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.2, max: 1.5, step: 0.05, default: 0.4 },
    { key: 'presmoothing', label: 'Forhåndsutjevning (blur)', type: 'range', min: 0, max: 10, step: 0.1, default: 1 },

    { type: 'heading', label: 'Terskel og nivåer' },
    { key: 'thresholdLevel', label: 'Terskel (mørkhet)', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: 0.5, showIf: { mode: 'threshold' } },
    { key: 'levels', label: 'Antall nivåer', type: 'range', min: 2, max: 8, step: 1, default: 4, showIf: { mode: 'multilevel' } },
    { key: 'levelDistribution', label: 'Fordeling av nivåer', type: 'select', options: ['even', 'equalize'], labels: { even: 'Jevn', equalize: 'Etter bildets toner' }, default: 'equalize', showIf: { mode: 'multilevel' } },
    { key: 'minLevel', label: 'Lyseste nivå', type: 'range', min: 0.02, max: 0.5, step: 0.01, default: 0.12, showIf: { mode: 'multilevel' } },
    { key: 'maxLevel', label: 'Mørkeste nivå', type: 'range', min: 0.5, max: 0.98, step: 0.01, default: 0.85, showIf: { mode: 'multilevel' } },

    { type: 'heading', label: 'Farger og kanter' },
    { key: 'colorCount', label: 'Antall farger', type: 'range', min: 2, max: 6, step: 1, default: 3, showIf: { mode: 'color' } },
    { key: 'ignoreLightest', label: 'Hopp over lyseste farge (papir)', type: 'checkbox', default: true, showIf: { mode: 'color' } },
    { key: 'edgeMethod', label: 'Kantmetode', type: 'select', options: ['dog', 'canny', 'sobel'], labels: { dog: 'DoG', canny: 'Canny', sobel: 'Sobel' }, default: 'canny', showIf: { mode: 'edges' } },
    { key: 'edgeSensitivity', label: 'Kantfølsomhet', type: 'range', min: 0.05, max: 1, step: 0.01, default: 0.5, showIf: { mode: 'edges' } },

    { type: 'heading', label: 'Utfylling' },
    { key: 'drawOutlines', label: 'Tegn omriss', type: 'checkbox', default: true, showIf: { mode: '!edges' } },
    { key: 'fillMode', label: 'Fyll', type: 'select', options: ['none', 'hatch', 'cross-hatch'], labels: { none: 'Ingen', hatch: 'Skravering', 'cross-hatch': 'Kryss-skravering' }, default: 'hatch', showIf: { mode: '!edges' } },
    { key: 'hatchSpacingMm', label: 'Linjeavstand (mm)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1.2, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'darkerIsDenser', label: 'Tettere i mørke nivåer', type: 'checkbox', default: true, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'hatchAngleDeg', label: 'Skraveringsvinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'hatchAngleStepDeg', label: 'Vinkelendring per nivå (°)', type: 'range', min: 0, max: 90, step: 1, default: 30, showIf: { mode: '!edges', fillMode: '!none' } },

    { type: 'heading', label: 'Opprydding og lag' },
    { key: 'smoothingPasses', label: 'Glatting av kurver', type: 'range', min: 0, max: 4, step: 1, default: 2 },
    { key: 'simplifyToleranceMm', label: 'Forenkling (mm)', type: 'range', min: 0.02, max: 1, step: 0.01, default: 0.1 },
    { key: 'minAreaMm2', label: 'Fjern flekker mindre enn (mm²)', type: 'range', min: 0, max: 50, step: 0.5, default: 3, showIf: { mode: '!edges' } },
    { key: 'minLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 2 },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['per-level', 'single'], labels: { 'per-level': 'Ett lag per nivå/farge', single: 'Alt på ett lag' }, default: 'per-level' },
  ],
};

function gridAt(grid, x, y) {
  const i = Math.floor((x - grid.x0) / grid.cellMm);
  const j = Math.floor((y - grid.y0) / grid.cellMm);
  if (i < 0 || j < 0 || i >= grid.cols || j >= grid.rows) return 0;
  return grid.data[j * grid.cols + i];
}

function cleanup(lines, p) {
  const out = [];
  for (let pl of lines) {
    const closed = isClosed(pl, 1e-6);
    if (closed && p.minAreaMm2 > 0 && polygonArea(pl) < p.minAreaMm2) continue;
    if (p.smoothingPasses > 0) pl = chaikin(pl, p.smoothingPasses);
    pl = simplify(pl, p.simplifyToleranceMm);
    if (pl.length < 2 || length(pl) < p.minLengthMm) continue;
    out.push(pl);
  }
  return out;
}

function toHex(r, g, b) {
  const h = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Deterministisk k-means (k-means++ start) på RGB-verdier. */
function kmeans(samples, k, rng, iterations = 12) {
  const centers = [samples[rng.int(0, samples.length - 1)].slice()];
  while (centers.length < k) {
    const d2 = samples.map((s) => Math.min(...centers.map((c) => (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2)));
    const total = d2.reduce((a, b) => a + b, 0) || 1;
    let r = rng.random() * total;
    let idx = 0;
    while (idx < d2.length - 1 && (r -= d2[idx]) > 0) idx++;
    centers.push(samples[idx].slice());
  }
  for (let it = 0; it < iterations; it++) {
    const sum = centers.map(() => [0, 0, 0, 0]);
    for (const s of samples) {
      let best = 0;
      let bd = Infinity;
      centers.forEach((c, ci) => {
        const d = (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2;
        if (d < bd) {
          bd = d;
          best = ci;
        }
      });
      sum[best][0] += s[0];
      sum[best][1] += s[1];
      sum[best][2] += s[2];
      sum[best][3]++;
    }
    centers.forEach((c, ci) => {
      if (sum[ci][3]) for (let q = 0; q < 3; q++) c[q] = sum[ci][q] / sum[ci][3];
    });
  }
  return centers;
}

export function generate({ boundsMm, params: p, rng, imageSampler: img, progress }) {
  const res = p.resolutionMm;
  const layers = new Map();
  const add = (idx, name, color, lines) => {
    const li = p.layerMode === 'single' ? 0 : Math.min(5, idx);
    if (!layers.has(li)) layers.set(li, { layerIndex: li, name: p.layerMode === 'single' ? 'Vektor' : name, color, polylines: [] });
    const L = layers.get(li);
    for (const pl of lines) L.polylines.push(pl);
  };

  const hatchFor = (test, levelIdx, levelCount) => {
    if (p.fillMode === 'none') return [];
    const t = levelCount <= 1 ? 1 : levelIdx / (levelCount - 1);
    const spacing = p.darkerIsDenser ? p.hatchSpacingMm * (1.6 - 1.1 * t) : p.hatchSpacingMm;
    const angle = p.hatchAngleDeg + levelIdx * p.hatchAngleStepDeg;
    let runs = hatchRegion(boundsMm, (angle * Math.PI) / 180, Math.max(0.25, spacing), test, { sampleMm: Math.min(0.3, res), phase: rng.random() * spacing });
    if (p.fillMode === 'cross-hatch') {
      runs = runs.concat(hatchRegion(boundsMm, ((angle + 90) * Math.PI) / 180, Math.max(0.25, spacing), test, { sampleMm: Math.min(0.3, res), phase: rng.random() * spacing }));
    }
    return runs.map((r) => [r[0], r[r.length - 1]]); // rette linjer: bare endepunkter
  };

  if (p.mode === 'edges') {
    const grid = sampleGrid(boundsMm, res, (x, y) => img.sampleBrightness(x, y));
    progress?.(0.3);
    const lines = detectEdgeLines(grid, { method: p.edgeMethod, sensitivity: p.edgeSensitivity, blurCells: Math.max(0.5, p.presmoothing) });
    add(0, 'Kanter', '#000000', cleanup(lines, { ...p, minAreaMm2: 0 }));
  } else if (p.mode === 'color') {
    const ch = (c) => sampleGrid(boundsMm, res, (x, y) => img.sampleChannel(x, y, c));
    const R = ch('r');
    const G = ch('g');
    const B = ch('b');
    const n = R.data.length;
    const stride = Math.max(1, Math.floor(n / 6000));
    const samples = [];
    for (let i = 0; i < n; i += stride) samples.push([R.data[i], G.data[i], B.data[i]]);
    const centers = kmeans(samples, Math.round(p.colorCount), rng);
    // Sorter fra lys til mørk
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    centers.sort((a, b) => lum(b) - lum(a));
    const labels = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bd = Infinity;
      centers.forEach((c, ci) => {
        const d = (R.data[i] - c[0]) ** 2 + (G.data[i] - c[1]) ** 2 + (B.data[i] - c[2]) ** 2;
        if (d < bd) {
          bd = d;
          best = ci;
        }
      });
      labels[i] = best;
    }
    progress?.(0.4);
    const start = p.ignoreLightest ? 1 : 0;
    for (let k = start; k < centers.length; k++) {
      let mask = new Float32Array(n);
      for (let i = 0; i < n; i++) mask[i] = labels[i] === k ? 1 : 0;
      if (p.presmoothing > 0) mask = gaussianBlur(mask, R.cols, R.rows, p.presmoothing);
      const mgrid = { ...R, data: mask };
      const lines = [];
      if (p.drawOutlines) lines.push(...cleanup(isolines(mgrid, 0.5, { padValue: 0 }), p));
      lines.push(...hatchFor((x, y) => gridAt(mgrid, x, y) >= 0.5, k - start, centers.length - start));
      const c = centers[k];
      add(k - start, `Farge ${k - start + 1}`, toHex(c[0], c[1], c[2]), lines);
      progress?.(0.4 + (0.6 * (k + 1)) / centers.length);
    }
  } else {
    // Terskel / flere nivåer på mørkhet
    let grid = sampleGrid(boundsMm, res, (x, y) => img.sampleDarkness(x, y));
    if (p.presmoothing > 0) grid = { ...grid, data: gaussianBlur(grid.data, grid.cols, grid.rows, p.presmoothing) };
    progress?.(0.3);
    let thresholds;
    if (p.mode === 'threshold') thresholds = [p.thresholdLevel];
    else {
      const L = Math.round(p.levels);
      const lo = Math.min(p.minLevel, p.maxLevel);
      const hi = Math.max(p.minLevel, p.maxLevel);
      if (p.levelDistribution === 'equalize') {
        // Nivåer etter kvantiler av de mørke pikslene, så hvert nivå dekker like mye av bildet
        const vals = Array.from(grid.data).filter((v) => v >= lo && v <= hi).sort((a, b) => a - b);
        thresholds = vals.length > L
          ? Array.from({ length: L }, (_, k) => vals[Math.floor((k / L) * (vals.length - 1))])
          : Array.from({ length: L }, (_, k) => lo + ((hi - lo) * k) / Math.max(1, L - 1));
      } else {
        thresholds = Array.from({ length: L }, (_, k) => lo + ((hi - lo) * k) / Math.max(1, L - 1));
      }
    }
    thresholds.forEach((t, k) => {
      const lines = [];
      if (p.drawOutlines) lines.push(...cleanup(isolines(grid, t, { padValue: 0 }), p));
      lines.push(...hatchFor((x, y) => gridAt(grid, x, y) >= t, k, thresholds.length));
      const g = Math.round(200 - (170 * (k + 1)) / thresholds.length);
      add(k, `Nivå ${k + 1}`, thresholds.length > 1 ? toHex(g / 255, g / 255, g / 255) : '#000000', lines);
      progress?.(0.3 + (0.7 * (k + 1)) / thresholds.length);
    });
  }
  return [...layers.values()];
}
