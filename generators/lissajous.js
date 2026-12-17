// generators/lissajous.js
// Lissajous-kurver og -bånd (Kategori 3 #3): x = sin(fx·t + fase), y = sin(fy·t), med valgfri
// demping, avstemming og N kurver med økende fase som gir et tredimensjonalt bånd.

import { fitToBounds, TAU, DEG } from '../core/machine.js';

export const meta = {
  id: 'lissajous',
  name: 'Lissajous-kurver',
  category: 'Geometri og matte',
  seedless: true,
  params: [
    { key: 'freqX', label: 'Frekvens x', type: 'range', min: 1, max: 20, step: 1, default: 3 },
    { key: 'freqY', label: 'Frekvens y', type: 'range', min: 1, max: 20, step: 1, default: 4 },
    { key: 'freqDetune', label: 'Avstemming', type: 'range', min: 0, max: 0.05, step: 0.0005, default: 0 },
    { key: 'phaseDeg', label: 'Fase (°)', type: 'range', min: 0, max: 360, step: 1, default: 90 },
    { key: 'ampXRatio', label: 'Bredde', type: 'range', min: 0.2, max: 1, step: 0.01, default: 1 },
    { key: 'ampYRatio', label: 'Høyde', type: 'range', min: 0.2, max: 1, step: 0.01, default: 1 },
    { key: 'damping', label: 'Demping', type: 'range', min: 0, max: 0.015, step: 0.0001, default: 0 },
    { key: 'cycles', label: 'Runder', type: 'range', min: 1, max: 40, step: 1, default: 1 },
    { key: 'resolution', label: 'Punkter per runde', type: 'range', min: 200, max: 5000, step: 50, default: 1500 },
    { key: 'ribbonLines', label: 'Linjer i båndet', type: 'range', min: 1, max: 40, step: 1, default: 18 },
    { key: 'phaseStepDeg', label: 'Faseøkning per linje (°)', type: 'range', min: 0.25, max: 15, step: 0.25, default: 2.5, showIf: (p) => p.ribbonLines > 1 },
    { key: 'amplitudeStepMm', label: 'Krymping per linje (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0.4, showIf: (p) => p.ribbonLines > 1 },
    { key: 'rotationDeg', label: 'Rotasjon (°)', type: 'range', min: 0, max: 360, step: 1, default: 0 },
    { key: 'separateLayers', label: 'Fordel linjene på flere lag', type: 'checkbox', default: false },
  ],
};

export function generate({ boundsMm: b, params: p, layerCount = 1 }) {
  const A = Math.min(b.w, b.h) / 2;
  const curves = [];
  const n = Math.round(p.ribbonLines);
  for (let k = 0; k < n; k++) {
    const ax = Math.max(1, A * p.ampXRatio - k * p.amplitudeStepMm);
    const ay = Math.max(1, A * p.ampYRatio - k * p.amplitudeStepMm);
    const ph = (p.phaseDeg + k * p.phaseStepDeg) * DEG;
    const N = Math.round(p.resolution * p.cycles);
    const pl = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * p.cycles * TAU;
      const d = Math.exp(-p.damping * t);
      const x = ax * d * Math.sin(p.freqX * (1 + p.freqDetune) * t + ph);
      const y = ay * d * Math.sin(p.freqY * t);
      const r = p.rotationDeg * DEG;
      pl.push([x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]);
    }
    curves.push(pl);
  }
  const fitted = fitToBounds(curves, b, 0.96);
  const L = p.separateLayers ? Math.max(2, Math.min(4, layerCount > 1 ? layerCount : 3)) : 1;
  return Array.from({ length: L }, (_, i) => ({ layerIndex: i, name: L > 1 ? `Bånd ${i + 1}` : 'Lissajous', polylines: fitted.filter((_, k) => k % L === i) })).filter((l) => l.polylines.length);
}
