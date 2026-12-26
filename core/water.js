// core/water.js
// Mønstre i vann: ringer etter dråper, krusninger i vind, speiling i urolig vann og lyset på bunnen av grunt vann.
// Fakta: se «Kreditering». Mål og antall er anslag. DOM-fri.

import { heightField, levelLines, levelRings, regionsOf } from './heightField.js';
import { isolines } from './marchingSquares.js';
import { simplify } from './polyline.js';
import { dream, divide } from './woodFiction.js';

const TAU = Math.PI * 2;
const empty = () => ({ main: [], second: [], fine: [], rings: [] });

/** Mange små bølger i litt ulike retninger. spread: 0 = alle samme vei, 1 = alle veier. */
export function waveSet({ length, angle, spread, count = 26, rng }) {
  const list = Array.from({ length: count }, () => {
    const l = length * Math.exp(rng.gaussian() * 0.38);
    const a = angle + rng.gaussian() * spread * 1.3;
    return { kx: (Math.cos(a) * TAU) / l, ky: (Math.sin(a) * TAU) / l, l, amp: Math.pow(l / length, 1.1), phase: rng.range(0, TAU) };
  });
  const sum = Math.sqrt(list.reduce((s, w) => s + w.amp ** 2, 0) / 2);
  for (const w of list) w.amp /= sum;
  return list;
}

const height = (waves, x, y) => {
  let h = 0;
  for (const w of waves) h += w.amp * Math.cos(w.kx * x + w.ky * y + w.phase);
  return h;
};

/** Ringer etter dråper eller stein. Der ringene møtes, legges bølgene sammen. */
export function drops(b, { count, wave, calm = 0.5, mirror = false, level = 3, fantasy = 0, rng, noise }) {
  const out = empty();
  const far = Math.hypot(b.w, b.h);
  const list = [];
  while (list.length < count) {
    // Av flere mulige steder velges det som ligger lengst fra de andre dråpene
    const free = (q) => Math.min(...list.map((o) => Math.hypot(o.x - q.x, o.y - q.y)), Infinity);
    const spot = Array.from({ length: 7 }, () => ({ x: b.x + b.w * rng.range(0.08, 0.92), y: b.y + b.h * rng.range(0.06, 0.94) })).reduce((p, q) => (free(q) > free(p) ? q : p));
    list.push({ x: count === 1 ? b.x + b.w * 0.5 : spot.x, y: count === 1 ? b.y + b.h * 0.46 : spot.y, r: count === 1 ? far * 0.62 : (far / Math.sqrt(count)) * rng.range(0.5, 0.95), phase: rng.range(0, TAU), petals: rng.int(3, 8), turn: rng.range(0, TAU) });
  }
  // Fra land kommer ringene tilbake, som om det lå en like stor ring på den andre siden av kanten
  const all = mirror ? list.flatMap((e) => [e, { ...e, x: 2 * b.x - e.x, r: e.r * 1.25 }, { ...e, y: 2 * (b.y + b.h) - e.y, r: e.r * 1.25 }]) : list;
  const at = (x, y) => {
    let h = 0;
    let most = 0;
    for (const e of all) {
      let d = Math.hypot(x - e.x, y - e.y);
      if (d > e.r * 1.1) continue;
      if (fantasy > 0) d *= 1 + fantasy * 0.22 * Math.sin(e.petals * Math.atan2(y - e.y, x - e.x) + e.turn + (d / e.r) * fantasy * 5);
      d += (1 - calm) * wave * Math.min(1, d / wave / 5) * noise.simplex2(x / wave / 7, y / wave / 7);
      const u = d / e.r;
      if (u >= 1) continue;
      // Ringene ligger tettest innerst og ytterst dør de ut
      const amp = (1 - u) ** 0.7 * Math.min(1, d / wave + 0.4);
      h += amp * Math.cos((TAU * d) / (wave * (0.75 + 0.5 * u)) + e.phase);
      most = Math.max(most, 1 - u);
    }
    return [h, most];
  };
  const [H, M] = heightField(b, Math.max(0.4, Math.min(1, wave / 9)), at);
  out.height = { grid: H, amount: wave * 0.12 };
  const live = (lines) => divide(lines, (x, y) => at(x, y)[1] > 0.03, 0.7).yes.filter((pl) => pl.length > 2);
  out.main.push(...live(levelLines(H, 0.001, 2)));
  if (level > 2) out.second.push(...levelLines(H, 0.55, 2));
  if (level > 3) out.fine.push(...levelLines(H, -0.55, 2), ...levelLines(H, 1.05, 1));
  out.rings.push(...regionsOf(levelRings({ ...H, data: H.data.map((v, i) => (M.data[i] > 0.03 ? v : -1)) }, 0.001, 2)));
  return out;
}

/** Krusninger sett rett ovenfra. */
export function ripples(b, { wave, angle, spread, level = 3, fantasy = 0, rng, noise }) {
  const out = empty();
  const waves = waveSet({ length: wave, angle, spread, rng });
  const warp = dream(fantasy * 2.4, { rng, noise });
  // Vinden kommer i kast: noen steder ligger vannet nesten stille
  const at = (x0, y0) => {
    const [x, y] = warp(x0, y0, 1);
    return height(waves, x, y) + 0.35 * noise.simplex2(x / wave / 6, y / wave / 6);
  };
  const [H] = heightField(b, Math.max(0.4, Math.min(1.1, wave / 11)), at);
  out.height = { grid: H, amount: wave * 0.1 };
  out.main.push(...levelLines(H, 0.35, wave * 0.5));
  if (level > 1) out.second.push(...levelLines(H, 0.95, wave * 0.3));
  if (level > 2) out.fine.push(...levelLines(H, -0.3, wave * 0.5));
  if (level > 3) out.fine.push(...levelLines(H, 1.5, wave * 0.2), ...levelLines(H, -0.95, wave * 0.3));
  out.rings.push(...regionsOf(levelRings(H, 0.35, 2)));
  return out;
}

export const MIRRORED = ['sun', 'trees', 'hills'];

/**
 * Speiling i urolig vann, sett skrått utover flaten. For hvert punkt regnes det ut hvilken vei bølgen sender blikket,
 * og hva som står der: sola, trestammer eller åser.
 */
export function reflection(b, { what, wave, rough, level = 3, fantasy = 0, rng, noise }) {
  const out = empty();
  const waves = waveSet({ length: 1, angle: Math.PI / 2, spread: 0.55, count: 34, rng });
  const slope = 0.01 + 0.13 * rough;
  const trees = Array.from({ length: 9 }, (_, i) => ({ x: (i - 4 + rng.range(-0.38, 0.38)) * 0.125, w: rng.range(0.008, 0.026), top: rng.range(0.4, 0.95), lean: rng.range(-0.08, 0.08) }));
  // Hvor mye mørkt (eller sol) det er i retningen a til siden og e oppover
  const seen = (a, e) => {
    if (what === 'sun') return 0.07 - Math.hypot(a, e - 0.24);
    if (what === 'trees') return Math.max(...trees.map((t) => Math.min(t.w * (1.15 - e * 0.8) - Math.abs(a - t.x - t.lean * e), t.top - e)));
    return 0.27 + 0.11 * noise.simplex2(a * 2.3 + 5, 1) + 0.035 * noise.simplex2(a * 9, 3) - e;
  };
  const warp = dream(fantasy * 2, { rng, noise });
  const near = 0.62; // blikket går så langt ned nederst på arket (radianer)
  const scale = wave / 9;
  const cell = 0.55;
  const at = (x0, y0) => {
    const [x, y] = warp(x0, y0, 1);
    const down = 0.035 + near * Math.max(0, (y - b.y) / b.h);
    const a = ((x - b.x - b.w / 2) / b.h) * near * 1.35;
    const far = 1 / Math.tan(down);
    const [px, py] = [far * a * 1.1, far];
    // Én bølge på vannet er så høy på arket som blikket tilsier
    const tall = (b.h / near) * (down * down);
    const [k, sizeOnPaper] = [7 / scale, (scale / 7) * tall];
    let sx = 0;
    let sy = 0;
    for (const w of waves) {
      const seenSize = w.l * sizeOnPaper;
      const fade = Math.max(0, Math.min(1, (seenSize - 2.6) / 2.6));
      if (fade <= 0) continue;
      const q = Math.sin((w.kx * px + w.ky * py) * k + w.phase) * w.amp * fade;
      sx += (w.kx / TAU) * q;
      sy += (w.ky / TAU) * q;
    }
    return seen(a + 2 * slope * sx * 0.8, down + 2 * slope * sy) * 10;
  };
  const [H] = heightField(b, cell, at);
  out.main.push(...levelRings(H, 0, 1));
  out.rings.push(...regionsOf(out.main));
  if (level > 2) out.second.push(...levelLines(H, what === 'trees' ? -0.12 : -0.28, 3));
  if (level > 3) out.fine.push(...levelLines(H, what === 'trees' ? -0.28 : -0.65, 4));
  if (level > 1) {
    // Bølgene ellers på flaten: korte vannrette streker som blir mindre mot horisonten
    for (let k = 0; k < 240 * (level - 1); k++) {
      const t = rng.random();
      const y = b.y + b.h * (0.02 + 0.97 * t);
      const l = (2 + 13 * t) * rng.range(0.4, 1.2);
      const x = rng.range(b.x + 1, b.x + b.w - l - 1);
      const pl = Array.from({ length: 9 }, (_, i) => [x + (l * i) / 8, y + 0.05 * l * noise.simplex2((x + (l * i) / 8) / 5, y)]);
      if (pl.every(([u, v]) => at(u, v) < (what === 'sun' ? -0.9 : -0.35))) out.fine.push(pl);
    }
  }
  return out;
}

/**
 * Lysmønsteret på bunnen av grunt vann. Hver bølge virker som en linse: strålene samles i skarpe, lyse linjer der de
 * begynner å krysse hverandre. Linjene regnes ut nøyaktig, ved å følge strålene ned til bunnen.
 */
export function caustics(b, { wave, depth, angle, spread, level = 3, fantasy = 0, rng, noise }) {
  const out = empty();
  const m = wave * 1.2;
  const box = { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m };
  const waves = waveSet({ length: wave, angle, spread, count: 22, rng });
  const warp = dream(fantasy * 1.8, { rng, noise });
  const strong = depth * (wave / TAU) ** 2 * 1.35;
  const parts = (x, y) => {
    let [gx, gy, xx, xy, yy] = [0, 0, 0, 0, 0];
    for (const w of waves) {
      const p = w.kx * x + w.ky * y + w.phase;
      const [c, s] = [Math.cos(p) * w.amp, Math.sin(p) * w.amp];
      gx -= w.kx * s;
      gy -= w.ky * s;
      xx -= w.kx * w.kx * c;
      xy -= w.kx * w.ky * c;
      yy -= w.ky * w.ky * c;
    }
    return [gx, gy, xx, xy, yy];
  };
  const [J] = heightField(box, Math.max(0.35, Math.min(1, wave / 24)), (x, y) => {
    const [, , xx, xy, yy] = parts(x, y);
    return (1 + strong * xx) * (1 + strong * yy) - (strong * xy) ** 2;
  });
  const down = ([x, y]) => {
    const [gx, gy] = parts(x, y);
    return warp(x + strong * gx, y + strong * gy, 1);
  };
  const land = (t) => isolines(J, t).map((pl) => simplify(pl.map(down), 0.03)).filter((pl) => pl.length > 2);
  out.main.push(...land(0));
  out.rings.push(...out.main.filter((pl) => Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 0.5).map((pl) => [[...pl, pl[0]]]));
  if (level > 1) out.second.push(...land(0.22));
  if (level > 2) out.fine.push(...land(0.5));
  if (level > 3) out.fine.push(...land(0.85), ...land(-0.35));
  return out;
}
