// core/photoClean.js
// Renser et foto før det tegnes: trykkpunkter fra bøker og blader, gulnet papir og skygger, matt slør, gjenskinn og
// svak kontrast. Metodene er beskrevet i kildene under «Kreditering», og koden er skrevet her. DOM-fri: tar imot og
// gir { data, width, height }.

import { gaussianBlur, toChannel, toLuminance } from './imageFilters.js';

export const CLEAN_KINDS = ['none', 'print', 'glass', 'faded'];
const inUse = (f) => !!f.clean && f.clean !== 'none';
/** Feltene i vinduet «Rett opp bildet». Valget av slags bilde setter de andre (CLEAN_PRESETS). */
export const CLEAN_FIELDS = [
  { key: 'clean', label: 'Bildet er', type: 'select', options: CLEAN_KINDS, labels: { none: 'Et vanlig foto, ingen rens', print: 'Fra en bok eller trykksak', glass: 'Bak glass eller av noe blankt', faded: 'Svakt, falmet eller tåkete' }, default: 'none', easy: true, when: () => true },
  { key: 'cleanDots', label: 'Fjern trykkpunkter (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, when: inUse, help: 'Trykte bilder er bygd av små punkter. De jevnes ut, og kantene i motivet beholdes.' },
  { key: 'cleanDotPx', label: 'Avstand mellom trykkpunktene (piksler)', type: 'range', min: 0, max: 24, step: 0.5, default: 0, when: (f) => inUse(f) && f.cleanDots > 0, help: '0 betyr at avstanden finnes i bildet.' },
  { key: 'cleanPaper', label: 'Hvitt papir uten skygger (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, when: inUse, help: 'Gulnet papir og skyggen inn mot bokryggen blir hvite.' },
  { key: 'cleanVeil', label: 'Fjern matt slør (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, when: inUse, help: 'Det mørkeste blir svart igjen, og det lyseste blir hvitt.' },
  { key: 'cleanGlare', label: 'Demp gjenskinn (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, when: inUse, help: 'Hvite flekker av lys fylles med fargen rundt. Det som lå under, kan ikke hentes fram.' },
  { key: 'cleanLocal', label: 'Løft svake detaljer (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, when: inUse, help: 'Kontrasten økes hver for seg i små deler av bildet.' },
];
const preset = (cleanDots, cleanPaper, cleanVeil, cleanGlare, cleanLocal) => ({ cleanDots, cleanDotPx: 0, cleanPaper, cleanVeil, cleanGlare, cleanLocal });
export const CLEAN_PRESETS = { none: preset(0, 0, 0, 0, 0), print: preset(100, 85, 40, 0, 0), glass: preset(0, 0, 60, 100, 15), faded: preset(0, 0, 100, 0, 35) };

const clamp = (v) => Math.max(0, Math.min(1, v));

/** Middelverdien i et kvadrat rundt hver piksel. */
function boxMean(src, w, h, r) {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let s = 0;
    for (let k = -r; k <= r; k++) s += src[o + Math.max(0, Math.min(w - 1, k))];
    for (let x = 0; x < w; x++) {
      tmp[o + x] = s / n;
      s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
    }
  }
  const sum = new Float32Array(w);
  for (let k = -r; k <= r; k++) { const o = Math.max(0, Math.min(h - 1, k)) * w; for (let x = 0; x < w; x++) sum[x] += tmp[o + x]; }
  for (let y = 0; y < h; y++) {
    const [add, sub] = [Math.min(h - 1, y + r + 1) * w, Math.max(0, y - r) * w];
    for (let x = 0; x < w; x++) { out[y * w + x] = sum[x] / n; sum[x] += tmp[add + x] - tmp[sub + x]; }
  }
  return out;
}

/**
 * Avstanden mellom trykkpunktene i piksler, eller null når bildet ikke har et jevnt punktmønster.
 * Bildet sammenlignes med seg selv, flyttet litt: der punktene treffer hverandre igjen, er det en topp.
 */
export function dotPeriod(lum, w, h) {
  const [size, reach] = [Math.min(112, w - 32, h - 32), 15];
  if (size < 48) return null;
  const soft = gaussianBlur(lum, w, h, 5);
  const fine = lum.map((v, i) => v - soft[i]);
  const found = [];
  for (const [u, v] of [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7], [0.5, 0.2], [0.5, 0.8]]) {
    const [x0, y0] = [Math.round(reach + u * (w - size - 2 * reach)), Math.round(v * (h - size - reach))];
    const at = (dx, dy) => { let s = 0; for (let y = 0; y < size; y += 1) { const a = (y0 + y) * w + x0; const b = a + dy * w + dx; for (let x = 0; x < size; x++) s += fine[a + x] * fine[b + x]; } return s; };
    const own = at(0, 0);
    if (own / (size * size) < 1e-5) continue;
    const cols = 2 * reach + 1;
    const map = new Float32Array(cols * (reach + 1));
    for (let dy = 0; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) map[dy * cols + dx + reach] = at(dx, dy) / own;
    const val = (dx, dy) => (dy < 0 ? map[-dy * cols - dx + reach] : map[dy * cols + dx + reach]);
    let best = null;
    const tops = [];
    for (let dy = 0; dy < reach; dy++) for (let dx = -reach + 1; dx < reach; dx++) {
      const d = Math.hypot(dx, dy);
      const c = val(dx, dy);
      if (d < 2.2 || c < 0.22) continue;
      let top = true;
      for (let j = -1; j <= 1 && top; j++) for (let i = -1; i <= 1; i++) if ((i || j) && val(dx + i, dy + j) > c) { top = false; break; }
      if (top) tops.push({ d, a: Math.atan2(dy, dx) });
      if (top && (!best || c > best.c + 0.08 || (c > best.c - 0.08 && d < best.d))) best = { c, d, a: Math.atan2(dy, dx) };
    }
    // Punkter gjentar seg i to retninger. Striper, ribber og tråder gjør det bare i én.
    if (best && tops.some((q) => Math.abs(q.d - best.d) < best.d * 0.35 && Math.abs(Math.cos(q.a - best.a)) < 0.65)) found.push(best.d);
  }
  if (found.length < 3) return null;
  found.sort((a, b) => a - b);
  const mid = found[found.length >> 1];
  // Et ekte raster har samme avstand overalt
  return found.filter((d) => Math.abs(d - mid) < mid * 0.2).length >= Math.max(3, found.length * 0.6) ? mid : null;
}

/** Jevner ut punktmønsteret og beholder kantene: styrt filter i flere runder, der hver runde styres av den forrige. */
function descreen(ch, w, h, period, eps = 0.0025) {
  const r = Math.max(1, Math.round(period * 0.75));
  let soft = ch.map((c) => gaussianBlur(c, w, h, period * 0.55));
  const mean = ch.map((c) => boxMean(c, w, h, r));
  for (let round = 0; round < 3; round++) {
    const guide = soft[0].map((v, i) => 0.3 * v + 0.59 * soft[1][i] + 0.11 * soft[2][i]);
    const mg = boxMean(guide, w, h, r);
    const vg = boxMean(guide.map((v) => v * v), w, h, r).map((v, i) => v - mg[i] * mg[i]);
    soft = ch.map((c, k) => {
      const cov = boxMean(c.map((v, i) => v * guide[i]), w, h, r).map((v, i) => v - mg[i] * mean[k][i]);
      const a = cov.map((v, i) => v / (vg[i] + eps));
      const b = a.map((v, i) => mean[k][i] - v * mg[i]);
      const [ma, mb] = [boxMean(a, w, h, r), boxMean(b, w, h, r)];
      return ma.map((v, i) => clamp(v * guide[i] + mb[i]));
    });
  }
  return soft;
}

const share = (list, t) => { const s = Float32Array.from(list).sort(); return s[Math.max(0, Math.min(s.length - 1, Math.floor(t * s.length)))]; };
/** Noen tusen jevnt fordelte piksler. */
const pick = (c) => { const step = Math.max(1, Math.floor(c.length / 20011)); const out = []; for (let i = 0; i < c.length; i += step) out.push(c[i]); return out; };
const grey = (ch) => ch[0].map((v, i) => 0.2126 * v + 0.7152 * ch[1][i] + 0.0722 * ch[2][i]);
/** Mellom rutene i et lite rutenett. */
function between(grid, cols, rows, u, v) {
  const [x, y] = [Math.max(0, Math.min(cols - 1, u * cols - 0.5)), Math.max(0, Math.min(rows - 1, v * rows - 0.5))];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [ii, jj] = [Math.min(cols - 1, i + 1), Math.min(rows - 1, j + 1)];
  const [s, t] = [x - i, y - j];
  return (grid[j * cols + i] * (1 - s) + grid[j * cols + ii] * s) * (1 - t) + (grid[jj * cols + i] * (1 - s) + grid[jj * cols + ii] * s) * t;
}

/** Deler på fargen papiret har i hver del av bildet, så det blir hvitt overalt. */
function whitePaper(ch, w, h, amount) {
  const lum = grey(ch);
  const cols = Math.max(3, Math.round((w / Math.max(w, h)) * 14));
  const rows = Math.max(3, Math.round((h / Math.max(w, h)) * 14));
  const paper = share(pick(lum), 0.93);
  // Fargen på papiret: et lyst motiv med en annen farge er ikke papir
  const some = pick(Float32Array.from(lum, (_, i) => i)).filter((i) => lum[i] >= paper - 0.02);
  const hue = (c) => { const t = c[0] + c[1] + c[2] + 1e-6; return [c[0] / t, c[1] / t]; };
  const own = hue(ch.map((c) => some.reduce((s, i) => s + c[i], 0) / some.length));
  const tone = ch.map(() => new Float32Array(cols * rows));
  const known = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const at = [];
    const step = Math.max(1, Math.floor(Math.sqrt((w * h) / (cols * rows)) / 24));
    for (let y = Math.floor((j * h) / rows); y < Math.floor(((j + 1) * h) / rows); y += step) for (let x = Math.floor((i * w) / cols); x < Math.floor(((i + 1) * w) / cols); x += step) at.push(y * w + x);
    const top = share(at.map((q) => lum[q]), 0.8);
    // Ligger et mørkt motiv i ruten, sier den ingenting om papiret
    if (top < paper * 0.55) continue;
    const light = at.filter((q) => lum[q] >= top - 0.005);
    const [a, d] = hue(ch.map((c) => light.reduce((s, q) => s + c[q], 0) / light.length));
    if (Math.hypot(a - own[0], d - own[1]) > 0.022) continue;
    known[j * cols + i] = 1;
    ch.forEach((c, k) => { tone[k][j * cols + i] = light.reduce((s, q) => s + c[q], 0) / light.length; });
  }
  if (!known.some(Boolean)) return ch;
  // Ruter uten papir får tonen fra naboene
  for (let left = known.filter((v) => !v).length; left > 0;) {
    const was = known.slice();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (!was[j * cols + i]) {
      const near = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && was[b * cols + a]);
      if (!near.length) continue;
      tone.forEach((t) => { t[j * cols + i] = near.reduce((s, [a, b]) => s + t[b * cols + a], 0) / near.length; });
      known[j * cols + i] = 1;
      left--;
    }
  }
  const smooth = tone.map((t) => gaussianBlur(t, cols, rows, 0.8));
  return ch.map((c, k) => {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const bg = Math.max(0.2, between(smooth[k], cols, rows, (x + 0.5) / w, (y + 0.5) / h));
      out[i] = clamp(c[i] * (1 - amount) + (c[i] / bg) * amount);
    }
    return out;
  });
}

/** Strekker tonene ut igjen, så et slør forsvinner. Fargene strekkes sammen, så de ikke skifter. */
function liftVeil(ch, w, h, amount) {
  const ends = ch.map((c) => { const some = pick(c); return [share(some, 0.006), share(some, 0.994)]; });
  const low = Math.min(...ends.map((q) => q[0]));
  const high = Math.max(...ends.map((q) => q[1]));
  if (high - low < 0.04) return ch;
  // Når et svakt bilde strekkes mye, blir støyen også tydeligere. Den jevnes ut først.
  const calm = high - low < 0.6 ? descreen(ch, w, h, 1.6, (0.06 * (high - low)) ** 2) : ch;
  return calm.map((c, k) => {
    // Skyggene er nesten fargeløse, så en liten del av fargestikket tas bort der
    const lo = (low * 0.7 + ends[k][0] * 0.3) * amount;
    const hi = 1 - (1 - (high * 0.7 + ends[k][1] * 0.3)) * amount;
    return c.map((v) => clamp((v - lo) / (hi - lo)));
  });
}

/** Hvor det er gjenskinn: nesten hvite, fargeløse flekker som ikke er bakgrunn. Gir 0–1 per piksel. */
export function glareMask(ch, w, h) {
  const k = Math.max(1, Math.round(Math.max(w, h) / 320));
  const [cw, chh] = [Math.ceil(w / k), Math.ceil(h / k)];
  const lum = new Float32Array(cw * chh);
  const bright = new Uint8Array(cw * chh);
  for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
    let [r, g, b, n] = [0, 0, 0, 0];
    for (let j = y * k; j < Math.min(h, (y + 1) * k); j++) for (let i = x * k; i < Math.min(w, (x + 1) * k); i++) { const q = j * w + i; r += ch[0][q]; g += ch[1][q]; b += ch[2][q]; n++; }
    [r, g, b] = [r / n, g / n, b / n];
    lum[y * cw + x] = (r + g + b) / 3;
    bright[y * cw + x] = Math.min(r, g, b) > 0.95 ? 1 : 0;
  }
  const mask = new Float32Array(cw * chh);
  const seen = new Uint8Array(cw * chh);
  for (let s = 0; s < bright.length; s++) {
    if (!bright[s] || seen[s]) continue;
    const spot = [s];
    seen[s] = 1;
    let edge = 0;
    const rim = new Set();
    for (let q = 0; q < spot.length; q++) {
      const [x, y] = [spot[q] % cw, Math.floor(spot[q] / cw)];
      if (!x || !y || x === cw - 1 || y === chh - 1) edge++;
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (a >= 0 && b >= 0 && a < cw && b < chh) {
        const i = b * cw + a;
        if (!bright[i]) rim.add(i);
        else if (!seen[i]) { seen[i] = 1; spot.push(i); }
      }
    }
    const part = spot.length / bright.length;
    // Papir og himmel når kanten av bildet og er store. Smale, hvite streker er en del av motivet.
    if (part < 0.0006 || part > 0.16 || edge > Math.sqrt(spot.length) * 0.8 || rim.size > spot.length * 0.9) continue;
    const taken = [...spot];
    // Skjæret rundt flekken hører med: utover så lenge det blir mørkere
    let ring = [...rim];
    let from = spot.reduce((s, i) => s + lum[i], 0) / spot.length;
    for (let d = 0; d < 3 + Math.sqrt(spot.length) * 0.4 && ring.length; d++) {
      const mean = ring.reduce((s, i) => s + lum[i], 0) / ring.length;
      for (const i of ring) { taken.push(i); seen[i] = 1; }
      if (from - mean < 0.012) break;
      from = mean;
      const next = new Set();
      for (const i of ring) {
        const [x, y] = [i % cw, Math.floor(i / cw)];
        for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (a >= 0 && b >= 0 && a < cw && b < chh && !seen[b * cw + a] && lum[b * cw + a] < lum[i] + 0.02) next.add(b * cw + a);
      }
      ring = [...next];
    }
    // Rundt et gjenskinn er bildet klart mørkere. Et lyst sted i en lys flate er en del av motivet.
    if (from > 0.72) continue;
    for (const i of taken) mask[i] = 1;
  }
  const wide = gaussianBlur(mask, cw, chh, Math.max(cw, chh) * 0.008);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = clamp(between(wide, cw, chh, (x + 0.5) / (cw * k), (y + 0.5) / (chh * k)) * 6);
  return out;
}

/** Fyller flekkene med fargene rundt: bildet halveres til hullene er borte, og legges sammen igjen. */
function fillGlare(ch, w, h, mask, amount) {
  const fill = (levels) => {
    const { w: a, h: b, c, m } = levels.at(-1);
    if (Math.max(a, b) <= 2) return;
    const [aa, bb] = [Math.ceil(a / 2), Math.ceil(b / 2)];
    const next = { w: aa, h: bb, c: c.map(() => new Float32Array(aa * bb)), m: new Float32Array(aa * bb) };
    for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) {
      const [i, o] = [y * a + x, (y >> 1) * aa + (x >> 1)];
      next.m[o] += m[i];
      c.forEach((q, k) => { next.c[k][o] += q[i] * m[i]; });
    }
    for (let o = 0; o < next.m.length; o++) if (next.m[o] > 0) { next.c.forEach((q) => { q[o] /= next.m[o]; }); next.m[o] = Math.min(1, next.m[o]); }
    levels.push(next);
    fill(levels);
  };
  const levels = [{ w, h, c: ch.map((c) => c.slice()), m: mask.map((v) => (v > 0.02 ? 0 : 1)) }];
  fill(levels);
  for (let l = levels.length - 2; l >= 0; l--) {
    const [low, up] = [levels[l], levels[l + 1]];
    for (let y = 0; y < low.h; y++) for (let x = 0; x < low.w; x++) {
      const i = y * low.w + x;
      if (low.m[i] >= 1) continue;
      low.c.forEach((q, k) => { q[i] = q[i] * low.m[i] + between(up.c[k], up.w, up.h, (x + 0.5) / (up.w * 2), (y + 0.5) / (up.h * 2)) * (1 - low.m[i]); });
    }
  }
  return ch.map((c, k) => c.map((v, i) => v + (levels[0].c[k][i] - v) * mask[i] * amount));
}

/** Kontrast hver for seg i små ruter, med et tak så støy ikke blåses opp (CLAHE). */
function localContrast(ch, w, h, amount) {
  const lum = grey(ch);
  const [cols, rows, bins] = [Math.max(2, Math.round((w / Math.max(w, h)) * 8)), Math.max(2, Math.round((h / Math.max(w, h)) * 8)), 128];
  const maps = Array.from({ length: bins }, () => new Float32Array(cols * rows));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const hist = new Float32Array(bins);
    let n = 0;
    for (let y = Math.floor((j * h) / rows); y < Math.floor(((j + 1) * h) / rows); y++) for (let x = Math.floor((i * w) / cols); x < Math.floor(((i + 1) * w) / cols); x++) { hist[Math.min(bins - 1, Math.floor(lum[y * w + x] * bins))]++; n++; }
    const top = (n / bins) * 2;
    let over = 0;
    for (let k = 0; k < bins; k++) if (hist[k] > top) { over += hist[k] - top; hist[k] = top; }
    let sum = 0;
    for (let k = 0; k < bins; k++) { sum += hist[k] + over / bins; maps[k][j * cols + i] = sum / Math.max(1, n); }
  }
  const out = ch.map(() => new Float32Array(w * h));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const f = Math.min(bins - 1.001, Math.max(0, lum[i] * bins - 0.5));
    const k = Math.floor(f);
    const [u, v] = [(x + 0.5) / w, (y + 0.5) / h];
    const to = between(maps[k], cols, rows, u, v) * (1 - f + k) + between(maps[Math.min(bins - 1, k + 1)], cols, rows, u, v) * (f - k);
    const more = (lum[i] * (1 - amount) + to * amount) / Math.max(0.02, lum[i]);
    for (let c = 0; c < 3; c++) out[c][i] = clamp(ch[c][i] * more);
  }
  return out;
}

/** Hvor lys kanten av bildet er (medianen). På en trykt side er det papiret. */
function rimTone(lum, w, h) {
  const at = [];
  for (let k = 0; k < 400; k++) {
    const t = k / 400;
    for (const d of [0.01, 0.03]) at.push(lum[Math.floor(d * h) * w + Math.floor(t * w)], lum[Math.floor((1 - d) * h) * w + Math.floor(t * w)], lum[Math.floor(t * h) * w + Math.floor(d * w)], lum[Math.floor(t * h) * w + Math.floor((1 - d) * w)]);
  }
  return share(at, 0.5);
}

/** Finnes det noe å rense? Et forslag ut fra bildet selv. */
export function suggestClean({ data, width: w, height: h }) {
  const lum = toLuminance(data, w, h);
  if (dotPeriod(lum, w, h)) return 'print';
  const rim = rimTone(lum, w, h);
  const some = pick(lum);
  if (share(some, 0.99) - share(some, 0.01) < 0.55) return 'faded';
  // Lyst papir hele veien rundt: en side fra en bok. Er det helt hvitt, trengs ingen rens.
  if (rim > 0.72) return rim < 0.97 ? 'print' : 'none';
  const ch = [0, 1, 2].map((c) => toChannel(data, w, h, c));
  return glareMask(ch, w, h).some((v) => v > 0.9) ? 'glass' : 'none';
}

/** Renser bildet etter feltene i CLEAN_FIELDS. info: { period } når trykkpunkter er funnet. */
export function cleanPhoto(img, f) {
  if (!inUse(f)) return img;
  const { data, width: w, height: h } = img;
  let ch = [0, 1, 2].map((c) => toChannel(data, w, h, c));
  const info = {};
  if (f.cleanDots > 0) {
    const period = f.cleanDotPx > 0 ? Math.max(1.5, f.cleanDotPx) : dotPeriod(toLuminance(data, w, h), w, h);
    info.period = period;
    if (period) {
      const t = f.cleanDots / 100;
      ch = descreen(ch, w, h, period).map((c, k) => c.map((v, i) => ch[k][i] * (1 - t) + v * t));
    }
  }
  if (f.cleanGlare > 0) {
    const mask = glareMask(ch, w, h);
    info.glare = mask.some((v) => v > 0.9);
    if (info.glare) ch = fillGlare(ch, w, h, mask, f.cleanGlare / 100);
  }
  if (f.cleanPaper > 0) ch = whitePaper(ch, w, h, f.cleanPaper / 100);
  if (f.cleanVeil > 0) ch = liftVeil(ch, w, h, f.cleanVeil / 100);
  if (f.cleanLocal > 0) ch = localContrast(ch, w, h, (f.cleanLocal / 100) * 0.8);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 3; c++) out[i * 4 + c] = ch[c][i] * 255;
    out[i * 4 + 3] = 255;
  }
  return { ...img, data: out, width: w, height: h, info };
}
