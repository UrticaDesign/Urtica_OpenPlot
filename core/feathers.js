// core/feathers.js
// Fjær: et skaft med stråler på hver side. Strålene regnes ut én for én fra skaftet og ut til kanten, så fanen,
// mønsteret, glipene og dunene følger de samme linjene som i en ekte fjær. DOM-fri.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const RAD = Math.PI / 180;
const band = (v, duty) => v - Math.floor(v) < duty;

/*
 * Alle mål er andeler av fjærens lengde. Formene er anslag etter beskrivelser av arten, ikke målinger.
 * vane: bredden på venstre og høyre fane. quill: den nakne posen. down: hvor dunene slutter.
 * rise: hvor fort fanen blir bred. tip: hvor avrundingen begynner, og hvor butt den er (2 = rund, stor = tverr, 1 = spiss).
 * taper: bredden øverst i forhold til nederst. angle: strålenes vinkel fra skaftet på hver side. bow: bøyen på skaftet.
 * mark(s, v, side, w): 0 = lys, 1 = mørk, 2 = farge. s går fra posen (0) til spissen (1), v fra skaftet (0) til kanten (1),
 *   side er −1 (venstre) eller 1 (høyre), w er avstanden fra skaftet. gleam: fargen på feltene med 2.
 */
export const FEATHERS = {
  jay: {
    vane: [0.1, 0.17], quill: 0.1, down: 0.3, rise: 0.3, tip: [0.62, 2], taper: 1, angle: [30, 36], bow: 0.1, gleam: '#2f7fc1',
    mark: (s, v, side) => (side > 0 ? (s > 0.36 ? 1 : 0) : s < 0.34 ? 0 : band(s * 15, 0.3) ? 1 : band(s * 15, 0.72) ? 2 : 0),
  },
  magpie: {
    vane: [0.035, 0.1], quill: 0.13, down: 0.2, rise: 0.12, tip: [0.8, 1.7], taper: 0.85, angle: [18, 32], bow: 0.16, gleam: '#1f6f6a',
    mark: (s, v, side) => (side > 0 && s > 0.3 && s < 0.86 - 0.05 * v && v < 0.84 ? 0 : s > 0.86 ? 2 : 1),
  },
  woodpigeon: {
    vane: [0.085, 0.1], quill: 0.12, down: 0.26, rise: 0.16, tip: [0.9, 3.4], taper: 1.12, angle: [30, 32], bow: 0.03, gleam: '#6f7f90',
    mark: (s) => (s > 0.8 ? 1 : s > 0.6 ? 0 : 2),
  },
  woodpecker: {
    vane: [0.055, 0.12], quill: 0.12, down: 0.2, rise: 0.12, tip: [0.84, 2], taper: 0.95, angle: [22, 34], bow: 0.12,
    mark: (s, v, side) => (band(s * 7 + 0.15, 0.5) && v > (side > 0 ? 0.42 : 0.35) && s < 0.93 ? 0 : 1),
  },
  greenwoodpecker: {
    vane: [0.06, 0.12], quill: 0.12, down: 0.2, rise: 0.12, tip: [0.84, 2], taper: 0.95, angle: [22, 34], bow: 0.12, gleam: '#6d8b2f',
    mark: (s, v, side) => (side < 0 ? (band(s * 9, 0.42) ? 0 : 2) : band(s * 9, 0.42) && v > 0.3 ? 0 : 1),
  },
  goldfinch: {
    vane: [0.055, 0.12], quill: 0.12, down: 0.18, rise: 0.12, tip: [0.85, 2.3], taper: 1, angle: [22, 34], bow: 0.1, gleam: '#e0b01f',
    mark: (s, v, side) => (s > 0.93 && v < 0.8 ? 0 : side < 0 && s > 0.3 && s < 0.66 ? 2 : side > 0 && s < 0.45 ? 0 : 1),
  },
  mallard: {
    vane: [0.095, 0.13], quill: 0.12, down: 0.24, rise: 0.16, tip: [0.88, 3], taper: 1.05, angle: [30, 36], bow: 0.08, gleam: '#2b4fa8',
    mark: (s, v, side) => (s > 0.93 ? 0 : s > 0.86 ? 1 : side < 0 && s > 0.42 ? 2 : s > 0.42 ? 1 : 0),
  },
  pheasant: {
    vane: [0.04, 0.045], quill: 0.05, down: 0.1, rise: 0.08, tip: [0.3, 0.92], taper: 1, angle: [30, 32], bow: 0.1, gleam: '#b5732c',
    mark: (s, v) => (band(s * 24 - v * 0.22, 0.28) ? 1 : v > 0.72 ? 2 : 0),
  },
  tawnyowl: {
    vane: [0.055, 0.15], quill: 0.11, down: 0.2, rise: 0.13, tip: [0.78, 2.1], taper: 1, angle: [24, 36], bow: 0.18, fringe: 0.03,
    mark: (s, v, side) => (s > 0.24 && band(s * 8.5 + 0.12 * v * side, 0.42) ? 1 : 0),
  },
  eagleowl: {
    vane: [0.05, 0.14], quill: 0.12, down: 0.2, rise: 0.12, tip: [0.8, 1.9], taper: 0.85, angle: [33, 38], bow: 0.18, fringe: 0.02, comb: 0.02,
    mark: (s, v, side) => (s > 0.24 && band(s * 7.5 + 0.1 * v * side, 0.46) ? 1 : 0),
  },
  buzzard: {
    vane: [0.045, 0.15], quill: 0.13, down: 0.19, rise: 0.12, tip: [0.8, 1.9], taper: 1, angle: [20, 34], bow: 0.14, notch: 0.56,
    mark: (s, v, side) => (s > 0.8 || (side < 0 && s > 0.3) ? 1 : s > 0.42 && band(s * 15, 0.36) && v < 0.8 ? 1 : 0),
  },
  peacock: {
    vane: [0.17, 0.17], quill: 0, down: 0, rise: 0.02, tip: [0.8, 2], taper: 1, angle: [30, 30], bow: 0.05, loose: 1, gleam: '#1b7f84',
    eye: { s: 0.86, a: 0.115, b: 0.092 },
    mark: () => 0,
  },
  ostrich: {
    vane: [0.17, 0.17], quill: 0.08, down: 0.02, rise: 0.1, tip: [0.75, 2], taper: 0.95, angle: [42, 42], bow: 0.2, loose: 1, droop: 1,
    mark: () => 0,
  },
  down: {
    vane: [0.36, 0.36], quill: 0.12, down: 1, rise: 0.05, tip: [0.45, 2], taper: 1, angle: [70, 70], bow: 0.14,
    mark: () => 0,
  },
  microraptor: {
    vane: [0.03, 0.075], quill: 0.06, down: 0.06, rise: 0.12, tip: [0.8, 1.6], taper: 0.95, angle: [11, 18], bow: 0.12, gleam: '#2c3f63',
    mark: (s, v, side) => (side < 0 || v > 0.55 ? 2 : 1),
  },
  caudipteryx: {
    vane: [0.075, 0.075], quill: 0.08, down: 0.08, rise: 0.14, tip: [0.8, 2], taper: 1, angle: [28, 28], bow: 0.04,
    mark: (s) => (band(s * 6 + 0.3, 0.5) ? 1 : 0),
  },
};
export const FEATHER_KINDS = Object.keys(FEATHERS);
export const FEATHER_FANTASIES = ['curl', 'fern', 'flame', 'eyes'];

/**
 * Én fjær med posen i (0, 0) og spissen rett opp, i millimeter.
 * @param {object} o  size (lengden), level 1–4, barbMm (avstand mellom strålene), natural 0–1, worn 0–1 (glipper i fanen),
 *   bend (ekstra bøy), wide (faktor på bredden), fluff (faktor på dunene), fantasy 0–1, form, rng, noise
 *   dense (hvor mange ganger tettere strålene ligger i mørke felt og fargefelt)
 * @returns {{ main, barbs, dark, gleam, down, ring, cells, box }}  linjer per lag. ring: omrisset som dekker det bak.
 */
export function feather(kind, { size: L, level = 3, barbMm = 1, natural = 0, worn = 0, bend = 0, wide = 1, fluff = 1, dense = 3, fantasy = 0, form = 'curl', rng, noise }) {
  const o = FEATHERS[kind];
  // Alle tilfeldige tall trekkes i samme rekkefølge, så detaljnivået ikke endrer formen
  const g = () => rng.range(-1, 1) * natural;
  const [gw, gb, ga, gm, gt] = [g(), g(), g(), g(), g()];
  const lift = rng.range(0, 50);
  const bow = o.bow * (1 + gb * 0.8) + bend;
  const downEnd = o.down >= 1 ? 1 : o.quill + (o.down - o.quill) * fluff * (1 + gt * 0.3);
  const splits = [-1, 1].map((side) => {
    const n = Math.round(natural * 1.4 + worn * 6);
    return Array.from({ length: n }, () => ({ s: rng.range(downEnd + 0.05, 0.9), g: rng.range(0.35, 1) * (0.012 + 0.03 * worn), d: rng.range(0.15, 0.7) - 0.15 * worn, side }));
  });

  // Skaftet: en jevn bue som er rettest nederst
  const N = 160;
  const path = [[0, 0]];
  const dir = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = -Math.PI / 2 + bow * (t * t * 1.3 - 0.15);
    dir.push(a);
    if (i) path.push([path[i - 1][0] + (Math.cos(a) * L) / N, path[i - 1][1] + (Math.sin(a) * L) / N]);
  }
  const flame = form === 'flame' ? fantasy : 0;
  /** Fra fjærens egne mål (langs skaftet, ut fra skaftet) til arket. Forbi spissen går retningen rett fram. */
  const at = (s, w) => {
    const f = clamp(s, 0, 1) * N;
    const i = Math.min(N - 1, Math.floor(f));
    const u = f - i;
    const a = mix(dir[i], dir[i + 1], u);
    const over = (s - clamp(s, 0, 1)) * L;
    let x = mix(path[i][0], path[i + 1][0], u) + Math.cos(a) * over - Math.sin(a) * w * L;
    let y = mix(path[i][1], path[i + 1][1], u) + Math.sin(a) * over + Math.cos(a) * w * L;
    if (flame) {
      const k = flame * L * 0.05 * smooth(0.1, 1, s);
      x += k * Math.sin(s * 15 + lift) + k * 0.5 * Math.sin(s * 31 + w * 14 + lift);
      y += k * 0.6 * Math.sin(Math.abs(w) * 34 + s * 8 + lift);
    }
    return [x, y];
  };

  /** Bredden på fanen ved s. */
  const width = (s, side) => {
    const [ts, blunt] = o.tip;
    const x = (s - o.quill) / (1 - o.quill);
    if (x <= 0 || x >= 1) return 0;
    const top = x < ts ? 1 : Math.max(0, 1 - ((x - ts) / (1 - ts)) ** blunt) ** (1 / Math.max(1, blunt));
    let w = o.vane[side < 0 ? 0 : 1] * wide * (1 + gw * 0.13) * (1 - Math.exp(-x / o.rise * 2.2)) * mix(1, o.taper, x) * top;
    if (o.notch) w *= 1 - 0.42 * smooth(o.notch - 0.11, o.notch + 0.06, s) * (side > 0 ? 1 : 0.5);
    if (o.eye) w *= 0.62 + 0.38 * smooth(0.6, 0.8, s);
    w *= 1 + natural * 0.05 * noise.simplex2(s * 7 + lift, side * 9);
    if (form === 'fern') w *= 1 + fantasy * (0.55 * Math.abs(Math.sin(s * Math.PI * 11)) ** 0.8 + 0.25 - 0.62 * (1 - Math.abs(Math.sin(s * Math.PI * 11)) ** 0.8));
    return w;
  };
  const rachis = (s) => 0.0062 * (1 - s) ** 0.8 + 0.0007;

  // En stråle: den går ut i sin egen vinkel og bøyer seg mot spissen
  const steps = level === 1 ? 14 : 22;
  const barb = (s0, side, { loose = 0, reach = 1 } = {}) => {
    const rough = loose && o.droop;
    const a0 = o.angle[side < 0 ? 0 : 1] * (1 + ga * 0.12) * RAD;
    const start = (loose && o.down >= 1 ? mix(100, 16, s0 ** 0.7) * RAD : a0 * mix(1, 0.4, smooth(0.72, 1, s0))) ;
    const pts = [];
    let s = s0;
    let w = o.down >= 1 && s0 > 0.5 ? 0 : loose ? rachis(s0) : Math.min(rachis(s0), width(s0, side) * 0.5);
    const wMax = Math.max(...o.vane) * wide * 1.3;
    const dl = ((wMax / Math.sin(Math.max(0.2, start))) / 60) * (loose ? 1 : clamp((1 - s0) * 6, 0.05, 1)); // kortere steg nær spissen
    pts.push([s, w]);
    let len = 0;
    for (let i = 0; i < 400; i++) {
      const u = w / wMax;
      const a = rough ? start * (1 + 1.5 * u) : start * (1 - 0.35 * Math.min(1, u * 1.4));
      const [ns, nw] = [s + Math.cos(a) * dl, w + Math.sin(a) * dl];
      const lim = width(ns, side) * reach * (loose ? 1 : mix(0.62, 1, smooth(downEnd - 0.02, downEnd + 0.09, s0)));
      if (nw >= lim && (!loose || nw > rachis(s0) * 1.5 || ns > 1)) {
        const was = width(s, side) * reach - w;
        const now = nw - lim;
        const t = was + now > 0 ? clamp(was / (was + now), 0, 1) : 0;
        pts.push([mix(s, ns, t), mix(w, nw, t)]);
        break;
      }
      s = ns;
      w = nw;
      len += dl;
      pts.push([s, w]);
      if (ns > 1.2) break;
    }
    // Færre punkter, jevnt fordelt
    const n = Math.min(steps, pts.length - 1);
    return Array.from({ length: n + 1 }, (_, i) => {
      const f = (i / n) * (pts.length - 1);
      const j = Math.min(pts.length - 2, Math.floor(f));
      return [mix(pts[j][0], pts[j + 1][0], f - j), mix(pts[j][1], pts[j + 1][1], f - j), i / n];
    });
  };
  /** Glippene i fanen: strålene på hver side av en glipe trekker seg fra hverandre ytterst. */
  const pull = (s0, side, u) => {
    let d = 0;
    for (const q of splits[side < 0 ? 0 : 1]) {
      if (u <= q.d) continue;
      d += Math.sign(s0 - q.s) * q.g * Math.exp(-Math.abs(s0 - q.s) / 0.07) * ((u - q.d) / (1 - q.d)) ** 1.4;
    }
    return d;
  };
  const place = (pts, s0, side) => pts.map(([s, w, u]) => at(s + pull(s0, side, u), w * side));
  /** Løse stråler: samme bevegelse for naboer, så de bølger sammen og ikke krysser hverandre mye. */
  const float = (pl, amount) => pl.map(([x, y], i) => {
    const u = i / (pl.length - 1);
    const k = amount * L * 0.03 * u;
    return [x + k * noise.simplex2((x / L) * 5 + lift, (y / L) * 5), y + k * noise.simplex2((x / L) * 5, (y / L) * 5 + lift + 7)];
  });

  const out = { main: [], barbs: [], dark: [], gleam: [], down: [], ring: null, cells: [] };
  const spacing = (side, s) => Math.max(0.0012, (barbMm * [2.6, 1.7, 1, 0.65][level - 1]) / Math.sin(Math.max(0.24, o.angle[side < 0 ? 0 : 1] * RAD * mix(1, 0.6, s))) / L);
  const solid = !o.loose && o.down < 1;

  // Omrisset følger endene av strålene, og går inn i hver glipe og ut igjen
  const edges = [];
  if (solid) {
    for (const side of [-1, 1]) {
      const cuts = splits[side < 0 ? 0 : 1].map((q) => q.s);
      const line = [];
      let last = null;
      const M = 220;
      for (let i = 0; i <= M; i++) {
        const s0 = mix(downEnd, 0.999, i / M);
        const pts = place(barb(s0, side), s0, side);
        if (last !== null) for (const c of cuts) if (last.s0 < c && s0 >= c) {
          const q = splits[side < 0 ? 0 : 1].find((e) => e.s === c);
          const from = Math.floor(q.d * (last.pts.length - 1));
          line.push(...last.pts.slice(from).reverse().slice(1), ...pts.slice(Math.floor(q.d * (pts.length - 1)), -1));
        }
        line.push(pts.at(-1));
        last = { s0, pts };
      }
      edges.push(line);
      out.cells.push([at(downEnd, 0), ...line, at(0.985, 0), at(0.75, 0), at(0.5, 0), at(downEnd, 0)]);
    }
    const [left, right] = edges;
    const rim = [...left, at(1, 0), ...right.slice().reverse()];
    // Kanten er myk hos uglene: frynsene tegnes, og omrisset sløyfes der
    out.main.push(...(o.fringe && level > 1 ? [] : [rim]));
    out.ring = [at(o.quill * 0.4, 0), ...rim, at(o.quill * 0.4, 0)];
  }

  // Skaftet smalner av mot spissen
  const end = o.eye ? 0.79 : o.down >= 1 ? 0.55 : 0.975;
  const shaft = [-1, 1].map((side) => Array.from({ length: 61 }, (_, i) => at((i / 60) * end, side * rachis((i / 60) * end) * (i ? 1 : 0.4))));
  out.main.push([...shaft[0], ...shaft[1].reverse(), shaft[0][0]]);

  const push = (key, pl) => {
    if (pl.length > 1) out[key].push(pl);
  };
  /** Deler en stråle etter hvilket felt i mønsteret den går gjennom. */
  const byMark = (pts, side, wanted) => {
    const parts = [];
    let run = [];
    const fine = pts.flatMap((q, i) => (i ? [1, 2, 3].map((k) => pts[i - 1].map((v, c) => mix(v, q[c], k / 3))) : [q]));
    const eyes = form === 'eyes' && fantasy > 0;
    for (const q of fine) {
      const [s, w] = q;
      const wob = s + (0.004 + 0.008 * natural) * noise.simplex2(s * 9 + lift, w * 14 * side) + gm * 0.02;
      const limit = Math.max(1e-6, width(s, side));
      let m = o.mark(wob, clamp(w / limit, 0, 1), side, w);
      if (eyes) for (const e of spots) {
        if (e.side !== side) continue;
        const d = Math.hypot((s - e.s) / e.r, (w - e.w) / e.r);
        if (d < 1) m = d < 0.36 ? 1 : d < 0.68 ? 2 : 0;
      }
      if (m === wanted) run.push(q);
      else {
        if (run.length > 1) parts.push(run);
        run = [];
      }
    }
    if (run.length > 1) parts.push(run);
    return parts;
  };
  // Fantasi: påfugløyne i fanen
  const spots = [];
  if (form === 'eyes' && fantasy > 0 && solid) {
    const n = 2 + Math.round(fantasy * 4);
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      const s = mix(downEnd + 0.1, 0.86, (i + (side < 0 ? 0.25 : 0.75)) / n);
      const w = width(s, side);
      const r = Math.min(w * 0.44, 0.26 / n);
      spots.push({ s, w: w * 0.52, r, side });
      for (const k of [1, 0.68, 0.36]) out[k === 1 ? 'main' : 'dark'].push(Array.from({ length: 41 }, (_, j) => at(s + r * k * Math.sin((j / 40) * Math.PI * 2), side * (w * 0.52 + r * k * Math.cos((j / 40) * Math.PI * 2)))));
    }
  }

  for (const side of [-1, 1]) {
    if (solid) {
      const ds = spacing(side, 0.5);
      let i = 0;
      const rows = level === 1 ? Math.min(2, dense) : dense; // i mørke felt ligger strålene flere ganger så tett
      for (let s0 = downEnd; s0 < 0.995; s0 += ds / rows, i++) {
        const pts = barb(s0, side);
        const base = i % rows === 0;
        if (base && level > 1) push('barbs', place(pts, s0, side));
        for (const [m, key] of [[1, 'dark'], [2, 'gleam']]) {
          if (base && level > 1) continue;
          for (const part of byMark(pts, side, m)) push(key, place(part, s0, side));
        }
        // Frynser langs kanten, og kammen på forkanten av ugler sine svingfjær
        if (o.fringe && level > 1 && base) {
          const tip = place(pts, s0, side).slice(-2);
          const a = Math.atan2(tip[1][1] - tip[0][1], tip[1][0] - tip[0][0]);
          const comb = o.comb && side < 0 && s0 > 0.3;
          const l = L * (comb ? o.comb : o.fringe * (0.5 + 0.5 * Math.abs(noise.simplex2(s0 * 40, side))));
          const turn = comb ? -side * -0.9 : side * -0.35;
          const [x, y] = tip[1];
          push('barbs', [[x, y], [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5], [x + Math.cos(a + turn) * l, y + Math.sin(a + turn) * l]]);
        }
      }
    }
    // Dun nederst, eller hele fjæren når strålene er løse
    if (level > 1 || !solid) {
      const [from, to] = solid ? [o.quill, downEnd] : [o.quill + 0.01, o.eye ? 0.985 : 0.97];
      const ds = spacing(side, 0) * (o.eye ? 1.7 : solid ? 1.35 : 1.15);
      let i = 0;
      for (let s0 = from; s0 < to; s0 += ds, i++) {
        const reach = solid ? 0.95 + 0.25 * noise.simplex2(s0 * 60, side * 3 + lift) : 1 + 0.16 * noise.simplex2(s0 * 45, side * 3 + lift);
        const pts = barb(s0, side, { loose: 1, reach });
        const inEye = o.eye && s0 > o.eye.s - o.eye.a * 1.9;
        let pl = place(pts, s0, side);
        if (inEye) continue;
        pl = float(pl, o.eye ? 0.5 : 1);
        push(solid || o.down >= 1 ? 'down' : 'barbs', pl);
        // Bistråler: korte hår på de løse strålene
        if (level > 2 && (!solid ? true : level > 3)) {
          const hair = L * (o.eye ? 0.006 : 0.011);
          const every = level > 3 ? 1 : 2;
          for (let j = 2; j < pl.length - 1; j += every) {
            const a = Math.atan2(pl[j + 1][1] - pl[j - 1][1], pl[j + 1][0] - pl[j - 1][0]);
            const q = (j + i) % 2 ? 0.8 : -0.8;
            push(solid || o.down >= 1 ? 'down' : 'dark', [pl[j], [pl[j][0] + Math.cos(a + q) * hair, pl[j][1] + Math.sin(a + q) * hair]]);
          }
        }
      }
    }
  }

  // Påfuglens øye: stråler tett sammen, med ringer av farge
  if (o.eye) {
    const e = o.eye;
    const [cx, cy] = [e.s, 0];
    const oval = (k, dent = 0, drop = 0) => Array.from({ length: 73 }, (_, i) => {
      const a = (i / 72) * Math.PI * 2;
      // Den innerste flekken har et hakk nederst, som et hjerte
      const pinch = dent ? 1 - dent * Math.exp(-(((a > Math.PI ? a - 2 * Math.PI : a) + 0) ** 2) / 0.12) : 1;
      return [cx - e.a * (k * pinch * Math.cos(a) + drop), cy + e.b * k * pinch * Math.sin(a)];
    });
    const rings = [oval(1), oval(0.8), oval(0.56, 0, 0.06), oval(0.33, 0.45, 0.1)];
    const onSheet = rings.map((r) => r.map(([s, w]) => at(s, w)));
    out.main.push(onSheet[0]);
    if (level > 1) out.dark.push(onSheet[1]);
    out.gleam.push(onSheet[2]);
    out.dark.push(onSheet[3]);
    const inside = (r, s, w) => {
      let hit = false;
      for (let i = 1, j = 0; i < r.length; j = i++) if ((r[i][1] > w) !== (r[j][1] > w) && s < ((r[j][0] - r[i][0]) * (w - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit;
      return hit;
    };
    if (level > 1) {
      const m = Math.round((Math.PI * 2 * e.b * L) / (barbMm * [2.6, 1.7, 1, 0.65][level - 1]) / 1.15);
      for (let i = 0; i < m * 3; i++) {
        const a = -Math.PI * 0.94 + (Math.PI * 1.88 * i) / (m * 3);
        // Strålene stikker litt utenfor øyet, tettest øverst
        const far = (1.18 + 0.22 * Math.cos(a) + 0.05 * noise.simplex2(i * 0.7, lift)) * (Math.abs(a) > 2.2 ? 0.92 : 1);
        const pts = Array.from({ length: 40 }, (_, k) => {
          const u = mix(0.04, far, k / 39);
          return [cx - e.a * 0.35 * (1 - u) + e.a * u * Math.cos(a), e.b * u * Math.sin(a) + e.b * 0.1 * Math.sin(a * 2) * u * (1 - u)];
        });
        const sort = (q) => (inside(rings[3], ...q) ? 'dark' : inside(rings[2], ...q) ? 'gleam' : 'barbs');
        let run = [];
        let was = null;
        const flush = () => {
          const base = i % 3 === 0;
          if (run.length > 1 && (base || was === 'dark' || (was === 'gleam' && i % 3 === 1))) push(was, run.map(([s, w]) => at(s, w)));
          run = [];
        };
        for (const q of pts.slice(i % 3)) {
          const now = sort(q);
          if (now !== was) flush();
          was = now;
          run.push(q);
        }
        flush();
      }
    }
    out.cells.push(onSheet[0]);
  }

  // Fantasi: endene ruller seg opp
  if (form === 'curl' && fantasy > 0) {
    const n = 5 + Math.round(fantasy * 7);
    const r0 = Math.min(0.045, 0.34 / n) * L * (0.35 + 0.65 * fantasy);
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      const s0 = mix(clamp(downEnd, o.quill + 0.05, 0.75) + 0.02, 0.93, i / (n - 1));
      const pts = place(barb(s0, side), s0, side);
      const [p, q] = pts.slice(-2);
      let a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const turns = 1.1 + 1.3 * fantasy;
      const line = [q];
      let [x, y] = q;
      const M = 70;
      for (let k = 1; k <= M; k++) {
        const r = r0 * (1 - 0.86 * (k / M));
        const da = (turns * Math.PI * 2) / M;
        a += side * da;
        x += Math.cos(a) * r * da;
        y += Math.sin(a) * r * da;
        line.push([x, y]);
      }
      push('main', line);
    }
  }

  const all = Object.values(out).filter(Array.isArray).flat().filter((q) => Array.isArray(q[0]));
  let box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pl of all) for (const [x, y] of pl) box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
  if (!out.ring) {
    // Løse fjær dekker det bak med hele flaten strålene når
    const ends = [-1, 1].map((side) => Array.from({ length: 40 }, (_, i) => {
      const s = mix(o.quill + 0.01, 0.97, i / 39);
      return place(barb(s, side), s, side).at(-1);
    }));
    out.ring = [at(0, 0), ...ends[0], at(1, 0), ...ends[1].reverse(), at(0, 0)];
    if (!o.eye) out.cells.push(out.ring);
  }
  return { ...out, box };
}

/** Legger fjæren på arket: midten av rammen havner i (x, y), dreid med vinkelen a. */
export function placeFeather(f, { x, y, a = 0, k = 1 }) {
  const [cx, cy] = [(f.box[0] + f.box[2]) / 2, (f.box[1] + f.box[3]) / 2];
  return moveFeather(f, ([px, py]) => {
    const [dx, dy] = [(px - cx) * k, (py - cy) * k];
    return [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)];
  });
}
/** Fører alle linjer gjennom move. */
export function moveFeather(f, move) {
  const go = (list) => list.map((pl) => pl.map(move));
  return { main: go(f.main), barbs: go(f.barbs), dark: go(f.dark), gleam: go(f.gleam), down: go(f.down), cells: go(f.cells), ring: f.ring.map(move) };
}
