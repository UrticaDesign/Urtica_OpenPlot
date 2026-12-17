// generators/attractors.js
// Rare attraktorer (Kategori 8 #1): kaotiske strømmer i 3D (Lorenz, Aizawa, Rössler, Thomas,
// Halvorsen, Dadras) integrert med RK4, rotert og projisert til én lang linje – eller 2D-avbildninger
// (Clifford, de Jong) tegnet som små prikker. Banen kan deles i tid over flere pennelag.

import { fitToBounds, DEG } from '../core/machine.js';
import { simplify } from '../core/polyline.js';

const FLOWS = {
  lorenz: { dt: 0.006, f: ([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z], start: [0.1, 0, 20] },
  aizawa: {
    dt: 0.012,
    view: [0, 15],
    f: ([x, y, z]) => {
      const a = 0.95, b = 0.7, c = 0.6, d = 3.5, e = 0.25, g = 0.1;
      return [(z - b) * x - d * y, d * x + (z - b) * y, c + a * z - (z * z * z) / 3 - (x * x + y * y) * (1 + e * z) + g * z * x * x * x];
    },
    start: [0.1, 0, 0],
  },
  rossler: { dt: 0.03, view: [0, 75], f: ([x, y, z]) => [-y - z, x + 0.2 * y, 0.2 + z * (x - 5.7)], start: [1, 1, 0] },
  thomas: { dt: 0.06, view: [45, 35], f: ([x, y, z]) => [Math.sin(y) - 0.208186 * x, Math.sin(z) - 0.208186 * y, Math.sin(x) - 0.208186 * z], start: [1.1, 1.1, -0.01] },
  halvorsen: {
    dt: 0.006,
    view: [45, 35],
    f: ([x, y, z]) => [-1.4 * x - 4 * y - 4 * z - y * y, -1.4 * y - 4 * z - 4 * x - z * z, -1.4 * z - 4 * x - 4 * y - x * x],
    start: [-1.48, -1.51, 2.04],
  },
  dadras: { dt: 0.012, view: [0, 25], f: ([x, y, z]) => [y - 3 * x + 2.7 * y * z, 1.7 * y - x * z + z, 2 * x * y - 9 * z], start: [1.1, 2.1, -2] },
};
const MAPS = {
  clifford: { c: [-1.4, 1.6, 1.0, 0.7], f: (x, y, [a, b, c, d]) => [Math.sin(a * y) + c * Math.cos(a * x), Math.sin(b * x) + d * Math.cos(b * y)] },
  dejong: { c: [1.641, 1.902, 0.316, 1.525], f: (x, y, [a, b, c, d]) => [Math.sin(a * y) - Math.cos(b * x), Math.sin(c * x) - Math.cos(d * y)] },
};

export const meta = {
  id: 'attractors',
  name: 'Rare attraktorer',
  category: 'Fysikk og felt',
  params: [
    { key: 'type', label: 'Attraktor', type: 'select', options: [...Object.keys(FLOWS), ...Object.keys(MAPS)], labels: { lorenz: 'Lorenz (sommerfugl)', aizawa: 'Aizawa', rossler: 'Rössler', thomas: 'Thomas', halvorsen: 'Halvorsen', dadras: 'Dadras', clifford: 'Clifford (prikker)', dejong: 'Peter de Jong (prikker)' }, default: 'lorenz' },
    { key: 'steps', label: 'Antall steg', type: 'range', min: 1000, max: 200000, step: 1000, default: 15000 },
    { key: 'speed', label: 'Tidssteg (relativt)', type: 'range', min: 0.2, max: 3, step: 0.05, default: 1, showIf: (p) => !['clifford', 'dejong'].includes(p.type) },
    { key: 'trajectories', label: 'Antall baner', type: 'range', min: 1, max: 12, step: 1, default: 1, showIf: (p) => !['clifford', 'dejong'].includes(p.type) },
    { key: 'startSpread', label: 'Spredning i startpunkt', type: 'range', min: 0, max: 2, step: 0.01, default: 0.2, showIf: (p) => !['clifford', 'dejong'].includes(p.type) },
    { key: 'yawDeg', label: 'Ekstra dreiing (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: (p) => !['clifford', 'dejong'].includes(p.type) },
    { key: 'elevationDeg', label: 'Ekstra kamerahøyde (°)', type: 'range', min: -90, max: 90, step: 1, default: 0, showIf: (p) => !['clifford', 'dejong'].includes(p.type) },
    { key: 'rollDeg', label: 'Rull (°)', type: 'range', min: -180, max: 180, step: 1, default: 0 },
    { key: 'heading1', label: 'Prikker (Clifford / de Jong)', type: 'heading' },
    { key: 'variation', label: 'Variasjon i konstantene', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0, showIf: { type: ['clifford', 'dejong'] } },
    { key: 'dotSizeMm', label: 'Prikkstørrelse (mm)', type: 'range', min: 0.1, max: 1, step: 0.05, default: 0.25, showIf: { type: ['clifford', 'dejong'] } },
    { key: 'minDotDistanceMm', label: 'Minste avstand mellom prikker (mm)', type: 'range', min: 0.1, max: 2, step: 0.05, default: 0.35, showIf: { type: ['clifford', 'dejong'] } },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'time-split', 'per-trajectory'], labels: { single: 'Ett lag', 'time-split': 'Delt i tid (alle lag)', 'per-trajectory': 'Én bane per lag' }, default: 'single' },
  ],
};

export function generate({ boundsMm: b, params: p, rng }) {
  const L = Math.max(1, Math.min(6, p.layerCount || 1));
  return MAPS[p.type] ? dots(b, p, rng, L) : flow(b, p, rng, L);
}

function flow(b, p, rng, L) {
  const F = FLOWS[p.type];
  const dt = F.dt * p.speed;
  const N = Math.round(p.steps);
  const T = Math.round(p.trajectories);
  // Hver attraktor har en anbefalt vinkel; glidebryterne legges oppå den
  const [vy, ve] = F.view || [0, 0];
  const ya = (vy + p.yawDeg) * DEG;
  const el = (ve + p.elevationDeg) * DEG;
  const rl = p.rollDeg * DEG;
  const add = (a, k, s) => [a[0] + k[0] * s, a[1] + k[1] * s, a[2] + k[2] * s];
  const paths = [];
  // Midt i attraktoren, slik at rotasjonen skjer rundt den
  for (let t = 0; t < T; t++) {
    let s = add(F.start, [rng.gaussian(), rng.gaussian(), rng.gaussian()], p.startSpread * (t === 0 ? 0.05 : 1));
    // Innsvingning før tegning
    for (let i = 0; i < 3000; i++) s = rk4(F.f, s, dt);
    const pts = [s];
    for (let i = 0; i < N / T; i++) {
      s = rk4(F.f, s, dt);
      if (!s.every(Number.isFinite) || Math.abs(s[0]) > 1e4) break;
      pts.push(s);
    }
    paths.push(pts);
  }
  const all = paths.flat();
  const c = [0, 1, 2].map((k) => all.reduce((acc, q) => acc + q[k], 0) / Math.max(1, all.length));
  const proj = (q) => {
    const x = q[0] - c[0];
    const y = q[1] - c[1];
    const z = q[2] - c[2];
    const x1 = x * Math.cos(ya) - y * Math.sin(ya);
    const y1 = x * Math.sin(ya) + y * Math.cos(ya);
    const z2 = y1 * Math.sin(el) + z * Math.cos(el);
    const sx = x1;
    const sy = -z2;
    return [sx * Math.cos(rl) - sy * Math.sin(rl), sx * Math.sin(rl) + sy * Math.cos(rl)];
  };
  const fitted = fitToBounds(paths.map((pl) => pl.map(proj)), b, 0.96).map((pl) => simplify(pl, 0.02));
  if (p.layerMode === 'per-trajectory') return fitted.map((pl, i) => ({ layerIndex: i % L, name: `Bane ${(i % L) + 1}`, polylines: [pl] })).reduce(mergeLayers, []);
  if (p.layerMode === 'time-split' && L > 1) {
    const out = Array.from({ length: L }, (_, i) => ({ layerIndex: i, name: `Tid ${i + 1}`, polylines: [] }));
    for (const pl of fitted)
      for (let i = 0; i < L; i++) {
        const a = Math.floor((i * (pl.length - 1)) / L);
        const z = Math.floor(((i + 1) * (pl.length - 1)) / L);
        if (z > a) out[i].polylines.push(pl.slice(a, z + 1));
      }
    return out.filter((l) => l.polylines.length);
  }
  return [{ layerIndex: 0, name: 'Attraktor', polylines: fitted }];
}

function mergeLayers(acc, l) {
  const hit = acc.find((a) => a.layerIndex === l.layerIndex);
  if (hit) hit.polylines.push(...l.polylines);
  else acc.push(l);
  return acc;
}

function rk4(f, s, dt) {
  const k1 = f(s);
  const k2 = f([s[0] + (k1[0] * dt) / 2, s[1] + (k1[1] * dt) / 2, s[2] + (k1[2] * dt) / 2]);
  const k3 = f([s[0] + (k2[0] * dt) / 2, s[1] + (k2[1] * dt) / 2, s[2] + (k2[2] * dt) / 2]);
  const k4 = f([s[0] + k3[0] * dt, s[1] + k3[1] * dt, s[2] + k3[2] * dt]);
  return [0, 1, 2].map((i) => s[i] + ((k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) * dt) / 6);
}

function dots(b, p, rng, L) {
  const M = MAPS[p.type];
  const cst = M.c.map((v) => v + rng.range(-1, 1) * p.variation);
  const N = Math.round(p.steps) * 3;
  let x = rng.range(-0.1, 0.1);
  let y = rng.range(-0.1, 0.1);
  const pts = [];
  for (let i = 0; i < N + 100; i++) {
    [x, y] = M.f(x, y, cst);
    if (i >= 100) pts.push([x, y]);
  }
  // Tilpass til tegneområdet, og hold av prikker som ligger for tett (rutenett med minsteavstand)
  const [fit] = fitToBounds([pts], b, 0.96);
  const rotated = fit.map(([px, py]) => {
    const r = p.rollDeg * DEG;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const dx = px - cx;
    const dy = py - cy;
    return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r)];
  });
  const cell = p.minDotDistanceMm;
  const taken = new Set();
  const out = Array.from({ length: L }, (_, i) => ({ layerIndex: i, name: L > 1 ? `Prikker ${i + 1}` : 'Prikker', polylines: [] }));
  const d = p.dotSizeMm / 2;
  rotated.forEach(([px, py], i) => {
    if (px < b.x + d || py < b.y || px > b.x + b.w - d || py > b.y + b.h) return;
    const k = Math.round(px / cell) + ',' + Math.round(py / cell);
    if (taken.has(k)) return;
    taken.add(k);
    const layer = p.layerMode === 'single' ? 0 : Math.min(L - 1, Math.floor((i / rotated.length) * L));
    out[layer].polylines.push([[px - d, py], [px + d, py]]);
  });
  return out.filter((l) => l.polylines.length);
}
