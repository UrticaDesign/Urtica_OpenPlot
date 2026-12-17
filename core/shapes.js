// core/shapes.js
// Former som avgrenser et mønster mot bakgrunnen: sirkel, hjerte, stjerne, blomst ...
// shapeRings() lager formen som en eller flere ringer (polygoner) i mm, og
// clipToShape() klipper polylinjer slik at bare delen inne i (eller utenfor) formen blir igjen.
// Hull håndteres med partallsregelen (even-odd), så en ring er to sirkler.
// DOM-fri; brukes av core/pipeline.js.

import { createRng, hashSeed } from './prng.js';
import { createNoise } from './noise.js';

export const SHAPES = ['none', 'circle', 'ellipse', 'roundedRect', 'squircle', 'triangle', 'diamond', 'polygon', 'star', 'heart', 'drop', 'flower', 'arch', 'crescent', 'ring', 'cross', 'blob', 'custom'];
export const SHAPE_LABELS = {
  none: 'Ingen (hele tegneområdet)',
  circle: 'Sirkel',
  ellipse: 'Oval',
  roundedRect: 'Avrundet rektangel',
  squircle: 'Myk firkant (superellipse)',
  triangle: 'Trekant',
  diamond: 'Rombe',
  polygon: 'Mangekant (velg antall hjørner)',
  star: 'Stjerne',
  heart: 'Hjerte',
  drop: 'Dråpe',
  flower: 'Blomst / rosett',
  arch: 'Bue (portal)',
  crescent: 'Månesigd',
  ring: 'Ring (med hull)',
  cross: 'Kors / pluss',
  blob: 'Organisk klatt (følger seed)',
  custom: 'Egen form (last opp SVG eller bilde)',
};

const TAU = Math.PI * 2;
const N = 360; // punkter rundt runde former

function circlePts(cx, cy, rx, ry, n = N, a0 = 0, a1 = TAU) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

function regular(n, inner = 1, rot = -Math.PI / 2) {
  const out = [];
  const k = inner < 1 ? n * 2 : n;
  for (let i = 0; i < k; i++) {
    const r = inner < 1 && i % 2 ? inner : 1;
    const a = rot + (TAU * i) / k;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Enhetsform (omtrent innenfor [-1, 1]) som en liste ringer. y peker nedover. */
function unitShape(type, o, seed) {
  const pts = Math.max(3, Math.round(o.shapePoints ?? 5));
  const inner = Math.max(0.05, Math.min(0.95, o.shapeInnerRatio ?? 0.5));
  switch (type) {
    case 'circle':
    case 'ellipse':
      return [circlePts(0, 0, 1, 1)];
    case 'roundedRect': {
      const r = Math.max(0.01, inner * 0.9);
      const out = [];
      const corners = [[1 - r, 1 - r, 0], [-1 + r, 1 - r, 0.25], [-1 + r, -1 + r, 0.5], [1 - r, -1 + r, 0.75]];
      for (const [cx, cy, q] of corners) out.push(...circlePts(cx, cy, r, r, 40, q * TAU, q * TAU + TAU / 4), [cx + Math.cos(q * TAU + TAU / 4) * r, cy + Math.sin(q * TAU + TAU / 4) * r]);
      return [out];
    }
    case 'squircle': {
      const e = 2 + (1 - inner) * 8; // høyere eksponent = mer firkantet
      const out = [];
      for (let i = 0; i < N; i++) {
        const a = (TAU * i) / N;
        const c = Math.cos(a), s = Math.sin(a);
        out.push([Math.sign(c) * Math.abs(c) ** (2 / e), Math.sign(s) * Math.abs(s) ** (2 / e)]);
      }
      return [out];
    }
    case 'triangle':
      return [regular(3)];
    case 'diamond':
      return [[[0, -1], [0.72, 0], [0, 1], [-0.72, 0]]];
    case 'polygon':
      return [regular(pts)];
    case 'star':
      return [regular(pts, inner)];
    case 'heart': {
      const out = [];
      for (let i = 0; i < N; i++) {
        const t = (TAU * i) / N;
        const x = 16 * Math.sin(t) ** 3;
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        out.push([x / 17, -y / 17]);
      }
      return [out];
    }
    case 'drop': {
      // Dråpe med spissen opp
      const m = 1 + inner * 3;
      const out = [];
      for (let i = 0; i < N; i++) {
        const t = (TAU * i) / N;
        out.push([Math.sin(t) * Math.sin(t / 2) ** m, -Math.cos(t)]);
      }
      return [out];
    }
    case 'flower': {
      const out = [];
      for (let i = 0; i < N * 2; i++) {
        const a = (TAU * i) / (N * 2) - Math.PI / 2;
        const r = inner + (1 - inner) * Math.abs(Math.cos((pts * (a + Math.PI / 2)) / 2));
        out.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return [out];
    }
    case 'arch': {
      // Portal: halvsirkel oppå et rektangel, bredde 1.2, høyde 2
      const w = 0.6;
      const out = [[w, 1], [-w, 1]];
      const cy = -1 + w;
      for (let i = 0; i <= 90; i++) {
        const a = Math.PI + (Math.PI * i) / 90;
        out.push([Math.cos(a) * w, cy + Math.sin(a) * w]);
      }
      return [out];
    }
    case 'crescent': {
      // To like store sirkler; den indre er forskjøvet mot høyre
      const d = 0.15 + (1 - inner) * 1.2;
      const yi = Math.sqrt(Math.max(0, 1 - (d * d) / 4));
      const aTop = Math.atan2(yi, d / 2);
      const out = [];
      // ytre bue fra øverste skjæringspunkt, rundt venstre side, til nederste
      for (let i = 0; i <= 200; i++) {
        const a = -aTop - ((TAU - 2 * aTop) * i) / 200;
        out.push([Math.cos(a), Math.sin(a)]);
      }
      // indre bue tilbake (sirkel med sentrum i (d, 0))
      const bTop = Math.atan2(yi, d / 2 - d);
      for (let i = 1; i < 200; i++) {
        const a = bTop + ((TAU - 2 * bTop) * i) / 200;
        out.push([d + Math.cos(a), Math.sin(a)]);
      }
      return [out];
    }
    case 'ring':
      return [circlePts(0, 0, 1, 1), circlePts(0, 0, inner, inner)];
    case 'cross': {
      const t = Math.max(0.08, inner * 0.8);
      return [[[t, -1], [t, -t], [1, -t], [1, t], [t, t], [t, 1], [-t, 1], [-t, t], [-1, t], [-1, -t], [-t, -t], [-t, -1]]];
    }
    case 'blob': {
      const rng = createRng(hashSeed(seed, 31337));
      const noise = createNoise(hashSeed(seed, 31338));
      const ox = rng.range(0, 100), oy = rng.range(0, 100);
      const amt = 0.15 + (1 - inner) * 0.5;
      const out = [];
      for (let i = 0; i < N; i++) {
        const a = (TAU * i) / N;
        const r = 1 + amt * noise.fbm2(ox + Math.cos(a) * 1.3, oy + Math.sin(a) * 1.3, { octaves: 3 });
        out.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return [out];
    }
    case 'custom': {
      const r = o.customShape?.rings;
      return Array.isArray(r) && r.length ? r : null;
    }
    default:
      return null;
  }
}

/**
 * Formen i mm innenfor tegneområdet b.
 * @param {object} g  globale innstillinger (shapeType, shapeSizePct, shapeOffsetXPct, shapeOffsetYPct,
 *                    shapeRotationDeg, shapePoints, shapeInnerRatio, shapeStretch)
 * @param {number} grow  mm som formen vokser (negativ = krymper), brukes for luft mot kanten
 * @returns {Array<Array<[number,number]>>|null}
 */
export function shapeRings(g, b, seed = 1, grow = 0) {
  const type = g.shapeType || 'none';
  if (type === 'none') return null;
  const unit = unitShape(type, g, seed);
  if (!unit) return null;
  const rot = ((g.shapeRotationDeg ?? 0) * Math.PI) / 180;
  const c = Math.cos(rot), s = Math.sin(rot);
  const rotated = unit.map((r) => r.map(([x, y]) => [x * c - y * s, x * s + y * c]));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of type === 'custom' || type === 'ring' ? rotated.flat() : rotated[0]) {
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
  }
  const uw = x1 - x0 || 1, uh = y1 - y0 || 1;
  const size = Math.max(0.05, (g.shapeSizePct ?? 90) / 100);
  const stretch = g.shapeStretch || type === 'ellipse';
  let sx = (b.w * size) / uw, sy = (b.h * size) / uh;
  if (!stretch) sx = sy = Math.min(sx, sy);
  // Vekst i mm: skaler rundt midten slik at kanten flytter seg omtrent «grow» mm
  if (grow) {
    const hw = (uw * sx) / 2, hh = (uh * sy) / 2;
    sx *= Math.max(0.01, (hw + grow) / hw);
    sy *= Math.max(0.01, (hh + grow) / hh);
  }
  const cx = b.x + b.w / 2 + ((g.shapeOffsetXPct ?? 0) / 100) * b.w;
  const cy = b.y + b.h / 2 + ((g.shapeOffsetYPct ?? 0) / 100) * b.h;
  const ux = (x0 + x1) / 2, uy = (y0 + y1) / 2;
  return rotated.map((r) => r.map(([x, y]) => [cx + (x - ux) * sx, cy + (y - uy) * sy]));
}

/** Omriss av formen som lukkede polylinjer. */
export function shapeOutline(rings) {
  return rings.map((r) => [...r, r[0]]);
}

// ---------------------------------------------------------------- klipping

function buildEdgeIndex(rings) {
  const edges = [];
  for (const r of rings) for (let i = 0; i < r.length; i++) edges.push([r[i], r[(i + 1) % r.length]]);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [a] of edges) {
    x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]);
    y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]);
  }
  const G = 48;
  const cw = (x1 - x0) / G || 1, ch = (y1 - y0) / G || 1;
  const cells = Array.from({ length: G * G }, () => []);
  const rows = Array.from({ length: G }, () => []); // kanter per rad, for punkt-i-polygon
  edges.forEach(([a, b], k) => {
    const ci0 = Math.max(0, Math.min(G - 1, Math.floor((Math.min(a[0], b[0]) - x0) / cw)));
    const ci1 = Math.max(0, Math.min(G - 1, Math.floor((Math.max(a[0], b[0]) - x0) / cw)));
    const cj0 = Math.max(0, Math.min(G - 1, Math.floor((Math.min(a[1], b[1]) - y0) / ch)));
    const cj1 = Math.max(0, Math.min(G - 1, Math.floor((Math.max(a[1], b[1]) - y0) / ch)));
    for (let j = cj0; j <= cj1; j++) {
      rows[j].push(k);
      for (let i = ci0; i <= ci1; i++) cells[j * G + i].push(k);
    }
  });
  return { edges, x0, y0, x1, y1, cw, ch, G, cells, rows };
}

function inside(idx, x, y) {
  if (x < idx.x0 || x > idx.x1 || y < idx.y0 || y > idx.y1) return false;
  const j = Math.max(0, Math.min(idx.G - 1, Math.floor((y - idx.y0) / idx.ch)));
  let c = false;
  for (const k of idx.rows[j]) {
    const [a, b] = idx.edges[k];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

// Alle t i (0, 1) der segmentet p–q krysser en kant
function crossings(idx, p, q) {
  const minx = Math.min(p[0], q[0]), maxx = Math.max(p[0], q[0]);
  const miny = Math.min(p[1], q[1]), maxy = Math.max(p[1], q[1]);
  if (maxx < idx.x0 || minx > idx.x1 || maxy < idx.y0 || miny > idx.y1) return [];
  const { G, cw, ch } = idx;
  const i0 = Math.max(0, Math.floor((minx - idx.x0) / cw)), i1 = Math.min(G - 1, Math.floor((maxx - idx.x0) / cw));
  const j0 = Math.max(0, Math.floor((miny - idx.y0) / ch)), j1 = Math.min(G - 1, Math.floor((maxy - idx.y0) / ch));
  const seen = new Set();
  const ts = [];
  const rx = q[0] - p[0], ry = q[1] - p[1];
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++)
      for (const k of idx.cells[j * G + i]) {
        if (seen.has(k)) continue;
        seen.add(k);
        const [a, b] = idx.edges[k];
        const sx = b[0] - a[0], sy = b[1] - a[1];
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((a[0] - p[0]) * sy - (a[1] - p[1]) * sx) / den;
        const u = ((a[0] - p[0]) * ry - (a[1] - p[1]) * rx) / den;
        if (t > 1e-9 && t < 1 - 1e-9 && u >= 0 && u < 1) ts.push(t);
      }
  return ts.sort((m, n) => m - n);
}

/**
 * Klipper polylinjer mot formen. keep = 'inside' | 'outside'.
 * Returnerer nye polylinjer (minst to punkter hver).
 */
export function clipToShape(polylines, rings, keep = 'inside') {
  if (!rings || !rings.length) return polylines;
  const idx = buildEdgeIndex(rings);
  const want = keep !== 'outside';
  const out = [];
  for (const pl of polylines) {
    if (!pl || pl.length < 2) continue;
    let cur = null;
    const flush = () => {
      if (cur && cur.length >= 2) out.push(cur);
      cur = null;
    };
    for (let s = 0; s + 1 < pl.length; s++) {
      const p = pl[s], q = pl[s + 1];
      const ts = crossings(idx, p, q);
      const cuts = [0, ...ts, 1];
      for (let k = 0; k + 1 < cuts.length; k++) {
        const ta = cuts[k], tb = cuts[k + 1];
        const tm = (ta + tb) / 2;
        const isIn = inside(idx, p[0] + (q[0] - p[0]) * tm, p[1] + (q[1] - p[1]) * tm);
        const a = [p[0] + (q[0] - p[0]) * ta, p[1] + (q[1] - p[1]) * ta];
        const b = [p[0] + (q[0] - p[0]) * tb, p[1] + (q[1] - p[1]) * tb];
        if (isIn === want) {
          if (!cur) cur = [a];
          cur.push(b);
        } else flush();
      }
    }
    flush();
  }
  return out;
}
