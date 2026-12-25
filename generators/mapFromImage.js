// generators/mapFromImage.js
// Kart fra bilde: gjør et gammelt kart, et skannet kart eller et flyfoto om til plottbare lag.
//   1. Fargene i bildet samles i noen få grupper (k-means i Lab-fargerom), lyseste = papiret.
//   2. Hver farge får sitt eget lag (egen penn) i en farge nær originalen.
//   3. Smale ting i en farge (veier, kystlinje, høydekurver, tekst) blir én strek i midten
//      (midtlinje-vektorisering); brede flater (hav, skog, åkre) får omriss og fyll.
//   4. Fyllet velges automatisk etter fargen (blått = bølgelinjer, grønt = prikker,
//      ellers skravering) eller fritt per farge.
// Ren JS, ingen DOM.

import { sampleGrid } from '../core/edgeTrace.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { traceCenterlines } from '../core/centerline.js';
import { opening, flattenPaper } from '../core/lineInk.js';
import { isolines, polygonArea } from '../core/marchingSquares.js';
import { fillRings, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';
import { simplify, chaikin, length } from '../core/polyline.js';

const MAX_COLORS = 6; // farger med egne valg (utenom papiret)
const TREAT = ['auto', 'lines', 'areas', 'both', 'skip'];
const TREAT_LABELS = {
  auto: 'Automatisk',
  lines: 'Bare streker (midtlinje)',
  areas: 'Bare flater (omriss + fyll)',
  both: 'Streker og flater (begge)',
  skip: 'Hopp over',
};
const FILLS = ['auto', 'none', ...FILL_PATTERNS];
const FILL_SELECT_LABELS = { auto: 'Etter fargen (blått = bølger, grønt = prikker)', none: 'Ingen fyll', ...FILL_LABELS };

const perColor = [];
for (let i = 1; i <= MAX_COLORS; i++) {
  perColor.push({ key: `color${i}Mode`, label: `Farge ${i}: behandling`, type: 'select', options: TREAT, labels: TREAT_LABELS, default: 'auto', advanced: true, showIf: (p) => p.colorCount - (p.ignorePaper ? 1 : 0) >= i });
  perColor.push({ key: `color${i}Fill`, label: `Farge ${i}: fyll`, type: 'select', options: FILLS, labels: FILL_SELECT_LABELS, default: 'auto', advanced: true, showIf: (p) => p.colorCount - (p.ignorePaper ? 1 : 0) >= i && p[`color${i}Mode`] !== 'lines' && p[`color${i}Mode`] !== 'skip' });
}

const PRESETS = {
  oldMap: { source: 'oldMap', colorCount: 6, ignorePaper: true, resolutionMm: 0.3, presmoothing: 0.6, cleanupRadius: 1, flattenPaper: true, maxLineWidthMm: 1.2, drawOutlines: true, fillSpacingMm: 1.6, minAreaMm2: 6 },
  printedMap: { source: 'oldMap', colorCount: 6, ignorePaper: true, resolutionMm: 0.25, presmoothing: 0.4, cleanupRadius: 1, flattenPaper: false, maxLineWidthMm: 0.9, drawOutlines: true, fillSpacingMm: 1.4, minAreaMm2: 4 },
  aerial: { source: 'aerial', colorCount: 5, ignorePaper: false, resolutionMm: 0.4, presmoothing: 2, cleanupRadius: 3, flattenPaper: false, maxLineWidthMm: 1.6, drawOutlines: true, fillSpacingMm: 1.8, minAreaMm2: 20 },
  aerialLines: { source: 'aerial', colorCount: 4, ignorePaper: false, resolutionMm: 0.4, presmoothing: 2.5, cleanupRadius: 3, flattenPaper: false, maxLineWidthMm: 1.6, drawOutlines: true, fillSpacingMm: 2.5, minAreaMm2: 30 },
};
const PRESET_LABELS = {
  oldMap: 'Gammelt kart (gulnet papir)',
  printedMap: 'Trykt kart (rene farger)',
  aerial: 'Flyfoto (flater og veier)',
  aerialLines: 'Flyfoto, enkelt (få flater)',
};

export const meta = {
  id: 'mapFromImage',
  name: 'Kart fra bilde (gamle kart og flyfoto)',
  category: 'Bilde til plotter',
  usesImage: true,
  presets: PRESETS,
  params: [
    { key: 'imageType', label: 'Bildetype', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'oldMap', preset: true },
    { key: 'source', label: 'Kilde', type: 'select', options: ['oldMap', 'aerial'], labels: { oldMap: 'Kart (tegnet eller trykt)', aerial: 'Flyfoto eller satellittbilde' }, default: 'oldMap', advanced: true },
    { key: 'resolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.12, max: 1.2, step: 0.01, default: 0.3 },

    { type: 'heading', label: 'Farger' },
    { key: 'colorCount', label: 'Antall farger (med papiret)', type: 'range', min: 2, max: 8, step: 1, default: 6, help: 'Hver farge blir et eget lag med egen penn. Papiret regnes som én farge.' },
    { key: 'ignorePaper', label: 'Lyseste farge er papiret (tegnes ikke)', type: 'checkbox', default: true },
    { key: 'flattenPaper', label: 'Jevn ut gulnet papir og skygger', type: 'checkbox', default: true, showIf: { source: 'oldMap' } },
    { key: 'presmoothing', label: 'Utjevning av fargene (blur)', type: 'range', min: 0, max: 6, step: 0.1, default: 0.6 },
    { key: 'cleanupRadius', label: 'Rydd bort fargestøy (ruter)', type: 'range', min: 0, max: 5, step: 1, default: 1, help: 'Hver rute får fargen de fleste naboene har. Høyere gir rolige flater, men tynne streker kan forsvinne.' },
    { key: 'layerColors', label: 'Lagfarger', type: 'select', options: ['auto', 'distinct', 'deep', 'original', 'black'], labels: { auto: 'Automatisk (tydelige farger når bildets farger er like)', distinct: 'Tydelig ulike pennefarger', deep: 'Som i bildet, men mørkere (synlig på papir)', original: 'Som i bildet', black: 'Alt sort' }, default: 'auto', help: 'Flyfoto har ofte bare grønne og grå toner, så lagene blir vanskelige å skille. «Tydelig ulike pennefarger» gir hvert lag den nærmeste ledige fargen fra en kontrastrik pennepalett. Egne farger per lag og ferdige paletter velges under «Penn, lag & forhåndsvisning» (Pennefarger og Fargehjelp); de går foran fargene her.' },

    { type: 'heading', label: 'Streker og flater' },
    { key: 'maxLineWidthMm', label: 'Bredeste strek (mm), bredere = flate', type: 'range', min: 0.3, max: 5, step: 0.05, default: 1.2, help: 'Veier, kystlinjer, høydekurver og tekst er smalere enn dette og blir én strek. Hav, skog og åkre er bredere og blir flater.' },
    { key: 'drawOutlines', label: 'Tegn omriss av flatene', type: 'checkbox', default: true },
    { key: 'fillDefault', label: 'Fyll i flatene', type: 'select', options: FILLS.filter((f) => f !== 'auto').concat(['auto']), labels: FILL_SELECT_LABELS, default: 'auto' },
    { key: 'fillSpacingMm', label: 'Fyll: avstand (mm)', type: 'range', min: 0.4, max: 6, step: 0.05, default: 1.6, showIf: (p) => p.fillDefault !== 'none' },
    { key: 'fillAngleDeg', label: 'Fyll: vinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: (p) => p.fillDefault !== 'none' },
    { key: 'angleStepDeg', label: 'Fyll: vinkelendring per farge (°)', type: 'range', min: 0, max: 90, step: 1, default: 35, showIf: (p) => p.fillDefault !== 'none' },
    { key: 'darkerIsDenser', label: 'Mørkere farge gir tettere fyll', type: 'checkbox', default: true, showIf: (p) => p.fillDefault !== 'none' },
    { key: 'minAreaMm2', label: 'Fjern flater mindre enn (mm²)', type: 'range', min: 0, max: 100, step: 0.5, default: 6 },

    { type: 'heading', label: 'Hver farge for seg' },
    ...perColor,

    { type: 'heading', label: 'Opprydding og lag' },
    { key: 'spurLengthMm', label: 'Fjern småtagger kortere enn (mm)', type: 'range', min: 0, max: 5, step: 0.05, default: 1, advanced: true },
    { key: 'snapGapMm', label: 'Lukk glipper opp til (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0.8, advanced: true },
    { key: 'simplifyToleranceMm', label: 'Forenkling (mm)', type: 'range', min: 0.02, max: 1, step: 0.01, default: 0.1 },
    { key: 'smoothCurves', label: 'Glatt kurver', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { key: 'minLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 0, max: 20, step: 0.1, default: 1.5 },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['per-color', 'split', 'single'], labels: { 'per-color': 'Ett lag per farge', split: 'Streker og fyll på hvert sitt lag', single: 'Alt på ett lag' }, default: 'per-color' },
  ],
};

// ---------------------------------------------------------------- farger

export function srgbToLab(r, g, b) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Deterministisk k-means (k-means++ start). samples: [[L,a,b,...]] */
export function kmeans(samples, k, rng, iterations = 14) {
  const d = (s, c) => (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2;
  const centers = [samples[rng.int(0, samples.length - 1)].slice(0, 3)];
  while (centers.length < k) {
    const d2 = samples.map((s) => Math.min(...centers.map((c) => d(s, c))));
    const total = d2.reduce((a, b) => a + b, 0) || 1;
    let r = rng.random() * total;
    let idx = 0;
    while (idx < d2.length - 1 && (r -= d2[idx]) > 0) idx++;
    centers.push(samples[idx].slice(0, 3));
  }
  for (let it = 0; it < iterations; it++) {
    const sum = centers.map(() => [0, 0, 0, 0, 0, 0, 0]);
    for (const s of samples) {
      let best = 0;
      let bd = Infinity;
      for (let ci = 0; ci < centers.length; ci++) {
        const dd = d(s, centers[ci]);
        if (dd < bd) { bd = dd; best = ci; }
      }
      const t = sum[best];
      t[0] += s[0]; t[1] += s[1]; t[2] += s[2]; t[3] += s[3]; t[4] += s[4]; t[5] += s[5]; t[6]++;
    }
    centers.forEach((c, ci) => {
      const t = sum[ci];
      if (t[6]) {
        c[0] = t[0] / t[6]; c[1] = t[1] / t[6]; c[2] = t[2] / t[6];
        c.rgb = [t[3] / t[6], t[4] / t[6], t[5] / t[6]];
        c.count = t[6];
      }
    });
  }
  return centers;
}

// Kontrastrik pennepalett (vanlige fineliner-farger), brukt når bildets farger ligger for tett
const DISTINCT_PENS = ['#2f6b2f', '#1f5fa8', '#8a5a2b', '#c0392b', '#e08a00', '#6c3483', '#138d90', '#222222'];

/**
 * Gir hver farge en tydelig ulik pennefarge: grådig parring mot nærmeste ledige palettfarge i Lab,
 * så grønt fortsatt blir grønt og blått blått, men to nesten like grønne får hver sin penn.
 */
export function distinctColors(rgbs) {
  const lab = (hex) => srgbToLab(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
  const pens = DISTINCT_PENS.map((h) => ({ h, lab: lab(h) }));
  const src = rgbs.map((c) => srgbToLab(...c));
  const pairs = [];
  src.forEach((a, i) => pens.forEach((pn, j) => pairs.push([((a[0] - pn.lab[0]) * 0.5) ** 2 + (a[1] - pn.lab[1]) ** 2 + (a[2] - pn.lab[2]) ** 2, i, j])));
  pairs.sort((x, y) => x[0] - y[0]);
  const out = new Array(rgbs.length).fill(null);
  const used = new Set();
  for (const [, i, j] of pairs) {
    if (out[i] || used.has(j)) continue;
    out[i] = pens[j].h;
    used.add(j);
  }
  return out.map((h) => h || '#000000');
}

/** Minste avstand i Lab mellom to av fargene (lav = vanskelig å skille lagene). */
export function minColorDistance(rgbs) {
  const L = rgbs.map((c) => srgbToLab(...c));
  let m = Infinity;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) m = Math.min(m, Math.hypot(L[i][0] - L[j][0], L[i][1] - L[j][1], L[i][2] - L[j][2]));
  return m;
}

function toHex([r, g, b]) {
  const h = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Gjør en farge mørkere og mer mettet, så den synes som pennefarge på hvitt papir. */
export function deepen(rgb) {
  const l = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const f = l > 0.45 ? 0.45 / l : 1;
  const m = (rgb[0] + rgb[1] + rgb[2]) / 3;
  return rgb.map((c) => Math.max(0, Math.min(1, (m + (c - m) * 1.4) * f)));
}

/**
 * Hva slags flate en farge trolig er, ut fra Lab. Fargetonen måles mot papiret (ref), så
 * gulnet papir ikke gjør alt «gult»: hav på et gammelt kart er mye mindre gult enn papiret.
 */
function colorKind([L, a, b], ref = [100, 0, 0], allowInk = true) {
  const da = a - ref[1];
  const db = b - ref[2];
  if (allowInk && L < 50 && Math.hypot(da, db) < 25) return 'ink';
  if (da > 15) return 'red';
  if (db < -9 && da < 10 && -db > Math.abs(da)) return 'water';
  if (da < -6 && db > -9) return 'green';
  return 'land';
}

/** Flertallsfilter: hver rute får etiketten de fleste i (2r+1)² har. */
export function majority(labels, W, H, K, r) {
  if (r <= 0) return labels;
  const best = new Float32Array(W * H).fill(-1);
  const out = new Uint8Array(W * H);
  const row = new Float32Array(W * H);
  const box = new Float32Array(W * H);
  for (let k = 0; k < K; k++) {
    // Horisontal og vertikal glidende sum av indikatoren
    for (let y = 0; y < H; y++) {
      let s = 0;
      const o = y * W;
      for (let x = -r; x < W; x++) {
        if (x + r < W) s += labels[o + x + r] === k ? 1 : 0;
        if (x - r - 1 >= 0) s -= labels[o + x - r - 1] === k ? 1 : 0;
        if (x >= 0) row[o + x] = s;
      }
    }
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let y = -r; y < H; y++) {
        if (y + r < H) s += row[(y + r) * W + x];
        if (y - r - 1 >= 0) s -= row[(y - r - 1) * W + x];
        if (y >= 0) box[y * W + x] = s;
      }
    }
    for (let i = 0; i < W * H; i++) {
      // Egen etikett vinner ved likt antall, så tynne streker ikke spises opp unødig
      const v = box[i] + (labels[i] === k ? 0.5 : 0);
      if (v > best[i]) { best[i] = v; out[i] = k; }
    }
  }
  return out;
}

// ---------------------------------------------------------------- generering

const CENTERLINE_BASE = {
  invertLines: false, autoThreshold: false, threshold: 0.5, hysteresis: 0, fillHolesMm2: 0.3,
  junctionRefine: true, cornerRecovery: true, cornerAngleDeg: 35, thickLines: 'single', penSpacingMm: 0.35,
};

export function generate(ctx) {
  const { boundsMm, params: p, imageSampler: img, rng, noise, progress } = ctx;
  const own = ownFiller(ctx);
  const res = Math.max(0.1, p.resolutionMm);
  progress?.(0.02);
  const ch = (c) => sampleGrid(boundsMm, res, (x, y) => img.sampleChannel(x, y, c));
  const Rg = ch('r');
  const { cols: W, rows: H } = Rg;
  let R = Rg.data;
  let G = ch('g').data;
  let B = ch('b').data;
  if (p.presmoothing > 0) {
    R = gaussianBlur(R, W, H, p.presmoothing);
    G = gaussianBlur(G, W, H, p.presmoothing);
    B = gaussianBlur(B, W, H, p.presmoothing);
  }
  const n = W * H;
  if (p.source === 'oldMap' && p.flattenPaper) {
    // Ujevn belysning og skygger (foto av kart): del hver kanal på et glatt «papirnivå».
    // Vinduet er stort, så store flater (hav, skog) ikke blir regnet som papir.
    const lum = new Float32Array(n);
    for (let i = 0; i < n; i++) lum[i] = 1 - (0.2126 * R[i] + 0.7152 * G[i] + 0.0722 * B[i]);
    const flat = flattenPaper(lum, W, H, Math.max(30 / res, 0.3 * Math.min(W, H)));
    for (let i = 0; i < n; i++) {
      const orig = 1 - lum[i];
      const target = 1 - flat[i];
      const f = orig > 0.02 ? Math.min(2, target / orig) : 1;
      R[i] = Math.min(1, R[i] * f);
      G[i] = Math.min(1, G[i] * f);
      B[i] = Math.min(1, B[i] * f);
    }
  }
  progress?.(0.12);

  // Lab for hver rute, og et utvalg til k-means
  const Lab = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [l, a, b] = srgbToLab(R[i], G[i], B[i]);
    Lab[i * 3] = l; Lab[i * 3 + 1] = a; Lab[i * 3 + 2] = b;
  }
  const stride = Math.max(1, Math.floor(n / 7000));
  const samples = [];
  for (let i = 0; i < n; i += stride) samples.push([Lab[i * 3], Lab[i * 3 + 1], Lab[i * 3 + 2], R[i], G[i], B[i]]);
  const K = Math.max(2, Math.min(8, Math.round(p.colorCount)));
  const centers = kmeans(samples, K, rng).filter((c) => c.rgb);
  centers.sort((a, b) => a[0] - b[0]); // mørkest først
  let labels = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0;
    let bd = Infinity;
    for (let ci = 0; ci < centers.length; ci++) {
      const c = centers[ci];
      const d = (Lab[i * 3] - c[0]) ** 2 + (Lab[i * 3 + 1] - c[1]) ** 2 + (Lab[i * 3 + 2] - c[2]) ** 2;
      if (d < bd) { bd = d; best = ci; }
    }
    labels[i] = best;
  }
  labels = majority(labels, W, H, centers.length, Math.round(p.cleanupRadius));
  progress?.(0.25);

  // Papiret: den lyseste fargen (for kart) eller den største lyse (for flyfoto slås det av)
  const paperIdx = p.ignorePaper ? centers.length - 1 : -1;
  const used = centers.map((_, i) => i).filter((i) => i !== paperIdx);

  const layers = new Map();
  const layerFor = (slot, kind, name, color) => {
    let li = slot;
    if (p.layerMode === 'single') li = 0;
    else if (p.layerMode === 'split') li = slot * 2 + (kind === 'fill' ? 1 : 0);
    if (!layers.has(li)) layers.set(li, { layerIndex: li, name: p.layerMode === 'single' ? 'Kart' : name, color: p.layerMode === 'single' ? '#000000' : color, polylines: [] });
    return layers.get(li);
  };

  const rad = Math.max(1, Math.ceil(p.maxLineWidthMm / res / 2));
  const minCells = Math.max(1, Math.round(p.minAreaMm2 / (res * res)));
  // Fargetonen vurderes mot papiret, eller (flyfoto) mot gjennomsnittet av hele bildet
  let ref = [100, 0, 0];
  if (paperIdx >= 0) ref = centers[paperIdx];
  else {
    let tot = 0;
    ref = [0, 0, 0];
    for (const c of centers) { const w = c.count || 0; tot += w; ref[0] += c[0] * w; ref[1] += c[1] * w; ref[2] += c[2] * w; }
    if (tot) ref = ref.map((v) => v / tot);
  }

  // --- Runde 1: hver farge delt i smale streker og brede flater, og hva som skal tegnes
  const plans = [];
  const lineAll = new Uint8Array(n); // alle streker som tegnes (alle farger)
  const areaOwner = new Int16Array(n).fill(-1); // hvilken farge som eier flaten i ruten
  used.forEach((ci, slot) => {
    const c = centers[ci];
    const kind = colorKind(c, ref, p.source !== 'aerial');
    const mode = slot < MAX_COLORS ? p[`color${slot + 1}Mode`] || 'auto' : 'auto';
    if (mode === 'skip') return;
    let fill = slot < MAX_COLORS ? p[`color${slot + 1}Fill`] || 'auto' : 'auto';
    if (fill === 'auto') fill = p.fillDefault;
    if (fill === 'auto') fill = kind === 'water' ? 'wavy' : kind === 'green' ? 'stipple' : kind === 'ink' ? 'cross' : 'parallel';
    const mask = new Float32Array(n);
    let count = 0;
    for (let i = 0; i < n; i++) if (labels[i] === ci) { mask[i] = 1; count++; }
    if (!count) return;
    // Flater = det som overlever en åpning med halv strekbredde; resten er smale streker
    const area = opening(mask, W, H, rad);
    const lineMask = new Float32Array(n);
    let areaCount = 0;
    let lineCount = 0;
    for (let i = 0; i < n; i++) {
      if (area[i] > 0.5) areaCount++;
      else if (mask[i] > 0.5) { lineMask[i] = 1; lineCount++; }
    }
    let doLines = mode === 'lines' || mode === 'both';
    let doAreas = mode === 'areas' || mode === 'both';
    if (mode === 'auto') {
      doLines = lineCount > 0;
      // Mørkt blekk med lite flate (tekst, streker): bare streker
      doAreas = areaCount >= minCells && !(kind === 'ink' && areaCount < lineCount * 0.5);
    }
    if (mode === 'lines') for (let i = 0; i < n; i++) lineMask[i] = mask[i];
    if (doLines) for (let i = 0; i < n; i++) if (lineMask[i]) lineAll[i] = 1;
    if (doAreas && areaCount >= minCells) for (let i = 0; i < n; i++) if (area[i] > 0.5) areaOwner[i] = slot;
    plans.push({ ci, slot, c, kind, fill, area, lineMask, doLines: doLines && lineCount > 0, doAreas: doAreas && areaCount >= minCells });
  });
  progress?.(0.35);

  // Omriss tegnes bare én gang: ikke der en strek alt går (kystlinje, vei), og der to flater
  // møtes, tegner den mørkeste fargen grensen.
  const reach = rad;
  const keepOutline = (slot, x, y) => {
    const ci0 = Math.floor((x - Rg.x0) / res);
    const cj0 = Math.floor((y - Rg.y0) / res);
    for (let dj = -reach; dj <= reach; dj++) {
      const j = cj0 + dj;
      if (j < 0 || j >= H) continue;
      for (let di = -reach; di <= reach; di++) {
        const i = ci0 + di;
        if (i < 0 || i >= W) continue;
        const k = j * W + i;
        if (lineAll[k]) return false;
        const o = areaOwner[k];
        if (o >= 0 && o < slot) return false;
      }
    }
    return true;
  };
  const tidy = (pl) => {
    let q = p.smoothCurves > 0 ? chaikin(pl, p.smoothCurves) : pl;
    return simplify(q, p.simplifyToleranceMm);
  };

  // --- Runde 2: tegn
  // Lagfarger: «auto» bytter til tydelige pennefarger når bildets farger ligger for tett (typisk flyfoto)
  const deepRgbs = plans.map((pl) => deepen(pl.c.rgb));
  const colorMode = (p.layerColors || 'auto') === 'auto' ? (plans.length > 1 && minColorDistance(deepRgbs) < 22 ? 'distinct' : 'deep') : p.layerColors;
  const distinct = colorMode === 'distinct' ? distinctColors(plans.map((pl) => pl.c.rgb)) : null;
  plans.forEach(({ slot, c, kind, fill, area, lineMask, doLines, doAreas }, pi) => {
    const color = colorMode === 'black' ? '#000000' : distinct ? distinct[pi] : toHex(colorMode === 'deep' ? deepen(c.rgb) : c.rgb);
    const name = `Farge ${slot + 1}`;
    if (doLines) {
      const { lines } = traceCenterlines({ ...Rg, data: lineMask }, {
        ...CENTERLINE_BASE,
        minSpeckMm2: Math.max(0.2, res * res * 2),
        spurLengthMm: p.spurLengthMm,
        snapGapMm: p.snapGapMm,
        simplifyToleranceMm: p.simplifyToleranceMm,
        smoothCurves: p.smoothCurves,
        minLengthMm: p.minLengthMm,
      });
      const out = layerFor(slot, 'line', name, color).polylines;
      for (const pl of lines) out.push(pl);
    }
    if (doAreas) {
      const sm = gaussianBlur(area, W, H, 0.8);
      const raw = isolines({ ...Rg, data: sm }, 0.5, { padValue: 0 }).filter((r) => r.length >= 4 && Math.abs(polygonArea(r)) >= p.minAreaMm2);
      const rings = raw
        .map((r) => {
          const q = tidy(r);
          if (q.length && (q[0][0] !== q[q.length - 1][0] || q[0][1] !== q[q.length - 1][1])) q.push(q[0]);
          return q;
        })
        .filter((r) => r.length >= 4);
      if (p.drawOutlines) {
        const out = layerFor(slot, 'line', name, color).polylines;
        for (const r of raw) {
          // Del ringen i biter der omrisset skal tegnes
          const flags = r.map(([x, y]) => keepOutline(slot, x, y));
          if (flags.every(Boolean)) {
            const q = tidy(r);
            if (length(q) >= p.minLengthMm) out.push(q);
            continue;
          }
          let startAt = flags.findIndex((f) => !f);
          let run = [];
          for (let k = 1; k <= r.length; k++) {
            const idx = (startAt + k) % r.length;
            if (flags[idx]) run.push(r[idx]);
            else if (run.length) {
              const q = tidy(run);
              if (q.length >= 2 && length(q) >= p.minLengthMm) out.push(q);
              run = [];
            }
          }
          if (run.length) {
            const q = tidy(run);
            if (q.length >= 2 && length(q) >= p.minLengthMm) out.push(q);
          }
        }
      }
      if (rings.length && fill !== 'none') {
        const t = used.length <= 1 ? 1 : 1 - slot / (used.length - 1); // mørkest = 1
        const spacing = p.darkerIsDenser ? p.fillSpacingMm * (1.5 - 0.8 * t) : p.fillSpacingMm;
        const angle = p.fillAngleDeg + slot * p.angleStepDeg;
        const o = {
          pattern: fill,
          spacingMm: Math.max(0.3, spacing),
          angleDeg: fill === 'wavy' ? 0 : angle,
          waveAmpMm: spacing * 0.35,
          waveLenMm: spacing * 5,
          dotSizeMm: fill === 'circles' ? spacing * 0.5 : Math.min(0.4, spacing * 0.3),
          insetMm: Math.min(0.6, spacing * 0.3),
          phase: 0.37,
        };
        const L = layerFor(slot, 'fill', `${name} fyll`, color);
        own.fill({ to: L.polylines, layer: L.layerIndex, name: L.name, color: L.color, rings, pattern: fill, spacing: o.spacingMm, angle: (o.angleDeg * Math.PI) / 180, extra: { waveAmpMm: o.waveAmpMm, waveLenMm: o.waveLenMm, dotSizeMm: o.dotSizeMm, insetMm: o.insetMm, phase: o.phase }, draw: () => fillRings(rings, o, rng, noise) });
      }
    }
    progress?.(0.35 + (0.63 * (pi + 1)) / plans.length);
  });
  progress?.(1);
  return [...layers.values()].filter((l) => l.polylines.length).sort((a, b) => a.layerIndex - b.layerIndex).concat(own.guides);
}
