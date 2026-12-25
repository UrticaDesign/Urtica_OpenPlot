// core/paper.js
// Papirformater, orientering og marger i millimeter (1 enhet = 1 mm).

// Bare europeiske/metriske formater (ISO 216 A og B, kvadratiske, foto- og rammestørrelser).
// Marg som standard: omtrent 9,5 % av korteste side, rundet til nærmeste 5 mm (A4 → 20 mm).
const F = (label, group, w, h, m) => ({ label, group, widthMm: w, heightMm: h, defaultMarginMm: m ?? Math.max(5, Math.round((Math.min(w, h) * 0.095) / 5) * 5) });
export const PAPER_FORMATS = {
  A6: F('A6 (105 × 148 mm, postkort)', 'A-serien', 105, 148, 10),
  A5: F('A5 (148 × 210 mm)', 'A-serien', 148, 210, 15),
  A4: F('A4 (210 × 297 mm)', 'A-serien', 210, 297, 20),
  A3: F('A3 (297 × 420 mm)', 'A-serien', 297, 420, 25),
  A2: F('A2 (420 × 594 mm)', 'A-serien', 420, 594, 35),
  B6: F('B6 (125 × 176 mm)', 'B-serien', 125, 176),
  B5: F('B5 (176 × 250 mm)', 'B-serien', 176, 250),
  B4: F('B4 (250 × 353 mm)', 'B-serien', 250, 353),
  B3: F('B3 (353 × 500 mm)', 'B-serien', 353, 500),
  C6: F('C6-konvolutt (114 × 162 mm)', 'Konvolutt', 114, 162, 8),
  DL: F('DL-konvolutt (110 × 220 mm)', 'Konvolutt', 110, 220, 8),
  C5: F('C5-konvolutt (162 × 229 mm)', 'Konvolutt', 162, 229, 10),
  C4: F('C4-konvolutt (229 × 324 mm)', 'Konvolutt', 229, 324, 12),
  SQ15: F('Kvadrat 15 × 15 cm', 'Kvadratisk', 150, 150),
  SQ20: F('Kvadrat 20 × 20 cm', 'Kvadratisk', 200, 200),
  SQ25: F('Kvadrat 25 × 25 cm', 'Kvadratisk', 250, 250),
  SQ30: F('Kvadrat 30 × 30 cm', 'Kvadratisk', 300, 300),
  P10x15: F('Foto 10 × 15 cm', 'Foto og ramme', 100, 150, 8),
  P13x18: F('Foto 13 × 18 cm', 'Foto og ramme', 130, 180),
  P15x20: F('Foto 15 × 20 cm', 'Foto og ramme', 150, 200),
  P18x24: F('Ramme 18 × 24 cm', 'Foto og ramme', 180, 240),
  P24x30: F('Ramme 24 × 30 cm', 'Foto og ramme', 240, 300),
  P30x40: F('Plakat 30 × 40 cm', 'Plakat', 300, 400),
  P40x50: F('Plakat 40 × 50 cm', 'Plakat', 400, 500),
  P50x70: F('Plakat 50 × 70 cm', 'Plakat', 500, 700, 40),
  custom: F('Eget format (velg mål)', 'Eget', 210, 297, 20),
};
export const PAPER_FORMAT_IDS = Object.keys(PAPER_FORMATS);
export const PAPER_FORMAT_LABELS = Object.fromEntries(PAPER_FORMAT_IDS.map((k) => [k, PAPER_FORMATS[k].label]));

export const PAPER_BACKGROUNDS = {
  white: '#ffffff',
  cream: '#f4ecd8',
  ivory: '#faf6ea',
  grey: '#d4d4d0',
  sage: '#cfd8c4',
  rose: '#ecd3cf',
  kraft: '#c8a57a',
  navy: '#1c2a44',
  green: '#1f3b2d',
  black: '#111111',
};
export const PAPER_COLOR_IDS = Object.keys(PAPER_BACKGROUNDS);
export const PAPER_COLOR_LABELS = {
  white: 'Hvitt', cream: 'Krem', ivory: 'Elfenben', grey: 'Lys grå', sage: 'Salvie', rose: 'Rosa',
  kraft: 'Kraftpapir', navy: 'Mørkeblått', green: 'Mørkegrønt', black: 'Sort',
};
export const DARK_PAPERS = new Set(['navy', 'green', 'black']);

/**
 * Papirtyper. Egenskapene brukes av penneprofilene (blødning, tekstur, hvor vått papiret tåler).
 * bleed: hvor mye blekket trekker ut (0–1). texture: hvor ru overflaten er (0–1).
 * wet: tåler vann og maling (0–1). color: foreslått papirfarge.
 */
export const PAPER_TYPES = {
  copy: { label: 'Kopipapir (80 g)', bleed: 0.35, texture: 0.1, wet: 0.05, color: 'white', help: 'Billig og greit til prøver. Tusj kan blø litt og gå gjennom. Tett skravering kan gjøre arket bølgete. Kulepenn fungerer godt.' },
  drawing: { label: 'Tegnepapir (120–200 g)', bleed: 0.2, texture: 0.3, wet: 0.2, color: 'white', help: 'Et trygt standardvalg for kulepenn, fineliner og blyant. Tåler tett skravering bedre enn kopipapir.' },
  bristol: { label: 'Bristol / glatt kartong', bleed: 0.05, texture: 0.02, wet: 0.25, color: 'white', help: 'Svært glatt. Gir skarpe, fine linjer med fineliner og tusj. Det beste valget for detaljerte plott med tynne penner.' },
  mixed: { label: 'Mixed media (200–300 g)', bleed: 0.15, texture: 0.35, wet: 0.6, color: 'white', help: 'Tåler litt vann og blekk. God til tusj, pensel med lite vann og blandede teknikker.' },
  watercolorCold: { label: 'Akvarellpapir, grovt (cold press)', bleed: 0.25, texture: 0.75, wet: 1, color: 'white', help: 'Ru overflate. Kulepenn hopper over og gir en levende, brutt strek. Til pensel og akvarell: tape papiret fast, og la det tørke mellom lagene.' },
  watercolorHot: { label: 'Akvarellpapir, glatt (hot press)', bleed: 0.2, texture: 0.2, wet: 1, color: 'white', help: 'Glatt akvarellpapir. Godt til både pensel og fine linjer. Maling tørker raskere enn på grovt papir.' },
  kraft: { label: 'Kraftpapir', bleed: 0.4, texture: 0.4, wet: 0.2, color: 'kraft', help: 'Brunt og litt sugende. Hvit, gull eller sølv penn gir god kontrast. Svart tusj kan blø.' },
  black: { label: 'Sort kartong', bleed: 0.15, texture: 0.2, wet: 0.3, color: 'black', help: 'Bruk dekkende penner: hvit gelpenn, metallic eller lakkpenn. Velg «Inverter» i bildedelen for å se det riktig.' },
  tracing: { label: 'Kalkerpapir / vellum', bleed: 0.02, texture: 0.0, wet: 0.0, color: 'ivory', help: 'Gjennomsiktig og glatt. Blekk tørker sakte, så sett ned hastigheten litt. Fint til lag som legges oppå hverandre.' },
  card: { label: 'Kartong / postkort (250–350 g)', bleed: 0.15, texture: 0.25, wet: 0.4, color: 'white', help: 'Stivt og fint til kort og små trykk. Sjekk at pennen ikke tar i når platen er tykkere.' },
};
export const PAPER_TYPE_IDS = Object.keys(PAPER_TYPES);
export const PAPER_TYPE_LABELS = Object.fromEntries(PAPER_TYPE_IDS.map((id) => [id, PAPER_TYPES[id].label]));
export const PAPER_TYPE_HELP = Object.fromEntries(PAPER_TYPE_IDS.map((id) => [id, PAPER_TYPES[id].help]));

/**
 * Lager et papiroppsett.
 * @param {object} o
 * @param {'A5'|'A4'|'A3'} o.format
 * @param {'portrait'|'landscape'} o.orientation
 * @param {{top:number,right:number,bottom:number,left:number}} o.margins
 */
export function createPaper({ format = 'A4', orientation = 'portrait', margins, customWidthMm, customHeightMm } = {}) {
  let def = PAPER_FORMATS[format];
  if (!def) throw new Error(`Ukjent papirformat: ${format}`);
  if (format === 'custom') {
    const cw = Math.max(30, Math.min(2000, +customWidthMm || 210));
    const ch = Math.max(30, Math.min(2000, +customHeightMm || 297));
    // Eget format: oppgitt bredde × høyde gjelder stående; liggende bytter dem
    def = { ...def, widthMm: Math.min(cw, ch), heightMm: Math.max(cw, ch), square: cw === ch };
  }
  const portrait = orientation !== 'landscape';
  const widthMm = portrait ? def.widthMm : def.heightMm;
  const heightMm = portrait ? def.heightMm : def.widthMm;
  const m = margins || {
    top: def.defaultMarginMm,
    right: def.defaultMarginMm,
    bottom: def.defaultMarginMm,
    left: def.defaultMarginMm,
  };
  const clean = {
    top: clampMargin(m.top, heightMm),
    right: clampMargin(m.right, widthMm),
    bottom: clampMargin(m.bottom, heightMm),
    left: clampMargin(m.left, widthMm),
  };
  // Sørg for at tegneområdet aldri blir negativt
  const w = Math.max(1, widthMm - clean.left - clean.right);
  const h = Math.max(1, heightMm - clean.top - clean.bottom);
  return {
    format,
    orientation: portrait ? 'portrait' : 'landscape',
    widthMm,
    heightMm,
    margins: clean,
    boundsMm: { x: clean.left, y: clean.top, w, h },
  };
}

function clampMargin(v, size) {
  const n = Number.isFinite(+v) ? +v : 0;
  return Math.max(0, Math.min(n, size / 2 - 0.5));
}

export function defaultMargin(format) {
  return PAPER_FORMATS[format]?.defaultMarginMm ?? 20;
}
