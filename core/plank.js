// core/plank.js
// Lengdesnitt av en stamme (planke) med katedralmønster. DOM-fri.
//
// Årringene er kjegler utenpå hverandre, fordi stammen blir smalere oppover. En planke er et plan som
// skjærer kjeglene et stykke fra margen. Derfor regnes det ut hvor gammelt treet var i hvert punkt på
// planken, og årringene er nivålinjene i det feltet: buer over midten og nesten rette linjer mot kantene.
// Nivålinjer fra samme felt kan ikke krysse hverandre. Ved kvistene bøyes feltet utenom, som en strøm
// som går rundt en stein. Skåret gjennom margen (quarter) blir årringene nesten rette, og margstrålene
// kan ligge flatt i snittet som speil.

import { isolines } from './marchingSquares.js';
import { SpatialHash } from './spatialHash.js';
import { simplify, length } from './polyline.js';
import { ribbon, lens, apart } from './woodDetails.js';

const TAU = Math.PI * 2;
const STRETCH = 1.7; // kvistens påvirkning rekker lenger langs fibrene enn på tvers

/** Grensene mellom årringene (mm fra margen), der siste ring havner på radius R. */
function ringEdges(widths, R) {
  const total = widths.reduce((s, w) => s + w, 0);
  const out = [0];
  for (const w of widths) out.push(out.at(-1) + (w / total) * R);
  out[out.length - 1] = R;
  return out;
}

/** Kvister spredt over planken, uten at de kommer for nær hverandre eller kanten. */
function placeKnots(rng, n, size, W, H) {
  const out = [];
  for (let k = 0, tries = 0; k < n && tries < 400; tries++) {
    const r = Math.min(size * rng.range(0.55, 1.2) * 0.5, W * 0.18, H * 0.18);
    const s = rng.range(r * 1.5, W - r * 1.5), t = rng.range(r * 2, H - r * 2);
    if (out.some((q) => Math.hypot(q.s - s, (q.t - t) / STRETCH) < (q.r + r) * 2.2)) continue;
    out.push({ s, t, r, tilt: rng.range(-0.25, 0.25), id: k });
    k++;
  }
  return out;
}

/**
 * @param opts { boundsMm, params, widths (ringbreddene år for år), level, heartAt, step, quarter, rng, noise, progress }
 * @returns { main, heart, fine, knots: polylinjer i mm, holes: felt linjene stopper ved, region(lo, hi) => lukkede ringer for fyll }
 */
export function plank({ boundsMm: b, params: p, widths, level, heartAt, step, quarter = false, rng, noise, progress }) {
  const up = p.grainDir !== 'across';
  const W = up ? b.w : b.h, H = up ? b.h : b.w; // bredden på tvers av fibrene og lengden langs dem
  const place = up ? (s, t) => [b.x + s, b.y + b.h - t] : (s, t) => [b.x + t, b.y + s];
  const age = widths.length;
  const gap = p.minGapMm;
  const o = rng.range(0, 500);

  // --- Feltet: avstanden fra margen til punktet, slik ringene ligger ved foten av planken ---
  const knots = quarter ? [] : placeKnots(rng.fork(31), Math.round(p.knots), p.knotMm, W, H);
  const taper = quarter ? 0.02 : 0.55 * Math.pow(0.07, p.archLength);
  const long = Math.max(W, H);
  const calm = level === 1 ? 0.45 : 1;
  const depth = W * (0.015 + 0.5 * p.pithDist);
  const flame = p.flame * Math.min(4, W * 0.024), flameLen = Math.max(9, W * 0.085);
  const field = (s, t) => {
    let q = s, bulge = 0;
    // Flammeved: fibrene går i bølger på langs
    if (flame > 0) q += flame * Math.sin((TAU * t) / flameLen + 2.6 * noise.simplex2(o + 340 + s / (W * 0.4), t / (W * 0.7))) * (0.65 + 0.35 * noise.simplex2(o + 360 + s / (W * 0.3), t / (W * 0.3)));
    for (const k of knots) {
      const u = s - k.s, v = (t - k.t) / STRETCH, a = k.r + gap * 0.6;
      const r2 = Math.max(a * a, u * u + v * v);
      q -= u * ((a * a) / r2) * Math.exp(-Math.max(0, Math.sqrt(r2) / a - 1) * 0.12);
      bulge += a * 0.3 * Math.exp(-r2 / (a * a * 6));
    }
    const mid = quarter ? -W * 0.04 + W * p.crook * 0.05 * noise.simplex2(o, t / (long * 0.5)) : W * (0.5 + p.sideways * 0.5 + p.crook * 0.13 * noise.simplex2(o, t / (long * 0.5)));
    const d = quarter ? 0 : Math.max(W * 0.012, depth * (1 + p.crook * 1.1 * noise.simplex2(o + 60, t / (long * 0.36))));
    const wave = noise.simplex2(o + 120 + q / (W * 0.3), t / (W * 0.95)) * 0.05 + noise.simplex2(o + 200 + q / (W * 0.1), t / (W * 0.36)) * 0.017 * calm * (quarter ? 0.5 : 1);
    const curl = p.burl > 0 ? p.burl * W * 0.02 * noise.simplex2(o + 420 + q / (W * 0.06), t / (W * 0.08)) : 0;
    return Math.hypot(q - mid, d) + taper * t + W * p.waviness * wave * (quarter ? 0.6 : 1) + curl - bulge;
  };

  // --- Rutenettet: nodene ligger nøyaktig på kantene av planken ---
  const cell = Math.max(0.5, Math.sqrt((W * H) / 260000));
  const nx = Math.max(8, Math.ceil(W / cell)), ny = Math.max(8, Math.ceil(H / cell));
  const cs = W / nx, ct = H / ny;
  const cols = nx + 1, rows = ny + 1;
  const F = new Float32Array(cols * rows);
  let far = 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) far = Math.max(far, (F[j * cols + i] = field(i * cs, j * ct)));
  const grid = (data) => ({ cols, rows, data, cellMm: 1, x0: -0.5, y0: -0.5 });
  const contours = (data, at, opt) => isolines(grid(data), at, opt).map((pl) => pl.map(([i, j]) => [i * cs, j * ct]));
  const edges = ringEdges(widths, far * 1.0005);
  progress?.(0.2);

  const inKnot = (s, t, extra = 0) => knots.some((k) => Math.hypot(s - k.s, (t - k.t) / STRETCH) < k.r + extra);
  const visible = (s, t) => s >= 0 && s <= W && t >= 0 && t <= H && !inKnot(s, t, gap * 0.8);

  // --- Linjer som stopper ved kanten, ved kvistene og der det blir for trangt ---
  const hash = new SpatialHash(Math.max(0.6, gap * 1.2));
  const pace = Math.max(0.15, Math.min(0.5, gap * 0.5));
  const lag = Math.ceil((gap * 4) / pace);
  const minRun = Math.max(3, gap * 6);
  let id = 0;
  /** Deler linjen i de synlige delene, med et punkt akkurat der den møter kanten. */
  const clip = (pl) => {
    const out = [];
    let cur = [];
    let was = visible(...pl[0]);
    if (was) cur.push(pl[0]);
    for (let i = 1; i < pl.length; i++) {
      const now = visible(...pl[i]);
      if (now !== was) {
        let a = pl[i - 1], c = pl[i];
        for (let k = 0; k < 14; k++) {
          const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
          if (visible(...m) === was) a = m;
          else c = m;
        }
        if (was) out.push([...cur, a]), (cur = []);
        else cur = [c];
      }
      if (now) cur.push(pl[i]);
      was = now;
    }
    if (cur.length) out.push(cur);
    // En lukket linje som starter midt i en synlig del, skal henge sammen der
    const loop = Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 1e-3;
    if (loop && out.length > 1 && visible(...pl[0]) && was) out[0] = [...out.pop(), ...out[0].slice(1)];
    return out.filter((q) => q.length > 1);
  };
  const resample = (pl) => {
    const L = length(pl), n = Math.max(1, Math.round(L / pace));
    const out = [pl[0]];
    let i = 1, done = 0;
    for (let k = 1; k < n; k++) {
      const want = (L * k) / n;
      let l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
      while (done + l < want && i < pl.length - 1) {
        done += l;
        i++;
        l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
      }
      const f = l > 0 ? Math.min(1, (want - done) / l) : 0;
      out.push([pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * f, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * f]);
    }
    out.push(pl.at(-1));
    return out;
  };
  const free = (line, k, n, loop, need) => {
    const [x, y] = line[k];
    return !hash.hasNear(x, y, need, ({ item }) => item.id !== id || (k - item.k > lag && (!loop || n - k + item.k > lag)));
  };
  /** Tegner en nivålinje der det er plass, og husker hvor den ligger. */
  const lay = (raw, to, shortest = minRun) => {
    for (const part of clip(raw)) {
      const line = resample(part), n = line.length;
      const loop = Math.hypot(line[0][0] - line[n - 1][0], line[0][1] - line[n - 1][1]) < 1e-3;
      id++;
      let run = [], marks = [];
      const end = () => {
        if (run.length > 1 && length(run) >= shortest) to.push(simplify(run, 0.02));
        else for (const m of marks) hash.remove(m);
        run = [];
        marks = [];
      };
      for (let k = 0; k < n; k++) {
        if (free(line, k, n, loop, run.length ? gap * 0.85 : gap * 1.15)) {
          run.push(line[k]);
          marks.push(hash.insert(line[k][0], line[k][1], { id, k }));
        } else end();
      }
      end();
    }
  };

  // De viktigste ringene først (grensen for kjerneveden, så hver 16., 8., 4. …), så resten der det er plass
  const main = [], heart = [], fine = [], knotLines = [];
  const rank = (i) => {
    if (p.heartwood && i === heartAt) return 99;
    let n = Math.round((age - i) / step), k = 0;
    if (n === 0) return 30;
    while (n % 2 === 0 && k < 5) n /= 2, k++;
    return k;
  };
  const list = [];
  for (let i = 1; i <= age; i++) if ((age - i) % step === 0 || rank(i) === 99) list.push(i);
  list.sort((a, c) => rank(c) - rank(a) || a - c);
  const side = (i) => (p.heartwood && i <= heartAt ? heart : main);
  list.forEach((i, n) => {
    for (const pl of contours(F, edges[i])) lay(pl, side(i));
    if (n % 8 === 0) progress?.(0.2 + (0.4 * n) / list.length);
  });

  if (level >= 3) {
    const extra = Math.round(p.latewoodLines) + (level >= 4 ? 2 : 0);
    for (let k = 1; k <= extra; k++) {
      const f = 1 - p.latewoodShare * Math.pow(k / extra, 1.25);
      for (let i = 1; i <= age; i++) for (const pl of contours(F, edges[i - 1] + (edges[i] - edges[i - 1]) * f)) lay(pl, side(i));
    }
    // Karene i vårveden ses på langs som korte streker rett utenfor årsgrensen
    if (p.pores) {
      const pr = rng.fork(32);
      for (let i = 1; i <= age; i++)
        for (const pl of contours(F, edges[i - 1] + Math.min((edges[i] - edges[i - 1]) * 0.45, gap * 1.4)))
          for (const part of clip(pl)) {
            const line = resample(part);
            for (let k = Math.round((pr.random() * p.poreSpacingMm) / pace); k < line.length; ) {
              const m = Math.max(2, Math.round(pr.range(1.2, 3.6) / pace));
              if (k + m < line.length) lay(line.slice(k, k + m + 1), fine, 1);
              k += m + Math.max(2, Math.round((p.poreSpacingMm * pr.range(0.5, 1.2)) / pace));
            }
          }
    }
    // Nivå 4: fibrene i vårveden, som brutte streker langs årringene
    if (level >= 4) {
      const fr = rng.fork(35);
      for (const f of [0.22, 0.42, 0.62])
        for (let i = 1; i <= age; i++)
          for (const pl of contours(F, edges[i - 1] + (edges[i] - edges[i - 1]) * f))
            for (const part of clip(pl)) {
              const line = resample(part);
              for (let k = Math.round((fr.random() * 8) / pace); k < line.length; ) {
                const m = Math.round(fr.range(4, 14) / pace);
                lay(line.slice(k, k + m + 1), fine, 2);
                k += m + Math.round(fr.range(3, 10) / pace);
              }
            }
    }
    // Margstrålene ses fra enden i dette snittet: korte streker langs fibrene
    const rr = rng.fork(33);
    for (let k = 0; !quarter && k < Math.round(p.rays) * 4; k++) {
      const s = rr.range(0, W), t = rr.range(0, H), l = rr.range(2, 8);
      if (free([[s, t]], 0, 1, false, gap) && free([[s, t + l]], 0, 1, false, gap)) lay([[s, t], [s, t + l]], fine, 1.5);
    }
  }
  progress?.(0.75);

  // --- Kvistene: en ujevn kant med grenens egne årringer inni ---
  const kr = rng.fork(34);
  for (const k of knots) {
    const oval = (f) => {
      const n = Math.max(24, Math.round((TAU * k.r * STRETCH) / 0.5)), pl = [];
      const start = kr.random() * TAU;
      for (let q = 0; q < n; q++) {
        const w = start + (q / n) * TAU;
        const r = k.r * f * (1 - 0.13 * (1 + noise.simplex2(o + 300 + k.id * 7 + Math.cos(w) * 0.9 + f, Math.sin(w) * 0.9)) * 0.5);
        const v = r * Math.sin(w) * STRETCH * 0.8;
        pl.push([k.s + r * Math.cos(w) + v * k.tilt * 0.4, k.t + v]);
      }
      pl.push([...pl[0]]);
      return simplify(pl, 0.02);
    };
    const n = level === 1 ? 2 : Math.max(2, Math.min(level === 3 ? 9 : 5, Math.floor(k.r / Math.max(level === 3 ? 0.8 : 1.3, gap * 1.4))));
    for (let q = n; q >= 1; q--) if ((k.r * q) / n > 0.4) knotLines.push(oval(q / n));
  }

  // --- Felt som linjene stopper ved: sprekker fra endene, speil og mørke flekker ---
  const holes = [];
  const add = (path, width, o2) => ribbon(path.map(([s, t]) => place(s, t)), width, o2);
  const cr = rng.fork(36);
  for (let k = 0; k < p.cracks; k++) {
    const s0 = W * (0.08 + (0.84 * (k + cr.range(0.2, 0.8))) / p.cracks), top = k % 2 === 1, len = H * 0.7 * (p.crackPct / 100) * cr.range(0.5, 1), w = p.crackMm * cr.range(0.6, 1);
    const path = Array.from({ length: 31 }, (_, q) => {
      const t = len * (1 - q / 30);
      return [Math.max(0, Math.min(W, s0 + W * 0.025 * (noise.simplex2(o + 440 + k * 9, t / (long * 0.18)) - noise.simplex2(o + 440 + k * 9, 0)))), top ? H - t : t];
    });
    holes.push(add(path, (u) => w * Math.pow(u, 0.8), { open: 'end' }));
  }
  const small = [];
  if (quarter && level >= 2) {
    const mr = rng.fork(37), size = Math.min(p.mirrorMm, W * 0.5);
    for (let k = 0; k < p.mirrors; k++) {
      const l = size * mr.range(0.4, 1.3), s0 = mr.range(1, Math.max(1.1, W - l - 1)), t0 = mr.range(3, H - 3), tilt = mr.range(-0.12, 0.3), w = Math.min(4, 0.9 + l * 0.09) * mr.range(0.6, 1.2), id2 = mr.range(0, 99);
      const path = Array.from({ length: 15 }, (_, q) => [s0 + (l * q) / 14, Math.max(0, Math.min(H, t0 + l * (tilt * (q / 14) + 0.1 * noise.simplex2(o + 460 + id2, (q / 14) * 1.8))))]);
      if (path.at(-1)[0] < W) small.push(add(path, lens(w), { to: 'fine' }));
    }
  }
  if (level >= 2) {
    const dr = rng.fork(38);
    for (let k = 0; k < p.darkFlecks; k++) {
      const l = dr.range(2.5, 8) * (1 - 0.45 * p.burl), a = p.burl * dr.range(-0.9, 0.9), s0 = dr.range(5, W - 5), t0 = dr.range(5, H - 5), hook = p.burl * dr.range(-1.2, 1.2);
      if (inKnot(s0, t0, 6)) continue;
      small.push(add(Array.from({ length: 9 }, (_, q) => {
        const u = q / 8 - 0.5;
        return [s0 + l * u * Math.sin(a) + hook * (0.25 - u * u) * 4, t0 + l * u * Math.cos(a)];
      }), lens(dr.range(0.6, 1.4)), { to: 'fine' }));
    }
  }
  holes.push(...apart([...holes, ...small]).filter((h) => small.includes(h)));

  if (p.plankEdge) main.push([[0, 0], [W, 0], [W, H], [0, H], [0, 0]]);

  /** Lukkede ringer rundt den delen av planken som ligger mellom årsgrensene lo og hi (uten kvistene). */
  const region = (lo, hi) => {
    const g = new Float32Array(cols * rows);
    for (let j = 0, q = 0; j < rows; j++)
      for (let i = 0; i < cols; i++, q++) {
        let v = Math.min(lo > 0 ? F[q] - edges[lo] : 1e3, hi < age ? edges[hi] - F[q] : 1e3);
        for (const k of knots) v = Math.min(v, Math.hypot(i * cs - k.s, (j * ct - k.t) / STRETCH) - k.r - gap * 0.4);
        g[q] = v;
      }
    return contours(g, 0, { padValue: -1e9 }).filter((r) => r.length > 3).map((r) => out(simplify(r, 0.02)));
  };
  const out = (pl) => pl.map(([s, t]) => place(Math.max(0, Math.min(W, s)), Math.max(0, Math.min(H, t))));
  return { main: main.map(out), heart: heart.map(out), fine: fine.map(out), knots: knotLines.map(out), holes, region };
}
