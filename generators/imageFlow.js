// generators/imageFlow.js
// Bilde-flytfelt (Kategori 5C): jevnt fordelte strømlinjer (Jobard–Lefer) som følger bildets
// konturer (isofoter), gradient eller et støyfelt. Avstanden mellom linjene følger mørkheten,
// så tonen kommer fra hvor tett linjene ligger.

import { sampleGrid } from '../core/edgeTrace.js';
import { gaussianBlur, sobel } from '../core/imageFilters.js';

export const meta = {
  id: 'imageFlow',
  name: 'Bilde-flytfelt',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'direction', label: 'Linjene følger', type: 'select', options: ['contour', 'gradient', 'noise'], labels: { contour: 'Konturene i bildet', gradient: 'Fra lyst mot mørkt (gradient)', noise: 'Bare støyfelt' }, default: 'contour' },
    { key: 'noiseMix', label: 'Innblanding av støy', type: 'range', min: 0, max: 1, step: 0.01, default: 0.12, showIf: { direction: '!noise' } },
    { key: 'noiseScaleMm', label: 'Støyens størrelse (mm)', type: 'range', min: 5, max: 200, step: 1, default: 40 },
    { key: 'angleOffsetDeg', label: 'Vri retningen (°)', type: 'range', min: -90, max: 90, step: 1, default: 0 },
    { key: 'fieldBlurMm', label: 'Utjevning av feltet (mm)', type: 'range', min: 0.5, max: 15, step: 0.1, default: 4, showIf: { direction: '!noise' } },
    { type: 'heading', label: 'Tetthet' },
    { key: 'minSpacingMm', label: 'Tetteste avstand (mm), mørkt', type: 'range', min: 0.3, max: 5, step: 0.05, default: 0.7 },
    { key: 'maxSpacingMm', label: 'Videste avstand (mm), lyst', type: 'range', min: 0.5, max: 15, step: 0.1, default: 5 },
    { key: 'toneCurve', label: 'Tonekurve', type: 'range', min: 0.3, max: 4, step: 0.05, default: 0.8 },
    { key: 'whiteThreshold', label: 'Ingen linjer der mørkhet er under', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.06 },
    { key: 'testRatio', label: 'Hvor nær linjene får komme (andel av avstanden)', type: 'range', min: 0.2, max: 1, step: 0.01, default: 0.5 },
    { type: 'heading', label: 'Linjene' },
    { key: 'stepMm', label: 'Steglengde (mm)', type: 'range', min: 0.2, max: 2, step: 0.05, default: 0.5 },
    { key: 'minLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 4 },
    { key: 'maxLengthMm', label: 'Maks. linjelengde (mm)', type: 'range', min: 5, max: 600, step: 5, default: 200 },
  ],
};

export function generate({ boundsMm: b, params: p, imageSampler: img, noise, rng, progress }) {
  const cell = Math.max(0.5, p.minSpacingMm / 1.5);
  const grid = sampleGrid(b, cell, (x, y) => img.sampleDarkness(x, y));
  const W = grid.cols;
  const H = grid.rows;
  const dark = grid.data;
  const smooth = gaussianBlur(dark, W, H, Math.max(0.3, p.fieldBlurMm / cell));
  const { gx, gy, mag } = sobel(smooth, W, H);
  progress?.(0.1);

  const minS = Math.min(p.minSpacingMm, p.maxSpacingMm);
  const maxS = Math.max(p.minSpacingMm, p.maxSpacingMm);
  const idx = (x, y) => {
    const i = Math.floor((x - b.x) / cell);
    const j = Math.floor((y - b.y) / cell);
    return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
  };
  const toneAt = (i) => Math.pow(Math.max(0, Math.min(1, smooth[i])), p.toneCurve);
  const sepAt = (i) => maxS + (minS - maxS) * toneAt(i);
  const off = (p.angleOffsetDeg * Math.PI) / 180;
  const nScale = 1 / Math.max(1, p.noiseScaleMm);
  const nOff = rng.range(0, 1000);
  // Retningsfelt (linjefelt: fortegnet velges under sporingen)
  const dirAt = (x, y, i) => {
    let vx = 0;
    let vy = 0;
    if (p.direction !== 'noise') {
      const m = Math.hypot(gx[i], gy[i]) || 1e-9;
      const w = Math.min(1, mag[i] * 6);
      const ux = gx[i] / m;
      const uy = gy[i] / m;
      // Kontur = vinkelrett på gradienten
      const ax = p.direction === 'contour' ? -uy : ux;
      const ay = p.direction === 'contour' ? ux : uy;
      vx = ax * w * (1 - p.noiseMix);
      vy = ay * w * (1 - p.noiseMix);
    }
    const na = noise.simplex2(x * nScale + nOff, y * nScale) * Math.PI * 2;
    const nw = p.direction === 'noise' ? 1 : p.noiseMix + 0.05;
    vx += Math.cos(na) * nw;
    vy += Math.sin(na) * nw;
    const a = Math.atan2(vy, vx) + off;
    return [Math.cos(a), Math.sin(a)];
  };

  // Belegg: rutenett med punkter fra ferdige linjer
  const oc = maxS;
  const OW = Math.ceil(b.w / oc) + 1;
  const OH = Math.ceil(b.h / oc) + 1;
  const occ = Array.from({ length: OW * OH }, () => []);
  const addPt = (x, y) => {
    const i = Math.floor((x - b.x) / oc);
    const j = Math.floor((y - b.y) / oc);
    if (i >= 0 && j >= 0 && i < OW && j < OH) occ[j * OW + i].push(x, y);
  };
  const clear = (x, y, r) => {
    const r2 = r * r;
    const ci = Math.floor((x - b.x) / oc);
    const cj = Math.floor((y - b.y) / oc);
    const R = Math.ceil(r / oc);
    for (let j = cj - R; j <= cj + R; j++) {
      if (j < 0 || j >= OH) continue;
      for (let i = ci - R; i <= ci + R; i++) {
        if (i < 0 || i >= OW) continue;
        const a = occ[j * OW + i];
        for (let k = 0; k < a.length; k += 2) if ((a[k] - x) ** 2 + (a[k + 1] - y) ** 2 < r2) return false;
      }
    }
    return true;
  };

  const step = p.stepMm;
  const maxSteps = Math.ceil(p.maxLengthMm / step / 2);
  const trace = (sx, sy, sign, own) => {
    const pts = [];
    let x = sx;
    let y = sy;
    let [px, py] = dirAt(x, y, idx(x, y));
    px *= sign;
    py *= sign;
    for (let s = 0; s < maxSteps; s++) {
      const i = idx(x, y);
      if (i < 0) break;
      let [dx, dy] = dirAt(x, y, i);
      if (dx * px + dy * py < 0) {
        dx = -dx;
        dy = -dy;
      }
      // Midtpunktsmetode for jevnere kurver
      const mi = idx(x + dx * step * 0.5, y + dy * step * 0.5);
      if (mi >= 0) {
        let [mx, my] = dirAt(x + dx * step * 0.5, y + dy * step * 0.5, mi);
        if (mx * dx + my * dy < 0) {
          mx = -mx;
          my = -my;
        }
        dx = mx;
        dy = my;
      }
      const nx = x + dx * step;
      const ny = y + dy * step;
      const ni = idx(nx, ny);
      if (ni < 0 || toneAt(ni) < p.whiteThreshold) break;
      const sep = sepAt(ni);
      if (!clear(nx, ny, sep * p.testRatio)) break;
      // Egen linje: unngå å krysse seg selv (sjekk eldre punkter)
      let selfHit = false;
      const lag = Math.ceil((sep * 1.5) / step);
      for (let k = 0; k < own.length - lag; k++) {
        if ((own[k][0] - nx) ** 2 + (own[k][1] - ny) ** 2 < (sep * p.testRatio) ** 2) {
          selfHit = true;
          break;
        }
      }
      if (selfHit) break;
      x = nx;
      y = ny;
      px = dx;
      py = dy;
      pts.push([x, y]);
      own.push([x, y]);
    }
    return pts;
  };

  // Frøpunkter: rutenett med tetteste avstand, i tilfeldig rekkefølge, mørkt først
  const seeds = [];
  for (let y = b.y + minS / 2; y < b.y + b.h; y += minS)
    for (let x = b.x + minS / 2; x < b.x + b.w; x += minS) {
      const i = idx(x, y);
      if (i < 0) continue;
      const t = toneAt(i);
      if (t < p.whiteThreshold) continue;
      seeds.push([x + rng.range(-0.3, 0.3) * minS, y + rng.range(-0.3, 0.3) * minS, t + rng.range(0, 0.35)]);
    }
  seeds.sort((a, c) => c[2] - a[2]);

  const lines = [];
  const minPts = Math.max(2, Math.ceil(p.minLengthMm / step));
  seeds.forEach(([sx, sy], n) => {
    const i = idx(sx, sy);
    if (i < 0 || !clear(sx, sy, sepAt(i))) return;
    const own = [[sx, sy]];
    const fwd = trace(sx, sy, 1, own);
    const back = trace(sx, sy, -1, own);
    const line = back.reverse().concat([[sx, sy]], fwd);
    if (line.length >= minPts) {
      lines.push(line);
      for (const [x, y] of line) addPt(x, y);
    }
    if (n % 500 === 0) progress?.(0.1 + 0.88 * (n / seeds.length));
  });
  progress?.(1);
  return [{ layerIndex: 0, color: '#000000', name: 'Flytlinjer', polylines: lines }];
}
