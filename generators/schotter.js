// generators/schotter.js
// Schotter (etter Georg Nees, 1968) med uorden som hos Vera Molnár: rutenett av figurer med økende
// uorden. Størrelse og fyll kan følge uorden, med egen variasjon.

import { patternFill, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';

export const meta = {
  id: 'schotter',
  name: 'Schotter (Georg Nees) og uorden',
  category: 'Geometri og matte',
  params: [
    { key: 'cols', label: 'Kolonner', type: 'range', min: 4, max: 25, step: 1, default: 12 },
    { key: 'rows', label: 'Rader', type: 'range', min: 6, max: 36, step: 1, default: 22 },
    { key: 'shapeType', label: 'Figur', type: 'select', options: ['square', 'nested-squares', 'rectangle', 'circle', 'octagon', 'triangle', 'cross'], labels: { square: 'Kvadrat', 'nested-squares': 'Kvadrater i kvadrater', rectangle: 'Rektangel', circle: 'Sirkel', octagon: 'Åttekant', triangle: 'Trekant', cross: 'Kors (bare streker)' }, default: 'square' },
    { key: 'cellPaddingMm', label: 'Celleluft (mm)', type: 'range', min: 0, max: 6, step: 0.1, default: 0 },
    { key: 'chaosFactor', label: 'Kaos', type: 'range', min: 0, max: 1.5, step: 0.01, default: 1 },
    { key: 'progressionCurve', label: 'Progresjon', type: 'select', options: ['linear', 'quadratic', 'cubic', 'radial-from-center', 'noise'], default: 'linear' },
    { key: 'maxRotationDeg', label: 'Maks rotasjon (°)', type: 'range', min: 0, max: 180, step: 1, default: 45 },
    { key: 'maxShiftMm', label: 'Maks forskyvning (mm)', type: 'range', min: 0, max: 25, step: 0.5, default: 5 },
    { key: 'sizeJitterRatio', label: 'Størrelsesvariasjon', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0 },
    { type: 'heading', label: 'Størrelse' },
    { key: 'sizeProgression', label: 'Størrelsen endres med uorden', type: 'select', options: ['none', 'shrink', 'grow', 'wave'], labels: { none: 'Nei, lik størrelse', shrink: 'Krymper', grow: 'Vokser (overlapper)', wave: 'Bølger opp og ned' }, default: 'none' },
    { key: 'sizeProgressionAmount', label: 'Hvor mye størrelsen endres', type: 'range', min: 0, max: 0.95, step: 0.01, default: 0.5, showIf: { sizeProgression: '!none' } },
    { key: 'cornerJitterMm', label: 'Hjørne-jitter (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0 },
    { key: 'repeatsPerCell', label: 'Gjentakelser per celle', type: 'range', min: 1, max: 6, step: 1, default: 1 },
    { key: 'concentricInners', label: 'Konsentriske figurer', type: 'range', min: 1, max: 6, step: 1, default: 1 },
    { key: 'insetStepMm', label: 'Innrykk (mm)', type: 'range', min: 0.5, max: 4, step: 0.1, default: 1.5 },
    { key: 'skipProbability', label: 'Hopp over-sjanse', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0 },
    { type: 'heading', label: 'Fyll' },
    { key: 'fillStyle', label: 'Fyll i figurene', type: 'select', options: ['none', ...FILL_PATTERNS, 'mixed'], labels: { none: 'Ingen fyll', ...FILL_LABELS, mixed: 'Blandet' }, default: 'none' },
    { key: 'fillFollows', label: 'Hvilke figurer fylles', type: 'select', options: ['all', 'random', 'chaos', 'calm'], labels: { all: 'Alle', random: 'Tilfeldige', chaos: 'Flest der det er uorden', calm: 'Flest der det er rolig' }, default: 'chaos', showIf: { fillStyle: '!none' } },
    { key: 'fillShare', label: 'Andel som fylles', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6, showIf: (q) => q.fillStyle !== 'none' && q.fillFollows !== 'all' },
    { key: 'fillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.3, max: 6, step: 0.05, default: 1, showIf: { fillStyle: '!none' } },
    { key: 'fillSpacingVariation', label: 'Variasjon i tetthet', type: 'range', min: 0, max: 1, step: 0.01, default: 0.3, showIf: { fillStyle: '!none' } },
    { key: 'fillAngleDeg', label: 'Vinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { fillStyle: '!none' } },
    { key: 'fillAngleVariationDeg', label: 'Variasjon i vinkel (°)', type: 'range', min: 0, max: 90, step: 1, default: 20, showIf: { fillStyle: '!none' } },
    { key: 'fillOwnLayer', label: 'Fyllet på eget lag', type: 'checkbox', default: false, showIf: { fillStyle: '!none' } },
    { key: 'layerMode', label: 'Lagfordeling', type: 'select', options: ['single', 'by-row', 'by-repeat', 'random'], default: 'single' },
  ],
};

/** Figur som lukket polylinje (eller flere) sentrert i origo med halv-størrelse r. */
function shapePolylines(type, r) {
  const poly = (n, rot = 0, rr = r) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = rot + (i / n) * Math.PI * 2;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    return pts;
  };
  switch (type) {
    case 'rectangle':
      return [[[-r, -r * 0.6], [r, -r * 0.6], [r, r * 0.6], [-r, r * 0.6], [-r, -r * 0.6]]];
    case 'circle':
      return [poly(Math.max(24, Math.round(r * 6)))];
    case 'octagon':
      return [poly(8, Math.PI / 8, r / Math.cos(Math.PI / 8))];
    case 'triangle':
      return [poly(3, -Math.PI / 2, r * 1.1)];
    case 'cross':
      return [
        [[-r, 0], [r, 0]],
        [[0, -r], [0, r]],
      ];
    case 'square':
    case 'nested-squares':
    default:
      return [[[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]]];
  }
}

export function generate({ boundsMm, params: p, rng, noise }) {
  const { x: bx, y: by, w: bw, h: bh } = boundsMm;
  const cols = Math.round(p.cols);
  const rows = Math.round(p.rows);
  const cell = Math.min(bw / cols, bh / rows);
  const ox = bx + (bw - cell * cols) / 2;
  const oy = by + (bh - cell * rows) / 2;
  const layerCount = p.layerCount || 1;
  const inners = p.shapeType === 'nested-squares' ? Math.max(2, p.concentricInners) : p.concentricInners;
  const maxRad = Math.hypot(cols / 2, rows / 2);

  const layers = new Map();
  const push = (li, pl) => {
    if (!layers.has(li)) layers.set(li, []);
    layers.get(li).push(pl);
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let t;
      switch (p.progressionCurve) {
        case 'quadratic':
          t = Math.pow(r / Math.max(1, rows - 1), 2);
          break;
        case 'cubic':
          t = Math.pow(r / Math.max(1, rows - 1), 3);
          break;
        case 'radial-from-center':
          t = Math.hypot(c + 0.5 - cols / 2, r + 0.5 - rows / 2) / maxRad;
          break;
        case 'noise':
          t = noise.noise01(c * 0.25, r * 0.25, { type: 'simplex', octaves: 2 });
          break;
        case 'linear':
        default:
          t = r / Math.max(1, rows - 1);
      }
      const amount = t * p.chaosFactor;
      if (p.skipProbability > 0 && rng.random() < p.skipProbability * amount) continue;

      const cx = ox + (c + 0.5) * cell;
      const cy = oy + (r + 0.5) * cell;
      const half = Math.max(0.2, cell / 2 - p.cellPaddingMm);

      for (let rep = 0; rep < p.repeatsPerCell; rep++) {
        const rot = ((rng.range(-1, 1) * p.maxRotationDeg * Math.PI) / 180) * amount;
        const sx = rng.range(-1, 1) * p.maxShiftMm * amount;
        const sy = rng.range(-1, 1) * p.maxShiftMm * amount;
        let scale = 1 + rng.range(-1, 1) * p.sizeJitterRatio * amount;
        const sa = p.sizeProgressionAmount ?? 0.5;
        const tt = Math.min(1, amount);
        if (p.sizeProgression === 'shrink') scale *= 1 - sa * tt;
        else if (p.sizeProgression === 'grow') scale *= 1 + sa * tt;
        else if (p.sizeProgression === 'wave') scale *= 1 - sa * 0.5 * (1 - Math.cos(tt * Math.PI * 3));
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);

        let li = 0;
        if (layerCount > 1) {
          if (p.layerMode === 'by-row') li = r % layerCount;
          else if (p.layerMode === 'by-repeat') li = rep % layerCount;
          else if (p.layerMode === 'random') li = rng.int(0, layerCount - 1);
        }

        for (let k = 0; k < inners; k++) {
          const rr = half * scale - k * p.insetStepMm;
          if (rr <= 0.2) break;
          for (const shape of shapePolylines(p.shapeType, rr)) {
            const closed = shape.length > 2;
            const pts = shape.map(([x, y], i) => {
              let jx = 0;
              let jy = 0;
              // Lukket figur: siste punkt = første punkt, så samme jitter brukes
              if (p.cornerJitterMm > 0 && !(closed && i === shape.length - 1)) {
                jx = rng.range(-1, 1) * p.cornerJitterMm * amount;
                jy = rng.range(-1, 1) * p.cornerJitterMm * amount;
              }
              return [x + jx, y + jy];
            });
            if (closed && p.cornerJitterMm > 0) pts[pts.length - 1] = pts[0].slice();
            const placed = pts.map(([x, y]) => [cx + sx + x * cos - y * sin, cy + sy + x * sin + y * cos]);
            push(li, placed);
            if (k === 0 && closed && p.fillStyle && p.fillStyle !== 'none') {
              const share = p.fillShare ?? 0.6;
              const f = p.fillFollows || 'chaos';
              const tc = Math.min(1, amount);
              const want = f === 'all' ? true : f === 'random' ? rng.random() < share : f === 'chaos' ? rng.random() < share * (0.15 + 1.7 * tc) : rng.random() < share * (0.15 + 1.7 * (1 - tc));
              if (want) {
                const pat = p.fillStyle === 'mixed' ? rng.pick(FILL_PATTERNS) : p.fillStyle;
                const spv = (p.fillSpacingMm ?? 1) * (1 + (p.fillSpacingVariation ?? 0) * rng.range(-0.6, 1.2));
                const ang = (((p.fillAngleDeg ?? 45) + rng.range(-1, 1) * (p.fillAngleVariationDeg ?? 0)) * Math.PI) / 180 + rot;
                const fill = patternFill(placed, pat, Math.max(0.25, spv), ang, rng, noise, { insetMm: 0.3 });
                for (const fp of fill) push(p.fillOwnLayer ? li + 1 : li, fp);
              }
            }
          }
        }
      }
    }
  }
  return [...layers.entries()].map(([layerIndex, polylines]) => ({ layerIndex, color: '#000000', polylines }));
}
