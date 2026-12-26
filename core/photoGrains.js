// core/photoGrains.js
// Deler et foto i korn: nabopiksler slås sammen så lenge fargen skiller mindre mellom dem enn den gjør inne i hvert felt
// (tanken bak Felzenszwalb og Huttenlocher 2004, skrevet på nytt her). To korn med nesten lik farge holdes da fra
// hverandre når det går en tydelig grense mellom dem. DOM-fri.

import { gaussianBlur } from './imageFilters.js';
import { isolines } from './marchingSquares.js';
import { simplify } from './polyline.js';
import { srgbToLab } from '../generators/mapFromImage.js';

/**
 * R, G, B: 0–1 i et rutenett w × h. sensitivity 0–1: høyere gir flere korn. least: minste korn i ruter.
 * Gir { labels, list: [{ lab, rgb, count, box }] }.
 */
export function splitGrains([R, G, B], w, h, { sensitivity = 0.5, least = 20 } = {}) {
  const n = w * h;
  const soft = [R, G, B].map((c) => gaussianBlur(c, w, h, 0.9));
  const Lab = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) Lab.set(srgbToLab(soft[0][i], soft[1][i], soft[2][i]), i * 3);
  const apart = (i, j) => Math.hypot(Lab[i * 3] - Lab[j * 3], Lab[i * 3 + 1] - Lab[j * 3 + 1], Lab[i * 3 + 2] - Lab[j * 3 + 2]);
  // Naboparene sorteres i bøtter etter fargeforskjell, så det går fort også for store bilder
  const pairs = [];
  const cost = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    for (const [ok, j] of [[x + 1 < w, i + 1], [y + 1 < h, i + w], [x + 1 < w && y + 1 < h, i + w + 1], [x > 0 && y + 1 < h, i + w - 1]]) if (ok) { pairs.push(i, j); cost.push(apart(i, j)); }
  }
  const order = Float64Array.from(cost, (c, k) => Math.round(Math.min(c, 400) * 1000) * 4194304 + k).sort();
  const up = Int32Array.from({ length: n }, (_, i) => i);
  const size = new Int32Array(n).fill(1);
  const inner = new Float32Array(n); // største forskjell inne i feltet så langt
  const root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const join = (a, c, d) => {
    const [big, small] = size[a] >= size[c] ? [a, c] : [c, a];
    up[small] = big;
    size[big] += size[small];
    inner[big] = Math.max(inner[big], inner[small], d);
  };
  const k = 5 + 18 * (1 - sensitivity) ** 2;
  for (const o of order) {
    const e = o % 4194304;
    const [a, c] = [root(pairs[e * 2]), root(pairs[e * 2 + 1])];
    if (a !== c && cost[e] <= Math.min(inner[a] + k / size[a] ** 0.62, inner[c] + k / size[c] ** 0.62)) join(a, c, cost[e]);
  }
  // Middelfargen i hvert felt
  const means = () => {
    const sum = new Map();
    for (let i = 0; i < n; i++) {
      const r = root(i);
      if (!sum.has(r)) sum.set(r, [0, 0, 0, 0]);
      const s = sum.get(r);
      for (let c = 0; c < 3; c++) s[c] += Lab[i * 3 + c];
      s[3]++;
    }
    return sum;
  };
  const near = (s, t) => Math.hypot(s[0] / s[3] - t[0] / t[3], s[1] / s[3] - t[1] / t[3], s[2] / s[3] - t[2] / t[3]);
  // Smale rester langs grensene og små flekker går inn i den naboen som ligner mest. To store felt slås sammen når fargen er lik.
  const same = 0.8 + 3.4 * (1 - sensitivity);
  for (let round = 0; round < 12; round++) {
    const sum = means();
    const best = new Map();
    const rim = new Map(); // lengden på grensen: et felt med mye grense og lite flate er bare overgangen mellom to korn
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = root(i);
      for (const j of [x + 1 < w ? i + 1 : -1, y + 1 < h ? i + w : -1]) if (j >= 0 && root(j) !== a) for (const q of [a, root(j)]) rim.set(q, (rim.get(q) ?? 0) + 1);
    }
    const poor = (a) => sum.get(a)[3] < least || sum.get(a)[3] < 1.3 * (rim.get(a) ?? 0);
    const offer = (a, c) => {
      const d = near(sum.get(a), sum.get(c));
      if ((poor(a) || d < same) && (!best.has(a) || d < best.get(a)[1])) best.set(a, [c, d]);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = root(i);
      for (const j of [x + 1 < w ? i + 1 : -1, y + 1 < h ? i + w : -1]) if (j >= 0) {
        const c = root(j);
        if (a !== c) { offer(a, c); offer(c, a); }
      }
    }
    if (!best.size) break;
    for (const [a, [c, d]] of [...best].sort((p, q) => sum.get(p[0])[3] - sum.get(q[0])[3])) {
      const [r, s] = [root(a), root(c)];
      if (r !== s) join(r, s, d);
    }
  }
  const labels = new Int32Array(n);
  const ids = new Map();
  const list = [];
  for (let i = 0; i < n; i++) {
    const r = root(i);
    if (!ids.has(r)) {
      ids.set(r, list.length);
      list.push({ lab: [0, 0, 0], rgb: [0, 0, 0], count: 0, box: [w, h, 0, 0] });
    }
    const id = ids.get(r);
    labels[i] = id;
    const g = list[id];
    for (let c = 0; c < 3; c++) { g.lab[c] += Lab[i * 3 + c]; g.rgb[c] += soft[c][i]; }
    g.count++;
    const [x, y] = [i % w, Math.floor(i / w)];
    g.box = [Math.min(g.box[0], x), Math.min(g.box[1], y), Math.max(g.box[2], x), Math.max(g.box[3], y)];
  }
  for (const g of list) { g.lab = g.lab.map((v) => v / g.count); g.rgb = g.rgb.map((v) => v / g.count); }
  return { labels, list };
}

/** Omrisset av ett korn, med hullene i, i mm. */
export function grainRings({ labels, list }, w, id, { res, x0, y0 }) {
  const [a, c, d, e] = list[id].box;
  const [cols, rows] = [d - a + 5, e - c + 5];
  const mask = new Float32Array(cols * rows);
  for (let y = c; y <= e; y++) for (let x = a; x <= d; x++) if (labels[y * w + x] === id) mask[(y - c + 2) * cols + x - a + 2] = 1;
  return isolines({ cols, rows, data: gaussianBlur(mask, cols, rows, 0.7), cellMm: res, x0: x0 + (a - 2) * res, y0: y0 + (c - 2) * res }, 0.5, { padValue: 0 }).filter((r) => r.length > 5).map((r) => simplify([...r, r[0]], 0.05));
}
