// generators/cellularAutomaton.js
// Cellulære automater: elementære regler (Stephen Wolfram, f.eks. regel 30, 90 og 110)
// der hver rad er neste generasjon, og Conways «Game of Life» der generasjonene
// tegnes oppå hverandre som spor.

export const meta = {
  id: 'cellularAutomaton',
  name: 'Cellulære automater',
  category: 'Matematikk',
  seedless: (p) => p.kind !== 'life' && p.start !== 'random',
  params: [
    { key: 'kind', label: 'Type', type: 'select', options: ['elementary', 'life'], labels: { elementary: 'Elementær regel (rad for rad)', life: 'Game of Life (spor av generasjoner)' }, default: 'elementary' },
    { key: 'rule', label: 'Regel (0–255)', type: 'range', min: 0, max: 255, step: 1, default: 30, showIf: { kind: 'elementary' } },
    { key: 'start', label: 'Start', type: 'select', options: ['single', 'random'], labels: { single: 'Én celle i midten', random: 'Tilfeldig rad (bruker seed)' }, default: 'single', showIf: { kind: 'elementary' } },
    { key: 'cellMm', label: 'Cellestørrelse (mm)', type: 'range', min: 0.8, max: 15, step: 0.1, default: 2.5 },
    { key: 'cellStyle', label: 'Celle tegnes som', type: 'select', options: ['hatch', 'square', 'circle', 'diagonal', 'connect'], labels: { hatch: 'Skravert rute', square: 'Kvadrat', circle: 'Sirkel', diagonal: 'Skråstrek', connect: 'Linjer mellom naboer' }, default: 'hatch' },
    { key: 'hatchLines', label: 'Skraveringslinjer per celle', type: 'range', min: 1, max: 8, step: 1, default: 3, showIf: { cellStyle: 'hatch' } },
    { key: 'density', label: 'Tetthet ved start', type: 'range', min: 0.05, max: 0.8, step: 0.01, default: 0.3, showIf: (p) => p.kind === 'life' || p.start === 'random' },
    { key: 'generations', label: 'Generasjoner som tegnes', type: 'range', min: 1, max: 12, step: 1, default: 4, showIf: { kind: 'life' } },
    { key: 'stepEvery', label: 'Hopp over generasjoner mellom hver', type: 'range', min: 1, max: 30, step: 1, default: 6, showIf: { kind: 'life' } },
  ],
};

export function generate({ boundsMm: b, params: p, rng, layerCount = 1 }) {
  const lc = Math.max(1, p.layerCount || layerCount || 1);
  const s = Math.max(0.8, p.cellMm ?? 2.5);
  const cols = Math.max(3, Math.floor(b.w / s)), rows = Math.max(3, Math.floor(b.h / s));
  const x0 = b.x + (b.w - cols * s) / 2, y0 = b.y + (b.h - rows * s) / 2;
  const layers = Array.from({ length: lc }, (_, i) => ({ layerIndex: i, name: lc > 1 ? `Lag ${i + 1}` : 'Celler', polylines: [] }));
  const draw = (grid, li) => {
    const out = layers[li % lc].polylines;
    if (p.cellStyle === 'connect') {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          if (!grid[j * cols + i]) continue;
          const cx = x0 + (i + 0.5) * s, cy = y0 + (j + 0.5) * s;
          for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
            const ii = i + di, jj = j + dj;
            if (ii >= 0 && ii < cols && jj < rows && grid[jj * cols + ii]) out.push([[cx, cy], [cx + di * s, cy + dj * s]]);
          }
        }
      return;
    }
    for (let j = 0; j < rows; j++) {
      // Skravering: én sammenhengende linje per rad med celler som henger sammen
      for (let i = 0; i < cols; i++) {
        if (!grid[j * cols + i]) continue;
        const x = x0 + i * s, y = y0 + j * s;
        out.push(...cellShape(p, x, y, s));
      }
    }
  };
  if (p.kind === 'life') {
    let g = new Uint8Array(cols * rows);
    for (let k = 0; k < g.length; k++) g[k] = rng.random() < (p.density ?? 0.3) ? 1 : 0;
    const G = Math.max(1, Math.round(p.generations ?? 4));
    const every = Math.max(1, Math.round(p.stepEvery ?? 6));
    for (let gen = 0; gen < G; gen++) {
      draw(g, gen);
      for (let t = 0; t < every; t++) g = lifeStep(g, cols, rows);
    }
  } else {
    const rule = Math.round(p.rule ?? 30) & 255;
    let row = new Uint8Array(cols);
    if (p.start === 'random') for (let i = 0; i < cols; i++) row[i] = rng.random() < (p.density ?? 0.3) ? 1 : 0;
    else row[Math.floor(cols / 2)] = 1;
    const grid = new Uint8Array(cols * rows);
    for (let j = 0; j < rows; j++) {
      grid.set(row, j * cols);
      const next = new Uint8Array(cols);
      for (let i = 0; i < cols; i++) {
        const l = row[(i - 1 + cols) % cols], c = row[i], r = row[(i + 1) % cols];
        next[i] = (rule >> ((l << 2) | (c << 1) | r)) & 1;
      }
      row = next;
    }
    draw(grid, 0);
  }
  return layers.filter((l) => l.polylines.length);
}

function cellShape(p, x, y, s) {
  const m = s * 0.12;
  switch (p.cellStyle) {
    case 'square':
      return [[[x + m, y + m], [x + s - m, y + m], [x + s - m, y + s - m], [x + m, y + s - m], [x + m, y + m]]];
    case 'circle': {
      const r = s / 2 - m;
      return [Array.from({ length: 17 }, (_, i) => [x + s / 2 + Math.cos((i / 16) * Math.PI * 2) * r, y + s / 2 + Math.sin((i / 16) * Math.PI * 2) * r])];
    }
    case 'diagonal':
      return [[[x + m, y + s - m], [x + s - m, y + m]]];
    default: {
      const n = Math.max(1, Math.round(p.hatchLines ?? 3));
      // Sikksakk i ruten: én strek per celle
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const t = m + ((s - 2 * m) * k) / n;
        pts.push(k % 2 ? [x + s - m, y + t] : [x + m, y + t]);
      }
      return [pts];
    }
  }
}

function lifeStep(g, cols, rows) {
  const out = new Uint8Array(g.length);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      let n = 0;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          n += g[((j + dj + rows) % rows) * cols + ((i + di + cols) % cols)];
        }
      const alive = g[j * cols + i];
      out[j * cols + i] = alive ? (n === 2 || n === 3 ? 1 : 0) : n === 3 ? 1 : 0;
    }
  return out;
}
