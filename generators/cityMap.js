// generators/cityMap.js
// Fiktive bykart (Kategori 12 #1): hovedveier etter stil (rutenett, ringer og eiker, støyfelt eller
// middelaldersk), så sidegater som vokser ut fra veiene og kobler seg på kryss (romlig hash),
// elv med broer, bymur med tårn og porter, parker med trær og hus langs gatene (valgfri skravering).

import { clipPolyline } from '../core/clipper.js';
import { resample, simplify } from '../core/polyline.js';

export const meta = {
  id: 'cityMap',
  name: 'Fiktivt bykart',
  category: 'Prosedyrelle verdener',
  params: [
    { key: 'cityStyle', label: 'Bytype', type: 'select', options: ['organic', 'grid', 'radial', 'medieval'], labels: { organic: 'Organisk', grid: 'Rutenett', radial: 'Ringer og eiker', medieval: 'Middelalderby' }, default: 'organic' },
    { key: 'roadDensity', label: 'Gatetetthet', type: 'range', min: 0.2, max: 1, step: 0.01, default: 0.6 },
    { key: 'branchProbability', label: 'Forgreningssannsynlighet', type: 'range', min: 0.1, max: 0.8, step: 0.01, default: 0.45 },
    { key: 'cityScale', label: 'Målestokk (større kvartaler)', type: 'range', min: 0.5, max: 2.5, step: 0.05, default: 1 },
    { key: 'includeRiver', label: 'Elv med broer', type: 'checkbox', default: true },
    { key: 'riverWidthMm', label: 'Elvebredde (mm)', type: 'range', min: 2, max: 20, step: 0.5, default: 7, showIf: { includeRiver: true } },
    { key: 'includeCityWall', label: 'Bymur med tårn', type: 'checkbox', default: false },
    { key: 'parkCount', label: 'Parker', type: 'range', min: 0, max: 6, step: 1, default: 2 },
    { key: 'fillBlocksWithBuildings', label: 'Hus langs gatene', type: 'checkbox', default: true },
    { key: 'hatchBuildings', label: 'Skraver husene', type: 'checkbox', default: true, showIf: { fillBlocksWithBuildings: true } },
    { key: 'hatchSpacingMm', label: 'Avstand i skraveringen (mm)', type: 'range', min: 0.3, max: 1.5, step: 0.05, default: 0.6, showIf: { fillBlocksWithBuildings: true, hatchBuildings: true } },
    { key: 'layerByHierarchy', label: 'Hovedveier, gater, vann og hus på egne lag', type: 'checkbox', default: true },
  ],
};

const TAU = Math.PI * 2;
const angDiff = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1e-12;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  const qx = ax + dx * t;
  const qy = ay + dy * t;
  return [Math.hypot(px - qx, py - qy), qx, qy];
}

function segIntersect(p, q, a, b) {
  const rx = q[0] - p[0];
  const ry = q[1] - p[1];
  const sx = b[0] - a[0];
  const sy = b[1] - a[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((a[0] - p[0]) * sy - (a[1] - p[1]) * sx) / den;
  const u = ((a[0] - p[0]) * ry - (a[1] - p[1]) * rx) / den;
  if (t < 1e-6 || t > 1 || u < 0 || u > 1) return null;
  return [t, [p[0] + rx * t, p[1] + ry * t]];
}

/** Parallell forskyvning av en polylinje. */
function offset(pl, o) {
  return pl.map((pt, i) => {
    const a = pl[Math.max(0, i - 1)];
    const c = pl[Math.min(pl.length - 1, i + 1)];
    const dx = c[0] - a[0];
    const dy = c[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [pt[0] - (dy / l) * o, pt[1] + (dx / l) * o];
  });
}

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const style = p.cityStyle;
  const sc = p.cityScale;
  const cx = b.x + b.w / 2 + rng.range(-0.08, 0.08) * b.w;
  const cy = b.y + b.h / 2 + rng.range(-0.08, 0.08) * b.h;
  const Rcity = Math.min(b.w, b.h) * 0.5 * 1.05;
  const spacing = (5.5 + (1 - p.roadDensity) * 10) * sc * (style === 'medieval' ? 0.75 : 1);
  const round = style === 'radial' || style === 'medieval';
  const inCity = (x, y) => {
    if (x < b.x + 0.5 || x > b.x + b.w - 0.5 || y < b.y + 0.5 || y > b.y + b.h - 0.5) return false;
    if (!round) return true;
    const a = Math.atan2(y - cy, x - cx);
    return Math.hypot(x - cx, y - cy) < Rcity * (1 + 0.12 * noise.simplex2(Math.cos(a) * 1.5 + 9, Math.sin(a) * 1.5));
  };

  // ---- Romlig hash for veisegmenter ----
  const CELL = 5;
  const hash = new Map();
  const roads = []; // { pts, level }
  const key = (i, j) => `${i},${j}`;
  const addRoad = (pts, level) => {
    const id = roads.length;
    roads.push({ pts, level });
    for (let i = 1; i < pts.length; i++) {
      const [a, c] = [pts[i - 1], pts[i]];
      const seg = { a, b: c, id };
      for (let gi = Math.floor(Math.min(a[0], c[0]) / CELL); gi <= Math.floor(Math.max(a[0], c[0]) / CELL); gi++)
        for (let gj = Math.floor(Math.min(a[1], c[1]) / CELL); gj <= Math.floor(Math.max(a[1], c[1]) / CELL); gj++) {
          const k = key(gi, gj);
          if (!hash.has(k)) hash.set(k, []);
          hash.get(k).push(seg);
        }
    }
    return id;
  };
  const segsNear = (x0, y0, x1, y1) => {
    const out = new Set();
    for (let gi = Math.floor(x0 / CELL); gi <= Math.floor(x1 / CELL); gi++)
      for (let gj = Math.floor(y0 / CELL); gj <= Math.floor(y1 / CELL); gj++) for (const s of hash.get(key(gi, gj)) || []) out.add(s);
    return out;
  };
  const nearest = (x, y, r, skip) => {
    let best = null;
    for (const s of segsNear(x - r, y - r, x + r, y + r)) {
      if (skip(s.id)) continue;
      const [d, qx, qy] = segDist(x, y, s.a[0], s.a[1], s.b[0], s.b[1]);
      if (d < r && (!best || d < best.d)) best = { d, pt: [qx, qy], s };
    }
    return best;
  };
  const roadDist = (x, y, r) => nearest(x, y, r, () => false)?.d ?? Infinity;

  // ---- Elv ----
  let river = null;
  const riverHalf = p.riverWidthMm / 2;
  const riverHash = new Map();
  if (p.includeRiver) {
    const vertical = b.h > b.w ? rng.random() < 0.3 : rng.random() < 0.7;
    const pts = [];
    let x = vertical ? b.x + b.w * rng.range(0.3, 0.7) : b.x - 5;
    let y = vertical ? b.y - 5 : b.y + b.h * rng.range(0.3, 0.7);
    let h = vertical ? Math.PI / 2 : 0;
    const base = h;
    for (let k = 0; k < 2000; k++) {
      pts.push([x, y]);
      h = base + 0.75 * noise.simplex2(k * 0.012 + 40, 3.3);
      x += Math.cos(h);
      y += Math.sin(h);
      if (x > b.x + b.w + 5 || y > b.y + b.h + 5 || x < b.x - 6 || y < b.y - 6) break;
    }
    pts.push([x, y]);
    river = pts;
    for (let i = 1; i < pts.length; i++) {
      const k = key(Math.floor(pts[i][0] / CELL), Math.floor(pts[i][1] / CELL));
      if (!riverHash.has(k)) riverHash.set(k, []);
      riverHash.get(k).push([pts[i - 1], pts[i]]);
    }
  }
  const riverDist = (x, y) => {
    if (!river) return Infinity;
    let best = Infinity;
    const r = Math.ceil((riverHalf + 3) / CELL);
    const gi = Math.floor(x / CELL);
    const gj = Math.floor(y / CELL);
    for (let i = gi - r; i <= gi + r; i++)
      for (let j = gj - r; j <= gj + r; j++) for (const [a, c] of riverHash.get(key(i, j)) || []) best = Math.min(best, segDist(x, y, a[0], a[1], c[0], c[1])[0]);
    return best;
  };
  const inWater = (x, y, pad = 0) => riverDist(x, y) < riverHalf + pad;

  // ---- Retningsfelt per stil ----
  const a0 = rng.range(-0.3, 0.3);
  const fieldAngle = (x, y) => {
    if (style === 'grid') return a0 + 0.08 * noise.simplex2(x * 0.004, y * 0.004);
    if (style === 'organic') return Math.PI * noise.simplex2(x * 0.006 + 11, y * 0.006 - 4);
    return Math.atan2(y - cy, x - cx); // radial og middelalder: eiker og ringer
  };
  const steer = (x, y, h) => {
    const f = fieldAngle(x, y);
    let best = f;
    let bd = Infinity;
    for (let k = 0; k < 4; k++) {
      const c = f + (k * Math.PI) / 2;
      const d = Math.abs(angDiff(c, h));
      if (d < bd) [bd, best] = [d, c];
    }
    if (style === 'medieval') return h + angDiff(best, h) * 0.12 + 0.22 * noise.simplex2(x * 0.08, y * 0.08);
    return h + angDiff(best, h) * (style === 'organic' ? 0.35 : 0.8);
  };

  // ---- Hovedveier ----
  const trace = (x, y, h, maxLen, stepper) => {
    const pts = [[x, y]];
    for (let len = 0; len < maxLen; len += 1) {
      h = stepper(x, y, h);
      x += Math.cos(h);
      y += Math.sin(h);
      pts.push([x, y]);
      if (!inCity(x, y)) break;
    }
    return pts;
  };
  const primaries = [];
  const P = spacing * rng.range(3.2, 4.2);
  if (style === 'grid') {
    const ux = [Math.cos(a0), Math.sin(a0)];
    const uy = [-ux[1], ux[0]];
    const R = Math.hypot(b.w, b.h) / 2 + 5;
    for (const [u, v] of [[ux, uy], [uy, ux]]) {
      for (let o = -R + rng.range(0, P); o < R; o += P * rng.range(0.8, 1.2)) {
        const pts = [];
        for (let s = -R; s <= R; s += 1.5) {
          const w = 1.5 * noise.simplex2(s * 0.01 + o, o * 0.1);
          const x = cx + v[0] * (o + w) + u[0] * s;
          const y = cy + v[1] * (o + w) + u[1] * s;
          pts.push([x, y]);
        }
        primaries.push(pts);
      }
    }
  } else if (style === 'organic') {
    for (let k = 0; k < 5; k++) {
      const x = cx + rng.range(-0.35, 0.35) * b.w;
      const y = cy + rng.range(-0.35, 0.35) * b.h;
      const h0 = fieldAngle(x, y) + (k % 2 ? Math.PI / 2 : 0);
      const st = (xx, yy, h) => steer(xx, yy, h);
      const fw = trace(x, y, h0, 600, st);
      const bw = trace(x, y, h0 + Math.PI, 600, st);
      primaries.push([...bw.reverse(), ...fw.slice(1)]);
    }
  } else {
    // Torg i sentrum, eiker og ringer
    const plaza = style === 'medieval' ? 5 * sc : 4 * sc;
    primaries.push(Array.from({ length: 41 }, (_, k) => [cx + plaza * Math.cos((k / 40) * TAU), cy + plaza * Math.sin((k / 40) * TAU)]));
    const spokes = rng.int(style === 'medieval' ? 5 : 6, style === 'medieval' ? 7 : 10);
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * TAU + rng.range(-0.2, 0.2);
      const wob = style === 'medieval' ? 0.35 : 0.06;
      const pts = trace(cx + plaza * Math.cos(a), cy + plaza * Math.sin(a), a, 800, (x, y, h) => {
        const out = Math.atan2(y - cy, x - cx);
        return h + angDiff(out, h) * 0.15 + wob * 0.3 * noise.simplex2(x * 0.03 + k * 7, y * 0.03);
      });
      primaries.push(pts);
    }
    if (style === 'radial') {
      for (let r = P * 0.8; r < Rcity; r += P * rng.range(0.85, 1.15)) {
        const m = Math.ceil((TAU * r) / 1.5);
        const ring = Array.from({ length: m + 1 }, (_, k) => {
          const a = (k / m) * TAU;
          const rr = r * (1 + 0.05 * noise.simplex2(Math.cos(a) + r, Math.sin(a)));
          return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
        });
        primaries.push(ring);
      }
    }
  }
  // Klipp hovedveiene til byområdet og registrer dem
  for (const pl of primaries) {
    let cur = [];
    for (const pt of pl) {
      if (inCity(pt[0], pt[1])) cur.push(pt);
      else {
        if (cur.length > 3) addRoad(simplify(cur, 0.05), 0);
        cur = [];
      }
    }
    if (cur.length > 3) addRoad(simplify(cur, 0.05), 0);
  }

  // ---- Bymur ----
  const wall = [];
  const wallOn = p.includeCityWall || style === 'medieval';
  const Rw = (style === 'medieval' ? 0.72 : 0.42) * Rcity;
  let wallPts = null;
  if (wallOn) {
    wallPts = Array.from({ length: 181 }, (_, k) => {
      const a = (k / 180) * TAU;
      const rr = Rw * (1 + 0.1 * noise.simplex2(Math.cos(a) * 1.2 + 3, Math.sin(a) * 1.2));
      return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
    });
  }

  // ---- Sidegater som vokser ut fra veiene ----
  const STEP = 1.2;
  const grow = (p0, h, parentId) => {
    const pts = [p0];
    const maxLen = spacing * rng.range(2, 6);
    let [x, y] = p0;
    const myId = roads.length;
    for (let len = 0; len < maxLen; len += STEP) {
      h = steer(x, y, h);
      const q = [x + Math.cos(h) * STEP, y + Math.sin(h) * STEP];
      // Kryss med eksisterende vei: stopp i krysset
      let hit = null;
      for (const s of segsNear(Math.min(x, q[0]) - 0.1, Math.min(y, q[1]) - 0.1, Math.max(x, q[0]) + 0.1, Math.max(y, q[1]) + 0.1)) {
        if (s.id === myId || (len < 0.01 && s.id === parentId)) continue;
        const r = segIntersect([x, y], q, s.a, s.b);
        if (r && (!hit || r[0] < hit[0])) hit = r;
      }
      if (hit) {
        pts.push(hit[1]);
        return pts;
      }
      if (!inCity(q[0], q[1]) || inWater(q[0], q[1], 0.8)) break;
      if (wallPts && Math.abs(Math.hypot(q[0] - cx, q[1] - cy) - Rw) < 1.2) break;
      // For nær en annen vei: parallell = blindvei, ellers kobles den på
      if (len > spacing * 0.3) {
        const n = nearest(q[0], q[1], spacing * 0.45, (id) => id === myId || (len < spacing && id === parentId));
        if (n) {
          const dir = Math.atan2(n.s.b[1] - n.s.a[1], n.s.b[0] - n.s.a[0]);
          if (Math.abs(Math.cos(angDiff(dir, h))) > 0.85) break;
          pts.push(q, n.pt);
          return pts;
        }
      }
      pts.push(q);
      [x, y] = q;
    }
    return pts.length * STEP > spacing * 0.9 ? pts : null;
  };
  const queue = roads.map((_, i) => i);
  let guard = 0;
  while (queue.length && roads.length < 2500 && guard++ < 6000) {
    const id = queue.shift();
    const pts = roads[id].pts;
    let acc = rng.range(0, spacing);
    for (let i = 1; i < pts.length; i++) {
      const [a, c] = [pts[i - 1], pts[i]];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      acc += L;
      while (acc >= spacing) {
        acc -= spacing;
        const f = 1 - acc / Math.max(L, 1e-9);
        const s0 = [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f];
        const t = Math.atan2(c[1] - a[1], c[0] - a[0]);
        for (const side of [1, -1]) {
          if (rng.random() > p.branchProbability) continue;
          const st = grow(s0, t + (side * Math.PI) / 2, id);
          if (st) queue.push(addRoad(simplify(st, 0.05), 1));
        }
      }
    }
  }

  // ---- Bymur med tårn og porter ----
  if (wallPts) {
    let cur = [];
    const towers = [];
    let acc = 0;
    for (let i = 0; i < wallPts.length; i++) {
      const [x, y] = wallPts[i];
      const gate = roadDist(x, y, 2.2) < 2.2;
      if (i > 0) acc += Math.hypot(x - wallPts[i - 1][0], y - wallPts[i - 1][1]);
      if (gate) {
        if (cur.length > 1) wall.push(cur, offset(cur, 1));
        cur = [];
        continue;
      }
      cur.push([x, y]);
      if (acc > 14 * sc) {
        acc = 0;
        towers.push([x, y]);
      }
    }
    if (cur.length > 1) wall.push(cur, offset(cur, 1));
    for (const [x, y] of towers) {
      const a = Math.atan2(y - cy, x - cx);
      const s = 1.6;
      const c = [Math.cos(a), Math.sin(a)];
      const n = [-c[1], c[0]];
      wall.push([[x + (c[0] + n[0]) * s, y + (c[1] + n[1]) * s], [x + (c[0] - n[0]) * s, y + (c[1] - n[1]) * s], [x + (-c[0] - n[0]) * s, y + (-c[1] - n[1]) * s], [x + (-c[0] + n[0]) * s, y + (-c[1] + n[1]) * s], [x + (c[0] + n[0]) * s, y + (c[1] + n[1]) * s]]);
    }
  }

  // ---- Parker ----
  const parks = [];
  const trees = [];
  for (let k = 0; k < Math.round(p.parkCount); k++) {
    for (let tries = 0; tries < 30; tries++) {
      const x = b.x + rng.range(0.12, 0.88) * b.w;
      const y = b.y + rng.range(0.12, 0.88) * b.h;
      const r = rng.range(5, 12) * sc;
      if (!inCity(x, y) || inWater(x, y, r * 0.5) || parks.some((q) => Math.hypot(q[0] - x, q[1] - y) < q[2] + r)) continue;
      parks.push([x, y, r]);
      for (let t = 0; t < r * r * 0.9; t++) {
        const a = rng.range(0, TAU);
        const d = r * Math.sqrt(rng.random());
        const tx = x + d * Math.cos(a);
        const ty = y + d * Math.sin(a);
        if (roadDist(tx, ty, 1.6) < 1.6 || inWater(tx, ty, 0.6) || trees.some((q) => Math.hypot(q[0] - tx, q[1] - ty) < 2)) continue;
        trees.push([tx, ty, rng.range(0.5, 0.9)]);
      }
      break;
    }
  }
  const inPark = (x, y) => parks.some(([px, py, r]) => Math.hypot(px - x, py - y) < r);

  // ---- Hus langs gatene ----
  const houses = [];
  const hatch = [];
  if (p.fillBlocksWithBuildings) {
    const bh = new Map();
    const HC = 6;
    const overlaps = (poly) => {
      const xs = poly.map((q) => q[0]);
      const ys = poly.map((q) => q[1]);
      const axes = [];
      for (let gi = Math.floor(Math.min(...xs) / HC); gi <= Math.floor(Math.max(...xs) / HC); gi++)
        for (let gj = Math.floor(Math.min(...ys) / HC); gj <= Math.floor(Math.max(...ys) / HC); gj++)
          for (const o of bh.get(key(gi, gj)) || []) {
            // SAT for to rektangler
            let sep = false;
            for (const pg of [poly, o]) {
              for (let i = 0; i < 2 && !sep; i++) {
                const ex = pg[i + 1][0] - pg[i][0];
                const ey = pg[i + 1][1] - pg[i][1];
                const ax = [-ey, ex];
                const pr = (pp) => pp.map((q) => q[0] * ax[0] + q[1] * ax[1]);
                const A1 = pr(poly.slice(0, 4));
                const B1 = pr(o.slice(0, 4));
                if (Math.max(...A1) < Math.min(...B1) + 0.15 || Math.max(...B1) < Math.min(...A1) + 0.15) sep = true;
              }
            }
            if (!sep) return true;
          }
      void axes;
      return false;
    };
    const addHouse = (poly) => {
      const xs = poly.map((q) => q[0]);
      const ys = poly.map((q) => q[1]);
      for (let gi = Math.floor(Math.min(...xs) / HC); gi <= Math.floor(Math.max(...xs) / HC); gi++)
        for (let gj = Math.floor(Math.min(...ys) / HC); gj <= Math.floor(Math.max(...ys) / HC); gj++) {
          const k = key(gi, gj);
          if (!bh.has(k)) bh.set(k, []);
          bh.get(k).push(poly);
        }
    };
    const insideWall = (x, y) => !wallPts || Math.abs(Math.hypot(x - cx, y - cy) - Rw) > 2.2;
    for (const road of roads) {
      const setback = road.level === 0 ? 1.4 : 0.9;
      const pts = resample(road.pts, 0.5);
      let i = 0;
      while (i < pts.length - 2) {
        const wB = rng.range(2.4, 4.8) * Math.sqrt(sc);
        const n = Math.max(2, Math.round(wB / 0.5));
        const j = Math.min(pts.length - 1, i + n);
        const [a, c] = [pts[i], pts[j]];
        const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (L < 1.5) break;
        const t = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
        for (const side of [1, -1]) {
          const nrm = [-t[1] * side, t[0] * side];
          const d = rng.range(2.5, 6) * Math.sqrt(sc);
          const o0 = setback;
          const pad = 0.15;
          const poly = [
            [a[0] + t[0] * pad + nrm[0] * o0, a[1] + t[1] * pad + nrm[1] * o0],
            [c[0] - t[0] * pad + nrm[0] * o0, c[1] - t[1] * pad + nrm[1] * o0],
            [c[0] - t[0] * pad + nrm[0] * (o0 + d), c[1] - t[1] * pad + nrm[1] * (o0 + d)],
            [a[0] + t[0] * pad + nrm[0] * (o0 + d), a[1] + t[1] * pad + nrm[1] * (o0 + d)],
          ];
          poly.push(poly[0]);
          const mid = [(poly[0][0] + poly[2][0]) / 2, (poly[0][1] + poly[2][1]) / 2];
          const test = [...poly.slice(0, 4), mid];
          if (test.some(([x, y]) => !inCity(x, y) || inWater(x, y, 0.5) || inPark(x, y) || !insideWall(x, y))) continue;
          if (test.some(([x, y]) => roadDist(x, y, setback * 0.8) < setback * 0.8)) continue;
          if (overlaps(poly)) continue;
          addHouse(poly);
          houses.push(poly);
          if (p.hatchBuildings) {
            // 45° skravering i husets eget koordinatsystem
            const u = [poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]];
            const v = [poly[3][0] - poly[0][0], poly[3][1] - poly[0][1]];
            const lu = Math.hypot(...u);
            const lv = Math.hypot(...v);
            const at = (s, r) => [poly[0][0] + (u[0] * s) / lu + (v[0] * r) / lv, poly[0][1] + (u[1] * s) / lu + (v[1] * r) / lv];
            const sp = p.hatchSpacingMm * Math.SQRT2;
            for (let c0 = -lu + sp / 2; c0 < lv; c0 += sp) {
              // linja r = s + c0, innenfor 0..lu, 0..lv
              const s0 = Math.max(0, -c0);
              const s1 = Math.min(lu, lv - c0);
              if (s1 - s0 > 0.3) hatch.push([at(s0, s0 + c0), at(s1, s1 + c0)]);
            }
          }
        }
        i = j;
      }
    }
  }

  // ---- Tegn veiene (hovedveier med to streker, broer over elva) ----
  const main = [];
  const streets = [];
  const bridges = [];
  for (const road of roads) {
    if (road.level === 0) {
      main.push(offset(road.pts, 0.35), offset(road.pts, -0.35));
      if (river) {
        // Broer der hovedveien krysser elva
        const dense = resample(road.pts, 0.4);
        let start = -1;
        for (let i = 0; i < dense.length; i++) {
          const w = inWater(dense[i][0], dense[i][1], 0.6);
          if (w && start < 0) start = i;
          if ((!w || i === dense.length - 1) && start >= 0) {
            const seg = dense.slice(Math.max(0, start - 2), Math.min(dense.length, i + 3));
            if (seg.length > 2) bridges.push(offset(seg, 1.2), offset(seg, -1.2));
            start = -1;
          }
        }
      }
    } else streets.push(road.pts);
  }
  const water = [];
  if (river) {
    for (const s of [-riverHalf, riverHalf]) {
      const bank = offset(resample(river, 0.6), s);
      // bryt elvebredden der broene går
      let cur = [];
      for (const pt of bank) {
        const onBridge = bridges.some((bq) => bq.some((q) => Math.abs(q[0] - pt[0]) < 1.4 && Math.abs(q[1] - pt[1]) < 1.4));
        if (!onBridge) cur.push(pt);
        else {
          if (cur.length > 1) water.push(cur);
          cur = [];
        }
      }
      if (cur.length > 1) water.push(cur);
    }
  }
  const parkLines = [];
  for (const [x, y, r] of trees) parkLines.push(Array.from({ length: 13 }, (_, k) => [x + r * Math.cos((k / 12) * TAU), y + r * Math.sin((k / 12) * TAU)]));
  for (const [x, y, r] of parks) {
    // Stiplet parkgrense
    const n = Math.ceil((TAU * r) / 1.2);
    for (let k = 0; k < n; k += 2) parkLines.push([[x + r * Math.cos((k / n) * TAU), y + r * Math.sin((k / n) * TAU)], [x + r * Math.cos(((k + 1) / n) * TAU), y + r * Math.sin(((k + 1) / n) * TAU)]]);
  }

  const clip = (arr) => arr.flatMap((pl) => clipPolyline(pl, b));
  if (p.layerByHierarchy) {
    return [
      { layerIndex: 0, name: 'Hovedveier og broer', polylines: clip([...main, ...bridges]) },
      { layerIndex: 1, name: 'Gater', polylines: clip(streets) },
      { layerIndex: 2, name: 'Vann', polylines: clip(water) },
      { layerIndex: 3, name: 'Hus', polylines: clip(houses) },
      { layerIndex: 4, name: 'Skravering', polylines: clip(hatch) },
      { layerIndex: 5, name: 'Bymur og parker', polylines: clip([...wall, ...parkLines]) },
    ].filter((l) => l.polylines.length);
  }
  return [
    { layerIndex: 0, name: 'By', polylines: clip([...main, ...bridges, ...streets, ...houses, ...wall, ...parkLines]) },
    { layerIndex: 1, name: 'Vann', polylines: clip(water) },
    { layerIndex: 2, name: 'Skravering', polylines: clip(hatch) },
  ].filter((l) => l.polylines.length);
}
