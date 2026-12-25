// generators/lowPoly.js
// Lavpoly (Delaunay, Kategori 5C): punkter samles der bildet har kanter, trianguleres, og hver
// trekant tegnes med omriss, skravering eller krympende trekanter etter mørkheten inni den.

import { sampleGrid } from '../core/edgeTrace.js';
import { gaussianBlur, sobel } from '../core/imageFilters.js';
import { delaunay } from '../core/delaunay.js';
import { patternFill, EXTRA_FILLS, EXTRA_FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';

export const meta = {
  id: 'lowPoly',
  name: 'Lavpoly (Delaunay)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'pointCount', label: 'Antall punkter', type: 'range', min: 30, max: 4000, step: 10, default: 700 },
    { key: 'edgeFocus', label: 'Punkter samles på kanter', type: 'range', min: 0, max: 1, step: 0.01, default: 0.75 },
    { key: 'edgeBlurMm', label: 'Kantdeteksjon, utjevning (mm)', type: 'range', min: 0.3, max: 6, step: 0.1, default: 1.2 },
    { key: 'fillStyle', label: 'Fyll i trekantene', type: 'select', options: ['none', 'hatch', 'cross-hatch', 'shrink', ...EXTRA_FILLS], labels: { none: 'Ingen (bare omriss)', hatch: 'Skravering', 'cross-hatch': 'Kryss-skravering', shrink: 'Krympende trekanter', ...EXTRA_FILL_LABELS }, default: 'hatch' },
    { key: 'drawEdges', label: 'Tegn trekantenes kanter', type: 'checkbox', default: true },
    { key: 'edgeMinDarkness', label: 'Bare kanter rundt trekanter mørkere enn', type: 'range', min: 0, max: 1, step: 0.01, default: 0.08, showIf: { drawEdges: true } },
    { type: 'heading', label: 'Fyll' },
    { key: 'spacingMinMm', label: 'Tetteste avstand (mm), mørkt', type: 'range', min: 0.2, max: 4, step: 0.05, default: 0.6, showIf: { fillStyle: '!none' } },
    { key: 'spacingMaxMm', label: 'Videste avstand (mm), lyst', type: 'range', min: 0.5, max: 12, step: 0.1, default: 4, showIf: { fillStyle: '!none' } },
    { key: 'toneCurve', label: 'Tonekurve', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1, showIf: { fillStyle: '!none' } },
    { key: 'whiteThreshold', label: 'Ikke fyll der mørkhet er under', type: 'range', min: 0, max: 0.6, step: 0.01, default: 0.12, showIf: { fillStyle: '!none' } },
    { key: 'hatchAngle', label: 'Skraveringsvinkel', type: 'select', options: ['random', 'longest-edge', 'fixed'], labels: { random: 'Tilfeldig per trekant', 'longest-edge': 'Langs lengste kant', fixed: 'Fast vinkel' }, default: 'longest-edge', showIf: { fillStyle: ['hatch', 'cross-hatch'] } },
    { key: 'fixedAngleDeg', label: 'Fast vinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { fillStyle: (v) => v !== 'none' && v !== 'shrink', hatchAngle: 'fixed' } },
  ],
};

/** Linjer parallelle med (dx, dy) gjennom trekanten, med gitt avstand. */
function hatchTriangle(tri, angle, spacing, phase) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const nx = -dy;
  const ny = dx;
  const proj = tri.map(([x, y]) => x * nx + y * ny);
  const lo = Math.min(...proj);
  const hi = Math.max(...proj);
  const out = [];
  let flip = false;
  for (let o = lo + (phase % spacing); o < hi; o += spacing) {
    const hits = [];
    for (let e = 0; e < 3; e++) {
      const a = tri[e];
      const b = tri[(e + 1) % 3];
      const pa = proj[e] - o;
      const pb = proj[(e + 1) % 3] - o;
      if ((pa < 0) === (pb < 0) || pa === pb) continue;
      const t = pa / (pa - pb);
      hits.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (hits.length < 2) continue;
    hits.sort((p, q) => p[0] * dx + p[1] * dy - (q[0] * dx + q[1] * dy));
    const seg = [hits[0], hits[hits.length - 1]];
    if (Math.hypot(seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]) < 0.2) continue;
    out.push(flip ? seg.reverse() : seg);
    flip = !flip;
  }
  return out;
}

export function generate(ctx) {
  const { boundsMm: b, params: p, imageSampler: img, rng, progress } = ctx;
  const own = ownFiller(ctx);
  const fillAt = { layer: p.drawEdges ? 1 : 0, name: 'Fyll' };
  const cell = Math.max(0.4, Math.sqrt((b.w * b.h) / 250000));
  const grid = sampleGrid(b, cell, (x, y) => img.sampleDarkness(x, y));
  const W = grid.cols;
  const H = grid.rows;
  const smooth = gaussianBlur(grid.data, W, H, Math.max(0.3, p.edgeBlurMm / cell));
  const { mag } = sobel(smooth, W, H);
  progress?.(0.15);

  // Punkter: hjørner + kantpunkter + avvisningssampling etter kantstyrke
  const pts = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
  const border = Math.max(2, Math.round(Math.sqrt(p.pointCount) / 2));
  for (let k = 1; k < border; k++) {
    const t = k / border;
    pts.push([b.x + b.w * t, b.y], [b.x + b.w * t, b.y + b.h], [b.x, b.y + b.h * t], [b.x + b.w, b.y + b.h * t]);
  }
  const target = Math.round(p.pointCount);
  let guard = 0;
  while (pts.length < target && guard++ < target * 400) {
    const i = Math.floor(rng.random() * W);
    const j = Math.floor(rng.random() * H);
    const w = (1 - p.edgeFocus) * 0.25 + p.edgeFocus * Math.min(1, mag[j * W + i] * 3);
    if (rng.random() < w) pts.push([b.x + (i + rng.random()) * cell, b.y + (j + rng.random()) * cell]);
  }
  const tris = delaunay(pts);
  progress?.(0.6);

  const darkAt = (x, y) => {
    const i = Math.min(W - 1, Math.max(0, Math.floor((x - b.x) / cell)));
    const j = Math.min(H - 1, Math.max(0, Math.floor((y - b.y) / cell)));
    return smooth[j * W + i];
  };
  const minS = Math.min(p.spacingMinMm, p.spacingMaxMm);
  const maxS = Math.max(p.spacingMinMm, p.spacingMaxMm);
  const fills = [];
  const edgeSet = new Map();
  for (const [a, c, e] of tris) {
    const T = [pts[a], pts[c], pts[e]];
    const cx = (T[0][0] + T[1][0] + T[2][0]) / 3;
    const cy = (T[0][1] + T[1][1] + T[2][1]) / 3;
    // Middelmørkhet: tyngdepunktet og halvveis mot hvert hjørne
    let s = darkAt(cx, cy);
    for (const [x, y] of T) s += darkAt((x + cx) / 2, (y + cy) / 2);
    const tone = Math.pow(Math.max(0, Math.min(1, s / 4)), p.toneCurve);
    if (p.drawEdges && tone >= p.edgeMinDarkness)
      for (const [u, v] of [[a, c], [c, e], [e, a]]) edgeSet.set(u < v ? u * 1e6 + v : v * 1e6 + u, [pts[u], pts[v]]);
    if (p.fillStyle === 'none' || tone < p.whiteThreshold) continue;
    const spacing = maxS + (minS - maxS) * tone;
    if (p.fillStyle === 'shrink') {
      // Krympende trekanter mot tyngdepunktet
      const shrink = () => {
        const out = [];
        const r = Math.max(...T.map(([x, y]) => Math.hypot(x - cx, y - cy)));
        const steps = Math.floor(r / spacing);
        for (let k = 1; k <= steps; k++) {
          const f = 1 - k / (steps + 1);
          const ring = T.map(([x, y]) => [cx + (x - cx) * f, cy + (y - cy) * f]);
          ring.push(ring[0]);
          out.push(ring);
        }
        return out;
      };
      own.fill({ to: fills, ...fillAt, rings: [T], spacing, draw: shrink, special: true });
      continue;
    }
    let angle;
    if (p.hatchAngle === 'random') angle = rng.range(0, Math.PI);
    else if (p.hatchAngle === 'fixed') angle = (p.fixedAngleDeg * Math.PI) / 180;
    else {
      let best = 0;
      angle = 0;
      for (let k = 0; k < 3; k++) {
        const [x0, y0] = T[k];
        const [x1, y1] = T[(k + 1) % 3];
        const L = Math.hypot(x1 - x0, y1 - y0);
        if (L > best) {
          best = L;
          angle = Math.atan2(y1 - y0, x1 - x0);
        }
      }
    }
    const sp = p.fillStyle === 'cross-hatch' ? spacing * 1.6 : spacing;
    if (EXTRA_FILLS.includes(p.fillStyle)) {
      own.fill({ to: fills, ...fillAt, rings: [T], pattern: p.fillStyle, spacing, angle, draw: () => patternFill(T, p.fillStyle, spacing, angle, rng, null) });
      continue;
    }
    const crossed = p.fillStyle === 'cross-hatch' && tone > 0.35;
    own.fill({
      to: fills, ...fillAt, rings: [T], pattern: crossed ? 'cross' : 'parallel', spacing: sp, angle,
      draw: () => {
        const out = hatchTriangle(T, angle, sp, rng.range(0, sp));
        if (crossed) out.push(...hatchTriangle(T, angle + Math.PI / 2, sp, rng.range(0, sp)));
        return out;
      },
    });
  }
  progress?.(1);
  const layers = [];
  if (edgeSet.size) layers.push({ layerIndex: 0, color: '#000000', name: 'Trekanter', polylines: [...edgeSet.values()] });
  if (fills.length) layers.push({ layerIndex: edgeSet.size ? 1 : 0, color: '#000000', name: 'Fyll', polylines: fills });
  return layers.concat(own.guides);
}
