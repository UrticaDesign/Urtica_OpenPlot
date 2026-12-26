// core/bulbCut.js
// Løk og kål i snitt. Løken er lag på lag av fortykkede bladbaser rundt ett eller flere vekstpunkter. Kålhodet
// er blader som sitter vekselvis på stammen, legger seg over hverandre og folder seg. Tallene er anslag. DOM-fri.

import { folder, foldLine } from './fold.js';
import { isolines } from './marchingSquares.js';
import { resample } from './polyline.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GOLDEN = 2.399963;

export const CUTS = {
  cabbage: { layers: 20, fold: 0.85, ratio: 1.02 },
  cabbageCross: { layers: 20, fold: 0.85, ratio: 1 },
  onion: { layers: 11, fold: 0.03, ratio: 1 },
  onionLong: { layers: 10, fold: 0.02, ratio: 1.45 },
  leek: { layers: 17, fold: 0.05, ratio: 1 },
};

/**
 * @param {object} o  kind, center, radius (mm), layers (faktor), level 1–4, folds (faktor), foldMm, centers 1–4,
 *   twist (radianer), thick (faktor), rng, noise
 * @returns {{rim, lines, core, fine, bands}}  bands: [ytre ring, (indre ring)] per lag, til fyll
 */
export function bulbCut({ kind, center: [cx, cy], radius: R, layers = 1, level = 3, folds = 1, foldMm = 0, centers = 1, twist = 0, thick = 1, rng, noise }) {
  const o = CUTS[kind];
  const n = Math.max(3, Math.round(o.layers * layers * [0.5, 0.8, 1, 1][level - 1]));
  const seed = rng.range(0, 500);
  const out = { rim: [], lines: [], core: [], fine: [], bands: [] };
  const lump = (a) => 1 + 0.035 * noise.simplex2(seed + Math.cos(a) * 0.9, seed + Math.sin(a) * 0.9) + 0.015 * Math.sin(a * 3 + seed);
  const twine = twist && !kind.endsWith('Long') && kind !== 'cabbage' ? ([x, y]) => {
    const [dx, dy] = [x - cx, y - cy];
    const a = twist * Math.max(0, 1 - Math.hypot(dx, dy) / R) ** 1.5;
    return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
  } : (q) => q;
  const fold = (calm, size) => {
    const f = folder({ noise, seed, size: foldMm || size, amount: o.fold * folds, calm });
    return (pl, step = 0.9) => foldLine(resample(pl, Math.max(0.6, step * 2)), (q) => f(twine(q)), step);
  };
  const step = Math.max(0.4, R * 0.012);

  if (kind === 'cabbage' || kind === 'cabbageCross') {
    const long = kind === 'cabbage';
    // Skallene er like former i ulik størrelse rundt toppen av stammen
    const [px, py] = long ? [cx, cy + R * 0.12] : [cx, cy];
    const shell = (s, a) => {
      // a = 0 rett ned, øker mot klokka på høyre side
      const r = R * s * lump(a) * (long ? 1 - 0.07 * Math.cos(a) ** 2 + (Math.cos(a) < 0 ? 0.1 : 0) * Math.cos(a) ** 2 : 1);
      return [px + Math.sin(a) * r, py + Math.cos(a) * r * (long ? 0.94 : 1)];
    };
    const wide = (y) => R * 0.115 * clamp(1.05 - 0.62 * ((cy + R * 0.98 - y) / (R * 0.98)), 0.2, 1.1); // halv bredde på stammen
    const calm = (x, y) => {
      const d = Math.hypot(x - px, (y - py) / (long ? 0.94 : 1)) / R;
      const rim = clamp((0.97 - d) * 5, 0, 1);
      const stem = long ? clamp((Math.abs(x - px) - wide(y)) / (R * 0.13), y < py - R * 0.05 ? clamp((py - R * 0.05 - y) / (R * 0.15), 0, 1) : 0, 1) : clamp((d - 0.1) * 6, 0, 1);
      return rim * stem;
    };
    const bend = fold(calm, R * 0.23);
    const low = 0.14;
    for (let i = 0; i < n; i++) {
      const s = mix(1, low, (i / n) ** 0.92);
      const gap = ((1 - low) / n) * 0.95;
      const fat = 0.5 * thick;
      let path;
      let width;
      if (long) {
        const side = i % 2 ? 1 : -1;
        // Bladet sitter på siden av stammen, går rundt hodet og litt forbi toppen
        const from = Math.asin(clamp((wide(py + R * s * 0.9) * 0.96) / (R * s), 0, 0.95));
        const to = Math.PI + rng.range(0.15, 0.85) * (i < 2 ? 0.6 : 1);
        path = Array.from({ length: 121 }, (_, k) => {
          const t = k / 120;
          return shell(s - gap * 0.55 * t * 0.5, side * mix(from, to, t));
        });
        width = (t) => gap * R * fat * (0.35 + 1.15 * Math.exp(-t * 7)) * Math.min(1, (1 - t) * 14);
      } else {
        const a0 = i * GOLDEN;
        const span = i < 2 ? 5.6 : rng.range(3.6, 5);
        path = Array.from({ length: 121 }, (_, k) => {
          const t = k / 120;
          // Den ene kanten legger seg inn under naboen
          return shell(s - gap * 0.9 * (t - 0.5), a0 + (t - 0.5) * span);
        });
        width = (t) => gap * R * fat * (0.3 + 1.3 * Math.exp(-(((t - 0.5) / 0.11) ** 2))) * Math.min(1, t * 14, (1 - t) * 14);
      }
      const outer = bend(path, step);
      const list = i === 0 ? out.rim : out.lines;
      // Innsiden av bladet: tykk midtnerve, tynn bladplate
      const m = path.length - 1;
      const inner = path.map((q, k) => {
        const [a, b] = [path[Math.max(0, k - 1)], path[Math.min(m, k + 1)]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        let [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        if (nx * (px - q[0]) + ny * (py - q[1]) < 0) [nx, ny] = [-nx, -ny];
        return [q[0] + nx * width(k / m), q[1] + ny * width(k / m)];
      });
      const inside = bend(inner, step);
      list.push(outer);
      if (level > 2) out.lines.push(inside);
      out.bands.push([[...outer, ...[...inside].reverse(), outer[0]]]);
      if (level > 3) for (let k = 6; k < m - 6; k += 5) {
        // Små nerver på tvers i det tykke bladet
        const [a, b] = [path[k], inner[k]];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.35) out.fine.push(bend([[mix(a[0], b[0], 0.2), mix(a[1], b[1], 0.2)], [mix(a[0], b[0], 0.8), mix(a[1], b[1], 0.8)]], step));
      }
    }
    if (long) {
      const top = py - R * 0.12;
      const foot = cy + R * 1.02;
      const side = (k) => Array.from({ length: 21 }, (_, i) => {
        const y = mix(foot, top, i / 20);
        return [px + k * wide(y) * (i === 20 ? 0.35 : 1), y];
      });
      const stem = [...side(-1), ...side(1).reverse()];
      out.core.push([...stem, stem[0]]);
      if (level > 2) for (const k of [-0.5, 0, 0.5]) out.fine.push(Array.from({ length: 16 }, (_, i) => {
        const y = mix(foot - R * 0.03, top + R * 0.08, i / 15);
        return [px + k * wide(y) + Math.sin(i + k * 9) * R * 0.004, y];
      }));
    } else {
      const star = Array.from({ length: 61 }, (_, i) => {
        const a = (i / 60) * TAU;
        const r = R * 0.075 * (1 + 0.18 * Math.cos(a * 5 + seed));
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      });
      out.core.push(star);
    }
    return out;
  }

  if (kind === 'onionLong') {
    // Lengdesnitt: skjellene sitter på løkskiven nederst og samles i halsen
    const H = R * o.ratio;
    const foot = cy + H;
    const w = (t) => R * (0.2 + 0.8 * Math.sin(Math.PI * clamp(t / 0.86, 0, 1) ** 0.82) ** 0.75) * (t > 0.62 ? mix(1, 0.62, (t - 0.62) / 0.38) : 1);
    const bend = fold((x, y) => clamp((foot - y) / (H * 0.4), 0, 1) * clamp(1.15 - Math.abs(x - cx) / R, 0, 1), R * 0.5);
    for (let i = 0; i < n; i++) {
      const s = 1 - i / n;
      const h = mix(0.5, 1, s ** 0.8) * 2 * H;
      const wall = (k, ds, lift) => bend(Array.from({ length: 81 }, (_, j) => {
        const t = j / 80;
        const u = s - ds;
        // Innerst møtes sidene i en spiss
        const close = i > 1 ? Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2)) : 1;
        return [cx + k * u * w((t * h * lift) / (2 * H)) * lump(k > 0 ? t * 3 : 3 + t * 3) * close, foot - R * 0.09 * (1 - u * u * 0.6) - t * h * lift];
      }), step);
      const ring = (ds, lift) => [...wall(-1, ds, lift), ...wall(1, ds, lift).reverse()];
      const outer = ring(0, 1);
      (i === 0 ? out.rim : out.lines).push(outer);
      if (level > 2 && i > 0) {
        const inner = ring((0.24 * thick) / n, 0.985);
        out.lines.push(inner);
        out.bands.push([[...outer, outer[0]]]);
      } else out.bands.push([[...outer, outer[0]]]);
      if (level > 3 && i > 0) for (const k of [-1, 1]) for (const v of [0.35, 0.65]) out.fine.push(wall(k, v / n, 0.94).slice(4, -10));
    }
    const plate = Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * TAU;
      return [cx + Math.cos(a) * R * 0.26, foot + Math.sin(a) * R * 0.06];
    });
    out.core.push(plate);
    const roots = [7, 13, 21, 30][level - 1];
    for (let i = 0; i < roots; i++) {
      const u = (i / (roots - 1)) * 2 - 1;
      let [x, y] = [cx + u * R * 0.24, foot + R * 0.045 * Math.sqrt(1 - u * u * 0.95)];
      let a = Math.PI / 2 - u * 0.8;
      const pl = [[x, y]];
      const len = R * rng.range(0.16, 0.34);
      for (let k = 0; k < 14; k++) {
        a += rng.range(-0.3, 0.3);
        x += (Math.cos(a) * len) / 14;
        y += (Math.sin(a) * len) / 14;
        pl.push([x, y]);
      }
      out.fine.push(pl);
    }
    return out;
  }

  // Løk og purre på tvers: avstanden til ett eller flere vekstpunkter gir ringene. Ytterst går de rundt alle.
  const c = Math.max(1, Math.round(centers));
  const spots = Array.from({ length: c }, (_, i) => {
    const a = seed + (i / c) * TAU;
    const d = c > 1 ? R * 0.36 * rng.range(0.85, 1.1) : R * 0.05;
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
  });
  const cell = R / 110;
  const N = Math.ceil((R * 2.3) / cell);
  const [x0, y0] = [cx - R * 1.15, cy - R * 1.15];
  const data = new Float32Array(N * N);
  const soft = 0.07;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [x, y] = [x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell];
    const d = -soft * Math.log(spots.reduce((s, [a, b]) => s + Math.exp(-Math.hypot(x - a, y - b) / R / soft), 0));
    const r = Math.hypot(x - cx, y - cy) / R / lump(Math.atan2(y - cy, x - cx));
    // Utover går formen over i et jevnt omriss
    data[j * N + i] = -mix(d, r, clamp((r - 0.5) * 2.4, 0, 1));
  }
  const bend = fold((x, y) => clamp((1.02 - Math.hypot(x - cx, y - cy) / R) * 5, 0, 1), R * 0.35);
  const ringsAt = (v) => isolines({ cols: N, rows: N, data, cellMm: cell, x0, y0 }, -v, { padValue: -9 }).filter((pl) => pl.length > 8).map((pl) => bend(pl, step)).map((pl) => [...pl, pl[0]]);
  const widths = Array.from({ length: n }, (_, i) => rng.range(0.75, 1.25) * (i === 0 ? 0.35 : 1));
  const sum = widths.reduce((s, v) => s + v, 0);
  let v = 1;
  const low = 0.07;
  let last = null;
  for (let i = 0; i < n; i++) {
    const w = (widths[i] / sum) * (1 - low);
    const outer = ringsAt(v);
    (i === 0 ? out.rim : out.lines).push(...outer);
    if (last) out.bands.push([...last, ...outer]);
    if (level > 2 && i > 0) {
      const inner = ringsAt(v - w * 0.16 * thick);
      out.lines.push(...inner);
      last = inner;
    } else last = outer;
    if (level > 3 && i > 0) for (const pl of ringsAt(v - w * 0.58)) {
      // Ledningsstrengene sees som små prikker i hvert skjell
      const dots = resample(pl, Math.max(2.2, w * R * 1.1));
      const r = Math.max(0.18, w * R * 0.07);
      for (const [x, y] of dots) out.fine.push(Array.from({ length: 9 }, (_, k) => [x + Math.cos((k / 8) * TAU) * r, y + Math.sin((k / 8) * TAU) * r]));
    }
    v -= w;
  }
  if (last) out.bands.push(last);
  out.core.push(...ringsAt(low));
  return out;
}
