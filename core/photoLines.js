// core/photoLines.js
// Leser linjene i et foto av et blad, et snitt eller en kongle og legger dem på arket i mm: omriss, tydelige
// linjer, svakere linjer og de fineste. DOM-fri.

import { gaussianBlur } from './imageFilters.js';
import { isolines } from './marchingSquares.js';
import { photoPlace } from './photoPlace.js';
import { length, simplify } from './polyline.js';
import { readVeins } from './veinPhoto.js';

/** share: hvor stor del av arket fotoet får (null = vanlig plassering). kind: hva som leses, til info-boksen. solid, joined: se readVeins. */
export function readLines(p, b, img, { share = null, kind, solid = false, joined = false, progress }) {
  const { width: W, height: H } = img;
  const level = Number(p.detail);
  const place = photoPlace(img, b, share);
  const { perPx } = place;
  const got = readVeins(['r', 'g', 'b'].map((c) => img.grids.raw(c)), img.grids.raw('grey'), W, H, { sensitivity: p.sensitivity, finePx: p.finePx, tone: p.tone, area: p.area, solid, joined, minPx: Math.max(4, p.minLengthMm / perPx) });
  progress?.(0.7);
  const toLine = (pts) => simplify(pts.map((q) => place.toMm(...q)), 0.04);
  const pick = (lo, hi) => got.lines.filter((l) => l.strength > lo && l.strength <= hi).map((l) => toLine(l.pts));
  const main = pick(0.66, 1);
  const side = level > 1 ? pick(0.2, 0.66) : [];
  const fine = level > 2 ? got.lines.filter((l) => l.strength <= 0.2 && (level > 3 || length(l.pts) > Math.min(W, H) * 0.02)).map((l) => toLine(l.pts)) : [];
  let rims = [];
  if (!got.whole) {
    const soft = gaussianBlur(Float32Array.from(got.mask), W, H, level === 1 ? 4 : 1);
    rims = isolines({ cols: W, rows: H, data: soft, cellMm: 1, x0: 0, y0: 0 }, 0.5, { padValue: 0 }).filter((pl) => length(pl) > 40).map(toLine);
  }
  const info = { place: { x: place.x, y: place.y, w: place.w, h: place.h, flip: place.flip }, [kind]: true, clarity: got.clarity, veins: got.lines.filter((l) => l.strength > 0.2).length, dark: got.dark, whole: got.whole };
  return { place, W, H, mask: got.mask, main, side, fine, rims, info };
}
