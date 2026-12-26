// core/fold.js
// Folder linjer uten at de krysser hverandre. Stoffet flyter i virvler (en strøm uten kilder og sluk), så
// linjer som ligger side om side, blir liggende side om side, slik bladene i et kålhode gjør.

import { length, resample, simplify } from './polyline.js';
import { SpatialHash } from './spatialHash.js';

/**
 * @param {object} o  noise, seed, size (bredden på foldene i mm), amount (0 = ingen folder, 1 = kraftige),
 *   calm(x, y) 0–1: hvor mye som får røre seg der (0 ved kanten og stammen)
 * @returns {(q: [number, number]) => [number, number]}
 */
export function folder({ noise, seed = 0, size, amount, calm }) {
  if (amount <= 0) return (q) => q;
  const steps = Math.max(4, Math.round(12 * Math.sqrt(amount)));
  const push = (size * size * 0.2 * amount) / steps;
  const e = size * 0.04;
  // Strømmen følger høydelinjene i et jevnt terreng
  const hill = (x, y) => (noise.simplex2(x / size / 1.7 + seed, y / size / 1.7 - seed) + 0.45 * noise.simplex2(x / size / 0.8 - seed, y / size / 0.8 + seed * 0.7)) * calm(x, y);
  return ([x0, y0]) => {
    let [x, y] = [x0, y0];
    for (let i = 0; i < steps; i++) {
      const dx = (hill(x, y + e) - hill(x, y - e)) / (2 * e);
      const dy = -(hill(x + e, y) - hill(x - e, y)) / (2 * e);
      x += dx * push;
      y += dy * push;
    }
    return [x, y];
  };
}

/** Flytter en linje, med nye punkter der foldene strekker den, så den blir jevn. */
export function foldLine(pl, f, step) {
  const out = [];
  const add = (a, b, fa, fb, depth) => {
    const d = Math.hypot(fa[0] - fb[0], fa[1] - fb[1]);
    if (d > step && depth < 7) {
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const fm = f(m);
      add(a, m, fa, fm, depth + 1);
      add(m, b, fm, fb, depth + 1);
    } else out.push(fb);
  };
  let fa = f(pl[0]);
  out.push(fa);
  for (let i = 1; i < pl.length; i++) {
    const fb = f(pl[i]);
    add(pl[i - 1], pl[i], fa, fb, 0);
    fa = fb;
  }
  return out;
}

/** Fjerner det som ligger nærmere en tidligere linje enn gap (mm), så pennen ikke tegner oppå seg selv. */
export function keepApart(groups, gap, shortest = 1) {
  if (gap <= 0) return groups;
  const near = new SpatialHash(Math.max(0.3, gap));
  let id = 0;
  return groups.map((lines) => lines.flatMap((pl) => {
    const parts = [];
    let run = [];
    const flush = () => {
      if (run.length > 1 && length(run) >= shortest) parts.push(run);
      run = [];
    };
    for (const q of resample(pl, Math.max(0.15, gap * 0.6))) {
      if (near.hasNear(q[0], q[1], gap)) flush();
      else run.push(q);
    }
    flush();
    id++;
    for (const part of parts) for (const [x, y] of part) near.insert(x, y, id);
    return parts.map((q) => simplify(q, 0.02));
  }));
}

/** Fjerner bitene av linjene som følger omrisset tettere enn gap (mm), for eksempel kanten lest to ganger. */
export function awayFrom(lines, rims, gap) {
  const near = new SpatialHash(Math.max(0.3, gap));
  for (const pl of rims) for (const [x, y] of resample(pl, gap * 0.4)) near.insert(x, y, 0);
  return lines.flatMap((pl) => {
    const parts = [];
    let run = [];
    const flush = () => {
      if (run.length > 1 && length(run) > gap) parts.push(run);
      run = [];
    };
    for (const q of resample(pl, gap * 0.3)) {
      if (near.hasNear(q[0], q[1], gap)) flush();
      else run.push(q);
    }
    flush();
    return parts.length === 1 && Math.abs(length(parts[0]) - length(pl)) < gap ? [pl] : parts.map((q) => simplify(q, 0.02));
  });
}

/** Fjerner korte linjer som i hele sin lengde ligger tett inntil en tydeligere linje. */
export function dropEchoes(lines, strong, gap) {
  const near = new SpatialHash(Math.max(0.3, gap));
  for (const pl of strong) for (const [x, y] of resample(pl, gap * 0.4)) near.insert(x, y, 0);
  return lines.filter((pl) => resample(pl, gap * 0.4).some(([x, y]) => !near.hasNear(x, y, gap)));
}
