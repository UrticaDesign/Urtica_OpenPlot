// generators/worldMap.js
// Verdenskart og kart over verdensdeler (Europa, Norden …) fra Natural Earth (public domain).
// Kyst, landegrenser, innsjøer, elver, gradnett og bølgelinjer i havet, med flere projeksjoner.
// Alle data ligger ved (core/worldData.js), så kartet virker uten nett, også på testsiden.

import { WORLD } from '../core/worldData.js';
import { clipPolyline } from '../core/clipper.js';
import { clipToShape } from '../core/shapes.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';

const D = Math.PI / 180;

export const REGIONS = {
  world: { label: 'Hele verden', box: [-180, -90, 180, 90], proj: 'equalEarth', lon: 0, lat: 0, world: true },
  europe: { label: 'Europa', box: [-25, 34, 45, 72], proj: 'laea', lon: 10, lat: 52 },
  nordic: { label: 'Norden', box: [-25, 54, 33, 72], proj: 'laea', lon: 12, lat: 63 },
  scandinavia: { label: 'Skandinavia', box: [4, 54.5, 25, 71.5], proj: 'laea', lon: 14, lat: 63 },
  africa: { label: 'Afrika', box: [-20, -36, 53, 38], proj: 'laea', lon: 18, lat: 2 },
  asia: { label: 'Asia', box: [25, -10, 150, 78], proj: 'laea', lon: 90, lat: 40 },
  northAmerica: { label: 'Nord-Amerika', box: [-170, 7, -50, 80], proj: 'laea', lon: -100, lat: 45 },
  southAmerica: { label: 'Sør-Amerika', box: [-82, -56, -34, 13], proj: 'laea', lon: -60, lat: -18 },
  oceania: { label: 'Oseania', box: [110, -48, 180, 0], proj: 'laea', lon: 145, lat: -25 },
  arctic: { label: 'Arktis (sett ovenfra)', box: [-180, 58, 180, 90], proj: 'laea', lon: 0, lat: 90 },
  antarctic: { label: 'Antarktis', box: [-180, -90, 180, -58], proj: 'laea', lon: 0, lat: -90 },
  globe: { label: 'Globus (velg midtpunkt)', box: null, proj: 'orthographic', lon: 10, lat: 50 },
};

export const PROJECTIONS = {
  auto: 'Passer til området',
  equalEarth: 'Equal Earth (riktige arealer)',
  naturalEarth: 'Natural Earth (avrundet)',
  mollweide: 'Mollweide (oval)',
  equirect: 'Plate carrée (rutenett)',
  mercator: 'Mercator (rette kurser, store poler)',
  laea: 'Lambert asimutal (ekte arealer rundt midten)',
  orthographic: 'Globus (ortografisk)',
};

export const meta = {
  id: 'worldMap',
  name: 'Verdenskart og Europakart',
  category: 'Kart',
  seedless: true,
  params: [
    { key: 'region', label: 'Område', type: 'select', options: Object.keys(REGIONS), labels: Object.fromEntries(Object.entries(REGIONS).map(([k, v]) => [k, v.label])), default: 'world' },
    { key: 'projection', label: 'Projeksjon', type: 'select', options: Object.keys(PROJECTIONS), labels: PROJECTIONS, default: 'auto', help: 'Et kart av en kule på flatt papir blir alltid forvrengt. Equal Earth og Mollweide viser landene i riktig størrelse; Mercator gjør Grønland like stort som Afrika.' },
    { key: 'centerLon', label: 'Midtpunkt: lengdegrad (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: (p) => p.region === 'world' || p.region === 'globe', help: 'Verdenskartet kan sentreres på Stillehavet (150) eller Amerika (−90).' },
    { key: 'centerLat', label: 'Midtpunkt: breddegrad (°)', type: 'range', min: -90, max: 90, step: 1, default: 50, showIf: { region: 'globe' } },
    { key: 'zoom', label: 'Zoom', type: 'range', min: 0.5, max: 6, step: 0.05, default: 1 },
    { key: 'panX', label: 'Flytt sidelengs (%)', type: 'range', min: -50, max: 50, step: 1, default: 0, showIf: (p) => p.zoom > 1 },
    { key: 'panY', label: 'Flytt opp/ned (%)', type: 'range', min: -50, max: 50, step: 1, default: 0, showIf: (p) => p.zoom > 1 },
    { key: 'detail', label: 'Detaljer', type: 'select', options: ['auto', 'low', 'high'], labels: { auto: 'Automatisk', low: 'Grove kystlinjer (1:110 mill.)', high: 'Fine kystlinjer (1:50 mill.)' }, default: 'auto' },
    { type: 'heading', label: 'Hva som tegnes' },
    { key: 'showCoast', label: 'Kystlinjer (land)', type: 'checkbox', default: true },
    { key: 'showBorders', label: 'Landegrenser', type: 'checkbox', default: true },
    { key: 'showLakes', label: 'Store innsjøer', type: 'checkbox', default: true },
    { key: 'showRivers', label: 'Store elver', type: 'checkbox', default: false },
    { key: 'graticuleDeg', label: 'Gradnett (°, 0 = av)', type: 'select', options: [0, 5, 10, 15, 20, 30], default: 15 },
    { key: 'specialParallels', label: 'Ekvator, vendesirkler og polarsirkler', type: 'checkbox', default: false },
    { key: 'showOutline', label: 'Kant rundt kloden', type: 'checkbox', default: true },
    { type: 'heading', label: 'Hav' },
    { key: 'rippleCount', label: 'Bølgelinjer langs kysten', type: 'range', min: 0, max: 12, step: 1, default: 0 },
    { key: 'rippleSpacingMm', label: 'Avstand mellom bølgelinjene (mm)', type: 'range', min: 0.6, max: 5, step: 0.1, default: 1.2, showIf: (p) => p.rippleCount > 0 },
    { key: 'rippleGrowth', label: 'Bølgelinjene sprer seg (vekst)', type: 'range', min: 1, max: 1.5, step: 0.01, default: 1.1, showIf: (p) => p.rippleCount > 0 },
    { key: 'minIslandMm', label: 'Fjern øyer mindre enn (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 0.8 },
    { key: 'smoothing', label: 'Glatt kystlinje', type: 'range', min: 0, max: 3, step: 1, default: 1 },
  ],
  presets: {},
};

// ---------------------------------------------------------------- projeksjoner (radianer inn, enhetsløse x, y ut; y opp)

function equalEarth(l, p) {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796;
  const t = Math.asin((Math.sqrt(3) / 2) * Math.sin(p));
  const t2 = t * t, t6 = t2 * t2 * t2;
  return [(2 * Math.sqrt(3) * l * Math.cos(t)) / (3 * (9 * A4 * t6 * t2 + 7 * A3 * t6 + 3 * A2 * t2 + A1)), A4 * t6 * t2 * t + A3 * t6 * t + A2 * t2 * t + A1 * t];
}
function naturalEarth(l, p) {
  const p2 = p * p, p4 = p2 * p2;
  return [l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))];
}
function mollweide(l, p) {
  if (Math.abs(p) > Math.PI / 2 - 1e-7) return [0, Math.sign(p) * Math.SQRT2];
  let t = p;
  const k = Math.PI * Math.sin(p);
  for (let i = 0; i < 20; i++) {
    const d = (2 * t + Math.sin(2 * t) - k) / (2 + 2 * Math.cos(2 * t));
    t -= d;
    if (Math.abs(d) < 1e-9) break;
  }
  return [((2 * Math.SQRT2) / Math.PI) * l * Math.cos(t), Math.SQRT2 * Math.sin(t)];
}
const mercator = (l, p) => [l, Math.log(Math.tan(Math.PI / 4 + Math.max(-1.484, Math.min(1.484, p)) / 2))];
const equirect = (l, p) => [l, p];

/** Lager en projeksjon: { kind: 'cyl'|'az', fwd(lonDeg, latDeg) → [x, y] | null, ... } */
export function makeProjection(name, lon0, lat0) {
  const cylinder = { equalEarth, naturalEarth, mollweide, mercator, equirect }[name];
  if (cylinder) {
    return { kind: 'cyl', name, lon0, fwd: (lon, lat) => cylinder(wrap(lon - lon0) * D, (name === 'mercator' ? Math.max(-85, Math.min(85, lat)) : lat) * D) };
  }
  // Asimutale: ortografisk (globus) og Lambert arealriktig, sentrert i (lon0, lat0)
  const sl0 = Math.sin(lat0 * D), cl0 = Math.cos(lat0 * D);
  const ortho = name === 'orthographic';
  const cmin = ortho ? 0 : -0.35; // Lambert: bakre del av kloden kuttes, ellers blåses den opp
  return {
    kind: 'az',
    name,
    lon0,
    lat0,
    cmin,
    center: [cl0 * Math.cos(lon0 * D), cl0 * Math.sin(lon0 * D), sl0],
    fwd: (lon, lat) => {
      const dl = (lon - lon0) * D, p = lat * D;
      const cp = Math.cos(p), sp = Math.sin(p), cd = Math.cos(dl);
      const cosc = sl0 * sp + cl0 * cp * cd;
      const x = cp * Math.sin(dl), y = cl0 * sp - sl0 * cp * cd;
      if (ortho) return [x, y];
      const k = Math.sqrt(2 / Math.max(1e-9, 1 + cosc));
      return [k * x, k * y];
    },
  };
}

const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const vec = (lon, lat) => [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)];
const toLonLat = ([x, y, z]) => [Math.atan2(y, x) / D, Math.asin(Math.max(-1, Math.min(1, z))) / D];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// ---------------------------------------------------------------- data

function decode(flat) {
  const out = [];
  let x = 0, y = 0;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i];
    y += flat[i + 1];
    out.push([x / 100, y / 100]);
  }
  return out;
}
const decoded = new Map();
function layerData(key) {
  if (!decoded.has(key)) decoded.set(key, (WORLD[key] || []).map(decode));
  return decoded.get(key);
}

/** Fyller inn punkter så lange strekninger følger krumningen i projeksjonen. */
function densify(line, maxDeg = 1) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / maxDeg);
    if (n > 1 && Math.abs(b[0] - a[0]) < 180)
      for (let k = 1; k < n; k++) {
        const q = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (a[2] && b[2]) q.push(1);
        out.push(q);
      }
    out.push(b);
  }
  return out;
}

// ---------------------------------------------------------------- deling ved sømmen og horisonten

/** Linje i (lon, lat) → biter i projiserte koordinater (uten hopp over sømmen eller bak kloden). */
function projectLine(line, P) {
  const pieces = [];
  let cur = [];
  if (P.kind === 'cyl') {
    let prev = null, prevLat = 0;
    for (const [lon, lat] of line) {
      const l = wrap(lon - P.lon0);
      if (prev !== null && Math.abs(l - prev) > 180) {
        // Del ved sømmen: punkt på kanten på begge sider, breddegraden interpoleres
        const side = prev > 0 ? 180 : -180;
        const l2 = l + (prev > 0 ? 360 : -360);
        const t = (side - prev) / (l2 - prev);
        const latS = prevLat + (lat - prevLat) * t;
        cur.push(P.fwd(P.lon0 + side - Math.sign(side) * 1e-6, latS));
        if (cur.length > 1) pieces.push(cur);
        cur = [P.fwd(P.lon0 - side + Math.sign(side) * 1e-6, latS)];
      }
      cur.push(P.fwd(lon, lat));
      prev = l;
      prevLat = lat;
    }
  } else {
    let prevV = null, prevIn = false;
    for (const [lon, lat] of line) {
      const v = vec(lon, lat);
      const inside = dot(v, P.center) >= P.cmin;
      if (prevV && inside !== prevIn) {
        const e = edgeCut(prevV, v, P);
        cur.push(P.fwd(...toLonLat(e)));
        if (!inside) {
          if (cur.length > 1) pieces.push(cur);
          cur = [];
        }
      }
      if (inside) cur.push(P.fwd(lon, lat));
      prevV = v;
      prevIn = inside;
    }
  }
  if (cur.length > 1) pieces.push(cur);
  return pieces;
}
function edgeCut(a, b, P) {
  const da = dot(a, P.center) - P.cmin, db = dot(b, P.center) - P.cmin;
  const t = da / (da - db);
  return norm([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}

/** Polygon (lon, lat) → lukkede polygoner i projiserte koordinater (kuttet ved sømmen eller horisonten). */
function projectPolygon(ring, P) {
  if (P.kind === 'cyl') {
    // Gjør lengdegradene sammenhengende, og klipp mot [lon0-180, lon0+180] for hver forskyvning
    const un = [];
    let off = 0;
    for (let i = 0; i < ring.length; i++) {
      let [lon, lat] = ring[i];
      if (i) {
        const d = lon + off - un[i - 1][0];
        if (d > 180) off -= 360;
        else if (d < -180) off += 360;
      }
      un.push([lon + off, lat]);
    }
    // En ring rundt polen (Antarktis) er ikke lukket når lengdegradene er gjort sammenhengende: lukk via polen
    const gap = un[un.length - 1][0] - un[0][0];
    if (Math.abs(ring[ring.length - 1][0] - ring[0][0]) < 180 && Math.abs(gap) > 180) {
      const pole = un.reduce((m, q) => m + q[1], 0) < 0 ? -90 : 90;
      un.push([un[un.length - 1][0], pole], [un[0][0], pole]);
    }
    const lo = P.lon0 - 180, hi = P.lon0 + 180;
    const out = [];
    const minL = Math.min(...un.map((p) => p[0])), maxL = Math.max(...un.map((p) => p[0]));
    for (let s = -720; s <= 720; s += 360) {
      if (maxL + s < lo || minL + s > hi) continue;
      let poly = un.map(([l, a]) => [l + s, a]);
      poly = clipHalf(poly, (p) => p[0] - lo, (a, b, t) => [lo, a[1] + (b[1] - a[1]) * t]);
      poly = clipHalf(poly, (p) => hi - p[0], (a, b, t) => [hi, a[1] + (b[1] - a[1]) * t]);
      if (poly.length < 3) continue;
      // Merk kunstige punkter (sømmen og polen), så kantene mellom dem ikke tegnes som kyst
      const art = ([l, a]) => Math.abs(l - lo) < 1e-6 || Math.abs(l - hi) < 1e-6 || Math.abs(a) > 89.9;
      const flagged = poly.map((q) => (art(q) ? [q[0], q[1], 1] : q));
      out.push(densify(flagged, 2).map(([l, a, f]) => { const r = P.fwd(Math.max(lo + 1e-6, Math.min(hi - 1e-6, l)), a); if (f) r.push(1); return r; }));
    }
    return out;
  }
  // Asimutal: klipp i 3D mot planet, kanten følger horisontsirkelen
  const vs = ring.map(([l, a]) => vec(l, a));
  const res = [];
  for (let i = 0; i < vs.length; i++) {
    const a = vs[i], b = vs[(i + 1) % vs.length];
    const ia = dot(a, P.center) >= P.cmin, ib = dot(b, P.center) >= P.cmin;
    if (ia) res.push({ v: a });
    if (ia !== ib) res.push({ v: edgeCut(a, b, P), edge: true });
  }
  if (res.length < 3) return [];
  // Mellom to påfølgende kantpunkter: bue langs horisonten
  const out = [];
  for (let i = 0; i < res.length; i++) {
    const a = res[i], b = res[(i + 1) % res.length];
    const q = P.fwd(...toLonLat(a.v));
    if (a.edge) q.push(1);
    out.push(q);
    if (a.edge && b.edge) for (const v of horizonArc(a.v, b.v, P)) out.push([...P.fwd(...toLonLat(v)), 1]);
  }
  return [out];
}

function horizonArc(a, b, P) {
  const c = P.center;
  const cc = c.map((x) => x * P.cmin);
  const ua = norm(a.map((x, i) => x - cc[i])), ub = norm(b.map((x, i) => x - cc[i]));
  const w = norm([c[1] * ua[2] - c[2] * ua[1], c[2] * ua[0] - c[0] * ua[2], c[0] * ua[1] - c[1] * ua[0]]);
  let ang = Math.atan2(dot(ub, w), dot(ub, ua));
  const r = Math.sqrt(Math.max(0, 1 - P.cmin * P.cmin));
  const n = Math.max(1, Math.ceil(Math.abs(ang) / (3 * D)));
  const pts = [];
  for (let k = 1; k < n; k++) {
    const t = (ang * k) / n;
    pts.push(cc.map((x, i) => x + r * (Math.cos(t) * ua[i] + Math.sin(t) * w[i])));
  }
  return pts;
}

/** Sutherland–Hodgman mot ett halvplan (f(p) >= 0 er innenfor). */
function clipHalf(poly, f, cut) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) {
      const c = cut(a, b, fa / (fa - fb));
      if (a[2] && b[2]) c[2] = 1;
      out.push(c);
    }
  }
  return out;
}

/** Klipper et lukket polygon mot et rektangel, så det fortsatt er lukket (for fyll). */
function clipPolygonRect(poly, r) {
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  let p = poly;
  p = clipHalf(p, (q) => q[0] - r.x, lerp);
  p = clipHalf(p, (q) => r.x + r.w - q[0], lerp);
  p = clipHalf(p, (q) => q[1] - r.y, lerp);
  p = clipHalf(p, (q) => r.y + r.h - q[1], lerp);
  return p;
}

/** Deler et polygon som er klippet mot rektangelet, så kantene som ligger langs arkkanten ikke tegnes. */
function openAtFrame(poly, r) {
  const e = 1e-6;
  const onSide = (a, b) =>
    (a[2] && b[2]) ||
    (Math.abs(a[0] - r.x) < e && Math.abs(b[0] - r.x) < e) ||
    (Math.abs(a[0] - r.x - r.w) < e && Math.abs(b[0] - r.x - r.w) < e) ||
    (Math.abs(a[1] - r.y) < e && Math.abs(b[1] - r.y) < e) ||
    (Math.abs(a[1] - r.y - r.h) < e && Math.abs(b[1] - r.y - r.h) < e);
  const n = poly.length;
  let start = -1;
  for (let i = 0; i < n; i++) if (onSide(poly[i], poly[(i + 1) % n])) { start = i; break; }
  const xy = (q) => [q[0], q[1]];
  if (start < 0) return { closed: true, lines: [[...poly, poly[0]].map(xy)] };
  const lines = [];
  let cur = [];
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n, j = (i + 1) % n;
    if (!cur.length) cur.push(poly[i]);
    if (onSide(poly[i], poly[j])) {
      if (cur.length > 1) lines.push(cur);
      cur = [];
    } else cur.push(poly[j]);
  }
  if (cur.length > 1) lines.push(cur);
  return { closed: false, lines: lines.map((l) => l.map(xy)) };
}

/** Deler en linje der den går utenfor rektangelet (punkter utenfor fjernes). */
function splitAtEdge(pl, r) {
  const out = [];
  let cur = [];
  for (const q of pl) {
    if (q[0] >= r.x && q[0] <= r.x + r.w && q[1] >= r.y && q[1] <= r.y + r.h) cur.push(q);
    else { if (cur.length > 1) out.push(cur); cur = []; }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

// ---------------------------------------------------------------- omriss av kloden

function outlineFor(P) {
  if (P.kind === 'az') {
    if (P.name !== 'orthographic') return null;
    const pts = [];
    for (let i = 0; i <= 120; i++) pts.push([Math.cos((i / 120) * 2 * Math.PI), Math.sin((i / 120) * 2 * Math.PI)]);
    return pts;
  }
  const latMax = P.name === 'mercator' ? 85 : 90;
  const pts = [];
  for (let a = -latMax; a <= latMax; a += 1) pts.push(P.fwd(P.lon0 + 180 - 1e-6, a));
  for (let l = 180; l >= -180; l -= 2) pts.push(P.fwd(P.lon0 + l * (1 - 1e-9), latMax));
  for (let a = latMax; a >= -latMax; a -= 1) pts.push(P.fwd(P.lon0 - 180 + 1e-6, a));
  for (let l = -180; l <= 180; l += 2) pts.push(P.fwd(P.lon0 + l * (1 - 1e-9), -latMax));
  return pts;
}

// ---------------------------------------------------------------- tegning

function rasterize(polys, b, cell) {
  const cols = Math.max(2, Math.ceil(b.w / cell)), rows = Math.max(2, Math.ceil(b.h / cell));
  const inside = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const y = b.y + (r + 0.5) * cell;
    const xs = [];
    for (const pl of polys)
      for (let i = 0; i < pl.length; i++) {
        const a = pl[i], c = pl[(i + 1) % pl.length];
        if ((a[1] > y) !== (c[1] > y)) xs.push(a[0] + ((y - a[1]) * (c[0] - a[0])) / (c[1] - a[1]));
      }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - b.x) / cell - 0.5)), c1 = Math.min(cols - 1, Math.floor((xs[k + 1] - b.x) / cell - 0.5));
      for (let c = c0; c <= c1; c++) inside[r * cols + c] ^= 1;
    }
  }
  return { cols, rows, inside };
}

function chamfer(land, W, H) {
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = land[i] ? 0 : 1e9;
  const s = Math.SQRT2;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      let m = d[i];
      if (x > 0) m = Math.min(m, d[i - 1] + 1);
      if (y > 0) { m = Math.min(m, d[i - W] + 1); if (x > 0) m = Math.min(m, d[i - W - 1] + s); if (x < W - 1) m = Math.min(m, d[i - W + 1] + s); }
      d[i] = m;
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!d[i]) continue;
      let m = d[i];
      if (x < W - 1) m = Math.min(m, d[i + 1] + 1);
      if (y < H - 1) { m = Math.min(m, d[i + W] + 1); if (x < W - 1) m = Math.min(m, d[i + W + 1] + s); if (x > 0) m = Math.min(m, d[i + W - 1] + s); }
      d[i] = m;
    }
  return d;
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const R = REGIONS[p.region] || REGIONS.world;
  const projName = p.projection === 'auto' || !p.projection ? R.proj : p.projection;
  const useCenter = p.region === 'world' || p.region === 'globe';
  const lon0 = useCenter ? p.centerLon ?? R.lon : R.lon;
  const lat0 = p.region === 'globe' ? p.centerLat ?? R.lat : R.lat;
  const P = makeProjection(projName, projName === 'laea' || projName === 'orthographic' ? lon0 : R.world ? lon0 : R.lon, lat0);

  // Utsnitt: hele kloden, eller området sin boks
  const outline = outlineFor(P);
  let ext;
  if (R.world || p.region === 'globe') ext = outline || sampleBox([-180, -85, 180, 85], P);
  else ext = sampleBox(R.box, P);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ext) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const zoom = Math.max(0.2, p.zoom ?? 1);
  const k = Math.min(b.w / (x1 - x0), b.h / (y1 - y0)) * zoom;
  const cx = (x0 + x1) / 2 + ((p.panX || 0) / 100) * (x1 - x0);
  const cy = (y0 + y1) / 2 - ((p.panY || 0) / 100) * (y1 - y0);
  const T = ([x, y]) => [b.x + b.w / 2 + (x - cx) * k, b.y + b.h / 2 - (y - cy) * k];
  const Tf = (q) => (q[2] ? [...T(q), 1] : T(q));

  const fine = p.detail === 'high' || (p.detail !== 'low' && (!R.world || zoom >= 1.8));
  const sfx = fine ? '50' : '110';
  const sm = (pl) => (p.smoothing > 0 && pl.length > 3 ? chaikin(pl, p.smoothing) : pl);
  const tidy = (pl) => simplify(pl, 0.05);
  const outlineMm = outline ? outline.map(T) : null;
  const cutToGlobe = (pls) => (outlineMm ? clipToShape(pls, [outlineMm], 'inside') : pls);
  const clipLines = (pls) => cutToGlobe(pls.flatMap((pl) => clipPolyline(pl, b)));
  const minIsland = p.minIslandMm ?? 0.8;

  const layers = [];
  const add = (layerIndex, name, polylines) => { if (polylines.length) layers.push({ layerIndex, name, polylines }); };

  // Land: lukkede polygoner (så «Fyll og skravering» kan fylle dem)
  const landPolys = [];
  for (const ring of layerData('land' + sfx)) {
    for (const poly of projectPolygon(densify(ring, 1.5), P)) {
      const mm = poly.map(Tf);
      let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
      for (const [x, y] of mm) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
      if (Math.max(bx1 - bx0, by1 - by0) < minIsland) continue;
      if (bx1 < b.x || bx0 > b.x + b.w || by1 < b.y || by0 > b.y + b.h) continue;
      const c = clipPolygonRect(mm, b);
      if (c.length >= 3) landPolys.push(c);
    }
  }
  // Kyst: hele øyer og kontinenter som lukkede former (kan fylles); kuttet ved arkkanten blir de åpne linjer
  if (p.showCoast !== false) {
    const coast = [];
    for (const pl of landPolys) {
      const o = openAtFrame(pl, b);
      for (const l of o.lines) coast.push(tidy(o.closed ? sm(l) : l.length > 3 ? chaikin(l, p.smoothing || 0) : l));
    }
    add(0, 'Kyst', coast);
  }

  if (p.showBorders !== false) {
    const lines = [];
    for (const l of layerData('borders' + sfx)) for (const piece of projectLine(densify(l, 1), P)) lines.push(tidy(sm(piece.map(T))));
    add(1, 'Landegrenser', clipLines(lines));
  }

  const water = [];
  if (p.showLakes !== false) {
    for (const ring of layerData('lakes' + sfx))
      for (const poly of projectPolygon(ring, P)) {
        const mm = clipPolygonRect(poly.map(Tf), b);
        if (mm.length >= 3) for (const l of openAtFrame(mm, b).lines) water.push(tidy(sm(l)));
      }
  }
  if (p.showRivers) for (const l of layerData('rivers' + sfx)) for (const piece of projectLine(densify(l, 1), P)) water.push(...clipPolyline(tidy(sm(piece.map(T))), b));

  // Bølgelinjer i havet: avstand fra land på et rutenett
  if (p.rippleCount > 0 && landPolys.length) {
    const cell = Math.max(0.25, Math.min(0.6, Math.min(b.w, b.h) / 500));
    const { cols, rows, inside } = rasterize(landPolys, b, cell);
    const dist = chamfer(inside, cols, rows);
    const grid = { cols, rows, data: new Float32Array(cols * rows), cellMm: cell, x0: b.x, y0: b.y };
    for (let i = 0; i < dist.length; i++) grid.data[i] = -dist[i] * cell;
    let d = p.rippleSpacingMm;
    let step = p.rippleSpacingMm;
    const ripples = [];
    for (let i = 0; i < p.rippleCount; i++) {
      for (const pl of isolines(grid, -d, { padValue: -1e9 })) if (pl.length > 2) ripples.push(tidy(sm(pl)));
      step *= p.rippleGrowth ?? 1.1;
      d += step;
    }
    // Konturene lukker seg langs kanten av rutenettet; de bitene tegnes ikke
    const inner = { x: b.x + cell, y: b.y + cell, w: b.w - 2 * cell, h: b.h - 2 * cell };
    const offEdge = ripples.flatMap((pl) => splitAtEdge(pl, inner));
    water.push(...cutToGlobe(offEdge.flatMap((pl) => clipPolyline(pl, b))));
  }
  add(2, 'Vann', water);

  // Gradnett, spesielle breddegrader og omriss
  const grat = [];
  const step = Number(p.graticuleDeg) || 0;
  const latLim = P.name === 'mercator' ? 80 : 90;
  if (step > 0) {
    for (let lon = -180; lon < 180; lon += step) {
      const m = [];
      // Bare hver 90. lengdegrad går helt til polen, ellers blir polen en svart klump
      const lim = lon % 90 === 0 ? latLim : Math.min(latLim, 90 - step);
      for (let a = -lim; a <= lim; a += 1) m.push([lon, Math.max(-89.9, Math.min(89.9, a))]);
      for (const piece of projectLine(m, P)) grat.push(piece.map(T));
    }
    for (let lat = -90 + step; lat < 90; lat += step) {
      if (Math.abs(lat) > latLim) continue;
      const m = [];
      for (let l = -180; l <= 180; l += 1) m.push([P.kind === 'cyl' ? P.lon0 + l * (1 - 1e-9) : l, lat]);
      for (const piece of projectLine(m, P)) grat.push(piece.map(T));
    }
  }
  if (p.specialParallels) {
    for (const lat of [0, 23.44, -23.44, 66.56, -66.56]) {
      const m = [];
      for (let l = -180; l <= 180; l += 1) m.push([P.kind === 'cyl' ? P.lon0 + l * (1 - 1e-9) : l, lat]);
      for (const piece of projectLine(m, P)) grat.push(piece.map(T));
    }
  }
  const gratLines = clipLines(grat);
  if (p.showOutline !== false && outlineMm) gratLines.push(...clipPolyline([...outlineMm, outlineMm[0]], b));
  add(3, 'Gradnett', gratLines);
  return layers;
}

function sampleBox([w, s, e, n], P) {
  const pts = [];
  for (let i = 0; i <= 24; i++)
    for (let j = 0; j <= 24; j++) {
      const lon = w + ((e - w) * i) / 24, lat = s + ((n - s) * j) / 24;
      if (P.kind === 'az' && dot(vec(lon, lat), P.center) < P.cmin) continue;
      pts.push(P.fwd(lon, lat));
    }
  return pts;
}
