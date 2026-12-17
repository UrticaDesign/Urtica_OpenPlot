// generators/maze.js
// Labyrint: rektangulær, rund (sirkulær) eller sekskantet, laget med «recursive backtracker»
// (dybde-først). Løsningen kan tegnes på eget lag.

export const meta = {
  id: 'maze',
  name: 'Labyrint',
  category: 'Matematikk',
  params: [
    { key: 'shape', label: 'Form', type: 'select', options: ['rect', 'circle'], labels: { rect: 'Rektangulær', circle: 'Rund' }, default: 'rect' },
    { key: 'cellMm', label: 'Gangbredde (mm)', type: 'range', min: 2, max: 30, step: 0.5, default: 7 },
    { key: 'straightness', label: 'Rette ganger (0 = kronglete)', type: 'range', min: 0, max: 0.95, step: 0.01, default: 0.3 },
    { key: 'showSolution', label: 'Tegn løsningen på eget lag', type: 'checkbox', default: false },
    { key: 'wallStyle', label: 'Vegger', type: 'select', options: ['line', 'double'], labels: { line: 'Enkel strek', double: 'Dobbel strek' }, default: 'line' },
  ],
};

export function generate({ boundsMm: b, params: p, rng }) {
  return p.shape === 'circle' ? circular(b, p, rng) : rectangular(b, p, rng);
}

// Dybde-først med tilbakesporing; «rette ganger» foretrekker samme retning som sist
function carve(count, neighbors, start, rng, straight) {
  const visited = new Uint8Array(count);
  const parent = new Int32Array(count).fill(-1);
  const links = Array.from({ length: count }, () => new Set());
  const stack = [start];
  visited[start] = 1;
  let lastDir = -1;
  while (stack.length) {
    const c = stack[stack.length - 1];
    const opts = neighbors(c).filter(([n]) => !visited[n]);
    if (!opts.length) {
      stack.pop();
      lastDir = -1;
      continue;
    }
    let pick = opts[Math.floor(rng.random() * opts.length)];
    const same = opts.find(([, d]) => d === lastDir);
    if (same && rng.random() < straight) pick = same;
    const [n, d] = pick;
    links[c].add(n);
    links[n].add(c);
    visited[n] = 1;
    parent[n] = c;
    lastDir = d;
    stack.push(n);
  }
  return { links, parent };
}

function rectangular(b, p, rng) {
  const s = Math.max(2, p.cellMm ?? 7);
  const cols = Math.max(2, Math.floor(b.w / s)), rows = Math.max(2, Math.floor(b.h / s));
  const x0 = b.x + (b.w - cols * s) / 2, y0 = b.y + (b.h - rows * s) / 2;
  const id = (i, j) => j * cols + i;
  const nb = (c) => {
    const i = c % cols, j = Math.floor(c / cols), out = [];
    if (i > 0) out.push([id(i - 1, j), 0]);
    if (i < cols - 1) out.push([id(i + 1, j), 1]);
    if (j > 0) out.push([id(i, j - 1), 2]);
    if (j < rows - 1) out.push([id(i, j + 1), 3]);
    return out;
  };
  const { links, parent } = carve(cols * rows, nb, 0, rng, p.straightness ?? 0.3);
  const walls = [];
  // Ytterkant med inngang øverst til venstre og utgang nederst til høyre
  walls.push([[x0 + s, y0], [x0 + cols * s, y0], [x0 + cols * s, y0 + rows * s - s]]);
  walls.push([[x0 + cols * s - s, y0 + rows * s], [x0, y0 + rows * s], [x0, y0]]);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const c = id(i, j);
      if (i < cols - 1 && !links[c].has(id(i + 1, j))) walls.push([[x0 + (i + 1) * s, y0 + j * s], [x0 + (i + 1) * s, y0 + (j + 1) * s]]);
      if (j < rows - 1 && !links[c].has(id(i, j + 1))) walls.push([[x0 + i * s, y0 + (j + 1) * s], [x0 + (i + 1) * s, y0 + (j + 1) * s]]);
    }
  const layers = [{ layerIndex: 0, name: 'Vegger', polylines: p.wallStyle === 'double' ? doubled(walls, s * 0.12) : walls }];
  if (p.showSolution) {
    const path = [];
    for (let c = cols * rows - 1; c !== -1; c = parent[c]) path.push([x0 + (c % cols + 0.5) * s, y0 + (Math.floor(c / cols) + 0.5) * s]);
    layers.push({ layerIndex: 1, name: 'Løsning', polylines: [path] });
  }
  return layers;
}

function circular(b, p, rng) {
  const s = Math.max(2, p.cellMm ?? 7);
  const R = Math.min(b.w, b.h) / 2;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const rings = Math.max(2, Math.floor(R / s));
  // Antall celler per ring dobles når cellene blir for brede
  const counts = [1, 6];
  for (let r = 2; r < rings; r++) {
    const prev = counts[r - 1];
    // Dobles når cellene i ringen ville blitt mer enn dobbelt så brede som gangen
    counts.push((2 * Math.PI * r) / prev > 2 ? prev * 2 : prev);
  }
  const offs = [0];
  for (let r = 1; r < rings; r++) offs.push(offs[r - 1] + counts[r - 1]);
  const total = offs[rings - 1] + counts[rings - 1];
  const ringOf = (c) => {
    let r = 0;
    while (r + 1 < rings && offs[r + 1] <= c) r++;
    return r;
  };
  const nb = (c) => {
    const r = ringOf(c), k = c - offs[r], n = counts[r], out = [];
    if (r > 0) {
      out.push([offs[r] + ((k + 1) % n), 0], [offs[r] + ((k - 1 + n) % n), 1]);
      const pn = counts[r - 1];
      out.push([offs[r - 1] + Math.floor((k * pn) / n), 2]);
    }
    if (r + 1 < rings) {
      const nn = counts[r + 1], f = nn / n;
      for (let q = 0; q < f; q++) out.push([offs[r + 1] + k * f + q, 3]);
    }
    if (r === 0) for (let q = 0; q < counts[1]; q++) out.push([offs[1] + q, 3]);
    return out.filter(([x]) => x !== c);
  };
  const { links } = carve(total, nb, 0, rng, p.straightness ?? 0.3);
  const walls = [];
  const arc = (r, a0, a1) => {
    const n = Math.max(2, Math.ceil(((a1 - a0) * r * s) / 1.5));
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [cx + Math.cos(a) * r * s, cy + Math.sin(a) * r * s];
    });
  };
  for (let r = 1; r < rings; r++) {
    const n = counts[r];
    for (let k = 0; k < n; k++) {
      const c = offs[r] + k;
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      // Indre vegg (mot ringen innenfor)
      const inner = r === 1 ? 0 : offs[r - 1] + Math.floor((k * counts[r - 1]) / n);
      if (!links[c].has(inner)) walls.push(arc(r, a0, a1));
      // Sidevegg mot neste celle i samme ring
      const next = offs[r] + ((k + 1) % n);
      if (!links[c].has(next)) walls.push([[cx + Math.cos(a1) * r * s, cy + Math.sin(a1) * r * s], [cx + Math.cos(a1) * (r + 1) * s, cy + Math.sin(a1) * (r + 1) * s]]);
    }
  }
  // Ytterring med en åpning
  walls.push(arc(rings, 0.15, Math.PI * 2));
  return [{ layerIndex: 0, name: 'Vegger', polylines: p.wallStyle === 'double' ? doubled(walls, s * 0.12) : walls }];
}

function doubled(lines, d) {
  const out = [];
  for (const pl of lines) {
    for (const sg of [-1, 1]) {
      out.push(pl.map((pt, i) => {
        const a = pl[Math.max(0, i - 1)], c = pl[Math.min(pl.length - 1, i + 1)];
        const dx = c[0] - a[0], dy = c[1] - a[1];
        const L = Math.hypot(dx, dy) || 1;
        return [pt[0] - (dy / L) * d * sg, pt[1] + (dx / L) * d * sg];
      }));
    }
  }
  return out;
}
