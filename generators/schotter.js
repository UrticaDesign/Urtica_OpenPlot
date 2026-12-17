// generators/schotter.js
// Schotter / Vera Molnár: rutenett av figurer med økende uorden.

export const meta = {
  id: 'schotter',
  name: 'Schotter (Georg Nees) og uorden',
  category: 'Geometri og matte',
  params: [
    { key: 'cols', label: 'Kolonner', type: 'range', min: 4, max: 25, step: 1, default: 12 },
    { key: 'rows', label: 'Rader', type: 'range', min: 6, max: 36, step: 1, default: 22 },
    { key: 'shapeType', label: 'Figur', type: 'select', options: ['square', 'nested-squares', 'rectangle', 'circle', 'octagon', 'triangle', 'cross'], default: 'square' },
    { key: 'cellPaddingMm', label: 'Celleluft (mm)', type: 'range', min: 0, max: 6, step: 0.1, default: 0 },
    { key: 'chaosFactor', label: 'Kaos', type: 'range', min: 0, max: 1.5, step: 0.01, default: 1 },
    { key: 'progressionCurve', label: 'Progresjon', type: 'select', options: ['linear', 'quadratic', 'cubic', 'radial-from-center', 'noise'], default: 'linear' },
    { key: 'maxRotationDeg', label: 'Maks rotasjon (°)', type: 'range', min: 0, max: 180, step: 1, default: 45 },
    { key: 'maxShiftMm', label: 'Maks forskyvning (mm)', type: 'range', min: 0, max: 25, step: 0.5, default: 5 },
    { key: 'sizeJitterRatio', label: 'Størrelsesvariasjon', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0 },
    { key: 'cornerJitterMm', label: 'Hjørne-jitter (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0 },
    { key: 'repeatsPerCell', label: 'Gjentakelser per celle', type: 'range', min: 1, max: 6, step: 1, default: 1 },
    { key: 'concentricInners', label: 'Konsentriske figurer', type: 'range', min: 1, max: 6, step: 1, default: 1 },
    { key: 'insetStepMm', label: 'Innrykk (mm)', type: 'range', min: 0.5, max: 4, step: 0.1, default: 1.5 },
    { key: 'skipProbability', label: 'Hopp over-sjanse', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0 },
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
        const scale = 1 + rng.range(-1, 1) * p.sizeJitterRatio * amount;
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
            push(
              li,
              pts.map(([x, y]) => [cx + sx + x * cos - y * sin, cy + sy + x * sin + y * cos])
            );
          }
        }
      }
    }
  }
  return [...layers.entries()].map(([layerIndex, polylines]) => ({ layerIndex, color: '#000000', polylines }));
}
