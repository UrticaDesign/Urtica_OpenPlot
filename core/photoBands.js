// core/photoBands.js
// Leser bånd og flater i et foto av stein eller vann: grensene mellom lyst og mørkt, eller strømmen langs båndene.
// Resultatet har samme form som readSurface, så en fiktiv del kan legges til på samme måte. DOM-fri.

import { gaussianBlur } from './imageFilters.js';
import { levelRings, regionsOf } from './heightField.js';
import { isolines } from './marchingSquares.js';
import { photoPlace } from './photoPlace.js';
import { chaikin, length, resample, simplify } from './polyline.js';
import { flowLines, readGrain } from './woodGrain.js';
import { divide } from './woodFiction.js';

/** Bildet i samme oppløsning som rutenettet det er lest i. */
function resizeTo(lum, W, H, w, h) {
  const out = new Float32Array(w * h);
  const small = gaussianBlur(lum, W, H, Math.max(0.3, (W / w) * 0.4));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = small[Math.min(H - 1, Math.floor(((y + 0.5) * H) / h)) * W + Math.min(W - 1, Math.floor(((x + 0.5) * W) / w))];
  return out;
}

/** method: 'bands' (grensene) eller 'flow' (linjer langs båndene). flowMm: avstanden mellom dem. share: se photoPlace. */
export function readBands(p, b, img, { share = null, kind, method, flowMm = 3, progress = () => {} }) {
  const { width: W, height: H } = img;
  const level = Number(p.detail);
  const place = photoPlace(img, b, share);
  const { perPx } = place;
  const grain = readGrain(img.grids.raw('grey'), W, H, { finePx: Math.max(1.5, p.finePx * [2, 1.4, 1, 0.8][level - 1]), evenLight: 0.7, calm: 0.5, progress: (f) => progress(f * 0.8) });
  const { w, h, k } = grain;
  const toMm = (pl) => simplify(chaikin(resample(pl.map(([x, y]) => place.toMm(x / k, y / k)), Math.max(0.5, perPx * p.finePx * 0.6)), 2), 0.03);
  const keep = (list) => list.map(toMm).filter((pl) => pl.length > 1 && length(pl) >= p.minLengthMm * (level === 1 ? 2 : 1));
  const tone = gaussianBlur(grain.tone, w, h, 1);
  const grid = { cols: w, rows: h, data: tone, cellMm: 1, x0: 0, y0: 0 };
  // Kanten av fotoet er ikke en linje i motivet
  const inner = (x, y) => x > 1.5 && y > 1.5 && x < w - 1.5 && y < h - 1.5;
  // I jevne partier er det bare korn og støy. En ekte grense har et tydelig sprang i lysstyrke hele veien.
  const soft = gaussianBlur(resizeTo(img.grids.raw('grey'), W, H, w, h), w, h, Math.max(1, p.finePx * k * 0.6));
  const jump = (pl) => {
    const v = [];
    for (let i = 0; i < pl.length; i += 3) {
      const [x, y] = [Math.max(1, Math.min(w - 2, Math.round(pl[i][0]))), Math.max(1, Math.min(h - 2, Math.round(pl[i][1])))];
      const q = y * w + x;
      v.push(Math.hypot(soft[q + 1] - soft[q - 1], soft[q + w] - soft[q - w]));
    }
    return v.sort((a, c) => a - c)[v.length >> 1];
  };
  const usual = isolines(grid, 0).filter((pl) => pl.length > 12).map((pl) => [jump(pl), pl.length]).sort((a, c) => c[0] - a[0]);
  // Målestokken er spranget i de tydeligste linjene, som til sammen utgjør en tidel av lengden
  let left = usual.reduce((s, q) => s + q[1], 0) * 0.1;
  const strong = usual.find((q) => (left -= q[1]) <= 0)?.[0] ?? 0;
  const least = strong * 0.62 * (1 - p.sensitivity);
  const real = (pl) => pl.length > 3 && jump(pl) >= least;
  const edges = (t) => keep(divide(isolines(grid, t).filter(real), inner, 1).yes);
  let main;
  let side = [];
  let fine = [];
  if (method === 'flow') main = keep(flowLines(grain, { gapPx: (flowMm * [1.8, 1.3, 1, 0.75][level - 1]) / perPx, minPx: p.minLengthMm / perPx, darkness: 0.5 }).map((pl) => pl.map(([x, y]) => [x * k, y * k])));
  else {
    const t = 0.12 + 0.75 * (1 - p.sensitivity);
    main = edges(0);
    if (level > 2) side = edges(t);
    if (level > 3) fine = edges(-t);
  }
  const rings = levelRings({ ...grid, b: { x: 0, y: 0, w, h } }, 0, 9).filter(real).map((r) => r.map(([x, y]) => place.toMm(x / k, y / k)));
  const total = main.reduce((s, pl) => s + length(pl), 0);
  const info = { place: { x: place.x, y: place.y, w: place.w, h: place.h, flip: place.flip }, [kind]: true, clarity: grain.clarity, veins: main.length, whole: true };
  return { place, W, H, main, side, fine, rims: [], cells: [], rings: regionsOf(rings), info, gap: total > 0 ? (place.w * place.h) / total : null };
}
