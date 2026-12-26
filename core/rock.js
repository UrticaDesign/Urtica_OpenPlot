// core/rock.js
// Mønstre i stein: gneis med bånd, folder og øyne, kvartsårer som skjærer gjennom eldre stein, svaberg med sprekker,
// marmor med årer, granitt med korn og rullestein. Fakta: se «Kreditering». Mål og antall er anslag. DOM-fri.

import { centroid, closed, inset } from './convex.js';
import { frame, pointCells, tileCells } from './crackNet.js';
import { heightField, levelLines, levelRings, regionsOf, valueAt } from './heightField.js';
import { length, resample, simplify } from './polyline.js';
import { clipToShape, roundRing } from './shapes.js';
import { SpatialHash } from './spatialHash.js';
import { aroundTile } from './tiles.js';
import { ribbon } from './woodDetails.js';
import { divide, dream } from './woodFiction.js';

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const empty = () => ({ main: [], veins: [], fine: [], dark: [], light: [], inVeins: [] });

/** Deler en linje i korte streker med ujevne mellomrom. */
function dashes(pl, rng, on, off) {
  const out = [];
  const pts = resample(pl, 0.7);
  for (let i = Math.floor(rng.range(0, off / 0.7)); i < pts.length;) {
    const n = Math.max(2, Math.round(rng.range(0.4, 1.6) * on / 0.7));
    if (i + 2 < pts.length) out.push(simplify(pts.slice(i, i + n), 0.03));
    i += n + Math.max(1, Math.round(rng.range(0.4, 1.6) * off / 0.7));
  }
  return out.filter((q) => q.length > 1);
}

/**
 * Lag på lag, slik i gneis, svaberg og stein med kvartsårer.
 * band: vanlig bredde på båndene (mm), angle: retningen (radianer), fold 0–2, eyes: antall øyne,
 * cuts: [{ at, angle, width, shift, wave }] fra eldst til yngst. En yngre åre skjærer over og flytter det eldre.
 */
export function layered(b, { band, angle, fold = 0, foldSize = 70, uneven = 1, eyes = 0, eyeMm = 7, cuts = [], level = 3, fantasy = 0, rng, noise }) {
  const out = empty();
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const far = Math.hypot(b.w, b.h) / 2;
  const warp = dream(fantasy * 2.2, { rng, noise });
  const swell = foldSize * 0.42 * fold;
  // Øynene ligger spredt i det foldede laget, avlange langs båndene
  const eyeList = [];
  for (let k = 0; k < eyes * 30 && eyeList.length < eyes; k++) {
    const e = { u: rng.range(-far, far), v: rng.range(-far, far), h: eyeMm * rng.range(0.28, 0.62) };
    e.a = e.h * rng.range(1.7, 2.7);
    const [x, y] = [cx + e.u * c - e.v * s, cy + e.u * s + e.v * c];
    if (x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) continue;
    if (eyeList.every((q) => Math.hypot((q.u - e.u) / (q.a + e.a), (q.v - e.v) / (q.h + e.h) / 1.6) > 1.05)) eyeList.push(e);
  }
  const line = cuts.map((q, k) => ({ ...q, c: Math.cos(q.angle), s: Math.sin(q.angle), k }));
  const at = (x0, y0) => {
    let [x, y] = warp(x0, y0, 1);
    let cut = -1e3;
    // Fra den yngste til den eldste: utenfor åren flyttes steinen tilbake til der den lå før sprekken åpnet seg
    for (let k = line.length - 1; k >= 0; k--) {
      const q = line[k];
      const l = (x - q.at[0]) * q.c + (y - q.at[1]) * q.s;
      const d = -(x - q.at[0]) * q.s + (y - q.at[1]) * q.c - q.wave * noise.simplex2(l / 60 + q.k * 7, q.k * 3.1);
      const half = (q.width / 2) * (0.85 + 0.35 * noise.simplex2(l / 25, q.k * 5.7));
      cut = Math.max(cut, half - Math.abs(d));
      if (Math.abs(d) < half) return [0, cut, -1];
      const side = d < 0 ? 1 : -1;
      x += side * ((q.c * q.shift) / 2 - q.s * half);
      y += side * ((q.s * q.shift) / 2 + q.c * half);
    }
    const u = (x - cx) * c + (y - cy) * s;
    let v = -(x - cx) * s + (y - cy) * c;
    v += swell * (noise.simplex2(u / foldSize, v / foldSize / 4) + 0.28 * noise.simplex2((u / foldSize) * 2.6 + 9, v / foldSize));
    let eye = -1;
    for (const e of eyeList) {
      const t = 1 - ((u - e.u) / e.a) ** 2;
      if (t <= -0.5) continue;
      const h = e.h * Math.max(0, t) ** 0.8;
      const d = Math.abs(v - e.v);
      eye = Math.max(eye, t > 0 ? h - d : -d - 0.1);
      v = d < h ? e.v : e.v + Math.sign(v - e.v) * (d - h * Math.exp(-(d - h) / (e.h * 2.2)));
    }
    return [v, cut, eye];
  };
  const [V, C, E] = heightField(b, Math.max(0.4, Math.min(cuts.some((q) => q.width < 1.6) ? 0.45 : 0.8, band * 0.12)), at);
  // Ved en åre hopper laget: linjene stopper like før kanten
  const free = (list) => (cuts.length ? divide(list, (x, y) => valueAt(C, x, y) < -0.9, 0.5).yes.filter((pl) => length(pl) > 2.5) : list).filter((pl) => pl.length > 1);
  const noEye = (list) => (eyeList.length ? divide(list, (x, y) => valueAt(E, x, y) < 0, 0.6).yes : list);
  let [lo, hi] = [Infinity, -Infinity];
  for (const v of V.data) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
  let isDark = false;
  const mica = [];
  for (let t = lo - rng.range(0, band); t < hi; isDark = !isDark) {
    const next = t + band * (isDark ? 0.62 : 1.15) * Math.max(0.25, 1 + uneven * rng.range(-0.75, 0.75)) * (level === 1 ? 1.7 : 1);
    out.main.push(...free(noEye(levelLines(V, t, 3))));
    if (isDark) {
      const zone = { ...V, data: V.data.map((v, i) => Math.min(v - t, next - v, (-0.3 - C.data[i]) * 4, -E.data[i] * 4)) };
      out.dark.push(...regionsOf(levelRings(zone, 0, 2)));
      if (level > 2) {
        const n = Math.max(1, Math.round((next - t) / Math.max(0.9, band * 0.16)));
        for (let k = 1; k < n; k++) mica.push(...levelLines(V, t + ((next - t) * k) / n, 3));
      }
    }
    t = next;
  }
  for (const pl of free(noEye(mica))) out.fine.push(...dashes(pl, rng, 5, 1.6));
  if (eyeList.length) {
    const rings = levelRings(E, 0, 1);
    out.veins.push(...rings);
    out.inVeins.push(...rings.map((r) => [r]));
    if (level > 2) for (const e of rings) {
      // Krystallen er ofte delt på langs
      const [mx, my] = centroid(e.slice(0, -1));
      const far2 = e.reduce((m, q) => (Math.hypot(q[0] - mx, q[1] - my) > Math.hypot(m[0] - mx, m[1] - my) ? q : m), e[0]);
      out.fine.push([[mx + (far2[0] - mx) * 0.6, my + (far2[1] - my) * 0.6], [mx - (far2[0] - mx) * 0.5, my - (far2[1] - my) * 0.5]]);
    }
  }
  if (cuts.length) {
    const rings = levelRings(C, 0, 1.5);
    out.inVeins.push(...regionsOf(rings));
    out.veins.push(...levelLines(C, 0, 2));
    if (level > 2 && cuts.some((q) => q.width > 2)) {
      // Krystallene vokser innover fra begge sidene av sprekken
      for (const pl of levelLines(C, 0.25, 4).map((q) => resample(q, 1))) for (let i = 1; i < pl.length - 1; i += 1 + rng.int(0, 3)) {
        const [x, y] = pl[i];
        const g = [valueAt(C, x + 0.5, y) - valueAt(C, x - 0.5, y), valueAt(C, x, y + 0.5) - valueAt(C, x, y - 0.5)];
        const l = Math.hypot(...g) || 1;
        const deep = rng.range(0.4, 1.7);
        const a = rng.range(-0.5, 0.5);
        const [dx, dy] = [(g[0] * Math.cos(a) - g[1] * Math.sin(a)) / l, (g[0] * Math.sin(a) + g[1] * Math.cos(a)) / l];
        if (valueAt(C, x + dx * deep, y + dy * deep) > 0.15) out.fine.push([[x, y], [x + dx * deep, y + dy * deep]]);
      }
    }
  }
  if (level > 3) out.fine.push(...specks(b, Math.max(2, band * 0.4), rng, (x, y) => valueAt(C, x, y) < -0.6 && valueAt(E, x, y) < -0.3));
  return out;
}

/** Små korn, spredt uten å ligge oppå hverandre. */
function specks(b, gap, rng, ok) {
  const out = [];
  const hash = new SpatialHash(gap);
  for (let k = 0, n = Math.round((b.w * b.h) / gap / gap); k < n; k++) {
    const [x, y, a, r] = [rng.range(b.x + 1, b.x + b.w - 1), rng.range(b.y + 1, b.y + b.h - 1), rng.range(0, 3.14), rng.range(0.2, 0.5)];
    if (!ok(x, y) || hash.hasNear(x, y, gap * 0.8)) continue;
    hash.insert(x, y, 0);
    out.push([[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]]);
  }
  return out;
}

/** Marmor: årer som går på skrå over flaten, svinger, tykner og deler seg. size: avstanden mellom årene (mm), width: bredeste åre. */
export function marble(b, { size, width, angle, swirl = 1, level = 3, fantasy = 0, rng, noise }) {
  const out = empty();
  const far = Math.hypot(b.w, b.h) / 2 + size;
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  const warp = dream(fantasy * 2, { rng, noise });
  const near = new SpatialHash(3);
  const off = rng.range(0, 500);
  const around = grow(b, size);
  const inside = (x, y) => x > around.x && y > around.y && x < around.x + around.w && y < around.y + around.h;
  let id = 0;
  const veins = [];
  /** Følger en åre til den når ut av flaten, møter en eldre åre eller tar slutt. */
  const follow = (x, y, dir, long, w, order, from) => {
    const me = ++id;
    const pl = [[x, y]];
    const k = 0.9;
    let been = inside(x, y);
    for (let d = 0; d < long; d += k) {
      const turn = swirl * (0.95 * noise.simplex2(x / size / 1.3 + off, y / size / 1.3) + 0.55 * noise.simplex2(x / size / 0.35, y / size / 0.35 + off + me)) + 0.5 * noise.simplex2(x / 2.6 + me * 5, y / 2.6);
      x += Math.cos(dir + turn) * k;
      y += Math.sin(dir + turn) * k;
      pl.push([x, y]);
      if (inside(x, y)) been = true;
      else if (been) break;
      else continue;
      let hit = null;
      if (d > 4) near.hasNear(x, y, 1.6, (e) => (e.item !== me && (e.item !== from || d > size * 0.5) ? ((hit = [e.x, e.y]), true) : false));
      if (hit) {
        pl.push(hit);
        break;
      }
    }
    for (const q of pl) near.insert(q[0], q[1], me);
    if (pl.length > 6) veins.push({ pl, w, order, ends: !inside(...pl.at(-1)) });
    if (order >= level || pl.length < 12) return;
    // Sideårene går ut til begge sider, tynnere enn åren de kommer fra
    for (let i = rng.int(6, 24); i < pl.length - 6; i += Math.round(size * (order ? 0.8 : 0.62) * rng.range(0.5, 1.5) / k)) {
      const side = rng.bool() ? 1 : -1;
      follow(pl[i][0], pl[i][1], dir + side * rng.range(0.45, 1.05), size * rng.range(0.7, order ? 1.3 : 2.6), w * rng.range(0.2, 0.55), order + 1, me);
    }
  };
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  for (let v = -far + size * rng.range(0.2, 0.8); v < far; v += size * rng.range(0.8, 1.5)) follow(cx - c * far - s * v, cy - s * far + c * v, angle, far * 2.4, width * rng.range(0.45, 1), 0, 0);
  const taken = [];
  for (const { pl, w, order, ends } of veins.sort((p, q) => p.order - q.order)) {
    const line = pl.map(([x, y]) => warp(x, y, 1));
    // Der to årer møtes, ligger den kraftigste øverst
    const under = (list) => (taken.length ? clipToShape(list, taken, 'outside').filter((q) => q.length > 1 && length(q) > 1) : list);
    const seed = rng.range(0, 99);
    const wide = (t) => w * Math.max(0.12, 0.6 + 0.75 * noise.simplex2(seed, (t * pl.length) / 22)) * (ends ? 1 : Math.min(1, (1 - t) * 6)) * (order ? Math.min(1, 0.5 + t * 8) : 1);
    if (w > 0.55 && order < 2) {
      const ring = simplify(ribbon(line, wide).outline, 0.03);
      out.veins.push(...under([ring]));
      out.inVeins.push([ring]);
      taken.push(ring);
    } else (order < 2 ? out.main : out.fine).push(...under([simplify(line, 0.03)]));
    // Skygger som følger årene, svakere og svakere utover
    if (level > 2 && order === 0) for (const d of level > 3 ? [1.3, -1.6, 2.8, -3.4, 4.8] : [1.5, -2.2]) out.fine.push(...under(dashes(shiftLine(smooth(line), Math.sign(d) * (w / 2 + 0.03 * size * Math.abs(d))), rng, 16 / (0.6 + Math.abs(d) * 0.4), 2 + Math.abs(d) * 2.5)));
  }
  return out;
}

const smooth = (pl) => resample(pl, 2.5).map(([x, y], i, a) => {
  const n = a.slice(Math.max(0, i - 2), i + 3);
  return [n.reduce((t, q) => t + q[0], 0) / n.length, n.reduce((t, q) => t + q[1], 0) / n.length];
});

/** Punkter med ulik avstand. radius(): halve avstanden rundt hvert punkt. */
function spread(b, radius, smallest, biggest, rng, tile = false) {
  const hash = new SpatialHash(smallest * 4);
  const list = [];
  const tries = Math.round(((b.w * b.h) / (smallest * smallest)) * 4);
  for (let k = 0; k < tries; k++) {
    // De store kommer først, de små fyller mellomrommene
    const e = { x: rng.range(b.x, b.x + b.w), y: rng.range(b.y, b.y + b.h), ...radius(k / tries) };
    if (hash.hasNear(e.x, e.y, biggest * 2, (o) => Math.hypot(o.item.x - e.x, o.item.y - e.y) < o.item.r + e.r)) continue;
    list.push(e);
    // I en flis tar punktet også plass på den motsatte siden
    for (const [x, y] of tile ? aroundTile([[e.x, e.y]], b) : [[e.x, e.y]]) hash.insert(x, y, { ...e, x, y });
  }
  return list;
}

/** Feltene rundt punktene. I en flis er naboene over skjøten med, og bare flisens egne felt kommer tilbake. */
function cellsOf(b, outer, pts, steps, tile) {
  if (!tile) return pointCells(frame(outer), pts, steps);
  return tileCells(b, pts, steps);
}

const grow = (b, m) => ({ x: b.x - m, y: b.y - m, w: b.w + m * 2, h: b.h + m * 2 });
const wobble = (ring, noise, amp, size) => {
  const pl = resample(ring, Math.max(0.35, size * 0.12)).map(([x, y]) => [x + amp * noise.simplex2(x / size, y / size), y + amp * noise.simplex2(y / size + 50, x / size)]);
  pl[pl.length - 1] = [...pl[0]];
  return simplify(pl, 0.02);
};

/** Granitt: store lyse feltspatkorn, mørke flak av glimmer, og kvarts i mellomrommene. */
export function granite(b, { size, dark = 0.2, uneven = 1, level = 3, fantasy = 0, tile = false, rng, noise }) {
  const out = empty();
  const outer = tile ? b : grow(b, size * 1.5);
  const share = (t) => (t < 0.12 && uneven > 0 ? { r: size * (0.45 + 0.55 * uneven * rng.random()), kind: 'feldspar' } : { r: size * rng.range(0.18, 0.4), kind: rng.random() < dark ? 'mica' : rng.random() < 0.5 ? 'feldspar' : 'quartz' });
  const pts = spread(outer, share, size * 0.18, size, rng, tile);
  const cells = cellsOf(b, outer, pts.map((e) => [e.x, e.y]), 0, tile);
  const kindOf = tile ? pts.map((e) => e.kind) : keyed(pts, cells);
  cells.forEach((poly, i) => {
    const kind = kindOf[i];
    if (kind === 'quartz' && level < 4) return;
    const body = inset(poly, size * (kind === 'mica' ? 0.03 : 0.05) + 0.12);
    if (body.length < 3) return;
    const ring = wobble(closed(roundRing(body, size * 0.05, { minTurnDeg: 20 })), noise, size * 0.035, size * 0.45);
    if (ring.length < 4) return;
    const [mx, my] = centroid(body);
    const far = body.reduce((m, q) => Math.max(m, Math.hypot(q[0] - mx, q[1] - my)), 0);
    if (kind === 'quartz') {
      if (rng.bool(0.5)) out.fine.push(...clipToShape([bow(mx, my, far, rng.range(0, 3.1), rng)], [ring]));
      return;
    }
    if (kind === 'mica') {
      out.veins.push(ring);
      out.dark.push([ring]);
      // Glimmer ligger i tynne blad
      if (level > 2) out.fine.push(...stripes(ring, mx, my, far, rng.range(0, 3.1), Math.max(0.45, size * 0.1)));
    } else {
      out.main.push(ring);
      out.light.push([ring]);
      if (fantasy > 0 && rng.random() < 0.2 + fantasy * 0.8) for (let k = 1; k <= Math.round(fantasy * 9); k++) {
        const q = inset(body, k * Math.max(0.9, size * 0.11));
        if (q.length < 3) break;
        out.fine.push(simplify(closed(roundRing(q, k * 0.8, { minTurnDeg: 10 })), 0.02));
      }
      else if (level > 2 && rng.bool(0.55)) {
        const a = rng.range(0, 3.1);
        out.fine.push(...clipToShape([[[mx - Math.cos(a) * far * 0.7, my - Math.sin(a) * far * 0.7], [mx + Math.cos(a) * far * 0.7, my + Math.sin(a) * far * 0.7]]], [ring]));
      }
    }
  });
  return out;
}

/** Hvilket punkt hvert felt hører til: punktet som ligger inni feltet. */
function keyed(pts, cells) {
  const hash = new SpatialHash(5);
  pts.forEach((e) => hash.insert(e.x, e.y, e));
  return cells.map((poly) => {
    const [cx, cy] = centroid(poly);
    let best = null;
    let d = Infinity;
    for (let r = 5; !best && r < 400; r *= 2) hash.hasNear(cx, cy, r, ({ item }) => {
      const q = Math.hypot(item.x - cx, item.y - cy);
      if (q < d) [best, d] = [item, q];
      return false;
    });
    return best?.kind;
  });
}

function bow(x, y, r, a, rng) {
  const k = rng.range(-0.5, 0.5);
  return Array.from({ length: 9 }, (_, i) => {
    const t = (i / 8 - 0.5) * r * 1.3;
    const v = k * r * ((i / 8 - 0.5) ** 2) * 2;
    return [x + Math.cos(a) * t - Math.sin(a) * v, y + Math.sin(a) * t + Math.cos(a) * v];
  });
}

const stripes = (ring, x, y, r, a, gap) => {
  const list = [];
  for (let v = -r + gap; v < r; v += gap) list.push([[x + Math.cos(a) * -r - Math.sin(a) * v, y + Math.sin(a) * -r + Math.cos(a) * v], [x + Math.cos(a) * r - Math.sin(a) * v, y + Math.sin(a) * r + Math.cos(a) * v]]);
  return clipToShape(list, [ring]);
};

/** Rullestein: runde steiner i ulik størrelse, hver med sitt eget mønster av bånd, årer eller korn. */
export function pebbles(b, { size, uneven = 1, marked = 0.6, level = 3, fantasy = 0, tile = false, rng, noise }) {
  const out = empty();
  const outer = tile ? b : grow(b, size * 1.6);
  const pts = spread(outer, (t) => ({ r: size * 0.5 * (1 + uneven * (t < 0.03 ? 0.7 : t < 0.3 ? 0.1 : -0.45 * rng.random())) }), size * (0.5 - 0.22 * Math.min(1, uneven)), size, rng, tile);
  for (const poly of cellsOf(b, outer, pts.map((e) => [e.x, e.y]), 1, tile)) {
    const body = inset(poly, size * 0.035 + 0.15);
    if (body.length < 3) continue;
    const [mx, my] = centroid(body);
    const far = body.reduce((m, q) => Math.max(m, Math.hypot(q[0] - mx, q[1] - my)), 0);
    const ring = wobble(closed(roundRing(body, far, { minTurnDeg: 6 })), noise, far * 0.03, far * 0.9);
    if (ring.length < 4 || far < size * 0.12) continue;
    out.main.push(ring);
    const kind = rng.random() < marked ? rng.pick(['bands', 'bands', 'vein', 'cross', 'grain']) : 'plain';
    const a = rng.range(0, Math.PI);
    if (fantasy > 0 && rng.random() < fantasy) {
      for (let k = 1; k < 5 + fantasy * 16; k++) {
        const q = inset(body, k * Math.max(0.9, size * 0.05));
        if (q.length < 3) break;
        out.fine.push(simplify(closed(roundRing(q, far * 0.7, { minTurnDeg: 6 })), 0.02));
      }
      out.light.push([ring]);
      continue;
    }
    (kind === 'plain' ? out.light : out.dark).push([ring]);
    if (level === 1) continue;
    const arc = (v, bend, f = 1) => Array.from({ length: 21 }, (_, i) => {
      const t = (i / 20 - 0.5) * far * 2.2;
      const w = v + bend * (t / far) ** 2 * far * 0.3 + noise.simplex2(t / far + mx, v / far + my) * far * 0.07 * f;
      return [mx + Math.cos(a) * t - Math.sin(a) * w, my + Math.sin(a) * t + Math.cos(a) * w];
    });
    const bend = rng.range(-1, 1);
    if (kind === 'bands') {
      const lines = [];
      for (let v = -far * 0.95; v < far; v += far * rng.range(0.09, 0.4)) lines.push(arc(v, bend));
      out.fine.push(...clipToShape(lines, [ring]));
    } else if (kind === 'vein' || kind === 'cross') {
      for (let k = 0; k < (kind === 'cross' ? 2 : 1); k++) {
        const mid = arc(rng.range(-0.35, 0.35) * far, bend * (k ? -1 : 1), 1.4).map(([x, y]) => (k ? [mx - (y - my), my + (x - mx)] : [x, y]));
        const w = far * rng.range(0.05, 0.16);
        out.veins.push(...clipToShape(w > 0.45 ? [-w / 2, w / 2].map((d) => shiftLine(mid, d)) : [mid], [ring]));
      }
    } else if (kind === 'grain' && level > 2) {
      out.fine.push(...clipToShape(specks({ x: mx - far, y: my - far, w: far * 2, h: far * 2 }, Math.max(1.1, size * 0.09), rng, () => true), [inset(body, far * 0.12).length > 2 ? closed(roundRing(inset(body, far * 0.12), far * 0.7, { minTurnDeg: 6 })) : ring]));
    }
    if (level > 3) {
      // Skyggen under steinen
      const low = inset(body, size * 0.05);
      if (low.length > 2) out.fine.push(...clipToShape([closed(roundRing(low, far * 0.72, { minTurnDeg: 6 }))], [[[mx - far * 0.4, my + far * 0.25], [mx + far * 2, my - far * 0.3], [mx + far * 2, my + far * 2], [mx - far * 0.4, my + far * 2], [mx - far * 0.4, my + far * 0.25]]]));
    }
  }
  return out;
}

const shiftLine = (pl, d) => pl.map(([x, y], i) => {
  const [p, q] = [pl[Math.max(0, i - 1)], pl[Math.min(pl.length - 1, i + 1)]];
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  return [x - ((q[1] - p[1]) / l) * d, y + ((q[0] - p[0]) / l) * d];
});
