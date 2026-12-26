// core/leafVeins.js
// Blader med nerver, regnet ut etter bladform og nervetype. Bladet tegnes først i egne mål (lengde 1, stilken
// i origo, spissen opp), og legges så på arket. Tallene for hver art er anslag etter beskrivelser. DOM-fri.

import { delaunay } from './delaunay.js';
import { insideRings } from './fillEngine.js';
import { stitch } from './marchingSquares.js';
import { length, resample } from './polyline.js';
import { divide } from './woodFiction.js';
import { cutAway, ribbon } from './woodDetails.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const bump = (peak, sharp = 1) => (t) => {
  // Én topp ved peak, null i begge ender. sharp > 1 gir smalere spiss
  const u = t < peak ? t / peak : (1 - t) / (1 - peak);
  return Math.sin((Math.PI / 2) * clamp(u, 0, 1)) ** (t < peak ? 0.8 : sharp);
};

/**
 * width: halv bredde i forhold til lengden. pairs: par av sidenerver. lean: vinkel mellom hovednerve og
 * sidenerve (radianer). curve: hvor mye sidenerven bøyer mot spissen. edge: kanten av bladet.
 */
export const LEAVES = {
  birch: { width: 0.38, form: bump(0.3, 1.15), pairs: 7, lean: 0.75, curve: 0.25, edge: 'double', teeth: 13, tooth: 0.028, stalk: 0.42, base: [1.2] },
  beech: { width: 0.31, form: bump(0.44, 0.78), pairs: 7, lean: 0.8, curve: 0.3, edge: 'wavy', teeth: 7, tooth: 0.008, stalk: 0.14 },
  oak: { width: 0.33, form: bump(0.62, 0.75), pairs: 5, lean: 0.8, curve: 0.25, edge: 'lobed', teeth: 5, tooth: 0.42, stalk: 0.05 },
  hazel: { width: 0.43, form: bump(0.55, 0.62), pairs: 7, lean: 0.7, curve: 0.3, edge: 'double', teeth: 12, tooth: 0.026, stalk: 0.15, base: [1.15] },
  alder: { width: 0.42, form: bump(0.58, 0.5), pairs: 6, lean: 0.8, curve: 0.25, edge: 'double', teeth: 9, tooth: 0.016, stalk: 0.25, notch: 0.05, base: [1.15] },
  lime: { width: 0.46, form: bump(0.36, 0.95), pairs: 6, lean: 0.85, curve: 0.45, edge: 'serrate', teeth: 18, tooth: 0.02, stalk: 0.5, heart: 0.16, base: [1.95, 1.4] },
  willow: { width: 0.11, form: bump(0.42, 1.1), pairs: 13, lean: 0.85, curve: 0.9, edge: 'serrate', teeth: 26, tooth: 0.006, stalk: 0.08 },
  maple: {
    palm: [0, 0.69, -0.69, 1.33, -1.33], pairs: 4, lean: 0.72, curve: 0.2, stalk: 0.7,
    // Halve bladet: spiss, dal, spiss, dal … fra toppen og ned til stilken
    half: [[0, 1], [0.055, 0.84], [0.17, 0.83], [0.11, 0.56], [0.3, 0.78], [0.33, 0.66], [0.6, 0.72], [0.48, 0.53], [0.66, 0.46], [0.36, 0.33], [0.56, 0.34], [0.5, 0.24], [0.68, 0.16], [0.46, 0.1], [0.45, -0.03], [0.22, 0.01], [0.17, -0.09], [0, 0]],
  },
  aspen: { width: 0.5, form: bump(0.42, 0.72), pairs: 4, lean: 0.75, curve: 0.5, edge: 'wavy', teeth: 8, tooth: 0.022, stalk: 0.85, base: [1.2] },
  // Skjev grunn: den ene halvdelen av bladet går lenger ned enn den andre
  elm: { width: 0.33, form: bump(0.55, 0.72), pairs: 13, lean: 0.8, curve: 0.3, edge: 'double', teeth: 15, tooth: 0.024, stalk: 0.06, heart: 0.13, oneSided: true, base: [1.15] },
  lily: { width: 0.22, form: bump(0.45, 0.95), arcs: 5, edge: 'none', stalk: 0.3 },
};

/** Kanten av et fjærnervet blad, fra stilken langs høyre side til spissen og ned igjen. */
function pinnateRim(o, wobble) {
  const side = (s) => {
    const n = 160;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      let w = o.width * o.form(o.shift ? t ** (1 + s * o.shift * 0.4 + o.shift) : t) * (1 + s * (o.uneven ?? 0)) * (1 + wobble(t, s) * Math.min(1, t * 4, (1 - t) * 4));
      if (o.edge === 'lobed') w *= 1 - o.tooth * (0.5 + 0.5 * Math.cos(TAU * (o.teeth * t ** 0.9 - 0.12 - s * 0.09))) * Math.min(1, (1 - t) * 5) * Math.min(1, t * 6);
      if (o.edge === 'wavy') w += o.tooth * Math.sin(TAU * o.teeth * t) * Math.min(1, t * 6, (1 - t) * 6);
      // Hjerteformet grunn: bladkanten går under festet av stilken
      const y = t - (o.heart && (s > 0 || !o.oneSided) ? o.heart * Math.sin(Math.PI * clamp(t / 0.3, 0, 1)) * (1 - t) : 0);
      pts.push([s * w, y]);
    }
    if (o.notch) for (const p of pts) p[1] -= o.notch * Math.max(0, 1 - Math.abs(p[0]) / 0.09) * Math.max(0, (p[1] - 0.7) / 0.3);
    if (o.edge !== 'serrate' && o.edge !== 'double') return pts;
    // Sagtenner som peker mot spissen: kanten går gradvis ut, og rett inn igjen
    const out = [];
    const saw = (t, k) => (t * k) % 1;
    let k0 = 1;
    const m = Math.round(o.teeth * 12);
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      const at = Math.min(n - 1, Math.floor(t * n));
      const [a, b] = [pts[at], pts[at + 1]];
      const u = t * n - at;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [(s * (b[1] - a[1])) / l, (-s * (b[0] - a[0])) / l];
      const big = saw(t, o.teeth);
      if (o.ragged) k0 = 1 + o.ragged(s, t);
      let d = o.tooth * k0 * big;
      if (o.edge === 'double') d = o.tooth * k0 * (big * 0.75 + saw(t, o.teeth * 3) * 0.35);
      d *= Math.min(1, t * 8, (1 - t) * 10);
      // Tannen lener seg framover
      out.push([mix(a[0], b[0], u) + nx * d, mix(a[1], b[1], u) + ny * d + d * 0.6]);
    }
    return out;
  };
  const [r, l] = [side(1), side(-1)];
  return [...r, ...l.reverse().slice(1)];
}

/** Håndnervet blad med fliker, som lønn: buer mellom spissene og dalene. */
function palmRim(o, wobble) {
  const side = (s) => {
    const h = o.half.map(([x, y], i) => {
      const k = 1 + wobble(i / o.half.length, s) * 0.6;
      return [s * x * k, y * k];
    });
    const pts = [];
    for (let i = 0; i + 1 < h.length; i++) {
      const [a, b] = [h[i], h[i + 1]];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // Buen henger litt inn mot midten av bladet
      const d = Math.hypot(mid[0], mid[1] - 0.3) || 1;
      const c = [mid[0] - (mid[0] / d) * l * 0.16, mid[1] - ((mid[1] - 0.3) / d) * l * 0.16];
      for (let k = 0; k < 8; k++) {
        const t = k / 8;
        pts.push([0, 1].map((e) => (1 - t) ** 2 * a[e] + 2 * t * (1 - t) * c[e] + t * t * b[e]));
      }
    }
    return [...pts, [0, 0]];
  };
  return [...side(1).reverse(), ...side(-1).slice(1)];
}

/** Punktet et stykke langs en linje, og retningen der. */
function along(pl, t) {
  let left = length(pl) * clamp(t, 0, 1);
  for (let i = 1; i < pl.length; i++) {
    const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    if (left <= l || i === pl.length - 1) {
      const u = l > 0 ? Math.min(1, left / l) : 0;
      return { at: [mix(pl[i - 1][0], pl[i][0], u), mix(pl[i - 1][1], pl[i][1], u)], dir: Math.atan2(pl[i][1] - pl[i - 1][1], pl[i][0] - pl[i - 1][0]) };
    }
    left -= l;
  }
  return { at: pl[0], dir: 0 };
}

const gapTo = (pl, x, y) => {
  let best = Infinity;
  for (let i = 1; i < pl.length; i++) {
    const [a, b] = [pl[i - 1], pl[i]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y));
  }
  return best;
};

/** Kanten av bladet fra ett punkt til et annet, den korteste veien. */
function rimBetween(rim, from, to) {
  const near = (q) => rim.reduce((m, r, i) => (Math.hypot(r[0] - q[0], r[1] - q[1]) < Math.hypot(rim[m][0] - q[0], rim[m][1] - q[1]) ? i : m), 0);
  const [i, j] = [near(from), near(to)];
  return i <= j ? rim.slice(i, j + 1) : rim.slice(j, i + 1).reverse();
}

/** Finmasket nett: kantene mellom celler rundt spredte punkter. Gir korte, forgreinede nerver som møtes. */
function areoles(rim, cell, rng) {
  const xs = rim.map((q) => q[0]);
  const ys = rim.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pts = [];
  let row = 0;
  for (let y = y0 - cell; y < y1 + cell; y += cell * 0.87, row++)
    for (let x = x0 - cell + (row % 2) * cell * 0.5; x < x1 + cell; x += cell) pts.push([x + rng.range(-0.33, 0.33) * cell, y + rng.range(-0.33, 0.33) * cell]);
  const tri = delaunay(pts);
  const mid = tri.map(([i, j, k]) => {
    const [a, b, c] = [pts[i], pts[j], pts[k]];
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])) || 1e-9;
    const [p, q, r] = [a, b, c].map((v) => v[0] * v[0] + v[1] * v[1]);
    return [(p * (b[1] - c[1]) + q * (c[1] - a[1]) + r * (a[1] - b[1])) / d, (p * (c[0] - b[0]) + q * (a[0] - c[0]) + r * (b[0] - a[0])) / d];
  });
  const edge = new Map();
  const segs = [];
  const ok = mid.map((q) => insideRings([rim], ...q));
  tri.forEach((t, n) => {
    for (let e = 0; e < 3; e++) {
      const [a, b] = [t[e], t[(e + 1) % 3]];
      const key = a < b ? a * pts.length + b : b * pts.length + a;
      const o = edge.get(key);
      if (o === undefined) edge.set(key, n);
      else if (ok[o] && ok[n] && Math.hypot(mid[o][0] - mid[n][0], mid[o][1] - mid[n][1]) < cell * 2) segs.push([mid[o], mid[n]]);
    }
  });
  return stitch(segs);
}

/**
 * Ett blad i egne mål.
 * @param {object} o  species, level 1–4, sides (faktor for antall sidenerver), cell (nettet, i bladlengder),
 *   gap (minste avstand mellom tverrnerver), teeth (faktor), fantasy 0–1, rng, noise
 * @returns {{rim, stalk, main, side, fine, net, fields}}  alt i bladets mål
 */
export function makeLeaf({ species, level = 3, sides = 1, cell = 0.03, gap = 0.03, teeth = 1, fantasy = 0, form = 'curl', natural = 0, rng, noise }) {
  const o = { ...LEAVES[species] };
  o.tooth = (o.tooth ?? 0) * teeth;
  const seed = rng.range(0, 900);
  const wobble = (t, s) => (o.arcs ? 0 : 0.09 * noise.simplex2(seed + s * 7, t * 2.4) + 0.03 * noise.simplex2(seed + 40 + s * 7, t * 9)) * (1 + natural * 0.9);
  // Naturlige ulikheter: to blader av samme art er aldri like
  const own = (k) => natural * noise.simplex2(seed + 60 + k * 11, 3.7);
  if (natural > 0) {
    if (o.width) o.width *= 1 + 0.32 * own(1);
    o.shift = 0.28 * own(2);
    o.uneven = 0.14 * own(3);
    o.lean *= 1 + 0.2 * own(4);
    o.stalk *= 1 + 0.45 * own(5);
    if (o.teeth) o.teeth = o.edge === 'lobed' ? o.teeth : Math.max(3, o.teeth * (1 + 0.25 * own(6)));
    if (o.pairs && o.edge !== 'lobed') o.pairs = Math.max(2, Math.round(o.pairs * (1 + 0.3 * own(7))));
    o.ragged = (s, t) => natural * 0.8 * noise.simplex2(seed + 90 + s * 5, t * 7);
    if (o.half) {
      // Flikene får ulik lengde
      const base = o.half;
      const reach = [1, 2, 3].map((k) => 1 + 0.16 * own(10 + k));
      o.half = base.map(([x, y], i) => { const k = reach[i < 4 ? 0 : i < 9 ? 1 : 2]; return i === 0 || i > 12 ? [x, y] : [x * k, y * k]; });
    }
  }
  let rim = o.palm ? palmRim(o, wobble) : pinnateRim(o, wobble);
  if (fantasy > 0 && form !== 'curl') rim = strangeRim(rim, form, fantasy * (o.palm || o.edge === 'lobed' ? 0.6 : 1), seed);
  const roll = form === 'curl' ? fantasy : 0;
  const ring = [rim];
  const inside = (x, y) => insideRings(ring, x, y);
  const sway = (t) => 0.018 * (1 + natural * 2.2) * Math.sin(t * 5 + seed) * t;

  // Hovednervene
  const reach = (a) => {
    let r = 0.02;
    while (r < 1.2 && inside(Math.sin(a) * r, Math.cos(a) * r)) r += 0.01;
    return r;
  };
  let main;
  if (o.palm) main = o.palm.map((a) => {
    const l = reach(a) * 0.985;
    return Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      const b = a + sway(t) * 1.5;
      return [Math.sin(b) * l * t, Math.cos(b) * l * t];
    });
  });
  else {
    const top = o.notch ? 1 - o.notch * 1.4 : 0.99;
    main = [Array.from({ length: 41 }, (_, i) => [sway(i / 40), (i / 40) * top])];
  }

  // En fantasikant kan ligge innenfor enden av hovednerven
  if (roll !== fantasy) main = main.map((pl) => {
    let end = pl.length - 1;
    while (end > 4 && !inside(...pl[end])) end--;
    return pl.slice(0, end + 1);
  });

  const side = [];
  const fine = [];
  const fields = [];
  if (o.arcs) {
    // Buenervet: nervene går side om side fra grunnen til spissen
    const lines = [];
    const n = Math.max(1, Math.round(o.arcs * sides));
    for (const s of [-1, 1]) for (let k = 1; k <= n; k++) {
      const share = k / (n + 1);
      lines.push({ s, k, pl: Array.from({ length: 49 }, (_, i) => {
        const t = 0.01 + (i / 48) * 0.97;
        return [s * o.width * o.form(t) * share + sway(t) * (1 - share), t];
      }) });
    }
    if (level > 1) side.push(...lines.map((l) => l.pl));
    if (level > 2) for (const s of [-1, 1]) for (let k = 0; k <= n; k++) {
      // Korte tverrnerver binder dem sammen
      const at = (j, t) => [s * o.width * o.form(t) * (j / (n + 1)) + sway(t) * (1 - j / (n + 1)), t];
      for (let t = 0.08 + rng.range(0, gap); t < 0.93; t += gap * 1.6 * rng.range(0.7, 1.3)) fine.push([at(k, t), at(k + 0.98, t + rng.range(-0.012, 0.012))]);
    }
  } else {
    const pairs = Math.max(2, Math.round(o.pairs * sides));
    main.forEach((axis, m) => {
      const own = length(axis);
      const count = m === 0 ? pairs : Math.max(2, Math.round(pairs * own * 0.8));
      const half = o.palm ? 0.34 * own : o.width;
      for (const s of [-1, 1]) {
        const row = [];
        const start = [...(o.base ?? []).map((lean, i) => ({ t: 0.004 + i * 0.012, lean })), ...Array.from({ length: count }, (_, k) => ({ k }))];
        for (const { k, t: t0, lean } of start) {
          let t = t0 ?? (o.palm ? 0.2 : 0.05) + (o.palm ? 0.68 : 0.84) * ((k + (s > 0 ? 0.35 : 0)) / count) ** 0.95;
          let hit = null;
          if (o.edge === 'lobed') {
            // Sidenerven går ut i en flik
            const top = ((k + 0.62 + s * 0.09) / o.teeth) ** (1 / 0.9);
            if (top > 0.93) continue;
            t = Math.max(0.03, top - 0.11 * (0.4 + o.form(top) * 0.7));
            hit = [s * o.width * o.form(top) * 0.93, top];
          }
          const { at, dir } = along(axis, t);
          let a = hit ? Math.atan2(hit[1] - at[1], hit[0] - at[0]) - s * 0.1 : dir - s * (lean ?? o.lean * (1.12 - 0.3 * t)) * rng.range(0.95, 1.05) * (1 + natural * 0.16 * noise.simplex2(seed + 120 + s * 9, t * 3 + m));
          const step = 0.008;
          const pl = [at];
          let [x, y] = at;
          // Går til like innenfor kanten, eller til den møter området til en annen hovednerve
          for (let i = 0; i < 200; i++) {
            a += s * (hit ? 0.6 : o.curve * (1 + i * step * 2.5) * 1.2) * step;
            [x, y] = [x + Math.cos(a) * step, y + Math.sin(a) * step];
            if (!inside(x + Math.cos(a) * 0.006, y + Math.sin(a) * 0.006)) break;
            if (main.length > 1 && i > 3) {
              const d = gapTo(axis, x, y);
              if (main.some((q, j) => j !== m && gapTo(q, x, y) < d * 1.08)) break;
            }
            pl.push([x, y]);
          }
          if (pl.length < 4) continue;
          row.push({ t, pl });
        }
        const air = row.length > 1 ? (own * 0.84) / row.length : half;
        if (roll > 0) for (const v of row) {
          // Fra virkelighet til fantasi: enden av sidenerven ruller seg sammen
          const keep = Math.max(4, Math.round(v.pl.length * (1 - 0.42 * roll)));
          const l = length(v.pl);
          v.pl = v.pl.slice(0, keep);
          const [p, q] = [v.pl.at(-2), v.pl.at(-1)];
          let a = Math.atan2(q[1] - p[1], q[0] - p[0]);
          let r = Math.min(air * 0.42, l * 0.2) * (0.6 + 0.4 * roll);
          let [x, y] = q;
          const turns = 1 + roll * 1.2;
          const n = Math.round(turns * 22);
          const shrink = (0.12) ** (1 / n);
          for (let i = 0; i < n; i++) {
            const da = (TAU * turns) / n;
            a += s * da;
            x += Math.cos(a) * r * da;
            y += Math.sin(a) * r * da;
            r *= shrink;
            v.pl.push([x, y]);
          }
        }
        if (level > 1) side.push(...row.map((v) => v.pl));
        for (let k = 0; k + 1 < row.length; k++) {
          const [a, b] = [row[k], row[k + 1]];
          if (roll < 0.02) fields.push({ side: s, k, m, ring: [...Array.from({ length: 9 }, (_, i) => along(axis, mix(a.t, b.t, i / 8)).at), ...b.pl, ...rimBetween(rim, b.pl.at(-1), a.pl.at(-1)), ...[...a.pl].reverse()] });
          if (level < 3 || roll > 0.6) continue;
          // Tverrnerver som sprosser i en stige mellom to sidenerver
          const [la, lb] = [length(a.pl), length(b.pl)];
          const far = la * (1 - roll * 0.6) * 0.97;
          const shift = Math.min(own * (b.t - a.t) * Math.cos(o.lean) * 0.8, 0.12);
          for (let d = gap * rng.range(0.5, 1.2); d < far; d += gap * rng.range(0.75, 1.3)) {
            const p = along(a.pl, d / la).at;
            const over = d - shift * rng.range(0.85, 1.15);
            if (over > lb) break;
            // Nærmest hovednerven ender tverrnerven i den i stedet
            const q = over > 0 ? along(b.pl, over / lb).at : along(axis, mix(a.t, b.t, clamp(d / shift, 0, 1))).at;
            const bow = rng.range(-0.12, 0.12);
            const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
            fine.push(Array.from({ length: 5 }, (_, i) => {
              const u = i / 4;
              const w = Math.sin(Math.PI * u) * bow;
              return [p[0] + dx * u - dy * w, p[1] + dy * u + dx * w];
            }));
          }
        }
      }
    });
  }
  // Hos blader med fliker eller fantasikant kan nervene krysse en bukt i kanten
  if (o.arcs && roll !== fantasy) side.splice(0, side.length, ...divide(side, inside, 0.004).yes);
  if (o.edge === 'lobed' || roll !== fantasy || natural) {
    const kept = fine.filter((pl) => pl.every((q) => inside(...q)));
    fine.length = 0;
    fine.push(...kept);
  }
  const net = level > 3 ? areoles(rim, cell, rng) : [];
  const stalk = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return [Math.sin(t * 2) * o.stalk * 0.12 * Math.sin(seed), -t * o.stalk];
  }).reverse();
  return { rim, rims: [rim], rimLines: [rim], parts: [{ ring: rim, veins: [...main, ...side] }], stalk, main, side, fine, net, spores: [], fields };
}

/** Fantasikant: pigger, krusninger eller dype fliker lagt på omrisset av et vanlig blad. */
function strangeRim(rim, form, amount, seed) {
  const all = length(rim);
  const count = { spikes: 24, frill: 34, lobes: 13 }[form];
  const deep = { spikes: 0.1, frill: 0.05, lobes: 0.13 }[form] * amount;
  const pts = resample(rim, all / 900);
  let run = 0;
  return unloop(pts.map((q, i) => {
    const [a, b] = [pts[Math.max(0, i - 7)], pts[Math.min(pts.length - 1, i + 7)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (i) run += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]);
    const u = (run / all) * count;
    const c = 0.5 + 0.5 * Math.cos(TAU * u);
    const w = form === 'spikes' ? c ** 5 * (0.7 + 0.3 * Math.sin(Math.floor(u + 0.5) * 2.7 + seed)) : form === 'frill' ? 0.5 * Math.sin(TAU * u) + 0.35 * Math.sin(TAU * u * 0.37 + seed) : -((1 - c) ** 2.5) * 0.8;
    // Rolig ved stilken, og aldri helt inn til hovednerven
    const calm = Math.min(1, (run / all) * 30, (1 - run / all) * 30) * (w < 0 ? Math.min(1, Math.abs(q[0]) / 0.16) : 1);
    // Høyre side går oppover, så utover er til høyre for retningen
    return [q[0] + ((b[1] - a[1]) / l) * w * deep * calm, q[1] - ((b[0] - a[0]) / l) * w * deep * calm];
  }));
}

/** Tar bort små løkker der en linje krysser seg selv. */
function unloop(pts, reach = 90) {
  const out = [pts[0]];
  const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [out.at(-1), pts[i + 1]];
    let to = 0;
    for (let j = Math.min(pts.length - 2, i + reach); j > i + 1; j--) {
      const [c, d] = [pts[j], pts[j + 1]];
      const [s1, s2, s3, s4] = [side(a, b, c), side(a, b, d), side(c, d, a), side(c, d, b)];
      if (s1 * s2 >= 0 || s3 * s4 >= 0) continue;
      const u = s3 / (s3 - s4);
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
      to = j;
      break;
    }
    if (to) i = to - 1;
    else out.push(b);
  }
  return out;
}

/** Legger bladet på arket. at: festet av stilken, dir: retningen mot spissen, size: lengden i mm, bend: bøy sidelengs. */
export function placeLeaf(leaf, { at, dir, size, bend = 0, mainMm = 0 }) {
  const [c, s] = [Math.cos(dir), Math.sin(dir)];
  const put = ([x, y]) => {
    // Bøyen følger hovednerven som en bue
    const a = bend * Math.max(0, y);
    const k = bend ? 1 / bend : 0;
    const [u, v] = bend && y > 0 ? [k * Math.sin(a) - x * Math.sin(a), k * (1 - Math.cos(a)) + x * Math.cos(a)] : [y, x];
    return [at[0] + (u * c - v * s) * size, at[1] + (u * s + v * c) * size];
  };
  const all = (list) => list.map((pl) => pl.map(put));
  const [rims, rimLines, stalk, main, side, fine, net, spores] = [leaf.rims, leaf.rimLines, [leaf.stalk], leaf.main, leaf.side, leaf.fine, leaf.net, leaf.spores].map(all);
  const axis = [...stalk[0], ...main[0].slice(1)];
  let thick = [axis, ...main.slice(1)];
  if (mainMm > 0) {
    // Hovednerven har bredde, smalere mot spissen
    const foot = length(stalk[0]) / length(axis);
    thick = [ribbon(axis, (t) => mainMm * (t < foot ? 1 : 1 - (0.93 * (t - foot)) / (1 - foot))).ring, ...main.slice(1).map((pl) => ribbon(pl, (t) => mainMm * 0.7 * (1 - 0.92 * t)).ring)];
  }
  return { rim: rims[0], rims, rimLines, parts: leaf.parts.map((q, i) => ({ ring: rims[i], veins: all(q.veins) })), main: thick, side, fine, net, spores, fields: leaf.fields.map((f) => ({ ...f, ring: f.ring.map(put) })) };
}

/** Gnag og hull i et blad: biter tatt fra kanten og hull mellom nervene. Gir lukkede ringer i bladets mål. */
export function bites(rims, amount, { rng, noise, base = null }) {
  const big = rims.reduce((m, q) => (length(q) > length(m) ? q : m), rims[0]);
  const xs = big.map((q) => q[0]);
  const ys = big.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const out = [];
  const want = Math.round(2 + amount * 20);
  for (let tries = 0; out.length < want && tries < want * 12; tries++) {
    const onEdge = rng.random() < 0.45;
    const q = onEdge ? big[Math.floor(rng.random() * big.length)] : [rng.range(x0, x1), rng.range(y0, y1)];
    const r = (x1 - x0 + y1 - y0) * rng.range(0.008, 0.02 + 0.03 * amount) * (onEdge ? 1.5 : 1);
    // Festet av stilken får stå, ellers faller bladet av
    if (base && Math.hypot(q[0] - base[0], q[1] - base[1]) < r * 1.5 + (x1 - x0 + y1 - y0) * 0.05) continue;
    if (out.some((o) => Math.hypot(o.q[0] - q[0], o.q[1] - q[1]) < (o.r + r) * 1.5)) continue;
    if (!onEdge && ![0, 1, 2, 3, 4, 5, 6, 7].every((k) => insideRings([big], q[0] + Math.cos(k * 0.785) * r * 1.6, q[1] + Math.sin(k * 0.785) * r * 1.6))) continue;
    const s = rng.range(0, 99);
    const n = 40;
    const ring = Array.from({ length: n + 1 }, (_, i) => {
      const a = ((i % n) / n) * TAU;
      const d = r * (1 + 0.35 * noise.simplex2(s + Math.cos(a) * 0.9, Math.sin(a) * 0.9) + 0.08 * Math.sin(a * 7));
      return [q[0] + Math.cos(a) * d, q[1] + Math.sin(a) * d];
    });
    out.push({ q, r, ring });
  }
  return out.map((o) => o.ring);
}

/** Trekker hullene fra en lukket form. Gir lukkede ringer, der hull inne i formen er egne ringer. */
export function subtract(ring, holes) {
  if (!holes.length) return [ring];
  const step = length(ring) / 500;
  const loose = [...cutAway([ring], holes.map((h) => ({ ring: h }))), ...divide(holes, (x, y) => insideRings([ring], x, y), step).yes];
  const out = [];
  const shut = (pl) => Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < step;
  const open = [];
  for (const pl of loose) {
    if (!shut(pl)) open.push([...pl]);
    else if (length(pl) > step * 4) out.push([...pl]); // små smuler tas ikke med
  }
  while (open.length) {
    const run = open.shift();
    for (;;) {
      const e = run.at(-1);
      let best = { d: Math.hypot(run[0][0] - e[0], run[0][1] - e[1]), i: -1 };
      open.forEach((pl, i) => {
        for (const back of [false, true]) {
          const q = back ? pl.at(-1) : pl[0];
          const d = Math.hypot(q[0] - e[0], q[1] - e[1]);
          if (d < best.d) best = { d, i, back };
        }
      });
      if (best.i < 0) break;
      const [next] = open.splice(best.i, 1);
      run.push(...(best.back ? next.reverse() : next));
    }
    run.push(run[0]);
    if (run.length > 4) out.push(run);
  }
  return out;
}
