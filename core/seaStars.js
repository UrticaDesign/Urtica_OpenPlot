// core/seaStars.js
// Sjøstjerner, slangestjerner, medusahode og sjøliljer: slektningene til kråkebollene, med fem stråler eller flere.
// Hver arm er en bue som bøyer seg litt forskjellig hos hvert dyr. Fakta: se «Kreditering». Formene er anslag, ikke
// målinger. Radien på skiven eller kronen er 1. DOM-fri.

import { along, band, circle, clamp, curve, dream, mix } from './echinoParts.js';

const TAU = Math.PI * 2;

/** arms: antall armer. reach: lengden på armene, i skiveradier. w: halv bredde ved roten. */
export const STARS = {
  asterias: { type: 'star', arms: 5, reach: 4.5, w: 0.98, tips: 0.2 },
  crossaster: { type: 'star', arms: [10, 13], reach: 2.05, w: 0.31, tips: 0.3, brushes: true },
  ophiothrix: { type: 'brittle', arms: 5, reach: 10, w: 0.27, spines: 3 },
  medusa: { type: 'basket', arms: 5, reach: 1.5, w: 0.3 },
  antedon: { type: 'feather', arms: 10, reach: 7, w: 0.17, cirri: 20 },
  encrinus: { type: 'lily', arms: 10, stem: 8.5, fossil: true },
  pentacrinites: { type: 'lily', arms: 10, stem: 10, whorls: true, open: true, fossil: true },
};

/** Ett dyr. Gir delene i dyret (core/echinoParts.js), i skiveradier. Samme valg som urchin i core/seaUrchins.js. */
export function star(kind, options) {
  const spec = STARS[kind];
  const o = { mm: 20, level: 3, natural: 0.6, missing: 0, fantasy: 0, form: '', long: 1, gap: 0.55, ...options };
  const f = (name) => (o.form === name ? o.fantasy : 0);
  const usual = Array.isArray(spec.arms) ? Math.round(o.rng.range(...spec.arms)) : spec.arms;
  const base = spec.type === 'feather' || spec.type === 'lily' ? 5 : usual;
  const few = f('rays') ? (usual > 6 ? [8, 9, 14, 16, 18, 21, 24, 28] : [3, 4, 6, 7, 8, 9, 11, 13])[Math.min(7, Math.floor(o.fantasy * 7.99))] : base;
  const parts = { star: starfish, brittle, basket, feather, lily }[spec.type](spec, { ...o, arms: few, twist: f('twist'), ends: o.form === 'twigs' || o.form === 'curls' ? o.fantasy : 0 });
  return parts;
}

/** Buen til en arm: rett eller svakt S-formet, og vridd når fantasien vil. */
function armCurve(from, a, length, { natural, twist, rng, sway = 1, steps = 40 }) {
  const [p, q, r] = [rng.range(-1, 1), rng.range(-1, 1), rng.range(0, TAU)];
  const k = (natural * sway) / length;
  return curve(from, a, length, (t) => k * (p * 0.75 + q * 1.7 * Math.sin(t * 5 + r)) * (0.3 + t) + (twist * 3.4 * (0.35 + t)) / length, steps);
}

function starfish(spec, { arms, mm, level, natural, missing, twist, ends, form, long, gap, rng }) {
  const turn = -Math.PI / 2 + rng.range(-0.2, 0.2) * natural;
  const part = TAU / arms;
  const w0 = Math.min(spec.w, Math.tan(part / 2) * 1.02 * (arms > 8 ? 1.05 : 1.35));
  const list = Array.from({ length: arms }, (_, k) => {
    // En arm som er i ferd med å vokse ut igjen, er kortere
    const regrown = rng.random() < 0.05 * natural + missing * 0.5 ? rng.range(0.25, 0.6) : 1;
    const far = spec.reach * long * (1 + rng.range(-0.07, 0.07) * natural) * regrown;
    const a = turn + k * part + rng.range(-0.05, 0.05) * natural;
    const path = armCurve([0, 0], a, far, { natural, twist: twist * (spec.brushes ? 0.35 : 1), rng, sway: spec.brushes ? 0.5 : 1 });
    const width = (t) => w0 * regrown ** 0.4 * (1 - (1 - spec.tips) * clamp((t - 0.12) / 0.88, 0, 1) ** 1.15) * (1 + 0.06 * Math.sin(Math.PI * clamp(t * 1.6, 0, 1)));
    return { path, far, width, a };
  });
  // Omrisset går ut langs den ene siden av armen og tilbake langs den andre. Mellom armene møtes de i en bue.
  const ring = [];
  // Så langt ute at naboarmene ikke går inn i hverandre
  const start = (w0 / Math.tan(part / 2)) * 1.12;
  const deep = (w0 / Math.sin(part / 2)) * 0.98;
  const edge = (arm) => {
    const inner = Math.min(0.8, start / arm.far);
    return band(Array.from({ length: 34 }, (_, i) => along(arm.path, mix(inner, 1, i / 33)).p), (t) => arm.width(mix(inner, 1, t)), 'round').slice(0, -1);
  };
  const edges = list.map(edge);
  list.forEach((arm, k) => {
    const next = list[(k + 1) % arms];
    const out = edges[k];
    ring.push(...out);
    const [p, q] = [out[out.length - 1], edges[(k + 1) % arms][0]];
    const mid = (arm.a + next.a + (next.a < arm.a ? TAU : 0)) / 2;
    const c = [Math.cos(mid) * deep, Math.sin(mid) * deep];
    for (const t of [0.25, 0.5, 0.75]) ring.push([0, 1].map((i) => (1 - t) ** 2 * p[i] + 2 * t * (1 - t) * c[i] + t * t * q[i]));
  });
  ring.push(ring[0]);
  const lines = [];
  const put = (key, pl) => lines.push([key, pl]);
  const parts = [];
  const at = (arm, t, s) => {
    const { p, a } = along(arm.path, t);
    const w = arm.width(t) * s;
    return [p[0] - Math.sin(a) * w, p[1] + Math.cos(a) * w];
  };
  /** En kort pigg sett ovenfra: en liten ring, eller en dusk hos solstjernen. */
  const knob = (p, r, key = 'knobs') => {
    if (r * mm < 0.22) put(key, [p, [p[0] + 0.3 / mm, p[1]]]);
    else put(key, circle(p, r, r * mm > 1 ? 16 : 10));
  };
  const brush = (p, r, turned) => {
    if (r * mm < 0.45) return knob(p, r * 0.5);
    const n = r * mm > 1 ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const a = turned + (i / n) * TAU;
      put('spines', [[p[0] + Math.cos(a) * r * 0.35, p[1] + Math.sin(a) * r * 0.35], [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r]]);
    }
    if (r * mm > 0.9) knob(p, r * 0.3);
  };
  const taken = [];
  const free = (p, r) => {
    if (taken.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < r + q[2])) return false;
    taken.push([...p, r]);
    return true;
  };
  // Silplaten ligger litt til siden for midten, mellom to armer
  const m = list[0].a + part / 2;
  const plate = [Math.cos(m) * 0.52, Math.sin(m) * 0.52];
  if (level > 1) {
    put('main', circle(plate, 0.13, 20));
    if (0.13 * mm > 1.2) for (let i = 0; i < 7; i++) put('fine', [[plate[0] + Math.cos(i * 0.9) * 0.03, plate[1] + Math.sin(i * 0.9) * 0.03], [plate[0] + Math.cos(i * 0.9 + 0.3) * 0.105, plate[1] + Math.sin(i * 0.9 + 0.3) * 0.105]]);
    taken.push([...plate, 0.15]);
  }
  const step = Math.max(spec.brushes ? 0.13 : 0.15, (gap * 1.7) / mm);
  if (spec.brushes) {
    // Nettet av lister på skiven, med dusker i knutene. Mørke og lyse ringer går rundt hele dyret.
    const spots = [];
    for (let r = step * 0.6; r < 1; r += step * 1.25) {
      const n = Math.max(5, Math.round((TAU * r) / (step * 1.25)));
      for (let i = 0; i < n; i++) spots.push([r, ((i + rng.range(-0.25, 0.25) * natural) / n) * TAU + r * 3]);
    }
    for (const [r, a] of spots) {
      const p = [Math.cos(a) * r, Math.sin(a) * r];
      if (free(p, step * 0.36)) brush(p, step * 0.5 * (r > 0.62 && r < 0.85 ? 1.05 : 0.8), a);
    }
    if (level > 2) {
      const dots = taken.slice(1);
      const joined = new Set();
      dots.forEach((p, i) => {
        const close = dots.map((q, j) => [Math.hypot(q[0] - p[0], q[1] - p[1]), j]).filter(([d, j]) => j !== i && d < step * 1.9).sort((a, b) => a[0] - b[0]).slice(0, 3);
        for (const [d, j] of close) {
          const key = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (joined.has(key) || d * mm < 1.6) continue;
          joined.add(key);
          const q = dots[j];
          put('fine', [0.3, 0.7].map((t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)]));
        }
      });
    }
  }
  for (const arm of list) {
    const n = Math.max(6, Math.round(arm.far / step));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      if (spec.brushes && t * arm.far < 1) continue;
      const w = arm.width(t);
      if (!spec.brushes) {
        // En rad store pigger langs midten av armen
        const p = at(arm, t, rng.range(-0.06, 0.06) * natural);
        if (t > 0.08 && free(p, step * 0.32)) knob(p, step * mix(0.36, 0.2, t));
      }
      const across = Math.max(spec.brushes ? 1 : 2, Math.round((w * 2) / step));
      for (let j = 0; j < across; j++) {
        const s = ((j + 0.5) / across) * 2 - 1 + (rng.range(-0.3, 0.3) * natural) / across;
        if (Math.abs(s) > 0.93) continue;
        const p = at(arm, t + rng.range(-0.3, 0.3) / n, s);
        const r = step * (spec.brushes ? 0.42 : 0.17) * rng.range(0.8, 1.15);
        if (spec.brushes ? free(p, r * 0.8) : level > 1 && free(p, r * 1.5)) {
          if (spec.brushes) brush(p, r * mix(1, 0.7, t), rng.range(0, 1));
          else knob(p, r, Math.abs(s) > 0.7 ? 'knobs' : 'fine');
        }
      }
      // Pigger i kanten
      if (level > 1 && i && (!spec.brushes || t * arm.far > 1.05)) for (const d of [-1, 1]) {
        const { a } = along(arm.path, t);
        const p = at(arm, t, d);
        const b = a + d * (Math.PI / 2) * 0.8;
        const l = (spec.brushes ? 0.13 : 0.12) * mix(1, 0.6, t);
        if (l * mm > 0.5 && Math.hypot(...p) > 0.9) {
          const spread = spec.brushes ? [-0.35, 0, 0.35] : [rng.range(-0.2, 0.2)];
          for (const g of spread) parts.push({ z: -1, lines: [['spines', [p, [p[0] + Math.cos(b + g) * l, p[1] + Math.sin(b + g) * l]]]] });
        }
      }
    }
    // Furen langs midten av armen anes ovenfra
    if (level > 3 && !spec.brushes) for (const d of [-0.5, 0.5]) put('fine', Array.from({ length: 30 }, (_, i) => at(arm, mix(0.16, 0.94, i / 29), d)));
    if (ends) parts.push(...dream(arm.path.slice(20), arm.far * 0.6, along(arm.path, 1).a, { fantasy: ends, form, z: -0.5, mm, w: arm.width(1), rng }));
  }
  if (level > 1) knob([0.05, 0.03], 0.035, 'fine');
  parts.push({ ring, z: 0, round: true, lines, key: 'main' });
  return parts;
}

function brittle(spec, { arms, mm, level, natural, missing, twist, ends, form, long, gap, rng }) {
  const parts = [];
  const turn = -Math.PI / 2 + rng.range(-0.2, 0.2);
  const part = TAU / arms;
  for (let k = 0; k < arms; k++) {
    const a = turn + k * part;
    const far = spec.reach * long * rng.range(1 - 0.12 * natural, 1) * (rng.random() < missing * 0.6 ? rng.range(0.2, 0.6) : 1);
    const path = armCurve([Math.cos(a) * 0.62, Math.sin(a) * 0.62], a, far, { natural: 0.5 + natural, twist, rng, sway: 2.1, steps: 80 });
    const width = (t) => spec.w * (1 - 0.88 * t ** 0.9);
    const count = Math.max(10, Math.min(64, Math.round((far * mm) / Math.max(0.95, gap * 1.7))));
    for (let i = count - 1; i >= 0; i--) {
      const [t0, t1] = [i / count, (i + 1) / count];
      const [p, q] = [along(path, t0), along(path, t1)];
      const [w0, w1] = [width(t0) * 0.82, width(t1) * 1.1];
      const c = [[p.p, p.a, -w0], [p.p, p.a, w0], [q.p, q.a, w1], [q.p, q.a, -w1]].map(([r, b, w]) => [r[0] - Math.sin(b) * w, r[1] + Math.cos(b) * w]);
      const bulge = [q.p[0] + Math.cos(q.a) * w1 * 0.28, q.p[1] + Math.sin(q.a) * w1 * 0.28];
      const z = -0.1 - k * 0.1 - t0 * 0.05;
      const lines = level > 2 && w0 * mm > 0.7 ? [['fine', [p.p, bulge]]] : [];
      if (width(t0) * mm > 0.24) parts.push({ ring: [c[0], c[1], c[2], bulge, c[3], c[0]], z, key: 'main', lines });
      else if (i % 2 === 0 || i === count - 1) parts.push({ z, lines: [['main', [p.p, along(path, Math.min(1, t1 + 1 / count)).p]]] });
      // Sju par pigger på hvert ledd. Ovenfra synes tre av dem.
      const n = level > 1 ? Math.min(spec.spines, Math.max(1, Math.floor((far * mm) / count / (gap * 0.75)))) : 1;
      const l = 0.52 * (1 - 0.62 * t0) * (1 + 0.5 * ends);
      if (l * mm > 0.6) for (const d of [-1, 1]) for (let j = 0; j < n; j++) {
        const s = along(path, mix(t0, t1, (j + 0.5) / n));
        const b = s.a + d * (1.25 + rng.range(-0.16, 0.16) - j * 0.12);
        const w = width(t0) * 0.95;
        const from = [s.p[0] - Math.sin(s.a) * w * d, s.p[1] + Math.cos(s.a) * w * d];
        parts.push({ z: z - 0.02, lines: [['spines', [from, [from[0] + Math.cos(b) * l, from[1] + Math.sin(b) * l]]]] });
      }
    }
    if (ends) parts.push(...dream(path.slice(56), far * 0.4, along(path, 1).a, { fantasy: ends, form, z: -0.05, mm, w: 0.1, rng }));
  }
  // Skiven: en rund femkant med ti nakne plater og korte pigger mellom
  const ring = Array.from({ length: 91 }, (_, i) => {
    const a = (i / 90) * TAU;
    const r = 1 + 0.07 * Math.cos(arms * (a - turn - part / 2)) + (i % 90 ? 0.012 * natural * Math.sin(a * 9 + 1) : 0.012 * natural * Math.sin(1));
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const lines = [];
  for (let k = 0; k < arms; k++) for (const d of [-1, 1]) {
    const a = turn + k * part;
    const h = Math.min(0.42, part * 0.4);
    const tri = [[0.94, d * 0.05], [0.93, d * h * 0.9], [0.8, d * h], [0.4, d * h * 0.55], [0.44, d * 0.07], [0.94, d * 0.05]];
    if (level > 1) lines.push(['main', tri.map(([r, b]) => [Math.cos(a + b) * r, Math.sin(a + b) * r])]);
  }
  if (level > 1) {
    const step = Math.max(0.11, (gap * 1.8) / mm);
    for (let r = 0; r < 0.95; r += step) {
      const n = Math.max(1, Math.round((TAU * r) / step));
      for (let i = 0; i < n; i++) {
        const a = ((i + rng.range(-0.3, 0.3)) / n) * TAU;
        const off = Math.abs(((((a - turn) / part) % 1) + 1.5) % 1 - 0.5) * part;
        if (r > 0.36 && off < Math.min(0.42, part * 0.4) + 0.06 / Math.max(r, 0.1)) continue;
        const p = [Math.cos(a) * r, Math.sin(a) * r];
        lines.push(['knobs', 0.03 * mm > 0.25 ? circle(p, 0.03, 8) : [p, [p[0] + 0.35 / mm, p[1]]]]);
      }
    }
  }
  parts.push({ ring, z: 1, round: true, key: 'main', lines });
  return parts;
}

function basket(spec, { arms, mm, level, natural, missing, twist, ends, form, long, rng }) {
  const parts = [];
  const turn = -Math.PI / 2 + rng.range(-0.3, 0.3) * natural;
  const part = TAU / arms;
  // Hver arm deler seg i to om og om igjen, og ytterst krøller de seg innover
  const grow = (from, a, l, w, depth, side, z) => {
    if (rng.random() < missing * 0.25 && depth > 1) return;
    const tip = l * mm < 1.6 || depth > 7;
    const bend = side * (tip ? 3.4 : 0.25) + rng.range(-0.55, 0.55) * natural + twist * 1.5;
    const path = curve(from, a, tip ? l * 1.7 : l, (t) => (bend * (tip ? 0.4 + 1.5 * t : 1)) / (tip ? l * 1.7 : l), tip ? 12 : 10);
    if (w * mm < 0.3) parts.push({ z, lines: [[depth > 4 ? 'spines' : 'main', path]] });
    else {
      const lines = [];
      const n = Math.floor((l * mm) / 1.3);
      if (level > 2 && w * mm > 0.55) for (let i = 1; i < n; i++) {
        const { p, a: b } = along(path, i / n);
        lines.push(['fine', [-0.9, 0, 0.9].map((s) => [p[0] - Math.sin(b) * w * s * 0.9 + Math.cos(b) * w * 0.25 * (1 - s * s), p[1] + Math.cos(b) * w * s * 0.9 + Math.sin(b) * w * 0.25 * (1 - s * s)])]);
      }
      parts.push({ ring: band(path, (t) => w * (1 - 0.2 * t), 'round'), z, key: 'main', lines });
    }
    const end = along(path, 1);
    if (tip) {
      if (ends) parts.push(...dream(path, l, end.a, { fantasy: ends, form, z: z - 0.01, mm, rng }));
      return;
    }
    const open = 0.52 * (0.92 ** depth) * rng.range(0.85, 1.15);
    for (const d of [-1, 1]) grow(end.p, end.a + d * open, l * rng.range(0.74, 0.88) * (d === side ? 0.93 : 1), w * 0.72, depth + 1, d, z - 0.1 - (d > 0 ? 0.01 : 0));
  };
  for (let k = 0; k < arms; k++) {
    const a = turn + k * part;
    // Armene er delt allerede ved skiven
    for (const d of [-1, 1]) grow([Math.cos(a) * 0.86, Math.sin(a) * 0.86], a + d * Math.min(0.34, part * 0.27), spec.reach * long * 0.78, spec.w * Math.min(1, 5 / arms), 1, d, -0.1);
  }
  const ring = Array.from({ length: 101 }, (_, i) => {
    const a = (i / 100) * TAU;
    const r = 1 - 0.1 * Math.max(0, Math.cos(arms * (a - turn - part / 2))) ** 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const lines = [];
  // Ti ribber på skiven, to mot hver arm
  if (level > 1) for (let k = 0; k < arms; k++) for (const d of [-1, 1]) {
    const a = turn + k * part + d * part * 0.16;
    lines.push(['main', band([0.2, 0.45, 0.7, 0.95].map((r) => [Math.cos(a) * r, Math.sin(a) * r]), (t) => 0.045 + 0.06 * t, 'flat')]);
  }
  if (level > 2) for (let i = 0; i < 90; i++) {
    const [r, a] = [Math.sqrt(rng.random()) * 0.88, rng.range(0, TAU)];
    lines.push(['knobs', circle([Math.cos(a) * r, Math.sin(a) * r], 0.016, 7)]);
  }
  parts.push({ ring, z: 1, round: true, key: 'main', lines });
  return parts;
}

/** En arm med finner på begge sider, som hos fjærstjerner og sjøliljer. */
function plume(parts, path, { w, pinnule, mm, gap, z, level, rng, natural, curl = 0.5, ends = 0, form }) {
  const l = path.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) : 0), 0);
  const width = (t) => w * (1 - 0.75 * t);
  const n = Math.max(8, Math.min(90, Math.round((l * mm) / (gap * 1.55))));
  const lines = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const { p, a } = along(path, t);
    // Leddene er skrå, og finnene sitter vekselvis til høyre og venstre
    const d = i % 2 ? 1 : -1;
    const s = width(t);
    if (level > 1 && s * mm > 0.45) lines.push(['fine', [[p[0] - Math.sin(a) * s * -1 - Math.cos(a) * s * 0.4 * d, p[1] + Math.cos(a) * s * -1 - Math.sin(a) * s * 0.4 * d], [p[0] - Math.sin(a) * s + Math.cos(a) * s * 0.4 * d, p[1] + Math.cos(a) * s + Math.sin(a) * s * 0.4 * d]]]);
    const far = pinnule * Math.sin(Math.PI * clamp(0.16 + 0.8 * t, 0, 1)) ** 0.7 * rng.range(1 - 0.12 * natural, 1 + 0.06 * natural);
    if (far * mm < 0.7) continue;
    const b = a + d * 0.95;
    const from = [p[0] - Math.sin(a) * s * d, p[1] + Math.cos(a) * s * d];
    parts.push({ z: z - 0.02, lines: [['spines', curve(from, b, far, () => (-d * curl) / far, 6)]] });
  }
  if (w * mm > 0.3) parts.push({ ring: band(path, width, 'round'), z, key: 'main', lines });
  else parts.push({ z, lines: [['main', path]] });
  if (ends) parts.push(...dream(path.slice(Math.floor(path.length * 0.55)), l * 0.45, along(path, 1).a, { fantasy: ends, form, z: z - 0.01, mm, w, rng }));
}

function feather(spec, { arms, mm, level, natural, missing, twist, ends, form, long, gap, rng }) {
  const parts = [];
  const count = arms * 2;
  // Sett litt fra siden: armene brer seg som en vifte rundt den lille skålen
  for (let k = 0; k < count; k++) {
    if (rng.random() < missing * 0.7) continue;
    const s = ((k + 0.5) / count) * 2 - 1;
    const a = -Math.PI / 2 + s * 2.02 + rng.range(-0.05, 0.05) * natural;
    const far = spec.reach * long * (1 - 0.1 * Math.abs(s)) * rng.range(1 - 0.12 * natural, 1);
    const bend = -s * 1.1 + rng.range(-0.45, 0.45) * natural + twist * 2.6;
    const path = curve([Math.cos(a) * 0.55, Math.sin(a) * 0.5], a, far, (t) => (bend * (0.25 + 1.5 * t)) / far, 50);
    plume(parts, path, { w: spec.w * Math.min(1, 14 / count), pinnule: 1.25, mm, gap, z: k % 2 ? -0.1 : -0.3, level, rng, natural, ends, form });
  }
  // Cirrene er korte, leddede gripearmer under skålen
  for (let k = 0; k < spec.cirri; k++) {
    if (rng.random() < missing * 0.7) continue;
    const s = ((k + 0.5) / spec.cirri) * 2 - 1;
    const a = Math.PI / 2 - s * 1.15;
    const far = rng.range(1.5, 2.1);
    const path = curve([-Math.sin(-s) * 0.42, 0.34], a, far, (t) => ((s > 0 ? 1 : -1) * 1.9 * t ** 2 + rng.range(-0.2, 0.2) * natural) / far * 1.6, 16);
    const lines = level > 2 && 0.07 * mm > 0.35 ? Array.from({ length: 11 }, (_, i) => {
      const { p, a: b } = along(path, (i + 1) / 12);
      return ['fine', [[p[0] + Math.sin(b) * 0.06, p[1] - Math.cos(b) * 0.06], [p[0] - Math.sin(b) * 0.06, p[1] + Math.cos(b) * 0.06]]];
    }) : [];
    if (0.07 * mm > 0.3) parts.push({ ring: band(path, (t) => 0.07 * (1 - 0.6 * t), 'point'), z: 0.5 + (k % 3) * 0.1, key: 'main', lines });
    else parts.push({ z: 0.5, lines: [['main', path]] });
  }
  const cup = [[-0.62, -0.42], [-0.3, -0.56], [0, -0.6], [0.3, -0.56], [0.62, -0.42], [0.52, 0.02], [0.34, 0.4], [0, 0.54], [-0.34, 0.4], [-0.52, 0.02], [-0.62, -0.42]];
  parts.push({ ring: rounded(cup), z: 1, round: true, key: 'main', lines: level > 1 ? [-0.3, 0, 0.3].map((x) => ['fine', [[x, -0.5], [x * 0.8, 0.1]]]) : [] });
  return parts;
}
/** Runder av hjørnene i en ring (Chaikin). */
function rounded(ring, times = 3) {
  let pts = ring.slice(0, -1);
  for (let k = 0; k < times; k++) pts = pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return [[mix(p[0], q[0], 0.25), mix(p[1], q[1], 0.25)], [mix(p[0], q[0], 0.75), mix(p[1], q[1], 0.75)]];
  });
  return [...pts, pts[0]];
}

function lily(spec, { arms, mm, level, natural, missing, twist, ends, form, long, gap, rng }) {
  const parts = [];
  const count = arms * 2;
  // Stilken bøyer seg nedover fra skålen
  const length = spec.stem;
  const [p, q] = [rng.range(-1, 1) * natural, rng.range(-1, 1) * natural];
  const stem = curve([0, 0.85], Math.PI / 2, length, (t) => (p * 1.3 * Math.cos(t * 4) + q * 1.8 * t) / length, 60);
  const thick = spec.whorls ? 0.27 : 0.3;
  // Skiver i stilken: hver fjerde er større hos Encrinus, og femkantede med kranser av cirrer hos Pentacrinites
  const discs = Math.max(12, Math.min(90, Math.round((length * mm) / Math.max(1.05, gap * 1.9))));
  for (let i = 0; i < discs; i++) {
    const [t0, t1] = [i / discs, (i + 1) / discs];
    const [a, b] = [along(stem, t0), along(stem, t1)];
    const big = i % 4 === 1;
    const w = thick * (big ? 1.32 : i % 2 ? 1.06 : 0.92) * (spec.whorls ? 0.95 : 1) * (1 - 0.15 * t0);
    const side = (r, k) => [r.p[0] - Math.sin(r.a) * k, r.p[1] + Math.cos(r.a) * k];
    const mid = { p: [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2], a: (a.a + b.a) / 2 };
    const ring = [side(a, -w * 0.88), side(a, w * 0.88), side(mid, w), side(b, w * 0.88), side(b, -w * 0.88), side(mid, -w), side(a, -w * 0.88)];
    const lines = [];
    // Hos Pentacrinites synes kantene på den stjerneformede stilken
    if (spec.whorls && level > 1 && w * mm > 1) for (const s of [-0.38, 0.38]) lines.push(['fine', [side(a, w * s), side(b, w * s)]]);
    parts.push({ ring, z: -0.5 - t0 * 0.1 + (big ? 0.001 : 0), key: 'main', lines });
    if (spec.whorls && i % 5 === 3) for (const s of [-1, 1]) for (const g of [0.35, 0.85]) {
      if (rng.random() < missing * 0.7) continue;
      const far = rng.range(1.5, 2.3);
      const cirrus = curve(side(mid, w * s * 0.9), mid.a + s * (Math.PI / 2 - g), far, (t) => ((s * 1.5 * (t - 0.2)) / far) * 1.2, 14);
      if (0.05 * mm > 0.3) parts.push({ ring: band(cirrus, (t) => 0.05 * (1 - 0.6 * t), 'point'), z: -0.75, key: 'spines', lines: [] });
      else parts.push({ z: -0.75, lines: [['spines', cirrus]] });
    }
  }
  if (!spec.whorls) {
    // Festet nederst er en liten, ujevn klump
    const { p: foot } = along(stem, 1);
    const lump = Array.from({ length: 13 }, (_, i) => [foot[0] + Math.cos((i / 13) * TAU) * rng.range(0.7, 1), foot[1] + 0.15 + Math.sin((i / 13) * TAU) * rng.range(0.32, 0.5)]);
    parts.push({ ring: rounded([...lump, lump[0]], 2), z: -0.4, round: true, key: 'main', lines: [] });
  }
  // Skålen av femkantede plater
  const cup = rounded([[-0.98, -0.1], [-0.5, -0.24], [0, -0.28], [0.5, -0.24], [0.98, -0.1], [0.92, 0.3], [0.62, 0.72], [0.3, 0.92], [-0.3, 0.92], [-0.62, 0.72], [-0.92, 0.3], [-0.98, -0.1]], 2);
  const plates = [];
  if (level > 1) plates.push([[-0.33, 0.9], [-0.42, 0.55], [0, 0.4], [0.42, 0.55], [0.33, 0.9]], [[-0.42, 0.55], [-0.92, 0.32]], [[0.42, 0.55], [0.92, 0.32]], [[0, 0.4], [0, 0.4]], [[-0.5, 0.52], [-0.52, -0.2]], [[0.5, 0.52], [0.52, -0.2]]);
  const crown = { ring: cup, z: 1, round: true, key: 'main', lines: plates.filter((l) => l[0][0] !== l[1][0] || l[0][1] !== l[1][1]).map((l) => ['main', l]) };
  parts.push(crown);
  if (spec.open) {
    // Åpen krone: armene deler seg flere ganger, og har finner
    for (let k = 0; k < count; k++) {
      if (rng.random() < missing * 0.7) continue;
      const s = ((k + 0.5) / count) * 2 - 1;
      const a = -Math.PI / 2 + s * 1.05 + rng.range(-0.05, 0.05) * natural;
      const bend = s * 0.35 + rng.range(-0.3, 0.3) * natural + twist * 2.4;
      const l = 3.1 * long;
      const lower = curve([s * 0.82, -0.12 - 0.1 * (1 - s * s)], a, l, (t) => (bend * (0.4 + t)) / l, 20);
      const z = k % 2 ? -0.05 : -0.15;
      plume(parts, lower, { w: 0.17 * Math.min(1, 12 / count), pinnule: 0.45, mm, gap: gap * 1.2, z: z + 0.02, level, rng, natural });
      const end = along(lower, 1);
      for (const d of [-1, 1]) {
        const far = rng.range(4.6, 5.6) * long;
        const upper = curve(along(lower, 0.94).p, end.a + d * 0.2, far, (t) => ((d * 0.35 * (1 - 2 * t) + rng.range(-0.05, 0.05) * natural - s * 0.4 * t) + twist * 2 * t) / far * 1.4, 40);
        plume(parts, upper, { w: 0.12, pinnule: 0.75, mm, gap, z: z - (d > 0 ? 0.03 : 0.06), level, rng, natural, ends, form });
      }
    }
    return parts;
  }
  // Lukket krone, som en tulipan: armene ligger tett, og hver har to rader ledd i sikksakk
  const front = Math.ceil(count / 2) + 1;
  const tall = 5.4 * long;
  for (let k = 0; k < front; k++) {
    if (rng.random() < missing * 0.5) continue;
    const s = ((k + 0.5) / front) * 2 - 1;
    const depth = Math.cos(s * 1.35);
    const fan = Math.sin(s * 1.35) / Math.sin(1.35);
    const top = tall * (1 - 0.07 * Math.abs(s)) * rng.range(1 - 0.05 * natural, 1);
    const path = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      // Bredest litt under midten, og samlet i toppen
      const belly = (0.86 + 0.42 * Math.sin(Math.PI * clamp(t * 1.15, 0, 1) ** 0.85)) * (1 - 0.72 * t ** 2.4);
      const lean = twist * 1.4 * Math.sin(t * Math.PI + s) * t;
      return [fan * belly + lean + 0.05 * natural * Math.sin(t * 5 + p * 3), -0.12 - 0.12 * depth - top * t];
    });
    const w = (t) => (0.3 * (7 / front) * (0.45 + 0.55 * depth) * (1 - 0.72 * t ** 2.2)) * (0.92 + 0.2 * Math.sin(Math.PI * t));
    const lines = [];
    const n = Math.max(10, Math.round((top * mm) / Math.max(0.95, gap * 1.7)));
    if (level > 1) for (let i = 1; i < n; i++) for (const d of [-1, 1]) {
      const t = (i + (d > 0 ? 0.5 : 0)) / n;
      if (t > 0.97 || w(t) * mm < 0.6) continue;
      const { p: c, a } = along(path, t);
      const out = [c[0] - Math.sin(a) * w(t) * d, c[1] + Math.cos(a) * w(t) * d];
      const inn = [c[0] + Math.sin(a) * w(t) * 0.12 * d, c[1] - Math.cos(a) * w(t) * 0.12 * d];
      lines.push(['fine', [out, inn]]);
      if (level > 2) {
        const e = along(path, t + 0.5 / n).p;
        lines.push(['fine', [inn, [e[0] - Math.sin(a) * w(t) * 0.12 * d, e[1] + Math.cos(a) * w(t) * 0.12 * d]]]);
      }
    }
    parts.push({ ring: band(path, w, 'round'), z: depth * 0.5, key: 'main', lines });
    if (ends) parts.push(...dream(path.slice(22), top * 0.45, along(path, 1).a, { fantasy: ends, form, z: -0.2, mm, w: 0.1, rng }));
  }
  return parts;
}
