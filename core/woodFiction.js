// core/woodFiction.js
// Den fiktive delen av «Årringer fra foto»: veden fortsetter utenfor fotoet, og kan gli over i fantasi. DOM-fri.
// Fotoets egne linjer røres ikke. Fantasien er en jevn forskyvning av arket (som å tøye en duk), brukt flere ganger
// etter hverandre. En slik forskyvning bretter aldri arket, så linjer som ikke krysser hverandre, gjør det heller ikke etterpå.

import { gaussianBlur } from './imageFilters.js';
import { flowLines } from './woodGrain.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ease = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

/** Treets vekst i fotoet: ringbreddene fra margen og utover, i samme mål som radiene. */
export function ringWidths(radii) {
  const mean = radii.map((r) => r.reduce((s, v) => s + v, 0) / r.length);
  return mean.map((v, i) => v - (i ? mean[i - 1] : 0));
}

/**
 * Nye årringer utenpå den ytterste, til de når limit. Breddene er trukket fra treets egne bredder, i den samme
 * rekkefølgen som de kom (gode og dårlige år ligger samlet), med nivået fra de siste årene.
 */
export function growRings(outer, widths, limit, { rng, noise, minWidth = 1, max = 500 }) {
  const n = outer.length;
  const late = widths.slice(-Math.max(4, Math.round(widths.length / 3)));
  const level = late.reduce((s, v) => s + v, 0) / Math.max(1, late.length) || minWidth * 2;
  const all = widths.reduce((s, v) => s + v, 0) / Math.max(1, widths.length) || 1;
  const o = rng.range(0, 500);
  const out = [];
  let prev = outer;
  let at = rng.int(0, Math.max(0, widths.length - 1));
  for (let i = 0; i < max && Math.min(...prev) < limit; i++) {
    if (at >= widths.length) at = rng.int(0, Math.max(0, widths.length - 1));
    const w = Math.max(minWidth, level * clamp((widths[at++] ?? all) / all, 0.45, 1.9) * rng.range(0.9, 1.1));
    const before = prev;
    prev = Float32Array.from(before, (r, k) => {
      const a = (k / n) * Math.PI * 2;
      return r + Math.max(minWidth * 0.7, w * (1 + 0.35 * noise.simplex2(o + Math.cos(a) * 0.8 + i * 0.05, o + Math.sin(a) * 0.8)));
    });
    out.push(prev);
  }
  return out;
}

/** Forskyvningen: warp(x, y, m) flytter punktet, der m fra 0 til 1 sier hvor fiktivt stedet er. */
export function dream(fantasy, { rng, noise }) {
  const rounds = Array.from({ length: 4 }, () => [rng.range(0, 900), rng.range(0, 900)]);
  return (x, y, m) => {
    const f = fantasy * m;
    if (f <= 0) return [x, y];
    for (const [a, b] of rounds) {
      const dx = 5 * noise.simplex2(a + x / 55, b + y / 55) + 0.6 * noise.simplex2(b + x / 17, a + y / 17);
      const dy = 5 * noise.simplex2(b + 77 + x / 55, a + y / 55) + 0.6 * noise.simplex2(a + 77 + x / 17, b + y / 17);
      x += dx * f;
      y += dy * f;
    }
    return [x, y];
  };
}

/** Skjøter linjer som møtes ende mot ende, så de blir én. */
export function weld(lines, tol = 0.05) {
  const out = lines.map((pl) => pl);
  const cell = (q) => `${Math.round(q[0] / tol / 4)},${Math.round(q[1] / tol / 4)}`;
  const ends = new Map();
  const near = (q) => {
    const [i, j] = cell(q).split(',').map(Number);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const e of ends.get(`${i + a},${j + c}`) ?? []) if (out[e] && [out[e][0], out[e].at(-1)].some((r) => Math.hypot(r[0] - q[0], r[1] - q[1]) < tol)) return e;
    return -1;
  };
  for (let i = 0; i < out.length; i++) {
    let pl = out[i];
    out[i] = null;
    for (let tries = 0; tries < 4; tries++) {
      const meets = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]) < tol;
      if (meets(pl[0], pl.at(-1))) break;
      let e = near(pl.at(-1));
      if (e < 0) {
        e = near(pl[0]);
        if (e < 0) break;
        pl = [...pl].reverse();
      }
      const q = out[e];
      out[e] = null;
      pl = [...pl, ...(meets(q[0], pl.at(-1)) ? q : [...q].reverse()).slice(1)];
    }
    out[i] = pl;
    for (const q of [pl[0], pl.at(-1)]) {
      const c = cell(q);
      if (!ends.has(c)) ends.set(c, []);
      ends.get(c).push(i);
    }
  }
  return out.filter(Boolean);
}

/** Deler linjer i det som ligger innenfor og utenfor. inside(x, y) → true/false. Bitene møtes i grensen. */
export function divide(lines, inside, step = 0.5) {
  const yes = [];
  const no = [];
  for (const pl of lines) {
    let run = [pl[0]];
    let was = inside(...pl[0]);
    const first = was;
    const had = (was ? yes : no).length;
    const flush = () => {
      if (run.length > 1) (was ? yes : no).push(run);
    };
    for (let i = 1; i < pl.length; i++) {
      const [ax, ay] = pl[i - 1];
      const [bx, by] = pl[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 1; k <= n; k++) {
        const q = [ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n];
        const now = inside(...q);
        if (now !== was) {
          // Grensen finnes med halvering
          let a = run.at(-1);
          let b = q;
          for (let t = 0; t < 12; t++) {
            const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            if (inside(...m) === was) a = m;
            else b = m;
          }
          run.push(a);
          flush();
          run = [b];
          was = now;
        }
        if (k === n || now !== was) run.push(q);
      }
    }
    flush();
    // En lukket linje som ble delt, starter midt i en bit: første og siste bit hører sammen
    const side = was ? yes : no;
    const loop = Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 1e-6;
    if (loop && was === first && side.length > had + 1) side[had] = [...side.pop(), ...side[had].slice(1)];
  }
  return { yes, no };
}

/**
 * Fibrene fortsetter utenfor fotoet av en planke.
 * bounds: tegneområdet i mm. known(x, y) → retningen [dx, dy] der fotoet viser ved, ellers null.
 * lines: fotoets linjer i mm. Endene som stopper i kanten av fotoet, fortsetter først. Så fylles resten.
 */
export function growGrain({ bounds: b, known, lines, angle, gap, rng, noise, minMm = 6 }) {
  const cell = 0.7;
  const w = Math.ceil(b.w / cell);
  const h = Math.ceil(b.h / cell);
  const n = w * h;
  const real = new Uint8Array(n);
  let c2 = new Float32Array(n);
  let s2 = new Float32Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = known(b.x + (x + 0.5) * cell, b.y + (y + 0.5) * cell);
      if (!d) continue;
      const p = y * w + x;
      real[p] = 1;
      c2[p] = d[0] * d[0] - d[1] * d[1];
      s2[p] = 2 * d[0] * d[1];
    }
  // Langs veden gjentas mønsteret fra kanten av fotoet, slik at buer fortsetter som nye buer
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const reach = Math.hypot(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (real[p]) continue;
      for (let d = 2; d < reach; d += 2) {
        const hit = [1, -1].map((e) => [Math.round(x + ux * d * e), Math.round(y + uy * d * e)]).find(([i, j]) => i >= 0 && j >= 0 && i < w && j < h && real[j * w + i]);
        if (!hit) continue;
        const q = hit[1] * w + hit[0];
        const f = 0.35 * Math.exp((-d * cell) / 160);
        c2[p] = c2[q] * f;
        s2[p] = s2[q] * f;
        break;
      }
    }
  // Retningen spres utover fra fotoet, og går mot hovedretningen lenger ut
  const C = new Float32Array(n);
  const S = new Float32Array(n);
  for (const [sigma, share] of [[3, 1], [9, 0.2], [26, 0.05], [60, 0.012]]) {
    const wa = gaussianBlur(c2, w, h, sigma / cell);
    const wb = gaussianBlur(s2, w, h, sigma / cell);
    for (let i = 0; i < n; i++) {
      C[i] += wa[i] * share;
      S[i] += wb[i] * share;
    }
  }
  const o = rng.range(0, 500);
  const dx = new Float32Array(n);
  const dy = new Float32Array(n);
  const tone = new Float32Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const turn = 2 * (angle + 0.12 * noise.simplex2(o + (x * cell) / 70, o + (y * cell) / 70));
      const t = 0.5 * Math.atan2(S[p] + 0.0015 * Math.sin(turn), C[p] + 0.0015 * Math.cos(turn));
      dx[p] = Math.cos(t);
      dy[p] = Math.sin(t);
      // Tettheten varierer på tvers av fibrene, som gode og dårlige år
      const across = -(x * cell) * Math.sin(angle) + y * cell * Math.cos(angle);
      tone[p] = noise.simplex2(o + 50 + across / 9, o) * 0.9;
    }
  const at = (x, y) => clamp(Math.floor((y - b.y) / cell), 0, h - 1) * w + clamp(Math.floor((x - b.x) / cell), 0, w - 1);
  const isReal = (x, y) => real[at(x, y)] === 1;
  const inBounds = (x, y) => x > b.x && y > b.y && x < b.x + b.w && y < b.y + b.h;

  const field = { w, h, k: 1 / cell, dx, dy, tone };
  const toGrid = ([x, y]) => [x - b.x, y - b.y];
  // Endene i kanten av fotoet
  const tails = [];
  for (const pl of lines) {
    if (pl.length < 2) continue;
    for (const [end, prev] of [[pl[0], pl[1]], [pl.at(-1), pl.at(-2)]]) {
      const l = Math.hypot(end[0] - prev[0], end[1] - prev[1]) || 1;
      const v = [(end[0] - prev[0]) / l, (end[1] - prev[1]) / l];
      if ([1, 2, 3].some((d) => inBounds(end[0] + v[0] * d, end[1] + v[1] * d) && !isReal(end[0] + v[0] * d, end[1] + v[1] * d))) tails.push({ from: toGrid(end), v });
    }
  }
  const outside = (x, y) => isReal(x + b.x, y + b.y);
  return flowLines(field, { gapPx: gap, minPx: minMm, darkness: 0.5, outside, tails }).map((pl) => pl.map(([x, y]) => [clamp(x + b.x, b.x, b.x + b.w), clamp(y + b.y, b.y, b.y + b.h)]));
}
