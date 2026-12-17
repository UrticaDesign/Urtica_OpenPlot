// generators/fieldLines.js
// Feltlinjer (Kategori 8 #3): elektriske/magnetiske feltlinjer rundt punktladninger (dipol,
// kvadrupol, ring, rutenett eller tilfeldig), integrert med RK4 fra de positive polene til de
// negative. Valgfrie ekvipotensiallinjer (isolinjer av potensialet) og tegn for polene.

import { sampleGrid } from '../core/edgeTrace.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin, length } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { TAU } from '../core/machine.js';

export const meta = {
  id: 'fieldLines',
  name: 'Feltlinjer',
  category: 'Fysikk og felt',
  params: [
    { key: 'layout', label: 'Poler', type: 'select', options: ['random', 'dipole', 'quadrupole', 'ring', 'grid'], labels: { random: 'Tilfeldige', dipole: 'Dipol (+ −)', quadrupole: 'Kvadrupol', ring: 'Ring', grid: 'Rutenett' }, default: 'random' },
    { key: 'poleCount', label: 'Antall poler (tilfeldig/ring/rutenett)', type: 'range', min: 2, max: 24, step: 1, default: 6, showIf: { layout: ['random', 'ring', 'grid'] } },
    { key: 'positiveShare', label: 'Andel positive poler', type: 'range', min: 0, max: 1, step: 0.05, default: 0.5, showIf: { layout: 'random' } },
    { key: 'chargeVariation', label: 'Variasjon i ladning', type: 'range', min: 0, max: 1, step: 0.05, default: 0.3, showIf: { layout: ['random', 'ring', 'grid'] } },
    { key: 'linesPerCharge', label: 'Linjer per pol', type: 'range', min: 4, max: 96, step: 1, default: 28 },
    { key: 'falloff', label: 'Avtaking (2 = 1/r²)', type: 'range', min: 1, max: 3, step: 0.05, default: 2 },
    { key: 'stepMm', label: 'Steglengde (mm)', type: 'range', min: 0.2, max: 3, step: 0.05, default: 0.6 },
    { key: 'maxLengthMm', label: 'Største linjelengde (mm)', type: 'range', min: 50, max: 3000, step: 10, default: 900 },
    { key: 'poleRadiusMm', label: 'Polradius (mm)', type: 'range', min: 0.5, max: 10, step: 0.1, default: 3 },
    { key: 'drawPoles', label: 'Tegn polene (+ / −)', type: 'checkbox', default: true },
    { key: 'equipotentials', label: 'Ekvipotensiallinjer (0 = av)', type: 'range', min: 0, max: 40, step: 1, default: 0 },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'separate'], labels: { single: 'Ett lag', separate: 'Feltlinjer, ekvipotensial og poler hver for seg' }, default: 'separate' },
  ],
};

function makePoles(b, p, rng) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = Math.min(b.w, b.h) / 2;
  const poles = [];
  const q = () => 1 + rng.range(-1, 1) * p.chargeVariation * 0.8;
  const N = Math.round(p.poleCount);
  if (p.layout === 'dipole') {
    poles.push({ x: cx - R * 0.35, y: cy, q: 1 }, { x: cx + R * 0.35, y: cy, q: -1 });
  } else if (p.layout === 'quadrupole') {
    const d = R * 0.35;
    poles.push({ x: cx - d, y: cy - d, q: 1 }, { x: cx + d, y: cy + d, q: 1 }, { x: cx + d, y: cy - d, q: -1 }, { x: cx - d, y: cy + d, q: -1 });
  } else if (p.layout === 'ring') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU - Math.PI / 2;
      poles.push({ x: cx + R * 0.55 * Math.cos(a), y: cy + R * 0.55 * Math.sin(a), q: (i % 2 === 0 ? 1 : -1) * q() });
    }
  } else if (p.layout === 'grid') {
    const cols = Math.max(1, Math.round(Math.sqrt((N * b.w) / b.h)));
    const rows = Math.max(1, Math.ceil(N / cols));
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        poles.push({ x: b.x + ((i + 0.5) / cols) * b.w, y: b.y + ((j + 0.5) / rows) * b.h, q: ((i + j) % 2 === 0 ? 1 : -1) * q() });
  } else {
    let guard = 0;
    while (poles.length < N && guard++ < 5000) {
      const x = b.x + rng.range(0.12, 0.88) * b.w;
      const y = b.y + rng.range(0.12, 0.88) * b.h;
      if (poles.some((o) => Math.hypot(o.x - x, o.y - y) < R * 0.25)) continue;
      poles.push({ x, y, q: (poles.length < Math.round(N * p.positiveShare) ? 1 : -1) * q() });
    }
    // Minst én av hvert fortegn gir linjer som går et sted
    if (poles.length > 1 && poles.every((o) => o.q > 0)) poles[poles.length - 1].q *= -1;
    if (poles.length > 1 && poles.every((o) => o.q < 0)) poles[0].q *= -1;
  }
  return poles;
}

export function generate({ boundsMm: b, params: p, rng }) {
  const poles = makePoles(b, p, rng);
  const k = p.falloff + 1;
  const E = (x, y) => {
    let ex = 0;
    let ey = 0;
    for (const o of poles) {
      const dx = x - o.x;
      const dy = y - o.y;
      const r = Math.max(1e-6, Math.hypot(dx, dy));
      const f = o.q / r ** k;
      ex += f * dx;
      ey += f * dy;
    }
    return [ex, ey];
  };
  const dir = (x, y, s) => {
    const [ex, ey] = E(x, y);
    const l = Math.hypot(ex, ey) || 1;
    return [(s * ex) / l, (s * ey) / l];
  };
  const pad = Math.max(b.w, b.h) * 0.15;
  const outside = (x, y) => x < b.x - pad || y < b.y - pad || x > b.x + b.w + pad || y > b.y + b.h + pad;
  const h = p.stepMm;
  const pr = p.poleRadiusMm;
  const maxSteps = Math.round(p.maxLengthMm / h);

  // Følger feltet fra en pol; s = +1 med feltet (fra +), −1 mot feltet (fra −)
  const trace = (start, x, y, s) => {
    const pts = [[x, y]];
    let end = null;
    for (let i = 0; i < maxSteps; i++) {
      const k1 = dir(x, y, s);
      const k2 = dir(x + (k1[0] * h) / 2, y + (k1[1] * h) / 2, s);
      const k3 = dir(x + (k2[0] * h) / 2, y + (k2[1] * h) / 2, s);
      const k4 = dir(x + k3[0] * h, y + k3[1] * h, s);
      x += ((k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * h) / 6;
      y += ((k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * h) / 6;
      if (!Number.isFinite(x) || outside(x, y)) break;
      const hit = poles.find((o) => o !== start && Math.hypot(x - o.x, y - o.y) < pr);
      pts.push([x, y]);
      if (hit) {
        end = hit;
        break;
      }
    }
    return { pts, end };
  };

  const field = [];
  const pos = poles.filter((o) => o.q > 0);
  const neg = poles.filter((o) => o.q < 0);
  const qPos = pos.reduce((a, o) => a + o.q, 0);
  const qNeg = -neg.reduce((a, o) => a + o.q, 0);
  const per = Math.round(p.linesPerCharge);
  const emit = (o, s, dropIfEndsAt) => {
    const n = Math.max(2, Math.round(per * Math.abs(o.q)));
    const off = rng.range(0, TAU / n);
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU;
      const { pts, end } = trace(o, o.x + pr * Math.cos(a), o.y + pr * Math.sin(a), s);
      if (dropIfEndsAt && end && dropIfEndsAt(end)) continue;
      if (pts.length > 1) field.push(pts);
    }
  };
  for (const o of pos) emit(o, 1, null);
  // Fra negative poler bare når de har mer ladning enn de positive kan «fylle», og bare linjer
  // som ikke ender i en positiv pol (de er allerede tegnet)
  if (qNeg > qPos || pos.length === 0) for (const o of neg) emit(o, -1, (end) => end.q > 0);

  const tidy = (pls) => pls.map((pl) => simplify(pl, 0.03)).flatMap((pl) => clipPolyline(pl, b)).filter((pl) => pl.length > 1 && length(pl) > 0.5);

  const equi = [];
  const E0 = Math.round(p.equipotentials);
  if (E0 > 0) {
    const V = (x, y) => {
      let v = 0;
      for (const o of poles) {
        const r = Math.max(pr * 0.8, Math.hypot(x - o.x, y - o.y));
        v += p.falloff === 1 ? -o.q * Math.log(r) : o.q / ((p.falloff - 1) * r ** (p.falloff - 1));
      }
      return v;
    };
    // Rutenettet går litt utenfor tegneområdet, så kantlinjene fra polstringen klippes bort
    const grid = sampleGrid({ x: b.x - 3, y: b.y - 3, w: b.w + 6, h: b.h + 6 }, 0.6, V);
    // Nivåer jevnt fordelt i fordelingen av potensialet (kvantiler), symmetrisk rundt 0
    const vals = Array.from(grid.data).map(Math.abs).sort((a, c) => a - c);
    const vmax = vals[Math.floor(vals.length * 0.97)] || 1;
    for (let i = 1; i <= E0; i++) {
      const lvl = vmax * (i / (E0 + 1)) ** 1.6;
      for (const s of [1, -1]) for (const pl of isolines(grid, s * lvl)) equi.push(chaikin(pl, 1));
    }
  }

  const marks = [];
  if (p.drawPoles)
    for (const o of poles) {
      const r = pr * 0.9;
      const ring = [];
      for (let i = 0; i <= 32; i++) ring.push([o.x + r * Math.cos((i / 32) * TAU), o.y + r * Math.sin((i / 32) * TAU)]);
      marks.push(ring, [[o.x - r * 0.55, o.y], [o.x + r * 0.55, o.y]]);
      if (o.q > 0) marks.push([[o.x, o.y - r * 0.55], [o.x, o.y + r * 0.55]]);
    }

  if (p.layerMode === 'separate')
    return [
      { layerIndex: 0, name: 'Feltlinjer', polylines: tidy(field) },
      { layerIndex: 1, name: 'Ekvipotensial', polylines: tidy(equi) },
      { layerIndex: 2, name: 'Poler', polylines: tidy(marks) },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Feltlinjer', polylines: tidy([...field, ...equi, ...marks]) }];
}
