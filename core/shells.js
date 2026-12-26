// core/shells.js
// Skjell og sneglehus. Muslinger vokser langs kanten, så hver vekstlinje er en mindre utgave av omrisset, samlet
// mot toppen ved hengselet. Sneglehus vokser som en spiral der hver omgang er like mange ganger større enn den
// forrige. Fakta: se «Kreditering». Formene er anslag, ikke målinger. DOM-fri.

import { resample, simplify } from './polyline.js';
import { clipToShape } from './shapes.js';
import { cutAway } from './woodDetails.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const lerp = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)];

/**
 * Muslinger: ribs (antall ribber), rim (hvor bølget kanten er), ears (vinger ved hengselet), wide: bredde delt på høyde.
 * Snegler: grow (hvor mye større hver omgang er), turns, tall (høyde delt på bredde), folds (folder på tvers).
 */
export const SHELLS = {
  scallop: { ribs: 16, rim: 0.03, ears: true, wide: 1.02 },
  cockle: { ribs: 24, rim: 0.014, wide: 1.08 },
  mussel: { ribs: 0, rim: 0, wide: 0.52 },
  whelk: { grow: 1.95, turns: 7, tall: 1.45, folds: 13 },
  periwinkle: { grow: 1.95, turns: 5, tall: 0.98, folds: 0 },
  snail: { grow: 1.75, turns: 4.6 },
  nautilus: { grow: 3, turns: 2.6 },
};
export const SHELL_KINDS = Object.keys(SHELLS);

/**
 * Ett skjell, regnet i en rute med høyde 1 rundt (0, 0).
 * @param {object} o  ribs (antall, 0 = som arten), lines (antall vekstlinjer), level 1–4, wobble 0–1, fantasy 0–1, rng, noise
 * @returns {{ rim, ribs, growth, fine: polylines, cells: [ring, ...figurer foran som dekker], width }}
 */
export function shell(kind, o) {
  const spec = SHELLS[kind];
  if (spec.wide) return bivalve(kind, spec, o);
  return kind === 'whelk' || kind === 'periwinkle' ? tower(spec, o) : flatSpiral(kind, spec, o);
}

/** Omrisset av en musling som t = 0–1 fra den ene siden av hengselet til den andre. Toppen ligger i (0, 0). */
function valveEdge(kind) {
  if (kind === 'mussel') return (t) => {
    // Lang og smal: toppen i den spisse enden, en nesten rett side og en buet. Bredest nedenfor midten.
    const a = t * TAU;
    const y = (1 - Math.cos(a)) / 2;
    const wide = Math.abs(Math.sin(a)) ** 0.85 * (0.45 + 0.55 * y);
    return t < 0.5 ? [-0.17 * wide - 0.05 * Math.sin(Math.PI * y), y] : [0.4 * wide - 0.05 * Math.sin(Math.PI * y), y];
  };
  const flat = kind === 'scallop';
  return (t) => {
    const a = mix(flat ? 0.78 : 0.5, Math.PI - (flat ? 0.78 : 0.42), t);
    // En vifte som er bredest litt nedenfor midten
    const w = flat ? 0.52 : 0.54;
    const c = [0, flat ? 0.5 : 0.47];
    const b = mix(-Math.PI * (flat ? 0.27 : 0.3), Math.PI * (flat ? 1.27 : 1.3), t);
    const full = [c[0] - Math.cos(b) * w, c[1] + Math.sin(b) * (flat ? 0.5 : 0.53)];
    // Mot hengselet går kanten rett opp til toppen
    const near = Math.min(1, Math.min(t, 1 - t) / 0.13);
    const e = near * near * (3 - 2 * near);
    return a ? [full[0] * (0.25 + 0.75 * e) + (kind === 'cockle' ? 0.03 * Math.sin(t * Math.PI) : 0), full[1] * e] : full;
  };
}

function bivalve(kind, spec, { ribs, lines, level, wobble, fantasy, rng, noise }) {
  const edge = valveEdge(kind);
  const n = kind === 'mussel' ? 0 : ribs || spec.ribs;
  const salt = rng.range(0, 500);
  // Radius fra toppen: s = 0 ved toppen, 1 ved kanten. Veksten er litt ulik fra år til år, likt langs hele linjen.
  const at = (t, s) => {
    const [x, y] = edge(t);
    const wave = n ? spec.rim * (1 + fantasy * 2.5) * Math.cos(t * n * TAU) * s ** 2 * Math.min(1, Math.min(t, 1 - t) * 14) : 0;
    const bump = wobble * 0.035 * noise.simplex2(t * 2.4 + salt, s * 3) * s;
    // Fantasi: ribbene snor seg ut fra toppen
    const turn = fantasy * 0.45 * (1 - s) * Math.sin(Math.PI * Math.min(1, s * 1.4));
    const m = s * (1 - wave + bump);
    const [u, v] = [x * m, y * m];
    return [u * Math.cos(turn) - v * Math.sin(turn), u * Math.sin(turn) + v * Math.cos(turn)];
  };
  const out = { rim: [], ribs: [], growth: [], fine: [], cells: [] };
  const steps = Math.max(160, n * 14);
  const arc = (s, k = steps) => Array.from({ length: k + 1 }, (_, i) => at(i / k, s));
  const outer = arc(1);
  outer.push([...outer[0]]);
  if (spec.ears) {
    // To vinger ved hengselet, bak skjellet
    const wing = (d) => [[0, -0.012], [d * 0.27, -0.012], [d * 0.245, 0.075], [d * 0.262, 0.165], [d * 0.13, 0.13], [0, 0.03], [0, -0.012]];
    const wings = [-1, 1].map((d) => wing(d * (d > 0 ? 0.92 : 1)));
    out.rim.push(...cutAway(wings, [{ ring: outer }], 0.01));
    if (level > 1) for (const [i, d] of [[0, -1], [1, 1]]) for (let k = 1; k < (level > 2 ? 6 : 3); k++) {
      const x = d * 0.25 * (k / (level > 2 ? 6 : 3));
      out.fine.push(...cutAway(clipToShape([[[x, -0.02], [x * 1.03, 0.2]]], [wings[i]]), [{ ring: outer }], 0.005));
    }
  }
  out.rim.push(outer);
  // Vekstlinjene ligger tettest ytterst, der skjellet er gammelt
  const m = Math.max(2, Math.round(lines));
  const years = Array.from({ length: m }, (_, k) => 0.1 + 0.88 * Math.sqrt((k + 1 + rng.range(-0.3, 0.3)) / (m + 1)));
  if (n) {
    for (let k = 0; k < n; k++) {
      // Furene mellom ribbene, fra kanten og inn mot toppen
      const t = (k + 0.5) / n;
      const from = 0.1 + 0.1 * Math.abs(t - 0.5);
      out.ribs.push(Array.from({ length: 25 }, (_, i) => at(t, mix(1, from, i / 24))));
      const [t0, t1] = [(k - 0.5) / n, (k + 0.5) / n];
      if (k > 0) out.cells.push(sector(at, t0, t1, 0.14, 1));
      if (level > 2 && kind === 'scallop') for (const d of [-0.22, 0, 0.22]) out.fine.push(Array.from({ length: 13 }, (_, i) => at((k + 1 + d) / n - 0.5 / n, mix(0.98, 0.42 + Math.abs(d) * 0.5, i / 12))).filter((q, i, a) => a.length > 1 && (k + 1 + d) / n < 1));
    }
  } else for (let k = 0; k < m - 1; k++) out.cells.push([...arc(years[k], 60), ...arc(years[k + 1], 60).reverse(), at(0, years[k])]);
  if (level > 1) for (const s of years) {
    const strong = !n || s > 0.3;
    const pl = arc(s, Math.max(80, n * 8));
    // Ved hengselet ligger linjene for tett til å tegnes
    const cut = n ? Math.round(pl.length * 0.06) : 1;
    if (strong) out.growth.push(pl.slice(cut, -cut));
  }
  if (level > 3) for (const s of years) for (let k = 1; k < 3; k++) {
    // Tynne dagslinjer mellom årene
    const at0 = rng.range(0.1, 0.6);
    const v = Math.min(0.99, s + k * 0.012);
    out.fine.push(Array.from({ length: 33 }, (_, i) => at(mix(at0, at0 + 0.3, i / 32), v)));
  }
  if (fantasy > 0) for (const key of ['ribs', 'growth']) out[key] = clipToShape(out[key], [outer]);
  return centre(out, spec);
}

const sector = (at, t0, t1, s0, s1) => {
  const up = Array.from({ length: 17 }, (_, i) => at(t0, mix(s0, s1, i / 16)));
  const over = Array.from({ length: 9 }, (_, i) => at(mix(t0, t1, i / 8), s1));
  const down = Array.from({ length: 17 }, (_, i) => at(t1, mix(s1, s0, i / 16)));
  return [...up, ...over, ...down, up[0]];
};

/** Et flatt sneglehus sett ovenfra, eller en nautil delt i to. */
function flatSpiral(kind, spec, { ribs, lines, level, wobble, fantasy, rng, noise }) {
  const out = { rim: [], ribs: [], growth: [], fine: [], cells: [] };
  const grow = spec.grow * (1 + 0.04 * rng.range(-1, 1) * wobble) * (1 - fantasy * 0.12);
  const turns = spec.turns + fantasy * 1.5;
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
    const bulge = kind === 'nautilus' ? -0.14 * Math.sin(Math.PI * t) : 0.1 * Math.sin(Math.PI * t);
    return at(end + bulge, mix(r(end), inner(end), t));
  });
  out.rim.push([...line, ...lip.slice(1)]);
  const cross = (a, bend, from = 0, to = 1) => Array.from({ length: 15 }, (_, i) => {
    const t = mix(from, to, i / 14);
    return at(a + bend * Math.sin(Math.PI * t), mix(r(a), inner(a), t));
  });
  if (kind === 'nautilus') {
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
    return centre(out, spec);
  }
  const per = Math.max(6, ribs || 28);
  // Vekststripene skrår litt bakover på hver omgang
  const each = level === 1 ? 0 : (per * Math.max(2, lines)) / 10;
  if (each) for (let a = start + 0.3; a < end - 0.06; a += TAU / each) {
    const cut = rng.range(0, 0.3);
    out.growth.push(cross(a + rng.range(-0.02, 0.02), 0.16, 0.02, level > 2 ? 1 : 1 - cut));
  }
  for (let k = 0; k < Math.floor(turns) - 1; k++) {
    const [a0, a1] = [end - TAU * (k + 1), end - TAU * k];
    const go = (f) => Array.from({ length: 81 }, (_, i) => mix(a0, a1, i / 80)).map((a) => at(a, f(a)));
    out.cells.push([...go(r), ...go(inner).reverse(), at(a0, r(a0))]);
  }
  if (level > 2) {
    // Mørke bånd som følger omgangene
    for (const t of level > 3 ? [0.3, 0.38, 0.62, 0.7] : [0.35, 0.45]) out.ribs.push(Array.from({ length: steps + 1 }, (_, i) => mix(start + TAU * 0.8, end, i / steps)).map((a) => at(a, mix(r(a), inner(a), t))));
  }
  return centre(out, spec);
}

/** Et høyt sneglehus sett fra siden, med åpningen nederst til høyre. */
function tower(spec, { ribs, lines, level, wobble, fantasy, rng, noise }) {
  const out = { rim: [], ribs: [], growth: [], fine: [], cells: [] };
  const salt = rng.range(0, 500);
  const grow = spec.grow;
  const turns = Math.round(spec.turns + fantasy * 2);
  // Hver omgang er et bånd rundt aksen. Sømmen mellom to omganger skrår nedover mot høyre.
  const height = (k) => grow ** -k;
  const total = Array.from({ length: turns }, (_, k) => height(k)).reduce((s, v) => s + v, 0);
  const tops = [];
  let y = 1;
  for (let k = 0; k < turns; k++) {
    const h = height(k) / total;
    tops.push({ low: y, high: y - h, h });
    y -= h;
  }
  const half = 0.5 / spec.tall;
  const cone = (v) => half * Math.max(0, v) ** 0.95;
  const sway = (v) => fantasy * 0.09 * Math.sin((1 - v) * 9);
  const tilt = 0.16;
  // u: -1 til 1 rundt framsiden, t: 0 øverst i omgangen, 1 nederst. Sømmen buer nedover foran og skrår mot venstre.
  const onWhorl = (w, u, t) => {
    const v = mix(w.high, w.low, t);
    const round = Math.sin(Math.PI * Math.min(1, 0.1 + 0.8 * t)) ** 0.7;
    const wide = mix(cone(w.high) * 1.02, cone(w.low), Math.min(1, t * 1.25)) * (0.86 + 0.2 * round);
    return [u * wide + sway(v) + wobble * 0.006 * noise.simplex2(v * 9 + salt, u * 2), v - tilt * w.h * u + 0.16 * w.h * Math.sqrt(Math.max(0, 1 - u * u))];
  };
  const side = (w, u) => Array.from({ length: 17 }, (_, i) => onWhorl(w, u, i / 16));
  const across = (w, t) => Array.from({ length: 29 }, (_, i) => onWhorl(w, mix(-1, 1, i / 28), t));
  const body = tops[0];
  // Hver omgang fortsetter litt inn under den neste, så det ikke blir en glipe i sømmen
  const pieces = tops.map((w) => {
    const inward = ([x, v]) => [mix(sway(w.low), x, 0.8), v + w.h * 0.35];
    return [...across(w, 0), ...side(w, 1).slice(1), inward(onWhorl(w, 1, 1)), inward(onWhorl(w, -1, 1)), ...side(w, -1).reverse()];
  });
  // Den nederste omgangen smalner mot foten
  const bx = cone(1);
  const [fr, fl] = [onWhorl(body, 1, 1), onWhorl(body, -1, 1)];
  const deep = body.h * 0.55;
  const foot = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    const c = [0.12 * bx, 1 + deep];
    // Fra høyre side, ned til en rund fot og opp igjen på venstre side
    return t < 0.5 ? quad(fr, [fr[0] * 0.95, c[1]], c, t * 2) : quad(c, [fl[0] * 0.8, c[1]], fl, t * 2 - 1);
  });
  pieces[0] = [...across(body, 0), ...side(body, 1).slice(1), ...foot.slice(1, -1), ...side(body, -1).reverse()];
  pieces.forEach((q) => q.push([...q[0]]));
  // Åpningen: en skrå, egformet leppe
  const mouth = Array.from({ length: 61 }, (_, i) => {
    const a = (i / 60) * TAU;
    const [rx, ry] = [body.h * 0.3 * (spec.folds ? 1 : 1.05), body.h * (spec.folds ? 0.56 : 0.46)];
    const taper = 1 - 0.22 * Math.max(0, -Math.sin(a));
    const [u, v] = [Math.cos(a) * rx * taper, Math.sin(a) * ry];
    const c = 0.24;
    return [bx * 0.56 + u * Math.cos(c) - v * Math.sin(c) * 0.6, body.high + body.h * 0.82 + u * Math.sin(c) + v * Math.cos(c)];
  });
  mouth[60] = [...mouth[0]];
  const lip = mouth.map(([x, v]) => [bx * 0.56 + (x - bx * 0.56) * 0.8 + 0.006, body.high + body.h * 0.82 + (v - body.high - body.h * 0.82) * 0.86]);
  const cover = { ring: mouth };
  // De nederste omgangene ligger foran de øvre
  const drawn = [];
  pieces.forEach((q, k) => {
    const before = [cover, ...pieces.slice(Math.max(0, k - 1), k).map((ring) => ({ ring }))];
    drawn.push({ q, before });
    out.rim.push(...cutAway([q], before, 0.004));
    out.cells.push([q, ...before.map((c) => c.ring)]);
  });
  out.rim.push(mouth);
  if (level > 1) out.rim.push(lip);
  const add = (to, k, pl) => to.push(...cutAway(clipToShape([pl], [pieces[k]]), drawn[k].before, 0.004));
  const folds = ribs || spec.folds;
  tops.forEach((w, k) => {
    if (w.h < 0.012) return;
    const reach = k === 0 ? 1.45 : 1;
    // Folder på langs av huset, tydeligst øverst på hver omgang
    if (folds && level > 1) for (let i = 0; i < folds; i++) {
      const u = Math.sin(mix(-Math.PI / 2, Math.PI / 2, (i + 0.5) / folds));
      add(out.ribs, k, Array.from({ length: 13 }, (_, j) => {
        const t = mix(0.02, k === 0 ? 0.75 : 0.98, j / 12);
        return onWhorl(w, u + 0.1 * Math.sin(Math.PI * t), t);
      }));
    }
    // Fine lister som følger omgangen
    const m = Math.max(2, Math.round(lines * w.h * 2.2));
    if (level > 1) for (let i = 1; i < m * reach; i++) if (level > 2 || i % 2 === 0) add(out.growth, k, across(w, i / m));
    if (level > 3) for (let i = 0; i < 26; i++) {
      const [u, t] = [rng.range(-0.95, 0.95), rng.range(0.05, 0.8)];
      add(out.fine, k, Array.from({ length: 5 }, (_, j) => onWhorl(w, u, t + j * 0.05)));
    }
  });
  // Skyggen inni åpningen
  if (level > 2) for (let i = 1; i < 6; i++) out.fine.push(...clipToShape([lip.map(([x, v]) => [x - i * body.h * 0.045, v - i * 0.004])], [lip]));
  return centre(out, spec);
}

const quad = (a, b, c, t) => lerp(lerp(a, b, t), lerp(b, c, t), t);

/** Flytter skjellet så midten av rammen ligger i (0, 0) og høyden er 1. */
function centre(out) {
  const all = [...out.rim];
  const [x0, y0, x1, y1] = all.flat().reduce((m, [x, y]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x), Math.max(m[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
  const k = 1 / (y1 - y0);
  const move = (pl) => pl.map(([x, y]) => [(x - (x0 + x1) / 2) * k, (y - (y0 + y1) / 2) * k]);
  for (const key of ['rim', 'ribs', 'growth', 'fine']) out[key] = out[key].filter((pl) => pl.length > 1).map(move);
  // Et felt er en ring, og kan ha figurer foran seg som dekker en del av det
  out.cells = out.cells.map((c) => (Array.isArray(c[0][0]) ? c : [c]).map(move));
  out.width = (x1 - x0) * k;
  return out;
}

/** Skjellet i mm på arket: høyde h, midt i (x, y), dreid a. */
export function placeShell(s, { x, y, h, a = 0 }) {
  const [c, n] = [Math.cos(a) * h, Math.sin(a) * h];
  const put = (pl) => simplify(resample(pl.map(([u, v]) => [x + u * c - v * n, y + u * n + v * c]), Math.max(0.3, h * 0.004)), 0.015);
  const out = {};
  for (const key of ['rim', 'ribs', 'growth', 'fine']) out[key] = s[key].map(put);
  out.cells = s.cells.map((c) => c.map(put));
  return out;
}
