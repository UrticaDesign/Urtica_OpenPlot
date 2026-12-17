// generators/fractals.js
// Fraktaler for penn: koter (nivålinjer) rundt Mandelbrot- og Julia-mengden,
// Pythagoras-treet og Apollonios-pakning av sirkler.

import { isolines } from '../core/marchingSquares.js';

export const meta = {
  id: 'fractals',
  name: 'Fraktaler',
  category: 'Matematikk',
  seedless: (p) => p.kind !== 'pythagoras' || !(p.treeJitter > 0),
  params: [
    { key: 'kind', label: 'Fraktal', type: 'select', options: ['julia', 'mandelbrot', 'pythagoras', 'apollonian'], labels: { julia: 'Julia-mengde (koter)', mandelbrot: 'Mandelbrot-mengden (koter)', pythagoras: 'Pythagoras-treet', apollonian: 'Apollonios-pakning (sirkler)' }, default: 'julia' },
    { key: 'cRe', label: 'c, reell del', type: 'range', min: -1.5, max: 1, step: 0.001, default: -0.8, showIf: { kind: 'julia' } },
    { key: 'cIm', label: 'c, imaginær del', type: 'range', min: -1, max: 1, step: 0.001, default: 0.156, showIf: { kind: 'julia' } },
    { key: 'centerX', label: 'Midtpunkt x', type: 'range', min: -2, max: 1, step: 0.0005, default: -0.6, showIf: { kind: 'mandelbrot' } },
    { key: 'centerY', label: 'Midtpunkt y', type: 'range', min: -1.2, max: 1.2, step: 0.0005, default: 0, showIf: { kind: 'mandelbrot' } },
    { key: 'zoom', label: 'Zoom', type: 'range', min: 1, max: 200, step: 0.1, default: 1, showIf: { kind: ['julia', 'mandelbrot'] } },
    { key: 'levels', label: 'Antall koter', type: 'range', min: 2, max: 60, step: 1, default: 18, showIf: { kind: ['julia', 'mandelbrot'] } },
    { key: 'iterations', label: 'Iterasjoner', type: 'range', min: 20, max: 400, step: 5, default: 120, showIf: { kind: ['julia', 'mandelbrot'] } },
    { key: 'resolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', type: 'range', min: 0.25, max: 3, step: 0.05, default: 0.8, reverse: true, showIf: { kind: ['julia', 'mandelbrot'] } },
    { key: 'depth', label: 'Dybde', type: 'range', min: 1, max: 14, step: 1, default: 10, showIf: { kind: ['pythagoras', 'apollonian'] } },
    { key: 'treeAngleDeg', label: 'Vinkel (°)', type: 'range', min: 10, max: 80, step: 0.5, default: 45, showIf: { kind: 'pythagoras' } },
    { key: 'treeJitter', label: 'Tilfeldig vinkel (bruker seed)', type: 'range', min: 0, max: 20, step: 0.5, default: 0, showIf: { kind: 'pythagoras' } },
    { key: 'treeStyle', label: 'Tegn', type: 'select', options: ['squares', 'branches'], labels: { squares: 'Kvadrater', branches: 'Bare grener' }, default: 'squares', showIf: { kind: 'pythagoras' } },
    { key: 'minRadiusMm', label: 'Minste sirkel (mm)', type: 'range', min: 0.2, max: 10, step: 0.1, default: 0.8, showIf: { kind: 'apollonian' } },
  ],
};

export function generate({ boundsMm: b, params: p, rng, progress }) {
  if (p.kind === 'pythagoras') return [{ layerIndex: 0, name: 'Tre', polylines: pythagoras(b, p, rng) }];
  if (p.kind === 'apollonian') return [{ layerIndex: 0, name: 'Sirkler', polylines: apollonian(b, p) }];
  return [{ layerIndex: 0, name: p.kind === 'julia' ? 'Julia' : 'Mandelbrot', polylines: escapeContours(b, p, progress) }];
}

function escapeContours(b, p, progress) {
  const cell = Math.max(0.25, p.resolutionMm ?? 0.8);
  const cols = Math.max(4, Math.round(b.w / cell)), rows = Math.max(4, Math.round(b.h / cell));
  const data = new Float32Array(cols * rows);
  const julia = p.kind === 'julia';
  const span = (julia ? 3.2 : 3.0) / (p.zoom ?? 1);
  const scale = span / Math.min(b.w, b.h);
  const ox = julia ? 0 : p.centerX ?? -0.6, oy = julia ? 0 : p.centerY ?? 0;
  const maxIt = Math.round(p.iterations ?? 120);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = ox + ((i + 0.5) * cell - b.w / 2) * scale;
      const y = oy + ((j + 0.5) * cell - b.h / 2) * scale;
      let zr = julia ? x : 0, zi = julia ? y : 0;
      const cr = julia ? p.cRe ?? -0.8 : x, ci = julia ? p.cIm ?? 0.156 : y;
      let n = 0;
      while (n < maxIt && zr * zr + zi * zi < 256) {
        const t = zr * zr - zi * zi + cr;
        zi = 2 * zr * zi + ci;
        zr = t;
        n++;
      }
      // Glatt flukttid (kontinuerlig), så kotene blir myke
      const v = n >= maxIt ? maxIt : n + 1 - Math.log2(Math.log2(Math.sqrt(zr * zr + zi * zi)) || 1);
      data[j * cols + i] = Math.log(1 + Math.max(0, v));
    }
    if (j % 20 === 0) progress?.((0.8 * j) / rows);
  }
  const grid = { cols, rows, data, cellMm: cell, x0: b.x, y0: b.y };
  // Kotene legges etter fordelingen av verdiene (kvantiler), så de samler seg nær mengden
  // i stedet for store, tomme ringer langt ute
  const sorted = Float32Array.from(data).sort();
  const q = (f) => sorted[Math.min(sorted.length - 1, Math.floor(f * sorted.length))];
  const L = Math.max(2, Math.round(p.levels ?? 18));
  const out = [];
  const seen = new Set();
  for (let k = 1; k <= L; k++) {
    const v = q(0.35 + (0.645 * k) / (L + 1));
    const key = v.toFixed(5);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(...isolines(grid, v));
  }
  return out;
}

function pythagoras(b, p, rng) {
  const depth = Math.max(1, Math.min(14, Math.round(p.depth ?? 10)));
  const base = 1;
  const out = [];
  const ang = ((p.treeAngleDeg ?? 45) * Math.PI) / 180;
  const squares = p.treeStyle !== 'branches';
  // Rekursjon i enhetskoordinater, skaleres etterpå
  const rec = (A, B, d) => {
    // Kvadrat på siden A→B (mot venstre, oppover)
    const dx = B[0] - A[0], dy = B[1] - A[1];
    const C = [B[0] + dy, B[1] - dx], D = [A[0] + dy, A[1] - dx];
    if (squares) out.push([A, B, C, D, A]);
    else out.push([[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], [(C[0] + D[0]) / 2, (C[1] + D[1]) / 2]]);
    if (d <= 0) return;
    const a = ang + (p.treeJitter ? (rng.random() * 2 - 1) * ((p.treeJitter * Math.PI) / 180) : 0);
    const L = Math.hypot(dx, dy);
    const l1 = L * Math.cos(a);
    const ux = (C[0] - D[0]) / L, uy = (C[1] - D[1]) / L;
    // Toppunktet E på en halvsirkel over D→C
    const E = [D[0] + l1 * (ux * Math.cos(a) + uy * Math.sin(a)), D[1] + l1 * (uy * Math.cos(a) - ux * Math.sin(a))];
    rec(D, E, d - 1);
    rec(E, C, d - 1);
  };
  rec([0, 0], [base, 0], depth);
  return fit(out, b);
}

function apollonian(b, p) {
  // Descartes' sirkelteorem med komplekse tall: start med en ytre sirkel og tre like indre
  const R = Math.min(b.w, b.h) / 2 * 0.98;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const minR = Math.max(0.2, p.minRadiusMm ?? 0.8);
  const maxDepth = Math.max(1, Math.round(p.depth ?? 10));
  const r = R / (1 + 2 / Math.sqrt(3));
  const circles = [{ k: -1 / R, x: cx, y: cy }];
  const inner = [0, 1, 2].map((i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    return { k: 1 / r, x: cx + Math.cos(a) * (R - r), y: cy + Math.sin(a) * (R - r) };
  });
  circles.push(...inner);
  const out = circles.map((c) => circ(c));
  let count = 0;
  const fourth = (c1, c2, c3) => {
    const k4 = c1.k + c2.k + c3.k + 2 * Math.sqrt(Math.max(0, c1.k * c2.k + c2.k * c3.k + c3.k * c1.k));
    // z4 = (k1z1+k2z2+k3z3 ± 2√(k1k2z1z2+…)) / k4
    const m = (c) => [c.k * c.x, c.k * c.y];
    const [ax, ay] = m(c1), [bx, by] = m(c2), [qx, qy] = m(c3);
    const mul = (a, bb) => [a[0] * bb[0] - a[1] * bb[1], a[0] * bb[1] + a[1] * bb[0]];
    const s = [mul([ax, ay], [bx, by]), mul([bx, by], [qx, qy]), mul([qx, qy], [ax, ay])].reduce((u, v) => [u[0] + v[0], u[1] + v[1]], [0, 0]);
    const mod = Math.hypot(s[0], s[1]), arg = Math.atan2(s[1], s[0]);
    const sq = [Math.sqrt(mod) * Math.cos(arg / 2), Math.sqrt(mod) * Math.sin(arg / 2)];
    const sum = [ax + bx + qx, ay + by + qy];
    const cand = [1, -1].map((sg) => ({ k: k4, x: (sum[0] + sg * 2 * sq[0]) / k4, y: (sum[1] + sg * 2 * sq[1]) / k4 }));
    // Velg kandidaten som tangerer alle tre (avstand mellom sentre = sum/differanse av radiene)
    const err = (c) =>
      [c1, c2, c3].reduce((e, o) => {
        const d = Math.hypot(c.x - o.x, c.y - o.y);
        const want = o.k < 0 ? 1 / -o.k - 1 / c.k : 1 / o.k + 1 / c.k;
        return e + Math.abs(d - want);
      }, 0);
    return err(cand[0]) <= err(cand[1]) ? cand[0] : cand[1];
  };
  const rec = (c1, c2, c3, avoid, d) => {
    if (d > maxDepth || count > 6000) return;
    const c4 = fourth(c1, c2, c3, avoid);
    if (!(c4.k > 0) || 1 / c4.k < minR) return;
    out.push(circ(c4));
    count++;
    rec(c1, c2, c4, c3, d + 1);
    rec(c2, c3, c4, c1, d + 1);
    rec(c1, c3, c4, c2, d + 1);
  };
  const [a, bb, c] = inner;
  const outer = circles[0];
  // Midtgapet og de tre gapene mot den ytre sirkelen
  const mid = fourth(a, bb, c, outer);
  out.push(circ(mid));
  rec(a, bb, mid, c, 2);
  rec(bb, c, mid, a, 2);
  rec(a, c, mid, bb, 2);
  rec(outer, a, bb, c, 1);
  rec(outer, bb, c, a, 1);
  rec(outer, a, c, bb, 1);
  return out;
}

function circ(c) {
  const r = Math.abs(1 / c.k);
  const n = Math.max(12, Math.min(160, Math.round(r * 3)));
  return Array.from({ length: n + 1 }, (_, i) => [c.x + Math.cos((i / n) * Math.PI * 2) * r, c.y + Math.sin((i / n) * Math.PI * 2) * r]);
}

function fit(lines, b) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pl of lines) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = Math.min(b.w / (x1 - x0 || 1), b.h / (y1 - y0 || 1)) * 0.96;
  const ox = b.x + (b.w - (x1 - x0) * s) / 2, oy = b.y + (b.h - (y1 - y0) * s) / 2;
  return lines.map((pl) => pl.map(([x, y]) => [ox + (x - x0) * s, oy + (y - y0) * s]));
}
