// core/webPhoto.js
// Leser et edderkoppnett i et foto: lyse tråder mot mørk bakgrunn blir til linjer, navet finnes, og trådene
// deles i eiker (peker mot navet) og fangtråd (går rundt det). DOM-fri, alt i piksler.

import { traceCenterlines } from './centerline.js';
import { gaussianBlur } from './imageFilters.js';
import { length } from './polyline.js';

const TAU = Math.PI * 2;

/**
 * Hvor mye hver piksel ligner en tråd, 0–1. Lyset samles langs korte, rette streker i mange retninger, så
 * duggdråper på rad blir til en hel tråd, mens korn og løse prikker blir borte.
 */
export function threadLight(lum, W, H, { finePx = 2, dark = false, along = 6 } = {}) {
  const v = dark ? lum.map((q) => 1 - q) : lum;
  const near = gaussianBlur(v, W, H, finePx * 0.45);
  const wide = gaussianBlur(v, W, H, finePx * 3);
  const spots = new Float32Array(W * H);
  let sum = 0;
  for (let i = 0; i < spots.length; i++) sum += spots[i] = Math.max(0, near[i] - wide[i]);
  const cap = (sum / spots.length) * 7 + 1e-4; // en dråpe skal ikke telle mye mer enn en tråd
  const d = spots.map((q) => Math.min(q, cap));
  const reach = Math.max(2, Math.round(finePx * along * 0.5));
  const rays = Array.from({ length: 16 }, (_, k) => {
    const a = (k / 16) * Math.PI;
    const m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const steps = Math.round(reach * m);
    return Array.from({ length: steps }, (_, n) => Math.round(((n + 1) * Math.sin(a)) / m) * W + Math.round(((n + 1) * Math.cos(a)) / m));
  });
  const pad = reach + 1;
  /** Med et nav deles svaret i to bilder, så tråder som krysser hverandre ikke forstyrrer: [eiker, resten]. */
  const collect = (hub) => {
    const out = [new Float32Array(W * H), hub ? new Float32Array(W * H) : null];
    for (let y = pad; y < H - pad; y++)
      for (let x = pad; x < W - pad; x++) {
        const p = y * W + x;
        if (d[p] <= 0) continue;
        const toHub = hub ? Math.atan2(y + 0.5 - hub[1], x + 0.5 - hub[0]) : 0;
        const best = [0, 0];
        for (let k = 0; k < rays.length; k++) {
          const r = rays[k];
          let [a, b] = [0, 0];
          for (const o of r) {
            a += d[p + o];
            b += d[p - o];
          }
          // En tråd fortsetter til begge sider; den svakeste siden teller mest
          const t = (Math.min(a, b) * 1.5 + Math.max(a, b) * 0.5 + d[p]) / (2 * r.length + 1);
          const g = hub && Math.abs(Math.cos((k / 16) * Math.PI - toHub)) < 0.88 ? 1 : 0;
          if (t > best[g]) best[g] = t;
        }
        // Der den ene retningen er klart sterkest, hører pikselen bare til den. I kryss er de omtrent like.
        out[0][p] = best[1] > best[0] * 1.25 ? 0 : best[0];
        if (hub) out[1][p] = best[0] > best[1] * 1.25 ? 0 : best[1];
      }
    return out;
  };
  const [line] = collect(null);
  // Lokal styrke, så svake tråder i skyggen teller like mye som sterke i lyset
  const energy = gaussianBlur(line.map((q) => q * q), W, H, finePx * 9);
  const mean = Math.sqrt(energy.reduce((s, q) => s + q, 0) / energy.length);
  const even = (l) => l.map((q, i) => Math.min(1, q / (2.6 * Math.sqrt(energy[i]) + mean * 1.5 + 1e-4)));
  return { light: even(line), split: (hub) => collect(hub).map(even), spots };
}

/** Duggdråpene i bildet: runde, lyse flekker som er tydelig sterkere enn trådene. [x, y, r] i piksler. */
export function findDrops(spots, light, W, H, finePx) {
  const on = [];
  for (let i = 0; i < light.length; i += 5) if (light[i] > 0.5) on.push(spots[i]);
  if (on.length < 20) return [];
  on.sort((a, b) => a - b);
  const thread = on[Math.floor(on.length * 0.35)];
  const least = Math.max(thread * 2, on[Math.floor(on.length * 0.98)] * 0.35);
  const out = [];
  const taken = new Uint8Array(W * H);
  const list = [];
  for (let y = 2; y < H - 2; y++)
    for (let x = 2; x < W - 2; x++) {
      const p = y * W + x;
      const v = spots[p];
      if (v < least) continue;
      let top = true;
      for (let j = -1; j <= 1 && top; j++) for (let i = -1; i <= 1; i++) if (spots[p + j * W + i] > v) top = false;
      if (top) list.push([v, p]);
    }
  list.sort((a, b) => b[0] - a[0]);
  for (const [v, p] of list) {
    if (taken[p]) continue;
    // Størrelsen er flekken over halve toppen
    const stack = [p];
    const seen = [p];
    taken[p] = 1;
    let [sx, sy] = [0, 0];
    while (stack.length && seen.length < 400) {
      const c = stack.pop();
      sx += c % W;
      sy += Math.floor(c / W);
      for (const o of [1, -1, W, -W]) {
        const q = c + o;
        if (q < 0 || q >= taken.length || taken[q] || spots[q] < v * 0.5) continue;
        taken[q] = 1;
        seen.push(q);
        stack.push(q);
      }
    }
    const n = seen.length;
    const r = Math.sqrt(n / Math.PI);
    if (n >= 400 || r > finePx * 6) continue;
    sx = seen.reduce((s, q) => s + (q % W), 0) / n;
    sy = seen.reduce((s, q) => s + Math.floor(q / W), 0) / n;
    // Rund, ikke en lang strek
    const spread = seen.reduce((s, q) => Math.max(s, Math.hypot((q % W) - sx, Math.floor(q / W) - sy)), 0);
    if (spread > r * 1.9 + 1) continue;
    out.push([sx + 0.5, sy + 0.5, r]);
  }
  return out;
}

/** Skjøter biter som møtes og fortsetter rett fram. */
export function joinStraight(lines, tol, maxTurn = 0.6) {
  const list = lines.filter((pl) => pl.length > 1);
  const key = (q) => `${Math.round(q[0] / tol)},${Math.round(q[1] / tol)}`;
  const ends = new Map();
  const dirAt = (pl, end) => {
    const p = end ? pl.at(-1) : pl[0];
    let q = p;
    for (let i = 1; i < pl.length && Math.hypot(q[0] - p[0], q[1] - p[1]) < tol * 3; i++) q = end ? pl[pl.length - 1 - i] : pl[i];
    return Math.atan2(p[1] - q[1], p[0] - q[0]); // ut av linjen
  };
  const info = list.map((pl) => [0, 1].map((e) => ({ at: e ? pl.at(-1) : pl[0], dir: dirAt(pl, e) })));
  info.forEach((two, i) => two.forEach((q, e) => {
    const k = key(q.at);
    if (!ends.has(k)) ends.set(k, []);
    ends.get(k).push([i, e]);
  }));
  const pairs = [];
  info.forEach((two, i) => two.forEach((q, e) => {
    const [cx, cy] = [Math.round(q.at[0] / tol), Math.round(q.at[1] / tol)];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [j, f] of ends.get(`${cx + a},${cy + b}`) ?? []) {
      if (j < i || (j === i && f <= e)) continue;
      const o = info[j][f];
      const [gx, gy] = [o.at[0] - q.at[0], o.at[1] - q.at[1]];
      const gap = Math.hypot(gx, gy);
      if (gap > tol) continue;
      // Et lengre hopp må ligge i trådens egen retning
      if (gap > 2.5 && (gx * Math.cos(q.dir) + gy * Math.sin(q.dir)) / gap < 0.85) continue;
      const turn = Math.abs(((o.dir - q.dir + Math.PI * 4) % TAU) - Math.PI);
      if (turn < maxTurn) pairs.push([turn, i, e, j, f]);
    }
  }));
  pairs.sort((a, b) => a[0] - b[0]);
  const link = list.map(() => [null, null]);
  for (const [, i, e, j, f] of pairs) {
    if (link[i][e] || link[j][f] || i === j) continue;
    link[i][e] = [j, f];
    link[j][f] = [i, e];
  }
  const used = new Uint8Array(list.length);
  const out = [];
  const walk = (i, from) => {
    // Går ut gjennom den andre enden til kjeden stopper
    let line = [];
    let [cur, inn] = [i, from];
    while (!used[cur]) {
      used[cur] = 1;
      const pl = inn ? [...list[cur]].reverse() : list[cur];
      line = line.concat(line.length ? pl.slice(1) : pl);
      const next = link[cur][1 - inn];
      if (!next) break;
      [cur, inn] = next;
    }
    out.push(line);
  };
  for (let i = 0; i < list.length; i++) for (const e of [0, 1]) if (!used[i] && !link[i][e]) walk(i, e);
  for (let i = 0; i < list.length; i++) if (!used[i]) walk(i, 0);
  return out;
}

/** Korte, rette biter med retning, til å stemme over hvor navet er. */
function bits(lines, step) {
  const out = [];
  for (const pl of lines) {
    let a = pl[0];
    for (const q of pl) {
      const l = Math.hypot(q[0] - a[0], q[1] - a[1]);
      if (l < step) continue;
      out.push([(a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (q[0] - a[0]) / l, (q[1] - a[1]) / l, l]);
      a = q;
    }
  }
  return out;
}

/** Navet: punktet der flest tråder enten peker rett mot det eller går rett på tvers. */
export function findHub(lines, W, H) {
  const all = bits(lines, Math.max(4, Math.min(W, H) / 90));
  if (all.length < 8) return { hub: [W / 2, H / 2], clarity: 0 };
  const some = all.length > 2500 ? all.filter((_, i) => i % Math.ceil(all.length / 2500) === 0) : all;
  const score = (x, y) => {
    let s = 0;
    let w = 0;
    let spokes = 0;
    for (const [mx, my, dx, dy, l] of some) {
      const r = Math.hypot(mx - x, my - y);
      if (r < 6) continue;
      const c = Math.abs(((mx - x) * dx + (my - y) * dy) / r);
      const n = Math.sqrt(Math.max(0, 1 - c * c));
      if (c > 0.985) {
        s += l * 1.6;
        spokes += l;
      } else if (n > 0.97) s += l;
      w += l;
    }
    return [s / (w || 1), spokes / (w || 1)];
  };
  let best = [W / 2, H / 2, 0];
  let span = Math.max(W, H) / 2;
  for (let round = 0; round < 6; round++) {
    const n = round ? 3 : 10;
    const [cx, cy] = best;
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const [x, y] = [cx + (i / n) * span, cy + (j / n) * span];
      if (x < 0 || y < 0 || x > W || y > H) continue;
      const [s] = score(x, y);
      if (s > best[2]) best = [x, y, s];
    }
    span *= round ? 0.45 : 0.14;
  }
  return { hub: [best[0], best[1]], clarity: Math.min(1, best[2]) };
}

/** Måler nettet: retningene til eikene, avstanden mellom fangtrådene og hvor langt ut de går. */
export function measureWeb(spokes, rounds, hub, minPx) {
  // Retningene til eikene: topper når lengden samles per grad
  const bins = new Float32Array(720);
  for (const pl of spokes) for (let i = 1; i < pl.length; i++) {
    const a = Math.atan2((pl[i][1] + pl[i - 1][1]) / 2 - hub[1], (pl[i][0] + pl[i - 1][0]) / 2 - hub[0]);
    const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    bins[Math.floor(((a + TAU) % TAU) / TAU * 720) % 720] += l;
  }
  const soft = Array.from(bins, (_, i) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((s, k) => s + bins[(i + k + 720) % 720] * Math.exp(-(k * k) / 6), 0));
  const top = [...soft].sort((a, b) => b - a)[20] || 0;
  const angles = [];
  soft.forEach((v, i) => {
    if (v < top * 0.22 || v < minPx) return;
    for (let k = -8; k <= 8; k++) if (k && (soft[(i + k + 720) % 720] > v || (soft[(i + k + 720) % 720] === v && k < 0))) return;
    angles.push(((i + 0.5) / 720) * TAU);
  });
  // Avstanden mellom fangtrådene: vanligste avstand langs mange stråler ut fra navet
  const gaps = [];
  let reach = 0;
  const hits = Array.from({ length: 180 }, () => []);
  for (const pl of rounds) for (let i = 1; i < pl.length; i++) {
    const [a, b] = [pl[i - 1], pl[i]].map((q) => [Math.atan2(q[1] - hub[1], q[0] - hub[0]), Math.hypot(q[0] - hub[0], q[1] - hub[1])]);
    let da = b[0] - a[0];
    if (da > Math.PI) da -= TAU;
    if (da < -Math.PI) da += TAU;
    const k0 = (((a[0] + TAU) % TAU) / TAU) * 180;
    const k1 = k0 + (da / TAU) * 180;
    for (let k = Math.ceil(Math.min(k0, k1)); k < Math.max(k0, k1); k++) hits[(k + 360) % 180].push(a[1] + ((b[1] - a[1]) * (k - k0)) / (k1 - k0));
  }
  for (const h of hits) {
    h.sort((a, b) => a - b);
    for (let i = 1; i < h.length; i++) if (h[i] - h[i - 1] > 2) gaps.push(h[i] - h[i - 1]);
    if (h.length) reach = Math.max(reach, h[Math.floor(h.length * 0.95)]);
  }
  gaps.sort((a, b) => a - b);
  return { angles, mesh: gaps.length > 10 ? gaps[Math.floor(gaps.length * 0.45)] : 0, reach };
}

/** Hele avlesningen. sensitivity 0–1, finePx: bredden på en tråd. */
export function readWeb(lum, W, H, { sensitivity = 0.5, finePx = 2, minPx = 8, gapPx = 5, dark = false, hub = null, along = 6 } = {}) {
  const { light, split, spots } = threadLight(lum, W, H, { finePx, dark, along });
  const trace = (data, refine) => {
    const { lines } = traceCenterlines({ cols: W, rows: H, data, cellMm: 1, x0: 0, y0: 0 }, {
      threshold: 0.62 - sensitivity * 0.5, autoThreshold: false, hysteresis: 0.45, invertLines: false,
      junctionRefine: refine, cornerRecovery: false, cornerAngleDeg: 60, snapGapMm: refine ? gapPx : 0, spurLengthMm: finePx * 3, minSpeckMm2: finePx * 8, fillHolesMm2: finePx * finePx * 2,
      simplifyToleranceMm: 0.35, smoothCurves: 0, minLengthMm: 3, thickLines: 'single', penSpacingMm: 1,
    });
    return joinStraight(joinStraight(lines, 3), gapPx, 0.4);
  };
  const found = findHub(trace(light, true), W, H);
  if (hub) found.hub = hub;
  const [spokes, rounds] = split(found.hub).map((data) => trace(data, false).filter((pl) => length(pl) >= minPx));
  return { spokes, rounds, ...measureWeb(spokes, rounds, found.hub, minPx), ...found, drops: findDrops(spots, light, W, H, finePx) };
}
