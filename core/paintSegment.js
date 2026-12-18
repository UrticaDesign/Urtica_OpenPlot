// core/paintSegment.js
// Felles for «Mal fra bilde» og «Maling etter tall»: bildet deles i et lite antall malingsfarger
// (k-means i Lab), små flekker slås sammen med naboen, og så lages penselstrøk som fyller flatene
// (følger formen, følger bildet eller parallelle), grenser mellom fargene og blandingsråd.

import { sampleGrid } from './edgeTrace.js';
import { gaussianBlur, sobel } from './imageFilters.js';
import { isolines } from './marchingSquares.js';
import { simplify, chaikin } from './polyline.js';
import { srgbToLab, kmeans, majority, deepen } from '../generators/mapFromImage.js';

const hex2 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
export const rgbHex = ([r, g, b]) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;

/**
 * Deler bildet i farger. Indeks 0 er lysest, siste er mørkest.
 * @returns {{W,H,res,x0,y0,labels:Uint8Array,centers:{lab,rgb,hex,deep,count}[],lum:Float32Array,R,G,B}}
 */
export function segmentImage(img, boundsMm, { resMm = 1, colors = 5, blur = 1, cleanup = 2, minAreaMm2 = 10, rng }) {
  const res = Math.max(0.15, resMm);
  const ch = (c) => sampleGrid(boundsMm, res, (x, y) => img.sampleChannel(x, y, c));
  const g0 = ch('r');
  const { cols: W, rows: H } = g0;
  let R = g0.data, G = ch('g').data, B = ch('b').data;
  if (blur > 0) {
    R = gaussianBlur(R, W, H, blur);
    G = gaussianBlur(G, W, H, blur);
    B = gaussianBlur(B, W, H, blur);
  }
  const n = W * H;
  const Lab = new Float32Array(n * 3);
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [l, a, b] = srgbToLab(R[i], G[i], B[i]);
    Lab[i * 3] = l; Lab[i * 3 + 1] = a; Lab[i * 3 + 2] = b;
    lum[i] = l / 100;
  }
  const stride = Math.max(1, Math.floor(n / 8000));
  const samples = [];
  for (let i = 0; i < n; i += stride) samples.push([Lab[i * 3], Lab[i * 3 + 1], Lab[i * 3 + 2], R[i], G[i], B[i]]);
  const K = Math.max(2, Math.min(32, Math.round(colors)));
  let centers = kmeans(samples, Math.min(K, samples.length), rng).filter((c) => c.rgb);
  centers.sort((a, b) => b[0] - a[0]); // lysest først
  let labels = new Uint8Array(n);
  const nearest = (i) => {
    let best = 0, bd = Infinity;
    for (let ci = 0; ci < centers.length; ci++) {
      const c = centers[ci];
      const d = (Lab[i * 3] - c[0]) ** 2 + (Lab[i * 3 + 1] - c[1]) ** 2 + (Lab[i * 3 + 2] - c[2]) ** 2;
      if (d < bd) { bd = d; best = ci; }
    }
    return best;
  };
  for (let i = 0; i < n; i++) labels[i] = nearest(i);
  labels = majority(labels, W, H, centers.length, Math.round(cleanup));
  const minCells = Math.max(1, Math.round(minAreaMm2 / (res * res)));
  labels = mergeSmallRegions(labels, W, H, minCells);
  // Farger uten ruter igjen fjernes, og etikettene nummereres på nytt
  const count = new Int32Array(centers.length);
  for (let i = 0; i < n; i++) count[labels[i]]++;
  const keep = centers.map((_, i) => i).filter((i) => count[i] > 0);
  const remap = new Int16Array(centers.length).fill(-1);
  keep.forEach((ci, k) => (remap[ci] = k));
  for (let i = 0; i < n; i++) labels[i] = remap[labels[i]];
  centers = keep.map((ci) => centers[ci]);
  const out = centers.map((c, k) => ({ lab: [c[0], c[1], c[2]], rgb: c.rgb, hex: rgbHex(c.rgb), deep: rgbHex(deepen(c.rgb)), count: count[keep[k]] }));
  return { W, H, res, x0: boundsMm.x, y0: boundsMm.y, labels, centers: out, lum, R, G, B };
}

/** Sammenhengende flater (4-naboskap). comp[i] = flatenummer. */
export function components(labels, W, H) {
  const comp = new Int32Array(W * H).fill(-1);
  const list = [];
  const stack = [];
  for (let s = 0; s < W * H; s++) {
    if (comp[s] >= 0) continue;
    const id = list.length;
    const lab = labels[s];
    let cnt = 0;
    comp[s] = id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop();
      cnt++;
      const x = i % W, y = (i / W) | 0;
      if (x > 0 && comp[i - 1] < 0 && labels[i - 1] === lab) { comp[i - 1] = id; stack.push(i - 1); }
      if (x < W - 1 && comp[i + 1] < 0 && labels[i + 1] === lab) { comp[i + 1] = id; stack.push(i + 1); }
      if (y > 0 && comp[i - W] < 0 && labels[i - W] === lab) { comp[i - W] = id; stack.push(i - W); }
      if (y < H - 1 && comp[i + W] < 0 && labels[i + W] === lab) { comp[i + W] = id; stack.push(i + W); }
    }
    list.push({ id, label: lab, count: cnt, start: s });
  }
  return { comp, list };
}

/** Flekker mindre enn minCells får fargen naboen har mest av. */
export function mergeSmallRegions(labels, W, H, minCells) {
  if (minCells <= 1) return labels;
  const out = labels.slice();
  for (let pass = 0; pass < 4; pass++) {
    const { comp, list } = components(out, W, H);
    const small = list.filter((c) => c.count < minCells);
    if (!small.length) break;
    const votes = new Map();
    for (let i = 0; i < W * H; i++) {
      const c = comp[i];
      if (list[c].count >= minCells) continue;
      const x = i % W, y = (i / W) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
        if (j < 0 || comp[j] === c) continue;
        let m = votes.get(c);
        if (!m) votes.set(c, (m = new Map()));
        // Nabo som selv er stor, teller mer
        m.set(out[j], (m.get(out[j]) || 0) + (list[comp[j]].count >= minCells ? 3 : 1));
      }
    }
    const target = new Map();
    for (const [c, m] of votes) {
      let best = -1, bv = -1;
      for (const [lab, v] of m) if (v > bv) { bv = v; best = lab; }
      target.set(c, best);
    }
    let changed = 0;
    for (let i = 0; i < W * H; i++) {
      const t = target.get(comp[i]);
      if (t != null && t >= 0 && out[i] !== t) { out[i] = t; changed++; }
    }
    if (!changed) break;
  }
  return out;
}

/** Avstand (i ruter) til nærmeste rute utenfor masken (kanten av bildet regnes som utenfor). */
export function distanceInside(mask, W, H) {
  const INF = 1e9;
  const d = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) d[i] = mask[i] ? INF : 0;
  const a = 1, b = Math.SQRT2;
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[y * W + x]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      d[i] = Math.min(d[i], get(x - 1, y) + a, get(x, y - 1) + a, get(x - 1, y - 1) + b, get(x + 1, y - 1) + b);
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!d[i]) continue;
      d[i] = Math.min(d[i], get(x + 1, y) + a, get(x, y + 1) + a, get(x + 1, y + 1) + b, get(x - 1, y + 1) + b);
    }
  return d;
}

/** Avstand til nærmeste annen farge (grense) for hver rute, i ruter. */
export function distanceToBoundary(labels, W, H) {
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const l = labels[i];
      const edge = (x > 0 && labels[i - 1] !== l) || (x < W - 1 && labels[i + 1] !== l) || (y > 0 && labels[i - W] !== l) || (y < H - 1 && labels[i + W] !== l);
      mask[i] = edge ? 0 : 1;
    }
  return distanceInside(mask, W, H);
}

/**
 * Grensene mellom fargene som linjer (hver grense én gang), i mm.
 * withBorder: ta med kanten av bildet.
 */
export function boundaryPolylines(seg, { withBorder = false, skip = null, smooth = 1, tolMm = 0.15 } = {}) {
  const { W, H, res, x0, y0, labels } = seg;
  const adj = new Map();
  const segs = [];
  const key = (x, y) => y * (W + 1) + x;
  const addSeg = (ax, ay, bx, by) => {
    const id = segs.length;
    segs.push([key(ax, ay), key(bx, by)]);
    for (const k of segs[id]) {
      if (!adj.has(k)) adj.set(k, []);
      adj.get(k).push(id);
    }
  };
  const skipPair = (a, b) => skip && skip(a, b);
  for (let y = 0; y < H; y++)
    for (let x = 0; x <= W; x++) {
      const l = x > 0 ? labels[y * W + x - 1] : -1;
      const r = x < W ? labels[y * W + x] : -1;
      if (l === r) continue;
      if ((l < 0 || r < 0) && !withBorder) continue;
      if (skipPair(l, r)) continue;
      addSeg(x, y, x, y + 1);
    }
  for (let y = 0; y <= H; y++)
    for (let x = 0; x < W; x++) {
      const t = y > 0 ? labels[(y - 1) * W + x] : -1;
      const b = y < H ? labels[y * W + x] : -1;
      if (t === b) continue;
      if ((t < 0 || b < 0) && !withBorder) continue;
      if (skipPair(t, b)) continue;
      addSeg(x, y, x + 1, y);
    }
  const used = new Uint8Array(segs.length);
  const toMm = (k) => [x0 + (k % (W + 1)) * res, y0 + Math.floor(k / (W + 1)) * res];
  const out = [];
  const walk = (start, sid) => {
    const pts = [start];
    let cur = start;
    let s = sid;
    while (s >= 0 && !used[s]) {
      used[s] = 1;
      const [a, b] = segs[s];
      cur = a === cur ? b : a;
      pts.push(cur);
      const nb = adj.get(cur);
      if (nb.length !== 2) break; // kryss eller ende
      s = nb[0] === s ? nb[1] : nb[0];
    }
    return pts;
  };
  // Først fra ender og kryss, så lukkede løkker
  for (const [k, list] of adj) {
    if (list.length === 2) continue;
    for (const s of list) if (!used[s]) out.push(walk(k, s));
  }
  for (let s = 0; s < segs.length; s++) if (!used[s]) out.push(walk(segs[s][0], s));
  return out
    .filter((p) => p.length >= 2)
    .map((p) => {
      let pl = p.map(toMm);
      // Trappetrinnene fra rutenettet: forenkle først, så glatte (endene i kryssene står fast)
      if (smooth > 0) pl = simplify(pl, res * 0.55);
      for (let i = 0; i < smooth; i++) pl = chaikin(pl);
      return simplify(pl, tolMm);
    })
    .filter((pl) => pl.length >= 2);
}

function plLength(pl) {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
}

/** Deler lange strøk i biter (penselen tømmes, og strøkene blir naturlige). */
export function chop(pl, maxLen) {
  if (!(maxLen > 0) || pl.length < 2) return [pl];
  const out = [];
  let cur = [pl[0]];
  let len = 0;
  for (let i = 1; i < pl.length; i++) {
    const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    len += d;
    cur.push(pl[i]);
    if (len >= maxLen && i < pl.length - 1) {
      out.push(cur);
      cur = [pl[i]];
      len = 0;
    }
  }
  if (cur.length >= 2) {
    // Et lite rest-strøk slås sammen med det forrige
    if (out.length && plLength(cur) < maxLen * 0.3) out[out.length - 1] = out[out.length - 1].concat(cur.slice(1));
    else out.push(cur);
  }
  return out;
}

/**
 * Penselstrøk som fyller masken.
 * style: 'follow' (konturer innover), 'flow' (følger bildet), 'hatch' (parallelle)
 */
export function brushFill(seg, mask, { spacingMm = 3, style = 'follow', angleDeg = 30, strokeLenMm = 45, rng = null, lumBlur = null } = {}) {
  const { W, H, res, x0, y0 } = seg;
  const s = Math.max(res * 0.8, spacingMm);
  const out = [];
  if (style === 'follow') {
    const d = distanceInside(mask, W, H);
    let maxD = 0;
    for (let i = 0; i < W * H; i++) if (d[i] > maxD) maxD = d[i];
    const grid = { cols: W, rows: H, cellMm: res, x0, y0, data: d.map((v) => v * res) };
    const t0 = Math.min(s / 2, Math.max(res * 0.9, s * 0.35));
    for (let t = t0; t < maxD * res; t += s) {
      for (const pl of isolines(grid, t, { padValue: 0 })) {
        if (pl.length < 3) continue;
        const sm = simplify(chaikin(pl), res * 0.25);
        for (const piece of chop(sm, strokeLenMm)) out.push(piece);
      }
    }
    // Smale partier som ingen kontur nådde: én strek langs midten (ryggen)
    return out;
  }
  if (style === 'hatch') {
    const a = (angleDeg * Math.PI) / 180;
    const ux = Math.cos(a), uy = Math.sin(a);
    const nx = -uy, ny = ux;
    const cx = x0 + (W * res) / 2, cy = y0 + (H * res) / 2;
    const R = Math.hypot(W, H) * res / 2;
    const inside = (x, y) => {
      const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res);
      return i >= 0 && j >= 0 && i < W && j < H && mask[j * W + i];
    };
    let row = 0;
    for (let o = -R; o <= R; o += s, row++) {
      let run = null;
      const step = res * 0.5;
      for (let t = -R; t <= R; t += step) {
        const x = cx + nx * o + ux * t, y = cy + ny * o + uy * t;
        if (inside(x, y)) {
          if (!run) run = [[x, y]];
          else run[1] = [x, y];
        } else if (run) {
          if (run.length === 2) out.push(...chop(row % 2 ? run.slice().reverse() : run, strokeLenMm).map((p) => (p.length === 2 ? p : p)));
          run = null;
        }
      }
      if (run && run.length === 2) out.push(row % 2 ? run.slice().reverse() : run);
    }
    // Lange rette strøk deles opp
    return out.flatMap((pl) => (plLength(pl) > strokeLenMm ? splitStraight(pl, strokeLenMm) : [pl]));
  }
  // 'flow': strømlinjer langs formene i bildet (vinkelrett på lysforskjellen)
  const L = lumBlur || seg.lum;
  const { gx, gy } = sobelXY(L, W, H);
  const a0 = (angleDeg * Math.PI) / 180;
  const occ = new Uint8Array(W * H);
  const rCells = Math.max(1, Math.round((s * 0.5) / res));
  const stamp = (x, y) => {
    const ci = Math.floor((x - x0) / res), cj = Math.floor((y - y0) / res);
    for (let dj = -rCells; dj <= rCells; dj++)
      for (let di = -rCells; di <= rCells; di++) {
        if (di * di + dj * dj > rCells * rCells) continue;
        const i = ci + di, j = cj + dj;
        if (i >= 0 && j >= 0 && i < W && j < H) occ[j * W + i] = 1;
      }
  };
  const cellOf = (x, y) => {
    const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res);
    return i >= 0 && j >= 0 && i < W && j < H ? j * W + i : -1;
  };
  const dir = (x, y, px, py) => {
    const c = cellOf(x, y);
    let tx = Math.cos(a0), ty = Math.sin(a0);
    if (c >= 0) {
      const m = Math.hypot(gx[c], gy[c]);
      if (m > 0.02) { tx = -gy[c] / m; ty = gx[c] / m; }
    }
    if (tx * px + ty * py < 0) { tx = -tx; ty = -ty; }
    return [tx, ty];
  };
  const trace = (sx, sy, sign) => {
    const pts = [];
    let x = sx, y = sy;
    let [px, py] = [Math.cos(a0) * sign, Math.sin(a0) * sign];
    let len = 0;
    const step = res * 0.7;
    while (len < strokeLenMm / 2) {
      const [tx, ty] = dir(x, y, px, py);
      const nx2 = x + tx * step, ny2 = y + ty * step;
      const c = cellOf(nx2, ny2);
      if (c < 0 || !mask[c] || occ[c]) break;
      x = nx2; y = ny2; px = tx; py = ty;
      pts.push([x, y]);
      len += step;
    }
    return pts;
  };
  // Frø i et rutenett med litt tilfeldighet, i tilfeldig rekkefølge
  const seeds = [];
  for (let y = y0 + s / 2; y < y0 + H * res; y += s)
    for (let x = x0 + s / 2; x < x0 + W * res; x += s) {
      const jx = rng ? (rng.random() - 0.5) * s * 0.6 : 0, jy = rng ? (rng.random() - 0.5) * s * 0.6 : 0;
      seeds.push([x + jx, y + jy]);
    }
  if (rng) for (let i = seeds.length - 1; i > 0; i--) { const j = Math.floor(rng.random() * (i + 1)); [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
  for (const [sx, sy] of seeds) {
    const c = cellOf(sx, sy);
    if (c < 0 || !mask[c] || occ[c]) continue;
    const fwd = trace(sx, sy, 1);
    const back = trace(sx, sy, -1);
    const pl = [...back.reverse(), [sx, sy], ...fwd];
    if (pl.length < 2 || plLength(pl) < Math.min(s, strokeLenMm * 0.2)) {
      // Kort flekk: et lite dutt så flaten ikke blir hvit
      const [tx, ty] = dir(sx, sy, Math.cos(a0), Math.sin(a0));
      const h = Math.max(res, s * 0.4);
      out.push([[sx - tx * h, sy - ty * h], [sx + tx * h, sy + ty * h]]);
      stamp(sx, sy);
      continue;
    }
    for (const p of pl) stamp(p[0], p[1]);
    out.push(simplify(pl, res * 0.2));
  }
  return out;
}

function splitStraight(pl, maxLen) {
  const [a, b] = [pl[0], pl[pl.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.ceil(len / maxLen));
  const out = [];
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n;
    out.push([[a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]]);
  }
  return out;
}

function sobelXY(L, W, H) {
  const gx = new Float32Array(W * H), gy = new Float32Array(W * H);
  const v = (x, y) => L[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      gx[i] = (v(x + 1, y - 1) + 2 * v(x + 1, y) + v(x + 1, y + 1) - v(x - 1, y - 1) - 2 * v(x - 1, y) - v(x - 1, y + 1)) / 8;
      gy[i] = (v(x - 1, y + 1) + 2 * v(x, y + 1) + v(x + 1, y + 1) - v(x - 1, y - 1) - 2 * v(x, y - 1) - v(x + 1, y - 1)) / 8;
    }
  return { gx, gy };
}
export { sobel };

// ---------------------------------------------------------------- blandingsråd

/** Vanlige kunstnerfarger (omtrentlige skjermfarger). */
export const PIGMENTS = [
  ['Titanhvit', '#f4f4ef'],
  ['Elfenbenssort', '#1d1c1b'],
  ['Kadmiumgul', '#f6c700'],
  ['Sitrongul', '#f3e33b'],
  ['Kadmiumrød', '#cf2a27'],
  ['Kraplakk (alizarin)', '#8e1c33'],
  ['Ultramarin', '#2b3a98'],
  ['Ftaloblå', '#0e3a6b'],
  ['Ftalogrønn', '#00573f'],
  ['Gul oker', '#c4922f'],
  ['Brent sienna', '#8a3f1d'],
  ['Brent umbra', '#4b3121'],
];
const linC = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const unlin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}
const PIG = PIGMENTS.map(([name, hex]) => ({ name, refl: hexRgb(hex).map((c) => Math.max(0.004, linC(c))) }));

/** Subtraktiv blanding (vektet geometrisk snitt av refleksjonen): en enkel modell, ikke eksakt. */
function mixRefl(parts) {
  const tot = parts.reduce((s, [, w]) => s + w, 0);
  const out = [0, 0, 0];
  for (const [p, w] of parts) for (let c = 0; c < 3; c++) out[c] += (w / tot) * Math.log(p.refl[c]);
  return out.map((v) => unlin(Math.exp(v)));
}
function labOf(rgb) {
  return srgbToLab(rgb[0], rgb[1], rgb[2]);
}
function dE(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Forslag til blanding av vanlige kunstnerfarger for en farge.
 * @returns {{ text: string, parts: [string, number][], hex: string, dE: number }}
 */
export function mixHint(rgb) {
  const target = labOf(rgb);
  let best = null;
  const consider = (parts) => {
    const m = mixRefl(parts);
    const d = dE(labOf(m), target) + parts.length * 1.5; // færre farger er enklere
    if (!best || d < best.score) best = { score: d, parts, rgb: m };
  };
  const white = PIG[0], black = PIG[1];
  for (const p of PIG) consider([[p, 1]]);
  for (let i = 2; i < PIG.length; i++) {
    for (const [o, ws] of [[white, [1, 2, 3, 4, 6, 10, 16, 25]], [black, [1]]]) for (const w of ws) for (const v of [1, 2, 3]) consider([[PIG[i], v], [o, w]]);
    for (let j = i + 1; j < PIG.length; j++)
      for (const a of [1, 2, 3])
        for (const b of [1, 2, 3]) {
          if (a > 1 && b > 1) continue;
          consider([[PIG[i], a], [PIG[j], b]]);
          for (const w of [1, 2, 4, 8, 16]) consider([[PIG[i], a], [PIG[j], b], [white, w]]);
          consider([[PIG[i], a], [PIG[j], b], [black, 1]]);
        }
  }
  const parts = best.parts.map(([p, w]) => [p.name, w]);
  const text = parts.map(([n, w]) => `${w} ${w === 1 ? 'del' : 'deler'} ${n}`).join(' + ');
  return { text, parts, hex: rgbHex(best.rgb), dE: Math.round(dE(labOf(best.rgb), target)) };
}
