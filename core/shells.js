// core/shells.js
// Skjell og sneglehus, regnet ut i rommet. Sneglehus følger Raups modell: åpningen vokser, dreier rundt aksen og
// flytter seg nedover, like mange ganger for hver omgang. Muslinger vokser langs kanten, så hver vekstlinje er en
// mindre utgave av omrisset. Flatene tegnes av core/surface3d.js, så det som er bak, skjules, og lyset kan flyttes.
// Fakta: se «Kreditering». Formene er anslag, ikke målinger. DOM-fri.

import { polygonArea } from './marchingSquares.js';
import { insideRings } from './fillEngine.js';
import { resample, simplify } from './polyline.js';
import { makeScene, turner } from './surface3d.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const bell = (x, w) => Math.exp(-((x / w) ** 2));
const deg = (v) => (v * Math.PI) / 180;

/**
 * Snegler: turns (omganger), W (hvor mye større hver omgang er), R og Y (midten av åpningen, fra aksen og fra toppen),
 * a og b (halv bredde og høyde på åpningen), lean (°, hvor skrå den står), square (0 rund, 1 kantet), canal (rør nederst),
 * folds (folder på tvers per omgang) og fold (høyden), cords (lister langs omgangen) og cord, flare (utvidet leppe).
 * Muslinger: edge (omrisset, fra hengselet og rundt), high (hvor hvelvet), ribs og rib (høyden), rim (bølget kant),
 * terrace (trinn ved vekstlinjene), ears, rough (ujevn).
 */
export const SHELLS = {
  scallop: { edge: [[-0.2, 0.17], [-0.43, 0.38], [-0.52, 0.62], [-0.4, 0.88], [0, 1], [0.4, 0.88], [0.52, 0.62], [0.43, 0.38], [0.2, 0.17]], high: 0.2, ribs: 16, rib: 0.022, rim: 0.022, terrace: 0.1, ears: true, striae: true },
  cockle: { edge: [[-0.3, -0.02], [-0.52, 0.22], [-0.55, 0.55], [-0.36, 0.86], [0.02, 0.98], [0.42, 0.84], [0.6, 0.5], [0.5, 0.17], [0.24, -0.02]], high: 0.44, ribs: 24, rib: 0.016, rim: 0.012, terrace: 0.4 },
  mussel: { edge: [[-0.1, 0.12], [-0.13, 0.35], [-0.11, 0.62], [-0.02, 0.88], [0.17, 1], [0.36, 0.86], [0.42, 0.6], [0.33, 0.32], [0.14, 0.08]], high: 0.24, ribs: 0, terrace: 0.25, lines: 1.2 },
  oyster: { edge: [[-0.24, 0.06], [-0.44, 0.3], [-0.47, 0.6], [-0.3, 0.88], [0.04, 1], [0.38, 0.9], [0.5, 0.62], [0.42, 0.3], [0.2, 0.05]], high: 0.13, ribs: 0, terrace: 1.6, rough: 1, lines: 0.9 },
  cyprine: { edge: [[-0.3, -0.04], [-0.53, 0.18], [-0.57, 0.5], [-0.38, 0.8], [0.02, 0.92], [0.46, 0.8], [0.64, 0.48], [0.52, 0.12], [0.24, -0.04]], high: 0.36, ribs: 0, terrace: 0.35, lines: 1.8 },
  razor: { edge: [[-0.08, 0.012], [-0.09, 0.2], [-0.085, 0.6], [-0.08, 0.95], [0, 1], [0.08, 0.95], [0.085, 0.6], [0.085, 0.2], [0.075, 0.012]], high: 0.06, ribs: 0, terrace: 0.1, lines: 1.5 },
  limpet: { edge: [[-0.24, -0.42], [-0.41, -0.18], [-0.43, 0.12], [-0.31, 0.42], [0, 0.56], [0.31, 0.42], [0.43, 0.12], [0.41, -0.18], [0.24, -0.42], [0, -0.48]], round: true, high: 0.36, ribs: 30, rib: 0.018, rim: 0.02, terrace: 0.5 },
  whelk: { turns: 7.5, W: 1.85, R: 0.125, Y: 0.6, a: 0.2, b: 0.31, lean: 14, square: 0.1, canal: 0.1, folds: 12, fold: 0.1, cords: 13, cord: 0.012 },
  periwinkle: { turns: 5.5, W: 2.25, R: 0.2, Y: 0.56, a: 0.27, b: 0.37, lean: 20, square: 0, canal: 0.03, cords: 9, cord: 0.008 },
  dogwhelk: { turns: 5.5, W: 2.1, R: 0.14, Y: 0.6, a: 0.225, b: 0.34, lean: 12, square: 0.15, canal: 0.07, cords: 11, cord: 0.03, thick: true },
  tower: { turns: 17, W: 1.21, R: 0.075, Y: 0.885, a: 0.078, b: 0.105, lean: 0, square: 0.25, cords: 5, cord: 0.045 },
  wentletrap: { turns: 12, W: 1.31, R: 0.088, Y: 0.81, a: 0.115, b: 0.155, lean: 4, square: 0, folds: 9, fold: 0.2, blade: true, thick: true },
  pelican: { turns: 9, W: 1.5, R: 0.1, Y: 0.68, a: 0.115, b: 0.21, lean: 6, square: 0.2, canal: 0.14, folds: 15, fold: 0.12, knobs: true, flare: 1.3 },
  topshell: { turns: 9, W: 1.38, R: 0.21, Y: 0.76, a: 0.23, b: 0.2, lean: -22, square: 0.75, cords: 8, cord: 0.02 },
  snail: { turns: 5, W: 1.95, R: 0.33, Y: 0.47, a: 0.27, b: 0.3, lean: 24, square: 0, view: 'top' },
  nautilus: { turns: 2.6, W: 3, slice: true },
};
const PARTS = ['rim', 'ribs', 'growth', 'marks', 'fine'];
export const SHELL_KINDS = Object.keys(SHELLS);
export const isBivalve = (kind) => !!SHELLS[kind]?.edge;
export const SHELL_FANTASIES = ['twist', 'spikes', 'uncoil', 'frill'];
export const SHELL_VIEWS = ['species', 'front', 'back', 'top', 'tilted'];
export const SHELL_MARKS = ['none', 'bands', 'flames', 'spots', 'net'];

/**
 * Ett skjell, regnet i en rute med høyde 1 rundt (0, 0).
 * @param {object} o
 *   mm: høyden på arket, så linjene ikke blir tettere enn `gap` (mm). level 1–4. lines: antall vekstlinjer.
 *   ribs: antall ribber eller folder (0 = som arten). age 0–1, fat (bredde, 1 = som arten), wobble 0–2 (ujevn vekst),
 *   worn 0–1 (slitt), view, marks (tegninger på skallet), fantasy 0–1 og fantasyForm, cells: trengs feltene til fyll?
 * @returns {{ rim, ribs, growth, marks, fine: polylines, outline: lukkede ringer rundt alt, cells: [ring, ...hull], width, facing }}
 */
export function shell(kind, options) {
  const spec = SHELLS[kind];
  const o = { level: 3, lines: 12, ribs: 0, mm: 150, gap: 0.45, age: 0.6, fat: 1, wobble: 0.5, worn: 0, view: 'species', marks: 'none', fantasy: 0, fantasyForm: 'twist', cells: false, ...options };
  if (spec.slice) return sliced(spec, o);
  return spec.edge ? bivalve(kind, spec, o) : snail(spec, o);
}

/** Hvor mange piksler dybdebildet trenger for at linjene skal bli nøyaktige nok på arket. */
const pixels = (mm) => clamp(Math.round(mm * 4), 130, 760);
const steps = (mm, few, many) => Math.round(clamp(mm / 160, 0, 1) * (many - few) + few);

/** Hver flate får linjer der den ene koordinaten er fast. Der de ville ligget for tett, hoppes noen over. */
function ruler(scene, surface, mm, gap, turn) {
  const { point } = surface;
  const scale = mm / scene.size;
  return (list, along, { from = 0, to = 1, n = 80, ok = null, both = false } = {}) => {
    const out = [];
    const step = list.length > 1 ? Math.abs(list[1] - list[0]) : 0.02;
    const uv = (c, w) => (along === 'v' ? [c, w] : [w, c]);
    list.forEach((c, index) => {
      const ws = Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n));
      const pts = ws.map((w) => point(...uv(c, w)));
      const near = ws.map((w) => point(...uv(clamp(c + (c + step > 1 ? -step : step), 0, 1), w)));
      out.push(...scene.show(pts, {
        ok: (i, q) => {
          if (ok && !ok(...uv(c, ws[i]))) return false;
          const flat = Math.hypot(q[0] - near[i][0], q[1] - near[i][1]);
          const room = (0.35 * Math.hypot(flat, q[2] - near[i][2]) + 0.65 * flat) * scale;
          let stride = 1;
          while (room * stride < gap && stride < 256) stride *= 2;
          if (index % stride) return false;
          return both || turn(...uv(c, ws[i])) > 0.02;
        },
      }));
    });
    return out;
  };
}

/** Tegninger på skallet, som baner i (rundt, langs): bånd, flammer, flekker eller nett. */
function markings(kind, { around, rng, wide = 1 }) {
  const lines = [];
  const n = Math.round(around);
  if (kind === 'flames') for (let k = 0; k < n; k++) lines.push(Array.from({ length: 61 }, (_, i) => [(k + 0.5 + 0.42 * (Math.abs(((i / 60) * 5 * wide) % 2 - 1) - 0.5)) / n, i / 60]));
  if (kind === 'net') for (const d of [1, -1]) for (let k = -4; k < n + 4; k++) lines.push(Array.from({ length: 61 }, (_, i) => [(k + d * (i / 60) * 4 * wide) / n, i / 60]));
  if (kind === 'spots') for (let k = 0; k < n; k++) for (let j = 0; j < 6; j++) {
    const [u, v, r] = [(k + (j % 2) / 2 + rng.range(-0.15, 0.15)) / n, (j + 0.5 + rng.range(-0.2, 0.2)) / 6, rng.range(0.16, 0.3)];
    lines.push(Array.from({ length: 17 }, (_, i) => [u + (r / n) * Math.cos((i / 16) * TAU), v + (r / 6) * Math.sin((i / 16) * TAU)]));
  }
  return lines;
}

// Dreiningen om den vannrette og den loddrette aksen
const VIEWS = { front: [0, 0], back: [0, Math.PI], top: [-Math.PI / 2, 0], tilted: [-0.55, -0.6] };
const CONE_VIEWS = { species: [0.75, 0], front: [1.4, 0], back: [0, Math.PI], top: [0, 0], tilted: [0.95, 0.35] };

/** Et sneglehus. */
function snail(spec, { ribs, lines, level, mm, gap, age, fat, wobble, worn, view, marks, fantasy, fantasyForm, cells, rng, noise }) {
  const salt = rng.range(0, 500);
  const f = (name) => (fantasyForm === name ? fantasy : 0);
  const [twist, spikes, open, frill] = [f('twist'), f('spikes'), f('uncoil'), f('frill')];
  const turns = Math.max(2, spec.turns * mix(0.72, 1.1, age));
  const W = spec.W * (1 + 0.03 * wobble * rng.range(-1, 1));
  const lean = deg(spec.lean);
  const folds = spec.folds || ribs ? ribs || spec.folds : 0;
  const foldHigh = spec.fold ?? 0.07;
  const e = 1 - 0.45 * spec.square; // eksponent: lavere gir kantede former
  const pow = (v) => Math.sign(v) * Math.abs(v) ** e;
  // Åpningen i planet gjennom aksen. s: 0 ytterst, 90° nederst, 180° innerst, 270° øverst.
  const thin = 1 - open * 0.55;
  const at = (theta, s, puff = 1) => {
    const [c, n] = [Math.cos(s), Math.sin(s)];
    let [x, y] = [spec.a * thin * pow(c), spec.b * thin * pow(n)];
    const tube = (spec.canal ?? 0) * bell(((s - deg(108) + Math.PI) % TAU + TAU) % TAU - Math.PI, 0.42) * thin;
    y += tube * 1.1;
    x -= tube * 0.35;
    [x, y] = [x * puff, y * puff];
    const t = lean + twist * 0.25 * Math.sin(theta);
    return [(spec.R * (1 + open * 0.6) + x * Math.cos(t) - y * Math.sin(t)) * fat, spec.Y + x * Math.sin(t) + y * Math.cos(t)];
  };
  // Hvor langt rundt åpningen den forrige omgangen dekker: der ligger sømmen
  const prev = Array.from({ length: 121 }, (_, i) => at(0, (i / 120) * TAU).map((v) => v / W));
  const buried = (s) => insideRings([prev], ...at(0, s));
  let [seam, low] = [deg(-100), deg(160)];
  for (let s = 0; s > -Math.PI; s -= 0.01) if (buried(s)) { seam = s; break; }
  for (let s = 0; s < Math.PI; s += 0.01) if (buried(s)) { low = s; break; }
  const outer = (s) => ((s + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const start = turns * worn * 0.45; // slitte hus har mistet spissen
  const theta = (u) => mix(start, turns, u) * TAU;
  const end = turns * TAU;
  const wait = salt; // ulik start for hver utgave
  const slant = 0.35;
  const cords = spec.cords ?? 0;
  const swell = (th, s) => {
    const q = outer(s);
    const near = (th - end) / TAU; // omganger før åpningen
    let d = 1 + wobble * 0.035 * noise.simplex2(th * 0.9 + salt, Math.cos(q) * 0.8);
    if (folds) {
      const wave = Math.cos(th * folds + (spec.blade ? 0 : slant * folds * 0.35 * Math.cos(q)));
      // Foldene er tydeligst øverst på omgangen, og svake på den siste
      const where = spec.blade ? bell(q + 0.2, 1.7) : bell(q + 0.75, spec.knobs ? 0.5 : 0.95) * (spec.knobs ? 1 : 1 - 0.55 * clamp(1 + near * 1.4, 0, 1));
      d += foldHigh * where * (spec.blade ? Math.max(0, wave) ** 9 : wave * 0.5 + 0.5);
    }
    if (cords) d += (spec.cord ?? 0) * (0.5 + 0.5 * Math.cos(q * cords * 1.3)) * bell(q, 1.9);
    if (twist) d += twist * 0.2 * Math.cos(5 * s + th * 1.6);
    if (spikes) d += spikes * 1.25 * Math.max(0, Math.cos((th - end + 1.2) * (folds ? Math.min(9, folds) : 7))) ** 12 * bell(q + 0.35, 0.3);
    if (frill) d += frill * 0.42 * Math.max(0, Math.cos((th - end) * 2.5)) ** 8 * bell(q, 1.7) * (1 + 0.25 * Math.cos(q * 9));
    if (spec.flare) {
      // Leppen brer seg ut i fingre når snegla er utvokst
      const grown = clamp((near + 0.16) / 0.16, 0, 1) ** 2 * clamp(age * 2 - 0.2, 0, 1);
      d += spec.flare * grown * bell(q - 0.05, 1.05) * (0.45 + 0.55 * (0.5 + 0.5 * Math.cos(q * 5.6 + 0.5)) ** 2);
    }
    if (worn && near > -0.06) d -= worn * 0.22 * Math.max(0, noise.simplex2(Math.cos(q) * 1.8 + salt, Math.sin(q) * 1.8)) * (1 + near / 0.06);
    return d;
  };
  const look = VIEWS[view === 'species' ? spec.view ?? 'front' : view] ?? VIEWS.front;
  const spin = -0.42;
  const rot = turner(look[0], look[1]);
  const spiralUp = (u, v) => {
    const [th, s] = [theta(u), v * TAU];
    const k = W ** ((th - end) / TAU);
    const [r, y] = at(th, s, swell(th, s));
    const phi = th - end + spin;
    return rot([r * k * Math.cos(phi), y * k - 0.5, r * k * Math.sin(phi)]);
  };
  const around = steps(mm, 26, folds || cords ? 72 : 52);
  const surface = { point: spiralUp, nu: Math.round((turns - start) * around), nv: steps(mm, 30, cords ? 84 : 60), wrap: true, inside: true, flip: false, id: (u) => Math.floor((1 - u) * (turns - start)) };
  // Hvilken vei nettet vender, avgjøres i ett punkt ytterst på siste omgang
  const probe = [spiralUp(0.98, 0), spiralUp(0.985, 0), spiralUp(0.98, 0.01), spiralUp(0.98, 0.5)];
  surface.flip = crossDot(probe) < 0;
  const scene = makeScene([surface], { px: pixels(mm) });
  const sign = surface.flip ? -1 : 1;
  const turn = (u, v) => sign * facingZ(spiralUp, u, v);
  const rule = ruler(scene, surface, mm, gap, turn);
  const V = (s) => (((s / TAU) % 1) + 1) % 1;
  const out = { rim: [], ribs: [], growth: [], marks: [], fine: [], cells: [] };
  const span = turns - start;
  const U = (whorlsBack) => 1 - whorlsBack / span;

  // Omrisset, sømmen mellom omgangene og leppen
  out.rim.push(...scene.silhouette(0));
  if (!open) out.rim.push(...scene.show(Array.from({ length: surface.nu * 2 + 1 }, (_, i) => spiralUp(i / (surface.nu * 2), V(seam + 0.02))), { ok: (i) => i / (surface.nu * 2) > 1 / span && turn(i / (surface.nu * 2), V(seam + 0.05)) > -0.1, more: 1.6 }));
  const lip = Array.from({ length: 141 }, (_, i) => spiralUp(1, i / 140));
  out.rim.push(...scene.show(lip, { more: 2 }));
  if (level > 1) {
    const mid = lip.reduce((m, q) => m.map((v, i) => v + q[i] / lip.length), [0, 0, 0]);
    out.fine.push(...scene.show(lip.map((q) => q.map((v, i) => mix(mid[i], v, spec.thick ? 0.8 : 0.9))), { more: 6 }));
  }
  // Den delen av omgangen som ikke ligger inni en annen
  const [v0, v1] = [seam + 0.05, low];
  const lineV = { from: v0 / TAU, to: v1 / TAU, n: 60 };
  const wrapPoint = surface.point;
  surface.point = (u, v) => wrapPoint(u, V(v * TAU));
  const count = (per) => Math.max(1, Math.round(per * span));
  if (folds) out.ribs.push(...rule(Array.from({ length: count(folds) }, (_, i) => U((i + (spec.blade ? 0 : 0.5)) / folds)).filter((u) => u > 0 && u < 1), 'v', { ...lineV, to: (spec.blade ? v1 : deg(spec.knobs ? 20 : 45)) / TAU }));
  const per = Math.round(lines * (spec.blade ? 0.8 : 1.4));
  if (level > 1) out.growth.push(...rule(Array.from({ length: count(per) }, (_, i) => U((i + 0.5) / per)).filter((u) => u > 0.01 && u < 0.995), 'v', lineV));
  if (cords && level > 2) out.ribs.push(...rule(Array.from({ length: Math.round(cords * (level > 3 ? 1.6 : 1)) }, (_, i, a) => mix(v0, v1 * 0.86, (i + 0.6) / (cords * (level > 3 ? 1.6 : 1)))/ TAU), 'u', { n: surface.nu * 2 }));
  if (!cords && level > 3) out.fine.push(...rule(Array.from({ length: 14 }, (_, i) => mix(v0, v1 * 0.8, (i + 0.5) / 14) / TAU), 'u', { n: surface.nu * 2 }));
  if (marks === 'bands') out.marks.push(...[0.2, 0.42, 0.62].flatMap((c) => rule([0, 1, 2, 3].map((i) => mix(v0, v1 * 0.85, c + i * 0.022) / TAU), 'u', { n: surface.nu * 2 })));
  for (const pl of markings(marks, { around: count(marks === 'spots' ? 14 : 16), rng, wide: 0.6 })) {
    const uv = pl.map(([u, v]) => [u, mix(v0, v1 * 0.9, v) / TAU]);
    out.marks.push(...scene.show(uv.map(([u, v]) => surface.point(clamp(u, 0, 1), v)), { ok: (i) => uv[i][0] > 0.02 && uv[i][0] < 1 && turn(uv[i][0], V(uv[i][1] * TAU)) > 0.05 && W ** (-(1 - uv[i][0]) * span) * mm > 14 }));
  }
  if (cells) for (let k = 0; k < span; k++) out.cells.push(...fields(scene.region((v, hollow) => v === k && !hollow)));
  return centre({ ...out, outline: scene.region(), facing: scene.facing });
}

function crossDot([p, pu, pv, far]) {
  const [a, b] = [pu.map((v, i) => v - p[i]), pv.map((v, i) => v - p[i])];
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return n.reduce((s, v, i) => s + v * (p[i] - far[i]), 0);
}
function facingZ(point, u, v) {
  const h = 0.0015;
  const [a, b, c, d] = [point(Math.min(1, u + h), v), point(Math.max(0, u - h), v), point(u, v + h), point(u, v - h)];
  const [ux, uy, uz, vx, vy, vz] = [a[0] - b[0], a[1] - b[1], a[2] - b[2], c[0] - d[0], c[1] - d[1], c[2] - d[2]];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  return n[2] / (Math.hypot(...n) || 1);
}

/** Lukkede ringer med hullene sine. */
function fields(rings) {
  const list = rings.filter((r) => r.length > 8 && polygonArea(r) > 1e-4).sort((a, b) => polygonArea(b) - polygonArea(a));
  const holes = new Set();
  return list.flatMap((ring, i) => {
    if (holes.has(i)) return [];
    const mine = list.map((q, k) => k).filter((k) => k > i && !holes.has(k) && insideRings([ring], ...list[k][0]));
    mine.forEach((k) => holes.add(k));
    return [[ring, ...mine.map((k) => list[k])]];
  });
}

/** Myk kurve gjennom punktene (Catmull-Rom). `closed`: kurven går rundt. */
function through(pts, closed) {
  const n = pts.length;
  const get = (i) => (closed ? pts[((i % n) + n) % n] : pts[clamp(i, 0, n - 1)]);
  return (t) => {
    const x = t * (closed ? n : n - 1);
    const i = Math.min(Math.floor(x), closed ? n : n - 2);
    const f = x - i;
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
  };
}

/** Ett skall av en musling, eller en albueskjell. Toppen ligger i (0, 0). */
function bivalve(kind, spec, { ribs, lines, level, mm, gap, age, fat, wobble, worn, view, marks, fantasy, fantasyForm, cells, rng, noise }) {
  const salt = rng.range(0, 500);
  const f = (name) => (fantasyForm === name ? fantasy : 0);
  const [twist, spikes, drift, frill] = [f('twist'), f('spikes'), f('uncoil'), f('frill')];
  const edge = through(spec.round ? spec.edge : [[0, 0], ...spec.edge, [0, 0]], !!spec.round);
  const n = spec.ribs || ribs ? ribs || spec.ribs : 0;
  const rib = spec.rib ?? 0.012;
  const high = spec.high * mix(0.75, 1.12, age);
  const ends = (t) => (spec.round ? 1 : clamp(Math.min(t, 1 - t) * 16, 0, 1));
  const years = Math.max(3, Math.round(lines * (spec.lines ?? 1) * mix(0.6, 1.15, age)));
  // Vekststans: linjene ligger tettest ytterst, der skjellet er gammelt
  const stops = Array.from({ length: years }, (_, k) => 0.12 + 0.86 * ((k + 1 + rng.range(-0.3, 0.3) * Math.min(1, wobble + 0.3)) / (years + 1)) ** 0.62);
  const rough = (spec.rough ?? 0) + wobble * 0.35;
  const plan = (t, s) => {
    const [x, y] = edge(clamp(t, 0, 1));
    const rounds = spec.round ? [Math.cos(t * TAU), Math.sin(t * TAU)] : [t * 2.6, 0];
    let m = 1 + rough * 0.075 * noise.simplex2(rounds[0] * 1.3 + salt, rounds[1] * 1.3 + s * 1.4) + rough * (spec.rough ? 0.03 : 0.006) * noise.simplex2(rounds[0] * 5 + salt, rounds[1] * 5 + s * 9);
    if (n) m += (spec.rim ?? 0.01) * Math.cos(t * n * TAU) * s * s * ends(t);
    if (spikes) m += spikes * 0.5 * Math.max(0, Math.cos(t * TAU * Math.min(n || 11, 13))) ** 12 * s ** 5 * ends(t);
    if (frill) m += frill * 0.13 * Math.cos(t * TAU * 7 + s * 5) * s ** 3 * ends(t);
    if (worn) m -= worn * 0.22 * Math.max(0, noise.simplex2(t * 9 + salt, 4) - 0.25) * clamp((s - 0.75) * 4, 0, 1) * ends(t);
    const turn = twist * 1.1 * (1 - s) * Math.min(1, s * 2.4);
    let [a, b] = [x * s * m * fat, y * s * m];
    if (drift) [a, b] = [a + drift * 0.3 * Math.sin((1 - s) * 7) * s, b + drift * 0.12 * Math.cos((1 - s) * 7) * s];
    return [a * Math.cos(turn) - b * Math.sin(turn), a * Math.sin(turn) + b * Math.cos(turn)];
  };
  const dome = (t, s) => {
    let z = high * (1 - s ** 2.1) ** (spec.round ? 1.05 : 0.72) * (spec.round ? 1 : mix(0.62, 1, Math.min(1, s / 0.38) ** 0.8));
    // Trinn ved hver vekststans
    const next = stops.findIndex((v) => v > s);
    const [a, b] = [next > 0 ? stops[next - 1] : 0, next < 0 ? 1.02 : stops[next]];
    z += (spec.terrace ?? 0.2) * 0.013 * (1 - (s - a) / Math.max(1e-6, b - a)) * s;
    if (n) z += rib * (0.5 + 0.5 * Math.cos(t * n * TAU)) ** 0.8 * s * ends(t);
    if (spikes) z += spikes * 0.3 * Math.max(0, Math.cos(t * TAU * Math.min(n || 11, 13))) ** 10 * Math.max(0, Math.cos(s * TAU * 4)) ** 8 * s * ends(t);
    if (frill) z += frill * 0.09 * Math.cos(t * TAU * 7 + s * 5) * s ** 2 * ends(t);
    return z;
  };
  const look = spec.round ? CONE_VIEWS[view] ?? CONE_VIEWS.species : VIEWS[view] ?? [0.16, 0];
  const rot = turner(...look);
  const put = ([x, y], z) => rot([x, y - (spec.round ? 0 : 0.5), z]);
  const point = (t, s) => put(plan(t, Math.max(0.004, s)), dome(t, s));
  const surface = { point, wrapU: !!spec.round, nu: n ? Math.max(90, n * steps(mm, 5, 9)) : steps(mm, 60, 140), nv: steps(mm, 34, 90), inside: true, flip: false, id: n ? (t) => Math.floor((t * n + 0.5) % n) : (t, s) => stops.filter((v) => v < s).length };
  const probe = [point(0.5, 0.5), point(0.505, 0.5), point(0.5, 0.505), put([0, 0.4], -1)];
  surface.flip = crossDot(probe) < 0;
  const surfaces = [surface];
  const earAt = (d) => (u, v) => {
    // Øret: fra hengselet og ned langs siden av viften
    const x = d * u * 0.27 * fat * (1 - 0.07 * Math.sin(v * Math.PI)) * (d > 0 ? 0.94 : 1);
    return put([x, mix(-0.012, 0.17 - 0.02 * u, v)], 0.004 + 0.02 * u * (1 - v));
  };
  if (spec.ears) for (const d of [-1, 1]) surfaces.push({ point: earAt(d), nu: 14, nv: 10, id: () => 1000 + d, flip: d < 0 ? true : false });
  const scene = makeScene(surfaces, { px: pixels(mm) });
  const sign = surface.flip ? -1 : 1;
  const hollow = view === 'back';
  const turn = (t, s) => (hollow ? -1 : 1) * sign * facingZ(point, t, s);
  const rule = ruler(scene, surface, mm, gap, turn);
  const out = { rim: [], ribs: [], growth: [], marks: [], fine: [], cells: [] };
  const show3 = (fn, k, more = 2.5) => scene.show(Array.from({ length: k + 1 }, (_, i) => fn(i / k)), { more });

  if (spec.ears) [-1, 1].forEach((d) => {
    const ear = earAt(d);
    out.rim.push(...show3((t) => (t < 0.4 ? ear(t / 0.4, 0) : t < 0.7 ? ear(1, (t - 0.4) / 0.3) : ear(1 - (t - 0.7) / 0.3, 1)), 60, 1));
    if (level > 1) for (let k = 1; k < (level > 2 ? 6 : 3); k++) out.fine.push(...show3((t) => ear(k / (level > 2 ? 6 : 3), t), 20, 0.5));
  });
  out.rim.push(...show3((t) => point(t, 1), Math.max(200, n * 12)));
  if (!hollow) out.rim.push(...scene.silhouette(0, { ok: (t, s) => s > 0.06 }));
  const inner = { from: 0.1, to: 1, n: 60 };
  if (n) {
    out.ribs.push(...rule(Array.from({ length: n }, (_, k) => (k + 0.5) / n).filter((t) => spec.round || (t > 0.4 / n && t < 1 - 0.4 / n)), 'v', { ...inner, to: 0.995 }));
    if (level > 2 && spec.striae) out.fine.push(...rule(Array.from({ length: n * 4 }, (_, k) => (k + 0.5) / (n * 4)).filter((t, k) => k % 4 !== 1 && k % 4 !== 2 ? true : level > 3), 'v', { from: 0.45, to: 0.98, n: 40 }));
  }
  if (level > 1) out.growth.push(...stops.flatMap((s, k) => rule([s, s + 0.02], 'u', { from: spec.round ? 0 : 0.012, to: spec.round ? 1 : 0.988, n: Math.max(120, n * 8), ok: (t, q) => q === s && (level > 2 || k % 2 === 0) })));
  if (level > 3) for (const s of stops) for (let k = 1; k < 4; k++) {
    // Korte dagslinjer mellom vekststansene
    const [t0, long, v] = [rng.range(0.05, 0.7), rng.range(0.1, 0.25), Math.min(0.99, s + k * 0.011)];
    out.fine.push(...scene.show(Array.from({ length: 25 }, (_, i) => point(t0 + (long * i) / 24, v)), { ok: () => s > 0.3 }));
  }
  if (marks === 'bands') for (const c of [0.38, 0.6, 0.82]) for (let i = 0; i < 4; i++) out.marks.push(...show3((t) => point(mix(0.02, 0.98, t), c + i * 0.018), 160, 1));
  for (const pl of markings(marks, { around: 13, rng })) out.marks.push(...scene.show(pl.map(([t, s]) => point(clamp(t, 0, 1), mix(0.25, 0.98, s))), { ok: (i) => pl[i][0] >= 0 && pl[i][0] <= 1 }));
  if (worn > 0.45) {
    // Et lite, rundt hull boret av en rovsnegl
    const [t0, s0] = [rng.range(0.4, 0.6), rng.range(0.2, 0.4)];
    const mid = point(t0, s0);
    out.fine.push(Array.from({ length: 25 }, (_, i) => [mid[0] + 0.017 * Math.cos((i / 24) * TAU), mid[1] + 0.017 * Math.sin((i / 24) * TAU)]));
  }
  if (cells) for (let k = 0; k < (n || years + 1); k++) out.cells.push(...fields(scene.region((v) => v === k)));
  return centre({ ...out, outline: scene.region(), facing: scene.facing });
}

/** En nautil delt i to, med kamre. */
function sliced(spec, { ribs, level, wobble, fantasy, fantasyForm, age, rng, noise }) {
  const out = { rim: [], ribs: [], growth: [], fine: [], cells: [] };
  const grow = spec.W * (1 + 0.04 * rng.range(-1, 1) * wobble) * (1 - fantasy * (fantasyForm === 'uncoil' ? -0.35 : 0.12));
  const turns = spec.turns * mix(0.8, 1.12, age) + fantasy * 1.2;
  const salt = rng.range(0, 500);
  const end = turns * TAU;
  // r(a): ytterkanten. Den indre kanten er ytterkanten fra forrige omgang.
  const r = (a) => 0.5 * grow ** ((a - end) / TAU) * (1 + wobble * 0.02 * noise.simplex2(a * 0.7 + salt, 3));
  const at = (a, q) => [Math.cos(a - end) * q, -Math.sin(a - end) * q];
  const inner = (a) => (a >= TAU ? r(a - TAU) : 0);
  const steps = Math.round(end * 22);
  const start = TAU * 0.35;
  const line = Array.from({ length: steps + 1 }, (_, i) => mix(start, end, i / steps)).map((a) => at(a, r(a)));
  const lip = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    return at(end - 0.14 * Math.sin(Math.PI * t), mix(r(end), inner(end), t));
  });
  out.rim.push([...line, ...lip.slice(1)]);
  const cross = (a, bend, from = 0, to = 1) => Array.from({ length: 15 }, (_, i) => {
    const t = mix(from, to, i / 14);
    return at(a + bend * Math.sin(Math.PI * t), mix(r(a), inner(a), t));
  });
  // Skilleveggene buer bakover. Dyret bor i det ytterste rommet, omtrent en tredel av siste omgang.
  const gap = TAU / Math.max(6, ribs || 17);
  let before = null;
  for (let a = end - TAU * 0.36; a > start + 0.4; a -= gap) {
    const wall = cross(a, -gap * 0.95);
    if (level > 1 || Math.round((end - a) / gap) % 2 === 0) out.ribs.push(wall);
    if (before) out.cells.push([...wall, ...Array.from({ length: 9 }, (_, i) => mix(a, a + gap, i / 8)).map((v) => at(v, inner(v))), ...before.slice().reverse(), ...Array.from({ length: 9 }, (_, i) => mix(a + gap, a, i / 8)).map((v) => at(v, r(v)))]);
    before = wall;
    // Røret gjennom veggene
    if (level > 2) {
      const m = (v) => mix(r(v), inner(v), 0.52);
      out.fine.push([at(a - gap * 0.75, m(a - gap * 0.75) * 0.985), at(a - gap * 0.2 - gap * 0.75, m(a - gap * 0.95) * 0.985)], [at(a - gap * 0.75, m(a - gap * 0.75) * 1.015), at(a - gap * 0.2 - gap * 0.75, m(a - gap * 0.95) * 1.015)]);
    }
  }
  if (level > 3) out.growth.push(Array.from({ length: steps + 1 }, (_, i) => mix(start + TAU, end, i / steps)).map((a) => at(a, r(a) * 0.985)));
  // Rommene er hule: veggen vender mot midten av gangen
  const facing = (x, y) => {
    const q = Math.hypot(x, y);
    let a = (((-Math.atan2(y, x) % TAU) + TAU) % TAU) + end - TAU;
    if (a > end || q > r(a)) return null;
    while (a > TAU * 0.4 && q < inner(a)) a -= TAU;
    const t = (q - inner(a)) / Math.max(1e-6, r(a) - inner(a));
    const n = 1.5 * (0.5 - t);
    return { n: [(x / q) * n, (y / q) * n, 0.8], z: -0.4 * (r(a) - inner(a)) * Math.sin(Math.PI * clamp(t, 0, 1)), hollow: false, id: 0 };
  };
  return centre({ ...out, outline: out.rim, facing });
}

/** Flytter skjellet så midten av rammen ligger i (0, 0) og høyden er 1. */
function centre(out) {
  const [x0, y0, x1, y1] = [...out.rim, ...out.ribs].flat().reduce((m, [x, y]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x), Math.max(m[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
  const k = 1 / (y1 - y0);
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const move = (pl) => pl.map(([x, y]) => [(x - cx) * k, (y - cy) * k]);
  for (const key of PARTS) out[key] = (out[key] ?? []).filter((pl) => pl.length > 1).map(move);
  // Et felt er en ring, og kan ha hull eller figurer foran seg
  out.cells = out.cells.map((c) => (Array.isArray(c[0][0]) ? c : [c]).map(move));
  out.outline = out.outline.map(move);
  const { facing } = out;
  out.facing = (x, y) => {
    const got = facing(x / k + cx, y / k + cy);
    return got && { ...got, z: got.z * k };
  };
  out.width = (x1 - x0) * k;
  return out;
}

/** Skjellet i mm på arket: høyde h, midt i (x, y), dreid a. */
export function placeShell(s, { x, y, h, a = 0 }) {
  const [c, n] = [Math.cos(a) * h, Math.sin(a) * h];
  const put = (pl) => simplify(resample(pl.map(([u, v]) => [x + u * c - v * n, y + u * n + v * c]), Math.max(0.3, h * 0.004)), 0.015);
  const out = {};
  for (const key of PARTS) out[key] = s[key].map(put);
  out.cells = s.cells.map((c) => c.map(put));
  out.outline = s.outline.map(put);
  // Retningen flaten vender, i et punkt på arket
  out.facing = (px, py) => {
    const [dx, dy] = [(px - x) / (h * h), (py - y) / (h * h)];
    const got = s.facing(dx * c + dy * n, -dx * n + dy * c);
    if (!got) return null;
    const [u, v, w] = got.n;
    return { ...got, z: got.z * h, n: [(u * c - v * n) / h, (u * n + v * c) / h, w] };
  };
  out.box = boxOf(out.rim);
  return out;
}

/** Rammen rundt linjene. */
function boxOf(list) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pl of list) for (const [x, y] of pl) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
