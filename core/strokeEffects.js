// core/strokeEffects.js
// Streffekter som virker på ALLE algoritmer, etter at generatoren har tegnet:
//   1. Noder i hjørnene (prikker, ringer, løkker, luker, kryss ...)
//   2. Avrunding av hjørner (bue, avfasing eller innbuet), fast eller tilfeldig radius
//   3. Doble og flere streker (avstand, side, skjelving, ender, kryssinger)
//   4. Forstyrrelser: opptil 3 blandet (støy, håndskjelving, bølger, virvel, linse, ringer, ru, brudd)
// DOM-fritt og deterministisk (seed).

import { append } from './polyline.js';
import { createRng, hashSeed } from './prng.js';
import { createNoise } from './noise.js';
import { shapeRings } from './shapes.js';
import { joinPolylines } from './optimizer.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

export const DISTURBANCES = ['none', 'noise', 'hand', 'waves', 'swirl', 'lens', 'ripples', 'rough', 'breaks', 'audio'];
export const DISTURBANCE_LABELS = {
  none: 'Ingen',
  noise: 'Støy (myk forskyvning)',
  hand: 'Håndskjelving (rolig drift og fin skjelving)',
  waves: 'Bølger',
  swirl: 'Virvel rundt midtpunktet',
  lens: 'Linse (bule ut, eller inn med minus)',
  ripples: 'Ringer i vann',
  rough: 'Ru strek (tilfeldige knekk)',
  breaks: 'Brudd (strekene deles opp)',
  audio: 'Lyd (bølger som følger lydstyrken, tiden går i retningen)',
};
export const NODE_TYPES = ['none', 'dots', 'circles', 'loops', 'gaps', 'ticks', 'cross', 'squares'];
export const NODE_LABELS = {
  none: 'Ingen',
  dots: 'Prikker (fylte)',
  circles: 'Ringer',
  loops: 'Løkker (streken slår en løkke)',
  gaps: 'Luker (pennen løftes)',
  ticks: 'Små streker på tvers',
  cross: 'Kryss',
  squares: 'Små kvadrater',
};

/** Er noen streffekt slått på? */
export function hasStrokeEffects(g) {
  return (
    [1, 2, 3].some((k) => g[`fx${k}Type`] && g[`fx${k}Type`] !== 'none' && g[`fx${k}Strength`] !== 0) ||
    (g.fxCornerMode && g.fxCornerMode !== 'none') ||
    (g.fxNodeType && g.fxNodeType !== 'none') ||
    (g.fxMultiCount ?? 1) > 1 ||
    thickPlan(g) !== null
  );
}

/**
 * Tykk strek: hvor mange parallelle streker og hvor tett, ut fra ønsket tykkelse og pennens bredde.
 * Avstanden er høyst 70 % av pennebredden, så strekene overlapper og ser ut som én linje.
 */
export function thickPlan(g) {
  const T = g.fxThickMm ?? 0;
  const pw = Math.max(0.05, Number(g.penWidthMm ?? 0.4));
  if (!(T > pw * 1.05)) return null;
  const count = Math.min(40, Math.ceil((T - pw) / (0.7 * pw)) + 1);
  return { count, spacing: (T - pw) / (count - 1) };
}

/**
 * Bruker effektene på lagene. `b` er tegneområdet (mm). Returnerer nye lag.
 */
/** «Gjelder for»: all, '3' (bare lag 3) eller 'x3' (alle unntatt lag 3). Gir true for lag som hoppes over. */
export function layerSkipper(v) {
  if (!v || v === 'all') return () => false;
  const s = String(v);
  if (s[0] === 'x') {
    const n = Number(s.slice(1)) - 1;
    return (i) => i === n;
  }
  const n = Number(s) - 1;
  return (i) => i !== n;
}

export function applyStrokeEffects(layers, g, b, seed = 1, colors = [], { audio = null } = {}) {
  if (!hasStrokeEffects(g)) return layers;
  const tp = thickPlan(g);
  if (tp) g = { ...g, fxMultiCount: tp.count, fxMultiSpacingMm: tp.spacing, fxMultiEnds: 'continuous', fxMultiSide: 'center', fxMultiJitterMm: 0, fxMultiTrimMm: 0, fxMultiCrossings: 'overlap', fxMultiShape: g.fxThickShape || 'even' };
  // Hovedlinjene måles mot strekene i alle lagene, så et lag med bare småstreker blir tynt
  if (tp && g.fxThickShape === 'long') g.fxLineWeight = lineWeights(joinPolylines(layers.flatMap((l) => l.polylines.filter((pl) => pl?.length >= 2)), 0.02));
  const rng = createRng(hashSeed(seed, 7771));
  const noise = createNoise(hashSeed(seed, 7772));
  const skip = layerSkipper(g.fxLayers);
  const weight = areaWeight(g, b, seed, noise);
  const needsJoin = (g.fxMultiCount ?? 1) > 1 || (g.fxCornerMode && g.fxCornerMode !== 'none') || (g.fxNodeType && g.fxNodeType !== 'none');
  const out = [];
  const nodeExtra = [];
  for (const layer of layers) {
    if (skip(layer.layerIndex)) {
      out.push(layer);
      continue;
    }
    let lines = layer.polylines.filter((pl) => pl && pl.length >= 2);
    let marks = [];
    // Streker som henger sammen ende mot ende, slås sammen først, så hjørner og doble streker
    // ikke får falske ender der generatoren har delt opp streken
    if (needsJoin) lines = joinPolylines(lines, 0.02);
    // 1. Noder (finnes i de opprinnelige hjørnene)
    if (g.fxNodeType && g.fxNodeType !== 'none') {
      const res = applyNodes(lines, g, rng);
      lines = res.lines;
      marks = res.marks;
    }
    // 2. Avrunding
    if (g.fxCornerMode && g.fxCornerMode !== 'none') lines = lines.map((pl) => roundCorners(pl, g, rng));
    // 3. Doble og flere streker
    if ((g.fxMultiCount ?? 1) > 1) lines = multiLines(lines, g, rng, noise);
    // 4. Forstyrrelser (også nodene, så de følger streken)
    for (const k of [1, 2, 3]) {
      const type = g[`fx${k}Type`];
      if (!type || type === 'none') continue;
      const o = {
        type,
        strength: g[`fx${k}Strength`] ?? 2,
        scale: Math.max(0.2, g[`fx${k}ScaleMm`] ?? 20),
        angle: (g[`fx${k}AngleDeg`] ?? 0) * DEG,
        cx: b.x + b.w * ((g.fxCenterXPct ?? 50) / 100),
        cy: b.y + b.h * ((g.fxCenterYPct ?? 50) / 100),
        salt: k * 131,
      };
      if (type === 'audio') {
        if (!audio?.samples?.length) continue;
        Object.assign(o, audioField(audio, b, o.angle));
      }
      lines = disturb(lines, o, rng, noise, weight);
      if (marks.length && type !== 'breaks') marks = disturb(marks, o, rng, noise, weight);
    }
    if (marks.length && g.fxNodeLayer === 'own') {
      append(nodeExtra, marks);
      marks = [];
    }
    out.push({ ...layer, polylines: [...lines, ...marks] });
  }
  if (nodeExtra.length) {
    const idx = Math.min(11, out.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
    out.push({ layerIndex: idx, name: 'Noder', color: colors[idx % colors.length] || '#111111', polylines: nodeExtra });
  }
  return out;
}

// ---------------------------------------------------------------- område

function areaWeight(g, b, seed, noise) {
  const area = g.fxArea || 'all';
  if (area === 'all') return null;
  const cx = b.x + b.w * ((g.fxCenterXPct ?? 50) / 100);
  const cy = b.y + b.h * ((g.fxCenterYPct ?? 50) / 100);
  const R = Math.hypot(b.w, b.h) / 2;
  if (area === 'shape-inside' || area === 'shape-outside') {
    const rings = g.shapeType && g.shapeType !== 'none' ? shapeRings(g, b, seed, 0) : null;
    if (!rings) return null;
    const want = area === 'shape-inside';
    return (x, y) => (insideRings(rings, x, y) === want ? 1 : 0);
  }
  if (area === 'center') return (x, y) => Math.max(0, 1 - Math.hypot(x - cx, y - cy) / (R * 0.8)) ** 1.5;
  if (area === 'edges') return (x, y) => Math.min(1, (Math.hypot(x - cx, y - cy) / (R * 0.9)) ** 2);
  if (area === 'top') return (x, y) => Math.max(0, Math.min(1, 1 - (y - b.y) / b.h));
  if (area === 'bottom') return (x, y) => Math.max(0, Math.min(1, (y - b.y) / b.h));
  if (area === 'patches') {
    const s = 1 / Math.max(20, Math.min(b.w, b.h) / 3);
    return (x, y) => smooth01((noise.simplex2(x * s + 71.3, y * s - 12.9) - 0.05) * 3);
  }
  return null;
}

const smooth01 = (t) => {
  const c = Math.max(0, Math.min(1, (t + 1) / 2));
  return c * c * (3 - 2 * c);
};

function insideRings(rings, x, y) {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i];
      const [xj, yj] = r[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

// ---------------------------------------------------------------- forstyrrelser

function totalLength(lines) {
  let s = 0;
  for (const pl of lines) for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
}

/** Deler opp lange segmenter så forskyvningen kan bøye dem. */
function densify(pl, step) {
  const out = [pl[0]];
  for (let i = 1; i < pl.length; i++) {
    const [ax, ay] = pl[i - 1];
    const [bx, by] = pl[i];
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.min(4000, Math.floor(d / step));
    for (let k = 1; k <= n; k++) {
      const f = k / (n + 1);
      out.push([ax + (bx - ax) * f, ay + (by - ay) * f]);
    }
    out.push(pl[i]);
  }
  return out;
}

function disturb(lines, o, rng, noise, weight) {
  if (o.type === 'breaks') return breakLines(lines, o, rng, weight);
  // Punktavstand: fin nok til å vise effekten, men med et tak på antall punkter
  const len = totalLength(lines);
  let step = Math.max(0.25, Math.min(2, o.scale / 8));
  if (o.type === 'rough') step = Math.max(0.25, o.scale);
  if (o.type === 'hand') step = Math.max(0.2, Math.min(1, o.scale / 20));
  if (len / step > 350000) step = len / 350000;
  const S = o.strength;
  const out = [];
  for (const raw of lines) {
    const pl = densify(raw, step);
    const closed = pl.length > 2 && Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) < 1e-6;
    let moved;
    if (o.type === 'rough') {
      // Tilfeldig per punkt, men samme punkt får alltid samme knekk, så streker som møtes, henger sammen
      moved = pl.map(([x, y]) => {
        const w = weight ? weight(x, y) : 1;
        const h1 = hash2(x, y, o.salt);
        const h2 = hash2(y, x, o.salt + 1);
        return [x + (h1 * 2 - 1) * S * w, y + (h2 * 2 - 1) * S * w];
      });
    } else moved = pl.map(([x, y]) => displace(x, y, o, noise, weight));
    if (closed) moved[moved.length - 1] = moved[0].slice();
    out.push(moved);
  }
  return out;
}

function displace(x, y, o, noise, weight) {
  const w = weight ? weight(x, y) : 1;
  if (w <= 0) return [x, y];
  const S = o.strength * w;
  const sc = o.scale;
  switch (o.type) {
    case 'noise': {
      const f = 1 / sc;
      const dx = noise.fbm2(x * f + o.salt, y * f - 3.1, { octaves: 2 });
      const dy = noise.fbm2(x * f - 17.7, y * f + o.salt + 9.4, { octaves: 2 });
      return [x + dx * S, y + dy * S];
    }
    case 'hand': {
      // Rolig drift pluss fin skjelving. Feltet avhenger bare av posisjonen, så streker som møtes, henger sammen
      const f = 1 / sc;
      const g2 = f * 8;
      const dx = 0.8 * noise.simplex2(x * f + o.salt, y * f + 5.2) + 0.2 * noise.simplex2(x * g2 - 3.3, y * g2 + o.salt);
      const dy = 0.8 * noise.simplex2(x * f - 11.4, y * f + o.salt) + 0.2 * noise.simplex2(x * g2 + o.salt, y * g2 - 8.8);
      return [x + dx * S, y + dy * S];
    }
    case 'audio': {
      // Bølger der utslaget følger lydstyrken; tiden går langs retningen over hele tegneområdet
      const ux = Math.cos(o.angle);
      const uy = Math.sin(o.angle);
      const along = x * ux + y * uy;
      const t = Math.max(0, Math.min(1, (along - o.a0) / (o.a1 - o.a0 || 1)));
      const e = o.env[Math.min(o.env.length - 1, Math.floor(t * o.env.length))];
      const d = S * e * Math.sin((TAU * along) / sc);
      return [x - uy * d, y + ux * d];
    }
    case 'waves': {
      const ux = Math.cos(o.angle);
      const uy = Math.sin(o.angle);
      const d = S * Math.sin((TAU * (x * ux + y * uy)) / sc);
      return [x - uy * d, y + ux * d];
    }
    case 'swirl': {
      const dx = x - o.cx;
      const dy = y - o.cy;
      const r = Math.hypot(dx, dy);
      const fall = Math.exp(-((r / sc) ** 2));
      const a = (S * fall) / Math.max(r, sc * 0.25);
      const c = Math.cos(a);
      const s = Math.sin(a);
      return [o.cx + dx * c - dy * s, o.cy + dx * s + dy * c];
    }
    case 'lens': {
      const dx = x - o.cx;
      const dy = y - o.cy;
      const r = Math.hypot(dx, dy);
      if (r < 1e-9) return [x, y];
      const t = r / sc;
      const d = S * t * Math.exp(-t * t) * 2.3;
      return [x + (dx / r) * d, y + (dy / r) * d];
    }
    case 'ripples': {
      const dx = x - o.cx;
      const dy = y - o.cy;
      const r = Math.hypot(dx, dy);
      if (r < 1e-9) return [x, y];
      const d = S * Math.sin((TAU * r) / sc) * Math.exp(-r / (sc * 8));
      return [x + (dx / r) * d, y + (dy / r) * d];
    }
    default:
      return [x, y];
  }
}

function hash2(x, y, salt) {
  let h = (Math.round(x * 1000) * 374761393 + Math.round(y * 1000) * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Brudd: strekene deles i biter på ca. `scale` mm med luker på ca. `strength` mm. */
function breakLines(lines, o, rng, weight) {
  const dash = Math.max(0.5, o.scale);
  const gap = Math.max(0.2, Math.abs(o.strength));
  const out = [];
  for (const pl of lines) {
    let cur = [pl[0]];
    let left = dash * rng.range(0.5, 1.5);
    let gapLeft = 0;
    for (let i = 1; i < pl.length; i++) {
      let [ax, ay] = pl[i - 1];
      const [bx, by] = pl[i];
      let seg = Math.hypot(bx - ax, by - ay);
      while (seg > 1e-9) {
        if (gapLeft > 0) {
          const t = Math.min(seg, gapLeft);
          const f = t / seg;
          ax += (bx - ax) * f;
          ay += (by - ay) * f;
          seg -= t;
          gapLeft -= t;
          if (gapLeft <= 1e-9) cur = [[ax, ay]];
          continue;
        }
        const t = Math.min(seg, left);
        const f = t / seg;
        ax += (bx - ax) * f;
        ay += (by - ay) * f;
        seg -= t;
        left -= t;
        cur.push([ax, ay]);
        if (left <= 1e-9) {
          const w = weight ? weight(ax, ay) : 1;
          left = dash * rng.range(0.5, 1.5);
          if (rng.random() < w) {
            if (cur.length > 1) out.push(cur);
            cur = [];
            gapLeft = gap * rng.range(0.6, 1.4);
          }
        }
      }
    }
    if (cur.length > 1) out.push(cur);
  }
  return out;
}

// ---------------------------------------------------------------- hjørner

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const norm = (v) => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** Svingvinkel i et punkt (0 = rett fram, π = snur helt). */
function turnAngle(a, p, c) {
  const u = norm(sub(p, a));
  const v = norm(sub(c, p));
  return Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
}

function isClosedPl(pl) {
  return pl.length > 3 && Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) < 1e-6;
}

/** Hjørnene i en strek: indeks, forrige og neste punkt, og svingvinkel. */
function corners(pl, minTurn) {
  const closed = isClosedPl(pl);
  const pts = closed ? pl.slice(0, -1) : pl;
  const n = pts.length;
  const res = [];
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
    const a = pts[(i - 1 + n) % n];
    const c = pts[(i + 1) % n];
    const t = turnAngle(a, pts[i], c);
    if (t >= minTurn && Math.hypot(...sub(pts[i], a)) > 1e-6 && Math.hypot(...sub(c, pts[i])) > 1e-6) res.push({ i, t });
  }
  return { pts, closed, list: res };
}

function roundCorners(pl, g, rng) {
  if (pl.length < 3) return pl;
  const minTurn = (g.fxCornerMinAngleDeg ?? 25) * DEG;
  const share = (g.fxCornerSharePct ?? 100) / 100;
  const { pts, closed, list } = corners(pl, minTurn);
  if (!list.length) return pl;
  const n = pts.length;
  const at = new Map(list.map((c) => [c.i, c]));
  const out = [];
  const style = g.fxCornerStyle || 'arc';
  for (let i = 0; i < n; i++) {
    const c = at.get(i);
    if (!c || rng.random() >= share) {
      out.push(pts[i]);
      continue;
    }
    let r = g.fxCornerRadiusMm ?? 2;
    if (g.fxCornerMode === 'random') r = rng.range(Math.min(r, g.fxCornerRadiusMaxMm ?? r * 3), Math.max(r, g.fxCornerRadiusMaxMm ?? r * 3));
    const p = pts[i];
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const u = norm(sub(p, a)); // inn
    const v = norm(sub(b, p)); // ut
    const inner = Math.PI - c.t; // vinkelen mellom de to bena
    const lenIn = Math.hypot(...sub(p, a));
    const lenOut = Math.hypot(...sub(b, p));
    let t = r / Math.tan(Math.max(1e-3, inner / 2));
    const tMax = 0.5 * Math.min(lenIn, lenOut) * (g.fxCornerReach ?? 1);
    if (t > tMax) {
      t = tMax;
      r = t * Math.tan(inner / 2);
    }
    if (t < 1e-4) {
      out.push(p);
      continue;
    }
    const A = [p[0] - u[0] * t, p[1] - u[1] * t];
    const B = [p[0] + v[0] * t, p[1] + v[1] * t];
    if (style === 'chamfer') {
      out.push(A, B);
      continue;
    }
    if (style === 'scallop') {
      out.push(...arcPoints(p, A, B, t, true));
      continue;
    }
    const bis = norm([v[0] - u[0], v[1] - u[1]]);
    const C = [p[0] + bis[0] * (r / Math.sin(inner / 2)), p[1] + bis[1] * (r / Math.sin(inner / 2))];
    out.push(...arcPoints(C, A, B, r, true));
  }
  if (closed) out.push(out[0].slice());
  return out;
}

/** Bue fra A til B rundt C. short = korteste vei. */
function arcPoints(C, A, B, r, short = true) {
  let a0 = Math.atan2(A[1] - C[1], A[0] - C[0]);
  let a1 = Math.atan2(B[1] - C[1], B[0] - C[0]);
  let d = a1 - a0;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  if (!short) d = d > 0 ? d - TAU : d + TAU;
  const steps = Math.max(3, Math.min(64, Math.ceil((Math.abs(d) * r) / 0.3)));
  const pts = [];
  for (let k = 0; k <= steps; k++) {
    const a = a0 + (d * k) / steps;
    pts.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]);
  }
  return pts;
}

// ---------------------------------------------------------------- noder

function circle(x, y, r, n = null) {
  const m = n || Math.max(10, Math.min(48, Math.ceil(r * 14)));
  return Array.from({ length: m + 1 }, (_, k) => [x + r * Math.cos((k / m) * TAU), y + r * Math.sin((k / m) * TAU)]);
}

function applyNodes(lines, g, rng) {
  const type = g.fxNodeType;
  const size = Math.max(0.1, g.fxNodeSizeMm ?? 1);
  const where = g.fxNodeWhere || 'corners';
  const share = (g.fxNodeSharePct ?? 100) / 100;
  const minTurn = where === 'all' ? 0 : (g.fxNodeMinAngleDeg ?? 30) * DEG;
  const marks = [];
  const outLines = [];
  let budget = 60000;
  for (const pl of lines) {
    const hits = [];
    if (where !== 'ends') {
      const { pts, list } = corners(pl, minTurn);
      for (const c of list) hits.push({ i: c.i, p: pts[c.i], prev: pts[(c.i - 1 + pts.length) % pts.length], next: pts[(c.i + 1) % pts.length] });
    }
    if ((where === 'ends' || where === 'corners-ends') && !isClosedPl(pl)) {
      hits.push({ i: 0, p: pl[0], end: true, next: pl[1] });
      hits.push({ i: pl.length - 1, p: pl[pl.length - 1], end: true, prev: pl[pl.length - 2] });
    }
    const chosen = hits.filter(() => rng.random() < share && budget-- > 0);
    if (!chosen.length) {
      outLines.push(pl);
      continue;
    }
    if (type === 'gaps' || type === 'loops') {
      append(outLines, modifyAtNodes(pl, chosen, type, size));
      continue;
    }
    outLines.push(pl);
    for (const h of chosen) marks.push(...nodeMark(type, h, size, g));
  }
  return { lines: outLines, marks };
}

function nodeMark(type, h, s, g) {
  const [x, y] = h.p;
  const r = s / 2;
  if (type === 'circles') return [circle(x, y, r)];
  if (type === 'dots') {
    const step = Math.max(0.15, (g.penWidthMm ?? 0.4) * 0.8);
    const out = [];
    for (let rr = r; rr > step * 0.4; rr -= step) out.push(circle(x, y, rr));
    if (!out.length) out.push([[x - 0.05, y], [x + 0.05, y]]);
    return out;
  }
  if (type === 'squares') return [[[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r], [x - r, y - r]]];
  if (type === 'cross') return [[[x - r, y - r], [x + r, y + r]], [[x + r, y - r], [x - r, y + r]]];
  if (type === 'ticks') {
    // På tvers av streken (langs halveringslinjen i hjørner)
    let d;
    if (h.prev && h.next) {
      const u = norm(sub(h.p, h.prev));
      const v = norm(sub(h.next, h.p));
      d = norm([v[0] - u[0], v[1] - u[1]]);
      if (!Number.isFinite(d[0]) || Math.hypot(d[0], d[1]) < 0.5) d = [-u[1], u[0]];
    } else {
      const t = norm(h.next ? sub(h.next, h.p) : sub(h.p, h.prev));
      d = [-t[1], t[0]];
    }
    return [[[x - d[0] * r, y - d[1] * r], [x + d[0] * r, y + d[1] * r]]];
  }
  return [];
}

/** Luker eller løkker: streken endres i de valgte punktene. */
function modifyAtNodes(pl, chosen, type, s) {
  const closed = isClosedPl(pl);
  const pts = closed ? pl.slice(0, -1) : pl.slice();
  const n = pts.length;
  const set = new Map(chosen.filter((h) => !h.end || type === 'gaps').map((h) => [h.i, h]));
  if (type === 'loops') {
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push(pts[i]);
      const h = set.get(i);
      if (!h || !h.prev || !h.next) continue;
      const u = norm(sub(h.p, h.prev));
      const v = norm(sub(h.next, h.p));
      let o = norm([u[0] - v[0], u[1] - v[1]]); // utenfor hjørnet
      if (!Number.isFinite(o[0]) || Math.hypot(o[0], o[1]) < 0.5) o = [-u[1], u[0]];
      const r = s / 2;
      const C = [h.p[0] + o[0] * r, h.p[1] + o[1] * r];
      const a0 = Math.atan2(h.p[1] - C[1], h.p[0] - C[0]);
      const dir = u[0] * o[1] - u[1] * o[0] > 0 ? 1 : -1;
      const m = Math.max(12, Math.ceil(s * 10));
      for (let k = 1; k <= m; k++) {
        const a = a0 + (dir * TAU * k) / m;
        out.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]);
      }
    }
    if (closed) out.push(out[0].slice());
    return [out];
  }
  // Luker: bryt streken med en luke på s mm rundt punktet
  const half = s / 2;
  const pieces = [];
  let cur = [];
  const src = closed ? [...pts, pts[0]] : pts;
  for (let i = 0; i < src.length; i++) {
    const idx = i % n;
    const h = set.get(idx) && !(closed && i === src.length - 1 && i !== 0) ? set.get(idx) : null;
    if (!h) {
      cur.push(src[i]);
      continue;
    }
    const before = i > 0 ? src[i - 1] : null;
    const after = i < src.length - 1 ? src[i + 1] : null;
    if (before) {
      const d = Math.hypot(...sub(src[i], before));
      const f = Math.max(0, 1 - half / (d || 1));
      if (d > half) cur.push([before[0] + (src[i][0] - before[0]) * f, before[1] + (src[i][1] - before[1]) * f]);
    }
    if (cur.length > 1) pieces.push(cur);
    cur = [];
    if (after) {
      const d = Math.hypot(...sub(after, src[i]));
      if (d > half) cur.push([src[i][0] + (after[0] - src[i][0]) * (half / d), src[i][1] + (after[1] - src[i][1]) * (half / d)]);
    }
  }
  if (cur.length > 1) pieces.push(cur);
  return pieces;
}

// ---------------------------------------------------------------- doble og flere streker

/** Parallell strek i avstand d (venstre side positiv), med gjæringsgrense. */
export function offsetLine(pl, d, scales = null) {
  const n = pl.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pl[Math.max(0, i - 1)];
    const c = pl[Math.min(n - 1, i + 1)];
    let n1 = null;
    let n2 = null;
    if (i > 0) {
      const t = norm(sub(pl[i], a));
      n1 = [-t[1], t[0]];
    }
    if (i < n - 1) {
      const t = norm(sub(c, pl[i]));
      n2 = [-t[1], t[0]];
    }
    let m = n1 && n2 ? [n1[0] + n2[0], n1[1] + n2[1]] : n1 || n2;
    const ml = Math.hypot(m[0], m[1]);
    if (ml < 1e-6) m = n1 || n2;
    else m = [m[0] / ml, m[1] / ml];
    const ref = n1 || n2;
    const cos = Math.max(0.35, m[0] * ref[0] + m[1] * ref[1]);
    const di = scales ? d * scales[i] : d;
    out.push([pl[i][0] + (m[0] * di) / cos, pl[i][1] + (m[1] * di) / cos]);
  }
  return out;
}

function trimLine(pl, start, end) {
  if (start <= 0 && end <= 0) return pl;
  const L = pl.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]) : 0), 0);
  if (start + end >= L * 0.9) return null;
  const out = [];
  let s = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1];
    const b = pl[i];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const s0 = s;
    const s1 = s + d;
    s = s1;
    const lo = Math.max(s0, start);
    const hi = Math.min(s1, L - end);
    if (hi <= lo) continue;
    const pa = [a[0] + ((b[0] - a[0]) * (lo - s0)) / (d || 1), a[1] + ((b[1] - a[1]) * (lo - s0)) / (d || 1)];
    const pb = [a[0] + ((b[0] - a[0]) * (hi - s0)) / (d || 1), a[1] + ((b[1] - a[1]) * (hi - s0)) / (d || 1)];
    if (!out.length) out.push(pa);
    out.push(pb);
  }
  return out.length > 1 ? out : null;
}

function multiLines(lines, g, rng, noise) {
  const count = Math.max(1, Math.min(40, Math.round(g.fxMultiCount ?? 2)));
  const gap = Math.max(0.05, g.fxMultiSpacingMm ?? 0.8);
  const side = g.fxMultiSide || 'center';
  const jitter = g.fxMultiJitterMm ?? 0;
  const trim = g.fxMultiTrimMm ?? 0;
  const ends = g.fxMultiEnds || 'open';
  let base = lines;
  if (g.fxMultiCrossings === 'gap') base = gapAtCrossings(lines, gap * count + (g.fxMultiCrossGapMm ?? 0.6));
  const offs = Array.from({ length: count }, (_, k) => (side === 'center' ? (k - (count - 1) / 2) * gap : side === 'left' ? k * gap : -k * gap));
  const out = [];
  const shape = g.fxMultiShape || 'even';
  const weightOf = shape === 'long' ? g.fxLineWeight ?? lineWeights(base) : null;
  for (let pl of base) {
    if (pl.length < 2) continue;
    const closed = isClosedPl(pl);
    // Hovedlinjene får full tykkelse, og de korte strekene pennens egen
    const share = weightOf ? weightOf(pl) : 1;
    const n = Math.max(1, Math.round(1 + (count - 1) * share));
    const lineOffs = n === count ? offs : Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * gap);
    // Varierende tykkelse langs streken: strekene samles mot endene, som et penselstrøk
    let scales = null;
    if (shape === 'hand') {
      // Trykket på pennen endrer seg langsomt langs streken. En lukket strek ender der den begynte.
      const L = totalLength([pl]);
      pl = densify(pl, Math.max(0.3, Math.min(2, L / 60)));
      const ph = rng.range(0, 500);
      const turns = Math.max(1, L / 45);
      let acc = 0;
      scales = pl.map((p, i) => {
        if (i) acc += Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]);
        const t = L > 0 ? acc / L : 0;
        const press = closed ? noise.simplex2(ph + (Math.cos(t * 2 * Math.PI) * turns) / 6, (Math.sin(t * 2 * Math.PI) * turns) / 6) : noise.simplex2(ph + t * turns, 3.3);
        const ends = closed ? 1 : Math.min(1, 0.25 + Math.min(acc, L - acc) / 4);
        return Math.max(0.05, 0.55 + 0.45 * press) * ends;
      });
    } else if (shape !== 'even' && shape !== 'long' && !closed) {
      const L = totalLength([pl]);
      pl = densify(pl, Math.max(0.3, Math.min(2, L / 60)));
      let acc = 0;
      scales = pl.map((p, i) => {
        if (i) acc += Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]);
        const t = L > 0 ? Math.min(1, acc / L) : 0.5;
        if (shape === 'swell') return Math.pow(Math.sin(Math.PI * t), 0.6);
        if (shape === 'taper-end') return Math.pow(1 - t, 0.5);
        if (shape === 'taper-start') return Math.pow(t, 0.5);
        return 1;
      });
    }
    const copies = [];
    lineOffs.forEach((d, k) => {
      let c = Math.abs(d) < 1e-9 ? pl.map((p) => p.slice()) : offsetLine(pl, d, scales);
      if (jitter > 0 && k > 0 || (jitter > 0 && side === 'center')) {
        const ph = rng.range(0, 500);
        let s = 0;
        c = c.map((p, i) => {
          if (i) s += Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]);
          return [p[0] + jitter * noise.simplex2(s * 0.08 + ph, 1.7), p[1] + jitter * noise.simplex2(s * 0.08 + ph, 9.2)];
        });
      }
      if (closed) c[c.length - 1] = c[0].slice();
      if (!closed && trim > 0 && k > 0) c = trimLine(c, trim * k * rng.range(0.6, 1.4), trim * k * rng.range(0.6, 1.4));
      if (c) copies.push(c);
    });
    if (closed || ends === 'open' || copies.length < 2) {
      out.push(...copies);
      continue;
    }
    if (ends === 'continuous') {
      // Én sammenhengende strek fram og tilbake: færre pennløft
      const path = [];
      copies.forEach((c, k) => path.push(...(k % 2 ? c.slice().reverse() : c)));
      out.push(path);
    } else {
      // Lukkede ender: ytterste strekene bindes sammen til en kontur
      const first = copies[0];
      const last = copies[copies.length - 1];
      out.push([...first, ...last.slice().reverse(), first[0].slice()]);
      out.push(...copies.slice(1, -1));
    }
  }
  return out;
}

/** Hvor viktig hver strek er (0–1), ut fra lengden sammenlignet med de andre strekene. */
function lineWeights(lines) {
  const all = lines.map((pl) => totalLength([pl])).sort((a, b) => a - b);
  const [low, high] = [all[Math.floor(all.length * 0.25)] || 0.1, all[Math.floor(all.length * 0.97)] || 1];
  const span = Math.log(Math.max(high, 0.1) / Math.max(low, 0.1));
  return (pl) => (span < 0.05 ? 1 : Math.max(0, Math.min(1, Math.log(Math.max(0.1, totalLength([pl])) / Math.max(low, 0.1)) / span)) ** 1.3);
}

/** Senere streker får en luke der de krysser tidligere streker (vevd uttrykk). */
function gapAtCrossings(lines, width) {
  const cell = Math.max(2, width * 3);
  const grid = new Map();
  const key = (i, j) => i * 100003 + j;
  const segs = [];
  const addSegs = (pl, id) => {
    for (let i = 1; i < pl.length; i++) {
      const a = pl[i - 1];
      const b = pl[i];
      const s = { a, b, id };
      const i0 = Math.floor(Math.min(a[0], b[0]) / cell);
      const i1 = Math.floor(Math.max(a[0], b[0]) / cell);
      const j0 = Math.floor(Math.min(a[1], b[1]) / cell);
      const j1 = Math.floor(Math.max(a[1], b[1]) / cell);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 400) continue;
      for (let ii = i0; ii <= i1; ii++)
        for (let jj = j0; jj <= j1; jj++) {
          const k = key(ii, jj);
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(s);
        }
      segs.push(s);
    }
  };
  const out = [];
  let checks = 0;
  lines.forEach((pl, id) => {
    // Finn krysningspunkter (som buelengde) mot tidligere streker
    const cuts = [];
    let s = 0;
    for (let i = 1; i < pl.length && checks < 3e6; i++) {
      const a = pl[i - 1];
      const b = pl[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const seen = new Set();
      const i0 = Math.floor(Math.min(a[0], b[0]) / cell);
      const i1 = Math.floor(Math.max(a[0], b[0]) / cell);
      const j0 = Math.floor(Math.min(a[1], b[1]) / cell);
      const j1 = Math.floor(Math.max(a[1], b[1]) / cell);
      for (let ii = i0; ii <= i1 && (i1 - i0 + 1) * (j1 - j0 + 1) <= 400; ii++)
        for (let jj = j0; jj <= j1; jj++) {
          for (const sg of grid.get(key(ii, jj)) || []) {
            if (seen.has(sg)) continue;
            seen.add(sg);
            checks++;
            const t = segT(a, b, sg.a, sg.b);
            if (t !== null) cuts.push(s + t * d);
          }
        }
      s += d;
    }
    if (!cuts.length) out.push(pl);
    else {
      cuts.sort((x, y) => x - y);
      let from = 0;
      for (const c of cuts) {
        const piece = trimRange(pl, from, c - width / 2);
        if (piece) out.push(piece);
        from = Math.max(from, c + width / 2);
      }
      const piece = trimRange(pl, from, Infinity);
      if (piece) out.push(piece);
    }
    addSegs(pl, id);
  });
  return out;
}

function trimRange(pl, from, to) {
  const L = pl.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]) : 0), 0);
  return trimLine(pl, Math.max(0, from), Math.max(0, L - Math.min(L, to)));
}

function segT(p, q, a, b) {
  const r = [q[0] - p[0], q[1] - p[1]];
  const s = [b[0] - a[0], b[1] - a[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return null;
  const t = ((a[0] - p[0]) * s[1] - (a[1] - p[1]) * s[0]) / den;
  const u = ((a[0] - p[0]) * r[1] - (a[1] - p[1]) * r[0]) / den;
  if (t <= 1e-9 || t >= 1 - 1e-9 || u < 0 || u > 1) return null;
  return t;
}

/** Lydstyrke langs tegneområdet (0..1), til forstyrrelsen «Lyd». */
function audioField(audio, b, angle) {
  const n = 800;
  const smp = audio.samples;
  const per = Math.max(1, Math.floor(smp.length / n));
  const env = new Float32Array(n);
  let m = 1e-9;
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = i * per; j < Math.min(smp.length, (i + 1) * per); j++) sum += smp[j] * smp[j];
    env[i] = Math.sqrt(sum / per);
  }
  for (let i = 1; i < n; i++) env[i] = env[i - 1] * 0.5 + env[i] * 0.5;
  for (let i = n - 2; i >= 0; i--) env[i] = env[i + 1] * 0.5 + env[i] * 0.5;
  // Fra stilleste til høyeste del: gir tydelig forskjell også når lyden aldri er helt stille
  let lo = Infinity;
  for (const v of env) (m = Math.max(m, v)), (lo = Math.min(lo, v));
  for (let i = 0; i < n; i++) env[i] = (env[i] - lo * 0.8) / (m - lo * 0.8 || 1);
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const proj = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y]) => x * ux + y * uy);
  return { env, a0: Math.min(...proj), a1: Math.max(...proj) };
}
