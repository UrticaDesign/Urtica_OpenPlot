// core/seedHeads.js
// Vinterstander: tørre stengler med frøstander, regnet ut etter hvordan blomsterstanden er bygd (skjerm, aks,
// topp, kurv, kapsel). Hver plante blir til enkeltstreker (stengler og stilker) og lukkede former (frø og
// kapsler). Tallene er anslag etter beskrivelser. DOM-fri, i mm.

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const UP = -Math.PI / 2;

export const HEADS = ['umbel', 'dandelion', 'poppy', 'oat', 'wheat', 'tansy', 'honesty', 'thistle'];

const arc = (at, dir, len, bend, n = 10) => {
  const pts = [at];
  let [x, y] = at;
  for (let i = 0; i < n; i++) {
    const a = dir + bend * ((i + 0.5) / n);
    x += (Math.cos(a) * len) / n;
    y += (Math.sin(a) * len) / n;
    pts.push([x, y]);
  }
  return pts;
};
const endDir = (pl) => Math.atan2(pl.at(-1)[1] - pl.at(-2)[1], pl.at(-1)[0] - pl.at(-2)[0]);
/** Lukket form: halv bredde w(t) langs en akse fra at i retning dir. */
const pod = ([x, y], dir, len, w, n = 14) => {
  const [c, s] = [Math.cos(dir), Math.sin(dir)];
  const put = (u, v) => [x + (u * c - v * s) * len, y + (u * s + v * c) * len];
  const side = (k) => Array.from({ length: n + 1 }, (_, i) => put(i / n, k * w(i / n)));
  const ring = [...side(1), ...side(-1).reverse().slice(1)];
  return [...ring, ring[0]];
};
const oval = (r) => (t) => r * Math.sin(Math.PI * t) ** 0.7;

/**
 * Én plante. at: der stengelen kommer opp, height: høyden i mm, lean: helling (radianer), level 1–4,
 * head: størrelse på frøstanden (faktor), curl 0–1: stenglene ruller seg.
 * @returns {{lines: Array, shapes: Array, tips: Array, reach: Array}}  shapes er lukkede ringer, tips er endene
 */
export function seedHead(kind, { at, height, lean = 0, level = 3, head = 1, curl = 0, rng }) {
  const lines = [];
  const shapes = [];
  const tips = [];
  const h = height;
  const wander = rng.range(-0.12, 0.12);
  const stem = arc(at, UP + lean * 0.3, h * (kind === 'wheat' || kind === 'oat' ? 0.78 : 0.86), lean + wander, 24);
  const top = stem.at(-1);
  const dir = endDir(stem);
  // Deler som hører sammen: skjules ett hode, må lokk, striper og stilk bort samtidig. whole: da går hele planten
  const [units, trunk, fans] = [[], [stem], []]; // fans: bustene på en tistel dekker også det som er bak
  const unit = (s0, l0, whole, side) => {
    const span = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
    units.push({ whole, shapes: span(s0, shapes.length), lines: [...span(l0, lines.length), ...(side === undefined ? [] : [side])] });
  };
  const some = (n) => Math.max(3, Math.round(n * [0.55, 0.75, 1, 1.35][level - 1]));
  const seed = (q, d, l, w = 0.26) => {
    if (level > 1) shapes.push(pod(q, d, l, oval(w), level > 2 ? 10 : 7));
    tips.push(q);
  };
  // Med fantasi ruller stilkene seg inn i enden
  const stalk = (q, d, l, bend) => {
    const pl = arc(q, d, l, bend);
    if (curl > 0) {
      let a = endDir(pl);
      let [x, y] = pl.at(-1);
      let r = l * 0.16 * curl;
      const turn = bend === 0 ? 1 : Math.sign(bend);
      for (let i = 0; i < 26 * curl; i++) {
        a += turn * 0.42;
        x += Math.cos(a) * r * 0.42;
        y += Math.sin(a) * r * 0.42;
        r *= 0.93;
        pl.push([x, y]);
      }
    }
    return pl;
  };
  lines.push(stem);

  /** Skjerm: stråler fra ett punkt. Sammensatt skjerm har en småskjerm på hver stråle. */
  const umbel = (q, d, r, deep) => {
    const n = some(deep ? 13 : 8);
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
      const a = d + u * 1.05 + rng.range(-0.05, 0.05);
      const l = r * (1 - 0.16 * u * u) * rng.range(0.92, 1.06);
      const pl = stalk(q, a, l, -u * 0.55);
      lines.push(pl);
      if (deep && (level > 1 || i % 2 === 0)) umbel(pl.at(-1), mix(endDir(pl), d, 0.35), r * 0.3, false);
      else seed(pl.at(-1), endDir(pl), h * 0.013 * head, 0.3);
    }
  };

  if (kind === 'umbel') {
    umbel(top, dir, h * 0.22 * head, true);
    // Sidegreiner med mindre skjermer
    for (const [t, s] of [[0.5, 1], [0.64, -1]].slice(0, level > 1 ? 2 : 0)) {
      const q = stem[Math.round(t * 24)];
      const side = arc(q, dir + s * 0.75, h * 0.27, -s * 0.6);
      lines.push(side);
      umbel(side.at(-1), endDir(side), h * 0.13 * head, true);
    }
  } else if (kind === 'dandelion') {
    const r = h * 0.17 * head;
    const c = [top[0] + Math.cos(dir) * r * 0.16, top[1] + Math.sin(dir) * r * 0.16];
    shapes.push(pod([top[0], top[1]], dir, r * 0.32, oval(0.45)));
    unit(0, 0, true);
    const n = some(44);
    for (let i = 0; i < n; i++) {
      // Kula sett fra siden: frøene midt foran ser kortere ut
      const a = i * 2.39996;
      const out = Math.sqrt((i + 0.5) / n);
      const l = r * mix(0.42, 1, out);
      const [e0, e1] = [[c[0] + Math.cos(a) * r * 0.2, c[1] + Math.sin(a) * r * 0.2], [c[0] + Math.cos(a) * l, c[1] + Math.sin(a) * l]];
      lines.push([e0, e1]);
      tips.push(e1);
      const hairs = [3, 5, 7, 11][level - 1];
      for (let k = 0; k < hairs; k++) {
        const b = a + ((k / (hairs - 1)) * 2 - 1) * 1.15;
        lines.push([e1, [e1[0] + Math.cos(b) * r * 0.17, e1[1] + Math.sin(b) * r * 0.17]]);
      }
    }
  } else if (kind === 'poppy') {
    const l = h * 0.13 * head;
    shapes.push(pod(top, dir, l, (t) => (t > 0.93 ? 0.3 : 0.12 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.8), 26));
    const [c, s] = [Math.cos(dir), Math.sin(dir)];
    const put = (u, v) => [top[0] + (u * c - v * s) * l, top[1] + (u * s + v * c) * l];
    // Lokket med stråler
    const lid = Array.from({ length: 25 }, (_, i) => put(1.06 + 0.07 * Math.sin((i / 24) * TAU) + (i % 2 ? 0.015 : 0), 0.46 * Math.cos((i / 24) * TAU)));
    shapes.push([...lid, lid[0]]);
    if (level > 1) for (let k = -2; k <= 2; k++) lines.push(Array.from({ length: 11 }, (_, i) => {
      const t = 0.1 + (i / 10) * 0.8;
      return put(t, (k / 3) * (0.1 + 0.36 * Math.sin(Math.PI * t) ** 0.8));
    }));
    if (level > 2) for (let i = 0; i < 12; i++) lines.push([put(1.06, 0), put(1.06 + 0.055 * Math.sin((i / 12) * TAU), 0.38 * Math.cos((i / 12) * TAU))]);
    tips.push(put(1.12, 0));
    unit(0, 0, true);
  } else if (kind === 'oat') {
    // Topp: stilkete småaks som henger
    const n = some(13);
    const axis = arc(top, dir, h * 0.22, lean * 0.5 + 0.1, 14);
    lines.push(axis);
    trunk.push(axis);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const s = i % 2 ? 1 : -1;
      const q = t < 0.35 ? stem[Math.round(mix(17, 24, t / 0.35))] : axis[Math.round(((t - 0.35) / 0.65) * 14)];
      const pl = stalk(q, dir + s * mix(1.1, 0.5, t), h * mix(0.16, 0.07, t) * head, s * 1.5);
      lines.push(pl);
      const e = pl.at(-1);
      const d = Math.PI / 2 + s * 0.15 + rng.range(-0.15, 0.15);
      const l = h * 0.055 * head;
      if (level > 1) {
        shapes.push(pod(e, d - 0.16, l, oval(0.16)), pod(e, d + 0.16, l, oval(0.16)));
        if (level > 2) lines.push(arc([e[0] + Math.cos(d) * l * 0.7, e[1] + Math.sin(d) * l * 0.7], d, l * 1.1, s * 0.5, 5));
      }
      tips.push([e[0] + Math.cos(d) * l, e[1] + Math.sin(d) * l]);
    }
  } else if (kind === 'wheat') {
    // Aks: sittende korn i to rader langs aksen, med snerp
    const n = some(11);
    const axis = arc(top, dir, h * 0.2 * head, lean * 0.8 + 0.25, 14);
    lines.push(axis);
    trunk.push(axis);
    for (let i = 0; i < n; i++) {
      const q = axis[Math.round((i / n) * 14)];
      for (const s of [-1, 1]) {
        const d = dir + s * 0.42 + lean * 0.5 * (i / n);
        const l = h * 0.042 * head;
        if (level > 1) shapes.push(pod(q, d, l, oval(0.24)));
        const e = [q[0] + Math.cos(d) * l, q[1] + Math.sin(d) * l];
        if (level > 1) lines.push(stalk(e, d, h * 0.13 * head, -s * 0.35));
        tips.push(e);
      }
    }
  } else if (kind === 'tansy') {
    // Skjermkvast: greinene har ulik lengde, men endene når samme høyde
    const n = some(12);
    const r = h * 0.17 * head;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const e = [top[0] + Math.cos(dir + Math.PI / 2) * u * r + Math.cos(dir) * h * 0.1, top[1] + Math.sin(dir + Math.PI / 2) * u * r + Math.sin(dir) * h * 0.1 + Math.abs(u) * h * 0.02 + rng.range(-0.01, 0.01) * h];
      const from = stem[24 - Math.round(Math.abs(u) * 5)];
      const c = [mix(from[0], e[0], 0.75), mix(from[1], e[1], 0.35)];
      lines.push(Array.from({ length: 11 }, (_, k) => {
        const t = k / 10;
        return [0, 1].map((z) => (1 - t) ** 2 * from[z] + 2 * t * (1 - t) * c[z] + t * t * e[z]);
      }));
      const b = h * 0.021 * head;
      shapes.push(pod([e[0] - Math.cos(dir) * b * 0.2, e[1] - Math.sin(dir) * b * 0.2], dir, b * 1.1, (t) => 0.95 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) ** 0.5 * (t < 0.02 ? 0.3 : 1), 12));
      if (level > 2) for (let k = 0; k < (level > 3 ? 9 : 5); k++) {
        const [a, w] = [k * 2.4, Math.sqrt((k + 0.5) / 9) * 0.6];
        const m = [e[0] + Math.cos(dir) * b * 0.4 + Math.cos(a) * w * b, e[1] + Math.sin(dir) * b * 0.4 + Math.sin(a) * w * b * 0.5];
        lines.push([m, [m[0] + b * 0.12, m[1]]]);
      }
      tips.push([e[0] + Math.cos(dir) * b, e[1] + Math.sin(dir) * b]);
    }
  } else if (kind === 'honesty') {
    // Flate, gjennomskinnelige skulper som mynter
    const n = some(11);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const s = i % 2 ? 1 : -1;
      const q = stem[Math.round(mix(9, 24, t))];
      const pl = stalk(q, dir + s * mix(1, 0.55, t), h * 0.05, -s * 0.4);
      lines.push(pl);
      const [e, d] = [pl.at(-1), endDir(pl)];
      const l = h * 0.085 * head * mix(1.1, 0.75, t);
      shapes.push(pod(e, d, l, oval(0.4), 18));
      if (level > 2) shapes.push(pod([e[0] + Math.cos(d) * l * 0.07, e[1] + Math.sin(d) * l * 0.07], d, l * 0.86, oval(0.39), 16));
      if (level > 2) for (let k = 0; k < 4; k++) {
        const m = [e[0] + Math.cos(d) * l * (0.3 + k * 0.13) - Math.sin(d) * l * 0.14 * (k % 2 ? 1 : -1), e[1] + Math.sin(d) * l * (0.3 + k * 0.13) + Math.cos(d) * l * 0.14 * (k % 2 ? 1 : -1)];
        lines.push(pod(m, d, l * 0.1, oval(0.35), 5));
      }
      tips.push([e[0] + Math.cos(d) * l, e[1] + Math.sin(d) * l]);
    }
  } else {
    // Tistel: kurv med taggete dekkblad i spiraler
    const heads = level > 1 ? [[top, dir, 1], ...[[0.55, 1], [0.7, -1]].map(([t, s]) => {
      const side = arc(stem[Math.round(t * 24)], dir + s * 0.7, h * 0.2, -s * 0.45);
      lines.push(side);
      return [side.at(-1), endDir(side), 0.7, lines.length - 1];
    })] : [[top, dir, 1]];
    for (const [q, d, k, side] of heads) {
      const from = [shapes.length, lines.length];
      const l = h * 0.11 * head * k;
      const w = (t) => 0.42 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)) ** 0.8;
      shapes.push(pod(q, d, l, w, 20));
      const [c, s] = [Math.cos(d), Math.sin(d)];
      const put = (u, v) => [q[0] + (u * c - v * s) * l, q[1] + (u * s + v * c) * l];
      const rows = [3, 4, 6, 8][level - 1];
      for (let i = 0; i < rows; i++) for (let j = -2; j <= 2; j++) {
        const t = (i + 0.6) / rows;
        const v = ((j + (i % 2 ? 0.5 : 0)) / 2.6) * w(t);
        if (Math.abs(v) > w(t)) continue;
        lines.push([put(t - 0.05, v - 0.05), put(t + 0.05, v), put(t - 0.05, v + 0.05)]);
      }
      const fan = [];
      for (let i = 0; i < some(13); i++) {
        const u = (i / (some(13) - 1)) * 2 - 1;
        lines.push(stalk(put(0.98, u * w(0.98) * 0.95), d + u * 0.75, l * rng.range(0.45, 0.62), u * 0.3));
        fan.push(lines.at(-1).at(-1));
      }
      tips.push(put(1.3, 0));
      unit(...from, k === 1, side);
      fans.push([put(0.98, -w(0.98)), ...fan, put(0.98, w(0.98)), put(0.98, -w(0.98))]);
    }
  }
  return { lines, shapes, tips, units, fans, trunk: trunk.map((pl) => lines.indexOf(pl)) };
}
