// generators/tessellation.js
// Fliselegging (Kategori 9 #2): Penrose-fliser (rombene P3 eller drage/pil P2) laget ved å dele
// Robinson-trekanter, og islamske stjernemønstre med Hankins metode («polygoner i kontakt») på
// kvadrat-, sekskant-, trekant- eller åttekant/kvadrat-nett. Delte kanter tegnes bare én gang.

import { clipPolyline } from '../core/clipper.js';
import { hatchConvex } from '../core/convex.js';
import { DEG, TAU } from '../core/machine.js';

const PHI = (1 + Math.sqrt(5)) / 2;

export const meta = {
  id: 'tessellation',
  name: 'Penrose og islamske mønstre',
  category: 'Mønster og ornament',
  seedless: true,
  params: [
    { key: 'type', label: 'Mønster', type: 'select', options: ['penrose-rhombs', 'penrose-kites', 'hankin-octagon', 'hankin-hex', 'hankin-square', 'hankin-triangle'], labels: { 'penrose-rhombs': 'Penrose – romber (P3)', 'penrose-kites': 'Penrose – drager og piler (P2)', 'hankin-octagon': 'Islamsk – åttekant og kvadrat (8-takkede stjerner)', 'hankin-hex': 'Islamsk – sekskanter (6-takkede stjerner)', 'hankin-square': 'Islamsk – kvadrater', 'hankin-triangle': 'Islamsk – trekanter' }, default: 'penrose-rhombs' },
    { key: 'generations', label: 'Oppdelinger (Penrose)', type: 'range', min: 2, max: 11, step: 1, default: 7, showIf: (p) => p.type.startsWith('penrose') },
    { key: 'hatchSpacingMm', label: 'Skraver de smale flisene, avstand (0 = av)', type: 'range', min: 0, max: 4, step: 0.1, default: 0, showIf: (p) => p.type.startsWith('penrose') },
    { key: 'tileSizeMm', label: 'Flisstørrelse (islamsk, mm)', type: 'range', min: 5, max: 120, step: 0.5, default: 30, showIf: (p) => p.type.startsWith('hankin') },
    { key: 'contactAngleDeg', label: 'Kontaktvinkel (°)', type: 'range', min: 10, max: 85, step: 0.5, default: 67.5, showIf: (p) => p.type.startsWith('hankin') },
    { key: 'contactOffset', label: 'Avstand mellom strålene (andel av kanten)', type: 'range', min: 0, max: 0.45, step: 0.01, default: 0, showIf: (p) => p.type.startsWith('hankin') },
    { key: 'showGrid', label: 'Tegn hjelpenettet', type: 'checkbox', default: false, showIf: (p) => p.type.startsWith('hankin') },
    { key: 'rotationDeg', label: 'Rotasjon (°)', type: 'range', min: -180, max: 180, step: 1, default: 0 },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'separate'], labels: { single: 'Ett lag', separate: 'Linjer, skravering og nett hver for seg' }, default: 'separate' },
  ],
};

export function generate({ boundsMm: b, params: p }) {
  const res = p.type.startsWith('penrose') ? penrose(b, p) : hankin(b, p);
  const clip = (pls) => pls.flatMap((pl) => clipPolyline(pl, b)).filter((pl) => pl.length > 1);
  const lines = clip(res.lines);
  const hatch = clip(res.hatch || []);
  const grid = clip(res.grid || []);
  if (p.layerMode === 'separate')
    return [
      { layerIndex: 0, name: 'Mønster', polylines: lines },
      { layerIndex: 1, name: 'Skravering', polylines: hatch },
      { layerIndex: 2, name: 'Hjelpenett', polylines: grid },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Mønster', polylines: [...lines, ...hatch, ...grid] }];
}

// --- Penrose ---------------------------------------------------------------------------------

function penrose(b, p) {
  if (p.type === 'penrose-kites') return kitesDarts(b, p);
  const kites = false;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = Math.hypot(b.w, b.h) / 2 / Math.cos(18 * DEG) + 2;
  const rot = p.rotationDeg * DEG;
  const pt = (r, a) => [cx + r * Math.cos(a + rot), cy + r * Math.sin(a + rot)];
  let tris = [];
  for (let i = 0; i < 10; i++) {
    let B = pt(R, ((2 * i - 1) * Math.PI) / 10);
    let C = pt(R, ((2 * i + 1) * Math.PI) / 10);
    if (i % 2 === 0) [B, C] = [C, B];
    tris.push([0, [cx, cy], B, C]);
  }
  const lerp = (P, Q, t) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t];
  const G = Math.round(p.generations);
  for (let g = 0; g < G; g++) {
    const next = [];
    for (const [c, A, B, C] of tris) {
      if (!kites) {
        if (c === 0) {
          const P = lerp(A, B, 1 / PHI);
          next.push([0, C, P, B], [1, P, C, A]);
        } else {
          const Q = lerp(B, A, 1 / PHI);
          const Rr = lerp(B, C, 1 / PHI);
          next.push([1, Rr, C, A], [1, Q, Rr, B], [0, Rr, Q, A]);
        }
      } else if (c === 0) {
        const Q = lerp(A, B, 1 / PHI);
        const Rr = lerp(B, C, 1 / PHI);
        next.push([1, Rr, Q, B], [0, Q, A, Rr], [0, C, A, Rr]);
      } else {
        const P = lerp(C, A, 1 / PHI);
        next.push([1, B, P, A], [0, P, C, B]);
      }
    }
    // Trekanter helt utenfor arket trengs ikke videre
    tris = next.filter(([, A, B, C]) => !outside([A, B, C], b, 2));
  }
  // Kantene C–A og A–B (B–C er diagonalen inne i en flis); delte kanter bare én gang
  const seen = new Set();
  const lines = [];
  const key = (P) => `${Math.round(P[0] * 100)},${Math.round(P[1] * 100)}`;
  const add = (P, Q) => {
    const k1 = key(P);
    const k2 = key(Q);
    const k = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
    if (seen.has(k)) return;
    seen.add(k);
    lines.push([P, Q]);
  };
  const hatch = [];
  // Smale fliser: romber P3 farge 0 er de tynne (36°); i P2 er pilene farge 1
  const thinColor = kites ? 1 : 0;
  for (const [c, A, B, C] of tris) {
    add(C, A);
    add(A, B);
    if (p.hatchSpacingMm > 0 && c === thinColor) {
      // Lik vinkel i begge halvdelene, så linjene møtes over diagonalen
      const ang = Math.atan2(C[1] - B[1], C[0] - B[0]);
      hatch.push(...hatchConvex([A, B, C], ang, p.hatchSpacingMm));
    }
  }
  return { lines, hatch };
}

// Drager og piler (P2) ved deflasjon av hele fliser: en drage blir to drager og to piler, en pil
// blir én drage og to piler. Duplikater (fliser som deles av to foreldre) fjernes hver runde.
function kitesDarts(b, p) {
  const G = PHI;
  const T = Math.PI / 5;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const rot = p.rotationDeg * DEG;
  const S0 = (Math.hypot(b.w, b.h) / 2 / G) * 1.25;
  let tiles = [];
  for (let k = 0; k < 5; k++) tiles.push({ k: 0, x: cx, y: cy, a: Math.PI / 2 + T + k * 2 * T + rot, s: S0 });
  const dist = [[G, G, G], [-G, -1, -G]];
  const corners = (t) => {
    const pts = [[t.x, t.y]];
    let an = t.a - T;
    for (let i = 0; i < 3; i++) {
      pts.push([t.x + dist[t.k][i] * t.s * Math.cos(an), t.y - dist[t.k][i] * t.s * Math.sin(an)]);
      an += T;
    }
    return pts;
  };
  const gens = Math.round(p.generations);
  for (let g = 0; g < gens; g++) {
    const next = [];
    for (const t of tiles) {
      const { x, y, a } = t;
      const s = t.s / G;
      if (t.k === 1) {
        next.push({ k: 0, x, y, a: a + 5 * T, s });
        for (const sg of [1, -1]) next.push({ k: 1, x: x + Math.cos(a - 4 * T * sg) * G * t.s, y: y - Math.sin(a - 4 * T * sg) * G * t.s, a: a - 4 * T * sg, s });
      } else
        for (const sg of [1, -1]) {
          next.push({ k: 1, x, y, a: a - 4 * T * sg, s });
          next.push({ k: 0, x: x + Math.cos(a - T * sg) * G * t.s, y: y - Math.sin(a - T * sg) * G * t.s, a: a + 3 * T * sg, s });
        }
    }
    const seen = new Map();
    for (const t of next) {
      const ang = ((t.a % TAU) + TAU) % TAU;
      const k = `${t.k}:${Math.round(t.x * 1000)}:${Math.round(t.y * 1000)}:${Math.round(ang * 1000) % Math.round(TAU * 1000)}`;
      if (!seen.has(k) && !outside(corners(t), b, 2)) seen.set(k, t);
    }
    tiles = [...seen.values()];
  }
  const seen = new Set();
  const key = (P) => `${Math.round(P[0] * 100)},${Math.round(P[1] * 100)}`;
  const lines = [];
  const hatch = [];
  for (const t of tiles) {
    const c = corners(t);
    for (let i = 0; i < 4; i++) {
      const P = c[i];
      const Q = c[(i + 1) % 4];
      const k1 = key(P);
      const k2 = key(Q);
      const k = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
      if (!seen.has(k)) {
        seen.add(k);
        lines.push([P, Q]);
      }
    }
    if (p.hatchSpacingMm > 0 && t.k === 1) {
      // Pilene skraveres langs aksen; delt i to trekanter (pila er ikke konveks)
      const ang = t.a;
      hatch.push(...hatchConvex([c[0], c[1], c[2]], -ang, p.hatchSpacingMm), ...hatchConvex([c[0], c[2], c[3]], -ang, p.hatchSpacingMm));
    }
  }
  return { lines, hatch };
}

function outside(pts, b, m) {
  return pts.every((q) => q[0] < b.x - m) || pts.every((q) => q[0] > b.x + b.w + m) || pts.every((q) => q[1] < b.y - m) || pts.every((q) => q[1] > b.y + b.h + m);
}

// --- Hankin ----------------------------------------------------------------------------------

function regular(cx, cy, n, r, a0) {
  const out = [];
  for (let i = 0; i < n; i++) out.push([cx + r * Math.cos(a0 + (i * TAU) / n), cy + r * Math.sin(a0 + (i * TAU) / n)]);
  return out;
}

function tiling(b, p) {
  const s = p.tileSizeMm;
  const m = s * 2;
  const x0 = b.x - m;
  const y0 = b.y - m;
  const x1 = b.x + b.w + m;
  const y1 = b.y + b.h + m;
  const polys = [];
  if (p.type === 'hankin-square') {
    for (let y = y0; y < y1; y += s) for (let x = x0; x < x1; x += s) polys.push([[x, y], [x + s, y], [x + s, y + s], [x, y + s]]);
  } else if (p.type === 'hankin-hex') {
    const r = s / Math.sqrt(3); // s = avstand mellom motstående sider
    const dx = s;
    const dy = 1.5 * r;
    let row = 0;
    for (let y = y0; y < y1; y += dy, row++) for (let x = x0 + (row % 2 ? dx / 2 : 0); x < x1; x += dx) polys.push(regular(x, y, 6, r, -Math.PI / 2));
  } else if (p.type === 'hankin-triangle') {
    const h = (s * Math.sqrt(3)) / 2;
    let row = 0;
    for (let y = y0; y < y1; y += h, row++)
      for (let x = x0 + (row % 2 ? s / 2 : 0); x < x1; x += s) {
        polys.push([[x, y + h], [x + s / 2, y], [x + s, y + h]]);
        polys.push([[x + s / 2, y], [x + s * 1.5, y], [x + s, y + h]]);
      }
  } else {
    // 4.8.8: åttekanter med kvadrater i hjørnene; s = avstand mellom åttekantsentrene
    const a = s / (1 + Math.SQRT2); // sidelengde
    const R8 = a / (2 * Math.sin(Math.PI / 8));
    for (let y = y0; y < y1; y += s)
      for (let x = x0; x < x1; x += s) {
        polys.push(regular(x, y, 8, R8, Math.PI / 8));
        polys.push(regular(x + s / 2, y + s / 2, 4, a / Math.SQRT2, 0));
      }
  }
  // Mot klokka (i skjermkoordinater med y ned: positivt areal) og rotert rundt midten
  const rot = p.rotationDeg * DEG;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  return polys.map((poly) => {
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[(i + 1) % poly.length];
      area += ax * by - bx * ay;
    }
    const q = area < 0 ? [...poly].reverse() : poly;
    return q.map(([x, y]) => [cx + (x - cx) * Math.cos(rot) - (y - cy) * Math.sin(rot), cy + (x - cx) * Math.sin(rot) + (y - cy) * Math.cos(rot)]);
  });
}

function hankin(b, p) {
  const polys = tiling(b, p);
  const th = p.contactAngleDeg * DEG;
  const lines = [];
  const grid = [];
  for (const poly of polys) {
    const n = poly.length;
    if (p.showGrid) grid.push([...poly, poly[0]]);
    // Innovernormal for et polygon med positivt areal (y ned): (−ey, ex)
    const edges = poly.map((A, i) => {
      const B = poly[(i + 1) % n];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const e = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
      return { M: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], e, nIn: [-e[1], e[0]], L };
    });
    // Sjekk at normalen peker inn (mot sentroiden)
    const cxp = poly.reduce((s, q) => s + q[0], 0) / n;
    const cyp = poly.reduce((s, q) => s + q[1], 0) / n;
    const flip = (cxp - edges[0].M[0]) * edges[0].nIn[0] + (cyp - edges[0].M[1]) * edges[0].nIn[1] < 0 ? -1 : 1;
    for (let j = 0; j < n; j++) {
      const a = edges[j];
      const c = edges[(j + 1) % n];
      const d = p.contactOffset;
      const Pa = [a.M[0] + a.e[0] * d * a.L, a.M[1] + a.e[1] * d * a.L];
      const Pc = [c.M[0] - c.e[0] * d * c.L, c.M[1] - c.e[1] * d * c.L];
      const da = [Math.cos(th) * a.e[0] + Math.sin(th) * a.nIn[0] * flip, Math.cos(th) * a.e[1] + Math.sin(th) * a.nIn[1] * flip];
      const dc = [-Math.cos(th) * c.e[0] + Math.sin(th) * c.nIn[0] * flip, -Math.cos(th) * c.e[1] + Math.sin(th) * c.nIn[1] * flip];
      const X = intersect(Pa, da, Pc, dc);
      if (X) lines.push([Pa, X, Pc]);
    }
  }
  return { lines, grid };
}

function intersect(P, d, Q, e) {
  const den = d[0] * e[1] - d[1] * e[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((Q[0] - P[0]) * e[1] - (Q[1] - P[1]) * e[0]) / den;
  const u = ((Q[0] - P[0]) * d[1] - (Q[1] - P[1]) * d[0]) / den;
  if (t <= 0 || u <= 0) return null;
  return [P[0] + d[0] * t, P[1] + d[1] * t];
}
