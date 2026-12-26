// core/cones.js
// Kongler. Skjellene sitter i to sett spiraler som krysser hverandre, med Fibonacci-tall hver vei (5 og 8, eller
// 8 og 13). Skjellene regnes ut i tre dimensjoner, med åpning og helling, og de fremste dekker dem bak. DOM-fri.

import { insideRings } from './fillEngine.js';
import { chaikin } from './polyline.js';
import { createRng } from './prng.js';
import { ribbon, cutAway } from './woodDetails.js';

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// long: lengde delt på bredde. m, n: spiralene som synes best. fat: hvor på kongla den er bredest (0 = ved stilken).
// lop: skjev til én side. bow: bøyd. crinkle: krøllet kant. prickle: pigg på skjoldet. reflex: kanten bøyer seg ut.
export const CONES = {
  pine: { long: 1.55, m: 8, n: 13, fat: 0.3, edge: 'diamond' },
  corsican: { long: 1.7, m: 8, n: 13, fat: 0.3, edge: 'diamond', lop: 0.8, bow: 0.35 },
  lodgepole: { long: 1.35, m: 8, n: 13, fat: 0.34, edge: 'diamond', prickle: 1, lop: 0.3 },
  spruce: { long: 3.6, m: 5, n: 8, fat: 0.42, edge: 'wedge' },
  sitka: { long: 2.5, m: 5, n: 8, fat: 0.45, edge: 'round', crinkle: 1 },
  larch: { long: 1.35, m: 5, n: 8, fat: 0.36, edge: 'round' },
  japlarch: { long: 1.15, m: 5, n: 8, fat: 0.38, edge: 'round', reflex: 1 },
  douglas: { long: 2.1, m: 5, n: 8, fat: 0.4, edge: 'bract' },
  noblefir: { long: 2.4, m: 8, n: 13, fat: 0.45, edge: 'bract', bracts: 'down', blunt: true },
  hemlock: { long: 1.5, m: 3, n: 5, fat: 0.42, edge: 'round' },
  cedar: { long: 1.6, m: 8, n: 13, fat: 0.45, edge: 'flat', blunt: true },
};
export const CONE_TIPS = ['auto', 'round', 'point', 'square', 'crinkle', 'prickle'];
export const CONE_FANTASIES = ['curl', 'petal', 'spike', 'twist'];

const edgeAt = {
  diamond: (u) => 1 - Math.abs(u) ** 1.25,
  round: (u) => Math.sqrt(Math.max(0, 1 - u * u)),
  bract: (u) => Math.sqrt(Math.max(0, 1 - u * u)),
  flat: (u) => 0.62 * Math.max(0, 1 - Math.abs(u) ** 5) ** 0.6,
  wedge: (u) => (Math.abs(u) < 0.3 ? 1 - 0.08 * Math.cos((u / 0.3) * Math.PI) - 0.08 : 1.02 - 0.16 - ((Math.abs(u) - 0.3) / 0.7) ** 2.2 * 0.86 + 0.14 * (1 - (Math.abs(u) - 0.3) / 0.7)),
};
const TIP_EDGE = { round: 'round', point: 'diamond', square: 'flat', crinkle: 'round', prickle: 'diamond' };

/**
 * @param {object} o  species, m, n (spiraler), size (lengden i mm), open 0–1, tilt 0–1 (0 = fra siden, 1 = rett på stilken),
 *   level 1–4, long (faktor på lengden), fantasy 0–1, form (CONE_FANTASIES), stripeMm (avstand mellom strekene), stem, rng
 *   natural 0–1 (hvor ulike skjellene er), worn 0–1 (slitte og manglende skjell), bend 0–1, uneven 0–1 (åpner seg mest på én
 *   side), fat (hvor kongla er bredest, 0 = som arten), tip (CONE_TIPS), shadow 0–1
 * @returns {{scales: [{ring, front, k}], lines, detail, shade, spirals: [m-settet, n-settet], stem, box}}
 */
export function makeCone({ species, m, n, size, open = 0, tilt = 0, level = 3, long = 1, fantasy = 0, form = 'curl', stripeMm = 1.2, stem = true, natural = 0, worn = 0, bend = 0, uneven = 0, fat = 0, tip = 'auto', shadow = 0, rng }) {
  const base = CONES[species];
  const o = tip === 'auto' ? base : { ...base, edge: TIP_EDGE[tip], crinkle: tip === 'crinkle' ? 1 : 0, prickle: tip === 'prickle' ? 1 : 0, reflex: 0 };
  const shield = o.edge === 'diamond';
  const wide = fat || o.fat;
  const [M, N] = [m || o.m, n || o.n];
  const L = size;
  const R = L / (o.long * long) / 2;
  const slant = tilt * (Math.PI / 2);
  const [ct, st] = [Math.cos(slant), Math.sin(slant)];
  const profile = (t) => {
    const v = t < wide ? Math.sqrt(Math.max(0, 1 - ((wide - t) / (wide * 1.04)) ** 2)) : Math.cos((((t - wide) / (1 - wide)) * Math.PI) / 2) ** (o.blunt ? 0.42 : 0.72);
    return R * Math.max(0.02, v);
  };
  // Stigningen per skjell der de to spiralsettene er like tydelige
  const rise = 1 / (Math.sqrt(5) * M * N);
  const half = Math.sqrt((1 / (5 * M * M) + 1 / (5 * N * N)) / 2) * TAU;
  const theta = open * 1.05;
  const turn0 = rng.range(0, TAU);
  // Hvert skjell får sine egne tall, uavhengig av detaljnivået
  const own = createRng(rng.int(1, 1e9));
  const list = [];
  let z = L * 0.015;
  const twist = form === 'twist' ? 5.5 : 1.6;
  for (let k = 0; k < 1500; k++) {
    const t = z / L;
    const r = profile(t);
    if (t > 0.975 || r < R * 0.05) break;
    const g = () => own.range(-1, 1) * natural;
    list.push({ k, t, z, r, a: turn0 + k * GOLDEN + fantasy * twist * t + g() * half * 0.22, wv: 1 + g() * 0.16, lv: 1 + g() * 0.2, roll: g() * 0.16, skew: g() * 0.2, lift: 1 + g() * 0.3, p1: own.range(0, TAU), p2: own.range(0, TAU), luck: own.range(0, 1), chip: own.range(-0.7, 0.7), seed: own.int(1, 1e6) });
    z += TAU * r * rise * (1 + open * 0.35);
  }
  const bow = (bend + (o.bow ?? 0) * 0.5) * 0.42;
  const lop = o.lop ?? 0;
  const view = (rho, a, h) => {
    const w = rho * (1 + lop * 0.16 * Math.sin(a));
    const u = h / L;
    return [w * Math.sin(a) + bow * L * (u * (1 - u) * 2 - 0.25) * ct, -(h - L / 2) * ct + w * Math.cos(a) * st];
  };
  const made = [];
  for (const q of list) {
    // Slitte kongler mangler noen skjell
    if (q.luck < worn * 0.22) continue;
    // Skjellene åpner seg mest midt på kongla, og de nederste bøyer seg bakover
    const side = 1 + uneven * 0.9 * Math.sin(q.a);
    const th = (theta * clamp(1.25 - 0.7 * q.t, 0, 1) + open * 0.75 * clamp(1 - q.t / 0.2, 0, 1)) * q.lift * clamp(side, 0.1, 1.5) * rng.range(0.94, 1.06);
    const facing = Math.cos(q.a) * Math.cos(th) * ct + Math.sin(th) * st + (tilt > 0.98 ? 0.2 : 0);
    const back = facing < -0.12;
    // Bak på kongla: synes bare i åpningene mellom skjellene
    if (back && (open < 0.15 || tilt > 0.7)) continue;
    const hw = half * q.r * (1.04 + 0.22 * open) * q.wv;
    const hh = half * q.r * (1.04 + 0.22 * open) * (1 + open * 0.5) * q.lv;
    const slope = (profile(Math.min(1, q.t + 0.01)) - profile(q.t)) / (0.01 * L);
    const root = open > 0 ? Math.min(1.6 * hh * (1 - open * 0.55), mix(1.6 * hh, q.z, Math.min(1, open * 4))) : 1.6 * hh; // åpne skjell er festet innenfor bunnen
    const [cr, sr] = [Math.cos(q.roll), Math.sin(q.roll)];
    const place = (u0, v0) => {
      // v = 1 er den frie kanten, v = -1.6 er innfestingen under naboene
      const [u, v] = [u0 * cr - v0 * sr + q.skew * Math.max(0, v0) * 0.6, v0 * cr + u0 * sr];
      const s = (v + 1.6) * hh;
      const out = o.reflex ? o.reflex * Math.max(0, v - 0.1) ** 1.6 * hh * 0.75 : 0;
      const lift = Math.sin(th) * s - 0.1 * u * u * hw * open + out;
      const up = Math.cos(th) * s - root - out * 0.55;
      // Lukket følger skjellet overflaten på kongla, åpent står det rett ut fra midten
      const h = Math.max(-open * hh * 1.6, q.z + up);
      const skin = up > 0 ? q.r + slope * up : profile(Math.max(0, h) / L);
      const rho = Math.max(0.02 * R, mix(skin, q.r * 0.7, open) + lift);
      return view(rho, q.a + (u * hw) / Math.max(q.r, 1e-6) / (1 + open * 0.4), h);
    };
    // Kanten: formen til arten, med litt uro, krøll eller et avbrukket stykke
    const chipped = q.luck < worn * 0.75;
    const edge = (u) => {
      const flat = 1 - u * u;
      let e = edgeAt[o.edge](u);
      e += natural * 0.07 * flat * (Math.sin(u * 5 + q.p1) + 0.6 * Math.sin(u * 11 + q.p2));
      if (o.crinkle) e += o.crinkle * 0.075 * flat * (Math.sin(u * 15 + q.p1) + 0.5 * Math.sin(u * 27 + q.p2));
      if (chipped) e -= (0.3 + 0.25 * worn) * Math.max(0, 1 - Math.abs(u - q.chip) / 0.34) * (1 + 0.25 * Math.sin(u * 40 + q.p1));
      if (form === 'petal') e *= 1 + fantasy * 0.7;
      if (form === 'spike') e += fantasy * 1.7 * Math.max(0, 1 - Math.abs(u) * 2.2) ** 1.4;
      return e;
    };
    const steps = o.crinkle || chipped ? 48 : 28;
    const top = Array.from({ length: steps + 1 }, (_, i) => {
      const u = (i / steps) * 2 - 1;
      return place(u, edge(u));
    });
    const ring = [...top, place(0.85, -0.7), place(0.5, -1.6), place(-0.5, -1.6), place(-0.85, -0.7), top[0]];
    made.push({ ...q, place, edge, ring, hw, hh, facing, back });
    if (o.edge === 'bract' && level > 1 && !back) {
      // Tretunget dekkblad som stikker fram under skjellet. Hos nobeledelgran bøyer det seg ned over skjellet under.
      const tongue = [[-0.3, 0.2], [-0.32, 1.25], [-0.2, 1.15], [-0.07, 1.2], [0, 1.85], [0.07, 1.2], [0.2, 1.15], [0.32, 1.25], [0.3, 0.2], [-0.3, 0.2]];
      const down = [[-0.26, 0.92], [-0.42, 0.5], [-0.38, 0.12], [-0.24, 0.3], [-0.08, 0.05], [0, -0.85], [0.08, 0.05], [0.24, 0.3], [0.38, 0.12], [0.42, 0.5], [0.26, 0.92], [0, 1.02], [-0.26, 0.92]];
      const leaf = { ...q, place, ring: (o.bracts === 'down' ? down : tongue).map(([u, v]) => place(u, v)), hw, hh, bract: true };
      if (o.bracts === 'down') made.splice(made.length - 1, 0, leaf);
      else made.push(leaf);
    }
  }
  // Skjellene nærmest stilken ligger ytterst, og baksiden bakerst
  made.sort((a, b) => (a.back ? 1 : 0) - (b.back ? 1 : 0));
  const out = { scales: [], lines: [], detail: [], shade: [], spirals: [[], []], stem: [], box: null };
  // Bunnen av kongla, der stilken sitter, dekker det som er bak
  const plate = st > 0.05 ? Array.from({ length: 49 }, (_, i) => view(profile(0) * mix(1, 0.7, open), (i / 48) * TAU, 0)) : null;
  const boxes = made.map((s) => [Math.min(...s.ring.map((q) => q[0])), Math.min(...s.ring.map((q) => q[1])), Math.max(...s.ring.map((q) => q[0])), Math.max(...s.ring.map((q) => q[1]))]);
  made.forEach((s, i) => {
    const front = plate ? [{ ring: plate }] : [];
    for (let j = 0; j < i; j++) if (boxes[j][0] < boxes[i][2] && boxes[j][2] > boxes[i][0] && boxes[j][1] < boxes[i][3] && boxes[j][3] > boxes[i][1]) front.push({ ring: made[j].ring });
    const cut = (lines, min) => cutAway(lines, front, min);
    const seen = cut([s.ring], s.hw * 0.12);
    if (!seen.length) return;
    out.lines.push(...seen);
    if (s.bract) {
      // Ribben i dekkbladet, og riller på hver side
      if (o.bracts === 'down') out.detail.push(...cut([[s.place(0, 0.98), s.place(0, 0.2), s.place(0, -0.7)]], 0.3));
      if (o.bracts === 'down' && level > 2) for (const u of [-0.24, -0.16, -0.08, 0.08, 0.16, 0.24]) out.shade.push(...cut([[s.place(u, 0.9 - Math.abs(u)), s.place(u * 0.9, 0.55), s.place(u * 0.7, 0.26)]], 0.3));
      return;
    }
    if (s.back) return;
    out.scales.push({ ring: s.ring, front, k: s.k });
    const { place, edge } = s;
    const shade = []; // klippes samlet til slutt
    const dice = createRng(s.seed);
    if (level > 1 && shield) {
      // Skjoldet hos furu har en tverrkjøl og en liten navle i midten, noen ganger med pigg
      const knob = [[-0.24, 0], [0, 0.2], [0.24, 0], [0, -0.18], [-0.24, 0]].map(([u, v]) => place(u * (1 + natural * 0.2), v));
      out.detail.push(...cut([knob], 0.2));
      if (o.prickle) out.detail.push(...cut([[place(-0.09, 0.02), place(0.03, 0.62), place(0.09, 0.02)]], 0.2));
      else if (level > 2) out.detail.push(...cut([[place(-0.1, 0), place(0, 0.07), place(0.1, 0)]], 0.2));
      if (fantasy < 0.5) for (const w of [-1, 1]) out.detail.push(...cut([[0.95, 0.72, 0.48, 0.24].map((u) => place(u * w, 0.035 * Math.sin(u * 9 + s.p1) * (0.4 + natural)))], 0.4));
    }
    if (fantasy >= 0.15 && form === 'curl') {
      // Skjellet får en rull
      const turns = 1 + fantasy * 1.6;
      const curl = Array.from({ length: 41 }, (_, j) => {
        const g = j / 40;
        const a = g * turns * TAU + (s.k % 2 ? 0 : Math.PI);
        const r = 0.6 * (1 - g * 0.85);
        return place(Math.cos(a) * r * (s.k % 2 ? 1 : -1), Math.sin(a) * r * 0.75 + 0.08);
      });
      out.detail.push(...cut([curl], 0.4));
    } else if (fantasy >= 0.15 && form !== 'spike') {
      // Indre buer, som i et kronblad
      const c = 1 + Math.round(fantasy * 3);
      for (let j = 1; j <= c; j++) {
        const g = 1 - j / (c + 1);
        out.detail.push(...cut([Array.from({ length: 21 }, (_, i) => {
          const u = (i / 20) * 2 - 1;
          return place(u * g, mix(-0.5, edge(u), g));
        })], 0.4));
      }
    }
    if (level > 2) {
      const gap = stripeMm * (level > 3 ? 0.6 : 1);
      if (shield) {
        // Riller fra navlen og ut mot kanten, med ulik lengde
        const c = Math.max(6, Math.floor(((s.hw + s.hh) * 2.3) / gap));
        for (let j = 0; j < c; j++) {
          const a = ((j + dice.range(-0.35, 0.35) * natural) / c) * TAU;
          const [x, y] = [Math.cos(a), Math.sin(a)];
          if (Math.abs(y) < 0.06) continue;
          let far = 0.2;
          while (far < 1.4 && Math.abs(x * far) < 1 && (y > 0 ? y * far < edge(x * far) : -y * far < 0.95 * (1 - Math.abs(x * far)))) far += 0.04;
          const from = mix(0.34, 0.72, dice.range(0, 1) * (y > 0 ? 0.8 : 1));
          const to = 0.93 - 0.12 * natural * dice.range(0, 1);
          if (to > from) shade.push([from, (from + to) / 2, to].map((k) => place(x * far * k, y * far * k)));
        }
      } else {
        const c = Math.floor((s.hw * 0.9) / gap);
        for (let j = -c; j <= c; j++) {
          const u = ((j + dice.range(-0.3, 0.3) * natural) * gap) / s.hw;
          const reach = edge(u);
          const z2 = reach * mix(0.88, 0.2, dice.range(0, 1) ** 1.5);
          // Årene går mot festet, litt tettere nederst
          if (z2 > -0.7) shade.push([-0.7, -0.35, 0, 0.35, 0.7, 1].map((g) => mix(-0.7, z2, (g + 0.7) / 1.7)).map((v) => place(u * (1 + 0.12 * Math.min(0, v)), v)));
        }
      }
      if (shadow > 0) {
        // Skygge der skjellet går inn under dem foran, mest på siden vekk fra lyset
        const near = front.map((f) => f.ring);
        const c = Math.floor((s.hw * 0.95) / (gap * 0.55));
        const dark = shadow * (0.55 + 0.45 * Math.sin(s.a));
        for (let j = -c; j <= c; j++) {
          const u = ((j + 0.5) * gap * 0.55) / s.hw;
          if (Math.abs(u) > 0.97) continue;
          let v = edge(u) - 0.04;
          const top = v;
          while (v > -1.5) {
            const [x, y] = place(u, v - 0.08);
            if (near.some((ring) => insideRings([ring], x, y))) break;
            v -= 0.08;
          }
          if (top - v < 0.12) continue;
          const reach = Math.min((top - v) * 0.9, (0.18 + 0.55 * dark) * dice.range(0.55, 1.1));
          shade.push([place(u, v - 0.08), place(u, v + reach / 2), place(u, v + reach)]);
        }
      }
    }
    out.shade.push(...cut(shade, 0.33));
  });
  // Spiralene går gjennom midten av skjellene
  const byK = new Map(made.filter((s) => !s.bract && !s.back && s.facing > 0.05).map((s) => [s.k, s.place(0, 0.2)]));
  [M, N].forEach((step, w) => {
    for (let s = 0; s < step; s++) {
      let run = [];
      for (let k = s; k < list.length + step; k += step) {
        const q = byK.get(k);
        if (q && (!run.length || Math.hypot(q[0] - run.at(-1)[0], q[1] - run.at(-1)[1]) < R * 1.1)) run.push(q);
        else {
          if (run.length > 1) out.spirals[w].push(run);
          run = q ? [q] : [];
        }
      }
      if (run.length > 1) out.spirals[w].push(run);
    }
  });
  out.spirals = out.spirals.map((l) => l.map((pl) => chaikin(pl, 2)));
  if (stem && tilt < 0.75) {
    const l = L * 0.12;
    const path = Array.from({ length: 12 }, (_, i) => {
      const [x, y] = view(0, 0, L * 0.03 - (i / 11) * l);
      return [x + Math.sin((i / 11) * 1.5) * l * 0.25, y];
    });
    const w = R * 0.11;
    out.stem = cutAway([ribbon(path, (t) => w * (1 + 0.5 * t)).outline].map((r) => [...r, r[0]]), st > 0.05 ? [] : made.filter((s) => s.t < 0.35).map((s) => ({ ring: s.ring })), 0.3);
  } else if (stem) {
    const [x, y] = view(0, 0, 0);
    out.stem = [Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 24) * TAU) * R * 0.1, y + Math.sin((i / 24) * TAU) * R * 0.1])];
  }
  if (plate) out.lines.push(...cutAway([plate], out.stem.length && tilt < 0.75 ? [{ ring: out.stem[0] }] : [], 0.3));
  const all = [...made.map((s) => s.ring), ...out.stem].flat();
  const xs = all.map((q) => q[0]);
  const ys = all.map((q) => q[1]);
  const min = (v) => v.reduce((a, b) => Math.min(a, b), Infinity);
  const max = (v) => v.reduce((a, b) => Math.max(a, b), -Infinity);
  out.box = [min(xs), min(ys), max(xs), max(ys)];
  return out;
}
