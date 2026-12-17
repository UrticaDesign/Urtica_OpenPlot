// generators/flowField.js
// Flow Field (Perlin / Curl / Vortex / Dipol / Sinus) med minimumsavstand via spatial hash.

import { SpatialHash } from '../core/spatialHash.js';

export const meta = {
  id: 'flowField',
  name: 'Flow Field',
  category: 'Flyt og felter',
  params: [
    { key: 'fieldType', label: 'Felttype', type: 'select', options: ['perlin', 'curl', 'radial-vortex', 'dipole', 'sine-waves'], default: 'curl' },
    { key: 'spawnMode', label: 'Startpunkter', type: 'select', options: ['random', 'grid', 'poisson-disc', 'edges', 'center-ring'], default: 'poisson-disc' },
    { key: 'particleCount', label: 'Antall partikler', type: 'range', min: 100, max: 3000, step: 10, default: 900 },
    { key: 'maxSteps', label: 'Maks steg', type: 'range', min: 10, max: 250, step: 1, default: 120 },
    { key: 'stepLengthMm', label: 'Steglengde (mm)', type: 'range', min: 0.3, max: 3.0, step: 0.05, default: 0.8 },
    { key: 'noiseScale', label: 'Støyskala', type: 'range', min: 0.002, max: 0.05, step: 0.001, default: 0.012 },
    { key: 'octaves', label: 'Oktaver', type: 'range', min: 1, max: 4, step: 1, default: 2, showIf: { fieldType: '!sine-waves' } },
    { key: 'turbulence', label: 'Turbulens', type: 'range', min: 0.5, max: 8.0, step: 0.1, default: 2.0 },
    { key: 'angleOffsetDeg', label: 'Vinkelforskyvning (°)', type: 'range', min: 0, max: 360, step: 1, default: 0 },
    { key: 'angleQuantizeSteps', label: 'Vinkelkvantisering', type: 'select', options: [0, 4, 6, 8, 12], default: 0 },
    { key: 'minSpacingMm', label: 'Min. avstand (mm)', type: 'range', min: 0, max: 5, step: 0.05, default: 1.2 },
    { key: 'minPathLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 1, max: 20, step: 0.5, default: 4 },
    { key: 'bidirectional', label: 'Begge retninger', type: 'checkbox', default: true },
    { key: 'boundaryMode', label: 'Kant', type: 'select', options: ['stop', 'clip'], default: 'stop' },
    { key: 'layerMode', label: 'Lagfordeling', type: 'select', options: ['single', 'by-angle', 'by-length', 'random'], default: 'single' },
  ],
};

export function generate({ boundsMm, params: p, rng, noise, progress }) {
  const { x: bx, y: by, w: bw, h: bh } = boundsMm;
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const layerCount = p.layerCount || 1;
  const offset = (p.angleOffsetDeg * Math.PI) / 180;
  const nopts = { type: 'simplex', octaves: p.octaves, persistence: 0.5, lacunarity: 2 };
  const s = p.noiseScale;

  // Poler for dipolfelt
  const poles = [
    { x: cx - bw * 0.2, y: cy, q: 1 },
    { x: cx + bw * 0.2, y: cy, q: -1 },
  ];

  function angleAt(x, y) {
    let a;
    switch (p.fieldType) {
      case 'curl': {
        const e = 0.5; // mm
        const psi = (xx, yy) => noise.fbm2(xx * s, yy * s, nopts);
        const dPdx = (psi(x + e, y) - psi(x - e, y)) / (2 * e);
        const dPdy = (psi(x, y + e) - psi(x, y - e)) / (2 * e);
        a = Math.atan2(-dPdx, dPdy) + noise.fbm2(x * s * 0.5 + 50, y * s * 0.5, nopts) * (p.turbulence - 0.5) * 0.3;
        break;
      }
      case 'radial-vortex': {
        const base = Math.atan2(y - cy, x - cx) + Math.PI / 2;
        a = base + noise.fbm2(x * s, y * s, nopts) * p.turbulence * 0.5;
        break;
      }
      case 'dipole': {
        let vx = 0;
        let vy = 0;
        for (const pole of poles) {
          const ddx = x - pole.x;
          const ddy = y - pole.y;
          const r2 = ddx * ddx + ddy * ddy + 1;
          const r = Math.sqrt(r2);
          vx += (pole.q * ddx) / (r2 * r);
          vy += (pole.q * ddy) / (r2 * r);
        }
        a = Math.atan2(vy, vx) + noise.fbm2(x * s, y * s, nopts) * (p.turbulence - 0.5) * 0.15;
        break;
      }
      case 'sine-waves': {
        const f = s * 10;
        a = Math.sin(x * f) * p.turbulence * 0.5 + Math.cos(y * f * 1.3) * p.turbulence * 0.5;
        break;
      }
      case 'perlin':
      default:
        a = noise.fbm2(x * s, y * s, { ...nopts, type: 'perlin' }) * Math.PI * p.turbulence;
    }
    a += offset;
    const q = Number(p.angleQuantizeSteps) || 0;
    if (q > 0) {
      const stepA = (Math.PI * 2) / q;
      a = Math.round(a / stepA) * stepA;
    }
    return a;
  }

  // Startpunkter
  const seeds = [];
  const N = Math.round(p.particleCount);
  switch (p.spawnMode) {
    case 'grid': {
      const cols = Math.max(1, Math.round(Math.sqrt((N * bw) / bh)));
      const rows = Math.max(1, Math.round(N / cols));
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) seeds.push([bx + ((c + 0.5) * bw) / cols, by + ((r + 0.5) * bh) / rows]);
      break;
    }
    case 'poisson-disc': {
      const minD = Math.sqrt((bw * bh) / N) * 0.75;
      const ph = new SpatialHash(minD);
      let tries = 0;
      while (seeds.length < N && tries < N * 30) {
        tries++;
        const x = rng.range(bx, bx + bw);
        const y = rng.range(by, by + bh);
        if (!ph.hasNear(x, y, minD)) {
          ph.insert(x, y, null);
          seeds.push([x, y]);
        }
      }
      break;
    }
    case 'edges': {
      for (let i = 0; i < N; i++) {
        const t = rng.random();
        const side = rng.int(0, 3);
        if (side === 0) seeds.push([bx + t * bw, by]);
        else if (side === 1) seeds.push([bx + bw, by + t * bh]);
        else if (side === 2) seeds.push([bx + t * bw, by + bh]);
        else seeds.push([bx, by + t * bh]);
      }
      break;
    }
    case 'center-ring': {
      const R = Math.min(bw, bh) * 0.15;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const r = R * (0.6 + 0.4 * rng.random());
        seeds.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      break;
    }
    case 'random':
    default:
      for (let i = 0; i < N; i++) seeds.push([rng.range(bx, bx + bw), rng.range(by, by + bh)]);
  }

  // Integrasjon med minimumsavstand
  const spacing = p.minSpacingMm;
  const hash = spacing > 0 ? new SpatialHash(Math.max(spacing, 0.5)) : null;
  const pad = p.boundaryMode === 'clip' ? Math.max(bw, bh) * 0.1 : 0;
  const inside = (x, y) => x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bh + pad;

  const results = [];
  let lineId = 0;
  for (let si = 0; si < seeds.length; si++) {
    const [sx, sy] = seeds[si];
    if ((si & 31) === 0) progress?.(si / seeds.length);
    if (hash && hash.hasNear(sx, sy, spacing)) continue;
    const id = lineId++;
    const trace = (dir) => {
      const pts = [];
      let x = sx;
      let y = sy;
      for (let k = 0; k < p.maxSteps; k++) {
        const a = angleAt(x, y);
        const nx = x + Math.cos(a) * p.stepLengthMm * dir;
        const ny = y + Math.sin(a) * p.stepLengthMm * dir;
        if (!inside(nx, ny)) break;
        if (hash && hash.hasNear(nx, ny, spacing, (e) => e.item !== id)) break;
        pts.push([nx, ny]);
        x = nx;
        y = ny;
      }
      return pts;
    };
    const fwd = trace(1);
    const back = p.bidirectional ? trace(-1) : [];
    const pl = back.reverse().concat([[sx, sy]], fwd);
    if (pl.length < 2) continue;
    let len = 0;
    for (let i = 1; i < pl.length; i++) len += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    if (len < p.minPathLengthMm) continue;
    if (hash) for (const pt of pl) hash.insert(pt[0], pt[1], id);
    results.push({ pl, len });
  }

  // Lagfordeling
  const maxLen = results.reduce((m, r) => Math.max(m, r.len), 1);
  const layers = new Map();
  for (const { pl, len } of results) {
    let li = 0;
    if (layerCount > 1) {
      if (p.layerMode === 'by-angle') {
        const a = Math.atan2(pl[pl.length - 1][1] - pl[0][1], pl[pl.length - 1][0] - pl[0][0]);
        const u = ((a % Math.PI) + Math.PI) % Math.PI; // retning uten fortegn
        li = Math.min(layerCount - 1, Math.floor((u / Math.PI) * layerCount));
      } else if (p.layerMode === 'by-length') {
        li = Math.min(layerCount - 1, Math.floor((len / maxLen) * layerCount));
      } else if (p.layerMode === 'random') {
        li = rng.int(0, layerCount - 1);
      }
    }
    if (!layers.has(li)) layers.set(li, []);
    layers.get(li).push(pl);
  }
  return [...layers.entries()].map(([layerIndex, polylines]) => ({ layerIndex, color: '#000000', polylines }));
}
