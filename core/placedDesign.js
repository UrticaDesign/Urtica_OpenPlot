// core/placedDesign.js
// Et ferdig design lagt inn i et felt i en annen tegning (kalenderen): streker fra en fil (SVG og andre
// strekfiler), eller et oppsett (JSON) som regnes ut på nytt i feltet. DOM-fri.

import { clipPolyline } from './clipper.js';

export function boundsOf(layers) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of layers) for (const pl of l.polylines) for (const [x, y] of pl) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** Kvarte omdreininger rundt (0, 0). */
const turn = (layers, deg) => {
  const q = (((Math.round(deg / 90) % 4) + 4) % 4);
  const f = [null, ([x, y]) => [-y, x], ([x, y]) => [-x, -y], ([x, y]) => [y, -x]][q];
  return f ? layers.map((l) => ({ ...l, polylines: l.polylines.map((pl) => pl.map(f)) })) : layers;
};

/** Legger lagene i rektangelet r. cover: fyller hele feltet og kutter det som stikker utenfor. */
export function fitInto(layers, r, { cover = false, rotateDeg = 0 } = {}) {
  const src = turn(layers, rotateDeg);
  const b = boundsOf(src);
  if (!b) return [];
  const kx = r.w / Math.max(b.w, 1e-6), ky = r.h / Math.max(b.h, 1e-6);
  const k = cover ? Math.max(kx, ky) : Math.min(kx, ky);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, X = r.x + r.w / 2, Y = r.y + r.h / 2;
  return src.map((l) => ({ ...l, polylines: l.polylines.flatMap((pl) => clipPolyline(pl.map(([x, y]) => [X + (x - cx) * k, Y + (y - cy) * k]), r)) }));
}

/** Innstillingene til oppsettet i feltet: eget ark på størrelse med feltet, uten ramme, merker, signatur og dypping. */
export function fieldGlobals(globals, w, h) {
  return {
    ...globals,
    paperFormat: 'custom', orientation: w > h ? 'landscape' : 'portrait', paperCustomWidthMm: w, paperCustomHeightMm: h,
    marginTopMm: 0, marginRightMm: 0, marginBottomMm: 0, marginLeftMm: 0,
    exhibitLayout: 'none', propRule: 'none', multiUpCols: 1, multiUpRows: 1, multiUpLayout: 'grid', multiUpCount: 1, showFrame: false,
    ...PLAIN_GLOBALS,
  };
}
/** Det som hører til arket og plottingen, ikke til selve designet. */
export const PLAIN_GLOBALS = {
  showSignature: false, cutMarks: false, cropMarksOn: false, centerMarksOn: false, cutLineOn: false, foldMarks: 'none', holeMarks: 'none',
  registrationMarks: false, dipEnabled: false, penTestStroke: false, resumePct: 0, propGuides: false, penType: 'none', penStrokeDirection: 'any',
};
