// generators/isometric.js
// Isometriske blokker (Kategori 7 #2): et høydekart av søyler (støyterreng, by, trappepyramider,
// bølger eller løse terninger) tegnet i isometrisk projeksjon. Hver synlig enhetsflate fylles i en
// dybdebuffer; kanter mellom flater i samme plan kan slås sammen, og sideflatene kan skraveres.

import { createDepthBuffer, fillPolygon, visibleRuns } from '../core/raster.js';
import { DEG } from '../core/machine.js';
import { roundedBox, renderMesh } from '../core/mesh3d.js';

export const meta = {
  id: 'isometric',
  name: 'Isometriske blokker',
  category: '3D og romlig',
  params: [
    { key: 'mode', label: 'Motiv', type: 'select', options: ['noise-terrain', 'city', 'stepped-pyramid', 'waves', 'random-voxels'], labels: { 'noise-terrain': 'Terreng (støy)', city: 'By med tårn', 'stepped-pyramid': 'Trappepyramider', waves: 'Bølger', 'random-voxels': 'Løse terninger' }, default: 'noise-terrain' },
    { key: 'cols', label: 'Søyler bortover', type: 'range', min: 3, max: 60, step: 1, default: 18 },
    { key: 'rows', label: 'Søyler innover', type: 'range', min: 3, max: 60, step: 1, default: 18 },
    { key: 'maxHeight', label: 'Største høyde (blokker)', type: 'range', min: 1, max: 30, step: 1, default: 8 },
    { key: 'heightUnit', label: 'Blokkhøyde (andel av bredden)', type: 'range', min: 0.2, max: 2, step: 0.05, default: 0.5 },
    { key: 'noiseScale', label: 'Støyskala', type: 'range', min: 0.02, max: 0.5, step: 0.01, default: 0.12, showIf: { mode: ['noise-terrain', 'waves'] } },
    { key: 'emptyChance', label: 'Tomme felt', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0.25, showIf: { mode: ['city', 'random-voxels'] } },
    { key: 'rounding', label: 'Avrundede kanter (0 = skarpe)', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0, help: 'Runde blokker: kantene blir buede, og skyggen følger buen.' },
    { key: 'roundEach', label: 'Avrund', type: 'select', options: ['column', 'block'], labels: { column: 'Hver søyle', block: 'Hver enkelt blokk' }, default: 'column', showIf: { rounding: '!0' } },
    { key: 'roundSmoothness', label: 'Jevnhet i buen', type: 'range', min: 2, max: 8, step: 1, default: 4, showIf: { rounding: '!0' } },
    { key: 'mergeFlat', label: 'Slå sammen flater i samme plan', type: 'checkbox', default: true, showIf: { rounding: '0' } },
    { key: 'heading1', label: 'Skravering', type: 'heading' },
    { key: 'shadeRightMm', label: 'Høyre sideflater, linjeavstand (0 = av)', type: 'range', min: 0, max: 5, step: 0.1, default: 1.2, showIf: { rounding: '0' } },
    { key: 'shadeLeftMm', label: 'Venstre sideflater, linjeavstand (0 = av)', type: 'range', min: 0, max: 5, step: 0.1, default: 0, showIf: { rounding: '0' } },
    { key: 'shadeTopMm', label: 'Toppflater, linjeavstand (0 = av)', type: 'range', min: 0, max: 5, step: 0.1, default: 0, showIf: { rounding: '0' } },
    { key: 'roundShadeMm', label: 'Skygge, linjeavstand (0 = av)', type: 'range', min: 0, max: 4, step: 0.05, default: 1, showIf: { rounding: '!0' } },
    { key: 'roundShadeLevels', label: 'Skygge, tonetrinn (kryss)', type: 'range', min: 1, max: 4, step: 1, default: 2, showIf: { rounding: '!0' } },
    { key: 'roundLightDeg', label: 'Lyset fra siden (°)', type: 'range', min: -180, max: 180, step: 1, default: -40, showIf: { rounding: '!0' } },
    { key: 'rotationDeg', label: 'Rotasjon av hele bildet (°)', type: 'range', min: -180, max: 180, step: 1, default: 0 },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'outline-shading'], labels: { single: 'Ett lag', 'outline-shading': 'Kanter og skravering hver for seg' }, default: 'outline-shading' },
  ],
};

function heights(p, rng, noise) {
  const C = Math.round(p.cols);
  const R = Math.round(p.rows);
  const M = Math.round(p.maxHeight);
  const h = Array.from({ length: C }, () => new Int32Array(R));
  const peaks = [];
  if (p.mode === 'stepped-pyramid') {
    const n = 1 + rng.int(0, 3);
    for (let k = 0; k < n; k++) peaks.push([rng.range(0.2, 0.8) * C, rng.range(0.2, 0.8) * R, rng.int(Math.ceil(M / 2), M)]);
  }
  for (let i = 0; i < C; i++)
    for (let j = 0; j < R; j++) {
      let v = 0;
      if (p.mode === 'noise-terrain') {
        const n = noise.fbm2(i * p.noiseScale + 3.7, j * p.noiseScale - 8.1, { type: 'simplex', octaves: 3, persistence: 0.5, lacunarity: 2 });
        v = Math.round(((n + 1) / 2) * M * 1.2 - M * 0.1);
      } else if (p.mode === 'city') {
        const street = i % 5 === 4 || j % 5 === 4;
        if (!street && rng.random() >= p.emptyChance * 0.5) {
          const centre = 1 - Math.hypot(i / C - 0.5, j / R - 0.5) * 1.6;
          v = Math.max(1, Math.round(M * Math.max(0.1, centre) * rng.range(0.3, 1) ** 1.5));
        }
      } else if (p.mode === 'stepped-pyramid') {
        for (const [px, py, ph] of peaks) {
          const stepW = Math.max(1, (Math.min(C, R) * 0.3) / ph);
          v = Math.max(v, ph - Math.floor(Math.max(Math.abs(i + 0.5 - px), Math.abs(j + 0.5 - py)) / stepW));
        }
        v = Math.round(v);
      } else if (p.mode === 'waves') {
        const f = p.noiseScale * 3;
        v = Math.round((M / 2) * (1 + 0.5 * Math.sin(i * f + noise.simplex2(i * 0.05, j * 0.05) * 2) + 0.5 * Math.cos(j * f * 0.8)));
      } else {
        v = rng.random() < p.emptyChance ? 0 : rng.int(1, M);
      }
      h[i][j] = Math.max(0, Math.min(M, v));
    }
  return h;
}

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const H = heights(p, rng, noise);
  if (p.rounding > 0) return roundedBlocks(H, b, p);
  const C = H.length;
  const R = H[0].length;
  const U = p.heightUnit;
  const at = (i, j) => (i < 0 || j < 0 || i >= C || j >= R ? -1 : H[i][j]);

  // Enhetsflater: type 0 = topp (z = k), 1 = høyre side (+x), 2 = venstre side (+y). Hjørner i heltall (i, j, k).
  const faces = [];
  for (let i = 0; i < C; i++)
    for (let j = 0; j < R; j++) {
      const k = H[i][j];
      faces.push({ t: 0, q: [[i, j, k], [i + 1, j, k], [i + 1, j + 1, k], [i, j + 1, k]] });
      for (let z = Math.max(0, at(i + 1, j)); z < k; z++) faces.push({ t: 1, q: [[i + 1, j, z], [i + 1, j + 1, z], [i + 1, j + 1, z + 1], [i + 1, j, z + 1]] });
      for (let z = Math.max(0, at(i, j + 1)); z < k; z++) faces.push({ t: 2, q: [[i, j + 1, z], [i + 1, j + 1, z], [i + 1, j + 1, z + 1], [i, j + 1, z + 1]] });
    }

  // Kanter: innenfor hver flatetype strykes kanter som deles av to flater i samme plan
  const edges = new Map();
  const key = (a, c) => {
    const s1 = a.join(',');
    const s2 = c.join(',');
    return s1 < s2 ? s1 + '|' + s2 : s2 + '|' + s1;
  };
  const perType = [new Map(), new Map(), new Map()];
  for (const f of faces)
    for (let e = 0; e < 4; e++) {
      const a = f.q[e];
      const c = f.q[(e + 1) % 4];
      // Plankoordinat i nøkkelen, så bare flater i samme plan kan oppheve hverandre
      const plane = f.t === 0 ? 'z' + a[2] : f.t === 1 ? 'x' + a[0] : 'y' + a[1];
      const kk = plane + ':' + key(a, c);
      const m = perType[f.t];
      const prev = m.get(kk);
      m.set(kk, prev ? { a, c, n: prev.n + 1 } : { a, c, n: 1 });
    }
  for (const m of perType)
    for (const { a, c, n } of m.values()) if (!p.mergeFlat || n === 1) edges.set(key(a, c), [a, c]);

  // Isometrisk projeksjon; w = x + y + z (større = nærmere betrakteren)
  const rot = p.rotationDeg * DEG;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const c30 = Math.cos(30 * DEG);
  const proj = ([x, y, k]) => {
    const z = k * U;
    const sx = (x - y) * c30;
    const sy = (x + y) * 0.5 - z;
    return [sx * cr - sy * sr, sx * sr + sy * cr, x + y + z];
  };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of faces)
    for (const v of f.q) {
      const [x, y] = proj(v);
      (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
    }
  const sc = Math.min((b.w * 0.96) / Math.max(1e-9, x1 - x0), (b.h * 0.96) / Math.max(1e-9, y1 - y0));
  const ox = b.x + b.w / 2 - ((x0 + x1) / 2) * sc;
  const oy = b.y + b.h / 2 - ((y0 + y1) / 2) * sc;
  const P = (v) => {
    const [x, y, w] = proj(v);
    return [ox + x * sc, oy + y * sc, w];
  };

  const buf = createDepthBuffer({ x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4 }, 0.25);
  for (const f of faces) fillPolygon(buf, f.q.map(P));
  const tol = 0.02;

  const outline = [];
  for (const [a, c] of edges.values()) for (const run of visibleRuns(buf, [P(a), P(c)], { tol, stepMm: 0.2 })) outline.push(run);

  // Skravering: linjer på flatene i et fast mønster (sammenhengende over naboflater)
  const shading = [];
  const hatch = (t, spacingMm) => {
    if (!(spacingMm > 0)) return;
    const step = spacingMm / sc; // i verdensenheter langs flaten (omtrent)
    for (const f of faces) {
      if (f.t !== t) continue;
      const [A, , , D] = f.q;
      if (t === 1) {
        // Høyre side: loddrette linjer langs y
        for (let y = Math.ceil(A[1] / step) * step; y < A[1] + 1 - 1e-9; y += step)
          if (y > A[1] + 1e-9) shading.push([[A[0], y, A[2]], [A[0], y, D[2]]]);
      } else if (t === 2) {
        // Venstre side: vannrette linjer langs x, avstand i høyden
        const stepZ = step / U;
        for (let z = Math.ceil(A[2] / stepZ) * stepZ; z < A[2] + 1 - 1e-9; z += stepZ)
          if (z > A[2] + 1e-9) shading.push([[A[0], A[1], z], [A[0] + 1, A[1], z]]);
      } else {
        // Toppflater: diagonale linjer (x - y = konst.)
        const [x, y, k] = A;
        for (let d = Math.ceil((x - y - 1) / step) * step; d < x - y + 1; d += step) {
          const lo = Math.max(x, y + d);
          const hi = Math.min(x + 1, y + 1 + d);
          if (hi - lo > 1e-6) shading.push([[lo, lo - d, k], [hi, hi - d, k]]);
        }
      }
    }
  };
  hatch(1, p.shadeRightMm);
  hatch(2, p.shadeLeftMm);
  hatch(0, p.shadeTopMm);
  const shadeLines = [];
  for (const [a, c] of shading) for (const run of visibleRuns(buf, [P(a), P(c)], { tol, stepMm: 0.2, minRunMm: 0.3 })) shadeLines.push(run);

  if (p.layerMode === 'outline-shading')
    return [
      { layerIndex: 0, name: 'Kanter', polylines: outline },
      { layerIndex: 1, name: 'Skravering', polylines: shadeLines },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Blokker', polylines: [...outline, ...shadeLines] }];
}

/** Avrundede blokker: hver søyle (eller blokk) som en avrundet boks i et trekantnett, tegnet med omriss og myk skygge. */
function roundedBlocks(H, b, p) {
  const C = H.length;
  const R = H[0].length;
  const U = p.heightUnit;
  const boxes = [];
  for (let i = 0; i < C; i++)
    for (let j = 0; j < R; j++) {
      const k = H[i][j];
      if (k <= 0) continue;
      if (p.roundEach === 'block') for (let z = 0; z < k; z++) boxes.push([[i, j, z * U], [i + 1, j + 1, (z + 1) * U]]);
      else boxes.push([[i, j, 0], [i + 1, j + 1, k * U]]);
    }
  // Grunnflaten: tomme felt får en tynn plate så terrenget ikke svever
  const steps = Math.max(2, Math.min(8, Math.round(p.roundSmoothness)));
  const meshes = boxes.map(([lo, hi]) => roundedBox(lo, hi, p.rounding * Math.min(1, hi[2] - lo[2]), boxes.length > 600 ? Math.min(steps, 3) : steps));
  // Slå sammen; bytt x og y (samme speilvending som de skarpe blokkene) og snu omløpet tilsvarende
  let nP = 0;
  let nT = 0;
  for (const m of meshes) (nP += m.P.length), (nT += m.T.length);
  const P = new Float32Array(nP);
  const T = new Uint32Array(nT);
  let po = 0;
  let to = 0;
  for (const m of meshes) {
    for (let v = 0; v < m.P.length; v += 3) {
      P[po + v] = m.P[v + 1];
      P[po + v + 1] = m.P[v];
      P[po + v + 2] = m.P[v + 2];
    }
    const base = po / 3;
    for (let t = 0; t < m.T.length; t += 3) {
      T[to + t] = m.T[t] + base;
      T[to + t + 1] = m.T[t + 2] + base;
      T[to + t + 2] = m.T[t + 1] + base;
    }
    po += m.P.length;
    to += m.T.length;
  }
  const r = renderMesh({ P, T }, b, {
    camera: { yawDeg: -135, elevationDeg: 35.264, rollDeg: p.rotationDeg, perspective: 0 },
    edges: 'feature',
    featureDeg: 50,
    fill: 0.96,
    hatch: p.roundShadeMm > 0 ? { levels: p.roundShadeLevels, spacingMm: p.roundShadeMm, angleDeg: 60, lightYawDeg: p.roundLightDeg, lightElevDeg: 40, ambient: 0.2, smooth: true } : null,
    depthTol: 0.004,
  });
  if (p.layerMode === 'outline-shading')
    return [
      { layerIndex: 0, name: 'Kanter', polylines: r.edges },
      { layerIndex: 1, name: 'Skravering', polylines: r.hatch },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Blokker', polylines: [...r.edges, ...r.hatch] }];
}
