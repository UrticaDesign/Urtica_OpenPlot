// core/treePhoto.js
// Trær mot himmel: skiller treet fra himmelen, finner omriss med lysåpninger, og leser greinverket som én
// strek per grein. DOM-fri. Alt regnes i piksler; generators/treeCrown.js gjør om til mm.

import { otsu } from './centerline.js';
import { thin } from './edgeTrace.js';
import { gaussianBlur } from './imageFilters.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Hvor godt to grupper skiller seg ved terskelen (0–1). */
function separation(v, t) {
  let [n0, s0, n1, s1, sq] = [0, 0, 0, 0, 0];
  for (let i = 0; i < v.length; i += 3) {
    if (v[i] < t) (n0++, (s0 += v[i]));
    else (n1++, (s1 += v[i]));
    sq += v[i] * v[i];
  }
  const n = n0 + n1;
  if (!n0 || !n1) return 0;
  const mean = (s0 + s1) / n;
  const total = sq / n - mean * mean;
  return total <= 0 ? 0 : ((n0 / n) * (n1 / n) * (s0 / n0 - s1 / n1) ** 2) / total;
}

/** Løser et lite lineært likningssett (Gauss med pivotering). */
function solve(A, y) {
  const n = y.length;
  const M = A.map((r, i) => [...r, y[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-9) return null;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

/**
 * Hvor mye hver piksel er tre (0 = himmel, 1 = tre). Himmelen blir lysere mot horisonten og mørkere mot
 * bildekanten, så lyset i den beskrives som en myk flate, og hver piksel måles mot den.
 * channels: { b, grey } lysstyrke 0–1. channel: 'auto' | 'b' | 'grey'. twigs: løft for tynne kvister (0–1).
 */
export function treeness(channels, W, H, { channel = 'auto', light = false, twigs = 0.5 } = {}) {
  const tries = (channel === 'auto' ? ['b', 'grey'] : [channel]).map((name) => {
    let v = channels[name];
    if (light) v = v.map((q) => 1 - q);
    const t = otsu(v);
    return { name, v, t, sep: separation(v, t) };
  });
  const best = tries.reduce((a, b) => (b.sep > a.sep + 0.02 ? b : a));
  const { v, t } = best;
  const terms = (x, y) => [1, x, y, x * x, x * y, y * y];
  const u = (x) => (x / W) * 2 - 1;
  const w = (y) => (y / H) * 2 - 1;
  const step = Math.max(1, Math.round(Math.sqrt((W * H) / 20000)));
  let low = 0;
  let count = 0;
  for (let i = 0; i < v.length; i += 7) if (v[i] < t) (count++, (low += v[i]));
  const dark = count ? low / count : 0;
  let sky = null;
  for (let round = 0; round < 4; round++) {
    const A = Array.from({ length: 6 }, () => new Array(6).fill(0));
    const y6 = new Array(6).fill(0);
    let n = 0;
    for (let y = 0; y < H; y += step)
      for (let x = 0; x < W; x += step) {
        const q = v[y * W + x];
        const f = terms(u(x), w(y));
        const s = sky ? f.reduce((a, c, i) => a + c * sky[i], 0) : null;
        if (sky ? q < s - (s - dark) * 0.3 : q < t) continue;
        n++;
        for (let i = 0; i < 6; i++) {
          y6[i] += f[i] * q;
          for (let j = 0; j < 6; j++) A[i][j] += f[i] * f[j];
        }
      }
    if (n < 60) break;
    for (let i = 0; i < 6; i++) A[i][i] += 1e-3 * n * (i ? 1 : 0); // holder flaten rolig der det er lite himmel
    const s = solve(A, y6);
    if (!s) break;
    sky = s;
  }
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const [b0, b1, b2, b3, b4, b5] = sky ?? [t + (t - dark), 0, 0, 0, 0, 0];
    const yy = w(y);
    for (let x = 0; x < W; x++) {
      const xx = u(x);
      const s = b0 + b1 * xx + b2 * yy + b3 * xx * xx + b4 * xx * yy + b5 * yy * yy;
      out[y * W + x] = clamp((s - v[y * W + x]) / Math.max(0.03, s - dark), -0.2, 1.3);
    }
  }
  // Tynne kvister er smalere enn en piksel og blir bleke: løft det som er mørkere enn omgivelsene
  if (twigs > 0) {
    const near = gaussianBlur(out, W, H, 3);
    for (let i = 0; i < out.length; i++) out[i] += twigs * 1.2 * Math.max(0, out[i] - near[i]);
  }
  return { tree: out, channel: best.name, clarity: best.sep };
}

/** Avstand (i piksler) fra hver piksel til nærmeste der on(i) er sann. Eksakt, i to omganger. */
export function distanceTo(on, W, H) {
  const INF = 1e12;
  const d = new Float64Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = on(i) ? 0 : INF;
  const n = Math.max(W, H);
  const f = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const line = (start, stride, len) => {
    for (let q = 0; q < len; q++) f[q] = d[start + q * stride];
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      d[start + q * stride] = (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let x = 0; x < W; x++) line(x, W, H);
  for (let y = 0; y < H; y++) line(y * W, 1, W);
  return Float32Array.from(d, Math.sqrt);
}

/** Sammenhengende områder der mask === value: { label, sizes, edge } (edge: rører bildekanten). */
export function regions(mask, W, H, value) {
  const label = new Int32Array(W * H).fill(-1);
  const sizes = [];
  const edge = [];
  const stack = [];
  for (let s = 0; s < mask.length; s++) {
    if (mask[s] !== value || label[s] >= 0) continue;
    const id = sizes.length;
    let n = 0;
    let rim = false;
    label[s] = id;
    stack.push(s);
    while (stack.length) {
      const c = stack.pop();
      n++;
      const x = c % W;
      const y = (c - x) / W;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) rim = true;
      for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++)
        for (let i = Math.max(0, x - 1); i <= Math.min(W - 1, x + 1); i++) {
          if (!value && i !== x && j !== y) continue; // himmel henger ikke sammen på skrå
          const q = j * W + i;
          if (mask[q] === value && label[q] < 0) {
            label[q] = id;
            stack.push(q);
          }
        }
    }
    sizes.push(n);
    edge.push(rim);
  }
  return { label, sizes, edge };
}

/** Tar bort flekker og tetter hull under en viss størrelse (piksler). */
export function tidy(mask, W, H, minSpot, minHole) {
  const spots = regions(mask, W, H, 1);
  for (let i = 0; i < mask.length; i++) if (mask[i] && spots.sizes[spots.label[i]] < minSpot) mask[i] = 0;
  const holes = regions(mask, W, H, 0);
  for (let i = 0; i < mask.length; i++) if (!mask[i] && !holes.edge[holes.label[i]] && holes.sizes[holes.label[i]] < minHole) mask[i] = 1;
  return mask;
}

/** Beholder det største treet, og løse flekker som ligger nærmere enn `near` piksler. */
export function mainTree(mask, W, H, near) {
  const { label, sizes } = regions(mask, W, H, 1);
  if (sizes.length < 2) return mask;
  const big = sizes.indexOf(Math.max(...sizes));
  const d = distanceTo((i) => label[i] === big, W, H);
  const keep = new Uint8Array(sizes.length);
  for (let i = 0; i < mask.length; i++) if (label[i] >= 0 && d[i] <= near) keep[label[i]] = 1;
  for (let i = 0; i < mask.length; i++) if (label[i] >= 0 && !keep[label[i]]) mask[i] = 0;
  return mask;
}

/** Marka nederst i bildet: første rad (nedenfra) som ikke er nesten helt dekket. Uten mark: H. */
export function groundRow(mask, W, H, share = 0.75) {
  const covered = (y) => {
    let n = 0;
    for (let x = 0; x < W; x++) n += mask[y * W + x];
    return n;
  };
  let y = H - 1;
  while (y > H * 0.4 && covered(y) >= W * share) y--;
  if (y === H - 1) return H;
  // Gress og tuer stikker litt opp: gå videre til bredden er som stammen litt høyere oppe
  const up = Math.max(0, y - Math.round(H * 0.04));
  const calm = covered(up) * 1.3 + 3;
  while (y > up && covered(y) > calm) y--;
  return y + 1;
}

/** Tetter smale åpninger (closing) og tar bort smale utstikkere (opening) med en rund skive. */
export function morph(mask, W, H, { close = 0, open = 0 } = {}) {
  let m = mask;
  if (close > 0) {
    const a = distanceTo((i) => m[i] === 1, W, H);
    const grown = Uint8Array.from(a, (v) => (v <= close ? 1 : 0));
    const b = distanceTo((i) => grown[i] === 0, W, H);
    m = Uint8Array.from(b, (v, i) => (v > close || m[i] ? 1 : 0));
  }
  if (open > 0) {
    const src = m;
    const a = distanceTo((i) => src[i] === 0, W, H);
    const core = Uint8Array.from(a, (v) => (v > open ? 1 : 0));
    const b = distanceTo((i) => core[i] === 1, W, H);
    m = Uint8Array.from(b, (v, i) => (v <= open && src[i] ? 1 : 0));
  }
  return m;
}

/** Skjelettet av en maske. */
export function skeleton(mask, W, H) {
  const s = Uint8Array.from(mask);
  for (let x = 0; x < W; x++) s[x] = s[(H - 1) * W + x] = 0;
  for (let y = 0; y < H; y++) s[y * W] = s[y * W + W - 1] = 0;
  return thin(s, W, H);
}

/**
 * Leser greinverket som lange streker. Fra foten av treet finnes korteste vei langs midtlinjene til hver
 * kvist. Den tyngste veien blir stammen, resten henges på der de forlater en strek som alt er tegnet.
 * @returns {Array<{pts, r, parent, at, len, order}>} pts i piksler, r = halv bredde i hvert punkt
 */
export function readBranches(mask, W, H) {
  const skel = skeleton(mask, W, H);
  const radius = distanceTo((i) => mask[i] === 0, W, H);
  const cells = [];
  for (let i = 0; i < skel.length; i++) if (skel[i]) cells.push(i);
  if (!cells.length) return [];
  const { label, sizes } = regions(skel, W, H, 1);
  // Foten av hvert sammenhengende stykke: tykkest blant de nederste
  const bottom = new Array(sizes.length).fill(-1);
  const top = new Array(sizes.length).fill(H);
  for (const c of cells) {
    const y = Math.floor(c / W);
    bottom[label[c]] = Math.max(bottom[label[c]], y);
    top[label[c]] = Math.min(top[label[c]], y);
  }
  const root = new Array(sizes.length).fill(-1);
  for (const c of cells) {
    const l = label[c];
    if (Math.floor(c / W) < bottom[l] - (bottom[l] - top[l]) * 0.03) continue;
    if (root[l] < 0 || radius[c] > radius[root[l]]) root[l] = c;
  }
  // Korteste vei ut fra føttene
  const cost = new Float64Array(W * H).fill(Infinity);
  const from = new Int32Array(W * H).fill(-1);
  const heap = [];
  const push = (c, v) => {
    let i = heap.push([v, c]) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const out = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        let m = i;
        for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return out;
  };
  for (const r of root) if (r >= 0) (cost[r] = 0), push(r, 0);
  const near = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const done = new Uint8Array(W * H);
  const order = [];
  while (heap.length) {
    const [v, c] = pop();
    if (done[c]) continue;
    done[c] = 1;
    order.push(c);
    for (const [dx, dy, l] of near) {
      const q = c + dy * W + dx;
      if (!skel[q] || done[q]) continue;
      const n = v + l;
      if (n < cost[q]) {
        cost[q] = n;
        from[q] = c;
        push(q, n);
      }
    }
  }
  // Nedenfra og opp: hvilken fortsettelse er tyngst (lengde, og tykkelse teller mer)
  const weight = new Float64Array(W * H);
  const next = new Int32Array(W * H).fill(-1);
  for (let k = order.length - 1; k >= 0; k--) {
    const c = order[k];
    const p = from[c];
    if (p < 0) continue;
    const w = weight[c] + (cost[c] - cost[p]) * (1 + radius[c] * 0.6);
    if (w > weight[p]) {
      weight[p] = w;
      next[p] = c;
    }
  }
  const owner = new Int32Array(W * H).fill(-1);
  const index = new Int32Array(W * H);
  const out = [];
  for (const c of order) {
    // Et nytt løp starter i en fot, eller der en piksel ikke er fortsettelsen av den før
    if (from[c] >= 0 && next[from[c]] === c) continue;
    const parent = from[c] >= 0 ? owner[from[c]] : -1;
    const at = parent >= 0 ? index[from[c]] : 0;
    const id = out.length;
    const path = parent >= 0 ? [from[c]] : [];
    for (let q = c; q >= 0; q = next[q]) {
      owner[q] = id;
      index[q] = path.length;
      path.push(q);
    }
    // Greiner som krysser hverandre danner en løkke: strekk enden over til den andre siden
    const last = path.at(-1);
    const link = near.map(([dx, dy]) => last + dy * W + dx).find((q) => skel[q] && owner[q] !== id && q !== from[last] && from[q] !== last && !path.slice(-4).includes(q));
    if (link !== undefined && path.length > 4) path.push(link);
    const len = cost[last] - (from[c] >= 0 ? cost[from[c]] : 0);
    out.push({
      pts: path.map((q) => [(q % W) + 0.5, Math.floor(q / W) + 0.5]),
      r: path.map((q) => radius[q]),
      parent,
      at,
      len,
      seen: len - (parent >= 0 ? radius[from[c]] : 0), // lengden utenfor greina den kommer fra
      loop: link !== undefined,
      order: parent >= 0 ? out[parent].order + 1 : 0,
    });
  }
  return out;
}

/** Jevner en strek uten å flytte endene. */
export function smoothPath(pts, sigma) {
  if (sigma <= 0 || pts.length < 4) return pts;
  const n = pts.length;
  const R = Math.ceil(sigma * 2.5);
  return pts.map((q, i) => {
    const r = Math.min(R, i, n - 1 - i);
    if (!r) return q;
    let [sx, sy, sw] = [0, 0, 0];
    for (let k = -r; k <= r; k++) {
      const w = Math.exp(-(k * k) / (2 * sigma * sigma));
      sx += pts[i + k][0] * w;
      sy += pts[i + k][1] * w;
      sw += w;
    }
    return [sx / sw, sy / sw];
  });
}

/** Slik vokser dette treet: vanlig vinkel mellom grein og gren (radianer) og hvor tett greinene sitter (piksler). */
export function growthHabit(branches) {
  const dir = (pts, i, j) => Math.atan2(pts[j][1] - pts[i][1], pts[j][0] - pts[i][0]);
  const angles = [];
  const gaps = [];
  const last = new Map();
  for (const b of branches) {
    if (b.parent < 0 || b.seen < 6) continue;
    const m = branches[b.parent];
    const i0 = Math.max(0, b.at - 8);
    const i1 = Math.min(m.pts.length - 1, b.at + 8);
    const s = Math.min(b.pts.length - 1, Math.ceil(b.r[0]) + 3);
    const e = Math.min(b.pts.length - 1, s + 12);
    if (i1 - i0 < 4 || e - s < 4) continue;
    let a = Math.abs(dir(b.pts, s, e) - dir(m.pts, i0, i1)) % (Math.PI * 2);
    if (a > Math.PI) a = Math.PI * 2 - a;
    if (a < Math.PI * 0.6) angles.push(a);
    if (last.has(b.parent)) gaps.push(Math.abs(b.at - last.get(b.parent)));
    last.set(b.parent, b.at);
  }
  const mid = (l, d) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : d);
  return { angle: clamp(mid(angles, 0.75), 0.25, 1.2), gap: mid(gaps, 20), found: angles.length };
}
