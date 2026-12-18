// core/symmetry.js
// Symmetri for alle algoritmer: speiling (venstre/høyre, opp/ned, begge) og rotasjonssymmetri
// (2- til 12-tallig), med eller uten speiling i hver sektor (kalejdoskop).
// Én sektor av tegningen beholdes og kopieres rundt midten. DOM-fri.

import { clipToConvex } from './mapGeometry.js';

export const SYMMETRY_MODES = ['none', 'mirror-x', 'mirror-y', 'mirror-xy', 'rotate', 'kaleido'];
export const SYMMETRY_LABELS = {
  none: 'Av',
  'mirror-x': 'Speilet: venstre = høyre',
  'mirror-y': 'Speilet: topp = bunn',
  'mirror-xy': 'Speilet begge veier (fire deler)',
  rotate: 'Rotasjonssymmetri (som en propell)',
  kaleido: 'Kalejdoskop (rotasjon og speiling)',
};

const rot = (pl, cx, cy, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return pl.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};
// Speiling om linjen gjennom (cx, cy) med vinkel a
const mirror = (pl, cx, cy, a) => {
  const c = Math.cos(2 * a), s = Math.sin(2 * a);
  return pl.map(([x, y]) => {
    const dx = x - cx, dy = y - cy;
    return [cx + dx * c + dy * s, cy + dx * s - dy * c];
  });
};

/** Gjør polylinjene symmetriske rundt midten av b. */
export function symmetrize(polylines, b, g) {
  const mode = g.symMode || 'none';
  if (mode === 'none' || !polylines.length) return polylines;
  const cx = b.x + b.w / 2 + ((g.symOffsetXPct ?? 0) / 100) * b.w;
  const cy = b.y + b.h / 2 + ((g.symOffsetYPct ?? 0) / 100) * b.h;
  const R = Math.hypot(b.w, b.h) * 2;
  const out = [];
  if (mode === 'mirror-x' || mode === 'mirror-y' || mode === 'mirror-xy') {
    const left = [[cx - R, cy - R], [cx, cy - R], [cx, cy + R], [cx - R, cy + R]];
    const top = [[cx - R, cy - R], [cx + R, cy - R], [cx + R, cy], [cx - R, cy]];
    const tl = [[cx - R, cy - R], [cx, cy - R], [cx, cy], [cx - R, cy]];
    const keep = clipToConvex(polylines, mode === 'mirror-x' ? left : mode === 'mirror-y' ? top : tl);
    for (const pl of keep) {
      out.push(pl);
      if (mode !== 'mirror-y') out.push(pl.map(([x, y]) => [2 * cx - x, y]));
      if (mode !== 'mirror-x') out.push(pl.map(([x, y]) => [x, 2 * cy - y]));
      if (mode === 'mirror-xy') out.push(pl.map(([x, y]) => [2 * cx - x, 2 * cy - y]));
    }
    return out;
  }
  const n = Math.max(2, Math.min(24, Math.round(g.symFolds ?? 6)));
  const kal = mode === 'kaleido';
  const span = (Math.PI * 2) / n / (kal ? 2 : 1);
  const a0 = -Math.PI / 2 + ((g.symAngleDeg ?? 0) * Math.PI) / 180;
  // Sektoren som beholdes: en kile fra midten (konveks fordi vinkelen er høyst 180°)
  const wedge = [[cx, cy]];
  const steps = Math.max(1, Math.ceil(span / (Math.PI / 4)));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (span * i) / steps;
    wedge.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
  }
  const keep = clipToConvex(polylines, wedge);
  for (let k = 0; k < n; k++) {
    const a = (k * Math.PI * 2) / n;
    for (const pl of keep) {
      out.push(rot(pl, cx, cy, a));
      if (kal) out.push(rot(mirror(pl, cx, cy, a0 + span), cx, cy, a));
    }
  }
  return out;
}

/** Gjelder for lagene som er valgt («Gjelder for» som strekeffektene). */
export function applySymmetry(layers, b, g) {
  if (!g.symMode || g.symMode === 'none') return layers;
  return layers.map((l) => ({ ...l, polylines: symmetrize(l.polylines, b, g) }));
}
