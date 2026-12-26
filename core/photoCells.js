// core/photoCells.js
// Lukkede felt mellom linjene som er lest i et foto: leirflak mellom sprekker, eller stein mellom fuger. DOM-fri.

import { gaussianBlur } from './imageFilters.js';
import { isolines } from './marchingSquares.js';
import { resample, simplify } from './polyline.js';
import { distanceTo } from './treePhoto.js';

const ringArea = (r) => Math.abs(r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - y * r[(i + 1) % r.length][0], 0) / 2);

/** box: { x, y, w, h } der fotoet ligger. gap: bredden på sprekken eller fugen. minSize: minste bredde på et felt. */
export function cellsBetween(lines, box, { gap, minSize, inside = null }) {
  const cell = Math.max(0.18, Math.max(box.w, box.h) / 900);
  const [cols, rows] = [Math.ceil(box.w / cell), Math.ceil(box.h / cell)];
  const on = new Uint8Array(cols * rows);
  for (const pl of lines) for (const [x, y] of resample(pl, cell * 0.6)) {
    const [i, j] = [Math.floor((x - box.x) / cell), Math.floor((y - box.y) / cell)];
    if (i >= 0 && j >= 0 && i < cols && j < rows) on[j * cols + i] = 1;
  }
  // Linjer som stopper like før en annen linje eller kanten, forlenges dit, ellers flyter feltene sammen
  const reach = Math.min(box.w, box.h) * 0.07;
  const add = [];
  for (const pl of lines) for (const [e, back] of [[pl.at(-1), pl[Math.max(0, pl.length - 4)]], [pl[0], pl[Math.min(3, pl.length - 1)]]]) {
    const dir = Math.atan2(e[1] - back[1], e[0] - back[0]);
    let best = null;
    for (const turn of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.3, -1.3]) {
      const [c, q] = [Math.cos(dir + turn), Math.sin(dir + turn)];
      for (let d = cell * 2.5; d < reach; d += cell * 0.7) {
        const [i, j] = [Math.floor((e[0] + c * d - box.x) / cell), Math.floor((e[1] + q * d - box.y) / cell)];
        if (i < 0 || j < 0 || i >= cols || j >= rows || on[j * cols + i]) {
          const cost = d * (1 + Math.abs(turn) * 0.7);
          if (!best || cost < best.cost) best = { cost, c, q, d };
          break;
        }
      }
    }
    if (best) add.push([e, best]);
  }
  for (const [e, { c, q, d }] of add) for (let t = 0; t <= d; t += cell * 0.6) {
    const [i, j] = [Math.floor((e[0] + c * t - box.x) / cell), Math.floor((e[1] + q * t - box.y) / cell)];
    if (i >= 0 && j >= 0 && i < cols && j < rows) on[j * cols + i] = 1;
  }
  for (let i = 0; i < cols; i++) on[i] = on[(rows - 1) * cols + i] = 1;
  for (let j = 0; j < rows; j++) on[j * cols] = on[j * cols + cols - 1] = 1;
  if (inside) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (!inside(box.x + (i + 0.5) * cell, box.y + (j + 0.5) * cell)) on[j * cols + i] = 1;
  const far = distanceTo((i) => on[i] === 1, cols, rows).map((v) => Math.min(v, (gap / cell) * 3 + 6));
  const at = Math.max(0.9, gap / 2 / cell);
  const list = isolines({ cols, rows, data: gaussianBlur(far, cols, rows, 1), cellMm: cell, x0: box.x, y0: box.y }, at, { padValue: 0 }).filter((r) => r.length > 6);
  return list.map((r) => simplify([...r, r[0]], 0.05)).filter((r) => ringArea(r) > minSize * minSize);
}

/** Vanlig bredde på feltene (medianen), eller null uten felt. */
export function usualSize(rings) {
  if (rings.length < 3) return null;
  const v = rings.map(ringArea).sort((a, b) => a - b);
  return Math.sqrt(v[v.length >> 1]);
}
