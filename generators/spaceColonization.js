// generators/spaceColonization.js
// Romkolonisering (Kategori 6 #2): tiltrekningspunkter trekker grener ut fra én eller flere røtter
// til trær, røtter, lyn eller bladnerver. Grenene slås sammen til lange linjer (få penneløft), og
// kan tegnes tykkere nær roten med doble streker.

export const meta = {
  id: 'spaceColonization',
  name: 'Romkolonisering (trær og nerver)',
  category: 'Organisk vekst',
  params: [
    { key: 'attractorCount', label: 'Tiltrekningspunkter', type: 'range', min: 100, max: 3000, step: 10, default: 900 },
    { key: 'attractorMask', label: 'Form på kronen', type: 'select', options: ['rectangle', 'circle', 'tree-crown', 'leaf', 'noise-clusters'], labels: { rectangle: 'Hele arket', circle: 'Sirkel', 'tree-crown': 'Trekrone', leaf: 'Blad', 'noise-clusters': 'Klynger' }, default: 'tree-crown' },
    { key: 'rootCount', label: 'Antall røtter', type: 'range', min: 1, max: 8, step: 1, default: 1 },
    { key: 'rootPosition', label: 'Røttenes plass', type: 'select', options: ['bottom', 'center', 'edges', 'random'], labels: { bottom: 'Nederst', center: 'I midten', edges: 'Langs kantene', random: 'Tilfeldig' }, default: 'bottom' },
    { key: 'influenceRadiusMm', label: 'Rekkevidde (mm)', type: 'range', min: 5, max: 60, step: 0.5, default: 25 },
    { key: 'killDistanceMm', label: 'Fjern punkt ved avstand (mm)', type: 'range', min: 1, max: 10, step: 0.1, default: 3 },
    { key: 'branchLengthMm', label: 'Greinlengde per steg (mm)', type: 'range', min: 0.5, max: 6, step: 0.1, default: 1.5 },
    { key: 'maxIterations', label: 'Maks iterasjoner', type: 'range', min: 50, max: 800, step: 10, default: 400 },
    { key: 'tropismX', label: 'Drag sideveis', type: 'range', min: -1, max: 1, step: 0.01, default: 0 },
    { key: 'tropismY', label: 'Drag opp/ned (negativ = opp)', type: 'range', min: -1, max: 1, step: 0.01, default: -0.15 },
    { key: 'angleJitterDeg', label: 'Vinkelvariasjon (°)', type: 'range', min: 0, max: 25, step: 0.5, default: 6 },
    { key: 'taperWithDoubleLines', label: 'Tykkere stamme (doble streker)', type: 'checkbox', default: true },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise, progress }) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = Math.min(b.w, b.h) / 2;
  const inMask = (x, y) => {
    const dx = (x - cx) / R;
    const dy = (y - cy) / R;
    switch (p.attractorMask) {
      case 'circle':
        return dx * dx + dy * dy < 0.9;
      case 'tree-crown':
        return dx * dx + ((y - (b.y + b.h * 0.38)) / (b.h * 0.33)) ** 2 < 0.85 && y < b.y + b.h * 0.72;
      case 'leaf': {
        const t = (y - b.y) / b.h; // 0 topp .. 1 bunn
        const half = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.05) / 0.85))) * 0.42 * b.w;
        return Math.abs(x - cx) < half;
      }
      case 'noise-clusters':
        return noise.noise01(x * 0.025, y * 0.025, { octaves: 2 }) > 0.55;
      default:
        return true;
    }
  };
  const attractors = [];
  for (let t = 0; t < p.attractorCount * 30 && attractors.length < p.attractorCount; t++) {
    const x = b.x + rng.random() * b.w;
    const y = b.y + rng.random() * b.h;
    if (inMask(x, y)) attractors.push([x, y]);
  }
  const nodes = []; // [x, y, parent, children, thickness]
  const nr = Math.round(p.rootCount);
  for (let k = 0; k < nr; k++) {
    let x;
    let y;
    if (p.rootPosition === 'bottom') [x, y] = [b.x + (b.w * (k + 1)) / (nr + 1), b.y + b.h - 1];
    else if (p.rootPosition === 'center') [x, y] = [cx + rng.range(-5, 5), cy + rng.range(-5, 5)];
    else if (p.rootPosition === 'edges') {
      const a = (k / nr) * 2 * Math.PI + rng.range(0, 0.5);
      [x, y] = [cx + Math.cos(a) * b.w * 0.49, cy + Math.sin(a) * b.h * 0.49];
    } else [x, y] = [b.x + rng.random() * b.w, b.y + rng.random() * b.h];
    nodes.push({ x, y, parent: -1, kids: 0 });
  }
  // Stamme: vokse mot nærmeste tiltrekningspunkt til vi er innenfor rekkevidde
  const L = p.branchLengthMm;
  const live = new Set(attractors.map((_, i) => i));
  const grow = (from, dx, dy) => {
    const l = Math.hypot(dx, dy) || 1;
    const j = ((p.angleJitterDeg * Math.PI) / 180) * rng.range(-1, 1);
    let ux = dx / l + p.tropismX * 0.5;
    let uy = dy / l + p.tropismY * 0.5;
    const ul = Math.hypot(ux, uy) || 1;
    ux /= ul;
    uy /= ul;
    const rx = ux * Math.cos(j) - uy * Math.sin(j);
    const ry = ux * Math.sin(j) + uy * Math.cos(j);
    const nd = { x: nodes[from].x + rx * L, y: nodes[from].y + ry * L, parent: from, kids: 0 };
    nodes[from].kids++;
    nodes.push(nd);
  };
  for (let it = 0; it < p.maxIterations && live.size; it++) {
    const pull = new Map();
    // Nærmeste node for hvert levende punkt (rutenett over nodene)
    const cell = p.influenceRadiusMm;
    const grid = new Map();
    nodes.forEach((n, i) => {
      const k = `${Math.floor(n.x / cell)},${Math.floor(n.y / cell)}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    });
    for (const ai of live) {
      const [x, y] = attractors[ai];
      let best = -1;
      let bd = p.influenceRadiusMm;
      const gi = Math.floor(x / cell);
      const gj = Math.floor(y / cell);
      for (let a = gi - 1; a <= gi + 1; a++)
        for (let c = gj - 1; c <= gj + 1; c++)
          for (const ni of grid.get(`${a},${c}`) || []) {
            const d = Math.hypot(nodes[ni].x - x, nodes[ni].y - y);
            if (d < p.killDistanceMm) {
              live.delete(ai);
              best = -2;
              break;
            }
            if (d < bd) [bd, best] = [d, ni];
          }
      if (best >= 0) {
        const v = pull.get(best) || [0, 0];
        v[0] += (x - nodes[best].x) / bd;
        v[1] += (y - nodes[best].y) / bd;
        pull.set(best, v);
      }
    }
    if (!pull.size) {
      // Ingen innenfor rekkevidde ennå: la de nyeste tuppene vokse mot nærmeste punkt
      const tips = nodes.map((n, i) => i).filter((i) => nodes[i].kids === 0);
      let grew = false;
      for (const ti of tips) {
        let best = null;
        let bd = Infinity;
        for (const ai of live) {
          const d = Math.hypot(attractors[ai][0] - nodes[ti].x, attractors[ai][1] - nodes[ti].y);
          if (d < bd) [bd, best] = [d, attractors[ai]];
        }
        if (best) {
          grow(ti, best[0] - nodes[ti].x, best[1] - nodes[ti].y);
          grew = true;
        }
      }
      if (!grew) break;
      continue;
    }
    for (const [ni, v] of pull) grow(ni, v[0], v[1]);
    if ((it & 15) === 0) progress?.(it / p.maxIterations);
  }
  // Tykkelse = antall etterkommere (for doble streker nær roten)
  const desc = new Array(nodes.length).fill(1);
  for (let i = nodes.length - 1; i > 0; i--) if (nodes[i].parent >= 0) desc[nodes[i].parent] += desc[i];
  // Lange linjer: følg alltid barnet med flest etterkommere videre; de andre starter nye linjer
  const kids = nodes.map(() => []);
  nodes.forEach((n, i) => n.parent >= 0 && kids[n.parent].push(i));
  const lines = [];
  const stack = nodes.map((n, i) => i).filter((i) => nodes[i].parent < 0);
  while (stack.length) {
    let i = stack.pop();
    const pl = [[nodes[i].x, nodes[i].y]];
    const ws = [desc[i]];
    if (nodes[i].parent >= 0) {
      const par = nodes[nodes[i].parent];
      pl.unshift([par.x, par.y]);
      ws.unshift(desc[i]);
    }
    for (;;) {
      const ks = kids[i];
      if (!ks.length) break;
      ks.sort((a, c) => desc[c] - desc[a]);
      for (const k of ks.slice(1)) stack.push(k);
      i = ks[0];
      pl.push([nodes[i].x, nodes[i].y]);
      ws.push(desc[i]);
    }
    if (pl.length > 1) lines.push({ pl, ws });
  }
  const main = lines.map((l) => l.pl);
  const thick = [];
  if (p.taperWithDoubleLines) {
    const maxD = Math.max(...desc);
    for (const { pl, ws } of lines) {
      const off = pl.map((pt, k) => {
        const a = pl[Math.max(0, k - 1)];
        const c = pl[Math.min(pl.length - 1, k + 1)];
        const dx = c[0] - a[0];
        const dy = c[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        return [dx / l, dy / l, Math.min(2.2, 2.2 * Math.sqrt(ws[k] / maxD) * 1.6)];
      });
      for (const s of [1, -1]) {
        let cur = [];
        pl.forEach((pt, k) => {
          const w = off[k][2] / 2;
          if (w > 0.25) cur.push([pt[0] - off[k][1] * w * s, pt[1] + off[k][0] * w * s]);
          else {
            if (cur.length > 1) thick.push(cur);
            cur = [];
          }
        });
        if (cur.length > 1) thick.push(cur);
      }
    }
  }
  return [{ layerIndex: 0, name: 'Greiner', polylines: [...main, ...thick] }];
}
