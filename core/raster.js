// core/raster.js
// Dybdebuffer i mm for fjerning av skjulte linjer (3D-trådmodell, isometriske blokker).
// Flater rasteriseres som trekanter med w = 1/avstand (lineær i skjermrommet, større = nærmere).
// Linjer samples langs skjermen, og bare bitene som ikke ligger bak en flate beholdes. DOM-fri.

import { simplify } from './polyline.js';

/** Lager en tom buffer over bounds med cellestørrelse cellMm. */
export function createDepthBuffer(bounds, cellMm = 0.3) {
  const W = Math.max(2, Math.ceil(bounds.w / cellMm) + 2);
  const H = Math.max(2, Math.ceil(bounds.h / cellMm) + 2);
  const w = new Float32Array(W * H).fill(-Infinity);
  return { W, H, w, cell: cellMm, x0: bounds.x - cellMm, y0: bounds.y - cellMm };
}

/** Fyller en trekant; punktene er [x, y, w] med w = 1/dybde (større = nærmere). */
export function fillTriangle(buf, A, B, C, shade) {
  const { W, H, cell, x0, y0 } = buf;
  const ax = (A[0] - x0) / cell, ay = (A[1] - y0) / cell;
  const bx = (B[0] - x0) / cell, by = (B[1] - y0) / cell;
  const cx = (C[0] - x0) / cell, cy = (C[1] - y0) / cell;
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-9) return;
  const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
  const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
  const inv = 1 / area;
  for (let j = minY; j <= maxY; j++) {
    const py = j + 0.5;
    for (let i = minX; i <= maxX; i++) {
      const px = i + 0.5;
      let l0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * inv;
      let l1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * inv;
      let l2 = 1 - l0 - l1;
      // Litt raus kant slik at sømmer mellom trekanter ikke lekker
      const e = -0.02;
      if (l0 < e || l1 < e || l2 < e) continue;
      const v = l0 * A[2] + l1 * B[2] + l2 * C[2];
      const k = j * W + i;
      if (v > buf.w[k]) {
        buf.w[k] = v;
        if (shade !== undefined && buf.shade) buf.shade[k] = typeof shade === 'number' ? shade : l0 * shade[0] + l1 * shade[1] + l2 * shade[2];
      }
    }
  }
}

/** Fyller et konvekst polygon (vifte av trekanter). */
export function fillPolygon(buf, pts) {
  for (let i = 1; i + 1 < pts.length; i++) fillTriangle(buf, pts[0], pts[i], pts[i + 1]);
}

// Fjerneste verdi i 3×3 rundt punktet: tilgivende ved skrå flater og silhuetter (maks én celle lekkasje)
function sample(buf, x, y) {
  const ci = Math.floor((x - buf.x0) / buf.cell);
  const cj = Math.floor((y - buf.y0) / buf.cell);
  let m = Infinity;
  for (let j = cj - 1; j <= cj + 1; j++)
    for (let i = ci - 1; i <= ci + 1; i++) {
      const v = i < 0 || j < 0 || i >= buf.W || j >= buf.H ? -Infinity : buf.w[j * buf.W + i];
      if (v < m) m = v;
    }
  return m;
}

/**
 * Synlige biter av en polylinje med punkter [x, y, w]. tol er absolutt toleranse i w
 * (en linje på selve flaten har samme w som flaten). Resultatet er forenklet.
 */
export function visibleRuns(buf, pts, { stepMm = 0.25, tol = 0.01, minRunMm = 0.4 } = {}) {
  const out = [];
  let run = null;
  let runLen = 0;
  const flush = () => {
    if (run && run.length >= 2 && runLen >= minRunMm) out.push(simplify(run, 0.03));
    run = null;
    runLen = 0;
  };
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, ay, aw] = pts[s];
    const [bx, by, bw] = pts[s + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / stepMm));
    for (let k = s === 0 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const w = aw + (bw - aw) * t;
      const z = sample(buf, x, y);
      if (w >= z - tol) {
        if (run) {
          const l = run[run.length - 1];
          runLen += Math.hypot(x - l[0], y - l[1]);
          run.push([x, y]);
        } else run = [[x, y]];
      } else flush();
    }
  }
  flush();
  return out;
}
