// core/heightField.js
// Linjer og felt ut av en jevn flate av tall over arket: nivålinjer uten kantstreker, og lukkede felt. DOM-fri.

import { clipPolyline } from './clipper.js';
import { insideRings } from './fillEngine.js';
import { isolines } from './marchingSquares.js';
import { simplify } from './polyline.js';

/** Regner ut at(x, y) over hele flaten, og litt utenfor. at kan gi et tall eller en liste med tall. */
export function heightField(b, cell, at) {
  const [cols, rows] = [Math.ceil(b.w / cell) + 6, Math.ceil(b.h / cell) + 6];
  const [x0, y0] = [b.x - 3 * cell, b.y - 3 * cell];
  const grids = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const v = at(x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell);
    const all = typeof v === 'number' ? [v] : v;
    all.forEach((q, k) => ((grids[k] ??= new Float32Array(cols * rows))[j * cols + i] = q));
  }
  return grids.map((data) => ({ cols, rows, data, cellMm: cell, x0, y0, b }));
}

/** Verdien i et punkt, jevnet ut mellom rutene. */
export function valueAt(g, x, y) {
  const u = Math.max(0, Math.min(g.cols - 1.001, (x - g.x0) / g.cellMm - 0.5));
  const v = Math.max(0, Math.min(g.rows - 1.001, (y - g.y0) / g.cellMm - 0.5));
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [s, t, p] = [u - i, v - j, j * g.cols + i];
  return (g.data[p] * (1 - s) + g.data[p + 1] * s) * (1 - t) + (g.data[p + g.cols] * (1 - s) + g.data[p + g.cols + 1] * s) * t;
}

/** Nivålinjene for ett tall, klippet mot flaten uten at kanten tegnes. */
export function levelLines(g, t, shortest = 1) {
  return isolines(g, t).flatMap((pl) => clipPolyline(pl, g.b)).filter((pl) => pl.length > 1 && long(pl, shortest)).map((pl) => simplify(pl, 0.03));
}

/** Feltene der verdien er større enn t, som lukkede ringer. Hull er med som egne ringer. */
export function levelRings(g, t, smallest = 1) {
  const { b, cellMm } = g;
  const clamp = ([x, y]) => [Math.max(b.x, Math.min(b.x + b.w, x)), Math.max(b.y, Math.min(b.y + b.h, y))];
  // Utenfor flaten er det ingenting, så feltene lukkes langs kanten
  const cut = { ...g, data: g.data.map((v, p) => {
    const x = g.x0 + ((p % g.cols) + 0.5) * cellMm;
    const y = g.y0 + (Math.floor(p / g.cols) + 0.5) * cellMm;
    return x < b.x - cellMm || y < b.y - cellMm || x > b.x + b.w + cellMm || y > b.y + b.h + cellMm ? Math.min(v, t - 1) : v;
  }) };
  return isolines(cut, t, { padValue: t - 1 }).map((r) => simplify([...r, r[0]].map(clamp), 0.03)).filter((r) => r.length > 3 && size(r) > smallest);
}

/** Deler ringene i felt som henger sammen: et ytre omriss og hullene rett innenfor det. */
export function regionsOf(rings) {
  const list = rings.map((r) => {
    const xs = r.map((q) => q[0]);
    const ys = r.map((q) => q[1]);
    return { r, a: size(r), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }).sort((p, q) => q.a - p.a);
  const out = [];
  list.forEach((e, i) => {
    // Ringene krysser aldri hverandre, så ett punkt er nok til å se hvem som ligger rundt
    const [x, y] = e.r[0];
    const around = list.slice(0, i).filter((o) => x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1 && insideRings([o.r], x, y));
    if (around.length % 2) around.at(-1).own?.push(e.r);
    else out.push((e.own = [e.r]));
  });
  return out;
}

const long = (pl, min) => {
  let l = 0;
  for (let i = 1; i < pl.length && l < min; i++) l += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return l >= min;
};
const size = (r) => Math.abs(r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - y * r[(i + 1) % r.length][0], 0) / 2);
