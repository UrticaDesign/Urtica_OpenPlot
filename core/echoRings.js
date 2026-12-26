// core/echoRings.js
// Ringer i jevn avstand rundt et motiv, ut over arket. Ringene følger formen og jevnes ut lenger ute.

import { gaussianBlur } from './imageFilters.js';
import { isolines } from './marchingSquares.js';
import { chaikin, length, simplify } from './polyline.js';
import { distanceTo } from './treePhoto.js';

/** inside(x, y): er stedet en del av motivet? Alt i mm. */
export function echoRings(b, inside, { gap, count }) {
  const cell = Math.max(0.4, Math.max(b.w, b.h) / 700);
  const cols = Math.ceil(b.w / cell);
  const rows = Math.ceil(b.h / cell);
  const on = new Uint8Array(cols * rows);
  let any = false;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (inside(b.x + (i + 0.5) * cell, b.y + (j + 0.5) * cell)) on[j * cols + i] = 1, any = true;
  if (!any) return [];
  const data = gaussianBlur(distanceTo((i) => on[i] === 1, cols, rows), cols, rows, 1.5);
  const out = [];
  for (let n = 1; n <= count; n++) {
    const at = (n * gap) / cell;
    for (const pl of isolines({ cols, rows, data, cellMm: cell, x0: b.x, y0: b.y }, at, { padValue: at * 0.999 })) if (length(pl) >= gap * 2) out.push(simplify(chaikin(pl, 1), 0.05));
  }
  return out;
}
