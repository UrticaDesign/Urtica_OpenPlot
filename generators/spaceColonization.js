// generators/spaceColonization.js
// Romkolonisering (Kategori 6 #2): tiltrekningspunkter trekker grener ut fra én eller flere røtter
// til trær, røtter, lyn eller bladnerver. Grenene slås sammen til lange linjer (få penneløft), og
// kan tegnes tykkere nær roten med doble streker. Kronen kan få blader/blomster på grentuppene,
// fyll med mønster innenfor kronens omriss, omriss rundt kronen og en bakkelinje.

import { patternFill, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';

export const meta = {
  id: 'spaceColonization',
  name: 'Romkolonisering (trær og nerver)',
  category: 'Organisk vekst',
  params: [
    { key: 'attractorCount', label: 'Tiltrekningspunkter', type: 'range', min: 100, max: 3000, step: 10, default: 900 },
    { key: 'attractorMask', label: 'Form på kronen', type: 'select', options: ['rectangle', 'circle', 'tree-crown', 'wide-crown', 'cone', 'columnar', 'weeping', 'heart', 'leaf', 'noise-clusters'], labels: { rectangle: 'Hele arket', circle: 'Sirkel', 'tree-crown': 'Trekrone (rund)', 'wide-crown': 'Bred krone (eik)', cone: 'Kjegle (gran)', columnar: 'Søyle (poppel)', weeping: 'Hengende (sørgepil)', heart: 'Hjerte', leaf: 'Blad', 'noise-clusters': 'Klynger' }, default: 'tree-crown' },
    { key: 'crownSizePct', label: 'Kronens størrelse (%)', type: 'range', min: 30, max: 130, step: 1, default: 100, showIf: { attractorMask: ['tree-crown', 'wide-crown', 'cone', 'columnar', 'weeping', 'heart'] } },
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
    { key: 'trunkWidthMm', label: 'Stammens tykkelse (mm)', type: 'range', min: 0.6, max: 10, step: 0.1, default: 2.2, showIf: { taperWithDoubleLines: true } },
    { key: 'barkLines', label: 'Barkstreker i stammen', type: 'range', min: 0, max: 6, step: 1, default: 0, showIf: { taperWithDoubleLines: true } },
    { type: 'heading', label: 'Blader og fyll i kronen' },
    { key: 'leafStyle', label: 'På grentuppene', type: 'select', options: ['none', 'dots', 'circles', 'leaves', 'blossoms', 'stars', 'mixed'], labels: { none: 'Ingenting', dots: 'Prikker', circles: 'Små sirkler', leaves: 'Blader', blossoms: 'Blomster', stars: 'Stjerner', mixed: 'Blandet' }, default: 'none' },
    { key: 'leafSizeMm', label: 'Størrelse (mm)', type: 'range', min: 0.5, max: 12, step: 0.1, default: 3, showIf: { leafStyle: '!none' } },
    { key: 'leafSizeJitter', label: 'Variasjon i størrelse', type: 'range', min: 0, max: 1, step: 0.01, default: 0.4, showIf: { leafStyle: '!none' } },
    { key: 'leafShare', label: 'Andel tupper med blad', type: 'range', min: 0.05, max: 1, step: 0.01, default: 0.7, showIf: { leafStyle: '!none' } },
    { key: 'leafOnBranches', label: 'Også blader langs grenene', type: 'range', min: 0, max: 1, step: 0.01, default: 0, showIf: { leafStyle: '!none' } },
    { key: 'crownFill', label: 'Fyll innenfor kronen', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none' },
    { key: 'crownFillSpacingMm', label: 'Fyll: avstand (mm)', type: 'range', min: 0.4, max: 8, step: 0.05, default: 1.5, showIf: { crownFill: '!none' } },
    { key: 'crownFillAngleDeg', label: 'Fyll: vinkel (grader)', type: 'range', min: 0, max: 180, step: 1, default: 60, showIf: { crownFill: '!none' } },
    { key: 'crownOutline', label: 'Tegn omriss rundt kronen', type: 'checkbox', default: false },
    { key: 'crownPaddingMm', label: 'Omriss og fyll: luft rundt grenene (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 4, showIf: (p) => p.crownOutline || (p.crownFill && p.crownFill !== 'none') },
    { key: 'crownWobble', label: 'Omriss: bølgete kant', type: 'range', min: 0, max: 1, step: 0.01, default: 0.3, showIf: (p) => p.crownOutline || (p.crownFill && p.crownFill !== 'none') },
    { key: 'drawGround', label: 'Bakkelinje med gress', type: 'checkbox', default: false },
    { key: 'separateLayers', label: 'Blader, fyll og bakke på egne lag', type: 'checkbox', default: true },
  ],
};

export function generate(ctx) {
  const { boundsMm: b, params: p, rng, noise, progress } = ctx;
  const own = ownFiller(ctx);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = Math.min(b.w, b.h) / 2;
  const k = (p.crownSizePct ?? 100) / 100;
  const ell = (x, y, ex, ey, rx, ry) => ((x - ex) / rx) ** 2 + ((y - ey) / ry) ** 2 < 1;
  const inMask = (x, y) => {
    const dx = (x - cx) / R;
    const dy = (y - cy) / R;
    const u = (x - cx) / (b.w * 0.5 * k), v = (y - b.y) / b.h; // v: 0 topp .. 1 bunn
    switch (p.attractorMask) {
      case 'wide-crown':
        return ell(x, y, cx, b.y + b.h * 0.36, b.w * 0.49 * k, b.h * 0.26 * k) && y < b.y + b.h * 0.62;
      case 'cone': {
        const t = (v - 0.04) / (0.78 * Math.min(1.15, k)); // spiss oppe, bred nede
        return t > 0 && t < 1 && Math.abs(u) < t * 0.85;
      }
      case 'columnar':
        return ell(x, y, cx, b.y + b.h * 0.4, b.w * 0.17 * k, b.h * 0.36 * Math.min(1.2, k));
      case 'weeping':
        // Kuppel øverst; de hengende rankene legges til etter vekst
        return ell(x, y, cx, b.y + b.h * 0.34, b.w * 0.44 * k, b.h * 0.24 * k) && y < b.y + b.h * 0.34;
      case 'heart': {
        const hx = (x - cx) / (b.w * 0.42 * k), hy = -((y - (b.y + b.h * 0.36)) / (b.h * 0.28 * k)) + 0.25;
        return (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3 < 0;
      }
      case 'circle':
        return dx * dx + dy * dy < 0.9;
      case 'tree-crown':
        return (dx / k) ** 2 + ((y - (b.y + b.h * 0.38)) / (b.h * 0.33 * k)) ** 2 < 0.85 && y < b.y + b.h * 0.72;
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
  // Hengende krone: stammen vokser rett opp til midt i kronen før greinene får velge retning
  if (p.attractorMask === 'weeping' && p.rootPosition === 'bottom') {
    const topY = b.y + b.h * 0.36;
    const roots = nodes.map((n, i) => i).filter((i) => nodes[i].parent < 0);
    for (const r0 of roots) {
      let cur = r0;
      while (nodes[cur].y > topY) {
        const nd = { x: nodes[cur].x + rng.range(-0.15, 0.15), y: nodes[cur].y - L, parent: cur, kids: 0 };
        nodes[cur].kids++;
        nodes.push(nd);
        cur = nodes.length - 1;
      }
    }
  }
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
  if (p.attractorMask === 'weeping') {
    // Hengende ranker fra tuppene: først litt utover, så rett ned som en sørgepil
    const n0 = nodes.length;
    for (let ni = 0; ni < n0; ni++) {
      const n = nodes[ni];
      if (n.kids !== 0 || rng.random() < 0.25) continue;
      const side = Math.sign(n.x - cx) || 1;
      const len = b.h * k * rng.range(0.12, 0.38) * (0.5 + Math.min(1, Math.abs(n.x - cx) / (b.w * 0.4)));
      const out = rng.range(1, 5) * side;
      const pts = [];
      const steps = Math.max(6, Math.round(len / 2));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        pts.push([n.x + out * Math.sin(t * Math.PI * 0.5) + 0.6 * Math.sin(t * 9 + n.x), n.y + len * t * t * 0.3 + len * t * 0.7]);
      }
      const keep = pts.filter(([, y]) => y < b.y + b.h - 1);
      if (keep.length > 1) main.push(keep);
      nodes.push({ x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], parent: ni, kids: 0, strand: true });
    }
  }
  const thick = [];
  if (p.taperWithDoubleLines) {
    const maxD = Math.max(...desc);
    const tw = p.trunkWidthMm ?? 2.2;
    for (const { pl, ws } of lines) {
      const off = pl.map((pt, k) => {
        const a = pl[Math.max(0, k - 1)];
        const c = pl[Math.min(pl.length - 1, k + 1)];
        const dx = c[0] - a[0];
        const dy = c[1] - a[1];
        const l = Math.hypot(dx, dy) || 1;
        return [dx / l, dy / l, Math.min(tw, tw * Math.sqrt(ws[k] / maxD) * 1.6)];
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
      // Barkstreker: korte linjer innenfor tykke grener
      const nb = Math.round(p.barkLines || 0);
      for (let q = 1; q <= nb; q++) {
        const f = (q / (nb + 1)) * 2 - 1;
        let cur = [];
        pl.forEach((pt, k) => {
          const w = off[k][2] / 2;
          if (w > 0.6 && rng.random() > 0.08) cur.push([pt[0] - off[k][1] * w * f * 0.8, pt[1] + off[k][0] * w * f * 0.8]);
          else {
            if (cur.length > 1) thick.push(cur);
            cur = [];
          }
        });
        if (cur.length > 1) thick.push(cur);
      }
    }
  }

  // --- Blader på tuppene ---
  const leaves = [];
  const style = p.leafStyle || 'none';
  const circ = (x, y, r, n = Math.max(8, Math.round(r * 10))) => Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)]);
  const leafAt = (x, y, ang, st, size) => {
    if (st === 'dots') {
      const r = Math.max(0.2, size * 0.15);
      leaves.push(circ(x, y, r));
      if (r > 0.5) leaves.push(circ(x, y, r * 0.45));
    } else if (st === 'circles') leaves.push(circ(x, y, size / 2));
    else if (st === 'leaves') {
      // Linseformet blad langs grenretningen, med midtnerve
      const L2 = size, W = size * 0.32, n = 10, ca = Math.cos(ang), sa = Math.sin(ang);
      const P = (t, s) => { const w = Math.sin(Math.PI * t) * W * s; const a = t * L2; return [x + ca * a - sa * w, y + sa * a + ca * w]; };
      const ring = [];
      for (let i = 0; i <= n; i++) ring.push(P(i / n, 1));
      for (let i = n - 1; i >= 0; i--) ring.push(P(i / n, -1));
      leaves.push(ring, [P(0, 0), P(0.85, 0)]);
    } else if (st === 'blossoms') {
      const r = size * 0.22;
      const rot = rng.random() * Math.PI;
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * 2 * Math.PI;
        leaves.push(circ(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5, r));
      }
      leaves.push(circ(x, y, r * 0.6));
    } else if (st === 'stars') {
      const rot = rng.random() * Math.PI;
      const ring = [];
      for (let i = 0; i <= 10; i++) {
        const a = rot + (i / 10) * 2 * Math.PI, rr = i % 2 ? size * 0.2 : size * 0.5;
        ring.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
      }
      leaves.push(ring);
    }
  };
  if (style !== 'none') {
    const kinds = ['dots', 'circles', 'leaves', 'blossoms', 'stars'];
    const sz = () => p.leafSizeMm * (1 + (rng.random() * 2 - 1) * (p.leafSizeJitter ?? 0.4) * 0.8);
    nodes.forEach((n, i) => {
      const tip = n.kids === 0;
      if (tip ? rng.random() > p.leafShare : rng.random() > (p.leafOnBranches || 0) * 0.25) return;
      if (!tip && desc[i] > 25) return;
      const par = n.parent >= 0 ? nodes[n.parent] : n;
      const ang = Math.atan2(n.y - par.y, n.x - par.x) + (tip ? 0 : (rng.random() < 0.5 ? 1 : -1) * 0.8);
      leafAt(n.x, n.y, ang + rng.range(-0.35, 0.35), style === 'mixed' ? rng.pick(kinds) : style, sz());
    });
  }

  // --- Kronens omriss (polart rundt grentuppene) til fyll og omriss ---
  const crownLines = [];
  const fillLines = [];
  if (p.crownOutline || (p.crownFill && p.crownFill !== 'none')) {
    const tips = nodes.filter((n) => n.kids === 0);
    if (tips.length > 2) {
      let mx = 0, my = 0;
      for (const t of tips) { mx += t.x; my += t.y; }
      mx /= tips.length; my /= tips.length;
      const N = 96;
      const rad = new Array(N).fill(0);
      for (const t of tips) {
        const a = Math.atan2(t.y - my, t.x - mx);
        const i = ((Math.round((a / (2 * Math.PI)) * N) % N) + N) % N;
        rad[i] = Math.max(rad[i], Math.hypot(t.x - mx, t.y - my));
      }
      // Tomme sektorer fylles fra naboene, så glattes det
      for (let pass = 0; pass < N; pass++) for (let i = 0; i < N; i++) if (!rad[i]) rad[i] = Math.max(rad[(i + 1) % N], rad[(i + N - 1) % N]) * 0.98;
      let sm = rad;
      for (let pass = 0; pass < 3; pass++) sm = sm.map((r, i) => Math.max(r, (sm[(i + N - 1) % N] + 2 * r + sm[(i + 1) % N]) / 4));
      const pad = p.crownPaddingMm ?? 4;
      const wob = p.crownWobble ?? 0.3;
      const ring = [];
      const M = 240;
      for (let j = 0; j < M; j++) {
        const t = (j / M) * N;
        const i0 = Math.floor(t) % N, i1 = (i0 + 1) % N, f = t - Math.floor(t);
        const r0 = sm[i0] * (1 - f) + sm[i1] * f;
        const a = (j / M) * 2 * Math.PI;
        const r = r0 + pad + wob * pad * (noise.noise01(Math.cos(a) * 1.3 + 50, Math.sin(a) * 1.3 + 50) * 2 - 1) + wob * 1.2 * Math.sin(a * 23);
        ring.push([mx + Math.cos(a) * r, my + Math.sin(a) * r]);
      }
      ring.push(ring[0]);
      if (p.crownOutline) crownLines.push(ring);
      if (p.crownFill && p.crownFill !== 'none') {
        const angle = (p.crownFillAngleDeg * Math.PI) / 180;
        const split = p.separateLayers !== false;
        own.fill({ to: fillLines, layer: split ? 2 : 0, name: split ? 'Krone' : 'Greiner', rings: [ring], pattern: p.crownFill, spacing: p.crownFillSpacingMm, angle, extra: { insetMm: 0.4 }, draw: () => patternFill(ring, p.crownFill, p.crownFillSpacingMm, angle, rng, noise, { insetMm: 0.4 }) });
      }
    }
  }

  // --- Bakke ---
  const ground = [];
  if (p.drawGround) {
    const roots = nodes.filter((n) => n.parent < 0);
    const gy = Math.max(...roots.map((n) => n.y));
    const line = [];
    for (let x = b.x; x <= b.x + b.w + 0.01; x += 2) line.push([x, gy + 0.8 * (noise.noise01(x * 0.05, 9) - 0.5)]);
    ground.push(line);
    for (let x = b.x + 1; x < b.x + b.w; x += rng.range(0.8, 2.6)) {
      const h = rng.range(1, 4), lean = rng.range(-1, 1);
      const y0 = gy + 0.8 * (noise.noise01(x * 0.05, 9) - 0.5);
      ground.push([[x, y0], [x + lean * 0.5, y0 - h * 0.6], [x + lean, y0 - h]]);
    }
  }

  const clipB = (arr) => arr.map((pl) => pl.map(([x, y]) => [Math.min(b.x + b.w, Math.max(b.x, x)), Math.min(b.y + b.h, Math.max(b.y, y))]));
  if (p.separateLayers === false) return [{ layerIndex: 0, name: 'Greiner', polylines: [...main, ...thick, ...leaves, ...crownLines, ...fillLines, ...ground] }, ...own.guides];
  return [
    { layerIndex: 0, name: 'Greiner', polylines: [...main, ...thick] },
    { layerIndex: 1, name: 'Blader', polylines: leaves },
    { layerIndex: 2, name: 'Krone', polylines: [...crownLines, ...fillLines] },
    { layerIndex: 3, name: 'Bakke', polylines: clipB(ground) },
  ].filter((l) => l.polylines.length).concat(own.guides);
}
