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
import { chaikin, simplify, length, isClosed, resample } from '../core/polyline.js';
import { fillRings, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';
import { handStroke, splitIntoStrokes } from '../core/hatching.js';
import { joinPolylines, redworkRoute } from '../core/optimizer.js';
import { TONE_PARAMS, makeTone } from '../core/toneControls.js';

// Fyllmønstre som passer i flater fra et bilde (25. des.: flere justeringsverktøy)
const VEC_PATTERNS = FILL_PATTERNS.filter((k) => k !== 'parallel' && k !== 'cross');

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
    { key: 'fillMode', label: 'Fyll', type: 'select', options: ['none', 'hatch', 'cross-hatch', 'pattern'], labels: { none: 'Ingen', hatch: 'Skravering', 'cross-hatch': 'Kryss-skravering', pattern: 'Mønster' }, default: 'hatch', showIf: { mode: '!edges' } },
    { key: 'fillPattern', label: 'Fyllmønster', type: 'select', options: VEC_PATTERNS, labels: Object.fromEntries(VEC_PATTERNS.map((k) => [k, FILL_LABELS[k] || k])), default: 'wavy', showIf: { mode: '!edges', fillMode: 'pattern' } },
    { key: 'fillInsetMm', label: 'Fyllets avstand fra omrisset (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0.25, showIf: { mode: '!edges', fillMode: '!none' }, help: 'Litt luft mellom omriss og fyll gir et roligere resultat og hindrer at fyllet tetter seg mot kanten.' },
    { key: 'fillMinRunMm', label: 'Fjern fyllstreker kortere enn (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 1.2, showIf: { mode: '!edges', fillMode: '!none' }, help: 'Korte stumper i smale hjørner gir uro. Høyere verdi fjerner flere av dem.' },
    { key: 'hatchSpacingMm', label: 'Linjeavstand (mm)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1.2, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'darkerIsDenser', label: 'Tettere i mørke nivåer', type: 'checkbox', default: true, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'hatchAngleDeg', label: 'Skraveringsvinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'hatchAngleStepDeg', label: 'Vinkelendring per nivå (°)', type: 'range', min: 0, max: 90, step: 1, default: 30, showIf: { mode: '!edges', fillMode: '!none' } },

    { type: 'heading', label: 'Uro og forstyrrelser (fyll og omriss hver for seg)' },
    { key: 'fillWobbleMm', label: 'Fyll: bølgende uro (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0, showIf: { mode: '!edges', fillMode: '!none' }, help: 'Fyllstrekene får en håndtegnet, bølgende uro. Omrisset påvirkes ikke.' },
    { key: 'fillWobbleFreq', label: 'Fyll: hvor tett bølgene kommer', type: 'range', min: 0.02, max: 1, step: 0.01, default: 0.15, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'fillAngleJitterDeg', label: 'Fyll: skjeve streker (°)', type: 'range', min: 0, max: 30, step: 0.5, default: 0, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'fillBowAmount', label: 'Fyll: bøyde streker', type: 'range', min: 0, max: 1, step: 0.01, default: 0, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'fillShiftMm', label: 'Fyll: forskyvning av hver strek (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0, showIf: { mode: '!edges', fillMode: '!none' } },
    { key: 'fillBreakMm', label: 'Fyll: del strekene i biter (0 = hele; mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 0, showIf: { mode: '!edges', fillMode: '!none' }, help: 'Deler lange fyllstreker i biter med små mellomrom, som når en tegner for hånd.' },
    { key: 'outlineWobbleMm', label: 'Omriss: bølgende uro (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0 },

    { type: 'heading', label: 'Opprydding og lag' },
    { key: 'shapeSmoothMm', label: 'Rolige former: jevn ut flekkete kanter (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.5, showIf: { mode: '!edges' }, help: 'Jevner ut hver flate før den spores, så små hakk, hull og prikker i bildet ikke blir egne former og fyllet blir roligere.' },
    { key: 'smoothingPasses', label: 'Glatting av kurver', type: 'range', min: 0, max: 4, step: 1, default: 2 },
    { key: 'simplifyToleranceMm', label: 'Forenkling (mm)', type: 'range', min: 0.02, max: 1, step: 0.01, default: 0.1 },
    { key: 'minAreaMm2', label: 'Fjern flekker mindre enn (mm²)', type: 'range', min: 0, max: 50, step: 0.5, default: 3, showIf: { mode: '!edges' } },
    { key: 'minLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 2 },
    { key: 'joinLines', label: 'Samle linjer som berører hverandre', type: 'select', options: ['off', 'ends', 'redwork'], labels: { off: 'Nei', ends: 'Der endene møtes', redwork: 'Alt som henger sammen i én lang strek (redwork)' }, default: 'off', help: '«Der endene møtes» slår sammen linjer med ender nærmere enn grensen under. Redwork tegner alt som henger sammen i én strek, noen deler fram og tilbake.' },
    { key: 'joinLinesMm', label: 'Grense for å samle (mm)', type: 'range', min: 0.05, max: 3, step: 0.05, default: 0.4, showIf: { joinLines: '!off' } },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['per-level', 'single'], labels: { 'per-level': 'Ett lag per nivå/farge', single: 'Alt på ett lag' }, default: 'per-level' },
    ...TONE_PARAMS.map((q) => (q.type === 'heading' || q.key ? { ...q, showIf: { mode: '!color' } } : q)),
  ],
  presets: {
    calm: { label: 'Rolige flater', presmoothing: 1.5, shapeSmoothMm: 1, minAreaMm2: 6, smoothingPasses: 3, fillInsetMm: 0.4, fillMinRunMm: 2 },
    detailed: { label: 'Mange detaljer', resolutionMm: 0.3, presmoothing: 0.5, shapeSmoothMm: 0.2, minAreaMm2: 1, fillInsetMm: 0.15, fillMinRunMm: 0.6 },
    poster: { label: 'Plakat (få nivåer, kraftig fyll)', mode: 'multilevel', levels: 3, shapeSmoothMm: 1.2, minAreaMm2: 10, fillMode: 'cross-hatch', hatchSpacingMm: 1 },
  },
};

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

export function generate(ctx) {
  const { boundsMm, params: p, rng, noise, imageSampler: img, progress } = ctx;
  const own = ownFiller(ctx);
  const res = p.resolutionMm;
  const layers = new Map();
  const add = (idx, name, color, lines) => {
    const li = p.layerMode === 'single' ? 0 : Math.min(5, idx);
    if (!layers.has(li)) layers.set(li, { layerIndex: li, name: p.layerMode === 'single' ? 'Vektor' : name, color, polylines: [] });
    const L = layers.get(li);
    for (const pl of lines) L.polylines.push(pl);
  };

  // Fyllet følger de ryddede omrissene (ikke de rå bildepikslene), så det ikke blir uro i flatene,
  // og flekker som er fjernet får heller ikke fyll (Urtica 25. des.)
  const fillFor = (rings, levelIdx, levelCount, name, color) => {
    if (p.fillMode === 'none' || !rings.length) return [];
    const t = levelCount <= 1 ? 1 : levelIdx / (levelCount - 1);
    const spacing = Math.max(0.25, p.darkerIsDenser ? p.hatchSpacingMm * (1.6 - 1.1 * t) : p.hatchSpacingMm);
    const angleDeg = p.hatchAngleDeg + levelIdx * p.hatchAngleStepDeg;
    const pattern = p.fillMode === 'pattern' ? p.fillPattern || 'wavy' : p.fillMode === 'cross-hatch' ? 'cross' : 'parallel';
    const o = { pattern, angleDeg, spacingMm: spacing, angleCount: pattern === 'cross' ? 2 : 1, crossAngleDeg: 90, insetMm: p.fillInsetMm ?? 0.25, dotSizeMm: Math.min(0.6, spacing * 0.4), phase: rng.random() };
    const minRun = p.fillMinRunMm ?? 0;
    const finish = (runs) => disturbFill(runs.filter((pl) => pl.length >= 2 && (minRun <= 0 || length(pl) >= minRun)));
    const lines = [];
    const single = p.layerMode === 'single';
    own.fill({
      to: lines, layer: single ? 0 : Math.min(5, levelIdx), name: single ? 'Vektor' : name, color, rings, pattern, spacing, angle: (angleDeg * Math.PI) / 180,
      extra: { waveAmpMm: undefined, waveLenMm: undefined, insetMm: o.insetMm, dotSizeMm: o.dotSizeMm, phase: o.phase }, post: finish, draw: () => finish(fillRings(rings, o, rng)),
    });
    return lines;
  };
  // Uro i fyllet, uavhengig av omrisset (Urtica 25. des.: «endre fyllet med uro og forstyrrelser»)
  const disturbFill = (runs) => {
    const brk = p.fillBreakMm ?? 0;
    if (brk > 0) runs = runs.flatMap((pl) => (length(pl) > brk * 1.3 ? splitIntoStrokes(resample(pl, 0.4), brk * 0.6, brk * 1.4, rng) : [pl]));
    const ho = { wobbleAmplitudeMm: p.fillWobbleMm ?? 0, wobbleFrequency: p.fillWobbleFreq ?? 0.15, angleJitterDeg: p.fillAngleJitterDeg ?? 0, curvatureAmount: p.fillBowAmount ?? 0, handJitterMm: p.fillShiftMm ?? 0 };
    if (!ho.wobbleAmplitudeMm && !ho.angleJitterDeg && !ho.curvatureAmount && !ho.handJitterMm) return runs;
    return runs.map((pl) => handStroke(pl, ho, rng, noise));
  };
  const disturbOutline = (lines) => {
    const w = p.outlineWobbleMm ?? 0;
    if (!w) return lines;
    return lines.map((pl) => handStroke(pl, { wobbleAmplitudeMm: w, wobbleFrequency: 0.12 }, rng, noise));
  };
  /** Sporer én flate (maske 0/1) til ryddede, lukkede omriss. */
  const traceMask = (base, mask) => {
    let m = mask;
    const sig = Math.max(0, (p.shapeSmoothMm ?? 0) / res);
    if (sig > 0.05) m = gaussianBlur(m, base.cols, base.rows, sig);
    return cleanup(isolines({ ...base, data: m }, 0.5, { padValue: 0 }), p).filter((pl) => pl.length >= 4);
  };

  if (p.mode === 'edges') {
    const tone = makeTone(p);
    const grid = sampleGrid(boundsMm, res, (x, y) => 1 - tone(img.sampleDarkness(x, y)));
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
      const rings = traceMask(R, mask);
      const lines = [];
      if (p.drawOutlines) lines.push(...disturbOutline(rings));
      const c = centers[k];
      lines.push(...fillFor(rings, k - start, centers.length - start, `Farge ${k - start + 1}`, toHex(c[0], c[1], c[2])));
      add(k - start, `Farge ${k - start + 1}`, toHex(c[0], c[1], c[2]), lines);
      progress?.(0.4 + (0.6 * (k + 1)) / centers.length);
    }
  } else {
    // Terskel / flere nivåer på mørkhet
    const tone = makeTone(p);
    let grid = sampleGrid(boundsMm, res, (x, y) => tone(img.sampleDarkness(x, y)));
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
      const mask = new Float32Array(grid.data.length);
      for (let i = 0; i < mask.length; i++) mask[i] = grid.data[i] >= t ? 1 : 0;
      const rings = traceMask(grid, mask);
      const lines = [];
      if (p.drawOutlines) lines.push(...disturbOutline(rings));
      const g = Math.round(200 - (170 * (k + 1)) / thresholds.length);
      const color = thresholds.length > 1 ? toHex(g / 255, g / 255, g / 255) : '#000000';
      lines.push(...fillFor(rings, k, thresholds.length, `Nivå ${k + 1}`, color));
      add(k, `Nivå ${k + 1}`, color, lines);
      progress?.(0.3 + (0.7 * (k + 1)) / thresholds.length);
    });
  }
  // Samle linjer som berører hverandre, per lag
  const out = [...layers.values()];
  if (p.joinLines === 'ends' || p.joinLines === 'redwork') {
    const tol = p.joinLinesMm ?? 0.4;
    for (const L of out) L.polylines = p.joinLines === 'redwork' ? redworkRoute(L.polylines, tol) : joinPolylines(L.polylines, tol);
  }
  return out.concat(own.guides);
}
