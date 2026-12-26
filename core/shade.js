// core/shade.js
// Skyggelegging med streker eller prikker. Hver linje i skraveringen har sin egen terskel, så det blir flere linjer jo
// mørkere flaten er, og avstanden mellom dem er aldri mindre enn den valgte. DOM-fri.
//
// Et legeme er { box: { x, y, w, h }, facing(x, y) → { n: [x, y, z], z, id, hollow } | null } i mm på arket.

import { darkness, isLit, lightFrom } from './light.js';
import { resample, simplify } from './polyline.js';
import { createRng } from './prng.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Rekkefølgen linjene kommer i når det blir mørkere: først hver åttende, så de midt mellom
const ORDER = [0, 4, 2, 6, 1, 5, 3, 7];
const threshold = (k) => 0.35 + (0.61 * ORDER[((k % 8) + 8) % 8]) / 8;

/** Skyggene på legemene, som polylines. p: feltene fra lightFields. */
export function shadeLines(p, solids, { seed = 1 } = {}) {
  if (!isLit(p)) return [];
  const light = lightFrom(p.lightDeg, p.lightHeightDeg);
  const power = p.shadePct / 100;
  const sp = p.shadeSpacingMm;
  const out = [];
  for (const solid of solids) out.push(...shadeOne(p, solid, { light, power, sp, rng: createRng(seed + 900) }));
  return out;
}

/** Skyggesiden av tynne strå og stengler: en strek til, på siden bort fra lyset, der strået står på tvers av det. */
export function lineShadows(p, lines, least = 20) {
  if (!isLit(p)) return [];
  const [lx, ly] = lightFrom(p.lightDeg, p.lightHeightDeg);
  const off = Math.min(0.6, p.shadeSpacingMm * 0.7);
  const out = [];
  for (const line of lines) {
    if (length(line) < least) continue;
    const pts = resample(line, 1);
    let run = [];
    const end = () => {
      if (run.length > 3) out.push(simplify(run, 0.03));
      run = [];
    };
    pts.forEach(([x, y], i) => {
      const [a, b] = [pts[Math.max(0, i - 2)], pts[Math.min(pts.length - 1, i + 2)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      const lit = nx * lx + ny * ly;
      if (Math.abs(lit) * p.shadePct < 25) return end();
      const side = lit > 0 ? -1 : 1;
      run.push([x + nx * side * off, y + ny * side * off]);
    });
    end();
  }
  return out;
}

/** Laget med skygge, klart til å legges sammen med de andre lagene. Tomt når skyggen er av. stems: tynne linjer som får en skyggeside. */
export function shadeLayer(p, solids, { layerIndex, seed = 1, stems = [], clip = (l) => l }) {
  const polylines = isLit(p) ? clip([...shadeLines(p, solids(), { seed }), ...lineShadows(p, stems)]) : [];
  return polylines.length ? [{ layerIndex, name: 'Lys og skygge', color: '#4a4f57', polylines }] : [];
}

function shadeOne(p, { box, facing }, { light, power, sp, rng }) {
  // Kastet skygge faller utenfor legemet, så ruten må være større
  const flat = Math.hypot(light[0], light[1]) || 1e-6;
  const cell = clamp(Math.max(sp * 0.6, Math.sqrt(box.w * box.h) / 420), 0.25, 1.5);
  const sample = (b) => {
    const [cols, rows] = [Math.ceil(b.w / cell) + 3, Math.ceil(b.h / cell) + 3];
    const g = { cols, rows, cellMm: cell, x0: b.x - cell, y0: b.y - cell };
    const at = Array.from({ length: cols * rows }, (_, o) => facing(g.x0 + ((o % cols) + 0.5) * cell, g.y0 + (Math.floor(o / cols) + 0.5) * cell));
    return { ...g, at };
  };
  const g = sample(box);
  let [low, high] = [Infinity, -Infinity];
  for (const q of g.at) if (q && !q.hollow) {
    low = Math.min(low, q.z);
    high = Math.max(high, q.z);
  }
  if (low > high) return [];
  const dark = (q) => clamp(darkness(q.n, light, q.hollow) * power, 0, 1);
  const out = [];

  if (p.shade === 'dots') {
    const step = sp * 1.25;
    for (let y = box.y; y < box.y + box.h; y += step) for (let x = box.x; x < box.x + box.w; x += step) {
      const [u, v, dice, a] = [x + rng.range(0, 0.9) * step, y + rng.range(0, 0.9) * step, rng.random(), rng.range(0, Math.PI)];
      const q = facing(u, v);
      if (q && dice < (dark(q) - 0.2) * 1.25) out.push([[u, v], [u + 0.3 * Math.cos(a), v + 0.3 * Math.sin(a)]]);
    }
  } else {
    const main = (p.shadeAngleDeg * Math.PI) / 180;
    out.push(...hatch(g, facing, { angle: main, bulge: p.shade === 'straight' ? 0 : 0.75, sp, low, tone: dark }));
    if (p.shade === 'cross') out.push(...hatch(g, facing, { angle: main + 1.25, bulge: 0.75, sp, low, tone: (q) => (dark(q) - 0.4) * 1.5 }));
  }
  if (p.castShadow) {
    const reach = Math.min(((high - low) * flat) / Math.max(0.08, light[2]), Math.max(box.w, box.h) * 1.2);
    const [dx, dy] = [(-light[0] / flat) * reach, (-light[1] / flat) * reach];
    const b = { x: box.x + Math.min(0, dx), y: box.y + Math.min(0, dy), w: box.w + Math.abs(dx), h: box.h + Math.abs(dy) };
    const step = Math.max(cell * 1.5, reach / 40);
    const covered = (x, y) => {
      if (facing(x, y)) return false;
      for (let t = step / 2; t < reach; t += step) {
        const q = facing(x + (light[0] / flat) * t, y + (light[1] / flat) * t);
        if (q && q.z - low >= (t * light[2]) / flat - step * 0.2) return true;
      }
      return false;
    };
    const angle = p.shade === 'dots' ? 0 : (p.shadeAngleDeg * Math.PI) / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const gap = sp * (2 / clamp(power, 0.4, 2));
    const corners = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]];
    const [us, vs] = [corners.map(([x, y]) => x * c + y * s), corners.map(([x, y]) => -x * s + y * c)];
    for (let v = Math.ceil(Math.min(...vs) / gap) * gap; v < Math.max(...vs); v += gap) {
      let from = null;
      const put = (u) => {
        if (from !== null && u - from > 0.8) out.push([[from * c - v * s, from * s + v * c], [u * c - v * s, u * s + v * c]]);
        from = null;
      };
      for (let u = Math.min(...us); u <= Math.max(...us) + cell; u += cell * 0.7) {
        if (covered(u * c - v * s, u * s + v * c)) from ??= u;
        else put(u - cell * 0.7);
      }
      put(Math.max(...us));
    }
  }
  return out;
}

/** Linjer der flaten kuttes av skrå plan. bulge: hvor mye linjene buer med formen (0 = rette). */
function hatch(g, facing, { angle, bulge, sp, low, tone }) {
  const [c, s] = [-Math.sin(angle), Math.cos(angle)];
  const { cols, rows, cellMm, x0, y0, at } = g;
  // Utenfor legemet brukes høyden i kanten, så linjene ikke knekker der
  const z = Float32Array.from(at, (q) => (q ? q.z - low : NaN));
  for (let round = 0; round < 3; round++) {
    const was = z.slice();
    for (let o = 0; o < z.length; o++) if (Number.isNaN(was[o])) {
      for (const d of [o % cols ? -1 : 0, (o + 1) % cols ? 1 : 0, -cols, cols]) if (was[o + d] >= -1e9) z[o] = was[o + d];
    }
  }
  // Høydene kommer fra et rutenett: jevnes de litt ut, blir ikke linjene hakkete. Kanter mellom deler beholdes.
  for (let round = 0; round < 3; round++) {
    const was = z.slice();
    for (let o = cols; o < z.length - cols; o++) {
      if (Number.isNaN(was[o])) continue;
      let [sum, n] = [was[o] * 2, 2];
      for (const d of [-1, 1, -cols, cols]) if (Math.abs(was[o + d] - was[o]) < cellMm * 4) {
        sum += was[o + d];
        n++;
      }
      z[o] = sum / n;
    }
  }
  const data = Float32Array.from({ length: cols * rows }, (_, o) => (x0 + ((o % cols) + 0.5) * cellMm) * c + (y0 + (Math.floor(o / cols) + 0.5) * cellMm) * s + bulge * (Number.isNaN(z[o]) ? 0 : z[o]));
  let [min, max] = [Infinity, -Infinity];
  data.forEach((v, o) => {
    if (!at[o]) return;
    min = Math.min(min, v);
    max = Math.max(max, v);
  });
  /** Hvor mange ganger tettere linjene ligger her enn på en flat flate. */
  const squeeze = ([x, y]) => {
    const i = clamp(Math.round((x - x0) / cellMm - 0.5), 1, cols - 2);
    const o = clamp(Math.round((y - y0) / cellMm - 0.5), 1, rows - 2) * cols + i;
    return Math.hypot(data[o + 1] - data[o - 1], data[o + cols] - data[o - cols]) / (2 * cellMm);
  };
  const out = [];
  for (const [k, lines] of levels({ cols, rows, data, cellMm, x0, y0 }, sp, Math.ceil(min / sp), Math.floor(max / sp))) {
    for (const pl of lines) {
      let run = [];
      let before = null;
      let miss = 0;
      const end = () => {
        if (run.length > 2 && length(run) > sp * 1.6) out.push(simplify(run, 0.03));
        run = [];
        before = null;
        miss = 0;
      };
      for (const q of pl) {
        const f = facing(...q);
        // Et hopp i høyden er en kant mellom to deler: der brytes linjen
        if (!f || (before && Math.abs(f.z - before.z) > cellMm * 5)) {
          end();
          if (!f) continue;
        }
        // Små glipp i skyggen tettes, så linjene blir hele
        // Der linjene klemmes sammen, tegnes bare annenhver, hver fjerde og så videre
        const tight = squeeze(q);
        let stride = 1;
        while (stride * 1.25 < tight && stride < 64) stride *= 2;
        if (k % stride || tone(f) < threshold(k / stride)) miss++;
        else miss = 0;
        if (miss > 2 || (miss && !run.length)) {
          end();
          continue;
        }
        run.push(q);
        before = f;
      }
      end();
    }
  }
  return out;
}

/** Alle nivålinjene i ett gjennomløp: [[k, linjer], …] der flaten er k · step. Mye raskere enn ett gjennomløp for hvert nivå. */
function levels({ cols, rows, data, cellMm, x0, y0 }, step, from, to) {
  const found = new Map(); // k → [[kant, kant], …]
  const at = (o) => [x0 + ((o % cols) + 0.5) * cellMm, y0 + (Math.floor(o / cols) + 0.5) * cellMm];
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const o = j * cols + i;
    const c = [o, o + 1, o + cols + 1, o + cols];
    const v = c.map((q) => data[q]);
    const [lo, hi] = [Math.min(...v), Math.max(...v)];
    for (let k = Math.max(from, Math.ceil(lo / step)); k <= to && k * step <= hi; k++) {
      const t = k * step;
      const cut = [];
      for (let e = 0; e < 4; e++) if ((v[e] < t) !== (v[(e + 1) % 4] < t)) cut.push([o * 2, (o + 1) * 2 + 1, (o + cols) * 2, o * 2 + 1][e]);
      if (!found.has(k)) found.set(k, []);
      for (let e = 0; e + 1 < cut.length; e += 2) found.get(k).push([cut[e], cut[e + 1]]);
    }
  }
  // Kant 2o ligger mellom o og naboen til høyre, 2o + 1 mellom o og naboen under
  const point = (e, t) => {
    const o = e >> 1;
    const q = e & 1 ? o + cols : o + 1;
    const f = (t - data[o]) / (data[q] - data[o]);
    const [a, b] = [at(o), at(q)];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  return [...found].map(([k, parts]) => {
    const near = new Map();
    parts.forEach((p, i) => p.forEach((e) => (near.has(e) ? near.get(e).push(i) : near.set(e, [i]))));
    const used = new Uint8Array(parts.length);
    const walk = (e) => {
      const chain = [e];
      for (let i = near.get(e).find((q) => !used[q]); i !== undefined; i = near.get(e).find((q) => !used[q])) {
        used[i] = 1;
        e = parts[i][0] === e ? parts[i][1] : parts[i][0];
        chain.push(e);
      }
      return chain;
    };
    const lines = [];
    for (const [e, list] of near) if (list.length === 1 && !used[list[0]]) lines.push(walk(e));
    parts.forEach((p, i) => used[i] || lines.push(walk(p[0])));
    return [k, lines.map((l) => l.map((e) => point(e, k * step)))];
  });
}
const length = (pl) => pl.reduce((m, q, i) => (i ? m + Math.hypot(q[0] - pl[i - 1][0], q[1] - pl[i - 1][1]) : 0), 0);
