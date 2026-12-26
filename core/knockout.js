// core/knockout.js
// Tar bort strekene som ligger inne i et sett rektangler, for eksempel bak tall og tekst. DOM-fri.

import { length } from './polyline.js';

/**
 * @param rects [{ x0, y0, x1, y1 }]
 * @param minMm  avkuttede biter som er kortere enn dette, tas bort (hele linjer røres ikke)
 * @returns polylinjene utenfor rektanglene
 */
export function knockout(polylines, rects, minMm = 0) {
  if (!rects.length) return polylines;
  // Rutenett, så hver strek bare prøves mot rektanglene i nærheten
  let size = 0;
  for (const r of rects) size += r.x1 - r.x0 + (r.y1 - r.y0);
  size = Math.max(2, size / rects.length);
  const grid = new Map();
  const key = (i, j) => i * 100003 + j;
  const cell = (v) => Math.floor(v / size);
  rects.forEach((r, n) => {
    for (let i = cell(r.x0); i <= cell(r.x1); i++) for (let j = cell(r.y0); j <= cell(r.y1); j++) {
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(n);
    }
  });
  const out = [];
  for (const pl of polylines) {
    let cur = [pl[0]], cut = false;
    const flush = () => { if (cur.length > 1 && (!cut || length(cur) >= minMm)) out.push(cur); cur = []; };
    for (let i = 1; i < pl.length; i++) {
      const [ax, ay] = pl[i - 1], [bx, by] = pl[i];
      const near = new Set();
      for (let c = cell(Math.min(ax, bx)); c <= cell(Math.max(ax, bx)); c++) for (let d = cell(Math.min(ay, by)); d <= cell(Math.max(ay, by)); d++) for (const n of grid.get(key(c, d)) || []) near.add(n);
      const holes = [];
      for (const n of near) {
        const t = inside(ax, ay, bx - ax, by - ay, rects[n]);
        if (t) holes.push(t);
      }
      holes.sort((p, q) => p[0] - q[0]);
      let t0 = 0;
      const at = (t) => (t <= 0 ? pl[i - 1] : t >= 1 ? pl[i] : [ax + (bx - ax) * t, ay + (by - ay) * t]);
      for (const [a, b] of holes) {
        if (b <= t0) continue;
        cut = true;
        if (a > t0) {
          if (!cur.length) cur.push(at(t0));
          cur.push(at(a));
        }
        flush();
        t0 = b;
      }
      if (t0 < 1) {
        if (!cur.length) cur.push(at(t0));
        cur.push(pl[i]);
      }
    }
    flush();
  }
  return out;
}

/** Den delen [t0, t1] av streken som ligger inne i rektangelet, eller null. */
function inside(x, y, dx, dy, r) {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[x, dx, r.x0, r.x1], [y, dy, r.y0, r.y1]]) {
    if (Math.abs(d) < 1e-12) {
      if (p <= lo || p >= hi) return null;
      continue;
    }
    const a = (lo - p) / d, b = (hi - p) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  return t1 > t0 ? [t0, t1] : null;
}
