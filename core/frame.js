// core/frame.js
// Rammer og registreringsmerker. DOM-fri.
// Rammen ligger rundt tegneområdet (avstanden måles utover fra margen) eller langs arkkanten.
// Mange stiler: rett, dobbel, avrundet, avskåret, innbuede hjørner, art deco-trapper, stiplet,
// prikket, bølget, sikksakk, buet kant (kniplinger), frimerketakker, tau, skravert bånd,
// hjørnemerker og hjørnevinkler. Flere parallelle linjer kan legges innover.

import { clipToShape } from './shapes.js';

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];

export const FRAME_STYLES = ['single', 'double', 'rounded', 'chamfer', 'inner-round', 'deco', 'dashed', 'dotted', 'wavy', 'zigzag', 'scalloped', 'stamp', 'rope', 'band', 'corner-ticks', 'corner-brackets'];
export const FRAME_STYLE_LABELS = {
  single: 'Enkel strek',
  double: 'Dobbel strek',
  rounded: 'Avrundede hjørner',
  chamfer: 'Avskårne hjørner',
  'inner-round': 'Innbuede hjørner (diplom)',
  deco: 'Art deco (trappehjørner)',
  dashed: 'Stiplet',
  dotted: 'Prikket (små sirkler)',
  wavy: 'Bølget',
  zigzag: 'Sikksakk',
  scalloped: 'Buet kant (kniplinger)',
  stamp: 'Frimerketakker',
  rope: 'Tau (to flettede bølger)',
  band: 'Skravert bånd',
  'corner-ticks': 'Hjørnemerker',
  'corner-brackets': 'Fotohjørner (trekanter)',
};

/** Rammens ytre rektangel i mm. */
export function frameRect(paper, o = {}) {
  const off = Math.max(0, o.frameOffsetMm ?? 0);
  if (o.frameTarget === 'paper') {
    const x0 = Math.max(1, off), y0 = Math.max(1, off);
    return { x0, y0, x1: paper.widthMm - x0, y1: paper.heightMm - y0 };
  }
  const b = paper.boundsMm;
  return {
    x0: Math.max(1, b.x - off),
    y0: Math.max(1, b.y - off),
    x1: Math.min(paper.widthMm - 1, b.x + b.w + off),
    y1: Math.min(paper.heightMm - 1, b.y + b.h + off),
  };
}

// Hjørneprofil i lokale koordinater (u langs innkommende kant, v langs utgående), fra (0,0) til (c,c)
function cornerProfile(kind, c) {
  const n = 12;
  const pts = [];
  if (kind === 'rounded') for (let i = 0; i <= n; i++) { const t = (i / n) * (Math.PI / 2); pts.push([c * Math.sin(t), c * (1 - Math.cos(t))]); }
  else if (kind === 'inner-round') for (let i = 0; i <= n; i++) { const t = (i / n) * (Math.PI / 2); pts.push([c - c * Math.cos(t), c * Math.sin(t)]); }
  else if (kind === 'chamfer') pts.push([0, 0], [c, c]);
  else if (kind === 'deco') pts.push([0, 0], [0, c / 2], [c / 2, c / 2], [c / 2, c], [c, c]);
  else pts.push([c, 0], [c, 0]);
  return pts;
}

/** Lukket omriss av et rektangel med valgt hjørnebehandling (med klokka, start øverst til venstre). */
export function cornerRect(x0, y0, x1, y1, kind = 'single', c = 0) {
  const w = x1 - x0, h = y1 - y0;
  c = Math.max(0, Math.min(c, w / 2 - 0.1, h / 2 - 0.1));
  if (!(c > 0) || kind === 'single') return rect(x0, y0, w, h);
  const corners = [
    { K: [x1, y0], d1: [1, 0], d2: [0, 1] },
    { K: [x1, y1], d1: [0, 1], d2: [-1, 0] },
    { K: [x0, y1], d1: [-1, 0], d2: [0, -1] },
    { K: [x0, y0], d1: [0, -1], d2: [1, 0] },
  ];
  const out = [];
  for (const { K, d1, d2 } of corners) {
    const A = [K[0] - d1[0] * c, K[1] - d1[1] * c];
    for (const [u, v] of cornerProfile(kind, c)) out.push([A[0] + d1[0] * u + d2[0] * v, A[1] + d1[1] * u + d2[1] * v]);
  }
  out.push(out[0]);
  return out;
}

// Går langs rektangelets kanter med et utslag vinkelrett på kanten. f(t) for t ∈ [0, 1) per periode,
// positivt = utover. Hver side får et helt antall perioder, så hjørnene møtes.
function edgeWave(x0, y0, x1, y1, period, f, step = 0.4) {
  const sides = [
    [[x0, y0], [x1, y0], [0, -1]],
    [[x1, y0], [x1, y1], [1, 0]],
    [[x1, y1], [x0, y1], [0, 1]],
    [[x0, y1], [x0, y0], [-1, 0]],
  ];
  const out = [];
  for (const [a, b, nrm] of sides) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / Math.max(0.5, period)));
    const L = len / n;
    const steps = Math.max(n * 4, Math.ceil(len / step));
    for (let i = 0; i < steps; i++) {
      const s = (i / steps) * len;
      const t = (s % L) / L;
      const d = f(t);
      out.push([a[0] + ((b[0] - a[0]) * s) / len + nrm[0] * d, a[1] + ((b[1] - a[1]) * s) / len + nrm[1] * d]);
    }
  }
  out.push(out[0]);
  return out;
}

function dashRing(ring, dash, gap) {
  const out = [];
  let cur = [];
  let draw = true;
  let left = dash;
  for (let i = 0; i + 1 < ring.length; i++) {
    let [ax, ay] = ring[i];
    const [bx, by] = ring[i + 1];
    let seg = Math.hypot(bx - ax, by - ay);
    while (seg > 1e-9) {
      const d = Math.min(seg, left);
      const nx = ax + ((bx - ax) * d) / seg, ny = ay + ((by - ay) * d) / seg;
      if (draw) {
        if (!cur.length) cur.push([ax, ay]);
        cur.push([nx, ny]);
      }
      ax = nx; ay = ny; seg -= d; left -= d;
      if (left <= 1e-9) {
        if (draw && cur.length > 1) out.push(cur);
        cur = [];
        draw = !draw;
        left = draw ? dash : gap;
      }
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

function circle(cx, cy, r, n = 16) {
  return Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)]);
}

function ringLength(ring) {
  let s = 0;
  for (let i = 0; i + 1 < ring.length; i++) s += Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]);
  return s;
}

function pointAt(ring, dist) {
  for (let i = 0; i + 1 < ring.length; i++) {
    const seg = Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]);
    if (dist <= seg) {
      const t = seg ? dist / seg : 0;
      return [ring[i][0] + (ring[i + 1][0] - ring[i][0]) * t, ring[i][1] + (ring[i + 1][1] - ring[i][1]) * t];
    }
    dist -= seg;
  }
  return ring[ring.length - 1];
}

/**
 * @param paper  fra createPaper
 * @param o  globale innstillinger (frameStyle, frameTarget, frameOffsetMm, frameLineCount, frameDoubleGapMm,
 *           frameCornerMm, frameDashMm, frameDashGapMm, frameWaveAmpMm, frameWaveLenMm, frameBandMm,
 *           frameHatchMm, cornerTickMm)
 * @returns Array<polyline>
 */
export function buildFrame(paper, o = {}) {
  const { x0, y0, x1, y1 } = frameRect(paper, o);
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 2 || h <= 2) return [];
  const style = o.frameStyle || 'single';
  const gap = Math.max(0.3, o.frameDoubleGapMm ?? 1.5);
  const count = style === 'double' ? 2 : Math.max(1, Math.round(o.frameLineCount ?? 1));
  const corner = Math.max(0, o.frameCornerMm ?? 6);
  const amp = Math.max(0.1, o.frameWaveAmpMm ?? 1.5);
  const wl = Math.max(1, o.frameWaveLenMm ?? 8);
  const out = [];

  if (style === 'corner-ticks' || style === 'corner-brackets') {
    const t = Math.min(o.cornerTickMm ?? 8, w / 2, h / 2);
    for (let k = 0; k < count; k++) {
      const i = k * gap * (style === 'corner-brackets' ? 1 : -1);
      const a0 = x0 + i, b0 = y0 + i, a1 = x1 - i, b1 = y1 - i;
      if (style === 'corner-brackets') {
        out.push(
          [[a0, b0 + t], [a0, b0], [a0 + t, b0], [a0, b0 + t]],
          [[a1 - t, b0], [a1, b0], [a1, b0 + t], [a1 - t, b0]],
          [[a1, b1 - t], [a1, b1], [a1 - t, b1], [a1, b1 - t]],
          [[a0 + t, b1], [a0, b1], [a0, b1 - t], [a0 + t, b1]],
        );
        continue;
      }
      out.push(
        [[a0, b0 + t], [a0, b0], [a0 + t, b0]],
        [[a1 - t, b0], [a1, b0], [a1, b0 + t]],
        [[a1, b1 - t], [a1, b1], [a1 - t, b1]],
        [[a0 + t, b1], [a0, b1], [a0, b1 - t]],
      );
    }
    return out.map((pl) => pl.map(([x, y]) => [Math.max(0.5, Math.min(paper.widthMm - 0.5, x)), Math.max(0.5, Math.min(paper.heightMm - 0.5, y))]));
  }

  if (style === 'band') {
    const bw = Math.max(1, Math.min(o.frameBandMm ?? 4, w / 3, h / 3));
    const outer = cornerRect(x0, y0, x1, y1, 'single');
    const inner = cornerRect(x0 + bw, y0 + bw, x1 - bw, y1 - bw, 'single');
    out.push(outer, inner);
    const sp = Math.max(0.3, o.frameHatchMm ?? 1.2);
    const hatch = [];
    for (let c = -h; c < w; c += sp) hatch.push([[x0 + c, y1], [x0 + c + h, y0]]);
    out.push(...clipToShape(hatch, [outer.slice(0, -1), inner.slice(0, -1)], 'inside'));
    return out;
  }

  for (let k = 0; k < count; k++) {
    const i = k * gap;
    const a0 = x0 + i, b0 = y0 + i, a1 = x1 - i, b1 = y1 - i;
    if (a1 - a0 < 2 || b1 - b0 < 2) break;
    const cAdj = style === 'inner-round' ? Math.max(0, corner - i) : Math.max(0, corner - i * 0.6);
    switch (style) {
      case 'rounded':
      case 'chamfer':
      case 'inner-round':
      case 'deco':
        out.push(cornerRect(a0, b0, a1, b1, style, cAdj));
        break;
      case 'dashed':
        out.push(...dashRing(cornerRect(a0, b0, a1, b1, corner > 0 && o.frameDashRounded ? 'rounded' : 'single', cAdj), Math.max(0.3, o.frameDashMm ?? 3), Math.max(0.3, o.frameDashGapMm ?? 2)));
        break;
      case 'dotted': {
        const ring = cornerRect(a0, b0, a1, b1, 'single');
        const L = ringLength(ring);
        const spc = Math.max(0.6, o.frameDashGapMm ?? 2);
        const n = Math.max(4, Math.round(L / spc));
        const r = Math.max(0.15, Math.min(spc * 0.4, (o.frameDashMm ?? 0.6) / 2));
        for (let j = 0; j < n; j++) { const [px, py] = pointAt(ring, (j / n) * L); out.push(circle(px, py, r, r < 0.5 ? 8 : 16)); }
        break;
      }
      case 'wavy':
        out.push(edgeWave(a0, b0, a1, b1, wl, (t) => amp * Math.sin(t * Math.PI * 2)));
        break;
      case 'zigzag':
        out.push(edgeWave(a0, b0, a1, b1, wl, (t) => amp * (t < 0.5 ? 4 * t - 1 : 3 - 4 * t), 0.2));
        break;
      case 'scalloped':
        out.push(edgeWave(a0, b0, a1, b1, wl, (t) => amp * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), 0.15));
        break;
      case 'stamp':
        out.push(edgeWave(a0, b0, a1, b1, wl, (t) => { const u = (t - 0.5) / 0.3; return Math.abs(u) < 1 ? -amp * Math.sqrt(1 - u * u) : 0; }, 0.15));
        break;
      case 'rope':
        out.push(edgeWave(a0, b0, a1, b1, wl, (t) => amp * Math.sin(t * Math.PI * 2)));
        out.push(edgeWave(a0, b0, a1, b1, wl, (t) => -amp * Math.sin(t * Math.PI * 2)));
        break;
      case 'double':
      case 'single':
      default:
        out.push(rect(a0, b0, a1 - a0, b1 - b0));
    }
  }
  // Ingenting utenfor arket
  return out.map((pl) => pl.map(([x, y]) => [Math.max(0.3, Math.min(paper.widthMm - 0.3, x)), Math.max(0.3, Math.min(paper.heightMm - 0.3, y))]));
}

export const REG_STYLES = ['crosshair', 'cross', 'target', 'corner', 'triangle', 'diamond'];
export const REG_STYLE_LABELS = {
  crosshair: 'Kors med ring',
  cross: 'Kors',
  target: 'Blink (ringer og kors)',
  corner: 'Vinkel (L)',
  triangle: 'Trekant',
  diamond: 'Rombe med kors',
};

/**
 * Registreringsmerker: samme merke på hvert lag, så pennene treffer hverandre.
 * o: { regMarkStyle, regMarkPositions: 'corners'|'corners-sides'|'diagonal', regMarkPlace: 'margin'|'edge', regMarkEdgeMm }
 */
export function buildRegistrationMarks(paper, sizeMm = 6, o = {}) {
  const r = Math.max(1, sizeMm / 2);
  const m = paper.margins;
  const W = paper.widthMm;
  const H = paper.heightMm;
  const edge = o.regMarkPlace === 'edge' ? Math.max(r + 0.5, o.regMarkEdgeMm ?? 8) : null;
  const pos = (marginA, total) => (edge != null ? edge : Math.max(r + 1, Math.min(total / 2, marginA / 2)));
  const cx0 = pos(m.left, W);
  const cx1 = W - pos(m.right, W);
  const cy0 = pos(m.top, H);
  const cy1 = H - pos(m.bottom, H);
  let pts = [[cx0, cy0, 0], [cx1, cy0, 1], [cx1, cy1, 2], [cx0, cy1, 3]];
  if (o.regMarkPositions === 'diagonal') pts = [pts[0], pts[2]];
  if (o.regMarkPositions === 'corners-sides') pts.push([W / 2, cy0, 'top'], [cx1, H / 2, 'right'], [W / 2, cy1, 'bottom'], [cx0, H / 2, 'left']);
  const out = [];
  const style = o.regMarkStyle || 'crosshair';
  for (const [cx, cy, q] of pts) {
    switch (style) {
      case 'cross':
        out.push([[cx - r, cy], [cx + r, cy]], [[cx, cy - r], [cx, cy + r]]);
        break;
      case 'target':
        out.push([[cx - r, cy], [cx + r, cy]], [[cx, cy - r], [cx, cy + r]], circle(cx, cy, r * 0.7, 28), circle(cx, cy, r * 0.35, 20));
        break;
      case 'corner': {
        if (typeof q === 'string') {
          // Midt på en side: en T som peker inn mot arket
          const [dx, dy] = { top: [0, 1], bottom: [0, -1], left: [1, 0], right: [-1, 0] }[q];
          out.push([[cx - dy * r, cy - dx * r], [cx + dy * r, cy + dx * r]], [[cx, cy], [cx + dx * r * 1.5, cy + dy * r * 1.5]]);
          break;
        }
        // Vinkelen peker inn mot arket
        const sx = q === 0 || q === 3 ? 1 : -1;
        const sy = q === 0 || q === 1 ? 1 : -1;
        out.push([[cx, cy + sy * r * 2], [cx, cy], [cx + sx * r * 2, cy]]);
        break;
      }
      case 'triangle':
        out.push([[cx, cy - r], [cx + r * 0.87, cy + r * 0.5], [cx - r * 0.87, cy + r * 0.5], [cx, cy - r]], [[cx, cy - r], [cx, cy + r * 0.5]]);
        break;
      case 'diamond':
        out.push([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy], [cx, cy - r]], [[cx - r, cy], [cx + r, cy]], [[cx, cy - r], [cx, cy + r]]);
        break;
      case 'crosshair':
      default:
        out.push([[cx - r, cy], [cx + r, cy]], [[cx, cy - r], [cx, cy + r]], circle(cx, cy, r * 0.6, 24));
    }
  }
  return out;
}
