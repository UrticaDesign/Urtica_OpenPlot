// core/lichens.js
// Lav på stein: kartlav med små ruter og svart kant, ringlav med fliker i ringer utenfor hverandre, og bladlav med
// runde fliker og skåler. Fakta: se «Kreditering». Størrelser og antall er anslag, ikke målinger. DOM-fri.

import { centroid, closed, inset } from './convex.js';
import { pointCells } from './crackNet.js';
import { resample, simplify } from './polyline.js';
import { roundRing } from './shapes.js';
import { SpatialHash } from './spatialHash.js';
import { cutAway } from './woodDetails.js';

const TAU = Math.PI * 2;
export const LICHENS = ['map', 'rings', 'leafy'];
const disc = (x, y, r, n = 28) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
const loop = (x, y, r) => closed(disc(x, y, r, Math.max(10, Math.min(48, Math.round(r * 9)))));

/** Hvor lavene sitter. De store kommer først, og de små fyller plassen mellom dem. touching: får de vokse sammen? */
export function lichenSpots(b, { size, cover, uneven = 0.6, touching, rng }) {
  const list = [];
  const hash = new SpatialHash(size);
  const tries = 900;
  // Høy dekning: lavene står så tett at de møtes
  const air = touching ? 1.55 - 1.05 * cover : 1.06 + (1 - cover) * 0.8;
  for (let k = 0; k < tries; k++) {
    const r = size * Math.max(0.16, 1 - uneven * 1.3 * (k / tries) ** 0.45 * rng.range(0.7, 1.1));
    const [x, y] = [rng.range(b.x, b.x + b.w), rng.range(b.y, b.y + b.h)];
    if (hash.hasNear(x, y, size * 3.4, ({ item }) => Math.hypot(item.x - x, item.y - y) < (item.r + r) * air)) continue;
    const e = { x, y, r };
    hash.insert(x, y, e);
    list.push(e);
  }
  return list;
}

/**
 * Lavene på flaten b.
 * @param {object} o  kind (map/rings/leafy/mixed), size (radius på de største, mm), cover 0–1, areole (rutene, mm),
 *   edge (bredden på den svarte kanten, mm), fruits 0–1, lobe (bredden på flikene, mm), level 1–4, fantasy 0–1, rng, noise
 * @returns {{ main, parts, dark, fine: polylines, cells: lukkede former til fyll }}
 */
export function lichens(b, o) {
  const { kind, size, cover, uneven, rng } = o;
  const out = { main: [], parts: [], dark: [], fine: [], cells: [] };
  const spots = lichenSpots(b, { size, cover, uneven, touching: kind === 'map', rng });
  const kinds = spots.map((_, i) => (kind === 'mixed' ? LICHENS[(i + (o.shift ?? 0)) % 3] : kind));
  if (kind === 'map') {
    // Naboer som møtes, får en felles svart kant. Resten av lavet vokser i en rund flekk.
    const pad = size * 2;
    const frame = [[b.x - pad, b.y - pad], [b.x + b.w + pad, b.y - pad], [b.x + b.w + pad, b.y + b.h + pad], [b.x - pad, b.y + b.h + pad]];
    const all = pointCells(frame, spots.map((s) => [s.x, s.y]));
    spots.forEach((s, i) => mapPatch(out, all[i], s, o));
  } else spots.forEach((s, i) => {
    if (kinds[i] === 'map') mapPatch(out, null, s, o);
    else rosette(out, s, kinds[i], o);
  });
  return out;
}

/** En flekk med kartlav: ruter inni, svart kant rundt og svarte frukter mellom rutene. */
function mapPatch(out, cell, s, { size, areole, edge, fruits, level, fantasy, rng, noise }) {
  // Alt i nærheten forskyves likt, så ujevne kanter følger hverandre
  const amp = size * (0.055 + fantasy * 0.13);
  const scale = size * (0.4 + fantasy * 0.25);
  const bend = ([x, y]) => [x + amp * (noise.simplex2(x / scale, y / scale) + 0.13 * noise.simplex2(x / scale / 0.3, y / scale / 0.3 + 9)), y + amp * (noise.simplex2(x / scale + 40, y / scale - 17) + 0.13 * noise.simplex2(x / scale / 0.3 - 21, y / scale / 0.3))];
  let poly = disc(s.x, s.y, s.r * 1.12);
  if (cell) poly = clipConvex(cell, poly);
  if (poly.length < 3) return;
  const ring = (q, r, step = 0.8) => {
    const pl = simplify(resample(closed(roundRing(q, r, { minTurnDeg: 10 })), step).map(bend), 0.025);
    pl[pl.length - 1] = [...pl[0]];
    return pl;
  };
  const soft = Math.min(s.r * 0.3, 6);
  out.main.push(ring(poly, soft));
  // Den svarte kanten er streker så tett at de flyter sammen
  const body = inset(poly, edge / 2);
  if (edge > 0.2 && level > 1) for (let d = 0.35; d <= edge / 2 + 0.01; d += 0.35) {
    const q = inset(poly, d);
    if (q.length > 2) out.dark.push(ring(q, soft));
  }
  if (body.length < 3) return;
  out.cells.push(ring(body, soft));
  if (level < 2) return;
  if (fantasy > 0 && rng.random() < fantasy * 0.8) {
    // Fantasi: vekstringer i stedet for ruter
    for (let k = 1; k < 60; k++) {
      const q = inset(body, k * Math.max(1, areole * 0.45));
      if (q.length < 3) break;
      out.parts.push(ring(q, soft + k * areole * 0.4));
    }
    return;
  }
  const gap = areole * (level === 2 ? 1.9 : 1);
  const xs = body.map((q) => q[0]);
  const ys = body.map((q) => q[1]);
  const pts = [];
  let row = 0;
  for (let y = Math.min(...ys) + gap * 0.4; y < Math.max(...ys); y += gap * 0.86) {
    row++;
    for (let x = Math.min(...xs) + gap * (row % 2 ? 0.25 : 0.75); x < Math.max(...xs); x += gap) {
      const q = [x + rng.range(-0.34, 0.34) * gap, y + rng.range(-0.34, 0.34) * gap];
      if (insideConvex(body, q)) pts.push(q);
    }
  }
  for (const c of pointCells(body, pts)) {
    const [cx, cy] = centroid(c);
    const q = inset(c, gap * 0.05 + 0.08);
    if (q.length < 3) continue;
    const r = Math.max(...q.map((v) => Math.hypot(v[0] - cx, v[1] - cy)));
    if (r < gap * 0.22) continue;
    if (rng.random() < fruits * 0.35) {
      // Fruktene er små, svarte skiver
      const m = bend([cx, cy]);
      for (let k = r * 0.62; k > 0.15; k -= level > 3 ? 0.35 : 0.7) out.dark.push(loop(m[0], m[1], k));
      continue;
    }
    out.parts.push(ring(q, gap * 0.16, Math.max(0.5, gap * 0.16)));
    if (level > 3 && rng.bool(0.5)) for (let k = 0; k < 3; k++) {
      const [x, y] = bend([cx + rng.range(-0.3, 0.3) * r, cy + rng.range(-0.3, 0.3) * r]);
      out.fine.push([[x, y], [x + 0.35, y + 0.1]]);
    }
  }
}

/** Fliker i ringer. Bladlav er dekket helt inn med skåler i midten; i ringlav er det bart mellom ringene. */
function rosette(out, s, kind, { lobe, fruits, level, fantasy, rng, noise }) {
  const wide = Math.max(1.2, lobe * (level === 1 ? 1.8 : 1));
  const salt = rng.range(0, 500);
  // Lavet er litt skjevt og bulkete. Med fantasi virvler flikene rundt midten.
  const bent = ([x, y]) => {
    const [u, v] = [x - s.x, y - s.y];
    const turn = fantasy * 2.4 * Math.max(0, 1 - Math.hypot(u, v) / s.r) + 0.05 * noise.simplex2(x / s.r + salt, y / s.r);
    const m = s.r * (0.045 + fantasy * 0.05);
    return [s.x + u * Math.cos(turn) - v * Math.sin(turn) + m * noise.simplex2((x / s.r) * 2.2 + salt, (y / s.r) * 2.2), s.y + u * Math.sin(turn) + v * Math.cos(turn) + m * noise.simplex2((x / s.r) * 2.2, (y / s.r) * 2.2 + salt)];
  };
  const edge = (a) => 1 + 0.07 * noise.simplex2(Math.cos(a) * 1.6 + salt, Math.sin(a) * 1.6);
  const rows = [];
  if (kind === 'leafy') for (let r = s.r; r > wide * 1.3; r -= wide * 1.15) rows.push(r);
  else for (let r = s.r; r > s.r * 0.14; r -= wide * 3.5 + s.r * 0.08) rows.push(r, Math.max(wide, r - wide * 1.2)); // to rader i hver ring
  const kept = [];
  rows.forEach((r, k) => {
    const n = Math.max(5, Math.round((TAU * r) / wide));
    const turn = rng.range(0, 1);
    const long = wide * (kind === 'leafy' ? 2.3 : 1.9);
    const cuts = Array.from({ length: n }, (_, i) => ((i + turn + rng.range(-0.34, 0.34)) / n) * TAU);
    for (let i = 0; i < n; i++) {
      const [a0, a1] = [cuts[i], i < n - 1 ? cuts[i + 1] : cuts[0] + TAU];
      const am = (a0 + a1) / 2;
      // Indre ringer er slitt og mangler biter
      if (kind === 'rings' && noise.simplex2(Math.cos(am) * 1.7 + salt + (k >> 1) * 5, Math.sin(am) * 1.7) > 0.62 - (k >> 1) * 0.17) continue;
      const top = r * edge(am) + wide * rng.range(-0.45, 0.3);
      const low = Math.max(0.3, top - long);
      if (top < wide * 0.8) continue;
      const skew = rng.range(-0.2, 0.2) * (a1 - a0);
      const at = (a, q) => bent([s.x + Math.cos(a) * q, s.y + Math.sin(a) * q]);
      const w = a1 - a0;
      // Fliken er bredest ytterst og delt i to lepper når den er stor nok
      const split = level > 1 && rng.bool(0.45);
      const tip = split
        ? [at(a0 + skew, top * 0.985), at(am - w * 0.22 + skew, top + wide * 0.12), at(am + skew, top - wide * 0.3), at(am + w * 0.22 + skew, top + wide * 0.12), at(a1 + skew, top * 0.985)]
        : [at(a0 + skew, top - wide * 0.1), at(am + skew, top + wide * 0.1), at(a1 + skew, top - wide * 0.1)];
      const pts = [at(a0 + w * 0.16, low), at(a0 + w * 0.04 + skew * 0.5, (low + top * 2) / 3), ...tip, at(a1 - w * 0.04 + skew * 0.5, (low + top * 2) / 3), at(a1 - w * 0.16, low)];
      kept.push({ row: k, ring: closed(roundRing(pts, wide * 0.42, { minTurnDeg: 12 })), mid: [at(am, low), at(am + skew * 0.5, (low + top) / 2), at(am + skew, top - wide * (split ? 0.45 : 0.2))] });
    }
  });
  // De indre flikene ligger oppå de ytre, som takstein lagt innenfra
  const cup = [];
  if (kind === 'leafy' && fruits > 0) {
    const n = Math.round(fruits * 26 * Math.min(1.6, s.r / 28));
    for (let k = 0; k < n * 6 && cup.length < n; k++) {
      const [a, d, r] = [rng.range(0, TAU), Math.sqrt(rng.random()) * s.r * 0.6, wide * rng.range(0.22, 0.62)];
      const [x, y] = [s.x + Math.cos(a) * d, s.y + Math.sin(a) * d];
      if (cup.every((c) => Math.hypot(c.x - x, c.y - y) > c.r + r + 0.4)) cup.push({ x, y, r, ring: loop(x, y, r) });
    }
  }
  const last = rows.length - 1;
  for (const q of kept) {
    const near = kept.filter((v) => v.row === q.row + 1 && Math.hypot(v.mid[1][0] - q.mid[1][0], v.mid[1][1] - q.mid[1][1]) < wide * 4);
    const holes = [...near, ...cup.filter((c) => Math.hypot(c.x - q.mid[1][0], c.y - q.mid[1][1]) < wide * 3)];
    // Naboen i samme rad dekker kanten
    const lines = cutAway([q.ring], holes, wide * 0.12);
    if (q.row === 0) out.main.push(...lines);
    else if (level > 1) out.parts.push(...lines);
    if (level < 2) continue;
    out.cells.push(q.ring);
    if (level > 2 && (q.row < last || kind === 'rings')) out.fine.push(...cutAway([simplify(resample(q.mid, 0.6), 0.02)], holes, wide * 0.25));
    if (level > 3) {
      const [x, y] = q.mid[1];
      for (let k = 0; k < 4; k++) {
        const [u, v] = [x + rng.range(-0.3, 0.3) * wide, y + rng.range(-0.3, 0.3) * wide];
        out.fine.push(...cutAway([[[u, v], [u + 0.35, v + 0.1]]], holes));
      }
    }
  }
  if (level > 1) for (const c of cup) {
    out.dark.push(c.ring);
    if (c.r > 0.7) out.dark.push(loop(c.x, c.y, c.r * 0.68));
  }
}

const insideConvex = (poly, [x, y]) => {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [p, q] = [poly[i], poly[(i + 1) % poly.length]];
    const c = (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    if (Math.abs(c) < 1e-9) continue;
    if (sign && Math.sign(c) !== sign) return false;
    sign = Math.sign(c);
  }
  return true;
};

/** Det som er felles for to konvekse former (Sutherland–Hodgman). */
function clipConvex(poly, by) {
  let out = poly;
  const s = by.reduce((m, p, i) => m + p[0] * by[(i + 1) % by.length][1] - by[(i + 1) % by.length][0] * p[1], 0) > 0 ? 1 : -1;
  for (let i = 0; i < by.length && out.length > 2; i++) {
    const [a, c] = [by[i], by[(i + 1) % by.length]];
    const side = (p) => s * ((c[0] - a[0]) * (p[1] - a[1]) - (c[1] - a[1]) * (p[0] - a[0]));
    const next = [];
    out.forEach((p, k) => {
      const q = out[(k + 1) % out.length];
      const [u, v] = [side(p), side(q)];
      if (u >= 0) next.push(p);
      if (u >= 0 !== v >= 0) next.push([p[0] + ((q[0] - p[0]) * u) / (u - v), p[1] + ((q[1] - p[1]) * u) / (u - v)]);
    });
    out = next;
  }
  return out.length > 2 ? out : [];
}
