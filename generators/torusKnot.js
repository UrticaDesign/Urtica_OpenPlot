// generators/torusKnot.js
// Matematiske knuter: torusknuter (p, q) og noen kjente knuter (kløverblad, åttetallsknute,
// Lissajous-knute), tegnet ovenfra med luke der tråden går under, eller som et rør.

import { tubeStrands } from '../core/tube.js';

export const meta = {
  id: 'torusKnot',
  name: 'Matematiske knuter',
  category: 'Matematikk',
  seedless: true,
  params: [
    { key: 'knot', label: 'Knute', type: 'select', options: ['torus', 'figure8', 'lissajous'], labels: { torus: 'Torusknute (p, q)', figure8: 'Åttetallsknute', lissajous: 'Lissajous-knute' }, default: 'torus' },
    { key: 'p', label: 'p (runder rundt hullet)', type: 'range', min: 1, max: 15, step: 1, default: 3, showIf: { knot: 'torus' } },
    { key: 'q', label: 'q (runder gjennom hullet)', type: 'range', min: 1, max: 15, step: 1, default: 7, showIf: { knot: 'torus' } },
    { key: 'innerRatio', label: 'Hullets størrelse', type: 'range', min: 0.1, max: 0.9, step: 0.01, default: 0.45, showIf: { knot: 'torus' } },
    { key: 'lx', label: 'Frekvens x', type: 'range', min: 1, max: 9, step: 1, default: 3, showIf: { knot: 'lissajous' } },
    { key: 'ly', label: 'Frekvens y', type: 'range', min: 1, max: 9, step: 1, default: 2, showIf: { knot: 'lissajous' } },
    { key: 'lz', label: 'Frekvens z', type: 'range', min: 1, max: 9, step: 1, default: 7, showIf: { knot: 'lissajous' } },
    { key: 'style', label: 'Tegnes som', type: 'select', options: ['gaps', 'tube', 'line'], labels: { gaps: 'Linje med luke under kryss', tube: 'Rør (to kanter) med over og under', line: 'Bare linjen' }, default: 'gaps' },
    { key: 'gapMm', label: 'Luke / rørbredde (mm)', type: 'range', min: 0.5, max: 12, step: 0.1, default: 3, showIf: { style: ['gaps', 'tube'] } },
    { key: 'airMm', label: 'Luft rundt kryssene (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.6, showIf: { style: 'tube' } },
    { key: 'tubeLines', label: 'Linjer i røret', type: 'range', min: 2, max: 9, step: 1, default: 2, showIf: { style: 'tube' } },
    { key: 'sizePct', label: 'Størrelse (%)', type: 'range', min: 10, max: 100, step: 1, default: 88 },
  ],
};

const TAU = Math.PI * 2;

export function generate({ boundsMm: b, params: p }) {
  const N = 2400;
  const pts3 = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * TAU;
    pts3.push(knotPoint(p, t));
  }
  // Skaler til tegneområdet (projeksjon ovenfra: x, y; z avgjør over/under)
  let m = 1e-9;
  for (const [x, y] of pts3) m = Math.max(m, Math.abs(x), Math.abs(y));
  const R = (Math.min(b.w, b.h) / 2) * ((p.sizePct ?? 88) / 100);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const P = pts3.map(([x, y, z]) => [cx + (x / m) * R, cy + (y / m) * R, z]);
  P.push(P[0]);
  const style = p.style || 'gaps';
  if (style === 'line') return [{ layerIndex: 0, name: 'Knute', polylines: [P.map(([x, y]) => [x, y])] }];
  // Over og under: kryssene finnes geometrisk, og strekene klippes mot kanten av den som går over
  const closed = P.slice(0, -1);
  if (style === 'gaps') return [{ layerIndex: 0, name: 'Knute', polylines: tubeStrands([closed], { width: 0, lines: 1, gap: p.gapMm ?? 3 }) }];
  const polylines = tubeStrands([closed], { width: p.gapMm ?? 3, lines: Math.max(2, Math.round(p.tubeLines ?? 2)), gap: p.airMm ?? 0.6 });
  return [{ layerIndex: 0, name: 'Knute', polylines }];
}

function knotPoint(p, t) {
  if (p.knot === 'figure8') {
    return [(2 + Math.cos(2 * t)) * Math.cos(3 * t), (2 + Math.cos(2 * t)) * Math.sin(3 * t), Math.sin(4 * t)];
  }
  if (p.knot === 'lissajous') {
    return [Math.cos((p.lx ?? 3) * t + 0.7), Math.cos((p.ly ?? 2) * t + 0.2), Math.cos((p.lz ?? 7) * t)];
  }
  const P = Math.round(p.p ?? 3), Q = Math.round(p.q ?? 7);
  const r = p.innerRatio ?? 0.45;
  const rr = 1 + r * Math.cos(Q * t);
  return [rr * Math.cos(P * t), rr * Math.sin(P * t), r * Math.sin(Q * t)];
}
