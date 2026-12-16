// generators/centerline.js
// Midtlinje-vektorisering: for strektegninger (bilder som allerede er linjer) og for å trekke ut
// linjer fra vanlige foto. Legger vekt på nøyaktige kryss, T-punkter og skarpe hjørner.

import { sampleGrid } from '../core/edgeTrace.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { traceCenterlines } from '../core/centerline.js';
import { buildLineInk, saturationOf } from '../core/lineInk.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify } from '../core/polyline.js';

// Bildetyper: fyller inn mange innstillinger på én gang (kan finjusteres etterpå)
const PRESET_BASE = { resolutionMm: 0.15, minSpeckMm2: 0.4, spurLengthMm: 0.8, minLengthMm: 0.8, snapGapMm: 0.6, invertLines: false };
const RAW_PRESETS = {
  clean: { source: 'line-art', resolutionMm: 0.15, flattenPaper: true, paperRadiusMm: 6, colorSuppression: 0, fillHandling: 'keep', maxLineWidthMm: 1.5, hysteresis: 0.65, presmoothing: 0.5, autoThreshold: true },
  'book-photo': { source: 'line-art', resolutionMm: 0.18, flattenPaper: true, paperRadiusMm: 4, colorSuppression: 0, fillHandling: 'keep', maxLineWidthMm: 2, hysteresis: 0.55, presmoothing: 0.8, autoThreshold: true, minSpeckMm2: 0.8 },
  colored: { source: 'line-art', resolutionMm: 0.15, flattenPaper: true, paperRadiusMm: 6, colorSuppression: 0.8, fillHandling: 'ignore', maxLineWidthMm: 0.8, hysteresis: 0.6, presmoothing: 0.4, autoThreshold: true, minSpeckMm2: 0.6 },
  'colored-outline': { source: 'line-art', resolutionMm: 0.15, flattenPaper: true, paperRadiusMm: 6, colorSuppression: 0.6, fillHandling: 'outline', maxLineWidthMm: 0.8, hysteresis: 0.6, presmoothing: 0.4, autoThreshold: true, minSpeckMm2: 0.6 },
  engraving: { source: 'line-art', resolutionMm: 0.12, flattenPaper: true, paperRadiusMm: 3, colorSuppression: 0.4, fillHandling: 'ignore', maxLineWidthMm: 0.45, hysteresis: 0.5, presmoothing: 0.25, autoThreshold: true, minSpeckMm2: 0.15, spurLengthMm: 0.5, minLengthMm: 1.2 },
  manuscript: { source: 'line-art', resolutionMm: 0.15, flattenPaper: true, paperRadiusMm: 4, colorSuppression: 0.5, fillHandling: 'ignore', maxLineWidthMm: 1, hysteresis: 0.5, presmoothing: 1.2, autoThreshold: true, minSpeckMm2: 2, spurLengthMm: 1.2, minLengthMm: 3, snapGapMm: 1 },
};
const PRESETS = Object.fromEntries(Object.entries(RAW_PRESETS).map(([k, v]) => [k, { ...PRESET_BASE, ...v }]));
const PRESET_LABELS = {
  clean: 'Ren strektegning',
  'book-photo': 'Foto av bokside (papirtone, skygger)',
  colored: 'Fargelagt illustrasjon (bare streker)',
  'colored-outline': 'Fargelagt (streker + omriss av flater)',
  engraving: 'Kobberstikk / gravyr (fine skraveringer)',
  manuscript: 'Gammelt manuskript (teksturert pergament)',
};

export const meta = {
  id: 'centerline',
  name: 'Midtlinje-vektorisering',
  category: 'Bilde til plotter',
  usesImage: true,
  presets: PRESETS,
  params: [
    { key: 'imageType', label: 'Bildetype', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'clean', preset: true },
    { key: 'source', label: 'Kilde', type: 'select', options: ['line-art', 'photo'], labels: { 'line-art': 'Strektegning (bildet er linjer)', photo: 'Foto (trekk ut linjer)' }, default: 'line-art' },
    { key: 'resolutionMm', label: 'Oppløsning (mm, lavere = mer nøyaktig)', type: 'range', min: 0.08, max: 0.8, step: 0.01, default: 0.15 },
    { key: 'presmoothing', label: 'Forhåndsutjevning (blur)', type: 'range', min: 0, max: 6, step: 0.05, default: 0.5 },

    { type: 'heading', label: 'Rens bildet' },
    { key: 'flattenPaper', label: 'Fjern papirtone og skygger', type: 'checkbox', default: true },
    { key: 'paperRadiusMm', label: 'Papirutjevning, radius (mm)', type: 'range', min: 1, max: 25, step: 0.5, default: 6 },
    { key: 'colorSuppression', label: 'Demp fargede flater', type: 'range', min: 0, max: 1, step: 0.01, default: 0 },
    { key: 'fillHandling', label: 'Mørke flater', type: 'select', options: ['keep', 'ignore', 'outline'], labels: { keep: 'Behandle som strek', ignore: 'Ignorer (bare tynne streker)', outline: 'Tegn omrisset' }, default: 'keep' },
    { key: 'maxLineWidthMm', label: 'Bredeste strek (mm), bredere = flate', type: 'range', min: 0.2, max: 6, step: 0.05, default: 1.5 },

    { type: 'heading', label: 'Strekene' },
    { key: 'autoThreshold', label: 'Automatisk terskel (Otsu)', type: 'checkbox', default: true },
    { key: 'threshold', label: 'Terskel (mørkhet)', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: 0.5 },
    { key: 'hysteresis', label: 'Hold svake streker sammen', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0.65 },
    { key: 'invertLines', label: 'Lyse streker på mørk bakgrunn', type: 'checkbox', default: false },
    { key: 'lineDetailMm', label: 'Foto: linjebredde å se etter (mm)', type: 'range', min: 0.2, max: 8, step: 0.05, default: 0.8 },
    { key: 'lineSensitivity', label: 'Foto: følsomhet', type: 'range', min: 0.05, max: 1, step: 0.01, default: 0.5 },

    { type: 'heading', label: 'Kontaktpunkter og hjørner' },
    { key: 'junctionRefine', label: 'Nøyaktige kryss og T-punkter', type: 'checkbox', default: true },
    { key: 'cornerRecovery', label: 'Gjenopprett skarpe hjørner', type: 'checkbox', default: true },
    { key: 'cornerAngleDeg', label: 'Hjørne fra vinkel (°)', type: 'range', min: 15, max: 120, step: 1, default: 35 },
    { key: 'snapGapMm', label: 'Lukk glipper opp til (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0.6 },

    { type: 'heading', label: 'Opprydding' },
    { key: 'spurLengthMm', label: 'Fjern småtagger kortere enn (mm)', type: 'range', min: 0, max: 5, step: 0.05, default: 0.8 },
    { key: 'minSpeckMm2', label: 'Fjern flekker mindre enn (mm²)', type: 'range', min: 0, max: 10, step: 0.1, default: 0.4 },
    { key: 'fillHolesMm2', label: 'Tett hull i streken mindre enn (mm²)', type: 'range', min: 0, max: 5, step: 0.05, default: 0.3 },
    { key: 'simplifyToleranceMm', label: 'Forenkling (mm)', type: 'range', min: 0.02, max: 0.5, step: 0.01, default: 0.06 },
    { key: 'smoothCurves', label: 'Glatt kurver (hjørner beholdes)', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { key: 'minLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 0.8 },

    { type: 'heading', label: 'Tykke streker' },
    { key: 'thickLines', label: 'Tykke streker', type: 'select', options: ['single', 'fill', 'outline'], labels: { single: 'Bare midtlinje', fill: 'Fyll med parallelle strøk', outline: 'Omriss av streken' }, default: 'single' },
    { key: 'penSpacingMm', label: 'Avstand mellom strøk (mm)', type: 'range', min: 0.15, max: 1, step: 0.01, default: 0.35 },
    { key: 'markJunctions', label: 'Vis kryss som små sirkler (kontroll)', type: 'checkbox', default: false },
  ],
};

export function generate({ boundsMm, params: p, imageSampler: img, progress }) {
  const res = p.resolutionMm;
  progress?.(0.05);
  // «Inverter» i bildepanelet betyr hvit penn på sort papir: strekene i bildet er de samme, bare
  // fargene byttes. Derfor oppheves inverteringen her (bruk «Lyse streker på mørk bakgrunn» for
  // bilder som faktisk har lyse streker).
  const imgInverted = !!img.settings?.invert;
  let grid = sampleGrid(boundsMm, res, (x, y) => (imgInverted ? 1 - img.sampleDarkness(x, y) : img.sampleDarkness(x, y)));
  const opts = { ...p };
  let fillOutlines = [];

  if (p.source === 'photo') {
    // Linjeuttrekk fra foto: mørke rygger (Difference of Gaussians) på valgt linjebredde
    const sigma = Math.max(0.5, p.lineDetailMm / res / 2);
    const src = p.invertLines ? grid.data.map((v) => 1 - v) : grid.data;
    const fine = gaussianBlur(src, grid.cols, grid.rows, sigma * 0.6);
    const wide = gaussianBlur(src, grid.cols, grid.rows, sigma * 2.2);
    const ridge = new Float32Array(src.length);
    let max = 1e-6;
    for (let i = 0; i < ridge.length; i++) {
      ridge[i] = Math.max(0, fine[i] - wide[i]);
      if (ridge[i] > max) max = ridge[i];
    }
    for (let i = 0; i < ridge.length; i++) ridge[i] /= max;
    grid = { ...grid, data: ridge };
    opts.invertLines = false;
    opts.autoThreshold = false;
    opts.threshold = 0.55 - 0.5 * p.lineSensitivity;
  } else {
    let dark = p.invertLines ? grid.data.map((v) => 1 - v) : grid.data;
    if (p.presmoothing > 0) dark = gaussianBlur(dark, grid.cols, grid.rows, p.presmoothing);
    let sat = null;
    if (p.colorSuppression > 0) {
      const cg = (ch) => sampleGrid(boundsMm, res, (x, y) => img.sampleChannel(x, y, ch)).data;
      const r = cg('r');
      const g = cg('g');
      const b = cg('b');
      sat = new Float32Array(r.length);
      for (let i = 0; i < sat.length; i++) sat[i] = saturationOf(r[i], g[i], b[i]);
      if (p.presmoothing > 0) sat = gaussianBlur(sat, grid.cols, grid.rows, p.presmoothing);
    }
    const { ink, fillMask } = buildLineInk(dark, grid.cols, grid.rows, sat, { ...p, cellMm: res });
    grid = { ...grid, data: ink };
    opts.invertLines = false;
    if (fillMask) fillOutlines = outlinesOf(fillMask, grid, p);
  }
  progress?.(0.3);

  const { lines, junctions } = traceCenterlines(grid, opts);
  if (fillOutlines.length) lines.push(...fillOutlines);
  progress?.(0.9);

  const layers = [{ layerIndex: 0, color: '#000000', name: 'Midtlinjer', polylines: lines }];
  if (p.markJunctions && junctions.length) {
    const marks = junctions.map(([x, y]) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        pts.push([x + Math.cos(a) * 0.8, y + Math.sin(a) * 0.8]);
      }
      return pts;
    });
    layers.push({ layerIndex: 1, color: '#e03131', name: 'Kryss (kontroll)', polylines: marks });
  }
  progress?.(1);
  return layers;
}

/** Omriss av store mørke flater (marching squares på flatemasken). */
function outlinesOf(mask, grid, p) {
  const data = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) data[i] = mask[i];
  const smooth = gaussianBlur(data, grid.cols, grid.rows, 0.8);
  const minLen = Math.max(p.minLengthMm, 1);
  return isolines({ ...grid, data: smooth }, 0.5, { padValue: 0 })
    .map((pl) => simplify(pl, p.simplifyToleranceMm))
    .filter((pl) => {
      let len = 0;
      for (let i = 1; i < pl.length; i++) len += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
      return len >= minLen;
    });
}
