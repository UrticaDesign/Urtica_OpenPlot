import { IMAGE_SECTION } from './imageSampler.js';
import { MAP_SECTION } from './mapContext.js';
import { WIDER_RANGES, widen } from './ranges.js';
import { FONT_STYLES, FONT_STYLE_LABELS } from './strokeFont.js';
import { DISTRIBUTIONS, DISTRIBUTION_LABELS } from './layerDistribution.js';
import { SHAPES, SHAPE_LABELS } from './shapes.js';

// core/settings.js
// Skjema for globale innstillinger (felles for alle generatorer). DOM-fritt.
// Samme format som generatorenes params, så UI-et kan bygges automatisk.

export const GLOBAL_SECTIONS = [
  {
    title: 'Form (avgrens mønsteret)',
    params: [
      { key: 'shapeType', label: 'Form', type: 'select', options: SHAPES, labels: SHAPE_LABELS, default: 'none' },
      { key: 'shapeImagePart', label: 'Egen form: hva er formen (sjablong)', type: 'select', options: ['dark', 'light'], labels: { dark: 'Det svarte (mørke) er formen', light: 'Det hvite (lyse) er formen' }, default: 'dark' },
      { key: 'shapeImageThreshold', label: 'Egen form fra bilde: grense mellom svart og hvitt', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: 0.5 },
      { key: 'shapeMode', label: 'Mønsteret tegnes', type: 'select', options: ['inside', 'outside', 'both'], labels: { inside: 'Inne i formen', outside: 'Utenfor formen (formen blir tom)', both: 'Begge steder, på hvert sitt lag' }, default: 'inside' },
      { key: 'shapeSizePct', label: 'Størrelse (% av tegneområdet)', type: 'range', min: 10, max: 100, step: 1, default: 90 },
      { key: 'shapeStretch', label: 'Strekk formen til hele området', type: 'checkbox', default: false },
      { key: 'shapeRotationDeg', label: 'Rotasjon (°)', type: 'range', min: -180, max: 180, step: 1, default: 0 },
      { key: 'shapeOffsetXPct', label: 'Flytt sideveis (%)', type: 'range', min: -50, max: 50, step: 0.5, default: 0 },
      { key: 'shapeOffsetYPct', label: 'Flytt opp/ned (%)', type: 'range', min: -50, max: 50, step: 0.5, default: 0 },
      { key: 'shapePoints', label: 'Antall tagger, blader eller hjørner', type: 'range', min: 3, max: 24, step: 1, default: 5 },
      { key: 'shapeInnerRatio', label: 'Form-detalj (innerradius, hull, avrunding)', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: 0.45 },
      { key: 'shapeGapMm', label: 'Luft mellom mønster og kant (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 0 },
      { key: 'shapeOutline', label: 'Kant rundt formen', type: 'select', options: ['none', 'single', 'double'], labels: { none: 'Ingen', single: 'Enkel strek', double: 'Dobbel strek' }, default: 'single' },
      { key: 'shapeOutlineGapMm', label: 'Avstand dobbel kant (mm)', type: 'range', min: 0.3, max: 8, step: 0.1, default: 1.2 },
      { key: 'shapeOutlineLayer', label: 'Kantens lag', type: 'select', options: ['first', 'own'], labels: { first: 'Samme som lag 1', own: 'Eget lag (egen penn)' }, default: 'first' },
    ],
  },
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
      { key: 'layerDistribution', label: 'Lagfordeling (hvilken penn tegner hva)', type: 'select', options: DISTRIBUTIONS, labels: DISTRIBUTION_LABELS, default: 'generator' },
      { key: 'monochromePreview', label: 'Vis alle lag i én farge', type: 'checkbox', default: false, previewOnly: true },
      { key: 'paperBackground', label: 'Papir', type: 'select', options: ['white', 'cream', 'kraft', 'navy', 'black'], labels: { white: 'Hvitt', cream: 'Krem', kraft: 'Kraftpapir', navy: 'Mørkeblått', black: 'Sort' }, default: 'white' },
      { key: 'showMarginGuide', label: 'Vis marg-guide', type: 'checkbox', default: true },
      { key: 'showPenUpTravel', label: 'Vis luftbevegelser (pen-up)', type: 'checkbox', default: false },
      { key: 'playbackProgress', label: 'Spill av plott (%)', type: 'range', min: 0, max: 100, step: 0.5, default: 100, previewOnly: true },
    ],
  },
  {
    title: 'Ramme & merker',
    params: [
      { key: 'showFrame', label: 'Vis ramme', type: 'checkbox', default: false },
      { key: 'frameStyle', label: 'Rammestil', type: 'select', options: ['single', 'double', 'corner-ticks'], labels: { single: 'Enkel', double: 'Dobbel', 'corner-ticks': 'Hjørnemerker' }, default: 'single' },
      { key: 'frameOffsetMm', label: 'Avstand fra motivet (mm)', type: 'range', min: 0, max: 15, step: 0.5, default: 3 },
      { key: 'frameDoubleGapMm', label: 'Avstand dobbel ramme (mm)', type: 'range', min: 0.5, max: 6, step: 0.1, default: 1.5 },
      { key: 'cornerTickMm', label: 'Lengde hjørnemerker (mm)', type: 'range', min: 3, max: 30, step: 0.5, default: 10 },
      { key: 'registrationMarks', label: 'Registreringsmerker i hjørnene (på hvert lag)', type: 'checkbox', default: false },
      { key: 'regMarkSizeMm', label: 'Størrelse på registreringsmerker (mm)', type: 'range', min: 3, max: 20, step: 0.5, default: 6 },
      { key: 'frameLayer', label: 'Rammens lag', type: 'select', options: ['own', 'first'], labels: { own: 'Eget lag (egen penn)', first: 'Samme som lag 1' }, default: 'own' },
    ],
  },
  {
    title: 'Signatur',
    params: [
      { key: 'showSignature', label: 'Skriv signatur i margen', type: 'checkbox', default: false },
      { key: 'signatureText', label: 'Tekst ({dato}, {år} og {seed} fylles inn)', type: 'text', default: 'Urtica {år}' },
      { key: 'includeSeedInSignature', label: 'Ta med seed-nummeret', type: 'checkbox', default: false },
      { key: 'signatureFont', label: 'Skrift', type: 'select', options: FONT_STYLES, labels: FONT_STYLE_LABELS, default: 'script' },
      { key: 'signatureSizeMm', label: 'Størrelse (mm)', type: 'range', min: 2, max: 12, step: 0.5, default: 4 },
      { key: 'signaturePosition', label: 'Plassering', type: 'select', options: ['bottomRight', 'bottomCenter', 'bottomLeft'], labels: { bottomRight: 'Nederst til høyre', bottomCenter: 'Nederst i midten', bottomLeft: 'Nederst til venstre' }, default: 'bottomRight' },
      { key: 'signatureGapMm', label: 'Avstand under motivet (mm)', type: 'range', min: 0, max: 30, step: 0.5, default: 4 },
      { key: 'signatureLayer', label: 'Signaturens lag', type: 'select', options: ['first', 'own'], labels: { first: 'Samme som lag 1', own: 'Eget lag (egen penn)' }, default: 'first' },
    ],
  },
  {
    title: 'Flere kopier på arket',
    params: [
      { key: 'multiUpCols', label: 'Kolonner', type: 'range', min: 1, max: 8, step: 1, default: 1 },
      { key: 'multiUpRows', label: 'Rader', type: 'range', min: 1, max: 8, step: 1, default: 1 },
      { key: 'multiUpGapMm', label: 'Mellomrom (mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 6 },
      { key: 'multiUpVariants', label: 'Ny variant i hver kopi (ny seed)', type: 'checkbox', default: false },
      { key: 'cutMarks', label: 'Skjæremerker (eget lag)', type: 'checkbox', default: true },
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

// Andre eksportformater. Påvirker bare filen som lastes ned, ikke tegningen.
export const EXPORT_SECTION = {
  title: 'Eksport til andre formater',
  params: [
    { key: 'exportFormat', label: 'Format', type: 'select', options: ['svg-layers', 'gcode', 'hpgl', 'dxf'], labels: { 'svg-layers': 'Én SVG per lag (zip)', gcode: 'G-code (GRBL-plottere)', hpgl: 'HPGL (.plt, eldre plottere)', dxf: 'DXF (CAD, laser, skjæreplotter)' }, default: 'svg-layers', previewOnly: true },
    { type: 'heading', label: 'G-code' },
    { key: 'gcodePenMode', label: 'Pennløft', type: 'select', options: ['servo', 'z', 'spindle'], labels: { servo: 'Servo: M3 S0 / M3 S90', z: 'Z-akse: G0 Z5 / G1 Z0', spindle: 'Av/på: M5 / M3' }, default: 'servo', previewOnly: true },
    { key: 'gcodePenDownS', label: 'Servo: S-verdi for penn nede', type: 'range', min: 0, max: 1000, step: 1, default: 90, previewOnly: true },
    { key: 'gcodePenUpS', label: 'Servo: S-verdi for penn oppe', type: 'range', min: 0, max: 1000, step: 1, default: 0, previewOnly: true },
    { key: 'gcodePenDelayMs', label: 'Pause etter pennløft (ms)', type: 'range', min: 0, max: 1000, step: 10, default: 150, previewOnly: true },
    { key: 'gcodeDrawFeed', label: 'Tegnehastighet (mm/min)', type: 'range', min: 100, max: 20000, step: 50, default: 3000, previewOnly: true },
    { key: 'gcodeTravelFeed', label: 'Flyttehastighet (mm/min)', type: 'range', min: 100, max: 30000, step: 50, default: 6000, previewOnly: true },
    { key: 'gcodeFlipY', label: 'Origo nede til venstre (vanlig for GRBL)', type: 'checkbox', default: true, previewOnly: true },
    { key: 'gcodeLayers', label: 'Flere lag', type: 'select', options: ['pause', 'files'], labels: { pause: 'Én fil, pause (M0) for pennbytte', files: 'Én fil per lag (zip)' }, default: 'pause', previewOnly: true },
  ],
};
GLOBAL_SECTIONS.push(EXPORT_SECTION);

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
  ...EXPORT_SECTION.params.filter((d) => d.key).map((d) => d.key),
]);

export function defaultGlobals() {
  const out = {};
  for (const def of GLOBAL_PARAMS) out[def.key] = def.default;
  for (const def of IMAGE_SECTION.params) out[def.key] = def.default;
  for (const def of MAP_SECTION.params) if (def.key) out[def.key] = def.default;
  out.seed = 48291;
  return out;
}
