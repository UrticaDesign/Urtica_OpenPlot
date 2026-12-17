// generators/spirograph.js
// Spirograf (Kategori 3 #2): hypotrokoider, epitrokoider og rosekurver (rhodonea) som lange,
// sammenhengende linjer. Flere kopier med økende pennavstand og fase kan legges på egne lag.

import { fitToBounds, TAU, DEG } from '../core/machine.js';

export const meta = {
  id: 'spirograph',
  name: 'Rosetter og rosekurver (hypotrokoider)',
  category: 'Geometri og matte',
  seedless: (p) => p.sizing !== 'harmonic', // seed brukes bare av «Harmonisk tilfeldig»
  params: [
    { key: 'sizing', label: 'Innstilling', type: 'select', options: ['free', 'spacing', 'harmonic'], labels: { free: 'Fritt (R, r og d)', spacing: 'Linjeavstand og antall runder', harmonic: 'Harmonisk tilfeldig (ny for hver seed)' }, default: 'free' },
    { key: 'lineSpacingMm', label: 'Avstand mellom linjene (mm, omtrent)', type: 'range', min: 0.3, max: 15, step: 0.1, default: 2.5, showIf: { sizing: 'spacing' } },
    { key: 'fullness', label: 'Fylde (lite hjul = smal ring, stort hjul = fylt rosett)', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: 0.45, showIf: { sizing: 'spacing' } },
    { key: 'penRatio', label: 'Pennens plass på hjulet (d / r)', type: 'range', min: 0.05, max: 1.6, step: 0.01, default: 0.85, showIf: { sizing: 'spacing' } },
    { key: 'openCenterPct', label: 'Åpne opp midten (% av radius)', type: 'range', min: 0, max: 90, step: 1, default: 0, showIf: { mode: ['hypotrochoid', 'epitrochoid'] } },
    { key: 'mode', label: 'Kurve', type: 'select', options: ['hypotrochoid', 'epitrochoid', 'rhodonea'], labels: { hypotrochoid: 'Hypotrokoide (hjul inni)', epitrochoid: 'Epitrokoide (hjul utenpå)', rhodonea: 'Rosekurve' }, default: 'hypotrochoid' },
    { key: 'outerRadiusR', label: 'Stor radius R', type: 'range', min: 10, max: 120, step: 1, default: 96, showIf: (q) => !q.sizing || q.sizing === 'free' || q.mode === 'rhodonea' },
    { key: 'innerRadiusr', label: 'Liten radius r (rose: teller)', type: 'range', min: 2, max: 80, step: 1, default: 35, showIf: (q) => !q.sizing || q.sizing === 'free' || q.mode === 'rhodonea' },
    { key: 'penOffsetD', label: 'Pennavstand d (rose: nevner)', type: 'range', min: 1, max: 100, step: 0.5, default: 50, showIf: (q) => !q.sizing || q.sizing === 'free' || q.mode === 'rhodonea' },
    { key: 'autoClose', label: 'Lukk kurven automatisk', type: 'checkbox', default: true, showIf: (q) => !q.sizing || q.sizing === 'free' },
    { key: 'rotations', label: 'Runder (når ikke automatisk)', type: 'range', min: 1, max: 150, step: 1, default: 35, showIf: { autoClose: false } },
    { key: 'resolutionPerTurn', label: 'Punkter per runde', type: 'range', min: 36, max: 720, step: 6, default: 240 },
    { key: 'damping', label: 'Demping', type: 'range', min: 0, max: 0.02, step: 0.0002, default: 0 },
    { key: 'rotationOffsetDeg', label: 'Rotasjon (°)', type: 'range', min: 0, max: 360, step: 1, default: 0 },
    { key: 'layerCopies', label: 'Kopier (egne lag)', type: 'range', min: 1, max: 5, step: 1, default: 1 },
    { key: 'dStepPerLayer', label: 'Endring i d per kopi', type: 'range', min: 0, max: 15, step: 0.5, default: 6, showIf: (p) => p.layerCopies > 1 },
    { key: 'phaseShiftPerCopyDeg', label: 'Fase per kopi (°)', type: 'range', min: 0, max: 90, step: 1, default: 0, showIf: (p) => p.layerCopies > 1 },
  ],
};

const gcd = (a, b) => (b < 0.5 ? Math.round(a) : gcd(b, a % b));

// Pennavstand som gir et åpent midtparti: indre radius = andel · ytre radius
function openD(mode, R, r, pct) {
  const o = Math.max(0, Math.min(0.95, pct / 100));
  const base = mode === 'epitrochoid' ? R + r : R - r;
  return (Math.abs(base) * (1 - o)) / (1 + o);
}

export function generate({ boundsMm: b, params: p0, rng }) {
  const p = { ...p0 };
  // Linjeavstand: antall blader velges slik at nabolinjene ytterst ligger omtrent så langt fra hverandre
  if (p.mode !== 'rhodonea' && (p.sizing === 'spacing' || p.sizing === 'harmonic')) {
    let q, lobes, ratio;
    if (p.sizing === 'harmonic' && rng) {
      lobes = rng.pick([9, 11, 12, 13, 15, 17, 19, 21, 24, 29, 31, 36, 42, 48, 60, 72, 96]);
      q = Math.max(1, Math.round(lobes * rng.range(0.15, 0.85)));
      ratio = rng.range(0.4, 1.3);
      if (p0.openCenterPct === 0 && rng.random() < 0.6) p.openCenterPct = Math.round(rng.range(8, 45));
    } else {
      const Rout = (Math.min(b.w, b.h) / 2) * 0.96;
      // Et stort hjul legger flere strøk oppå hverandre, så antall blader justeres for fylden
      lobes = Math.max(3, Math.round((2 * Math.PI * Rout) / Math.max(0.3, p.lineSpacingMm ?? 2.5) / (1 + 3 * (p.fullness ?? 0.45))));
      q = Math.max(1, Math.min(lobes - 1, Math.round(lobes * (p.fullness ?? 0.45))));
      ratio = p.penRatio ?? 0.85;
    }
    while (gcd(lobes, q) !== 1) q = q > 1 ? q - 1 : q, lobes += q === 1 ? 1 : 0;
    // hypotrokoide: R/r = blader/runder; epitrokoide likeså
    p.innerRadiusr = 10 * q;
    p.outerRadiusR = 10 * lobes;
    p.penOffsetD = p.innerRadiusr * ratio;
    p.autoClose = true;
  }
  if (p.mode !== 'rhodonea' && p.openCenterPct > 0) p.penOffsetD = openD(p.mode, p.outerRadiusR, p.innerRadiusr, p.openCenterPct);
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
    turns = Math.min(p.sizing === 'free' || !p.sizing ? 150 : 400, turns);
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
