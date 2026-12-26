// core/crackNet.js
// Sprekker i tørr leire og is, og rim på et vindu. En flate deles av sprekker som starter vinkelrett på en eldre
// sprekk (T-kryss). Har leira vært våt og tørr mange ganger, møtes sprekkene tre og tre (Y-kryss). DOM-fri.

import { area, centroid, clipHalfPlane } from './convex.js';
import { SpatialHash } from './spatialHash.js';
import { aroundTile } from './tiles.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

/** Rammen som et konvekst polygon. */
export const frame = (b) => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];

/**
 * Deler flaten med én sprekk om gangen, til feltene er små nok.
 * @param {object} o  size (vanlig bredde på et felt, mm), uneven 0–1, skew 0–1 (hvor skrått sprekkene møtes), rng
 * @returns {{cells: Array<{poly, age: number[]}>, cuts: Array<{line, age}>}}  age[i]: hvor gammel sprekken langs kant i
 *   er (0 = ytterkanten, 1 = eldst)
 */
export function splitCells(poly, { size, uneven = 0.5, skew = 0.32, rng }) {
  const done = [];
  const cuts = [];
  const todo = [{ poly, age: poly.map(() => 0), depth: 0 }];
  while (todo.length && done.length < 6000) {
    const c = todo.pop();
    const goal = size * size * Math.exp(rng.range(-1, 1) * uneven);
    if (Math.abs(area(c.poly)) < goal * 1.45 || c.depth > 16) {
      done.push(c);
      continue;
    }
    // Den lengste kanten sprekker først, omtrent på midten
    const n = c.poly.length;
    const long = c.poly.map((p, i) => Math.hypot(c.poly[(i + 1) % n][0] - p[0], c.poly[(i + 1) % n][1] - p[1]));
    const i = long.indexOf(Math.max(...long));
    const [p, q] = [c.poly[i], c.poly[(i + 1) % n]];
    const t = 0.5 + rng.range(-0.24, 0.24);
    const at = [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    const dir = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2 + rng.range(-1, 1) * skew;
    const nrm = [-Math.sin(dir), Math.cos(dir)];
    let first = true;
    for (const s of [1, -1]) {
      const part = cutWithAge(c, at, [nrm[0] * s, nrm[1] * s], c.depth + 1);
      if (part.poly.length < 3) continue;
      todo.push({ ...part, depth: c.depth + 1 });
      const k = part.age.indexOf(c.depth + 1);
      if (first && k >= 0) cuts.push({ line: [part.poly[k], part.poly[(k + 1) % part.poly.length]], age: c.depth + 1 });
      first = false;
    }
  }
  return { cells: done, cuts };
}

/** Klipper et polygon og husker hvilken sprekk hver kant hører til. */
function cutWithAge({ poly, age }, a, n, mark) {
  const side = (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1];
  const out = { poly: [], age: [] };
  for (let i = 0; i < poly.length; i++) {
    const [P, Q] = [poly[i], poly[(i + 1) % poly.length]];
    const [sp, sq] = [side(P), side(Q)];
    if (sp <= 0) out.poly.push(P), out.age.push(age[i]);
    if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) {
      const t = sp / (sp - sq);
      const x = [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t];
      // Ut av feltet: resten av kanten er den nye sprekken. Inn igjen: resten er den gamle kanten.
      out.poly.push(x), out.age.push(sp < 0 ? mark : age[i]);
    }
  }
  return out;
}

/** Felt rundt punkter (Voronoi), klippet til flaten. steps: utjevninger mot like store felt. */
export function pointCells(poly, points, steps = 0, only = Infinity) {
  let pts = points;
  let cells = [];
  for (let k = 0; k <= steps; k++) {
    const reach = Math.sqrt(Math.abs(area(poly)) / Math.max(1, pts.length)) * 1.6;
    const hash = new SpatialHash(reach);
    pts.forEach(([x, y], i) => hash.insert(x, y, i));
    cells = (only < pts.length ? pts.slice(0, only) : pts).map((p) => {
      let cell = poly;
      const near = [];
      const [cx, cy] = [Math.floor(p[0] / reach), Math.floor(p[1] / reach)];
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const e of hash.cells.get(hash.key(cx + a, cy + b)) ?? []) if (e.x !== p[0] || e.y !== p[1]) near.push([Math.hypot(e.x - p[0], e.y - p[1]), e]);
      near.sort((q, r) => q[0] - r[0]);
      for (const [d, e] of near) {
        if (cell.length < 3) break;
        if (d / 2 > Math.max(...cell.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])))) break;
        cell = clipHalfPlane(cell, [(p[0] + e.x) / 2, (p[1] + e.y) / 2], [e.x - p[0], e.y - p[1]]);
      }
      return cell;
    });
    if (k < steps) pts = cells.map((c, i) => (c.length > 2 ? centroid(c) : pts[i]));
  }
  return cells.filter((c) => c.length > 2);
}

/** Feltene i en flis: naboene på den andre siden av skjøten er med, så feltene passer sammen når flisen gjentas. */
export function tileCells(b, points, steps = 0) {
  const outer = frame({ x: b.x - b.w, y: b.y - b.h, w: b.w * 3, h: b.h * 3 });
  let own = points;
  for (let k = 0; ; k++) {
    const cells = pointCells(outer, aroundTile(own, b), 0, own.length);
    if (k >= steps) return cells;
    own = cells.map(centroid);
  }
}

/** Rykker kantene inn, hver kant sin egen avstand. */
export function insetEach(poly, by) {
  const s = area(poly) > 0 ? 1 : -1;
  let out = poly;
  for (let i = 0; i < poly.length && out.length > 2; i++) {
    const [P, Q] = [poly[i], poly[(i + 1) % poly.length]];
    const l = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
    if (l < 1e-9) continue;
    const n = [(s * (Q[1] - P[1])) / l, (-s * (Q[0] - P[0])) / l];
    out = clipHalfPlane(out, [P[0] - n[0] * by(i), P[1] - n[1] * by(i)], n);
  }
  return out.length > 2 ? out : [];
}

/** Ujevnheter som er like for alt som ligger på samme sted, så to flak på hver side av en sprekk passer sammen. */
export function roughen({ noise, seed, amount, size, b }) {
  const at = (x, y, k) => 0.62 * noise.simplex2(x / size + k, y / size - k) + 0.28 * noise.simplex2((x / size) * 2.7 - k, (y / size) * 2.7 + k) + 0.12 * noise.simplex2((x / size) * 7 + k, (y / size) * 7 + k);
  return ([x, y]) => {
    // Ytterkanten ligger i ro
    const calm = (d) => Math.max(0, Math.min(1, d / (amount * 2 + 0.01)));
    return [x + at(x, y, seed) * amount * calm(Math.min(x - b.x, b.x + b.w - x)), y + at(x, y, seed + 71.3) * amount * calm(Math.min(y - b.y, b.y + b.h - y))];
  };
}

/** Små sprekker som begynner i kanten av et felt og dør ut før de når over. */
export function blindCracks(poly, { count, rng }) {
  const [cx, cy] = centroid(poly);
  const out = [];
  for (let k = 0; k < count; k++) {
    const i = rng.int(0, poly.length - 1);
    const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const t = rng.range(0.2, 0.8);
    let [x, y] = [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    const deep = Math.hypot(cx - x, cy - y);
    if (l < 1 || deep < 1) continue;
    let a = Math.atan2(cy - y, cx - x) + rng.range(-0.3, 0.3);
    const pl = [[x, y]];
    const steps = 8;
    const reach = deep * rng.range(0.35, 0.95);
    for (let s = 0; s < steps; s++) {
      a += rng.range(-0.28, 0.28);
      x += (Math.cos(a) * reach) / steps;
      y += (Math.sin(a) * reach) / steps;
      pl.push([x, y]);
    }
    out.push(pl);
  }
  return out;
}

/** Lange, sprø sprekker tvers over isen. Noen krysser de eldre, andre stopper ved dem. */
export function iceCracks(b, { count, crossing = 0.6, bend = 0.3, rng, noise }) {
  const out = [];
  const hash = new SpatialHash(3);
  const long = Math.hypot(b.w, b.h);
  const main = rng.range(0, TAU);
  for (let k = 0; k < count; k++) {
    const start = [b.x + rng.range(0.05, 0.95) * b.w, b.y + rng.range(0.05, 0.95) * b.h];
    const dir = main + (k % 3 === 0 ? 0 : k % 3 === 1 ? 1.25 : -0.7) + rng.range(-0.35, 0.35);
    const seed = rng.range(0, 900);
    const arm = (s) => {
      let [x, y] = start;
      let passes = 0;
      let was = false;
      const pl = [];
      for (let d = 0; d < long; d += 1.2) {
        const a = dir + (s < 0 ? Math.PI : 0) + bend * noise.simplex2(seed + (s * d) / 60, seed) + bend * 0.35 * noise.simplex2(seed, (s * d) / 7);
        x += Math.cos(a) * 1.2;
        y += Math.sin(a) * 1.2;
        if (x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) break;
        pl.push([x, y]);
        const hit = k > 0 && hash.hasNear(x, y, 1.3);
        if (hit && !was && ++passes > (rng.bool(crossing) ? 99 : 0)) break;
        was = hit;
      }
      return pl;
    };
    const pl = [...arm(-1).reverse(), start, ...arm(1)];
    if (pl.length < 12) continue;
    for (const [x, y] of pl) hash.insert(x, y, k);
    out.push(pl);
  }
  return out;
}

/**
 * Rim på et vindu: bregner av is som vokser fra kanten, med grener i 60 grader. Grenene stopper før de når andre.
 * @returns {Array<{pts, order}>}  order 0 = stilk, 1 = grein, 2 = kvist
 */
export function frost(b, { count, gap, curl = 0.3, angle = Math.PI / 3, orders = 3, from = 'edge', rng, noise }) {
  const hash = new SpatialHash(gap);
  const out = [];
  const inside = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  let id = 0;
  const grow = ({ at, dir, len, order, mother, side }) => {
    if (order === 0 && from === 'edge' && hash.hasNear(at[0], at[1], gap * 2)) return null;
    const me = ++id;
    const seed = rng.range(0, 900);
    let [x, y] = at;
    const pl = [[x, y]];
    const step = 0.5;
    for (let d = 0; d < len; d += step) {
      const a = dir + curl * (order === 0 ? 1.5 * noise.simplex2(seed, d / 70) : (side * d) / 90);
      const [nx, ny] = [x + Math.cos(a) * step, y + Math.sin(a) * step];
      if (!inside(nx, ny) || hash.hasNear(nx, ny, gap, (e) => e.item !== me && (e.item !== mother || d > gap * 1.8))) break;
      [x, y] = [nx, ny];
      pl.push([x, y]);
    }
    if (pl.length < 4 || (order === 0 && pl.length * step < gap * 4)) return null;
    out.push({ pts: pl, order });
    for (const [u, v] of pl) hash.insert(u, v, me);
    return { me, pl };
  };
  const stems = [];
  const long = Math.min(b.w, b.h);
  for (let k = 0; k < count; k++) {
    let at;
    let dir;
    if (from === 'edge') {
      const u = ((k + rng.range(0.15, 0.85)) / count) * 2 * (b.w + b.h);
      if (u < b.w) at = [b.x + u, b.y + b.h], (dir = -Math.PI / 2);
      else if (u < b.w + b.h) at = [b.x + b.w, b.y + b.h - (u - b.w)], (dir = Math.PI);
      else if (u < 2 * b.w + b.h) at = [b.x + b.w - (u - b.w - b.h), b.y], (dir = Math.PI / 2);
      else at = [b.x, b.y + (u - 2 * b.w - b.h)], (dir = 0);
      dir += rng.range(-0.6, 0.6);
    } else {
      at = [b.x + b.w / 2, b.y + b.h / 2];
      dir = (k / count) * TAU - Math.PI / 2;
      at = [at[0] + Math.cos(dir) * gap * 1.2, at[1] + Math.sin(dir) * gap * 1.2];
    }
    stems.push({ at, dir, len: long * (from === 'edge' ? rng.range(0.45, 1.1) : 0.5), order: 0, side: 1 });
  }
  // Tomme flekker fylles av små bregner etterpå
  const late = from === 'edge' ? Array.from({ length: count * 14 }, () => ({ at: [b.x + rng.range(0, b.w), b.y + rng.range(0, b.h)], dir: rng.range(0, TAU), len: long * rng.range(0.15, 0.4), order: 0, side: 1 })) : [];
  for (const first of [stems, ...late.map((s) => [s])]) {
    let level = first;
    for (let order = 0; order < orders; order++) {
      const next = [];
      for (const s of level) {
        const got = grow(s);
        if (!got) continue;
        const every = Math.max(1, Math.round((gap * (order === 0 && orders > 1 ? 3.2 : 1.45)) / 0.5));
        for (let i = every; i < got.pl.length - 2; i += every) {
          const [p, q] = [got.pl[i - 1], got.pl[i]];
          const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
          const left = (got.pl.length - i) * 0.5;
          for (const side of [-1, 1]) next.push({ at: q, dir: a + side * angle, len: Math.min(left * 0.7, long * (order === 0 ? 0.26 : 0.09)) * rng.range(0.75, 1), order: order + 1, mother: got.me, side });
        }
      }
      // De lengste grenene vokser først
      level = next.sort((p, q) => q.len - p.len);
    }
  }
  return out;
}

/** Kantene mellom feltene, hver kant bare én gang. skip(p, q): kanter som ikke skal med. */
export function crackCenter(polys, skip) {
  const seen = new Set();
  const out = [];
  const key = ([x, y]) => `${Math.round(x * 20)},${Math.round(y * 20)}`;
  for (const poly of polys) poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const id = [key(p), key(q)].sort().join('|');
    if (seen.has(id) || skip(p, q)) return;
    seen.add(id);
    out.push([p, q]);
  });
  return out;
}
