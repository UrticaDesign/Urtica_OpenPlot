// core/paper.js
// Papirformater, orientering og marger i millimeter (1 enhet = 1 mm).

export const PAPER_FORMATS = {
  A5: { widthMm: 148, heightMm: 210, defaultMarginMm: 15 },
  A4: { widthMm: 210, heightMm: 297, defaultMarginMm: 20 },
  A3: { widthMm: 297, heightMm: 420, defaultMarginMm: 25 },
};

export const PAPER_BACKGROUNDS = {
  white: '#ffffff',
  cream: '#f4ecd8',
  kraft: '#c8a57a',
  navy: '#1c2a44',
  black: '#111111',
};

/**
 * Lager et papiroppsett.
 * @param {object} o
 * @param {'A5'|'A4'|'A3'} o.format
 * @param {'portrait'|'landscape'} o.orientation
 * @param {{top:number,right:number,bottom:number,left:number}} o.margins
 */
export function createPaper({ format = 'A4', orientation = 'portrait', margins } = {}) {
  const def = PAPER_FORMATS[format];
  if (!def) throw new Error(`Ukjent papirformat: ${format}`);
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
