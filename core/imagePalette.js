// core/imagePalette.js
// Fargene i motivet, uten bakgrunnen, til fargelagene når et bilde bygges i flere lag. DOM-fri.
// Alt er regnet ut uten tilfeldighet, så hvert lag for seg finner nøyaktig de samme fargene.

import { srgbToLab } from '../generators/mapFromImage.js';
import { rgbHex } from './paintSegment.js';

/**
 * Punktet fargene sammenlignes i: lyset teller lite, og metningen måles mot lyset, så rødt i skygge
 * og rødt i lys havner i samme lag.
 */
const feature = (l, a, b) => {
  const s = 60 / (l + 25);
  return [l * 0.42, a * s, b * s];
};

/**
 * Bakgrunnen: fargen langs kanten av bildet, når det meste av kanten er lik.
 * @returns {{lab:number[], tol:number}|null}
 */
export function findBackground(lab, W, H) {
  const idx = [];
  const m = Math.max(1, Math.round(Math.min(W, H) * 0.015));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < m || y < m || x >= W - m || y >= H - m) idx.push(y * W + x);
  const med = [0, 1, 2].map((c) => {
    const v = idx.map((i) => lab[i * 3 + c]).sort((a, b) => a - b);
    return v[v.length >> 1];
  });
  const dist = idx.map((i) => Math.hypot(lab[i * 3] - med[0], lab[i * 3 + 1] - med[1], lab[i * 3 + 2] - med[2])).sort((a, b) => a - b);
  if (dist[Math.floor(dist.length * 0.75)] > 11) return null;
  return { lab: med, tol: Math.max(8, Math.min(16, dist[Math.floor(dist.length * 0.75)] * 2.2)) };
}

/** Maske (1 = bakgrunn): bakgrunnsfargen, i flater som ikke er bare småflekker. */
export function backgroundMask(lab, W, H, bg) {
  const mask = new Uint8Array(W * H);
  if (!bg) return mask;
  const dist = new Float32Array(W * H);
  for (let i = 0; i < mask.length; i++) {
    const dl = lab[i * 3] - bg.lab[0], da = lab[i * 3 + 1] - bg.lab[1], db = lab[i * 3 + 2] - bg.lab[2];
    dist[i] = Math.sqrt(dl * dl * 0.6 + (da * da + db * db) * 1.6);
    if (dist[i] < bg.tol) mask[i] = 1;
  }
  const seen = new Uint8Array(W * H), stack = [];
  const minCells = W * H * 0.0004;
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    const cells = [s];
    let atEdge = false, sum = 0;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop(), x = i % W;
      sum += dist[i];
      if (x === 0 || x === W - 1 || i < W || i >= W * (H - 1)) atEdge = true;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= mask.length || seen[j] || !mask[j]) continue;
        seen[j] = 1;
        cells.push(j);
        stack.push(j);
      }
    }
    // Hull i motivet der bakgrunnen vises, er like jevne som bakgrunnen; grå flater i motivet er ikke det
    if (cells.length < minCells || (!atEdge && sum / cells.length > bg.tol * 0.45)) for (const i of cells) mask[i] = 0;
  }
  return mask;
}

/**
 * De viktigste fargene, lysest først. Små, men tydelige farger (messing, treverk) teller mer
 * enn arealet sitt, så de ikke drukner i de store flatene.
 * feat: punktet fargene sammenlignes i (l, a, b) => [..]; bruk det samme i paletteIndex.
 * @returns {{ lab:number[], hex:string }[]}
 */
export function findPalette(rgb, lab, skip, count, feat = feature) {
  const bins = new Map();
  const n = lab.length / 3;
  for (let i = 0; i < n; i++) {
    if (skip?.[i]) continue;
    const l = lab[i * 3], a = lab[i * 3 + 1], b = lab[i * 3 + 2];
    const key = Math.round(l / 8) * 10000 + Math.round((a + 128) / 8) * 100 + Math.round((b + 128) / 8);
    let e = bins.get(key);
    if (!e) bins.set(key, (e = { n: 0, l: 0, a: 0, b: 0, rgb: [0, 0, 0] }));
    e.n++;
    e.l += l;
    e.a += a;
    e.b += b;
    for (let c = 0; c < 3; c++) e.rgb[c] += rgb[c][i];
  }
  const total = [...bins.values()].reduce((s, e) => s + e.n, 0);
  let pts = [...bins.values()]
    .filter((e) => e.n >= Math.max(2, total * 0.0004))
    .map((e) => ({ f: feat(e.l / e.n, e.a / e.n, e.b / e.n), lab: [e.l / e.n, e.a / e.n, e.b / e.n], rgb: e.rgb.map((v) => v / e.n), w: Math.pow(e.n, 0.6) }));
  if (!pts.length) return [];
  pts.sort((p, q) => q.w - p.w);
  const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  const k = Math.min(pts.length, Math.max(1, Math.round(count)));
  const centers = [pts[0].f.slice()];
  while (centers.length < k) {
    let best = null, bv = -1;
    for (const p of pts) {
      const v = Math.min(...centers.map((c) => d2(p.f, c))) * p.w;
      if (v > bv) {
        bv = v;
        best = p;
      }
    }
    if (bv < 1) break;
    centers.push(best.f.slice());
  }
  let groups = [];
  for (let it = 0; it < 24; it++) {
    groups = centers.map(() => []);
    for (const p of pts) groups[nearestIndex(p.f, centers)].push(p);
    groups.forEach((g, c) => {
      const w = g.reduce((s, p) => s + p.w, 0);
      if (w) for (let q = 0; q < 3; q++) centers[c][q] = g.reduce((s, p) => s + p.f[q] * p.w, 0) / w;
    });
  }
  return groups
    .map((g, c) => {
      if (!g.length) return null;
      // Pennefargen: den klareste halvdelen av gruppen, ikke snittet med skygger og gjenskinn
      // (grå og svarte grupper: den mørkeste halvdelen)
      const chroma = (p) => Math.hypot(p.lab[1], p.lab[2]);
      const grey = g.reduce((s, p) => s + chroma(p) * p.w, 0) / g.reduce((s, p) => s + p.w, 0) < 12;
      const top = g.slice().sort((p, q) => (grey ? p.lab[0] - q.lab[0] : chroma(q) - chroma(p))).slice(0, Math.max(1, Math.ceil(g.length / 2)));
      const w = top.reduce((s, p) => s + p.w, 0);
      const mean = (get) => top.reduce((s, p) => s + get(p) * p.w, 0) / w;
      return { f: centers[c], lab: [0, 1, 2].map((q) => mean((p) => p.lab[q])), hex: rgbHex([0, 1, 2].map((q) => mean((p) => p.rgb[q]))) };
    })
    .filter(Boolean)
    .sort((p, q) => q.lab[0] - p.lab[0]);
}

function nearestIndex(f, centers) {
  let best = 0, bd = Infinity;
  for (let c = 0; c < centers.length; c++) {
    const d = (f[0] - centers[c][0]) ** 2 + (f[1] - centers[c][1]) ** 2 + (f[2] - centers[c][2]) ** 2;
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

/** Nærmeste farge i paletten for en Lab-verdi. */
export const paletteIndex = (l, a, b, palette, feat = feature) => nearestIndex(feat(l, a, b), palette.map((p) => p.f));

/** Lab-verdier for tre kanaler (0..1). */
export function toLab(R, G, B) {
  const lab = new Float32Array(R.length * 3);
  for (let i = 0; i < R.length; i++) {
    const v = srgbToLab(R[i], G[i], B[i]);
    lab[i * 3] = v[0];
    lab[i * 3 + 1] = v[1];
    lab[i * 3 + 2] = v[2];
  }
  return lab;
}

/** Bildet i liten utgave: { W, H, rgb, lab }. */
function thumbLab(image) {
  const step = Math.max(1, Math.floor(Math.max(image.width, image.height) / 320));
  const W = Math.floor(image.width / step), H = Math.floor(image.height / step);
  const rgb = [0, 1, 2].map((c) => {
    const out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = image.data[(y * step * image.width + x * step) * 4 + c] / 255;
    return out;
  });
  return { W, H, rgb, lab: toLab(...rgb) };
}

/** Omtrentlige motivfarger rett fra bildet (høyst count), til å sette opp fargelagene. */
export function paletteOfImage(image, count) {
  const { W, H, rgb, lab } = thumbLab(image);
  return findPalette(rgb, lab, backgroundMask(lab, W, H, findBackground(lab, W, H)), count);
}

/**
 * Beskjæring rundt motivet når bakgrunnen er jevn: prosent fra hver kant, eller null.
 * @param image {{data:Uint8ClampedArray,width:number,height:number}}
 */
export function motifCrop(image, padPct = 2.5) {
  const { W, H, lab } = thumbLab(image);
  const bg = findBackground(lab, W, H);
  if (!bg) return null;
  const mask = backgroundMask(lab, W, H, bg);
  const cols = new Float32Array(W), rows = new Float32Array(H);
  let total = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (!mask[y * W + x]) {
        cols[x]++;
        rows[y]++;
        total++;
      }
  if (total < W * H * 0.01) return null;
  // Første og siste rad/kolonne der motivet er mer enn et støvkorn
  const range = (v, minN) => [v.findIndex((q) => q >= minN), v.length - 1 - [...v].reverse().findIndex((q) => q >= minN)];
  const [x0, x1] = range(cols, Math.max(2, H * 0.008)), [y0, y1] = range(rows, Math.max(2, W * 0.008));
  if (x0 < 0 || y0 < 0) return null;
  const pct = (v) => Math.max(0, Math.min(45, Math.floor((v * 100 - padPct) * 2) / 2));
  return { cropLeftPct: pct(x0 / W), cropRightPct: pct((W - 1 - x1) / W), cropTopPct: pct(y0 / H), cropBottomPct: pct((H - 1 - y1) / H) };
}
