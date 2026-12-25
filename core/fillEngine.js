// core/fillEngine.js
// Felles fyllmotor: fyller et område (ringer, partall/oddetall-regel) med et mønster.
// Mønstrene lages over områdets ramme og klippes eksakt mot ringene.
// Brukes av den globale «Fyll»-seksjonen og av algoritmer som skraverer.

import { append } from './polyline.js';
import { clipToShape } from './shapes.js';
import { isolines } from './marchingSquares.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

export const FILL_PATTERNS = ['parallel', 'cross', 'wavy', 'zigzag', 'concentric', 'spiral', 'grain', 'dots', 'circles', 'truchet', 'stipple', 'herringbone', 'fishscale', 'seigaiha', 'basketweave'];
/** Mønstre som bruker «Mønsterstørrelse» (tileMm). */
export const TILE_PATTERNS = ['herringbone', 'fishscale', 'seigaiha', 'basketweave'];
export const FILL_LABELS = {
  parallel: 'Parallelle linjer',
  cross: 'Kryss-skravering (flere vinkler)',
  wavy: 'Bølgete linjer',
  zigzag: 'Sikksakk',
  concentric: 'Konsentrisk (følger kanten innover)',
  spiral: 'Spiral',
  grain: 'Treårer (støybaserte linjer)',
  dots: 'Prikker i rutenett',
  circles: 'Små sirkler',
  truchet: 'Truchet-buer',
  stipple: 'Tilfeldige prikker (stipling)',
  herringbone: 'Sildebein',
  fishscale: 'Fiskeskjell',
  seigaiha: 'Seigaiha-bølger (japanske buer)',
  basketweave: 'Kurvfletting',
};

/** Ramme rundt ringene. */
export function ringsBounds(rings) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (const [x, y] of r) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function insideRings(rings, x, y) {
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

/**
 * Fyller ringene. o:
 *   pattern, angleDeg, angleCount (1–4), crossAngleDeg, spacingMm, spacingJitter (0–1),
 *   waveAmpMm, waveLenMm, dotSizeMm, insetMm, density (1 = normal, høyere = tettere), phase (0–1)
 * rng (valgfri) gir variasjon; noise (valgfri) trengs for «grain».
 */
export function fillRings(rings, o = {}, rng = null, noise = null) {
  if (!rings || !rings.length) return [];
  let region = rings.filter((r) => r.length >= 3);
  if (!region.length) return [];
  const inset = o.insetMm ?? 0;
  if (inset > 0) region = insetRings(region, inset);
  if (!region.length) return [];
  const b = ringsBounds(region);
  if (!(b.w > 0.05 && b.h > 0.05)) return [];
  const density = Math.max(0.05, o.density ?? 1);
  const sp = Math.max(0.15, (o.spacingMm ?? 2) / density);
  const rand = rng ? () => rng.random() : Math.random;
  const pattern = o.pattern || 'parallel';
  const angle = (o.angleDeg ?? 45) * DEG;
  const lines = [];
  switch (pattern) {
    case 'cross':
    case 'parallel':
    case 'wavy':
    case 'zigzag': {
      const n = pattern === 'cross' ? Math.max(2, Math.min(4, Math.round(o.angleCount ?? 2))) : Math.max(1, Math.min(4, Math.round(o.angleCount ?? 1)));
      const step = (o.crossAngleDeg ?? 90) * DEG;
      for (let k = 0; k < n; k++) append(lines, lineField(b, angle + k * step, sp, o, pattern, rand));
      break;
    }
    case 'concentric':
      return concentric(region, b, sp, o);
    case 'herringbone':
      append(lines, herringbone(b, sp, o));
      break;
    case 'fishscale':
    case 'seigaiha':
      append(lines, scales(b, sp, o, pattern === 'seigaiha'));
      break;
    case 'basketweave':
      append(lines, basketweave(b, sp, o));
      break;
    case 'spiral':
      lines.push(spiral(b, sp, o, rand));
      break;
    case 'grain':
      return clipToShape(grain(b, sp, angle, o, noise, rand), region, 'inside');
    case 'dots':
    case 'circles':
    case 'stipple':
      append(lines, dotField(b, sp, angle, o, pattern, rand));
      break;
    case 'truchet':
      append(lines, truchetField(b, sp, rand));
      break;
    default:
      append(lines, lineField(b, angle, sp, o, 'parallel', rand));
  }
  return clipToShape(lines, region, 'inside');
}

// ---------------------------------------------------------------- klassiske mønstre (sildebein, skjell, fletting)

function tileSize(sp, o) {
  return Math.max(sp * 2, o.tileMm ?? 6);
}

/** Sildebein: søyler med skrå linjer som skifter retning annenhver søyle. */
function herringbone(b, sp, o) {
  const w = tileSize(sp, o);
  const out = [];
  const step = sp * Math.SQRT2; // vinkelrett avstand sp ved 45°
  let col = 0;
  for (let x0 = b.x - w; x0 < b.x + b.w + w; x0 += w, col++) {
    const dir = col % 2 ? -1 : 1;
    // linjer y = y0 + dir*(x - x0) innenfor søylen [x0, x0+w]
    for (let y0 = b.y - w * 2; y0 < b.y + b.h + w * 2; y0 += step) {
      const a = [x0, y0];
      const c = [x0 + w, y0 + dir * w];
      out.push(out.length % 2 ? [c, a] : [a, c]);
    }
  }
  return out;
}

/** Fiskeskjell og seigaiha: rader med halvsirkler der raden foran dekker raden bak. */
function scales(b, sp, o, rings) {
  const R = tileSize(sp, o) / 2;
  const out = [];
  const nRings = rings ? Math.max(1, Math.floor(R / sp)) : 1;
  const covered = (x, y, cx, cy) => {
    // dekket av de to skjellene i raden foran (lavere på arket)
    for (const fx of [cx - R, cx + R]) {
      const fy = cy + R;
      if (y < fy && Math.hypot(x - fx, y - fy) < R - 1e-6) return true;
    }
    return false;
  };
  let row = 0;
  for (let cy = b.y - R; cy <= b.y + b.h + 2 * R; cy += R, row++) {
    const off = row % 2 ? R : 0;
    for (let cx = b.x - 2 * R + off; cx <= b.x + b.w + 2 * R; cx += 2 * R) {
      for (let k = 0; k < nRings; k++) {
        const r = R - k * sp;
        if (r < sp * 0.4) break;
        const segs = Math.max(8, Math.ceil((Math.PI * r) / 0.4));
        let cur = [];
        for (let i = 0; i <= segs; i++) {
          const a = Math.PI + (Math.PI * i) / segs;
          const x = cx + r * Math.cos(a);
          const y = cy + r * Math.sin(a);
          if (covered(x, y, cx, cy)) {
            if (cur.length >= 2) out.push(cur);
            cur = [];
          } else cur.push([x, y]);
        }
        if (cur.length >= 2) out.push(cur);
      }
    }
  }
  return out;
}

/** Kurvfletting: ruter med vannrette og loddrette linjer annenhver gang. */
function basketweave(b, sp, o) {
  const s = tileSize(sp, o);
  const out = [];
  let j = 0;
  for (let y = b.y - s; y < b.y + b.h + s; y += s, j++) {
    let i = 0;
    for (let x = b.x - s; x < b.x + b.w + s; x += s, i++) {
      const horiz = (i + j) % 2 === 0;
      const n = Math.max(1, Math.floor(s / sp));
      const g = s / n;
      for (let k = 0; k < n; k++) {
        const t = g * (k + 0.5);
        const seg = horiz ? [[x, y + t], [x + s, y + t]] : [[x + t, y], [x + t, y + s]];
        out.push(k % 2 ? seg.reverse() : seg);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- linjemønstre

function lineField(b, angle, sp, o, kind, rand) {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const vx = -uy;
  const vy = ux;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = Math.hypot(b.w, b.h) / 2 + sp;
  const jitter = Math.max(0, Math.min(0.9, o.spacingJitter ?? 0));
  const amp = kind === 'wavy' || kind === 'zigzag' ? Math.max(0, o.waveAmpMm ?? sp * 0.4) : 0;
  const wl = Math.max(0.3, o.waveLenMm ?? sp * 3);
  const out = [];
  let off = -R + sp * ((o.phase ?? rand()) % 1);
  let k = 0;
  while (off <= R) {
    const stepS = kind === 'wavy' ? Math.min(0.5, wl / 12) : kind === 'zigzag' ? wl / 2 : 2 * R;
    const pts = [];
    const ph = kind === 'wavy' || kind === 'zigzag' ? 0 : 0;
    for (let s = -R - amp; s <= R + amp + 1e-9; s += stepS) {
      let d = 0;
      if (kind === 'wavy') d = amp * Math.sin((TAU * s) / wl + ph);
      else if (kind === 'zigzag') d = (Math.round(s / (wl / 2)) % 2 === 0 ? 1 : -1) * amp;
      pts.push([cx + ux * s + vx * (off + d), cy + uy * s + vy * (off + d)]);
    }
    if (pts.length < 2) pts.push([cx + ux * R + vx * off, cy + uy * R + vy * off]);
    out.push(k % 2 ? pts.reverse() : pts);
    k++;
    off += sp * (1 + (rand() * 2 - 1) * jitter);
  }
  return out;
}

function spiral(b, sp, o, rand) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = Math.hypot(b.w, b.h) / 2;
  const a0 = rand() * TAU;
  const pts = [];
  let a = 0;
  while (true) {
    const r = (sp * a) / TAU;
    if (r > R) break;
    pts.push([cx + r * Math.cos(a + a0), cy + r * Math.sin(a + a0)]);
    a += Math.min(0.5, 0.4 / Math.max(0.3, r));
  }
  return pts;
}

/** Treårer: isolinjer av (posisjon langs retningen + støy), jevnt fordelt med avstand sp. */
function grain(b, sp, angle, o, noise, rand) {
  const cell = Math.max(0.2, sp / 4);
  const pad = sp * 2;
  const x0 = b.x - pad;
  const y0 = b.y - pad;
  const cols = Math.ceil((b.w + 2 * pad) / cell);
  const rows = Math.ceil((b.h + 2 * pad) / cell);
  if (cols * rows > 2.5e6) return [];
  const ux = Math.cos(angle + Math.PI / 2);
  const uy = Math.sin(angle + Math.PI / 2);
  const amp = (o.waveAmpMm ?? sp * 2) / sp;
  const f = 1 / Math.max(1, o.waveLenMm ?? sp * 12);
  const ox = rand() * 100;
  const data = new Float32Array(cols * rows);
  let lo = Infinity;
  let hi = -Infinity;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = x0 + (i + 0.5) * cell;
      const y = y0 + (j + 0.5) * cell;
      const n = noise ? noise.fbm2(x * f + ox, y * f - ox, { octaves: 2 }) : Math.sin(x * f * 6) * 0.5;
      const v = (x * ux + y * uy) / sp + n * amp;
      data[j * cols + i] = v;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  const grid = { cols, rows, data, cellMm: cell, x0, y0 };
  const out = [];
  for (let L = Math.ceil(lo); L <= hi; L++) out.push(...isolines(grid, L + 0.5 * 0, { padValue: NaN }));
  return out;
}

// ---------------------------------------------------------------- prikker og former

function circlePts(x, y, r) {
  const n = Math.max(8, Math.min(40, Math.ceil(r * 12)));
  return Array.from({ length: n + 1 }, (_, k) => [x + r * Math.cos((k / n) * TAU), y + r * Math.sin((k / n) * TAU)]);
}

function dot(x, y, r) {
  if (r < 0.2) return [[x - 0.05, y], [x + 0.05, y]];
  return circlePts(x, y, r);
}

function dotField(b, sp, angle, o, kind, rand) {
  const out = [];
  const size = o.dotSizeMm ?? (kind === 'circles' ? sp * 0.7 : 0.3);
  const r = size / 2;
  if (kind === 'stipple') {
    const n = Math.min(60000, Math.round((b.w * b.h) / (sp * sp)));
    for (let k = 0; k < n; k++) out.push(dot(b.x + rand() * b.w, b.y + rand() * b.h, r));
    return out;
  }
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = Math.hypot(b.w, b.h) / 2 + sp;
  const hex = (o.angleCount ?? 1) >= 2;
  const dy = hex ? (sp * Math.sqrt(3)) / 2 : sp;
  let row = 0;
  const jitter = (o.spacingJitter ?? 0) * sp * 0.5;
  for (let t = -R; t <= R; t += dy, row++) {
    for (let s = -R + (hex && row % 2 ? sp / 2 : 0); s <= R; s += sp) {
      const x = cx + ux * s - uy * t + (rand() * 2 - 1) * jitter;
      const y = cy + uy * s + ux * t + (rand() * 2 - 1) * jitter;
      if (x < b.x - r || x > b.x + b.w + r || y < b.y - r || y > b.y + b.h + r) continue;
      out.push(kind === 'circles' ? circlePts(x, y, r) : dot(x, y, r));
    }
  }
  return out;
}

function truchetField(b, sp, rand) {
  const s = sp * 2;
  const out = [];
  for (let y = b.y - s; y < b.y + b.h + s; y += s)
    for (let x = b.x - s; x < b.x + b.w + s; x += s) {
      const f = rand() < 0.5;
      const arcs = f ? [[x, y, 0], [x + s, y + s, Math.PI]] : [[x + s, y, Math.PI / 2], [x, y + s, -Math.PI / 2]];
      for (const [ax, ay, a0] of arcs) {
        const pts = [];
        for (let k = 0; k <= 8; k++) {
          const a = a0 + (k / 8) * (Math.PI / 2);
          pts.push([ax + (s / 2) * Math.cos(a), ay + (s / 2) * Math.sin(a)]);
        }
        out.push(pts);
      }
    }
  return out;
}

// ---------------------------------------------------------------- konsentrisk og innrykk

/** Avstandsfelt (mm) innenfor ringene, rask eksakt avstandstransform på et rutenett. */
export function distanceGrid(region, b, cell) {
  const pad = cell * 2;
  const x0 = b.x - pad;
  const y0 = b.y - pad;
  const cols = Math.ceil((b.w + 2 * pad) / cell);
  const rows = Math.ceil((b.h + 2 * pad) / cell);
  if (cols * rows > 3e6) return null;
  const inside = new Uint8Array(cols * rows);
  // Skannlinjer: raskere enn punkt-i-polygon for hvert punkt
  const crossX = Array.from({ length: rows }, () => []);
  for (const r of region)
    for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
      const [xi, yi] = r[i];
      const [xk, yk] = r[k];
      if (yi === yk) continue;
      const j0 = Math.max(0, Math.floor((Math.min(yi, yk) - y0) / cell - 0.5));
      const j1 = Math.min(rows - 1, Math.ceil((Math.max(yi, yk) - y0) / cell - 0.5));
      for (let j = j0; j <= j1; j++) {
        const y = y0 + (j + 0.5) * cell;
        if (yi > y !== yk > y) crossX[j].push(((xk - xi) * (y - yi)) / (yk - yi) + xi);
      }
    }
  for (let j = 0; j < rows; j++) {
    const xs = crossX[j];
    xs.sort((p, q) => p - q);
    for (let m = 0; m + 1 < xs.length; m += 2) {
      const a = Math.max(0, Math.ceil((xs[m] - x0) / cell - 0.5));
      const c = Math.min(cols - 1, Math.floor((xs[m + 1] - x0) / cell - 0.5));
      for (let i = a; i <= c; i++) inside[j * cols + i] = 1;
    }
  }
  const INF = 1e20;
  const f = new Float64Array(cols * rows);
  for (let i = 0; i < f.length; i++) f[i] = inside[i] ? INF : 0;
  edt2d(f, cols, rows);
  const data = new Float32Array(cols * rows);
  for (let i = 0; i < f.length; i++) data[i] = Math.sqrt(f[i]) * cell;
  return { cols, rows, data, cellMm: cell, x0, y0 };
}

function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

function edt2d(f, W, H) {
  const n = Math.max(W, H);
  const tmp = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) tmp[y] = f[y * W + x];
    edt1d(tmp, H, d, v, z);
    for (let y = 0; y < H; y++) f[y * W + x] = d[y];
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) tmp[x] = f[y * W + x];
    edt1d(tmp, W, d, v, z);
    for (let x = 0; x < W; x++) f[y * W + x] = d[x];
  }
}

function concentric(region, b, sp, o) {
  const cell = Math.max(0.15, Math.min(sp / 3, Math.max(b.w, b.h) / 300));
  const grid = distanceGrid(region, b, cell);
  if (!grid) return [];
  let max = 0;
  for (const v of grid.data) if (v > max) max = v;
  const out = [];
  const start = o.insetMm > 0 ? sp * 0.5 : sp;
  const maxCount = Math.max(0, Math.round(o.contourMax ?? 0));
  let n = 0;
  for (let d = start; d < max; d += sp) {
    if (maxCount && n++ >= maxCount) break;
    out.push(...isolines(grid, d, { padValue: 0 }));
  }
  return out;
}

/** Krymper ringene med d mm (via avstandsfeltet). */
export function insetRings(region, d) {
  const b = ringsBounds(region);
  const cell = Math.max(0.12, Math.min(d / 2, Math.max(b.w, b.h) / 400));
  const grid = distanceGrid(region, b, cell);
  if (!grid) return region;
  return isolines(grid, d, { padValue: 0 }).filter((r) => r.length >= 4);
}

// ---------------------------------------------------------------- for algoritmer med egen skravering

/** Mønstre algoritmene kan bruke i tillegg til sin egen skravering. */
export const EXTRA_FILLS = ['wavy', 'zigzag', 'concentric', 'spiral', 'grain', 'dots', 'circles', 'truchet', 'stipple', 'herringbone', 'fishscale', 'seigaiha', 'basketweave'];
export const EXTRA_FILL_LABELS = Object.fromEntries(EXTRA_FILLS.map((k) => [k, FILL_LABELS[k]]));

/** Fyller én lukket form (polygon) med et mønster. Avstand i mm, vinkel i radianer. */
export function patternFill(poly, pattern, spacing, angleRad = 0, rng = null, noise = null, extra = {}) {
  const ring = poly.length && (poly[0][0] !== poly[poly.length - 1][0] || poly[0][1] !== poly[poly.length - 1][1]) ? [...poly, poly[0]] : poly;
  return fillRings([ring], {
    pattern,
    spacingMm: spacing,
    angleDeg: (angleRad * 180) / Math.PI,
    waveAmpMm: spacing * 0.45,
    waveLenMm: spacing * 4,
    dotSizeMm: pattern === 'circles' ? spacing * 0.6 : Math.min(0.5, spacing * 0.35),
    tileMm: spacing * 5,
    ...extra,
  }, rng, noise);
}
