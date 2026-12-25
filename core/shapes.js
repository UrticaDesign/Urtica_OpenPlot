// core/shapes.js
// Former som avgrenser et mønster mot bakgrunnen: sirkel, hjerte, stjerne, blomst ...
// shapeRings() lager formen som en eller flere ringer (polygoner) i mm, og
// clipToShape() klipper polylinjer slik at bare delen inne i (eller utenfor) formen blir igjen.
// Hull håndteres med partallsregelen (even-odd), så en ring er to sirkler.
// DOM-fri; brukes av core/pipeline.js.

import { createRng, hashSeed } from './prng.js';
import { createNoise } from './noise.js';
import { textPolylines } from './strokeFont.js';
import { isolines } from './marchingSquares.js';

export const SHAPES = ['none', 'circle', 'ellipse', 'rect', 'roundedRect', 'squircle', 'triangle', 'diamond', 'polygon', 'star', 'heart', 'drop', 'flower', 'clover', 'leaf', 'egg', 'semicircle', 'arch', 'crescent', 'ring', 'cross', 'cloud', 'house', 'tree', 'shield', 'arrow', 'lightning', 'gear', 'keyhole', 'speech', 'blob', 'text', 'custom'];
export const SHAPE_LABELS = {
  none: 'Ingen (hele tegneområdet)',
  circle: 'Sirkel',
  ellipse: 'Oval',
  roundedRect: 'Avrundet rektangel',
  squircle: 'Myk firkant (superellipse)',
  triangle: 'Trekant',
  diamond: 'Rombe',
  polygon: 'Mangekant (velg antall hjørner)',
  star: 'Stjerne',
  heart: 'Hjerte',
  drop: 'Dråpe',
  flower: 'Blomst / rosett',
  arch: 'Bue (portal)',
  crescent: 'Månesigd',
  ring: 'Ring (med hull)',
  cross: 'Kors / pluss',
  blob: 'Organisk klatt (følger seed)',
  rect: 'Rektangel',
  clover: 'Kløver (velg antall blader)',
  leaf: 'Blad',
  egg: 'Egg',
  semicircle: 'Halvsirkel',
  cloud: 'Sky',
  house: 'Hus',
  tree: 'Grantre',
  shield: 'Skjold',
  arrow: 'Pil',
  lightning: 'Lyn',
  gear: 'Tannhjul (velg antall tenner)',
  keyhole: 'Nøkkelhull',
  speech: 'Snakkeboble',
  text: 'Tekst (bokstaver eller et ord som form)',
  custom: 'Egen form (last opp SVG eller bilde)',
};

const TAU = Math.PI * 2;
const N = 360; // punkter rundt runde former

function circlePts(cx, cy, rx, ry, n = N, a0 = 0, a1 = TAU) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

function regular(n, inner = 1, rot = -Math.PI / 2) {
  const out = [];
  const k = inner < 1 ? n * 2 : n;
  for (let i = 0; i < k; i++) {
    const r = inner < 1 && i % 2 ? inner : 1;
    const a = rot + (TAU * i) / k;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Ytterkanten av flere sirkler som overlapper og dekker (0, 0): avstand per vinkel. */
function polarUnion(circles, n = N) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n;
    const dx = Math.cos(a), dy = Math.sin(a);
    let r = 0;
    for (const [cx, cy, cr] of circles) {
      const b = dx * cx + dy * cy;
      const c = cx * cx + cy * cy - cr * cr;
      const disc = b * b - c;
      if (disc >= 0) r = Math.max(r, b + Math.sqrt(disc));
    }
    out.push([dx * r, dy * r]);
  }
  return out;
}

/**
 * Avrunder hjørner i en lukket ring med en bue (radius r mm). Hjørner som svinger mindre enn
 * minTurnDeg (f.eks. punktene rundt en sirkel) står urørt. rand(): valgfri variasjon 0–1 per hjørne.
 */
export function roundRing(ring, r, { minTurnDeg = 14, jitter = 0, rand = Math.random } = {}) {
  const n = ring.length;
  if (n < 3 || !(r > 0)) return ring;
  const minTurn = (minTurnDeg * Math.PI) / 180;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = ring[i], a = ring[(i - 1 + n) % n], b = ring[(i + 1) % n];
    const ux = p[0] - a[0], uy = p[1] - a[1];
    const vx = b[0] - p[0], vy = b[1] - p[1];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
    if (lu < 1e-9 || lv < 1e-9) continue;
    const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
    const turn = Math.acos(cos);
    if (turn < minTurn || turn > Math.PI * 0.97) { out.push(p); continue; }
    const rr = r * (1 - jitter * rand());
    let t = rr * Math.tan(turn / 2);
    t = Math.min(t, lu * 0.5, lv * 0.5);
    if (t < 1e-4) { out.push(p); continue; }
    const re = t / Math.tan(turn / 2);
    const nux = ux / lu, nuy = uy / lu, nvx = vx / lv, nvy = vy / lv;
    const t1 = [p[0] - nux * t, p[1] - nuy * t];
    const t2 = [p[0] + nvx * t, p[1] + nvy * t];
    const side = Math.sign(nux * nvy - nuy * nvx) || 1;
    const cx = t1[0] - nuy * side * re, cy = t1[1] + nux * side * re;
    const a1 = Math.atan2(t1[1] - cy, t1[0] - cx);
    const steps = Math.max(2, Math.ceil(turn / (Math.PI / 24)));
    for (let k = 0; k <= steps; k++) {
      const ang = a1 + side * turn * (k / steps);
      out.push([cx + Math.cos(ang) * re, cy + Math.sin(ang) * re]);
    }
  }
  return out.length >= 3 ? out : ring;
}

/** Former som kan blandes når mange former legges på arket. */
export const MIXABLE_SHAPES = SHAPES.filter((t) => t !== 'none' && t !== 'custom' && t !== 'text');

/** Enhetsform (omtrent innenfor [-1, 1]) som en liste ringer. y peker nedover. */
const textCache = new Map();

/**
 * Tekst som form: énstreks-skriften tegnes tykt (weight = strektykkelse i % av bokstavhøyden)
 * i et avstandsfelt, og omrisset hentes ut som ringer. «|» eller linjeskift gir flere linjer.
 */
export function textShapeRings(text, weight = 22, style = 'simplex') {
  const key = `${text}|${weight}|${style}`;
  if (textCache.has(key)) return textCache.get(key);
  const size = 10;
  const rows = String(text || ' ').split(/\n|\|/).map((r) => r.trim()).filter(Boolean).slice(0, 6);
  const lines = [];
  const r = Math.max(0.2, (Math.max(4, Math.min(60, weight)) / 100) * size) / 2;
  // Tykke bokstaver trenger mer luft mellom seg, ellers smelter de sammen
  rows.forEach((row, j) => lines.push(...textPolylines(row, 0, size + j * (size * 1.25 + r * 2.5), size, { align: 'center', keepCase: true, style, letterSpacing: r * 1.6 })));
  if (!lines.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pl of lines) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 -= r * 2; y0 -= r * 2; x1 += r * 2; y1 += r * 2;
  let cell = r / 4;
  while (((x1 - x0) / cell) * ((y1 - y0) / cell) > 1.2e6) cell *= 1.2;
  const cols = Math.ceil((x1 - x0) / cell);
  const nrows = Math.ceil((y1 - y0) / cell);
  const data = new Float32Array(cols * nrows).fill(-r);
  const reach = r + cell * 2;
  for (const pl of lines)
    for (let k = 1; k < pl.length; k++) {
      const [ax, ay] = pl[k - 1];
      const [bx, by] = pl[k];
      const dx = bx - ax, dy = by - ay;
      const L2 = dx * dx + dy * dy || 1e-9;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach - x0) / cell));
      const i1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx) + reach - x0) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(ay, by) - reach - y0) / cell));
      const j1 = Math.min(nrows - 1, Math.ceil((Math.max(ay, by) + reach - y0) / cell));
      for (let j = j0; j <= j1; j++) {
        const py = y0 + (j + 0.5) * cell;
        for (let i = i0; i <= i1; i++) {
          const px = x0 + (i + 0.5) * cell;
          const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
          const d = r - Math.hypot(px - ax - t * dx, py - ay - t * dy);
          const idx = j * cols + i;
          if (d > data[idx]) data[idx] = d;
        }
      }
    }
  const rings = isolines({ cols, rows: nrows, data, cellMm: cell, x0, y0 }, 0, { padValue: -r })
    .filter((ring) => ring.length >= 4)
    .map((ring) => {
      const a = ring[0], b = ring[ring.length - 1];
      return a[0] === b[0] && a[1] === b[1] ? ring : [...ring, a];
    });
  // Formene må ha y opp/ned som de andre enhetsformene: (0,0) midt i, men skalering skjer senere
  const out = rings.length ? rings : null;
  if (textCache.size > 30) textCache.clear();
  textCache.set(key, out);
  return out;
}

function unitShape(type, o, seed) {
  const pts = Math.max(3, Math.round(o.shapePoints ?? 5));
  const inner = Math.max(0.05, Math.min(0.95, o.shapeInnerRatio ?? 0.5));
  switch (type) {
    case 'circle':
    case 'ellipse':
      return [circlePts(0, 0, 1, 1)];
    case 'roundedRect': {
      const r = Math.max(0.01, inner * 0.9);
      const out = [];
      const corners = [[1 - r, 1 - r, 0], [-1 + r, 1 - r, 0.25], [-1 + r, -1 + r, 0.5], [1 - r, -1 + r, 0.75]];
      for (const [cx, cy, q] of corners) out.push(...circlePts(cx, cy, r, r, 40, q * TAU, q * TAU + TAU / 4), [cx + Math.cos(q * TAU + TAU / 4) * r, cy + Math.sin(q * TAU + TAU / 4) * r]);
      return [out];
    }
    case 'squircle': {
      const e = 2 + (1 - inner) * 8; // høyere eksponent = mer firkantet
      const out = [];
      for (let i = 0; i < N; i++) {
        const a = (TAU * i) / N;
        const c = Math.cos(a), s = Math.sin(a);
        out.push([Math.sign(c) * Math.abs(c) ** (2 / e), Math.sign(s) * Math.abs(s) ** (2 / e)]);
      }
      return [out];
    }
    case 'triangle':
      return [regular(3)];
    case 'diamond':
      return [[[0, -1], [0.72, 0], [0, 1], [-0.72, 0]]];
    case 'polygon':
      return [regular(pts)];
    case 'star':
      return [regular(pts, inner)];
    case 'heart': {
      const out = [];
      for (let i = 0; i < N; i++) {
        const t = (TAU * i) / N;
        const x = 16 * Math.sin(t) ** 3;
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        out.push([x / 17, -y / 17]);
      }
      return [out];
    }
    case 'drop': {
      // Dråpe med spissen opp
      const m = 1 + inner * 3;
      const out = [];
      for (let i = 0; i < N; i++) {
        const t = (TAU * i) / N;
        out.push([Math.sin(t) * Math.sin(t / 2) ** m, -Math.cos(t)]);
      }
      return [out];
    }
    case 'flower': {
      const out = [];
      for (let i = 0; i < N * 2; i++) {
        const a = (TAU * i) / (N * 2) - Math.PI / 2;
        const r = inner + (1 - inner) * Math.abs(Math.cos((pts * (a + Math.PI / 2)) / 2));
        out.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return [out];
    }
    case 'arch': {
      // Portal: halvsirkel oppå et rektangel, bredde 1.2, høyde 2
      const w = 0.6;
      const out = [[w, 1], [-w, 1]];
      const cy = -1 + w;
      for (let i = 0; i <= 90; i++) {
        const a = Math.PI + (Math.PI * i) / 90;
        out.push([Math.cos(a) * w, cy + Math.sin(a) * w]);
      }
      return [out];
    }
    case 'crescent': {
      // To like store sirkler; den indre er forskjøvet mot høyre
      const d = 0.15 + (1 - inner) * 1.2;
      const yi = Math.sqrt(Math.max(0, 1 - (d * d) / 4));
      const aTop = Math.atan2(yi, d / 2);
      const out = [];
      // ytre bue fra øverste skjæringspunkt, rundt venstre side, til nederste
      for (let i = 0; i <= 200; i++) {
        const a = -aTop - ((TAU - 2 * aTop) * i) / 200;
        out.push([Math.cos(a), Math.sin(a)]);
      }
      // indre bue tilbake (sirkel med sentrum i (d, 0))
      const bTop = Math.atan2(yi, d / 2 - d);
      for (let i = 1; i < 200; i++) {
        const a = bTop + ((TAU - 2 * bTop) * i) / 200;
        out.push([d + Math.cos(a), Math.sin(a)]);
      }
      return [out];
    }
    case 'ring':
      return [circlePts(0, 0, 1, 1), circlePts(0, 0, inner, inner)];
    case 'cross': {
      const t = Math.max(0.08, inner * 0.8);
      return [[[t, -1], [t, -t], [1, -t], [1, t], [t, t], [t, 1], [-t, 1], [-t, t], [-1, t], [-1, -t], [-t, -t], [-t, -1]]];
    }
    case 'blob': {
      const rng = createRng(hashSeed(seed, 31337));
      const noise = createNoise(hashSeed(seed, 31338));
      const ox = rng.range(0, 100), oy = rng.range(0, 100);
      const amt = 0.15 + (1 - inner) * 0.5;
      const out = [];
      for (let i = 0; i < N; i++) {
        const a = (TAU * i) / N;
        const r = 1 + amt * noise.fbm2(ox + Math.cos(a) * 1.3, oy + Math.sin(a) * 1.3, { octaves: 3 });
        out.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return [out];
    }
    case 'rect':
      return [[[-1, -1], [1, -1], [1, 1], [-1, 1]]];
    case 'clover': {
      // Blader som sirkler rundt midten, slått sammen til ett omriss
      const k = Math.max(3, pts);
      const lr = 0.32 + inner * 0.3;
      const circles = [[0, 0, lr * 0.9]];
      for (let i = 0; i < k; i++) {
        const a = -Math.PI / 2 + (TAU * i) / k;
        circles.push([Math.cos(a) * (1 - lr), Math.sin(a) * (1 - lr), lr]);
      }
      return [polarUnion(circles)];
    }
    case 'leaf': {
      // Spiss i begge ender, buet midtribbe-form; inner styrer bredden
      const w = 0.25 + inner * 0.55;
      const out = [];
      for (let i = 0; i < N; i++) {
        const t = (TAU * i) / N;
        const y = -Math.cos(t);
        const x = w * Math.sin(t) * Math.abs(Math.sin(t)) ** 0.35 * (1 + 0.15 * y);
        out.push([x, y]);
      }
      return [out];
    }
    case 'egg': {
      const out = [];
      for (let i = 0; i < N; i++) {
        const t = (TAU * i) / N;
        const y = -Math.cos(t);
        out.push([0.75 * Math.sin(t) * (1 + 0.18 * y), y]);
      }
      return [out];
    }
    case 'semicircle': {
      const out = circlePts(0, 0.5, 1, 1, 180, Math.PI, TAU);
      out.push([1, 0.5]);
      return [out];
    }
    case 'cloud': {
      const circles = [[-0.55, 0.15, 0.42], [-0.1, -0.2, 0.55], [0.45, -0.05, 0.47], [0.7, 0.28, 0.3], [0.1, 0.3, 0.42], [-0.8, 0.35, 0.25]];
      return [polarUnion(circles)];
    }
    case 'house':
      return [[[0, -1], [0.85, -0.2], [0.7, -0.2], [0.7, 1], [-0.7, 1], [-0.7, -0.2], [-0.85, -0.2]]];
    case 'tree': {
      const out = [[0, -1]];
      const tiers = 3;
      for (let i = 1; i <= tiers; i++) out.push([0.3 + i * 0.22, -1 + i * 0.55], [0.12 + i * 0.12, -1 + i * 0.55]);
      out.pop();
      out.push([0.13, 0.65], [0.13, 1], [-0.13, 1], [-0.13, 0.65]);
      const left = out.slice(1, 2 * tiers).map(([x, y]) => [-x, y]).reverse();
      return [[...out, ...left]];
    }
    case 'shield': {
      const out = [[-0.85, -1], [0.85, -1]];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        out.push([0.85 * (1 - t) ** 1.25, -1 + 0.4 + 1.6 * Math.sin((t * Math.PI) / 2)]);
      }
      for (let i = 59; i > 0; i--) {
        const t = i / 60;
        out.push([-0.85 * (1 - t) ** 1.25, -1 + 0.4 + 1.6 * Math.sin((t * Math.PI) / 2)]);
      }
      return [out];
    }
    case 'arrow': {
      const t = 0.15 + inner * 0.3;
      return [[[1, 0], [0.2, -0.75], [0.2, -t], [-1, -t], [-1, t], [0.2, t], [0.2, 0.75]]];
    }
    case 'lightning':
      return [[[0.15, -1], [0.55, -1], [0.15, -0.15], [0.55, -0.15], [-0.35, 1], [-0.05, 0.12], [-0.45, 0.12]]];
    case 'gear': {
      const k = Math.max(4, pts * 2);
      const out = [];
      const ri = 0.72 + inner * 0.2;
      for (let i = 0; i < k; i++) {
        const a0 = (TAU * i) / k;
        const da = TAU / k;
        out.push([Math.cos(a0) * ri, Math.sin(a0) * ri]);
        out.push([Math.cos(a0 + da * 0.2) * 1, Math.sin(a0 + da * 0.2) * 1]);
        out.push([Math.cos(a0 + da * 0.55) * 1, Math.sin(a0 + da * 0.55) * 1]);
        out.push([Math.cos(a0 + da * 0.75) * ri, Math.sin(a0 + da * 0.75) * ri]);
      }
      return [out];
    }
    case 'keyhole': {
      const r = 0.5;
      const cy = -0.45;
      const hw = 0.2;
      const a = Math.asin(hw / r);
      const out = [];
      // sirkel fra nederst til høyre, over toppen, til nederst til venstre
      for (let i = 0; i <= 120; i++) {
        const t = Math.PI / 2 - a - ((TAU - 2 * a) * i) / 120;
        out.push([Math.cos(t) * r, cy + Math.sin(t) * r]);
      }
      out.push([-0.38, 1], [0.38, 1]);
      return [out];
    }
    case 'speech': {
      const out = [];
      const n = 240;
      for (let i = 0; i < n; i++) {
        const t = Math.PI * 0.62 + (TAU * i) / n;
        if (i === 0) out.push([-0.3, 1]);
        if (t % TAU > Math.PI * 0.5 && t % TAU < Math.PI * 0.62) continue;
        out.push([Math.cos(t), Math.sin(t) * 0.72 - 0.15]);
      }
      return [out];
    }
    case 'text':
      return textShapeRings(o.shapeText ?? 'ABC', o.shapeTextWeight ?? 22, o.shapeTextStyle ?? 'simplex');
    case 'custom': {
      const r = o.customShape?.rings;
      return Array.isArray(r) && r.length ? r : null;
    }
    default:
      return null;
  }
}

/**
 * Formen i mm innenfor tegneområdet b. Med shapeLayout 'grid' eller 'scatter' blir det mange former
 * (like eller ulike), som aldri overlapper, så partallsregelen fortsatt gjelder.
 * @param {object} g  globale innstillinger (shapeType, shapeSizePct, shapeOffsetXPct, shapeOffsetYPct,
 *                    shapeRotationDeg, shapePoints, shapeInnerRatio, shapeStretch, shapeCornerRadiusMm,
 *                    shapeLayout, shapeCols, shapeRows, shapeCount, shapeMix, shapeSizeJitter, shapeRotationJitterDeg)
 * @param {number} grow  mm som formen vokser (negativ = krymper), brukes for luft mot kanten
 * @returns {Array<Array<[number,number]>>|null}
 */
export function shapeRings(g, b, seed = 1, grow = 0) {
  const type = g.shapeType || 'none';
  if (type === 'none') return null;
  const layout = g.shapeLayout || 'one';
  if (layout === 'one') return finish(oneShape(type, g, b, seed, grow, {}), g, seed, 0);
  const rng = createRng(hashSeed(seed, 7717));
  const pick = (i) => {
    const mix = g.shapeMix || 'same';
    if (mix === 'same' || type === 'custom') return type;
    if (mix === 'cycle') return MIXABLE_SHAPES[(MIXABLE_SHAPES.indexOf(type) + i) % MIXABLE_SHAPES.length];
    return rng.pick(MIXABLE_SHAPES);
  };
  const jitterSize = Math.max(0, Math.min(0.9, g.shapeSizeJitter ?? 0));
  const jitterRot = g.shapeRotationJitterDeg ?? 0;
  const out = [];
  let k = 0;
  const place = (cell, scale = 1) => {
    const t = pick(k);
    const sz = (g.shapeSizePct ?? 90) * scale * (1 - jitterSize * rng.random());
    const rot = (g.shapeRotationDeg ?? 0) + (jitterRot ? rng.range(-jitterRot, jitterRot) : 0);
    const rings = oneShape(t, g, cell, hashSeed(seed, 100 + k), grow, { sizePct: sz, rotDeg: rot, offsets: false });
    if (rings) out.push(...finish(rings, g, seed, k));
    k++;
  };
  if (layout === 'grid') {
    const cols = Math.max(1, Math.round(g.shapeCols ?? 3));
    const rows = Math.max(1, Math.round(g.shapeRows ?? 4));
    const gap = Math.max(0, g.shapeCellGapMm ?? 4);
    const cw = (b.w - gap * (cols - 1)) / cols;
    const ch = (b.h - gap * (rows - 1)) / rows;
    if (cw <= 1 || ch <= 1) return null;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) place({ x: b.x + i * (cw + gap), y: b.y + j * (ch + gap), w: cw, h: ch });
  } else {
    // Spredt: tilfeldige plasser uten overlapp (omsluttende sirkler), størst først
    const count = Math.max(1, Math.round(g.shapeCount ?? 12));
    const base = Math.sqrt((b.w * b.h) / count) * 0.95;
    const placed = [];
    const sizes = Array.from({ length: count }, () => base * (1 - jitterSize * rng.random())).sort((p, q) => q - p);
    for (const d of sizes) {
      const r = (d * (g.shapeSizePct ?? 90)) / 100 / 2;
      for (let tries = 0; tries < 400; tries++) {
        const x = rng.range(b.x + r, b.x + b.w - r), y = rng.range(b.y + r, b.y + b.h - r);
        if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + r + Math.max(0.5, g.shapeCellGapMm ?? 4) / 2)) continue;
        placed.push([x, y, r]);
        place({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }, 100 / (g.shapeSizePct ?? 90));
        break;
      }
    }
  }
  return out.length ? out : null;
}

/** Hjørneavrunding for alle former (shapeCornerRadiusMm, med valgfri variasjon). */
function finish(rings, g, seed, k) {
  if (!rings) return null;
  const r = g.shapeCornerRadiusMm ?? 0;
  if (!(r > 0)) return rings;
  const rng = createRng(hashSeed(seed, 9100 + k));
  return rings.map((ring) => roundRing(ring, r, { jitter: g.shapeCornerJitter ?? 0, rand: () => rng.random() }));
}

function oneShape(type, g, b, seed, grow, o) {
  const unit = unitShape(type, g, seed);
  if (!unit) return null;
  const rot = ((o.rotDeg ?? g.shapeRotationDeg ?? 0) * Math.PI) / 180;
  const c = Math.cos(rot), s = Math.sin(rot);
  const rotated = unit.map((r) => r.map(([x, y]) => [x * c - y * s, x * s + y * c]));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of type === 'custom' || type === 'ring' || type === 'text' ? rotated.flat() : rotated[0]) {
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
  }
  const uw = x1 - x0 || 1, uh = y1 - y0 || 1;
  const size = Math.max(0.05, (o.sizePct ?? g.shapeSizePct ?? 90) / 100);
  const stretch = g.shapeStretch || type === 'ellipse';
  let sx = (b.w * size) / uw, sy = (b.h * size) / uh;
  if (!stretch) sx = sy = Math.min(sx, sy);
  // Vekst i mm: skaler rundt midten slik at kanten flytter seg omtrent «grow» mm
  if (grow) {
    const hw = (uw * sx) / 2, hh = (uh * sy) / 2;
    sx *= Math.max(0.01, (hw + grow) / hw);
    sy *= Math.max(0.01, (hh + grow) / hh);
  }
  const useOff = o.offsets !== false;
  const cx = b.x + b.w / 2 + (useOff ? ((g.shapeOffsetXPct ?? 0) / 100) * b.w : 0);
  const cy = b.y + b.h / 2 + (useOff ? ((g.shapeOffsetYPct ?? 0) / 100) * b.h : 0);
  const ux = (x0 + x1) / 2, uy = (y0 + y1) / 2;
  return rotated.map((r) => r.map(([x, y]) => [cx + (x - ux) * sx, cy + (y - uy) * sy]));
}

/** Omriss av formen som lukkede polylinjer. */
export function shapeOutline(rings) {
  return rings.map((r) => [...r, r[0]]);
}

// ---------------------------------------------------------------- klipping

function buildEdgeIndex(rings) {
  const edges = [];
  for (const r of rings) for (let i = 0; i < r.length; i++) edges.push([r[i], r[(i + 1) % r.length]]);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [a] of edges) {
    x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]);
    y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]);
  }
  // Rutenettet tilpasses antall kanter: små former (f.eks. et kvadrat) trenger ikke 48 × 48 ruter
  const G = Math.max(1, Math.min(edges.length > 6000 ? 200 : 48, Math.ceil(Math.sqrt(edges.length) * 2)));
  const cw = (x1 - x0) / G || 1, ch = (y1 - y0) / G || 1;
  const cells = Array.from({ length: G * G }, () => []);
  // Kanter per rad, for punkt-i-polygon: egne, smalere rader, så store tegninger ikke leter i tusenvis av kanter
  const R = Math.max(G, Math.min(2000, Math.ceil(edges.length / 8)));
  const rh = (y1 - y0) / R || 1;
  const rows = Array.from({ length: R }, () => []);
  edges.forEach(([a, b], k) => {
    const ci0 = Math.max(0, Math.min(G - 1, Math.floor((Math.min(a[0], b[0]) - x0) / cw)));
    const ci1 = Math.max(0, Math.min(G - 1, Math.floor((Math.max(a[0], b[0]) - x0) / cw)));
    const cj0 = Math.max(0, Math.min(G - 1, Math.floor((Math.min(a[1], b[1]) - y0) / ch)));
    const cj1 = Math.max(0, Math.min(G - 1, Math.floor((Math.max(a[1], b[1]) - y0) / ch)));
    for (let j = cj0; j <= cj1; j++) for (let i = ci0; i <= ci1; i++) cells[j * G + i].push(k);
    const r0 = Math.max(0, Math.min(R - 1, Math.floor((Math.min(a[1], b[1]) - y0) / rh)));
    const r1 = Math.max(0, Math.min(R - 1, Math.floor((Math.max(a[1], b[1]) - y0) / rh)));
    for (let j = r0; j <= r1; j++) rows[j].push(k);
  });
  return { edges, x0, y0, x1, y1, cw, ch, G, cells, rows, R, rh };
}

function inside(idx, x, y) {
  if (x < idx.x0 || x > idx.x1 || y < idx.y0 || y > idx.y1) return false;
  const j = Math.max(0, Math.min(idx.R - 1, Math.floor((y - idx.y0) / idx.rh)));
  let c = false;
  for (const k of idx.rows[j]) {
    const [a, b] = idx.edges[k];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

// Alle t i (0, 1) der segmentet p–q krysser en kant
function crossings(idx, p, q) {
  const minx = Math.min(p[0], q[0]), maxx = Math.max(p[0], q[0]);
  const miny = Math.min(p[1], q[1]), maxy = Math.max(p[1], q[1]);
  if (maxx < idx.x0 || minx > idx.x1 || maxy < idx.y0 || miny > idx.y1) return [];
  const { G, cw, ch } = idx;
  const i0 = Math.max(0, Math.floor((minx - idx.x0) / cw)), i1 = Math.min(G - 1, Math.floor((maxx - idx.x0) / cw));
  const j0 = Math.max(0, Math.floor((miny - idx.y0) / ch)), j1 = Math.min(G - 1, Math.floor((maxy - idx.y0) / ch));
  const seen = new Set();
  const ts = [];
  const rx = q[0] - p[0], ry = q[1] - p[1];
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++)
      for (const k of idx.cells[j * G + i]) {
        if (seen.has(k)) continue;
        seen.add(k);
        const [a, b] = idx.edges[k];
        const sx = b[0] - a[0], sy = b[1] - a[1];
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((a[0] - p[0]) * sy - (a[1] - p[1]) * sx) / den;
        const u = ((a[0] - p[0]) * ry - (a[1] - p[1]) * rx) / den;
        if (t > 1e-9 && t < 1 - 1e-9 && u >= 0 && u < 1) ts.push(t);
      }
  return ts.sort((m, n) => m - n);
}

/**
 * Klipper polylinjer mot formen. keep = 'inside' | 'outside'.
 * Returnerer nye polylinjer (minst to punkter hver).
 */
export function clipToShape(polylines, rings, keep = 'inside') {
  if (!rings || !rings.length) return polylines;
  const idx = buildEdgeIndex(rings);
  const want = keep !== 'outside';
  const out = [];
  for (const pl of polylines) {
    if (!pl || pl.length < 2) continue;
    let cur = null;
    const flush = () => {
      if (cur && cur.length >= 2) out.push(cur);
      cur = null;
    };
    for (let s = 0; s + 1 < pl.length; s++) {
      const p = pl[s], q = pl[s + 1];
      const ts = crossings(idx, p, q);
      const cuts = [0, ...ts, 1];
      for (let k = 0; k + 1 < cuts.length; k++) {
        const ta = cuts[k], tb = cuts[k + 1];
        const tm = (ta + tb) / 2;
        const isIn = inside(idx, p[0] + (q[0] - p[0]) * tm, p[1] + (q[1] - p[1]) * tm);
        const a = [p[0] + (q[0] - p[0]) * ta, p[1] + (q[1] - p[1]) * ta];
        const b = [p[0] + (q[0] - p[0]) * tb, p[1] + (q[1] - p[1]) * tb];
        if (isIn === want) {
          if (!cur) cur = [a];
          cur.push(b);
        } else flush();
      }
    }
    flush();
  }
  return out;
}

/** Punkt-i-form-test for et sett ringer (til generatorer som selv vil respektere formen). */
export function shapeTester(rings) {
  if (!rings || !rings.length) return null;
  const idx = buildEdgeIndex(rings);
  return (x, y) => inside(idx, x, y);
}

/**
 * «Formen som vegg»: linjer som er klippet mot formen, snur langs kanten i stedet for å slutte.
 * Endepunktene som ligger på kanten, sorteres langs hver ring, og nabopunkter kobles parvis med
 * en bit av kanten (aldri over et annet endepunkt, så koblingene krysser ingen linjer).
 * Av de to mulige paringene velges den som gir flest og korteste koblinger. maxMm begrenser hvor
 * langt en linje kan følge kanten.
 */
export function wallJoin(polylines, rings, maxMm = 25) {
  if (!rings || !rings.length || !polylines.length) return polylines;
  const idx = buildEdgeIndex(rings);
  // Kant k → (ring, segment), og buelengde langs hver ring
  const owner = [];
  const R = rings.map((r, ri) => {
    const s = [0];
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      s.push(s[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
      owner.push([ri, i]);
    }
    return { pts: r, s, L: s[s.length - 1] };
  });
  const locate = (q) => {
    const { G, cw, ch } = idx;
    const i0 = Math.max(0, Math.min(G - 1, Math.floor((q[0] - idx.x0) / cw)));
    const j0 = Math.max(0, Math.min(G - 1, Math.floor((q[1] - idx.y0) / ch)));
    let best = null, bd = 0.02;
    for (let j = Math.max(0, j0 - 1); j <= Math.min(G - 1, j0 + 1); j++)
      for (let i = Math.max(0, i0 - 1); i <= Math.min(G - 1, i0 + 1); i++)
        for (const k of idx.cells[j * G + i]) {
          const [a, b] = idx.edges[k];
          const dx = b[0] - a[0], dy = b[1] - a[1];
          const l2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2));
          const d = Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t);
          if (d < bd) {
            bd = d;
            const [ri, si] = owner[k];
            best = { ri, s: R[ri].s[si] + t * Math.sqrt(l2) };
          }
        }
    return best;
  };
  const pls = polylines.filter((pl) => pl && pl.length >= 2);
  const byRing = R.map(() => []);
  pls.forEach((pl, i) => {
    for (const end of [0, 1]) {
      const q = end === 0 ? pl[0] : pl[pl.length - 1];
      const at = locate(q);
      if (at) byRing[at.ri].push({ i, end, s: at.s, q });
    }
  });
  const key = (i, end) => i * 2 + end;
  const partner = new Map();
  const arcPts = (ring, a, b) => {
    // Punktene langs ringen fra a til b (fremover), uten a, med b
    const { pts, s, L } = ring;
    const n = pts.length;
    const d = (b.s - a.s + L) % L;
    const out = [];
    let k = 0;
    while (k < n && s[k] <= a.s + 1e-9) k++;
    for (let c = 0; c < n; c++) {
      const kk = (k + c) % n;
      const off = (s[kk] - a.s + L) % L;
      if (off >= d - 1e-9 || off < 1e-9) break;
      out.push(pts[kk]);
    }
    out.push(b.q);
    return out;
  };
  // Kandidater: nabo-endepunkter langs hver ring (buene mellom dem overlapper aldri).
  // De korteste tas først; to linjer som allerede henger sammen, kobles ikke igjen (gir slangelinjer
  // i stedet for mange små ringer).
  const cand = [];
  byRing.forEach((list, ri) => {
    const n = list.length;
    if (n < 2) return;
    list.sort((m, k) => m.s - k.s);
    const L = R[ri].L;
    for (let k = 0; k < n; k++) {
      if (n === 2 && k === 1) break;
      const a = list[k], b = list[(k + 1) % n];
      const d = (b.s - a.s + L) % L;
      if (d <= maxMm && d > 1e-6) cand.push({ ri, a, b, d });
    }
  });
  cand.sort((m, k) => m.d - k.d);
  const comp = Array.from({ length: pls.length }, (_, i) => i);
  const find = (x) => { while (comp[x] !== x) { comp[x] = comp[comp[x]]; x = comp[x]; } return x; };
  const used = new Set();
  for (const { ri, a, b } of cand) {
    const ka = key(a.i, a.end), kb = key(b.i, b.end);
    if (used.has(ka) || used.has(kb)) continue;
    const ca = find(a.i), cb = find(b.i);
    if (ca === cb) continue;
    comp[ca] = cb;
    used.add(ka); used.add(kb);
    const path = arcPts(R[ri], a, b);
    partner.set(ka, { i: b.i, end: b.end, path });
    partner.set(kb, { i: a.i, end: a.end, path: path.slice(0, -1).reverse().concat([a.q]) });
  }
  if (!partner.size) return polylines;
  const visited = new Uint8Array(pls.length);
  const out = [];
  for (let i0 = 0; i0 < pls.length; i0++) {
    if (visited[i0]) continue;
    // Gå bakover til en fri ende (eller rundt en lukket ring)
    let cur = { i: i0, end: 0 };
    const seen = new Set([i0]);
    for (;;) {
      const pr = partner.get(key(cur.i, cur.end));
      if (!pr || seen.has(pr.i)) break;
      seen.add(pr.i);
      cur = { i: pr.i, end: 1 - pr.end };
    }
    const line = [];
    let it = { i: cur.i, enter: cur.end };
    for (;;) {
      visited[it.i] = 1;
      const pl = pls[it.i];
      const seq = it.enter === 0 ? pl : pl.slice().reverse();
      for (const q of seq) if (!line.length || q !== line[line.length - 1]) line.push(q);
      const exit = 1 - it.enter;
      const pr = partner.get(key(it.i, exit));
      if (!pr) break;
      for (const q of pr.path) line.push(q);
      if (visited[pr.i]) break;
      it = { i: pr.i, enter: pr.end };
    }
    out.push(line);
  }
  return out;
}
