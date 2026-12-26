// core/woodGrain.js
// Leser fibrer og årringer i et foto av en planke. Egen kode etter kjente framgangsmåter:
//   1. lyset jevnes ut lokalt, så svake linjer teller like mye i skygge som i lys
//   2. fiberretningen i hvert punkt finnes med strukturtensoren, og bildet jevnes ut langs den
//   3. mørke rygger (sommerveden) følges langs fiberretningen, og kan hoppe over korte brudd
// I stedet for rygger kan det tegnes jevnt fordelte linjer langs fibrene, eller nivålinjer.

import { gaussianBlur } from './imageFilters.js';
import { isolines } from './marchingSquares.js';
import { SpatialHash } from './spatialHash.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Forminsker med gjennomsnitt til bredden w (høyden følger). */
function resize(src, W, H, k) {
  if (k >= 1) return { data: src, w: W, h: H };
  const w = Math.max(8, Math.round(W * k));
  const h = Math.max(8, Math.round(H * k));
  const soft = gaussianBlur(src, W, H, 0.5 / k - 0.35);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) out[y * w + x] = bil(soft, W, H, ((x + 0.5) * W) / w - 0.5, ((y + 0.5) * H) / h - 0.5);
  return { data: out, w, h };
}

function bil(d, w, h, x, y) {
  x = clamp(x, 0, w - 1.001);
  y = clamp(y, 0, h - 1.001);
  const x0 = x | 0;
  const y0 = y | 0;
  const tx = x - x0;
  const ty = y - y0;
  const p = y0 * w + x0;
  return (d[p] * (1 - tx) + d[p + 1] * tx) * (1 - ty) + (d[p + w] * (1 - tx) + d[p + w + 1] * tx) * ty;
}

/**
 * Fiberretningen i hele bildet.
 * lum: lysstyrke 0–1, o: { finePx, evenLight 0–1, calm 0–1, angle (radianer, null = finn selv), bg(x, y) }
 * Returnerer alt som trengs for å tegne: { w, h, k, tone (mørkt = høyt), ridge, dx, dy, angle, clarity }
 */
export function readGrain(lum, W, H, { finePx = 3, evenLight = 1, calm = 0.5, angle = null, outside = null, progress = () => {} } = {}) {
  // Rutenettet er så grovt som detaljene tillater
  const k = Math.min(1, Math.max(2 / finePx, 500 / Math.max(W, H)), 1100 / Math.max(W, H));
  const { data, w, h } = resize(lum, W, H, k);
  const n = w * h;
  const fine = Math.max(0.8, finePx * k * 0.5);

  // Lokal kontrast: avviket fra omgivelsene, delt på hvor stort avviket pleier å være der
  const wide = Math.max(8, fine * 9);
  const base = gaussianBlur(data, w, h, wide);
  const soft = gaussianBlur(data, w, h, fine * 0.7);
  let all = 0;
  const diff = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    diff[i] = base[i] - soft[i]; // mørkt = høyt
    all += diff[i] * diff[i];
  }
  all = Math.sqrt(all / n) + 1e-4;
  const spread = gaussianBlur(diff.map((v) => v * v), w, h, wide * 1.4);
  const tone = new Float32Array(n);
  for (let i = 0; i < n; i++) tone[i] = clamp(diff[i] / ((Math.sqrt(spread[i]) + all * 0.15) * evenLight + all * (1 - evenLight)), -2.5, 2.5);
  progress(0.2);

  // Strukturtensor
  const jxx = new Float32Array(n);
  const jxy = new Float32Array(n);
  const jyy = new Float32Array(n);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const gx = tone[p + 1] - tone[p - 1];
      const gy = tone[p + w] - tone[p - w];
      jxx[p] = gx * gx;
      jxy[p] = gx * gy;
      jyy[p] = gy * gy;
    }
  let a = 0;
  let b = 0;
  let c = 0;
  for (let i = 0; i < n; i++) {
    a += jxx[i];
    b += jxy[i];
    c += jyy[i];
  }
  const main = angle ?? 0.5 * Math.atan2(2 * b, a - c) + Math.PI / 2; // langs fibrene
  const size = fine * (1.5 + 5 * calm);
  const xx = gaussianBlur(jxx, w, h, size);
  const xy = gaussianBlur(jxy, w, h, size);
  const yy = gaussianBlur(jyy, w, h, size);
  // Der bildet ikke sier noe, brukes hovedretningen
  const pull = ((a + c) / n) * 0.03;
  const nx = -Math.sin(main);
  const ny = Math.cos(main);
  const dx = new Float32Array(n);
  const dy = new Float32Array(n);
  let clear = 0;
  let mass = 0;
  for (let i = 0; i < n; i++) {
    const e = xx[i] + yy[i];
    clear += Math.hypot(xx[i] - yy[i], 2 * xy[i]);
    mass += e;
    const p = xx[i] + pull * nx * nx;
    const q = xy[i] + pull * nx * ny;
    const r = yy[i] + pull * ny * ny;
    const t = 0.5 * Math.atan2(2 * q, p - r) + Math.PI / 2;
    dx[i] = Math.cos(t);
    dy[i] = Math.sin(t);
  }
  progress(0.35);

  // Jevning langs fibrene: hver rute blir snittet av det som ligger på den samme fiberen
  const reach = Math.round(fine * (3 + 7 * calm));
  const along = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = tone[y * w + x];
      let m = 1;
      for (const sign of [1, -1]) {
        let px = x;
        let py = y;
        let vx = dx[y * w + x] * sign;
        let vy = dy[y * w + x] * sign;
        for (let q = 1; q <= reach; q++) {
          px += vx;
          py += vy;
          const ix = Math.round(px);
          const iy = Math.round(py);
          if (ix < 0 || iy < 0 || ix >= w || iy >= h) break;
          const p = iy * w + ix;
          const g = 1 - q / (reach + 1);
          s += tone[p] * g;
          m += g;
          const d = dx[p] * vx + dy[p] * vy < 0 ? -1 : 1;
          vx = dx[p] * d;
          vy = dy[p] * d;
        }
      }
      along[y * w + x] = s / m;
    }
    if (y % 64 === 0) progress(0.35 + (0.3 * y) / h);
  }
  const clean = gaussianBlur(along, w, h, 0.7);

  // Ryggstyrke: hvor mye mørkere punktet er enn stedene på hver side av fiberen
  const ridge = new Float32Array(n);
  const reaches = [1.6, 3.2, 6].map((v) => v * fine); // smale og brede bånd: det tydeligste teller
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (outside?.((x + 0.5) / k, (y + 0.5) / k)) {
        ridge[p] = -9;
        continue;
      }
      let best = -9;
      for (const r of reaches) {
        const ex = -dy[p] * r;
        const ey = dx[p] * r;
        const s1 = bil(clean, w, h, x + ex, y + ey);
        const s2 = bil(clean, w, h, x - ex, y - ey);
        best = Math.max(best, clean[p] - Math.max(s1, s2) * 0.5 - (s1 + s2) * 0.25);
      }
      ridge[p] = best;
    }
  progress(0.7);
  return { w, h, k, tone: clean, ridge, dx, dy, angle: main, clarity: clamp(clear / (mass + 1e-6), 0, 1) };
}

/** Går langs fiberretningen fra (x, y). follow(px, py, vx, vy) kan flytte punktet, og gir null for å stoppe. */
function walk(g, x, y, sign, max, follow) {
  const { w, h, dx, dy } = g;
  const out = [];
  let vx = 0;
  let vy = 0;
  for (let q = 0; q < max; q++) {
    const p = clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1);
    let ux = dx[p];
    let uy = dy[p];
    const d = q === 0 ? sign : ux * vx + uy * vy < 0 ? -1 : 1;
    ux *= d;
    uy *= d;
    vx = q === 0 ? ux : vx * 0.4 + ux * 0.6;
    vy = q === 0 ? uy : vy * 0.4 + uy * 0.6;
    const l = Math.hypot(vx, vy) || 1;
    vx /= l;
    vy /= l;
    const next = follow(x + vx, y + vy, vx, vy, q);
    if (!next) break;
    [x, y] = next;
    out.push([x, y]);
    if (next[2]) break; // linjen har lukket seg
  }
  return out;
}

/** Holder orden på hva som er tegnet, så linjene ikke kommer for nær hverandre. */
function board(gap) {
  const hash = new SpatialHash(Math.max(2, gap));
  let id = 0;
  return {
    next: () => ++id,
    free: (x, y, need = gap) => !hash.hasNear(x, y, need),
    add: (line) => line.forEach(([x, y]) => hash.insert(x, y, { id })),
  };
}

/** Mørke rygger som linjer: { lines, strengths } i piksler i bildet. */
export function traceRidges(g, { sensitivity = 0.5, gapPx = 4, jumpPx = 6, minPx = 10, max = 4000 } = {}) {
  const { w, h, k, ridge, dx, dy } = g;
  const gap = Math.max(1.5, gapPx * k);
  const jump = Math.max(1, jumpPx * k);
  const high = 0.85 - 0.75 * sensitivity;
  const low = high * 0.4;
  const seeds = [];
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const p = y * w + x;
      const v = ridge[p];
      if (v < high) continue;
      const ex = -dy[p];
      const ey = dx[p];
      if (v >= bil(ridge, w, h, x + ex, y + ey) && v >= bil(ridge, w, h, x - ex, y - ey)) seeds.push(p);
    }
  seeds.sort((a, b) => ridge[b] - ridge[a]);
  const drawn = board(gap);
  const out = [];
  for (const p of seeds) {
    if (out.length >= max) break;
    const x0 = p % w;
    const y0 = (p / w) | 0;
    if (!drawn.free(x0, y0)) continue;
    let total = 0;
    const own = new Map(); // ruter linjen alt har vært i, så den ikke går i ring oppå seg selv
    const cell = (x, y) => ((y / gap) | 0) * 4096 + ((x / gap) | 0);
    const side = (sign, offset) => {
      let miss = 0;
      const pts = walk(g, x0, y0, sign, 6000, (x, y, vx, vy, q) => {
        if (x < 1 || y < 1 || x > w - 2 || y > h - 2) return null;
        // Punktet flyttes opp på ryggen
        let best = -9;
        let at = 0;
        for (const o of [-1, -0.5, 0, 0.5, 1]) {
          const v = bil(ridge, w, h, x - vy * o, y + vx * o) - Math.abs(o) * 0.05;
          if (v > best) (best = v), (at = o);
        }
        x -= vy * at * 0.7;
        y += vx * at * 0.7;
        if (best < -5) return null;
        miss = best < low ? miss + 1 : 0;
        if (miss > jump || !drawn.free(x, y, gap * 0.9)) return null;
        if (q > 12 && Math.hypot(x - x0, y - y0) < 1.2) return [x0, y0, true];
        const c = cell(x, y);
        const seen = own.get(c);
        const now = offset + sign * q;
        if (seen != null && Math.abs(seen - now) > gap * 4) return null;
        if (seen == null) own.set(c, now);
        total += Math.max(0, best);
        return [x, y];
      });
      if (miss) pts.length = Math.max(0, pts.length - miss); // det siste hoppet førte ingen steder
      return pts;
    };
    const fwd = side(1, 0);
    const loop = fwd.length > 12 && fwd.at(-1)[0] === x0 && fwd.at(-1)[1] === y0;
    const back = loop ? [] : side(-1, 0);
    const line = [...back.reverse(), [x0, y0], ...fwd];
    if (line.length < Math.max(4, minPx * k)) continue;
    drawn.next();
    drawn.add(line);
    out.push({ line: line.map(([x, y]) => [(x + 0.5) / k, (y + 0.5) / k]), strength: total / line.length });
  }
  return out;
}

/** Jevnt fordelte linjer langs fibrene. weight(tone) 0–1 kan gjøre dem tettere der veden er mørk. */
export function flowLines(g, { gapPx = 6, minPx = 20, darkness = 0, outside = null, tails = [] } = {}) {
  const { w, h, k, tone, dx, dy } = g;
  const gap = Math.max(1.5, gapPx * k);
  const need = (x, y) => gap * (1 - darkness * 0.65 * clamp(bil(tone, w, h, x, y) * 0.7 + 0.35, 0, 1));
  const near = board(gap);
  const lines = [];
  const ok = (x, y, f) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && !outside?.((x + 0.5) / k, (y + 0.5) / k) && near.free(x, y, need(x, y) * f);
  const grow = (x0, y0) => {
    if (!ok(x0, y0, 1)) return null;
    const own = [];
    const crowd = (x, y) => own.some(([a, b], i) => i < own.length - gap * 4 && Math.abs(a - x) < gap * 0.6 && Math.abs(b - y) < gap * 0.6);
    const side = (sign) =>
      walk(g, x0, y0, sign, 6000, (x, y, vx, vy, q) => {
        if (!ok(x, y, 0.55)) return null;
        if (q % 3 === 0) {
          if (crowd(x, y)) return null;
          own.push([x, y]);
        }
        return [x, y];
      });
    const fwd = side(1);
    own.length = 0;
    const back = side(-1);
    const line = [...back.reverse(), [x0, y0], ...fwd];
    if (line.length < Math.max(4, minPx * k)) return null;
    near.next();
    near.add(line);
    lines.push(line.map(([x, y]) => [(x + 0.5) / k, (y + 0.5) / k]));
    return line;
  };
  // Nye linjer legges langs de som er tegnet, og så fylles hullene som er igjen
  const queue = [];
  const from = (line) => {
    for (let i = 0; i < line.length; i += Math.max(2, Math.round(gap))) {
      const [x, y] = line[i];
      const p = clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1);
      const l = need(x, y) * 1.03;
      queue.push([x - g.dy[p] * l, y + g.dx[p] * l], [x + g.dy[p] * l, y - g.dx[p] * l]);
    }
  };
  // Linjer som skal fortsette et sted (tails: { from, v }), kommer først
  for (const { from: [fx, fy], v } of tails) {
    let x = fx * k - 0.5;
    let y = fy * k - 0.5;
    let [vx, vy] = v;
    const line = [[x, y]];
    for (let q = 0; q < 6000; q++) {
      const p = clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1);
      const d = dx[p] * vx + dy[p] * vy < 0 ? -1 : 1;
      const f = Math.min(0.5, 0.12 + q * 0.02);
      vx = vx * (1 - f) + dx[p] * d * f;
      vy = vy * (1 - f) + dy[p] * d * f;
      const l = Math.hypot(vx, vy) || 1;
      vx /= l;
      vy /= l;
      x += vx;
      y += vy;
      // De første stegene kan ligge så vidt inne i fotoet
      if (x < 0 || y < 0 || x > w - 1 || y > h - 1 || !near.free(x, y, need(x, y) * 0.5) || (q > 5 && outside?.((x + 0.5) / k, (y + 0.5) / k))) break;
      line.push([x, y]);
    }
    if (line.length < 4) continue;
    near.add(line);
    lines.push(line.map(([px, py]) => [(px + 0.5) / k, (py + 0.5) / k]));
    from(line);
  }
  const start = grow(w / 2, h / 2);
  if (start) from(start);
  for (let q = 0; q < queue.length; q++) {
    const line = grow(...queue[q]);
    if (line) from(line);
  }
  for (let y = gap; y < h; y += gap)
    for (let x = gap; x < w; x += gap) {
      const line = grow(x, y);
      if (!line) continue;
      const at = queue.length;
      from(line);
      for (let q = at; q < queue.length; q++) {
        const more = grow(...queue[q]);
        if (more) from(more);
      }
    }
  return lines;
}

/** Nivålinjer i det utjevnede bildet, som på et kart. */
export function toneContours(g, levels) {
  const { w, h, k, tone } = g;
  const out = [];
  for (let i = 1; i <= levels; i++) {
    const t = -1.1 + (2.2 * i) / (levels + 1);
    for (const pl of isolines({ cols: w, rows: h, data: tone, cellMm: 1, x0: 0, y0: 0 }, t, { padValue: -9 })) out.push(pl.map(([x, y]) => [x / k, y / k]));
  }
  return out;
}
