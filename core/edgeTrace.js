// core/edgeTrace.js
// Kantdeteksjon og sporing til polylinjer, på et rutenett i mm over tegneområdet.
// Sobel / Canny (NMS + hysterese) / DoG (tegnede linjer) -> binærkart -> Zhang-Suen-tynning
// -> sporing av skjelettet til sammenhengende polylinjer. DOM-fri.

import { gaussianBlur } from './imageFilters.js';

/** Sampler en funksjon (xMm, yMm) -> verdi inn i et rutenett over bounds. */
export function sampleGrid(bounds, cellMm, fn) {
  const cols = Math.max(3, Math.ceil(bounds.w / cellMm));
  const rows = Math.max(3, Math.ceil(bounds.h / cellMm));
  const data = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    const y = bounds.y + (j + 0.5) * cellMm;
    for (let i = 0; i < cols; i++) data[j * cols + i] = fn(bounds.x + (i + 0.5) * cellMm, y);
  }
  return { cols, rows, cellMm, x0: bounds.x, y0: bounds.y, data };
}

function percentile(arr, q) {
  // Rask tilnærming med histogram (verdier 0..1+)
  const bins = 1024;
  let max = 0;
  for (let i = 0; i < arr.length; i++) if (arr[i] > max) max = arr[i];
  if (max <= 0) return 0;
  const hist = new Uint32Array(bins);
  for (let i = 0; i < arr.length; i++) hist[Math.min(bins - 1, Math.floor((arr[i] / max) * (bins - 1)))]++;
  const target = arr.length * q;
  let acc = 0;
  for (let b = 0; b < bins; b++) {
    acc += hist[b];
    if (acc >= target) return ((b + 1) / bins) * max;
  }
  return max;
}

function sobelGrid(src, W, H) {
  const mag = new Float32Array(W * H);
  const dir = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const a = src[i - W - 1], b = src[i - W], c = src[i - W + 1];
      const d = src[i - 1], f = src[i + 1];
      const g = src[i + W - 1], h = src[i + W], k = src[i + W + 1];
      const gx = c + 2 * f + k - (a + 2 * d + g);
      const gy = g + 2 * h + k - (a + 2 * b + c);
      mag[i] = Math.hypot(gx, gy);
      dir[i] = Math.atan2(gy, gx);
    }
  }
  return { mag, dir };
}

/** Non-maximum suppression: beholder bare toppen på tvers av kanten (1 celle bred). */
function nonMaxSuppress(mag, dir, W, H) {
  const out = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const m = mag[i];
      if (m === 0) continue;
      let a = dir[i];
      if (a < 0) a += Math.PI;
      let n1;
      let n2;
      if (a < Math.PI / 8 || a >= (7 * Math.PI) / 8) {
        n1 = mag[i - 1];
        n2 = mag[i + 1];
      } else if (a < (3 * Math.PI) / 8) {
        n1 = mag[i - W - 1];
        n2 = mag[i + W + 1];
      } else if (a < (5 * Math.PI) / 8) {
        n1 = mag[i - W];
        n2 = mag[i + W];
      } else {
        n1 = mag[i - W + 1];
        n2 = mag[i + W - 1];
      }
      if (m >= n1 && m >= n2) out[i] = m;
    }
  }
  return out;
}

function hysteresis(nms, W, H, low, high) {
  const out = new Uint8Array(W * H);
  const stack = [];
  for (let i = 0; i < nms.length; i++) {
    if (nms[i] >= high && !out[i]) {
      out[i] = 1;
      stack.push(i);
      while (stack.length) {
        const c = stack.pop();
        const cx = c % W;
        const cy = (c - cx) / W;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const n = ny * W + nx;
            if (!out[n] && nms[n] >= low) {
              out[n] = 1;
              stack.push(n);
            }
          }
      }
    }
  }
  return out;
}

/** Zhang-Suen tynning av binærkart (1 = linje). Endrer og returnerer `img`. */
export function thin(img, W, H) {
  const del = [];
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 60) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      del.length = 0;
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (!img[i]) continue;
          const p2 = img[i - W], p3 = img[i - W + 1], p4 = img[i + 1], p5 = img[i + W + 1];
          const p6 = img[i + W], p7 = img[i + W - 1], p8 = img[i - 1], p9 = img[i - W - 1];
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (B < 2 || B > 6) continue;
          const A =
            (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) +
            (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2);
          if (A !== 1) continue;
          if (step === 0) {
            if (p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0) continue;
          } else if (p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0) continue;
          del.push(i);
        }
      }
      if (del.length) {
        changed = true;
        for (const i of del) img[i] = 0;
      }
    }
  }
  return img;
}

const NB = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

/** Sporer et 1-piksel skjelett til polylinjer i cellekoordinater. */
export function traceSkeleton(img, W, H) {
  const visited = new Uint8Array(W * H);
  const count = (x, y) => {
    let c = 0;
    for (const [dx, dy] of NB) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && img[ny * W + nx]) c++;
    }
    return c;
  };
  const lines = [];
  const follow = (sx, sy) => {
    const pts = [[sx, sy]];
    visited[sy * W + sx] = 1;
    let x = sx;
    let y = sy;
    let pdx = 0;
    let pdy = 0;
    for (;;) {
      let best = null;
      let bestScore = -Infinity;
      for (const [dx, dy] of NB) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (!img[n] || visited[n]) continue;
        // Foretrekk å fortsette rett fram, og 4-naboer før diagonaler
        const score = dx * pdx + dy * pdy - (dx && dy ? 0.1 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = [nx, ny, dx, dy];
        }
      }
      if (!best) break;
      [x, y, pdx, pdy] = best;
      visited[y * W + x] = 1;
      pts.push([x, y]);
    }
    // Lukk løkker når slutten er nabo til starten
    if (pts.length > 4 && Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1) pts.push([sx, sy]);
    return pts;
  };
  // Start i endepunkter først (lengste naturlige linjer), deretter løkker
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (!img[i] || visited[i]) continue;
        if (pass === 0 && count(x, y) !== 1) continue;
        const pts = follow(x, y);
        if (pts.length >= 2) lines.push(pts);
      }
    }
  }
  return lines;
}

/**
 * Finner kantlinjer i et lysstyrke-rutenett.
 * @param grid  resultat fra sampleGrid (lysstyrke 0..1, 1 = hvitt)
 * @param opts  { method: 'sobel'|'canny'|'dog', sensitivity 0..1, blurCells }
 * @returns polylinjer i mm
 */
export function detectEdgeLines(grid, { method = 'dog', sensitivity = 0.5, blurCells = 1 } = {}) {
  const { cols: W, rows: H, cellMm, x0, y0 } = grid;
  const sens = Math.max(0.01, Math.min(0.99, sensitivity));
  let bin;
  if (method === 'dog') {
    const s1 = Math.max(0.5, blurCells);
    const a = gaussianBlur(grid.data, W, H, s1);
    const b = gaussianBlur(grid.data, W, H, s1 * 1.6);
    // Linje der pikselen er mørkere enn omgivelsene
    const diff = new Float32Array(W * H);
    for (let i = 0; i < diff.length; i++) diff[i] = Math.max(0, b[i] - a[i]);
    const ref = percentile(diff, 0.995) || 1e-6;
    const t = ref * (0.9 - 0.85 * sens);
    bin = new Uint8Array(W * H);
    for (let i = 0; i < diff.length; i++) bin[i] = diff[i] > t ? 1 : 0;
  } else {
    const src = blurCells > 0.05 ? gaussianBlur(grid.data, W, H, blurCells) : grid.data;
    const { mag, dir } = sobelGrid(src, W, H);
    const nms = nonMaxSuppress(mag, dir, W, H);
    const ref = percentile(mag, 0.99) || 1e-6;
    const high = ref * (0.95 - 0.9 * sens);
    if (method === 'canny') {
      bin = hysteresis(nms, W, H, high * 0.4, high);
    } else {
      bin = new Uint8Array(W * H);
      for (let i = 0; i < nms.length; i++) bin[i] = nms[i] >= high ? 1 : 0;
    }
  }
  // Rydd kanten av rutenettet (Sobel er udefinert der)
  for (let x = 0; x < W; x++) bin[x] = bin[(H - 1) * W + x] = 0;
  for (let y = 0; y < H; y++) bin[y * W] = bin[y * W + W - 1] = 0;

  thin(bin, W, H);
  const cellLines = traceSkeleton(bin, W, H);
  return cellLines.map((pts) => pts.map(([i, j]) => [x0 + (i + 0.5) * cellMm, y0 + (j + 0.5) * cellMm]));
}
