// core/cones.js
// Kongler. Skjellene sitter i to sett spiraler som krysser hverandre, med Fibonacci-tall hver vei (5 og 8, eller
// 8 og 13). Skjellene regnes ut i tre dimensjoner, med åpning og helling, og de fremste dekker dem bak. DOM-fri.

import { chaikin } from './polyline.js';
import { ribbon, cutAway } from './woodDetails.js';

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// long: lengde delt på bredde. m, n: spiralene som synes best. fat: hvor på kongla den er bredest (0 = ved stilken).
export const CONES = {
  pine: { long: 1.55, m: 8, n: 13, fat: 0.3, edge: 'diamond' },
  spruce: { long: 3.6, m: 5, n: 8, fat: 0.42, edge: 'wedge' },
  larch: { long: 1.35, m: 5, n: 8, fat: 0.36, edge: 'round' },
  douglas: { long: 2.1, m: 5, n: 8, fat: 0.4, edge: 'bract' },
};

const edgeAt = {
  diamond: (u) => 1 - Math.abs(u) ** 1.25,
  round: (u) => Math.sqrt(Math.max(0, 1 - u * u)),
  bract: (u) => Math.sqrt(Math.max(0, 1 - u * u)),
  wedge: (u) => (Math.abs(u) < 0.3 ? 1 - 0.08 * Math.cos((u / 0.3) * Math.PI) - 0.08 : 1.02 - 0.16 - ((Math.abs(u) - 0.3) / 0.7) ** 2.2 * 0.86 + 0.14 * (1 - (Math.abs(u) - 0.3) / 0.7)),
};

/**
 * @param {object} o  species, m, n (spiraler), size (lengden i mm), open 0–1, tilt 0–1 (0 = fra siden, 1 = rett på stilken),
 *   level 1–4, long (faktor på lengden), fantasy 0–1, stripeMm (avstand mellom strekene), stem, rng
 * @returns {{scales: [{ring, front, k}], lines, detail, shade, spirals: [m-settet, n-settet], stem, box}}
 */
export function makeCone({ species, m, n, size, open = 0, tilt = 0, level = 3, long = 1, fantasy = 0, stripeMm = 1.2, stem = true, rng }) {
  const o = CONES[species];
  const [M, N] = [m || o.m, n || o.n];
  const L = size;
  const R = L / (o.long * long) / 2;
  const slant = tilt * (Math.PI / 2);
  const [ct, st] = [Math.cos(slant), Math.sin(slant)];
  const profile = (t) => {
    const v = t < o.fat ? Math.sqrt(Math.max(0, 1 - ((o.fat - t) / (o.fat * 1.04)) ** 2)) : Math.cos((((t - o.fat) / (1 - o.fat)) * Math.PI) / 2) ** 0.72;
    return R * Math.max(0.02, v);
  };
  // Stigningen per skjell der de to spiralsettene er like tydelige
  const rise = 1 / (Math.sqrt(5) * M * N);
  const half = Math.sqrt((1 / (5 * M * M) + 1 / (5 * N * N)) / 2) * TAU;
  const theta = open * 1.05;
  const turn0 = rng.range(0, TAU);
  const list = [];
  let z = L * 0.015;
  for (let k = 0; k < 1500; k++) {
    const t = z / L;
    const r = profile(t);
    if (t > 0.975 || r < R * 0.05) break;
    list.push({ k, t, z, r, a: turn0 + k * GOLDEN + fantasy * 1.6 * t });
    z += TAU * r * rise * (1 + open * 0.35);
  }
  const view = (rho, a, h) => [rho * Math.sin(a), -(h - L / 2) * ct + rho * Math.cos(a) * st];
  const made = [];
  for (const q of list) {
    // Skjellene åpner seg mest midt på kongla
    const th = theta * clamp(1.25 - 0.7 * q.t, 0, 1) * rng.range(0.94, 1.06);
    const facing = Math.cos(q.a) * Math.cos(th) * ct + Math.sin(th) * st + (tilt > 0.98 ? 0.2 : 0);
    const back = facing < -0.12;
    // Bak på kongla: synes bare i åpningene mellom skjellene
    if (back && (open < 0.15 || tilt > 0.7)) continue;
    const hw = half * q.r * (1.04 + 0.22 * open);
    const hh = hw * (1 + open * 0.5);
    const slope = (profile(Math.min(1, q.t + 0.01)) - profile(q.t)) / (0.01 * L);
    const place = (u, v) => {
      // v = 1 er den frie kanten, v = -1.6 er innfestingen under naboene
      const s = (v + 1.6) * hh;
      const lift = Math.sin(th) * s - 0.1 * u * u * hw * open;
      const up = Math.cos(th) * s - 1.6 * hh;
      // Lukket følger skjellet overflaten på kongla, åpent står det rett ut fra midten
      const h = Math.max(0, q.z + up);
      const skin = up > 0 ? q.r + slope * up : profile(h / L);
      const rho = Math.max(0.02 * R, mix(skin, q.r * 0.7, open) + lift);
      return view(rho, q.a + (u * hw) / Math.max(q.r, 1e-6) / (1 + open * 0.4), h);
    };
    const top = Array.from({ length: 25 }, (_, i) => {
      const u = (i / 24) * 2 - 1;
      return place(u, edgeAt[o.edge](u));
    });
    const ring = [...top, place(0.85, -0.7), place(0.5, -1.6), place(-0.5, -1.6), place(-0.85, -0.7), top[0]];
    made.push({ ...q, place, ring, hw, hh, facing, back });
    if (o.edge === 'bract' && level > 1 && !back) {
      // Tretunget dekkblad som stikker fram under skjellet
      const tongue = [[-0.3, 0.2], [-0.32, 1.25], [-0.2, 1.15], [-0.07, 1.2], [0, 1.85], [0.07, 1.2], [0.2, 1.15], [0.32, 1.25], [0.3, 0.2], [-0.3, 0.2]].map(([u, v]) => place(u, v));
      made.push({ ...q, place, ring: tongue, hw, hh, bract: true });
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
    if (s.bract || s.back) return;
    out.scales.push({ ring: s.ring, front, k: s.k });
    const { place } = s;
    const e = edgeAt[o.edge];
    if (level > 1 && o.edge === 'diamond') {
      // Skjoldet hos furu har en tverrkjøl og en liten navle i midten
      const knob = [[-0.24, 0], [0, 0.2], [0.24, 0], [0, -0.18], [-0.24, 0]].map(([u, v]) => place(u, v));
      out.detail.push(...cut([knob], 0.2));
      if (fantasy < 0.5) out.detail.push(...cut([[place(-0.97, 0), place(-0.6, 0.03), place(-0.24, 0)], [place(0.24, 0), place(0.6, 0.03), place(0.97, 0)]], 0.4));
    }
    if (fantasy >= 0.15) {
      // Skjellet får en rull eller indre buer
      const turns = 1 + fantasy * 1.6;
      const curl = Array.from({ length: 41 }, (_, j) => {
        const g = j / 40;
        const a = g * turns * TAU + (s.k % 2 ? 0 : Math.PI);
        const r = 0.6 * (1 - g * 0.85);
        return place(Math.cos(a) * r * (s.k % 2 ? 1 : -1), Math.sin(a) * r * 0.75 + 0.08);
      });
      out.detail.push(...cut([curl], 0.4));
    }
    if (level > 2) {
      const gap = stripeMm * (level > 3 ? 0.6 : 1);
      const c = Math.floor((s.hw * 0.86) / gap);
      const [lo, hi] = o.edge === 'diamond' ? [0.3, 0.88] : [-0.7, 0.86];
      if (c > 0) for (let j = -c; j <= c; j++) {
        const u = (j * gap) / s.hw;
        const reach = e(u);
        const list2 = o.edge === 'diamond'
          ? [[lo * reach + (Math.abs(u) < 0.24 ? 0.05 : -0.1), hi * reach]] // riller fra kjølen ut mot kanten
          : [[lo, reach * mix(hi, 0.35, ((j * 7919) & 3) / 6)]];
        for (const [a, z2] of list2) if (z2 > a) {
          const [p, q2] = [place(u, a), place(u, z2)];
          out.shade.push(...cut([[p, place(u, (a + z2) / 2), q2]], 0.35));
        }
      }
    }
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
