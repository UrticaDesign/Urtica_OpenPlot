// core/veinPhoto.js
// Leser linjer som danner et nett i et foto (bladnerver, og andre fine nett), og deler dem etter hvor kraftige
// de er: hovednerver, sidenerver og det fine nettet. Bladet skilles fra bakgrunnen først. DOM-fri, i piksler.

import { otsu, traceCenterlines } from './centerline.js';
import { gaussianBlur } from './imageFilters.js';
import { length, resample } from './polyline.js';
import { distanceTo, regions, smoothPath, tidy } from './treePhoto.js';
import { joinStraight, threadLight } from './webPhoto.js';
import { divide } from './woodFiction.js';

/**
 * Motivet mot en jevn bakgrunn. Fyller motivet nesten hele kanten av bildet, regnes hele bildet som motiv.
 * joined: deler som bare er skilt av en smal, mørk linje, hører til samme motiv (omgangene i et sneglehus).
 * @returns {{mask: Uint8Array, whole: boolean}}
 */
export function subjectMask(channels, W, H, area = 'auto', joined = false) {
  const all = { mask: new Uint8Array(W * H).fill(1), whole: true };
  if (area === 'whole') return all;
  const edge = [];
  for (let x = 0; x < W; x += 2) edge.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y += 2) edge.push(y * W, y * W + W - 1);
  const soft = channels.map((c) => gaussianBlur(c, W, H, 1.2));
  const back = soft.map((c) => edge.map((i) => c[i]).sort((a, b) => a - b)[edge.length >> 1]);
  const d = new Float32Array(W * H);
  let top = 0;
  for (let i = 0; i < d.length; i++) {
    d[i] = Math.hypot(...soft.map((c, k) => c[i] - back[k]));
    top = Math.max(top, d[i]);
  }
  for (let i = 0; i < d.length; i++) d[i] /= top || 1;
  const cut = Math.max(0.08, otsu(d) * 0.75);
  let mask = Uint8Array.from(d, (v) => (v > cut ? 1 : 0));
  const share = mask.reduce((s, v) => s + v, 0) / mask.length;
  const rim = edge.reduce((s, i) => s + mask[i], 0) / edge.length;
  // Et nærbilde har ingen bakgrunn: da ligger motivet over hele kanten, og «bakgrunnen» finnes ikke
  // Er kanten av bildet ujevn, er den ikke bakgrunn
  const spread = edge.map((i) => d[i]).sort((a, b) => a - b)[Math.floor(edge.length * 0.7)];
  if (area === 'auto' && (spread > 0.09 || share < 0.06 || share > 0.97 || rim > 0.35 || top < 0.06)) return all;
  let body = mask;
  if (joined) {
    const parts = regions(mask, W, H, 1);
    const least = Math.max(...parts.sizes) * 0.003;
    const away = distanceTo((i) => mask[i] === 1 && parts.sizes[parts.label[i]] > least, W, H);
    body = Uint8Array.from(away, (q) => (q <= Math.min(W, H) * 0.008 ? 1 : 0));
  }
  const { label, sizes } = regions(body, W, H, 1);
  const main = sizes.indexOf(sizes.reduce((m, v) => Math.max(m, v), 0));
  if (main < 0) return all;
  mask = Uint8Array.from(label, (l, i) => (mask[i] && l === main ? 1 : 0));
  tidy(mask, W, H, 20, Infinity);
  return { mask, whole: false };
}

/** Bakgrunnen fylles med tonen i motivet ved siden av, så kanten ikke leses som en linje. */
function levelOut(lum, mask, W, H) {
  const m = Float32Array.from(mask);
  let v = lum.map((q, i) => q * mask[i]);
  const out = Float32Array.from(lum);
  let done = Uint8Array.from(mask);
  for (const s of [3, 9, 27]) {
    const a = gaussianBlur(v, W, H, s);
    const b = gaussianBlur(m, W, H, s);
    for (let i = 0; i < out.length; i++) if (!done[i] && b[i] > 0.02) {
      out[i] = a[i] / b[i];
      done[i] = 1;
    }
  }
  let sum = 0;
  let n = 0;
  for (let i = 0; i < out.length; i++) if (mask[i]) (sum += lum[i]), n++;
  for (let i = 0; i < out.length; i++) if (!done[i]) out[i] = sum / (n || 1);
  return out;
}

/** Tetter hull og smale åpninger i motivet, så lyse partier nær kanten ikke regnes som bakgrunn. */
export function closeMask(mask, W, H, share = 0.025) {
  const r = Math.min(W, H) * share;
  const wide = distanceTo((i) => mask[i] === 1, W, H);
  const back = distanceTo((i) => wide[i] > r, W, H);
  const out = Uint8Array.from(back, (v) => (v > r ? 1 : 0));
  // Bakgrunnen er bare det som henger sammen med kanten av bildet
  const seen = new Uint8Array(W * H);
  const stack = [];
  const go = (i) => {
    if (!seen[i] && !out[i]) (seen[i] = 1), stack.push(i);
  };
  for (let x = 0; x < W; x++) go(x), go((H - 1) * W + x);
  for (let y = 0; y < H; y++) go(y * W), go(y * W + W - 1);
  while (stack.length) {
    const i = stack.pop();
    const x = i % W;
    if (x > 0) go(i - 1);
    if (x < W - 1) go(i + 1);
    if (i >= W) go(i - W);
    if (i < W * (H - 1)) go(i + W);
  }
  return seen.map((v) => 1 - v);
}

/**
 * @param {object} o  sensitivity 0–1, finePx (tykkelsen på de fineste linjene), tone 'auto' | 'dark' | 'light',
 *   area ('auto', 'subject' = motiv mot bakgrunn, 'whole' = hele bildet), minPx (korteste linje),
 *   solid (motivet er helt: sprekker inn fra kanten og hull tettes), joined (se subjectMask)
 * @returns {{mask, whole, dark, clarity, lines: Array<{pts, strength}>}}  strength 0–1, der 1 er den kraftigste
 */
export function readVeins(channels, lum, W, H, { sensitivity = 0.5, finePx = 2, tone = 'auto', area = 'auto', minPx = 8, solid = false, joined = false } = {}) {
  const { mask: found, whole } = subjectMask(channels, W, H, area, joined);
  const mask = solid && !whole ? closeMask(found, W, H) : found;
  const flat = levelOut(lum, mask, W, H);
  // Er nervene lysere eller mørkere enn bladet? De smale stripene i den ene retningen er tydeligst.
  const wide = gaussianBlur(flat, W, H, finePx * 5);
  const near = gaussianBlur(flat, W, H, finePx * 0.8);
  let [up, down] = [0, 0];
  for (let i = 0; i < near.length; i++) if (mask[i]) {
    const d = near[i] - wide[i];
    if (d > 0) up += d ** 3;
    else down -= d ** 3;
  }
  const dark = tone === 'auto' ? down > up : tone === 'dark';
  const inner = distanceTo((i) => mask[i] === 0, W, H);
  const scan = (px) => {
    const { light } = threadLight(flat, W, H, { finePx: px, dark, along: 5 });
    if (!whole) for (let i = 0; i < light.length; i++) if (inner[i] < finePx * 1.5) light[i] = 0;
    return light;
  };
  const trace = (data, px, limit) => {
    const { lines } = traceCenterlines({ cols: W, rows: H, data, cellMm: 1, x0: 0, y0: 0 }, {
      threshold: limit - sensitivity * 0.5, autoThreshold: false, hysteresis: 0.4, invertLines: false,
      junctionRefine: true, cornerRecovery: false, cornerAngleDeg: 60, snapGapMm: px * 2, spurLengthMm: px * 2.5, minSpeckMm2: px * 10, fillHolesMm2: px * px * 3,
      simplifyToleranceMm: 0.35, smoothCurves: 0, minLengthMm: px * 2, thickLines: 'single', penSpacingMm: 1,
    });
    return joinStraight(joinStraight(lines, 3, 0.5), px * 3, 0.35);
  };
  const [thin, thick] = [scan(finePx), scan(finePx * 2.6)];
  const both = thin.map((v, i) => Math.max(v, thick[i] * 0.85));
  // Kraften i en linje: hvor mye tone den flytter i alt, over hele bredden
  const mass = gaussianBlur(flat.map((v, i) => Math.max(0, (dark ? wide[i] - v : v - wide[i]))), W, H, finePx * 1.5);
  const at = (q) => mass[Math.min(H - 1, Math.max(0, Math.floor(q[1]))) * W + Math.min(W - 1, Math.max(0, Math.floor(q[0])))];
  const power = (pl) => {
    const v = pl.map(at).sort((a, b) => a - b);
    return v[v.length >> 1] * Math.min(1, length(pl) / (Math.min(W, H) * 0.12)) ** 0.35;
  };
  // De kraftige nervene leses for seg, så det fine nettet ikke deler dem opp
  const strong = trace(thick, finePx * 2.6, 0.72).map((pts) => ({ pts, p: power(pts) }));
  const best = strong.map((l) => l.p).reduce((a, b) => Math.max(a, b), 0) || 1;
  const bold = strong.filter((l) => l.p > best * 0.2 && length(l.pts) >= Math.max(minPx, Math.min(W, H) * 0.05)).map((l) => ({ pts: smoothPath(l.pts, 2), strength: Math.min(1, l.p / best) }));
  const taken = new Uint8Array(W * H);
  const r = Math.ceil(finePx * 1.6);
  for (const l of bold) for (const [x, y] of resample(l.pts, 1)) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
    const [i, j] = [Math.floor(x) + a, Math.floor(y) + b];
    if (a * a + b * b <= r * r && i >= 0 && j >= 0 && i < W && j < H) taken[j * W + i] = 1;
  }
  const free = (x, y) => !taken[Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)))];
  const net = divide(trace(both, finePx, 0.62), free, 1).yes.filter((pl) => length(pl) >= minPx).map((pts) => ({ pts, strength: Math.min(0.19, power(pts) / best) }));
  const all = [...bold, ...net];
  const lines = all.map((l) => l.pts);
  const noise = both.reduce((s, v, i) => s + (mask[i] ? v : 0), 0) / (mask.reduce((s, v) => s + v, 0) || 1);
  const seen = lines.reduce((s, pl) => s + pl.reduce((q, r) => q + both[Math.min(H - 1, Math.floor(r[1])) * W + Math.min(W - 1, Math.floor(r[0]))], 0) / pl.length, 0) / (lines.length || 1);
  return { mask, whole, dark, clarity: lines.length ? Math.min(1, Math.max(0, (seen - noise) * 1.8)) : 0, lines: all };
}
