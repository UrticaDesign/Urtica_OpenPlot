// core/preciseLines.js
// Presise linjer fra et foto: fargekanter med delpiksel-nøyaktighet. DOM-fri.
//   1. Lab-farger der skyggene løftes, så detaljer i mørke partier også gir kanter
//   2. Kantstyrke og retning fra alle tre kanalene samlet (strukturtensor, Di Zenzo 1986)
//   3. Styrken utjevnes lokalt, så svake linjer i rolige partier kommer med
//   4. Toppen på tvers av kanten finnes mellom rutene, og hysterese holder svake linjer sammen (Canny 1986)
//   5. Linjene glattes langs seg selv, dobbeltlinjer fjernes og små glipper lukkes

import { sampleGrid, thin, traceSkeleton } from './edgeTrace.js';
import { gaussianBlur } from './imageFilters.js';
import { simplify, length } from './polyline.js';
import { srgbToLab } from '../generators/mapFromImage.js';

/**
 * @param img     bildemotoren (core/imageSampler.js)
 * @param bounds  tegneområdet i mm
 * @param o { detailMm, sensitivity 0..1, shadowLift 0..1, colorEdges 0..1, evenOut 0..1,
 *            minLengthMm, mergeMm, joinMm, smooth 0..6, simplifyMm }
 * @returns polylinjer i mm, de lengste og tydeligste først
 */
export function preciseLines(img, bounds, o, progress) {
  const cell = Math.max(0.1, Math.min(0.3, img.mmPerPx));
  const ch = (c) => sampleGrid(bounds, cell, (x, y) => img.sampleChannel(x, y, c));
  const grid = ch('r');
  const { cols: W, rows: H, x0, y0 } = grid;
  const n = W * H;
  const r = grid.data, g = ch('g').data, b = ch('b').data;
  progress?.(0.15);

  // Lab med løftede skygger
  const lift = 1 + 24 * clamp(o.shadowLift);
  const logLift = Math.log(lift);
  const wc = 1.2 * clamp(o.colorEdges);
  const planes = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    const [L, A, B] = srgbToLab(r[i], g[i], b[i]);
    const l = Math.max(0, L / 100);
    planes[0][i] = 100 * (lift > 1.01 ? Math.log(1 + (lift - 1) * l) / logLift : l);
    planes[1][i] = A * wc;
    planes[2][i] = B * wc;
  }
  progress?.(0.3);

  // Strukturtensoren av de glattede kanalene
  const sigma = Math.max(0.7, o.detailMm / cell);
  const E = new Float32Array(n), F = new Float32Array(n), G = new Float32Array(n);
  for (let c = 0; c < (wc > 0 ? 3 : 1); c++) {
    const s = gaussianBlur(planes[c], W, H, sigma);
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        const gx = (s[i + 1] - s[i - 1]) * 0.5, gy = (s[i + W] - s[i - W]) * 0.5;
        E[i] += gx * gx;
        F[i] += gx * gy;
        G[i] += gy * gy;
      }
  }
  const mag = new Float32Array(n), ux = new Float32Array(n), uy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const d = Math.sqrt((E[i] - G[i]) ** 2 + 4 * F[i] * F[i]);
    mag[i] = Math.sqrt((E[i] + G[i] + d) / 2) * sigma; // uavhengig av hvor mye som er glattet
    const a = 0.5 * Math.atan2(2 * F[i], E[i] - G[i]);
    ux[i] = Math.cos(a);
    uy[i] = Math.sin(a);
  }
  progress?.(0.45);

  // Lokal utjevning: styrken måles mot nabolaget
  let str = mag;
  const even = clamp(o.evenOut);
  if (even > 0) {
    const mean = gaussianBlur(mag, W, H, Math.max(3, 2.5 / cell));
    str = new Float32Array(n);
    for (let i = 0; i < n; i++) str[i] = mag[i] * Math.pow(5 / (mean[i] + 1.8), 0.8 * even);
  }

  // Toppen på tvers av kanten, med delpiksel-plassering
  const at = (buf, x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi, i = yi * W + xi;
    return (buf[i] * (1 - tx) + buf[i + 1] * tx) * (1 - ty) + (buf[i + W] * (1 - tx) + buf[i + W + 1] * tx) * ty;
  };
  const peak = new Float32Array(n), off = new Float32Array(n);
  for (let y = 2; y < H - 3; y++)
    for (let x = 2; x < W - 3; x++) {
      const i = y * W + x, m = mag[i];
      if (m < 0.4) continue;
      const m1 = at(mag, x - ux[i], y - uy[i]), m2 = at(mag, x + ux[i], y + uy[i]);
      if (m < m1 || m <= m2) continue;
      peak[i] = str[i];
      const den = m1 - 2 * m + m2;
      off[i] = den < -1e-6 ? Math.max(-0.6, Math.min(0.6, (0.5 * (m1 - m2)) / den)) : 0;
    }

  // Hysterese: sterke topper trekker med seg svake naboer
  const high = 26 * Math.pow(0.055, clamp(o.sensitivity)), low = high * 0.38;
  const bin = new Uint8Array(n), stack = [];
  for (let i = 0; i < n; i++) {
    if (peak[i] < high || bin[i]) continue;
    bin[i] = 1;
    stack.push(i);
    while (stack.length) {
      const c = stack.pop();
      for (const d of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) {
        const j = c + d;
        if (!bin[j] && peak[j] >= low) {
          bin[j] = 1;
          stack.push(j);
        }
      }
    }
  }
  progress?.(0.6);

  // Utenfor bildet (utsnitt som ikke fyller arket) er det hvitt papir: ingen kant der
  const edge = 3 * cell;
  const inImage = (x, y) => img.insideImage(x - edge, y - edge) && img.insideImage(x + edge, y + edge);

  let lines = [];
  for (const pts of traceSkeleton(thin(bin, W, H), W, H)) {
    let cur = [], sum = 0;
    const flush = () => {
      if (cur.length > 2) lines.push({ pts: cur, strength: sum / cur.length });
      cur = [];
      sum = 0;
    };
    for (const [i, j] of pts) {
      const k = j * W + i;
      const x = x0 + (i + 0.5 + ux[k] * off[k]) * cell, y = y0 + (j + 0.5 + uy[k] * off[k]) * cell;
      if (!inImage(x, y)) {
        flush();
        continue;
      }
      cur.push([x, y]);
      sum += peak[k];
    }
    flush();
  }

  lines = lines.map((l) => ({ ...l, pts: smoothAlong(l.pts, Math.round(o.smooth)) }));
  if (o.joinMm > 0) lines = joinEnds(lines, o.joinMm);
  progress?.(0.8);

  // De lengste og tydeligste først; linjer som ligger tett inntil en av dem, er dobbeltlinjer
  lines.forEach((l) => (l.len = length(l.pts)));
  lines = lines.filter((l) => l.len >= o.minLengthMm * 0.5).sort((p, q) => q.len * q.strength - p.len * p.strength);
  const kept = o.mergeMm > 0 ? dropDoubles(lines.map((l) => l.pts), o.mergeMm) : lines.map((l) => l.pts);
  progress?.(0.95);
  // Rester etter en dobbeltlinje må være lengre enn vanlige linjer, ellers blir de løse streker
  const whole = new Set(lines.map((l) => l.pts.length + ':' + l.pts[0]));
  const minLen = (p) => (whole.has(p.length + ':' + p[0]) ? o.minLengthMm : Math.max(o.minLengthMm * 2.5, o.mergeMm * 8));
  return kept.filter((p) => length(p) >= minLen(p)).map((p) => simplify(p, o.simplifyMm)).filter((p) => p.length > 1);
}

const clamp = (v) => Math.max(0, Math.min(1, v ?? 0));

/** Glatter punktene langs linjen uten at den krymper (Taubin: ett steg inn, ett litt større ut). */
export function smoothAlong(pts, rounds) {
  const n = pts.length;
  if (n < 5 || rounds < 1) return pts;
  const closed = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-9;
  const m = closed ? n - 1 : n;
  let cur = pts.slice(0, m);
  const step = (k) => {
    cur = cur.map((p, i) => {
      if (!closed && (i === 0 || i === m - 1)) return p;
      const a = cur[(i - 1 + m) % m], b = cur[(i + 1) % m];
      return [p[0] + k * ((a[0] + b[0]) / 2 - p[0]), p[1] + k * ((a[1] + b[1]) / 2 - p[1])];
    });
  };
  for (let i = 0; i < rounds * 2; i++) {
    step(0.6);
    step(-0.62);
  }
  return closed ? [...cur, cur[0].slice()] : cur;
}

/** Punkter i ruter, så naboer finnes raskt. */
function pointGrid(size) {
  const map = new Map();
  const key = (i, j) => i * 73856093 + j;
  return {
    add(x, y, v) {
      const k = key(Math.floor(x / size), Math.floor(y / size));
      const a = map.get(k);
      if (a) a.push(v);
      else map.set(k, [v]);
    },
    *near(x, y) {
      const ci = Math.floor(x / size), cj = Math.floor(y / size);
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) yield* map.get(key(i, j)) || [];
    },
  };
}

/** Skjøter linjer der endene ligger nær hverandre og peker mot hverandre. */
export function joinEnds(lines, maxGap) {
  const ends = [];
  const grid = pointGrid(maxGap);
  lines.forEach((l, li) => {
    const p = l.pts, n = p.length;
    if (Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 1e-9) return;
    for (const e of [0, 1]) {
      const a = e ? p[n - 1] : p[0], b = e ? p[Math.max(0, n - 6)] : p[Math.min(n - 1, 5)];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      const end = { li, e, p: a, t: [(a[0] - b[0]) / d, (a[1] - b[1]) / d] };
      ends[li * 2 + e] = end;
      grid.add(a[0], a[1], end);
    }
  });
  const pairs = [];
  for (const a of ends) {
    if (!a) continue;
    for (const b of grid.near(a.p[0], a.p[1])) {
      if (b.li <= a.li) continue;
      const dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], d = Math.hypot(dx, dy);
      if (d > maxGap) continue;
      const facing = -(a.t[0] * b.t[0] + a.t[1] * b.t[1]);
      const ahead = d < 0.35 ? 1 : (a.t[0] * dx + a.t[1] * dy) / d;
      if (facing > 0.6 && ahead > 0.6) pairs.push([d * (2 - facing), a, b]);
    }
  }
  pairs.sort((p, q) => p[0] - q[0]);
  const link = new Array(lines.length * 2).fill(-1);
  const root = lines.map((_, i) => i);
  const find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
  for (const [, a, b] of pairs) {
    const ka = a.li * 2 + a.e, kb = b.li * 2 + b.e;
    if (link[ka] >= 0 || link[kb] >= 0 || find(a.li) === find(b.li)) continue;
    link[ka] = kb;
    link[kb] = ka;
    root[find(a.li)] = find(b.li);
  }
  const used = new Uint8Array(lines.length), out = [];
  for (let s = 0; s < lines.length; s++) {
    // Start i en ende som ikke er koblet
    if (used[s] || (link[s * 2] >= 0 && link[s * 2 + 1] >= 0)) continue;
    let k = link[s * 2] < 0 ? s * 2 : s * 2 + 1;
    const pts = [];
    let sum = 0, cnt = 0;
    while (k >= 0) {
      const li = k >> 1, l = lines[li];
      used[li] = 1;
      for (const q of k & 1 ? l.pts.slice().reverse() : l.pts) pts.push(q);
      sum += l.strength * l.pts.length;
      cnt += l.pts.length;
      k = link[k ^ 1];
    }
    out.push({ pts, strength: sum / cnt });
  }
  return out;
}

/** Fjerner bitene som ligger nærmere enn d mm fra, og parallelt med, en linje som alt er tatt med. */
export function dropDoubles(lines, d) {
  const grid = pointGrid(d);
  const out = [];
  for (const pl of lines) {
    const dirs = pl.map((_, i) => {
      const a = pl[Math.max(0, i - 2)], b = pl[Math.min(pl.length - 1, i + 2)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    const double = pl.map((p, i) => {
      for (const q of grid.near(p[0], p[1])) if ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < d * d && Math.abs(q[2] * dirs[i][0] + q[3] * dirs[i][1]) > 0.8) return true;
      return false;
    });
    let cur = [];
    const flush = () => {
      if (cur.length > 1) out.push(cur);
      cur = [];
    };
    pl.forEach((p, i) => (double[i] ? flush() : cur.push(p)));
    flush();
    pl.forEach((p, i) => !double[i] && grid.add(p[0], p[1], [p[0], p[1], dirs[i][0], dirs[i][1]]));
  }
  return out;
}
