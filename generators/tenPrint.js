// generators/tenPrint.js
// 10 PRINT (Kategori 3 #5): hver rute får / eller \ (eller pluss/kryss, buer, rette vinkler eller
// trekanter) etter en sannsynlighet eller støy. Diagonaler som ligger på linje slås sammen til
// lange streker, så plottet får få penneløft.

import { clipPolyline } from '../core/clipper.js';

export const meta = {
  id: 'tenPrint',
  name: 'Diagonal-labyrint (10 PRINT)',
  category: 'Geometri og matte',
  params: [
    { key: 'cellSizeMm', label: 'Rutestørrelse (mm)', type: 'range', min: 2, max: 25, step: 0.5, default: 6 },
    { key: 'patternSet', label: 'Mønster', type: 'select', options: ['slash-backslash', 'plus-cross', 'curved-arcs', 'orthogonal', 'triangle'], labels: { 'slash-backslash': '/ og \\', 'plus-cross': 'Pluss og kryss', 'curved-arcs': 'Buer', orthogonal: 'Rette vinkler', triangle: 'Trekanter' }, default: 'slash-backslash' },
    { key: 'probability', label: 'Sannsynlighet for første variant', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: 0.5 },
    { key: 'noiseControlled', label: 'Styr med støy', type: 'checkbox', default: false },
    { key: 'noiseScale', label: 'Støyskala', type: 'range', min: 0.005, max: 0.15, step: 0.005, default: 0.03, showIf: { noiseControlled: true } },
    { key: 'paddingMm', label: 'Luft i rutene (mm)', type: 'range', min: 0, max: 3, step: 0.1, default: 0 },
    { key: 'doubleStroke', label: 'Dobbel strek', type: 'checkbox', default: false },
    { key: 'doubleStrokeOffsetMm', label: 'Avstand i dobbel strek (mm)', type: 'range', min: 0.3, max: 3, step: 0.05, default: 0.6, showIf: { doubleStroke: true } },
    { key: 'rotationDeg', label: 'Rotasjon (°)', type: 'range', min: 0, max: 90, step: 1, default: 0 },
    { key: 'mergeCollinear', label: 'Slå sammen streker på linje', type: 'checkbox', default: true },
    { key: 'borderFrame', label: 'Ramme', type: 'checkbox', default: false },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const s = p.cellSizeMm;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const rot = (p.rotationDeg * Math.PI) / 180;
  const R = Math.hypot(b.w, b.h) / 2;
  const n = Math.ceil((p.rotationDeg ? R : Math.max(b.w, b.h) / 2) / s) + 1;
  const nx = p.rotationDeg ? n : Math.floor(b.w / s / 2);
  const ny = p.rotationDeg ? n : Math.floor(b.h / s / 2);
  const ox = p.rotationDeg ? 0 : (b.w - 2 * nx * s) / 2 - b.w / 2;
  const oy = p.rotationDeg ? 0 : (b.h - 2 * ny * s) / 2 - b.h / 2;
  const toW = ([x, y]) => [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
  const choice = (i, j) => (p.noiseControlled ? noise.noise01(i * s * p.noiseScale, j * s * p.noiseScale) : rng.random()) < p.probability;
  const pad = Math.min(p.paddingMm, s * 0.4);
  const segs = [];
  const slashes = new Map(); // diagonalnøkkel -> liste av celler
  const x0 = p.rotationDeg ? -nx * s : ox;
  const y0 = p.rotationDeg ? -ny * s : oy;
  const C = 2 * nx;
  const Rr = 2 * ny;
  for (let j = 0; j < Rr; j++)
    for (let i = 0; i < C; i++) {
      const x = x0 + i * s;
      const y = y0 + j * s;
      const a = choice(i, j);
      const lo = pad;
      const hi = s - pad;
      if (p.patternSet === 'slash-backslash') {
        if (p.mergeCollinear && pad === 0) {
          const key = a ? `b${i - j}` : `s${i + j}`;
          if (!slashes.has(key)) slashes.set(key, []);
          slashes.get(key).push([i, j, a]);
        } else segs.push(a ? [[x + lo, y + lo], [x + hi, y + hi]] : [[x + hi, y + lo], [x + lo, y + hi]]);
      } else if (p.patternSet === 'plus-cross') {
        const m = s / 2;
        if (a) segs.push([[x + m, y + lo], [x + m, y + hi]], [[x + lo, y + m], [x + hi, y + m]]);
        else segs.push([[x + lo, y + lo], [x + hi, y + hi]], [[x + hi, y + lo], [x + lo, y + hi]]);
      } else if (p.patternSet === 'curved-arcs') {
        const r = s / 2;
        const arc = (ccx, ccy, a0) => Array.from({ length: 9 }, (_, k) => [ccx + r * Math.cos(a0 + (k / 8) * (Math.PI / 2)), ccy + r * Math.sin(a0 + (k / 8) * (Math.PI / 2))]);
        if (a) segs.push(arc(x, y, 0), arc(x + s, y + s, Math.PI));
        else segs.push(arc(x + s, y, Math.PI / 2), arc(x, y + s, -Math.PI / 2));
      } else if (p.patternSet === 'orthogonal') {
        const m = s / 2;
        segs.push(a ? [[x + m, y + lo], [x + m, y + m], [x + hi, y + m]] : [[x + lo, y + m], [x + m, y + m], [x + m, y + hi]]);
      } else {
        segs.push(a ? [[x + lo, y + lo], [x + hi, y + lo], [x + lo, y + hi], [x + lo, y + lo]] : [[x + hi, y + hi], [x + lo, y + hi], [x + hi, y + lo], [x + hi, y + hi]]);
      }
    }
  // Sammenhengende diagonaler
  for (const cells of slashes.values()) {
    cells.sort((u, v) => u[1] - v[1]);
    let run = null;
    for (const [i, j, a] of cells) {
      const x = x0 + i * s;
      const y = y0 + j * s;
      const st = a ? [x, y] : [x + s, y];
      const en = a ? [x + s, y + s] : [x, y + s];
      if (run && run.j === j - 1) {
        run.pl[1] = en;
        run.j = j;
      } else {
        if (run) segs.push(run.pl);
        run = { pl: [st, en], j };
      }
    }
    if (run) segs.push(run.pl);
  }
  const out = [];
  for (const sg of segs) {
    const w = sg.map(toW);
    if (p.doubleStroke) {
      for (const o of [-p.doubleStrokeOffsetMm / 2, p.doubleStrokeOffsetMm / 2]) {
        const q = w.map((pt, k) => {
          const a = w[Math.max(0, k - 1)];
          const c = w[Math.min(w.length - 1, k + 1)];
          const dx = c[0] - a[0];
          const dy = c[1] - a[1];
          const l = Math.hypot(dx, dy) || 1;
          return [pt[0] - (dy / l) * o, pt[1] + (dx / l) * o];
        });
        out.push(...clipPolyline(q, b));
      }
    } else out.push(...clipPolyline(w, b));
  }
  if (p.borderFrame) out.push([[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y]]);
  return [{ layerIndex: 0, name: '10 PRINT', polylines: out }];
}
