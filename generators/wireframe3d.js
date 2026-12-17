// generators/wireframe3d.js
// 3D-trådmodell (Kategori 7 #1): parametriske flater (torus, kule, bølgebasseng, terreng, Möbius,
// superellipsoide, sneglehus, vase, Klein-flaske) tegnet som u- og v-linjer, rotert og projisert
// (ortografisk eller perspektiv), med skjulte linjer fjernet via en dybdebuffer i mm.

import { createDepthBuffer, fillTriangle, visibleRuns } from '../core/raster.js';
import { simplify } from '../core/polyline.js';
import { DEG, TAU } from '../core/machine.js';

const SHAPES = ['torus', 'sphere', 'ripple', 'terrain', 'mobius', 'superellipsoid', 'seashell', 'vase', 'klein'];

export const meta = {
  id: 'wireframe3d',
  name: '3D-trådmodell',
  category: '3D og romlig',
  seedless: true,
  params: [
    { key: 'shape', label: 'Form', type: 'select', options: SHAPES, labels: { torus: 'Torus (smultring)', sphere: 'Kule', ripple: 'Bølgebasseng', terrain: 'Terreng (støy)', mobius: 'Möbiusbånd', superellipsoid: 'Superellipsoide', seashell: 'Sneglehus', vase: 'Vase', klein: 'Klein-flaske' }, default: 'torus' },
    { key: 'uLines', label: 'Linjer på tvers', type: 'range', min: 2, max: 200, step: 1, default: 48, showIf: { lineMode: '!v' } },
    { key: 'vLines', label: 'Linjer på langs', type: 'range', min: 2, max: 200, step: 1, default: 24, showIf: { lineMode: '!u' } },
    { key: 'lineMode', label: 'Tegn', type: 'select', options: ['both', 'u', 'v'], labels: { both: 'Begge retninger (rutenett)', u: 'Bare linjer på tvers', v: 'Bare linjer på langs' }, default: 'both' },
    { key: 'hiddenLines', label: 'Fjern skjulte linjer', type: 'checkbox', default: true },
    { key: 'yawDeg', label: 'Dreiing (°)', type: 'range', min: -180, max: 180, step: 1, default: 25 },
    { key: 'elevationDeg', label: 'Kamerahøyde (°)', type: 'range', min: -90, max: 90, step: 1, default: 35 },
    { key: 'rollDeg', label: 'Rull (°)', type: 'range', min: -180, max: 180, step: 1, default: 0 },
    { key: 'perspective', label: 'Perspektiv (0 = ortografisk)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.35 },
    { key: 'heading1', label: 'Formen', type: 'heading' },
    { key: 'shapeA', label: 'Formparameter A', type: 'range', min: 0, max: 1, step: 0.01, default: 0.4, showIf: { shape: '!sphere' } },
    { key: 'shapeB', label: 'Formparameter B', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { shape: ['ripple', 'terrain', 'superellipsoid', 'seashell', 'vase'] } },
    { key: 'twist', label: 'Vridning', type: 'range', min: -2, max: 2, step: 0.01, default: 0 },
    { key: 'samplesPerLine', label: 'Punkter per linje', type: 'range', min: 40, max: 800, step: 10, default: 240 },
    { key: 'meshDetail', label: 'Detalj i skjulelinje-nettet', type: 'range', min: 40, max: 300, step: 10, default: 140, showIf: { hiddenLines: true } },
    { key: 'depthToleranceMm', label: 'Toleranse for skjulte linjer', type: 'range', min: 0.001, max: 0.05, step: 0.001, default: 0.012, showIf: { hiddenLines: true } },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'u-v'], labels: { single: 'Ett lag', 'u-v': 'Tvers og langs på hvert sitt lag' }, default: 'single', showIf: { lineMode: 'both' } },
  ],
};

/** Parametriske flater; u, v i [0, 1]. Returnerer [x, y, z] med z opp, omtrent innenfor radius 1. */
function surface(shape, p, noise) {
  const A = p.shapeA;
  const B = p.shapeB;
  const spow = (x, e) => Math.sign(x) * Math.abs(x) ** e;
  switch (shape) {
    case 'sphere':
      return (u, v) => {
        const th = u * TAU;
        const ph = (v - 0.5) * Math.PI;
        return [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)];
      };
    case 'ripple': {
      const f = 4 + A * 20;
      const h = 0.08 + B * 0.4;
      return (u, v) => {
        const x = u * 2 - 1;
        const y = v * 2 - 1;
        const r = Math.hypot(x, y);
        return [x, y, h * Math.cos(f * r) * Math.exp(-1.6 * r)];
      };
    }
    case 'terrain': {
      const s = 0.4 + A * 2.5;
      const h = 0.1 + B * 0.6;
      return (u, v) => {
        const x = u * 2 - 1;
        const y = v * 2 - 1;
        const n = noise.fbm2(x * s + 11.3, y * s - 4.2, { type: 'simplex', octaves: 3, persistence: 0.5, lacunarity: 2 });
        return [x, y, h * n];
      };
    }
    case 'mobius':
      return (u, v) => {
        const t = u * TAU;
        const w = (v - 0.5) * (0.4 + A * 0.9);
        const r = 1 + w * Math.cos(t / 2);
        return [r * Math.cos(t), r * Math.sin(t), w * Math.sin(t / 2)];
      };
    case 'superellipsoid': {
      const e1 = 0.15 + A * 2.6;
      const e2 = 0.15 + B * 2.6;
      return (u, v) => {
        const th = u * TAU - Math.PI;
        const ph = (v - 0.5) * Math.PI;
        const c = Math.cos(ph);
        return [spow(c, e1) * spow(Math.cos(th), e2), spow(c, e1) * spow(Math.sin(th), e2), spow(Math.sin(ph), e1)];
      };
    }
    case 'seashell': {
      const turns = 2 + A * 4;
      const grow = 0.12 + B * 0.25;
      return (u, v) => {
        const t = u * turns * TAU;
        const s = v * TAU;
        const k = Math.exp(grow * t) / Math.exp(grow * turns * TAU);
        const R = 1.0 * k;
        const r = 0.55 * k;
        return [(R + r * Math.cos(s)) * Math.cos(t), (R + r * Math.cos(s)) * Math.sin(t), -1.6 * R + r * Math.sin(s) + 0.6];
      };
    }
    case 'vase':
      return (u, v) => {
        const th = u * TAU;
        const z = v * 2 - 1;
        const r = 0.35 + 0.3 * (1 + Math.sin(z * (2 + A * 4) + 1)) * 0.5 + 0.25 * B * Math.cos(z * 2.2);
        return [r * Math.cos(th), r * Math.sin(th), z];
      };
    case 'klein':
      return (u, v) => {
        // «Figur 8»-immersjon
        const t = u * TAU;
        const s = v * TAU;
        const r = 1.2 + A;
        const a = Math.cos(t / 2) * Math.sin(s) - Math.sin(t / 2) * Math.sin(2 * s);
        return [(r + a) * Math.cos(t), (r + a) * Math.sin(t), Math.sin(t / 2) * Math.sin(s) + Math.cos(t / 2) * Math.sin(2 * s)];
      };
    case 'torus':
    default: {
      const r = 0.12 + A * 0.75;
      return (u, v) => {
        const th = u * TAU;
        const ph = v * TAU;
        return [(1 + r * Math.cos(ph)) * Math.cos(th), (1 + r * Math.cos(ph)) * Math.sin(th), r * Math.sin(ph)];
      };
    }
  }
}

export function generate({ boundsMm: b, params: p, noise }) {
  const base = surface(p.shape, p, noise);
  // Vridning rundt z-aksen proporsjonal med høyden
  const f = p.twist
    ? (u, v) => {
        const [x, y, z] = base(u, v);
        const a = p.twist * z * Math.PI;
        return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
      }
    : base;

  // Normaliser størrelsen (radius 1 rundt midten av boksen)
  const probe = [];
  for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) probe.push(f(i / 24, j / 24));
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const q of probe) for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], q[k])), (hi[k] = Math.max(hi[k], q[k]));
  const c = lo.map((l, k) => (l + hi[k]) / 2);
  let R = 0;
  for (const q of probe) R = Math.max(R, Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]));
  R = R || 1;

  const ya = p.yawDeg * DEG;
  const el = p.elevationDeg * DEG;
  const D = p.perspective > 0 ? 1.3 + (1 - p.perspective) ** 2 * 12 : Infinity;
  // Verden -> [skjerm x, skjerm y (ned), w] før tilpasning
  const view = (q) => {
    const x = (q[0] - c[0]) / R;
    const y = (q[1] - c[1]) / R;
    const z = (q[2] - c[2]) / R;
    const x1 = x * Math.cos(ya) - y * Math.sin(ya);
    const y1 = x * Math.sin(ya) + y * Math.cos(ya);
    const y2 = y1 * Math.cos(el) - z * Math.sin(el); // dybde (positiv = bort fra kamera)
    const z2 = y1 * Math.sin(el) + z * Math.cos(el); // opp på skjermen
    if (!Number.isFinite(D)) return [x1, -z2, -y2];
    const d = D + y2;
    const k = D / Math.max(0.05, d);
    return [x1 * k, -z2 * k, 1 / Math.max(0.05, d)];
  };

  const Nu = Math.round(p.uLines);
  const Nv = Math.round(p.vLines);
  const S = Math.round(p.samplesPerLine);
  const lines = []; // { dir, pts: [[x, y, w]] }
  if (p.lineMode !== 'v')
    for (let i = 0; i < Nu; i++) {
      const u = Nu === 1 ? 0.5 : i / (closedU(p.shape) ? Nu : Nu - 1);
      const pts = [];
      for (let k = 0; k <= S; k++) pts.push(view(f(u, k / S)));
      lines.push({ dir: 0, pts });
    }
  if (p.lineMode !== 'u')
    for (let j = 0; j < Nv; j++) {
      const v = Nv === 1 ? 0.5 : ['sphere', 'superellipsoid'].includes(p.shape) ? (j + 1) / (Nv + 1) : j / (closedV(p.shape) ? Nv : Nv - 1);
      const pts = [];
      for (let k = 0; k <= S; k++) pts.push(view(f(k / S, v)));
      lines.push({ dir: 1, pts });
    }

  // Tilpass til tegneområdet (med rull i skjermplanet)
  const rl = p.rollDeg * DEG;
  const cr = Math.cos(rl);
  const sr = Math.sin(rl);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const roll = (q) => [q[0] * cr - q[1] * sr, q[0] * sr + q[1] * cr, q[2]];
  for (const l of lines) {
    l.pts = l.pts.map(roll);
    for (const [x, y] of l.pts) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
  }
  const sc = Math.min((b.w * 0.96) / Math.max(1e-9, x1 - x0), (b.h * 0.96) / Math.max(1e-9, y1 - y0));
  const ox = b.x + b.w / 2 - ((x0 + x1) / 2) * sc;
  const oy = b.y + b.h / 2 - ((y0 + y1) / 2) * sc;
  const toMm = (q) => [ox + q[0] * sc, oy + q[1] * sc, q[2]];
  for (const l of lines) l.pts = l.pts.map(toMm);

  const out = [[], []];
  if (!p.hiddenLines) {
    for (const l of lines) out[l.dir].push(simplify(l.pts.map(([x, y]) => [x, y]), 0.03));
  } else {
    // Dybdebuffer fra et fint nett av flaten
    const M = Math.round(p.meshDetail);
    const grid = [];
    let wMin = Infinity;
    let wMax = -Infinity;
    for (let j = 0; j <= M; j++) {
      const row = [];
      for (let i = 0; i <= M; i++) {
        const q = toMm(roll(view(f(i / M, j / M))));
        wMin = Math.min(wMin, q[2]);
        wMax = Math.max(wMax, q[2]);
        row.push(q);
      }
      grid.push(row);
    }
    const buf = createDepthBuffer({ x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4 }, 0.3);
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const a = grid[j][i];
        const bq = grid[j][i + 1];
        const cq = grid[j + 1][i + 1];
        const d = grid[j + 1][i];
        fillTriangle(buf, a, bq, cq);
        fillTriangle(buf, a, cq, d);
      }
    const tol = p.depthToleranceMm * (wMax - wMin || 1);
    for (const l of lines) for (const run of visibleRuns(buf, l.pts, { tol })) out[l.dir].push(run);
  }

  if (p.layerMode === 'u-v')
    return [
      { layerIndex: 0, name: 'Tvers', polylines: out[0] },
      { layerIndex: 1, name: 'Langs', polylines: out[1] },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Trådmodell', polylines: [...out[0], ...out[1]] }];
}

// Lukkede retninger: siste linje faller sammen med første, så den hoppes over
function closedU(shape) {
  return ['torus', 'sphere', 'mobius', 'superellipsoid', 'vase', 'klein'].includes(shape);
}
function closedV(shape) {
  return ['torus', 'seashell', 'klein'].includes(shape);
}
