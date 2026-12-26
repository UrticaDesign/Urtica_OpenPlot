// core/overlap.js
// Når noe på tegningen går foran noe annet: felles valg, og hvor mye av en form som synes. DOM-fri.

import { length } from './polyline.js';
import { cutAway } from './woodDetails.js';

/**
 * Valgene i panelet. min: hvor mye av en form som må synes for at den tegnes (%). shown: når valgene vises.
 */
export const overlapFields = ({ shown, min }) => [
  {
    key: 'overlap', label: 'Når noe går foran noe annet', type: 'select', options: ['clean', 'hide', 'gap', 'show'],
    labels: { clean: 'Det som er bak, skjules, også smale rester', hide: 'Det som er bak, skjules, men alle rester vises', gap: 'Som over, med luft rundt det som er foran', show: 'Alt vises, linjene krysser hverandre' },
    default: 'clean', showIf: shown,
  },
  { key: 'overlapMinPct', label: 'Skjul det som er bak, når mindre enn dette synes (%)', type: 'range', min: 5, max: 100, step: 1, default: min, showIf: (p) => shown(p) && p.overlap === 'clean', help: '100 % skjuler alt som er delvis dekket, så bare det fremste vises.' },
  { key: 'overlapGapMm', label: 'Luft rundt det som er foran (mm)', type: 'range', min: 0.2, max: 6, step: 0.1, default: 1.2, showIf: (p) => shown(p) && p.overlap === 'gap' },
];

/** Hvor mye av omrisset til en lukket form som synes bak covers [{ ring }], fra 0 til 1. */
export function visibleShare(ring, covers) {
  if (!covers.length) return 1;
  return cutAway([ring], covers).reduce((s, pl) => s + length(pl), 0) / Math.max(1e-9, length(ring));
}

/** Skal en form bak covers tas helt bort? */
export const tooHidden = (p, ring, covers) => p.overlap === 'clean' && visibleShare(ring, covers) < p.overlapMinPct / 100 - 1e-6;

/** Det en form dekker: ingenting, formen selv, eller formen med luft rundt. */
export function coverOf(p, ring) {
  if (p.overlap === 'show') return [];
  return [{ ring: p.overlap === 'gap' ? widen(ring, p.overlapGapMm) : ring }];
}

/** En lukket form der hvert punkt er flyttet mm utover, vinkelrett på omrisset. */
export function widen(ring, mm) {
  const pts = ring.slice(0, -1).filter((q, i, all) => i === 0 || Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) > 1e-6);
  const n = pts.length;
  const area = pts.reduce((s, [x, y], i) => s + x * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * y, 0);
  const way = area > 0 ? 1 : -1;
  const out = pts.map(([x, y], i) => {
    const [a, b] = [pts[(i + n - 1) % n], pts[(i + 1) % n]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy) || 1;
    return [x + (dy / l) * mm * way, y - (dx / l) * mm * way];
  });
  return [...out, out[0]];
}
