import { IMAGE_SECTION } from './imageSampler.js';
import { WIDER_RANGES, widen } from './ranges.js';

// core/settings.js
// Skjema for globale innstillinger (felles for alle generatorer). DOM-fritt.
// Samme format som generatorenes params, så UI-et kan bygges automatisk.

export const GLOBAL_SECTIONS = [
  {
    title: 'Papir & layout',
    params: [
      { key: 'paperFormat', label: 'Format', type: 'select', options: ['A5', 'A4', 'A3'], default: 'A4' },
      { key: 'orientation', label: 'Orientering', type: 'select', options: ['portrait', 'landscape'], labels: { portrait: 'Stående', landscape: 'Liggende' }, default: 'portrait' },
      { key: 'linkMargins', label: 'Koble marger', type: 'checkbox', default: true },
      { key: 'marginTopMm', label: 'Marg topp (mm)', type: 'range', min: 0, max: 60, step: 0.5, default: 20 },
      { key: 'marginRightMm', label: 'Marg høyre (mm)', type: 'range', min: 0, max: 60, step: 0.5, default: 20 },
      { key: 'marginBottomMm', label: 'Marg bunn (mm)', type: 'range', min: 0, max: 60, step: 0.5, default: 20 },
      { key: 'marginLeftMm', label: 'Marg venstre (mm)', type: 'range', min: 0, max: 60, step: 0.5, default: 20 },
    ],
  },
  {
    title: 'Penn, lag & forhåndsvisning',
    params: [
      { key: 'penWidthMm', label: 'Pennetykkelse (mm)', type: 'select', options: [0.25, 0.4, 0.5, 0.8, 1.0], default: 0.4 },
      { key: 'layerCount', label: 'Antall lag', type: 'range', min: 1, max: 6, step: 1, default: 1 },
      { key: 'monochromePreview', label: 'Vis alle lag i én farge', type: 'checkbox', default: false, previewOnly: true },
      { key: 'paperBackground', label: 'Papir', type: 'select', options: ['white', 'cream', 'kraft', 'navy', 'black'], labels: { white: 'Hvitt', cream: 'Krem', kraft: 'Kraftpapir', navy: 'Mørkeblått', black: 'Sort' }, default: 'white' },
      { key: 'showMarginGuide', label: 'Vis marg-guide', type: 'checkbox', default: true },
      { key: 'showPenUpTravel', label: 'Vis luftbevegelser (pen-up)', type: 'checkbox', default: false },
      { key: 'playbackProgress', label: 'Spill av plott (%)', type: 'range', min: 0, max: 100, step: 0.5, default: 100, previewOnly: true },
    ],
  },
  {
    title: 'Ramme',
    params: [
      { key: 'showFrame', label: 'Vis ramme', type: 'checkbox', default: false },
      { key: 'frameStyle', label: 'Rammestil', type: 'select', options: ['single', 'double', 'corner-ticks'], labels: { single: 'Enkel', double: 'Dobbel', 'corner-ticks': 'Hjørnemerker' }, default: 'single' },
      { key: 'frameOffsetMm', label: 'Avstand fra motivet (mm)', type: 'range', min: 0, max: 15, step: 0.5, default: 3 },
      { key: 'frameDoubleGapMm', label: 'Avstand dobbel ramme (mm)', type: 'range', min: 0.5, max: 6, step: 0.1, default: 1.5 },
      { key: 'cornerTickMm', label: 'Lengde hjørnemerker (mm)', type: 'range', min: 3, max: 30, step: 0.5, default: 10 },
      { key: 'frameLayer', label: 'Rammens lag', type: 'select', options: ['own', 'first'], labels: { own: 'Eget lag (egen penn)', first: 'Samme som lag 1' }, default: 'own' },
    ],
  },
  {
    title: 'Plotter-optimalisering',
    params: [
      { key: 'enableClipping', label: 'Klipp mot marg', type: 'checkbox', default: true },
      { key: 'enableDeduplication', label: 'Fjern duplikater', type: 'checkbox', default: true },
      { key: 'dedupeToleranceMm', label: 'Duplikat-toleranse (mm)', type: 'range', min: 0.01, max: 0.5, step: 0.01, default: 0.05 },
      { key: 'enableLineJoining', label: 'Slå sammen linjer', type: 'checkbox', default: true },
      { key: 'joinToleranceMm', label: 'Sammenslåing-toleranse (mm)', type: 'range', min: 0.05, max: 1.0, step: 0.01, default: 0.15 },
      { key: 'enablePathSorting', label: 'Sorter rute (nearest neighbor)', type: 'checkbox', default: true },
      { key: 'plotSpeedMmPerSec', label: 'Plottehastighet (mm/s)', type: 'range', min: 10, max: 150, step: 1, default: 50 },
    ],
  },
];

export const GLOBAL_PARAMS = GLOBAL_SECTIONS.flatMap((s) => s.params);
widen(GLOBAL_PARAMS, WIDER_RANGES.globals);

/** Innstillinger som bare påvirker visningen, ikke geometrien. */
export const PREVIEW_ONLY_KEYS = new Set([
  'penWidthMm',
  'paperBackground',
  'showMarginGuide',
  'showPenUpTravel',
  'playbackProgress',
  'showImageUnderlay',
  'monochromePreview',
]);

export function defaultGlobals() {
  const out = {};
  for (const def of GLOBAL_PARAMS) out[def.key] = def.default;
  for (const def of IMAGE_SECTION.params) out[def.key] = def.default;
  out.seed = 48291;
  return out;
}
