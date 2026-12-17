// generators/spaceFilling.js
// Romfyllende kurver (Kategori 4 #3): Hilbert, Peano, Moore, Gosper, drage og Sierpinski som én
// sammenhengende linje, skalert til arket, med valgfri avrunding, støyforskyvning og deling i lag.

import { expand, turtle } from '../core/lsystem.js';
import { fitToBounds, splitIntoLayers } from '../core/machine.js';
import { chaikin } from '../core/polyline.js';

const CURVES = {
  hilbert: { axiom: 'A', rules: { A: '+BF-AFA-FB+', B: '-AF+BFB+FA-' }, angle: 90, max: 8 },
  moore: { axiom: 'LFL+F+LFL', rules: { L: '-RF+LFL+FR-', R: '+LF-RFR-FL+' }, angle: 90, max: 7 },
  peano: { axiom: 'X', rules: { X: 'XFYFX+F+YFXFY-F-XFYFX', Y: 'YFXFY-F-XFYFX+F+YFXFY' }, angle: 90, max: 5 },
  gosper: { axiom: 'A', rules: { A: 'A-B--B+A++AA+B-', B: '+A-BB--B-A++A+B' }, angle: 60, max: 5, draw: 'AB' },
  dragon: { axiom: 'FX', rules: { X: 'X+YF+', Y: '-FX-Y' }, angle: 90, max: 16 },
  sierpinski: { axiom: 'A', rules: { A: 'B-A-B', B: 'A+B+A' }, angle: 60, max: 9, draw: 'AB' },
};

export const meta = {
  id: 'spaceFilling',
  name: 'Fraktalkurver (Hilbert, Peano, Gosper …)',
  category: 'Organisk og fraktal',
  seedless: true, // seed påvirker bare skjelving og støy
  params: [
    { key: 'curveType', label: 'Kurve', type: 'select', options: Object.keys(CURVES), labels: { hilbert: 'Hilbert', moore: 'Moore', peano: 'Peano', gosper: 'Gosper', dragon: 'Drage', sierpinski: 'Sierpinski-pilspiss' }, default: 'hilbert' },
    { key: 'order', label: 'Orden (dybde)', type: 'range', min: 1, max: 16, step: 1, default: 5 },
    { key: 'cornerRounding', label: 'Avrunding av hjørner', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { key: 'jitterMm', label: 'Tilfeldig skjelving (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: 0 },
    { key: 'noiseDisplaceMm', label: 'Støyforskyvning (mm)', type: 'range', min: 0, max: 8, step: 0.1, default: 0 },
    { key: 'noiseScale', label: 'Støyskala', type: 'range', min: 0.005, max: 0.08, step: 0.001, default: 0.02, showIf: (p) => p.noiseDisplaceMm > 0 },
    { key: 'scaleRatio', label: 'Størrelse', type: 'range', min: 0.5, max: 1, step: 0.01, default: 0.96 },
    { key: 'rotationDeg', label: 'Rotasjon (°)', type: 'range', min: 0, max: 360, step: 1, default: 0 },
    { key: 'splitIntoLayers', label: 'Del i pennelag langs kurven', type: 'range', min: 1, max: 4, step: 1, default: 1 },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const c = CURVES[p.curveType];
  const n = Math.max(1, Math.min(c.max, Math.round(p.order)));
  const str = expand(c.axiom, c.rules, n, 400000);
  const { lines } = turtle(str, { angleDeg: c.angle, startAngleDeg: 0, step: 1, draw: c.draw || 'F' });
  let pl = lines.flatMap((l, i) => (i === 0 ? l.pts : l.pts.slice(1)));
  const r = (p.rotationDeg * Math.PI) / 180;
  pl = pl.map(([x, y]) => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]);
  [pl] = fitToBounds([pl], b, p.scaleRatio);
  if (p.cornerRounding > 0) pl = chaikin(pl, Math.round(p.cornerRounding));
  if (p.jitterMm > 0 || p.noiseDisplaceMm > 0) {
    pl = pl.map(([x, y]) => [
      x + rng.range(-p.jitterMm, p.jitterMm) + p.noiseDisplaceMm * noise.simplex2(x * p.noiseScale, y * p.noiseScale),
      y + rng.range(-p.jitterMm, p.jitterMm) + p.noiseDisplaceMm * noise.simplex2(x * p.noiseScale + 40, y * p.noiseScale - 9),
    ]);
  }
  return splitIntoLayers(pl, p.splitIntoLayers, 'Kurve');
}
