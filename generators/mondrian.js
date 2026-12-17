// generators/mondrian.js
// Rekursiv inndeling (Kategori 4 #2): arket deles rekursivt i rektangler (Mondrian), og hvert blad
// får ramme og fyll: skravering, kryss-skravering, nøstede rektangler, diagonaler eller en blanding.
// Delelinjene kan bøyes (bølger, uro, håndtegnet) med et felles forskyvningsfelt, så rutene fortsatt
// passer sammen, og hjørnene kan rundes. To fyll kan kombineres i samme rute.

import { hatchConvex, closed } from '../core/convex.js';
import { patternFill, EXTRA_FILLS, EXTRA_FILL_LABELS, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { roundRing } from '../core/shapes.js';

export const meta = {
  id: 'mondrian',
  name: 'Rekursiv inndeling (Mondrian)',
  category: 'Organisk og fraktal',
  params: [
    { key: 'maxDepth', label: 'Maks dybde', type: 'range', min: 1, max: 10, step: 1, default: 6 },
    { key: 'splitProbability', label: 'Sannsynlighet for deling', type: 'range', min: 0.3, max: 1, step: 0.01, default: 0.82 },
    { key: 'minSizeMm', label: 'Minste rute (mm)', type: 'range', min: 4, max: 60, step: 1, default: 14 },
    { key: 'splitRatioMin', label: 'Delingspunkt min', type: 'range', min: 0.15, max: 0.45, step: 0.01, default: 0.3 },
    { key: 'splitRatioMax', label: 'Delingspunkt maks', type: 'range', min: 0.55, max: 0.85, step: 0.01, default: 0.7 },
    { key: 'splitDirectionBias', label: 'Delingsretning', type: 'select', options: ['longest-side', 'random', 'alternating'], labels: { 'longest-side': 'Lengste side', random: 'Tilfeldig', alternating: 'Annenhver' }, default: 'longest-side' },
    { key: 'paddingMm', label: 'Luft mellom rutene (mm)', type: 'range', min: 0, max: 6, step: 0.1, default: 1 },
    { type: 'heading', label: 'Delelinjer' },
    { key: 'lineStyle', label: 'Delelinjene', type: 'select', options: ['straight', 'wavy', 'unruly', 'hand-drawn', 'wavy-unruly'], labels: { straight: 'Rette', wavy: 'Bølgete', unruly: 'Urolige (støy)', 'hand-drawn': 'Håndtegnet (skjelvende)', 'wavy-unruly': 'Bølgete og urolige' }, default: 'straight' },
    { key: 'waveAmpMm', label: 'Bølgehøyde (mm)', type: 'range', min: 0.2, max: 15, step: 0.1, default: 3, showIf: { lineStyle: ['wavy', 'wavy-unruly'] } },
    { key: 'waveLenMm', label: 'Bølgelengde (mm)', type: 'range', min: 5, max: 150, step: 1, default: 40, showIf: { lineStyle: ['wavy', 'wavy-unruly'] } },
    { key: 'unrulyMm', label: 'Uro (mm)', type: 'range', min: 0.2, max: 20, step: 0.1, default: 5, showIf: { lineStyle: ['unruly', 'wavy-unruly', 'hand-drawn'] } },
    { key: 'unrulyScale', label: 'Urostørrelse (små til store bukter)', type: 'range', min: 0.002, max: 0.08, step: 0.001, default: 0.015, showIf: { lineStyle: ['unruly', 'wavy-unruly', 'hand-drawn'] } },
    { key: 'straightOuterEdge', label: 'Hold yttersiden rett', type: 'checkbox', default: true, showIf: { lineStyle: '!straight' } },
    { key: 'cornerRadiusMm', label: 'Avrundede hjørner (mm)', type: 'range', min: 0, max: 20, step: 0.1, default: 0 },
    { key: 'drawBorders', label: 'Tegn rammer', type: 'checkbox', default: true },
    { key: 'fillMode', label: 'Fyll', type: 'select', options: ['none', 'hatch', 'cross-hatch', 'concentric-rects', 'diagonals', ...EXTRA_FILLS.filter((f) => f !== 'concentric'), 'mixed', 'mixed-all'], labels: { none: 'Ingen', hatch: 'Skravering', 'cross-hatch': 'Kryss-skravering', 'concentric-rects': 'Nøstede rektangler', diagonals: 'Diagonaler', ...EXTRA_FILL_LABELS, mixed: 'Blandet (skravering)', 'mixed-all': 'Blandet (alle mønstre)' }, default: 'mixed' },
    { key: 'emptyCellProbability', label: 'Andel tomme ruter', type: 'range', min: 0, max: 0.8, step: 0.01, default: 0.35, showIf: { fillMode: '!none' } },
    { key: 'hatchSpacingMinMm', label: 'Tettest skravering (mm)', type: 'range', min: 0.4, max: 2, step: 0.05, default: 0.8, showIf: { fillMode: '!none' } },
    { key: 'hatchSpacingMaxMm', label: 'Glissest skravering (mm)', type: 'range', min: 2, max: 8, step: 0.1, default: 3, showIf: { fillMode: '!none' } },
    { key: 'fillSpacingByDepth', label: 'Tettere fyll i små ruter', type: 'checkbox', default: false, showIf: { fillMode: '!none' } },
    { type: 'heading', label: 'Kombiner med et ekstra fyll' },
    { key: 'secondFill', label: 'Ekstra fyll oppå', type: 'select', options: ['none', ...FILL_PATTERNS, 'mixed'], labels: { none: 'Ingen', ...FILL_LABELS, mixed: 'Blandet' }, default: 'none' },
    { key: 'secondFillShare', label: 'Andel ruter med ekstra fyll', type: 'range', min: 0, max: 1, step: 0.01, default: 0.4, showIf: { secondFill: '!none' } },
    { key: 'secondFillOnEmpty', label: 'Ekstra fyll også i tomme ruter', type: 'checkbox', default: false, showIf: { secondFill: '!none' } },
    { key: 'secondFillSpacingMm', label: 'Ekstra fyll: avstand (mm)', type: 'range', min: 0.3, max: 8, step: 0.05, default: 2, showIf: { secondFill: '!none' } },
    { key: 'secondFillAngleDeg', label: 'Ekstra fyll: vinkel (grader)', type: 'range', min: 0, max: 180, step: 1, default: 135, showIf: { secondFill: '!none' } },
    { key: 'secondFillOwnLayer', label: 'Ekstra fyll på eget lag', type: 'checkbox', default: true, showIf: { secondFill: '!none' } },
    { key: 'layerAssignment', label: 'Lag', type: 'select', options: ['single', 'by-angle', 'by-depth', 'random'], labels: { single: 'Ett lag', 'by-angle': 'Etter vinkel', 'by-depth': 'Etter dybde', random: 'Tilfeldig' }, default: 'random' },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const leaves = [];
  const split = (x, y, w, h, d, vertPrev) => {
    const can = d < p.maxDepth && Math.max(w, h) > p.minSizeMm * 2;
    if (!can || (d > 0 && rng.random() > p.splitProbability)) {
      leaves.push({ x, y, w, h, d });
      return;
    }
    let vertical;
    if (p.splitDirectionBias === 'longest-side') vertical = w > h ? true : w < h ? false : rng.random() < 0.5;
    else if (p.splitDirectionBias === 'alternating') vertical = !vertPrev;
    else vertical = rng.random() < 0.5;
    if (vertical && w < p.minSizeMm * 2) vertical = false;
    if (!vertical && h < p.minSizeMm * 2) vertical = true;
    const lo = Math.min(p.splitRatioMin, p.splitRatioMax);
    const hi = Math.max(p.splitRatioMin, p.splitRatioMax);
    const t = rng.range(lo, hi);
    if (vertical) {
      const a = Math.max(p.minSizeMm, Math.min(w - p.minSizeMm, w * t));
      split(x, y, a, h, d + 1, true);
      split(x + a, y, w - a, h, d + 1, true);
    } else {
      const a = Math.max(p.minSizeMm, Math.min(h - p.minSizeMm, h * t));
      split(x, y, w, a, d + 1, false);
      split(x, y + a, w, h - a, d + 1, false);
    }
  };
  split(b.x, b.y, b.w, b.h, 0, false);
  const layers = [[], [], [], [], []];
  const angles = [0, 45, 90, 135];
  const pad = p.paddingMm / 2;
  const style = p.lineStyle || 'straight';
  const bent = style !== 'straight';
  // Felles forskyvningsfelt: samme punkt flyttes likt i nabo-rutene, så delelinjene følges
  const TAU = Math.PI * 2;
  const ph = [rng.random() * TAU, rng.random() * TAU];
  const warp = ([x, y]) => {
    let dx = 0, dy = 0;
    if (style === 'wavy' || style === 'wavy-unruly') {
      dx += p.waveAmpMm * Math.sin((y / p.waveLenMm) * TAU + ph[0]);
      dy += p.waveAmpMm * Math.sin((x / p.waveLenMm) * TAU + ph[1]);
    }
    if (style === 'unruly' || style === 'wavy-unruly' || style === 'hand-drawn') {
      const k = p.unrulyScale;
      const a = style === 'hand-drawn' ? p.unrulyMm * 0.35 : p.unrulyMm;
      dx += a * (noise.noise01(x * k + 11, y * k + 5) * 2 - 1);
      dy += a * (noise.noise01(x * k + 91, y * k + 37) * 2 - 1);
    }
    if (p.straightOuterEdge !== false) {
      // Forskyvningen tones ut mot arkkanten, så ytterrammen holder seg rett
      const fade = Math.max(6, (p.waveAmpMm || 0) * 3, (p.unrulyMm || 0) * 3);
      const sm = (d) => { const t = Math.max(0, Math.min(1, d / fade)); return t * t * (3 - 2 * t); };
      dx *= sm(Math.min(x - b.x, b.x + b.w - x));
      dy *= sm(Math.min(y - b.y, b.y + b.h - y));
    }
    return [x + dx, y + dy];
  };
  const shake = (pl) => (style === 'hand-drawn' ? pl.map(([x, y]) => [x + rng.gaussian() * 0.12, y + rng.gaussian() * 0.12]) : pl);
  const densify = (ring, step) => {
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % ring.length];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
      for (let k = 0; k < n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
    }
    return out;
  };
  const shapeOf = (x, y, w, h) => {
    let ring = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    if (p.cornerRadiusMm > 0) ring = roundRing(ring, Math.min(p.cornerRadiusMm, w / 2 - 0.01, h / 2 - 0.01), { minTurnDeg: 10 });
    if (bent) ring = densify(ring, 1.5).map(warp);
    return ring;
  };
  const extraPick = () => (p.secondFill === 'mixed' ? rng.pick(FILL_PATTERNS) : p.secondFill);
  for (const L of leaves) {
    const x = L.x + pad;
    const y = L.y + pad;
    const w = L.w - 2 * pad;
    const h = L.h - 2 * pad;
    if (w < 1 || h < 1) continue;
    const ring = shapeOf(x, y, w, h);
    const freeForm = bent || p.cornerRadiusMm > 0;
    const pickLayer = (angIdx) => (p.layerAssignment === 'single' ? 0 : p.layerAssignment === 'by-angle' ? angIdx % 4 : p.layerAssignment === 'by-depth' ? L.d % 4 : rng.int(0, 3));
    if (p.drawBorders) layers[0].push(shake(closed(ring)));
    const extra = () => {
      if (p.secondFill && p.secondFill !== 'none' && rng.random() < p.secondFillShare) {
        const li = p.secondFillOwnLayer ? 4 : pickLayer(rng.int(0, 3));
        layers[li].push(...patternFill(ring, extraPick(), p.secondFillSpacingMm, (p.secondFillAngleDeg * Math.PI) / 180, rng, noise, { insetMm: 0.5 }));
      }
    };
    if (p.fillMode === 'none' || rng.random() < p.emptyCellProbability) {
      if (p.secondFillOnEmpty) extra();
      continue;
    }
    const mode = p.fillMode === 'mixed' ? rng.pick(['hatch', 'cross-hatch', 'concentric-rects', 'diagonals', 'hatch']) : p.fillMode === 'mixed-all' ? rng.pick(['hatch', 'cross-hatch', 'concentric-rects', ...EXTRA_FILLS]) : p.fillMode;
    let sp = rng.range(Math.min(p.hatchSpacingMinMm, p.hatchSpacingMaxMm), Math.max(p.hatchSpacingMinMm, p.hatchSpacingMaxMm));
    if (p.fillSpacingByDepth) {
      const t = Math.min(1, Math.sqrt((w * h) / (b.w * b.h)) * 2);
      sp = p.hatchSpacingMinMm + (p.hatchSpacingMaxMm - p.hatchSpacingMinMm) * t;
    }
    const inner = [[x + 0.5, y + 0.5], [x + w - 0.5, y + 0.5], [x + w - 0.5, y + h - 0.5], [x + 0.5, y + h - 0.5]];
    if (freeForm) {
      // Fri form: alt fyll går gjennom fyllmotoren, som klipper mot den bøyde ruta
      const ai = rng.int(0, 3);
      const pat = mode === 'hatch' || mode === 'cross-hatch' ? 'parallel' : mode === 'concentric-rects' ? 'concentric' : mode;
      if (mode === 'diagonals') {
        const c = [warp([x, y]), warp([x + w, y]), warp([x + w, y + h]), warp([x, y + h])];
        layers[pickLayer(1)].push(...patternFill(ring, 'parallel', Math.hypot(w, h) * 2, Math.atan2(c[2][1] - c[0][1], c[2][0] - c[0][0]), rng, noise));
      } else layers[pickLayer(ai)].push(...patternFill(ring, pat, sp, (angles[ai] * Math.PI) / 180, rng, noise, { insetMm: 0.5 }));
      if (mode === 'cross-hatch') {
        const bi = (ai + 2) % 4;
        layers[pickLayer(bi)].push(...patternFill(ring, 'parallel', sp, (angles[bi] * Math.PI) / 180, rng, noise, { insetMm: 0.5 }));
      }
    } else if (EXTRA_FILLS.includes(mode)) {
      const ai = rng.int(0, 3);
      layers[pickLayer(ai)].push(...patternFill(inner, mode, sp, (angles[ai] * Math.PI) / 180, rng, noise));
    } else if (mode === 'concentric-rects') {
      const li = pickLayer(0);
      for (let k = sp; k < Math.min(w, h) / 2; k += sp) layers[li].push(closed([[x + k, y + k], [x + w - k, y + k], [x + w - k, y + h - k], [x + k, y + h - k]]));
    } else if (mode === 'diagonals') {
      const li = pickLayer(1);
      layers[li].push([[x, y], [x + w, y + h]], [[x + w, y], [x, y + h]]);
    } else {
      const ai = rng.int(0, 3);
      layers[pickLayer(ai)].push(...hatchConvex(inner, (angles[ai] * Math.PI) / 180, sp));
      if (mode === 'cross-hatch') {
        const bi = (ai + 2) % 4;
        layers[pickLayer(bi)].push(...hatchConvex(inner, (angles[bi] * Math.PI) / 180, sp));
      }
    }
    extra();
  }
  // Bøyde kanter kan stikke litt utenfor arket; pipeline klipper mot arket.
  return layers.map((pl, i) => ({ layerIndex: i, name: i === 0 ? 'Rammer og fyll' : i === 4 ? 'Ekstra fyll' : `Fyll ${i + 1}`, polylines: pl })).filter((l) => l.polylines.length);
}
