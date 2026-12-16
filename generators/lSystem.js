// generators/lSystem.js
// L-systemer (Kategori 6 #3): strengomskriving og skilpaddegrafikk med ferdige oppsett (bregne,
// busk, plante, Koch-snøflak, Gosper, Sierpinski, drage, Hilbert) eller egne regler. Skaleres
// automatisk til arket. Dybden kan legges på hvert sitt lag.

import { expand, turtle } from '../core/lsystem.js';
import { fitToBounds } from '../core/machine.js';

const PRESETS = {
  fern: { axiom: 'X', rules: 'X=F+[[X]-X]-F[-FX]+X\nF=FF', angle: 25, iterations: 6, start: -80, decay: 1 },
  bush: { axiom: 'F', rules: 'F=FF+[+F-F-F]-[-F+F+F]', angle: 22.5, iterations: 4, start: -90, decay: 1 },
  plant: { axiom: 'X', rules: 'X=F[+X][-X]FX\nF=FF', angle: 25.7, iterations: 6, start: -90, decay: 1 },
  koch: { axiom: 'F--F--F', rules: 'F=F+F--F+F', angle: 60, iterations: 4, start: 0, decay: 1 },
  gosper: { axiom: 'A', rules: 'A=A-B--B+A++AA+B-\nB=+A-BB--B-A++A+B', angle: 60, iterations: 4, start: 0, decay: 1 },
  sierpinski: { axiom: 'A', rules: 'A=B-A-B\nB=A+B+A', angle: 60, iterations: 7, start: 0, decay: 1 },
  dragon: { axiom: 'FX', rules: 'X=X+YF+\nY=-FX-Y', angle: 90, iterations: 12, start: 0, decay: 1 },
  hilbert: { axiom: 'A', rules: 'A=+BF-AFA-FB+\nB=-AF+BFB+FA-', angle: 90, iterations: 5, start: 0, decay: 1 },
};
const PLANTS = ['fern', 'bush', 'plant'];
const presets = Object.fromEntries(Object.entries(PRESETS).map(([k, v]) => [k, { customAxiom: v.axiom, customRules: v.rules, angleDeg: v.angle, iterations: v.iterations, startAngleDeg: v.start, randomAngleJitterDeg: PLANTS.includes(k) ? 3 : 0, lengthJitterRatio: PLANTS.includes(k) ? 0.05 : 0 }]));

export const meta = {
  id: 'lSystem',
  name: 'L-systemer (planter og fraktaler)',
  category: 'Organisk vekst',
  presets,
  params: [
    { key: 'preset', label: 'Oppsett', type: 'select', options: Object.keys(PRESETS), labels: { fern: 'Bregne', bush: 'Busk', plant: 'Plante', koch: 'Koch-snøflak', gosper: 'Gosper-kurve', sierpinski: 'Sierpinski-pilspiss', dragon: 'Drage', hilbert: 'Hilbert' }, default: 'fern', preset: true },
    { key: 'customAxiom', label: 'Aksiom', type: 'text', default: PRESETS.fern.axiom },
    { key: 'customRules', label: 'Regler (én per linje, X=...)', type: 'text', default: PRESETS.fern.rules },
    { key: 'iterations', label: 'Iterasjoner', type: 'range', min: 1, max: 14, step: 1, default: 6 },
    { key: 'angleDeg', label: 'Vinkel (°)', type: 'range', min: 5, max: 120, step: 0.1, default: 25 },
    { key: 'randomAngleJitterDeg', label: 'Tilfeldig vinkelvariasjon (°)', type: 'range', min: 0, max: 15, step: 0.25, default: 3 },
    { key: 'lengthJitterRatio', label: 'Tilfeldig lengdevariasjon', type: 'range', min: 0, max: 0.3, step: 0.01, default: 0.05 },
    { key: 'stepLengthDecay', label: 'Kortere greiner for hver forgrening', type: 'range', min: 0.5, max: 1, step: 0.01, default: 1 },
    { key: 'startAngleDeg', label: 'Startretning (°, -90 = opp)', type: 'range', min: -180, max: 180, step: 1, default: -80 },
    { key: 'leafStyle', label: 'Blader i greinendene', type: 'select', options: ['none', 'circle', 'diamond'], labels: { none: 'Ingen', circle: 'Sirkler', diamond: 'Ruter' }, default: 'none' },
    { key: 'layerByDepth', label: 'Forgreningsnivå på egne lag', type: 'checkbox', default: false },
  ],
};

function parseRules(text) {
  const rules = {};
  for (const line of String(text || '').split(/[\n;,]+/)) {
    const m = /^\s*(\S)\s*(?:=|->|→)\s*(.*)$/.exec(line);
    if (m) rules[m[1]] = m[2].replace(/\s+/g, '');
  }
  return rules;
}

export function generate({ boundsMm: b, params: p, rng }) {
  const rules = parseRules(p.customRules);
  const axiom = String(p.customAxiom || 'F').replace(/\s+/g, '') || 'F';
  const str = expand(axiom, rules, Math.round(p.iterations), 300000);
  const { lines, leaves } = turtle(str, {
    angleDeg: p.angleDeg,
    startAngleDeg: p.startAngleDeg,
    step: 1,
    decay: p.stepLengthDecay,
    angleJitterDeg: p.randomAngleJitterDeg,
    lengthJitter: p.lengthJitterRatio,
    rng,
    draw: 'FGAB',
  });
  if (!lines.length) return [];
  const leafPls = [];
  if (p.leafStyle !== 'none') {
    for (const [x, y] of leaves) {
      const s = 0.6;
      leafPls.push(p.leafStyle === 'circle' ? Array.from({ length: 9 }, (_, k) => [x + s * Math.cos((k / 8) * 2 * Math.PI), y + s * Math.sin((k / 8) * 2 * Math.PI)]) : [[x, y - s], [x + s, y], [x, y + s], [x - s, y], [x, y - s]]);
    }
  }
  // Skaler streker og blader sammen (blader i enhetsstørrelse skaleres med)
  const all = [...lines.map((l) => l.pts), ...leafPls];
  const fitted = fitToBounds(all, b, 0.95);
  const L = lines.length;
  const layersOut = [[], [], [], []];
  lines.forEach((l, i) => layersOut[p.layerByDepth ? Math.min(3, l.depth) : 0].push(fitted[i]));
  const leafLayer = fitted.slice(L);
  const out = layersOut.map((pls, i) => ({ layerIndex: i, name: p.layerByDepth ? `Nivå ${i + 1}` : 'Linjer', polylines: pls })).filter((l) => l.polylines.length);
  if (leafLayer.length) out.push({ layerIndex: 4, name: 'Blader', polylines: leafLayer });
  return out;
}
