// generators/spirograph.js
// Spirograf (Kategori 3 #2): hypotrokoider, epitrokoider og rosekurver (rhodonea) som lange,
// sammenhengende linjer. Flere kopier med økende pennavstand og fase kan legges på egne lag.

import { fitToBounds, TAU, DEG } from '../core/machine.js';

export const meta = {
  id: 'spirograph',
  name: 'Rosetter og rosekurver (hypotrokoider)',
  category: 'Geometri og matte',
  seedless: true,
  params: [
    { key: 'mode', label: 'Kurve', type: 'select', options: ['hypotrochoid', 'epitrochoid', 'rhodonea'], labels: { hypotrochoid: 'Hypotrokoide (hjul inni)', epitrochoid: 'Epitrokoide (hjul utenpå)', rhodonea: 'Rosekurve' }, default: 'hypotrochoid' },
    { key: 'outerRadiusR', label: 'Stor radius R', type: 'range', min: 10, max: 120, step: 1, default: 96 },
    { key: 'innerRadiusr', label: 'Liten radius r (rose: teller)', type: 'range', min: 2, max: 80, step: 1, default: 35 },
    { key: 'penOffsetD', label: 'Pennavstand d (rose: nevner)', type: 'range', min: 1, max: 100, step: 0.5, default: 50 },
    { key: 'autoClose', label: 'Lukk kurven automatisk', type: 'checkbox', default: true },
    { key: 'rotations', label: 'Runder (når ikke automatisk)', type: 'range', min: 1, max: 150, step: 1, default: 35, showIf: { autoClose: false } },
    { key: 'resolutionPerTurn', label: 'Punkter per runde', type: 'range', min: 36, max: 720, step: 6, default: 240 },
    { key: 'damping', label: 'Demping', type: 'range', min: 0, max: 0.02, step: 0.0002, default: 0 },
    { key: 'rotationOffsetDeg', label: 'Rotasjon (°)', type: 'range', min: 0, max: 360, step: 1, default: 0 },
    { key: 'layerCopies', label: 'Kopier (egne lag)', type: 'range', min: 1, max: 5, step: 1, default: 1 },
    { key: 'dStepPerLayer', label: 'Endring i d per kopi', type: 'range', min: 0, max: 15, step: 0.5, default: 6, showIf: (p) => p.layerCopies > 1 },
    { key: 'phaseShiftPerCopyDeg', label: 'Fase per kopi (°)', type: 'range', min: 0, max: 90, step: 1, default: 0, showIf: (p) => p.layerCopies > 1 },
  ],
};

const gcd = (a, b) => (b < 0.5 ? a : gcd(b, a % b));

export function generate({ boundsMm: b, params: p }) {
  const R = p.outerRadiusR;
  const r = p.innerRadiusr;
  let turns = p.rotations;
  if (p.autoClose) {
    if (p.mode === 'rhodonea') {
      const n = Math.round(r);
      const d = Math.max(1, Math.round(p.penOffsetD));
      const g = gcd(n, d);
      const dd = d / g;
      const nn = n / g;
      turns = (nn % 2 === 1 && dd % 2 === 1 ? 1 : 2) * dd;
    } else {
      const Ri = Math.round(R);
      const ri = Math.round(r);
      turns = ri / gcd(Ri, ri);
    }
    turns = Math.min(150, turns);
  }
  const N = Math.max(50, Math.round(turns * p.resolutionPerTurn));
  const copies = [];
  for (let c = 0; c < Math.round(p.layerCopies); c++) {
    const d = p.penOffsetD + c * p.dStepPerLayer;
    const ph = (p.rotationOffsetDeg + c * p.phaseShiftPerCopyDeg) * DEG;
    const pl = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * turns * TAU;
      const damp = Math.exp(-p.damping * t);
      let x;
      let y;
      if (p.mode === 'hypotrochoid') {
        x = (R - r) * Math.cos(t) + d * damp * Math.cos(((R - r) / r) * t);
        y = (R - r) * Math.sin(t) - d * damp * Math.sin(((R - r) / r) * t);
      } else if (p.mode === 'epitrochoid') {
        x = (R + r) * Math.cos(t) - d * damp * Math.cos(((R + r) / r) * t);
        y = (R + r) * Math.sin(t) - d * damp * Math.sin(((R + r) / r) * t);
      } else {
        const k = Math.round(r) / Math.max(1, Math.round(p.penOffsetD + c * p.dStepPerLayer));
        const rr = R * damp * Math.cos(k * t);
        x = rr * Math.cos(t);
        y = rr * Math.sin(t);
      }
      pl.push([x * Math.cos(ph) - y * Math.sin(ph), x * Math.sin(ph) + y * Math.cos(ph)]);
    }
    copies.push(pl);
  }
  const fitted = fitToBounds(copies, b, 0.96);
  return fitted.map((pl, i) => ({ layerIndex: i, name: copies.length > 1 ? `Kopi ${i + 1}` : 'Rosett', polylines: [pl] }));
}
