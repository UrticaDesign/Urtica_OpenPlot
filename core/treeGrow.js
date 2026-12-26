// core/treeGrow.js
// Trær etter art, regnet ut fra bunnen av. Kronens form, vinkelen på greinene og om kvistene henger eller peker
// opp følger beskrivelser av artene (se generators/credits.js). Målene er anslag. Hver grein vokser i rommet og
// ses rett fra siden. Høyden på treet er 1, foten står i (0, 0), og y peker opp. DOM-fri.

import { createNoise } from './noise.js';

const TAU = Math.PI * 2;
const GOLDEN = 2.39996;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const deg = (v) => (v * Math.PI) / 180;

// Halv bredde på kronen fra nederst (0) til øverst (1), der bredeste sted er 1
const dome = (t) => Math.sqrt(Math.max(0, 1 - ((t - 0.35) / (t < 0.35 ? 0.62 : 0.66)) ** 2));
const oval = (t) => Math.sqrt(Math.max(0, 1 - ((t - 0.45) / 0.57) ** 2));
const cone = (t) => Math.min(1, t / 0.05 + 0.75) * (1 - t) ** 0.85 + 0.02;
const pillar = (t) => Math.min(1, 0.5 + t * 2) * Math.min(1, (1 - t) * 2.6) ** 0.7;
const tuft = (t) => Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.56) ** 2));

/**
 * height: høyde mot de andre artene, wide: halv kronebredde av høyden, base: bar stamme, leader: hvor langt opp
 * stammen går, limbs: antall hovedgreiner, angle: vinkelen fra stammen nederst og øverst (°), tip: endene av
 * hovedgreinene (+ opp, − ned), gnarl: knudrete, side: vinkel på sidegreinene (°), twig: retningen på de fine
 * kvistene (+ opp, − henger), long: lengde på kvistene, girth: tykkelse på stammen, leaf: størrelse på bladklynger.
 */
export const TREES = {
  oak: { height: 0.9, wide: 0.5, base: 0.2, leader: 0.46, limbs: 22, angle: [82, 22], tip: 0.35, gnarl: 1, side: 58, twig: 0.25, long: 1, girth: 0.052, leaf: 1.1, form: dome, leafForm: 'oval' },
  beech: { height: 1, wide: 0.36, base: 0.2, leader: 0.68, limbs: 26, angle: [66, 14], tip: 0.1, gnarl: 0.3, side: 44, twig: 0.1, long: 1, girth: 0.04, leaf: 0.95, form: dome, leafForm: 'oval' },
  birch: { height: 0.85, wide: 0.24, base: 0.2, leader: 1, limbs: 26, angle: [44, 18], tip: -0.5, gnarl: 0.3, side: 36, twig: -1.5, long: 1.7, girth: 0.024, leaf: 0.75, form: oval, leafForm: 'birch' },
  ash: { height: 1, wide: 0.3, base: 0.26, leader: 0.75, limbs: 19, angle: [58, 18], tip: 0.9, gnarl: 0.35, side: 50, twig: 0.9, long: 0.9, girth: 0.036, leaf: 1, form: oval, opposite: true, sparse: 0.72, leafForm: 'willow' },
  elm: { height: 0.95, wide: 0.36, base: 0.28, leader: 0.45, limbs: 20, angle: [48, 10], tip: -0.55, gnarl: 0.55, side: 46, twig: -0.2, long: 1, girth: 0.042, leaf: 0.95, form: (t) => dome(clamp(t * 0.8, 0, 1)), leafForm: 'oval' },
  lime: { height: 0.95, wide: 0.33, base: 0.14, leader: 0.78, limbs: 26, angle: [80, 18], tip: -0.35, gnarl: 0.35, side: 42, twig: 0.35, long: 0.95, girth: 0.04, leaf: 1.05, form: oval, leafForm: 'heart' },
  maple: { height: 0.85, wide: 0.38, base: 0.2, leader: 0.55, limbs: 22, angle: [68, 14], tip: 0.3, gnarl: 0.35, side: 48, twig: 0.35, long: 0.85, girth: 0.042, leaf: 1.3, form: dome, opposite: true, sparse: 0.85, leafForm: 'heart' },
  aspen: { height: 0.8, wide: 0.22, base: 0.36, leader: 0.94, limbs: 20, angle: [70, 28], tip: 0.35, gnarl: 0.35, side: 50, twig: 0.3, long: 0.8, girth: 0.026, leaf: 0.9, form: oval, sparse: 0.8, leafForm: 'heart' },
  rowan: { height: 0.5, wide: 0.36, base: 0.2, leader: 0.5, limbs: 15, angle: [48, 12], tip: 0.35, gnarl: 0.3, side: 42, twig: 0.4, long: 0.9, girth: 0.034, leaf: 1.4, form: oval, leafForm: 'willow' },
  poplar: { height: 1, wide: 0.1, base: 0.06, leader: 1, limbs: 44, angle: [24, 10], tip: 0.5, gnarl: 0.15, side: 22, twig: 1, long: 1, girth: 0.03, leaf: 0.75, form: pillar, leafForm: 'birch' },
  weepingWillow: { height: 0.6, wide: 0.45, base: 0.2, leader: 0.45, limbs: 20, angle: [58, 12], tip: -1, gnarl: 0.45, side: 40, twig: -3.2, long: 2.6, girth: 0.05, leaf: 0.7, form: dome, leafForm: 'willow' },
  spruce: { height: 1, wide: 0.23, base: 0.04, leader: 1, limbs: 74, angle: [104, 48], tip: 0.45, gnarl: 0.12, side: 48, twig: -0.35, long: 0.75, girth: 0.024, leaf: 0.42, form: cone, whorl: 5, needles: true, leafForm: 'willow' },
  weepingSpruce: { height: 1, wide: 0.19, base: 0.05, leader: 1, limbs: 62, angle: [106, 50], tip: 0.55, gnarl: 0.12, side: 70, twig: -3, long: 1.15, girth: 0.024, leaf: 0.4, form: cone, whorl: 5, needles: true, leafForm: 'willow' },
  pine: { height: 0.9, wide: 0.27, base: 0.52, leader: 0.92, limbs: 24, angle: [92, 30], tip: 0.5, gnarl: 0.9, side: 48, twig: 0.8, long: 0.7, girth: 0.036, leaf: 1.15, form: tuft, tufts: true, needles: true, leafForm: 'willow' },
  larch: { height: 0.95, wide: 0.19, base: 0.12, leader: 1, limbs: 46, angle: [92, 50], tip: 0.6, gnarl: 0.3, side: 55, twig: -0.9, long: 0.75, girth: 0.026, leaf: 0.45, form: (t) => cone(t) * 0.75 + oval(t) * 0.25, needles: true, leafForm: 'willow' },
};
export const TREE_KINDS = Object.keys(TREES);
export const TREE_FANTASIES = ['curl', 'angular', 'twist', 'weep'];

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const len3 = (v) => Math.hypot(...v);
const unit = (v) => {
  const l = len3(v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** En retning som står `angle` ut fra `d`, dreid `roll` rundt den. */
function sideways(d, angle, roll) {
  const u = unit(cross(d, Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(d, u);
  const side = add([u[0] * Math.cos(roll), u[1] * Math.cos(roll), u[2] * Math.cos(roll)], v, Math.sin(roll));
  return unit(add([d[0] * Math.cos(angle), d[1] * Math.cos(angle), d[2] * Math.cos(angle)], side, Math.sin(angle)));
}

/**
 * Ett tre.
 * @param {string} kind  nøkkel i TREES
 * @param {object} o
 * @param {number} o.level  1–4: hvor mange ledd med greiner som tegnes
 * @param {number} o.age  0 (ungt) – 1 (gammelt)
 * @param {number} o.uneven  0–1: skjevhet og ulike greiner
 * @param {number} o.density  0,3–2: hvor tett greinene sitter
 * @param {number} o.wind  −1–1
 * @param {number} o.broken  0–1: andel hovedgreiner som er knekt
 * @param {number} o.fantasy  0–1, o.fantasyForm: en av TREE_FANTASIES
 * @returns {{branches: Array<{pts, r, parent, order, len}>, tips: Array<[x, y, størrelse]>}}
 */
export function growTree(kind, { rng, level = 3, age = 0.6, uneven = 0.4, density = 1, wind = 0, broken = 0, fantasy = 0, fantasyForm = 'curl' }) {
  const T = TREES[kind];
  const noise = createNoise(rng.int(1, 1e6));
  const wide = T.wide * mix(0.72, 1.1, age);
  const base = clamp(T.base * mix(0.6, 1.15, age), 0.02, 0.7);
  const gnarl = T.gnarl * mix(0.5, 1.2, age) + uneven * 0.25;
  const curl = fantasyForm === 'curl' ? fantasy : 0;
  const angular = fantasyForm === 'angular' ? fantasy : 0;
  const twist = fantasyForm === 'twist' ? fantasy : 0;
  const weep = fantasyForm === 'weep' ? fantasy : 0;
  const sway = uneven * (T.leader === 1 ? 0.35 : 1);
  const lean = sway * rng.range(-0.09, 0.09);
  const bend = sway * rng.range(-0.05, 0.05);
  const heavy = rng.range(0, TAU); // den siden av kronen som er størst
  const branches = [];
  const top = clamp(T.leader * mix(1.12, 0.92, age), 0.2, 1);

  // Stammen
  const trunk = [];
  const turns = twist * 3.5;
  for (let i = 0; i <= 60; i++) {
    const y = (top * i) / 60;
    const wob = 0.012 * gnarl * Math.min(1, y * 6);
    const a = y * TAU * turns;
    trunk.push([lean * y + bend * Math.sin(y * 5) + wob * noise.simplex2(y * 4, 3) + twist * 0.05 * Math.sin(a) * Math.min(1, y * 5), y, wob * noise.simplex2(y * 4, 9) + twist * 0.05 * Math.cos(a) * Math.min(1, y * 5)]);
  }
  branches.push({ pts: trunk, parent: -1, at: 0, order: 0 });
  const trunkAt = (y) => clamp(Math.round((y / top) * 60), 0, 60);

  /** Lar en grein vokse skritt for skritt. rise: retningen den søker mot, + opp og − ned. */
  const shoot = (from, dir, length, steps, rise, rough, order, parent, at) => {
    const pts = [from];
    let p = from;
    let d = dir;
    const h = length / steps;
    const seed = branches.length * 0.37;
    const way = rng.bool(0.5) ? 1 : -1;
    for (let i = 0; i < steps; i++) {
      const f = (i + 1) / steps;
      d = [d[0] + rough * 0.42 * noise.simplex2(seed, i * 0.55), d[1] + rise * (0.35 + f) * (2.2 / steps) + rough * 0.42 * noise.simplex2(seed + 50, i * 0.55), d[2] + rough * 0.42 * noise.simplex2(seed + 90, i * 0.55)];
      d = unit(d);
      if (curl) {
        const a = (way * curl * f * f * 9 * (order > 1 ? 1.4 : 1)) / steps * 2;
        d = [d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a), d[2]];
      }
      let q = d;
      if (angular) {
        const flat = Math.atan2(d[1], d[0]);
        const snap = Math.round(flat / (Math.PI / 4)) * (Math.PI / 4);
        const a = mix(flat, snap, Math.min(1, angular * 1.5));
        const l = Math.hypot(d[0], d[1]);
        q = [Math.cos(a) * l, Math.sin(a) * l, d[2]];
      }
      p = add(p, q, h);
      if (p[1] < 0.012) break; // kvistene stopper ved bakken
      pts.push(p);
    }
    if (pts.length < 2) return null;
    const b = { pts, parent, at, order };
    branches.push(b);
    return b;
  };

  // Hovedgreinene
  const n = Math.max(3, Math.round(T.limbs * mix(0.75, 1.1, age) * density ** 0.7));
  const spin = rng.range(0, TAU);
  const limbs = [];
  for (let i = 0; i < n; i++) {
    const whorl = T.whorl ? Math.floor(i / T.whorl) : i;
    const rows = T.whorl ? Math.ceil(n / T.whorl) : n;
    const t = clamp((whorl + 0.5 + rng.range(-0.3, 0.3) * (T.whorl ? 0.4 : 1)) / rows, 0.01, 0.99);
    const az = spin + (T.whorl ? (i % T.whorl) * (TAU / T.whorl) + whorl * 0.7 : i * GOLDEN) + rng.range(-0.35, 0.35);
    const lop = 1 + uneven * (0.25 * Math.cos(az - heavy) + rng.range(-0.4, 0.1));
    const reach = Math.max(0.012, wide * T.form(t) * lop);
    const a = deg(mix(T.angle[0], T.angle[1], t ** 0.8) + rng.range(-9, 9) * (0.4 + uneven));
    const out = [Math.cos(az), 0, Math.sin(az)];
    let dir = unit([out[0] * Math.sin(a), Math.cos(a), out[2] * Math.sin(a)]);
    let y;
    let long;
    let rise = T.tip * 0.5;
    if (T.leader === 1) {
      // Gjennomgående stamme: greina starter i sin egen høyde
      y = base + (top - base) * t ** 1.02;
      long = (Math.min(reach / Math.max(0.15, Math.sin(a)), Math.max(0.012, 1.02 - y) / Math.max(0.05, Math.cos(a))) + 0.004) * 1.05;
    } else {
      // Kronen deler seg: greina starter lavere enn den ender, og de øverste går ut fra toppen av stammen
      const end = base + (1 - base) * t;
      y = clamp(end - reach / Math.tan(Math.max(0.12, Math.min(1.45, a))), mix(base * 0.95, top, t * 0.85), top);
      const aim = [out[0] * reach, end - y, out[2] * reach];
      long = len3(aim) * 1.05;
      dir = unit(add(unit(aim), [out[0], -T.tip * 0.45, out[2]], 0.28));
      rise = T.tip * 0.22;
    }
    if (weep) rise -= weep * 2;
    const at = trunkAt(y);
    let cut = 1;
    if (rng.range(0, 1) < broken * 0.8) cut = rng.range(0.18, 0.5);
    const b = shoot(trunk[at], dir, long * cut, Math.max(4, Math.round((T.whorl ? 9 : 16) * cut + 1)), rise, gnarl * 0.55, 1, 0, at);
    if (b) limbs.push([branches.length - 1, long * cut, cut < 1]);
  }

  // Sidegreiner i flere ledd
  const deep = level >= 4 ? 4 : 3;
  const slim = T.whorl ? 0.8 : 1;
  const perStep = [0, 0, 11 * (T.whorl ? 1.3 : 1), T.whorl ? 5 : 6.5, 4];
  let queue = limbs;
  for (let order = 2; order <= deep; order++) {
    const after = [];
    for (const [index, L, cut] of queue) {
      const mother = branches[index];
      const usual = order === 2 ? Math.max(wide, 0.2) : Math.max(wide, 0.2) * 0.5;
      const count = Math.max(1, Math.round(perStep[order] * density * (T.sparse ?? 1) * clamp(L / usual, 0.25, 1.35)));
      for (let k = 0; k < count; k++) {
        const s = clamp(mix(order === 2 ? 0.2 : 0.12, 1, (k + rng.range(0.2, 0.9)) / count), 0.05, 1);
        const at = Math.min(mother.pts.length - 1, Math.max(1, Math.round(s * (mother.pts.length - 1))));
        const d = unit(add(mother.pts[at], mother.pts[at - 1], -1));
        const pair = T.opposite && order > 2 ? [0, Math.PI] : [0];
        const roll = T.tufts ? rng.range(0, TAU) : (k % 2 ? Math.PI : 0) + rng.gaussian(0, 0.55);
        for (const half of pair) {
          const last = order >= 3;
          const l = L * slim * (order === 2 ? 0.62 : 0.46) * (1 - 0.62 * s) * rng.range(0.65, 1.25) * (last ? T.long : mix(1, T.long, 0.35)) * (1 + weep * 0.8);
          if (l < 0.004) continue;
          const b = shoot(mother.pts[at], sideways(d, deg(T.side * rng.range(0.7, 1.15)), roll + half), l, order === 2 ? 9 : last && Math.abs(T.twig) > 1 ? 9 : 6, (last ? T.twig : T.twig * 0.45) * 0.42 - weep * 2.2, gnarl * (last ? 0.5 : 0.7), order, index, at);
          if (b && order < deep) after.push([branches.length - 1, l, cut]);
        }
      }
    }
    queue = after;
  }

  // Tykkelsen: hver grein er så tykk at den bærer alle kvistene lenger ute
  const POWER = 2.35;
  const load = branches.map((b) => new Float64Array(b.pts.length));
  for (let i = branches.length - 1; i >= 0; i--) {
    const b = branches[i];
    const w = load[i];
    if (b.order >= 4) {
      w.fill(0.3);
      continue;
    }
    w[w.length - 1] += 1;
    for (let k = w.length - 2; k >= 0; k--) w[k] += w[k + 1] + 0.6;
    if (b.parent >= 0) load[b.parent][b.at] += w[0];
  }
  const thick = (T.girth * 0.55 * mix(0.55, 1.25, age)) / load[0][0] ** (1 / POWER);
  branches.forEach((b, i) => {
    b.r = Array.from(load[i], (v, k) => thick * v ** (1 / POWER) * (i ? 1 : (1 - 0.18 * (k / 60)) * (1 + 0.45 * Math.exp(-b.pts[k][1] / (T.girth * 0.55)))));
  });

  // Vinden bøyer mest øverst og ytterst
  const blow = ([x, y, z]) => [x + wind * (0.2 * y * y + 0.35 * Math.max(0, -x * Math.sign(wind)) * y), y - Math.abs(wind) * 0.06 * y * y, z];
  for (const b of branches) {
    b.pts = b.pts.map((q) => (wind ? blow(q) : q));
    b.len = b.pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - b.pts[i][0], q[1] - b.pts[i][1]), 0);
  }
  // Der bladene sitter: langs de fine kvistene
  const tips = [];
  for (const b of branches) {
    if (b.order < 2 || (b.order === 2 && T.needles && !T.tufts && b.len < 0.01)) continue;
    const step = T.needles && !T.tufts ? 1 : 2;
    for (let k = b.pts.length - 1; k > (T.tufts ? b.pts.length * 0.6 : 0); k -= step) tips.push([b.pts[k][0], b.pts[k][1], T.leaf]);
  }
  return { branches: branches.map(({ pts, r, parent, order, len }) => ({ pts: pts.map(([x, y]) => [x, y]), r, parent, order, len })), tips };
}
