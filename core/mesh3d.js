// core/mesh3d.js
// Trekantnett i 3D for plotter: innebygde modeller (platonske og arkimediske legemer, geodetisk kule,
// Menger-svamp, avrundede bokser), lesing av STL (binær og ASCII) og OBJ, og tegning med skjulte linjer:
// kanter (knekk, silhuett, alle), skyggeskravering som følger flaten (lys og vinkel), og snitt
// (parallelle plan, som lagene i en 3D-printer). DOM-fri; brukes i workeren.

import { createDepthBuffer, fillTriangle, visibleRuns } from './raster.js';

const DEG = Math.PI / 180;
const PHI = (1 + Math.sqrt(5)) / 2;

// ---------------------------------------------------------------- nett

/** Lager et nett fra en flat liste med trekanter (9 tall per trekant). Like punkter slås sammen. */
export function meshFromTriangles(flat, weldTol = 1e-5) {
  const n = Math.floor(flat.length / 9);
  let lo = [Infinity, Infinity, Infinity];
  let hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 9; i += 3)
    for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], flat[i + k])), (hi[k] = Math.max(hi[k], flat[i + k]));
  const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
  const q = 1 / (size * weldTol);
  const index = new Map();
  const P = [];
  const T = new Uint32Array(n * 3);
  let m = 0;
  for (let t = 0; t < n; t++) {
    const ids = [];
    for (let c = 0; c < 3; c++) {
      const o = t * 9 + c * 3;
      const key = `${Math.round(flat[o] * q)},${Math.round(flat[o + 1] * q)},${Math.round(flat[o + 2] * q)}`;
      let id = index.get(key);
      if (id === undefined) {
        id = P.length / 3;
        index.set(key, id);
        P.push(flat[o], flat[o + 1], flat[o + 2]);
      }
      ids.push(id);
    }
    if (ids[0] === ids[1] || ids[1] === ids[2] || ids[0] === ids[2]) continue; // degenerert
    T[m++] = ids[0];
    T[m++] = ids[1];
    T[m++] = ids[2];
  }
  return { P: new Float32Array(P), T: T.slice(0, m) };
}

/** Lager et nett fra punkter og mangekanter (flater). Kantene mellom trekantene i en flate merkes som indre. */
function meshFromPolygons(points, faces) {
  const P = new Float32Array(points.flat());
  const T = [];
  const inner = new Set();
  const nv = points.length;
  for (const f of faces) {
    for (let i = 1; i + 1 < f.length; i++) {
      T.push(f[0], f[i], f[i + 1]);
      if (i > 1) inner.add(edgeKey(f[0], f[i], nv));
    }
  }
  return { P, T: new Uint32Array(T), inner };
}

const edgeKey = (a, b, nv) => (a < b ? a * nv + b : b * nv + a);

/** Slår sammen flere nett til ett. */
function mergeMeshes(list) {
  let nP = 0;
  let nT = 0;
  for (const m of list) (nP += m.P.length), (nT += m.T.length);
  const P = new Float32Array(nP);
  const T = new Uint32Array(nT);
  let po = 0;
  let to = 0;
  for (const m of list) {
    P.set(m.P, po);
    const base = po / 3;
    for (let i = 0; i < m.T.length; i++) T[to + i] = m.T[i] + base;
    po += m.P.length;
    to += m.T.length;
  }
  return { P, T };
}

// ---------------------------------------------------------------- konvekse legemer

/** Konveks hull for få punkter (brute force): flater som mangekanter med riktig omløpsretning. */
export function convexHull3d(pts) {
  const n = pts.length;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const c = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / n);
  let scale = 0;
  for (const p of pts) scale = Math.max(scale, Math.hypot(...sub(p, c)));
  const eps = 1e-6 * scale;
  const planes = new Map();
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        let nr = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i]));
        const len = Math.hypot(...nr);
        if (len < 1e-9 * scale * scale) continue;
        nr = nr.map((v) => v / len);
        let d = dot(nr, pts[i]);
        if (dot(nr, c) > d) (nr = nr.map((v) => -v)), (d = -d);
        let ok = true;
        for (let m = 0; m < n && ok; m++) if (dot(nr, pts[m]) > d + eps) ok = false;
        if (!ok) continue;
        const key = nr.map((v) => Math.round(v * 1e4)).join(',') + ',' + Math.round((d / scale) * 1e4);
        if (!planes.has(key)) planes.set(key, { nr, d });
      }
  const faces = [];
  for (const { nr, d } of planes.values()) {
    const ids = [];
    for (let m = 0; m < n; m++) if (Math.abs(dot(nr, pts[m]) - d) <= eps * 10) ids.push(m);
    if (ids.length < 3) continue;
    const fc = [0, 1, 2].map((k) => ids.reduce((s, id) => s + pts[id][k], 0) / ids.length);
    // Grunnvektorer i planet
    const ref = Math.abs(nr[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = cross(nr, ref);
    const ul = Math.hypot(...u);
    u = u.map((v) => v / ul);
    const v = cross(nr, u);
    ids.sort((a, b) => {
      const pa = sub(pts[a], fc);
      const pb = sub(pts[b], fc);
      return Math.atan2(dot(pa, v), dot(pa, u)) - Math.atan2(dot(pb, v), dot(pb, u));
    });
    faces.push(ids);
  }
  return faces;
}

const perms = (a) => {
  const out = [];
  const idx = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of idx) out.push([a[p[0]], a[p[1]], a[p[2]]]);
  return out;
};
const cyclic = (a) => [[a[0], a[1], a[2]], [a[1], a[2], a[0]], [a[2], a[0], a[1]]];
const signs = (a) => {
  const out = [];
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) out.push([a[0] * sx, a[1] * sy, a[2] * sz]);
  return out;
};
function uniq(list) {
  const seen = new Map();
  for (const p of list) seen.set(p.map((v) => Math.round(v * 1e6)).join(','), p);
  return [...seen.values()];
}

const POLY_POINTS = {
  tetrahedron: () => [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
  cube: () => signs([1, 1, 1]),
  octahedron: () => uniq(perms([1, 0, 0]).flatMap(signs)),
  dodecahedron: () => uniq([...signs([1, 1, 1]), ...cyclic([0, 1 / PHI, PHI]).flatMap(signs)]),
  icosahedron: () => uniq(cyclic([0, 1, PHI]).flatMap(signs)),
  cuboctahedron: () => uniq(perms([1, 1, 0]).flatMap(signs)),
  icosidodecahedron: () => uniq([...cyclic([0, 0, PHI]).flatMap(signs), ...cyclic([0.5, PHI / 2, (PHI * PHI) / 2]).flatMap(signs)]),
  truncatedOctahedron: () => uniq(perms([0, 1, 2]).flatMap(signs)),
  truncatedIcosahedron: () => uniq([...cyclic([0, 1, 3 * PHI]), ...cyclic([1, 2 + PHI, 2 * PHI]), ...cyclic([PHI, 2, PHI ** 3])].flatMap(signs)),
  rhombicuboctahedron: () => uniq(perms([1, 1, 1 + Math.SQRT2]).flatMap(signs)),
  truncatedCube: () => uniq(perms([Math.SQRT2 - 1, 1, 1]).flatMap(signs)),
};

export const MODEL_IDS = ['tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron', 'cuboctahedron', 'truncatedOctahedron', 'truncatedCube', 'rhombicuboctahedron', 'icosidodecahedron', 'truncatedIcosahedron', 'geodesic', 'stellaOctangula', 'menger', 'roundedCube', 'gem'];
export const MODEL_LABELS = {
  tetrahedron: 'Tetraeder (4 flater)',
  cube: 'Terning (kube)',
  octahedron: 'Oktaeder (8 flater)',
  dodecahedron: 'Dodekaeder (12 femkanter)',
  icosahedron: 'Ikosaeder (20 trekanter)',
  cuboctahedron: 'Kuboktaeder',
  truncatedOctahedron: 'Avkortet oktaeder',
  truncatedCube: 'Avkortet kube',
  rhombicuboctahedron: 'Rombekuboktaeder',
  icosidodecahedron: 'Ikosidodekaeder',
  truncatedIcosahedron: 'Fotball (avkortet ikosaeder)',
  geodesic: 'Geodetisk kule',
  stellaOctangula: 'Stjerneoktaeder (to tetraedre)',
  menger: 'Menger-svamp',
  roundedCube: 'Avrundet terning',
  gem: 'Slipt edelsten',
};

/** Innebygd modell som nett med merkede indre kanter. detail styrer geodetisk kule og Menger-nivå. */
export function builtinModel(id, detail = 2) {
  if (POLY_POINTS[id]) {
    const pts = POLY_POINTS[id]();
    return meshFromPolygons(pts, convexHull3d(pts));
  }
  if (id === 'geodesic') return geodesicSphere(Math.max(1, Math.min(4, Math.round(detail))));
  if (id === 'stellaOctangula') {
    const a = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    const b = a.map((p) => p.map((v) => -v));
    const m1 = meshFromPolygons(a, convexHull3d(a));
    const m2 = meshFromPolygons(b, convexHull3d(b));
    return mergeMeshes([m1, m2]);
  }
  if (id === 'menger') return mengerSponge(Math.max(1, Math.min(3, Math.round(detail))));
  if (id === 'roundedCube') return roundedBox([0, 0, 0], [1, 1, 1], 0.12 + 0.08 * detail, 4);
  if (id === 'gem') return gemMesh(8 + Math.round(detail) * 4);
  return builtinModel('cube');
}

function geodesicSphere(freq) {
  // Ikosaeder delt opp: hver trekant i freq² små trekanter, punktene projisert ut på kula
  const pts = POLY_POINTS.icosahedron();
  const faces = convexHull3d(pts);
  const flat = [];
  const norm = (p) => {
    const l = Math.hypot(...p);
    return p.map((v) => v / l);
  };
  const lerp3 = (a, b, c, i, j, n) => {
    const k = n - i - j;
    return norm([0, 1, 2].map((d) => (a[d] * k + b[d] * i + c[d] * j) / n));
  };
  for (const f of faces) {
    const [A, B, C] = f.map((i) => pts[i]);
    for (let i = 0; i < freq; i++)
      for (let j = 0; j < freq - i; j++) {
        flat.push(...lerp3(A, B, C, i, j, freq), ...lerp3(A, B, C, i + 1, j, freq), ...lerp3(A, B, C, i, j + 1, freq));
        if (i + j < freq - 1) flat.push(...lerp3(A, B, C, i + 1, j, freq), ...lerp3(A, B, C, i + 1, j + 1, freq), ...lerp3(A, B, C, i, j + 1, freq));
      }
  }
  return meshFromTriangles(flat);
}

/** Terninger på heltallsplasser; flater mot en nabo hoppes over, og like flater i samme plan blir én. */
export function voxelMesh(cells) {
  const has = new Set(cells.map((c) => c.join(',')));
  const flat = [];
  const quads = [];
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [x, y, z] of cells)
    for (const d of dirs) {
      if (has.has([x + d[0], y + d[1], z + d[2]].join(','))) continue;
      const ax = d.findIndex((v) => v !== 0);
      const s = d[ax];
      const u = (ax + 1) % 3;
      const v = (ax + 2) % 3;
      const corner = (a, b) => {
        const p = [x, y, z];
        p[ax] += s > 0 ? 1 : 0;
        p[u] += a;
        p[v] += b;
        return p;
      };
      const q = s > 0 ? [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)] : [corner(0, 0), corner(0, 1), corner(1, 1), corner(1, 0)];
      quads.push(q);
    }
  for (const q of quads) flat.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  const m = meshFromTriangles(flat);
  return m;
}

function mengerSponge(level) {
  let cells = [[0, 0, 0]];
  for (let l = 0; l < level; l++) {
    const next = [];
    for (const [x, y, z] of cells)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++)
          for (let k = 0; k < 3; k++) {
            const mid = (i === 1) + (j === 1) + (k === 1);
            if (mid >= 2) continue;
            next.push([x * 3 + i, y * 3 + j, z * 3 + k]);
          }
    cells = next;
  }
  return voxelMesh(cells);
}

/**
 * Avrundet boks fra lo til hi med radius r. Bygges fra en kube med tette rader nær kantene:
 * hvert punkt q på kuben flyttes til indre boks + r · retning, så flatene er flate og kantene runde.
 */
export function roundedBox(lo, hi, r, steps = 4) {
  const half = [0, 1, 2].map((k) => (hi[k] - lo[k]) / 2);
  const c = [0, 1, 2].map((k) => (hi[k] + lo[k]) / 2);
  const rr = Math.max(0, Math.min(r, ...half));
  const inner = half.map((h) => h - rr);
  // Koordinater langs hver akse: flat midtdel + bånd med jevne vinkler mot kanten
  const axisCoords = (k) => {
    const out = [];
    const s = Math.max(1, Math.round(steps));
    for (let i = s; i >= 1; i--) out.push(-inner[k] - rr * Math.tan((i / s) * (Math.PI / 4)));
    out.push(-inner[k]);
    if (inner[k] > 1e-9) out.push(inner[k]);
    for (let i = 1; i <= s; i++) out.push(inner[k] + rr * Math.tan((i / s) * (Math.PI / 4)));
    return rr > 1e-9 ? out : [-half[k], half[k]];
  };
  const coords = [axisCoords(0), axisCoords(1), axisCoords(2)];
  const map = (q) => {
    if (rr <= 1e-9) return q.map((v, k) => v + c[k]);
    const inn = q.map((v, k) => Math.max(-inner[k], Math.min(inner[k], v)));
    const d = q.map((v, k) => v - inn[k]);
    const l = Math.hypot(...d) || 1;
    return inn.map((v, k) => v + (rr * d[k]) / l + c[k]);
  };
  const flat = [];
  for (let ax = 0; ax < 3; ax++)
    for (const s of [-1, 1]) {
      const u = (ax + 1) % 3;
      const v = (ax + 2) % 3;
      const cu = coords[u];
      const cv = coords[v];
      for (let i = 0; i + 1 < cu.length; i++)
        for (let j = 0; j + 1 < cv.length; j++) {
          const pt = (a, b) => {
            const q = [0, 0, 0];
            q[ax] = s * (inner[ax] + rr);
            q[u] = a;
            q[v] = b;
            return map(q);
          };
          const a = pt(cu[i], cv[j]);
          const b = pt(cu[i + 1], cv[j]);
          const cc = pt(cu[i + 1], cv[j + 1]);
          const d = pt(cu[i], cv[j + 1]);
          if (s > 0) flat.push(...a, ...b, ...cc, ...a, ...cc, ...d);
          else flat.push(...a, ...cc, ...b, ...a, ...d, ...cc);
        }
    }
  return meshFromTriangles(flat, 1e-6);
}

function gemMesh(n) {
  // Brillant-lignende: bord (topp), krone, rundist og paviljong (spiss nede)
  const pts = [];
  const ring = (k, r, z, off = 0) => {
    for (let i = 0; i < k; i++) {
      const a = ((i + off) / k) * Math.PI * 2;
      pts.push([r * Math.cos(a), r * Math.sin(a), z]);
    }
  };
  ring(n, 0.55, 0.42); // bord
  ring(n, 1, 0.12, 0.5); // rundist oppe
  ring(n, 1, 0.06, 0.5); // rundist nede
  pts.push([0, 0, -0.85]); // spiss
  return meshFromPolygons(pts, convexHull3d(pts));
}

// ---------------------------------------------------------------- filer

/** Leser STL (binær eller ASCII) fra en ArrayBuffer. Returnerer flat trekantliste. */
export function parseSTL(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const isBinary = () => {
    if (bytes.length < 84) return false;
    const n = view.getUint32(80, true);
    if (84 + n * 50 === bytes.length) return true;
    const head = new TextDecoder().decode(bytes.subarray(0, Math.min(512, bytes.length)));
    return !/^\s*solid[\s\S]*facet/.test(head);
  };
  if (isBinary()) {
    const n = Math.min(view.getUint32(80, true), Math.floor((bytes.length - 84) / 50));
    const out = new Float32Array(n * 9);
    for (let t = 0; t < n; t++) {
      const o = 84 + t * 50 + 12;
      for (let k = 0; k < 9; k++) out[t * 9 + k] = view.getFloat32(o + k * 4, true);
    }
    return out;
  }
  const text = new TextDecoder().decode(bytes);
  const nums = [];
  const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;
  let m;
  while ((m = re.exec(text))) nums.push(+m[1], +m[2], +m[3]);
  return new Float32Array(nums.slice(0, nums.length - (nums.length % 9)));
}

/** Leser OBJ (v og f; mangekanter deles i trekanter). */
export function parseOBJ(text) {
  const v = [];
  const flat = [];
  for (const line of text.split(/\r?\n/)) {
    const s = line.trim().split(/\s+/);
    if (s[0] === 'v') v.push([+s[1], +s[2], +s[3]]);
    else if (s[0] === 'f') {
      const ids = s.slice(1).map((t) => {
        const i = parseInt(t.split('/')[0], 10);
        return i < 0 ? v.length + i : i - 1;
      });
      for (let i = 1; i + 1 < ids.length; i++) for (const id of [ids[0], ids[i], ids[i + 1]]) flat.push(...(v[id] || [0, 0, 0]));
    }
  }
  return new Float32Array(flat);
}

// ---------------------------------------------------------------- tegning

/**
 * Kamera: dreiing, høyde og perspektiv rundt et normalisert nett (sentrert, radius 1).
 * Returnerer view(x,y,z) → [skjerm x, skjerm y (ned), w = 1/dybde].
 */
function makeView({ yawDeg = 30, elevationDeg = 30, perspective = 0 }) {
  const ya = yawDeg * DEG;
  const el = elevationDeg * DEG;
  const D = perspective > 0 ? 1.3 + (1 - perspective) ** 2 * 12 : Infinity;
  const cy = Math.cos(ya), sy = Math.sin(ya), ce = Math.cos(el), se = Math.sin(el);
  return (x, y, z) => {
    const x1 = x * cy - y * sy;
    const y1 = x * sy + y * cy;
    const y2 = y1 * ce - z * se;
    const z2 = y1 * se + z * ce;
    if (!Number.isFinite(D)) return [x1, -z2, -y2];
    const d = Math.max(0.05, D + y2);
    const k = D / d;
    return [x1 * k, -z2 * k, 1 / d];
  };
}

/**
 * Tegner et nett. o: { camera:{yawDeg, elevationDeg, rollDeg, perspective}, edges:'feature'|'all'|'silhouette'|'none',
 * featureDeg, hatch:{levels, spacingMm, angleDeg, stepDeg, lightYawDeg, lightElevDeg, ambient, contrast} | null,
 * slices:{count, axis} | null, depthTol, fill (andel av rammen), cellMm }.
 * Returnerer { edges, hatch, slices } som lister med polylinjer i mm.
 */
export function renderMesh(mesh, bounds, o = {}) {
  const { P, T } = mesh;
  const nv = P.length / 3;
  const nt = T.length / 3;
  const cam = o.camera || {};
  // Normaliser
  let lo = [Infinity, Infinity, Infinity];
  let hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k], P[i * 3 + k])), (hi[k] = Math.max(hi[k], P[i * 3 + k]));
  const c = lo.map((l, k) => (l + hi[k]) / 2);
  let R = 0;
  for (let i = 0; i < nv; i++) R = Math.max(R, Math.hypot(P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]));
  R = R || 1;
  const W = new Float32Array(nv * 3); // normaliserte verdenskoordinater
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) W[i * 3 + k] = (P[i * 3 + k] - c[k]) / R;

  const view = makeView(cam);
  const rl = (cam.rollDeg || 0) * DEG;
  const cr = Math.cos(rl);
  const sr = Math.sin(rl);
  const proj = (x, y, z) => {
    const q = view(x, y, z);
    return [q[0] * cr - q[1] * sr, q[0] * sr + q[1] * cr, q[2]];
  };
  const S = new Float64Array(nv * 3);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < nv; i++) {
    const q = proj(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]);
    S[i * 3] = q[0];
    S[i * 3 + 1] = q[1];
    S[i * 3 + 2] = q[2];
    x0 = Math.min(x0, q[0]);
    x1 = Math.max(x1, q[0]);
    y0 = Math.min(y0, q[1]);
    y1 = Math.max(y1, q[1]);
  }
  const fill = o.fill ?? 0.94;
  const sc = Math.min((bounds.w * fill) / Math.max(1e-9, x1 - x0), (bounds.h * fill) / Math.max(1e-9, y1 - y0));
  const ox = bounds.x + bounds.w / 2 - ((x0 + x1) / 2) * sc;
  const oy = bounds.y + bounds.h / 2 - ((y0 + y1) / 2) * sc;
  for (let i = 0; i < nv; i++) {
    S[i * 3] = ox + S[i * 3] * sc;
    S[i * 3 + 1] = oy + S[i * 3 + 1] * sc;
  }
  const toMm = (x, y, z) => {
    const q = proj(x, y, z);
    return [ox + q[0] * sc, oy + q[1] * sc, q[2]];
  };
  const sp = (i) => [S[i * 3], S[i * 3 + 1], S[i * 3 + 2]];

  // Flatenormaler (verden) og om flaten vender mot kameraet (omløp i skjermen)
  const N = new Float32Array(nt * 3);
  const front = new Uint8Array(nt);
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], d = T[t * 3 + 2];
    const ux = W[b * 3] - W[a * 3], uy = W[b * 3 + 1] - W[a * 3 + 1], uz = W[b * 3 + 2] - W[a * 3 + 2];
    const vx = W[d * 3] - W[a * 3], vy = W[d * 3 + 1] - W[a * 3 + 1], vz = W[d * 3 + 2] - W[a * 3 + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    N[t * 3] = nx / l;
    N[t * 3 + 1] = ny / l;
    N[t * 3 + 2] = nz / l;
    const area = (S[b * 3] - S[a * 3]) * (S[d * 3 + 1] - S[a * 3 + 1]) - (S[b * 3 + 1] - S[a * 3 + 1]) * (S[d * 3] - S[a * 3]);
    front[t] = area < 0 ? 1 : 0; // skjerm-y peker ned: mot klokka i verden blir med klokka på skjermen
  }

  // Dybde- og lysbuffer
  const cell = o.cellMm || Math.max(0.2, Math.min(0.5, Math.sqrt(bounds.w * bounds.h) / 900));
  const buf = createDepthBuffer({ x: bounds.x - 2, y: bounds.y - 2, w: bounds.w + 4, h: bounds.h + 4 }, cell);
  const h = o.hatch;
  let light = null;
  if (h) {
    const ly = (h.lightYawDeg ?? -40) * DEG;
    const le = (h.lightElevDeg ?? 45) * DEG;
    // Lys relativt til kameraet: 0/0 = rett fra kameraet
    const cy = (cam.yawDeg || 0) * DEG + ly;
    const ce = (cam.elevationDeg || 0) * DEG + le;
    light = [-Math.sin(cy) * Math.cos(ce), -Math.cos(cy) * Math.cos(ce), Math.sin(ce)];
    buf.shade = new Float32Array(buf.W * buf.H).fill(1);
  }
  let wMin = Infinity;
  let wMax = -Infinity;
  for (let i = 0; i < nv; i++) (wMin = Math.min(wMin, S[i * 3 + 2])), (wMax = Math.max(wMax, S[i * 3 + 2]));
  // Myk skygge: normal i hvert hjørne er snittet av nabo-flatene som ikke danner en knekk
  let VN = null;
  if (light && h.smooth) {
    const vf = Array.from({ length: nv }, () => []);
    for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) vf[T[t * 3 + e]].push(t);
    const cosS = Math.cos((o.featureDeg ?? 30) * DEG);
    VN = new Float32Array(nt * 9);
    for (let t = 0; t < nt; t++)
      for (let e = 0; e < 3; e++) {
        let x = 0, y = 0, z = 0;
        for (const f of vf[T[t * 3 + e]]) {
          const d = N[t * 3] * N[f * 3] + N[t * 3 + 1] * N[f * 3 + 1] + N[t * 3 + 2] * N[f * 3 + 2];
          if (d < cosS) continue;
          x += N[f * 3];
          y += N[f * 3 + 1];
          z += N[f * 3 + 2];
        }
        const l = Math.hypot(x, y, z) || 1;
        VN[t * 9 + e * 3] = x / l;
        VN[t * 9 + e * 3 + 1] = y / l;
        VN[t * 9 + e * 3 + 2] = z / l;
      }
  }
  const amb = h ? h.ambient ?? 0.15 : 0;
  const lit = (s, nx, ny, nz) => amb + (1 - amb) * Math.max(0, s * (nx * light[0] + ny * light[1] + nz * light[2]));
  for (let t = 0; t < nt; t++) {
    let shade;
    if (light) {
      const s = front[t] ? 1 : -1; // baksider sett fra kameraet (åpne nett) lyses som forsider
      shade = VN ? [0, 1, 2].map((e) => lit(s, VN[t * 9 + e * 3], VN[t * 9 + e * 3 + 1], VN[t * 9 + e * 3 + 2])) : lit(s, N[t * 3], N[t * 3 + 1], N[t * 3 + 2]);
    }
    fillTriangle(buf, sp(T[t * 3]), sp(T[t * 3 + 1]), sp(T[t * 3 + 2]), shade);
  }
  const tol = (o.depthTol ?? 0.012) * (wMax - wMin || 1);
  const out = { edges: [], hatch: [], slices: [] };

  // Kanter
  if (o.edges && o.edges !== 'none') {
    const em = new Map();
    for (let t = 0; t < nt; t++)
      for (let e = 0; e < 3; e++) {
        const a = T[t * 3 + e];
        const b = T[t * 3 + ((e + 1) % 3)];
        const k = edgeKey(a, b, nv);
        const v = em.get(k);
        if (v) v.push(t);
        else em.set(k, [t]);
      }
    const cosF = Math.cos((o.featureDeg ?? 30) * DEG);
    const chosen = [];
    for (const [k, fs] of em) {
      if (mesh.inner && mesh.inner.has(k)) continue;
      let keep = false;
      if (o.edges === 'all') keep = true;
      else if (fs.length !== 2) keep = true; // kant mot hull eller med flere flater
      else {
        const [f, g] = fs;
        const sil = front[f] !== front[g];
        const dot = N[f * 3] * N[g * 3] + N[f * 3 + 1] * N[g * 3 + 1] + N[f * 3 + 2] * N[g * 3 + 2];
        if (sil) keep = true;
        else if (o.edges === 'feature' && Math.abs(dot) < cosF + 1e-9 && dot < cosF) keep = true;
        if (o.edges === 'feature' && !sil && !front[f]) keep = false; // knekk på baksiden synes uansett ikke
      }
      if (keep) chosen.push([Math.floor(k / nv), k % nv]);
    }
    for (const chain of chainEdges(chosen)) {
      const pts = chain.map(sp);
      for (const run of visibleRuns(buf, pts, { tol })) out.edges.push(run);
    }
  }

  // Snitt (parallelle plan)
  if (o.slices && o.slices.count > 0) {
    const ax = { x: 0, y: 1, z: 2 }[o.slices.axis || 'z'] ?? 2;
    let a0 = Infinity;
    let a1 = -Infinity;
    for (let i = 0; i < nv; i++) (a0 = Math.min(a0, W[i * 3 + ax])), (a1 = Math.max(a1, W[i * 3 + ax]));
    const n = Math.round(o.slices.count);
    for (let s = 0; s < n; s++) {
      const lv = a0 + ((s + 0.5) / n) * (a1 - a0) + 1e-7;
      const segs = [];
      const pointOf = new Map();
      for (let t = 0; t < nt; t++) {
        const ids = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]];
        const hits = [];
        for (let e = 0; e < 3; e++) {
          const i = ids[e];
          const j = ids[(e + 1) % 3];
          const vi = W[i * 3 + ax] - lv;
          const vj = W[j * 3 + ax] - lv;
          if ((vi < 0) === (vj < 0)) continue;
          const k = edgeKey(i, j, nv);
          if (!pointOf.has(k)) {
            const u = vi / (vi - vj);
            pointOf.set(k, toMm(W[i * 3] + (W[j * 3] - W[i * 3]) * u, W[i * 3 + 1] + (W[j * 3 + 1] - W[i * 3 + 1]) * u, W[i * 3 + 2] + (W[j * 3 + 2] - W[i * 3 + 2]) * u));
          }
          hits.push(k);
        }
        if (hits.length === 2) segs.push(hits);
      }
      for (const chain of chainEdges(segs)) {
        const pts = chain.map((k) => pointOf.get(k));
        for (const run of visibleRuns(buf, pts, { tol: tol * 2 })) out.slices.push(run);
      }
    }
  }

  // Skyggeskravering fra lysbufferen
  if (h) out.hatch = hatchFromShade(buf, bounds, h);
  return out;
}

/** Kjeder kanter (par av noder) til lengst mulige polylinjer av noder. */
export function chainEdges(pairs) {
  const adj = new Map();
  const add = (a, b, i) => {
    let l = adj.get(a);
    if (!l) adj.set(a, (l = []));
    l.push([b, i]);
  };
  pairs.forEach(([a, b], i) => {
    add(a, b, i);
    add(b, a, i);
  });
  const used = new Uint8Array(pairs.length);
  const out = [];
  const walk = (start) => {
    const path = [start];
    let cur = start;
    for (;;) {
      const l = adj.get(cur);
      const nx = l && l.find(([, i]) => !used[i]);
      if (!nx) break;
      used[nx[1]] = 1;
      cur = nx[0];
      path.push(cur);
    }
    return path;
  };
  // Start i noder med odde grad først, så lukkede løkker
  for (const [n, l] of adj) if (l.length % 2 === 1) while (l.some(([, i]) => !used[i])) out.push(walk(n));
  for (const [n, l] of adj) while (l.some(([, i]) => !used[i])) out.push(walk(n));
  return out.filter((p) => p.length >= 2);
}

/** Rette skraveringslinjer over hele tegningen der det er mørkt nok; flere nivåer gir kryss-skravering. */
export function hatchFromShade(buf, bounds, h) {
  const out = [];
  const levels = Math.max(1, Math.round(h.levels ?? 3));
  const spacing = Math.max(0.2, h.spacingMm ?? 1);
  const contrast = h.contrast ?? 1;
  const step = Math.min(0.3, buf.cell);
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  const R = Math.hypot(bounds.w, bounds.h) / 2 + 2;
  const at = (x, y) => {
    const i = Math.floor((x - buf.x0) / buf.cell);
    const j = Math.floor((y - buf.y0) / buf.cell);
    if (i < 0 || j < 0 || i >= buf.W || j >= buf.H) return -1;
    const k = j * buf.W + i;
    if (buf.w[k] === -Infinity) return -1;
    return 1 - buf.shade[k];
  };
  for (let L = 0; L < levels; L++) {
    const thr = ((L + 1) / (levels + 1)) ** contrast;
    const ang = ((h.angleDeg ?? 45) + L * (h.stepDeg ?? 90 / levels)) * DEG;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const off = L % 2 ? spacing / 2 : 0;
    for (let s = -R + off; s <= R; s += spacing) {
      const bx = cx - dy * s;
      const by = cy + dx * s;
      let start = null;
      let last = null;
      for (let t = -R; t <= R; t += step) {
        const x = bx + dx * t;
        const y = by + dy * t;
        const dark = at(x, y);
        if (dark >= thr) {
          if (!start) start = [x, y];
          last = [x, y];
        } else if (start) {
          if (Math.hypot(last[0] - start[0], last[1] - start[1]) >= 0.5) out.push([start, last]);
          start = null;
        }
      }
      if (start && Math.hypot(last[0] - start[0], last[1] - start[1]) >= 0.5) out.push([start, last]);
    }
  }
  return out;
}
