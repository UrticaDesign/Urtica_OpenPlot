// core/demTools.js
// Verktøy for høydedata (DEM) på et rutenett i mm: helning, skyggelegging, fylling av groper,
// vannføring (D8) og «pene» kotesteg. Brukes av orienteringskart, sjøkart, relieffkart og elvekart.
// DOM-fritt.

import { hatchRegion } from './hatching.js';

/** Verdi i rutenettet med bilineær interpolasjon (x, y i mm). */
export function sampleAt(g, x, y) {
  const fx = (x - g.x0) / g.cellMm - 0.5, fy = (y - g.y0) / g.cellMm - 0.5;
  const i = Math.max(0, Math.min(g.cols - 2, Math.floor(fx))), j = Math.max(0, Math.min(g.rows - 2, Math.floor(fy)));
  const tx = Math.max(0, Math.min(1, fx - i)), ty = Math.max(0, Math.min(1, fy - j));
  const d = g.data, c = g.cols;
  const a = d[j * c + i], b = d[j * c + i + 1], e = d[(j + 1) * c + i], f = d[(j + 1) * c + i + 1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (e * (1 - tx) + f * tx) * ty;
}

/**
 * Helning per celle: gx, gy (meter høyde per meter i terrenget) og slope (grader).
 * metersPerMm: hvor mange meter i terrenget én mm på arket er.
 */
export function gradients(g, metersPerMm) {
  const { cols, rows, data } = g;
  const run = g.cellMm * metersPerMm * 2;
  const gx = new Float32Array(cols * rows), gy = new Float32Array(cols * rows), slope = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      const l = data[j * cols + Math.max(0, i - 1)], r = data[j * cols + Math.min(cols - 1, i + 1)];
      const u = data[Math.max(0, j - 1) * cols + i], d = data[Math.min(rows - 1, j + 1) * cols + i];
      gx[k] = (r - l) / run;
      gy[k] = (d - u) / run;
      slope[k] = (Math.atan(Math.hypot(gx[k], gy[k])) * 180) / Math.PI;
    }
  return { gx, gy, slope };
}

/** Skyggelegging (0 = mørkt, 1 = lyst) med lys fra azimut (grader, 315 = nordvest) og høyde. */
export function hillshade(grad, azimuthDeg = 315, altitudeDeg = 45, exaggeration = 1) {
  const az = (azimuthDeg * Math.PI) / 180, alt = (altitudeDeg * Math.PI) / 180;
  // Arket har y nedover; lyset kommer fra retningen (sin az, -cos az)
  const lx = Math.sin(az) * Math.cos(alt), ly = -Math.cos(az) * Math.cos(alt), lz = Math.sin(alt);
  const out = new Float32Array(grad.gx.length);
  for (let k = 0; k < out.length; k++) {
    const nx = -grad.gx[k] * exaggeration, ny = -grad.gy[k] * exaggeration;
    const len = Math.hypot(nx, ny, 1);
    out[k] = Math.max(0, (nx * lx + ny * ly + lz) / len);
  }
  return out;
}

/** «Pent» steg (1, 2, 2,5, 5, 10 …) nær ønsket verdi. */
export function niceStep(raw) {
  const r = Math.max(0.5, raw);
  const pow = 10 ** Math.floor(Math.log10(r));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= r * 0.8) return m * pow;
  return 10 * pow;
}

/**
 * Fyller groper (priority flood, Barnes mfl. 2014), så vann alltid kan renne ut av kartet eller i havet.
 * Celler under seaLevel regnes som hav og fylles ikke. Returnerer ny Float32Array.
 */
export function fillDepressions(g, seaLevel = 0) {
  const { cols, rows, data } = g;
  const out = Float32Array.from(data);
  const done = new Uint8Array(cols * rows);
  // Enkel binær haug på (høyde, indeks)
  const hv = [], hi = [];
  const push = (v, i) => {
    let n = hv.length;
    hv.push(v); hi.push(i);
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (hv[p] <= hv[n]) break;
      [hv[p], hv[n]] = [hv[n], hv[p]]; [hi[p], hi[n]] = [hi[n], hi[p]];
      n = p;
    }
  };
  const pop = () => {
    const v = hv[0], i = hi[0];
    const lv = hv.pop(), li = hi.pop();
    if (hv.length) {
      hv[0] = lv; hi[0] = li;
      let n = 0;
      for (;;) {
        const a = 2 * n + 1, b = a + 1;
        let m = n;
        if (a < hv.length && hv[a] < hv[m]) m = a;
        if (b < hv.length && hv[b] < hv[m]) m = b;
        if (m === n) break;
        [hv[m], hv[n]] = [hv[n], hv[m]]; [hi[m], hi[n]] = [hi[n], hi[m]];
        n = m;
      }
    }
    return i;
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1 || data[k] <= seaLevel) {
        done[k] = 1;
        push(out[k], k);
      }
    }
  while (hv.length) {
    const k = pop();
    const i = k % cols, j = (k / cols) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const x = i + di, y = j + dj;
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const n = y * cols + x;
        if (done[n]) continue;
        done[n] = 1;
        if (out[n] <= out[k]) out[n] = out[k] + 1e-4;
        push(out[n], n);
      }
  }
  return out;
}

const D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** Vannføring: hver celle renner til laveste nabo (D8). Returnerer { down, acc } (acc = antall celler oppstrøms + 1). */
export function flowAccumulation(filled, cols, rows) {
  const n = cols * rows;
  const down = new Int32Array(n).fill(-1);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      let best = -1, bestDrop = 0;
      for (const [di, dj] of D8) {
        const x = i + di, y = j + dj;
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const m = y * cols + x;
        const drop = (filled[k] - filled[m]) / (di && dj ? Math.SQRT2 : 1);
        if (drop > bestDrop) { bestDrop = drop; best = m; }
      }
      down[k] = best;
    }
  // Sorter fra høyest til lavest og send vannet nedover
  const order = Array.from({ length: n }, (_, k) => k).sort((a, b) => filled[b] - filled[a]);
  const acc = new Float32Array(n).fill(1);
  for (const k of order) if (down[k] >= 0) acc[down[k]] += acc[k];
  return { down, acc };
}

/** Skravering av et område (test(x, y) sann innenfor), som rette streker fra start til slutt. */
export function hatchArea(bounds, angleDeg, spacing, test, phase = 0) {
  return hatchRegion(bounds, (angleDeg * Math.PI) / 180, spacing, test, { sampleMm: Math.min(0.4, spacing / 2), phase, minRunMm: 0.6 }).map((r) => [r[0], r[r.length - 1]]);
}
