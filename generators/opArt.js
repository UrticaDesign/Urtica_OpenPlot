// generators/opArt.js
// Op-art (Kategori 9 #1): enkle linjemønstre (vannrette, loddrette, rutenett, diagonale,
// konsentriske eller sjakkbrett med vekslende retning) som vris gjennom en forvrengning –
// linse/bule, virvel, bølger, ringbølger eller stjerneringer – slik at flaten ser ut til å bevege seg.

import { clipPolyline } from '../core/clipper.js';
import { simplify } from '../core/polyline.js';
import { TAU } from '../core/machine.js';

export const meta = {
  id: 'opArt',
  name: 'Op-art',
  category: 'Mønster og ornament',
  seedless: true,
  params: [
    { key: 'style', label: 'Forvrengning', type: 'select', options: ['bulge', 'swirl', 'waves', 'ripple', 'star-rings', 'none'], labels: { bulge: 'Bule / linse', swirl: 'Virvel', waves: 'Bølger', ripple: 'Ringbølger', 'star-rings': 'Stjerneringer', none: 'Ingen' }, default: 'bulge' },
    { key: 'pattern', label: 'Mønster', type: 'select', options: ['horizontal', 'vertical', 'grid', 'diagonal', 'concentric', 'checker'], labels: { horizontal: 'Vannrette linjer', vertical: 'Loddrette linjer', grid: 'Rutenett', diagonal: 'Diagonale linjer', concentric: 'Konsentriske sirkler', checker: 'Sjakkbrett (vekslende retning)' }, default: 'checker' },
    { key: 'lineSpacingMm', label: 'Linjeavstand (mm)', type: 'range', min: 0.5, max: 10, step: 0.1, default: 2 },
    { key: 'cellSizeMm', label: 'Rutestørrelse, sjakkbrett (mm)', type: 'range', min: 4, max: 60, step: 0.5, default: 16, showIf: { pattern: 'checker' } },
    { key: 'strength', label: 'Styrke (negativ = klyp)', type: 'range', min: -0.95, max: 2.5, step: 0.01, default: 0.9, showIf: { style: '!none' } },
    { key: 'radius', label: 'Radius (andel av arket)', type: 'range', min: 0.1, max: 1.5, step: 0.01, default: 0.45, showIf: { style: ['bulge', 'swirl', 'ripple', 'star-rings'] } },
    { key: 'centerX', label: 'Senter x', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'centerY', label: 'Senter y', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'wavelengthMm', label: 'Bølgelengde (mm)', type: 'range', min: 4, max: 200, step: 1, default: 40, showIf: { style: ['waves', 'ripple', 'star-rings'] } },
    { key: 'amplitudeMm', label: 'Bølgehøyde (mm)', type: 'range', min: 0, max: 30, step: 0.1, default: 6, showIf: { style: ['waves', 'ripple', 'star-rings'] } },
    { key: 'lobes', label: 'Tagger (stjerneringer)', type: 'range', min: 2, max: 24, step: 1, default: 8, showIf: { style: 'star-rings' } },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'by-direction'], labels: { single: 'Ett lag', 'by-direction': 'Retningene på hvert sitt lag' }, default: 'single' },
  ],
};

function warpFn(b, p) {
  const cx = b.x + b.w * p.centerX;
  const cy = b.y + b.h * p.centerY;
  const R = Math.max(1, Math.min(b.w, b.h) * p.radius);
  const s = p.strength;
  const A = p.amplitudeMm;
  const lam = p.wavelengthMm;
  switch (p.style) {
    case 'bulge':
      return (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) / R;
        if (r >= 1) return [x, y];
        const k = 1 + s * (1 - r * r) ** 2;
        return [cx + dx * k, cy + dy * k];
      };
    case 'swirl':
      return (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) / R;
        if (r >= 1) return [x, y];
        const a = s * Math.PI * (1 - r) ** 2;
        return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
      };
    case 'waves':
      return (x, y) => {
        // Bølgehøyden varierer over arket, og fasen glir – Riley-aktig
        const amp = A * (0.55 + 0.45 * Math.sin((TAU * (x - b.x)) / (lam * 4.3)));
        const ph = (s * TAU * (x - b.x)) / Math.max(1, b.w);
        return [x + amp * Math.sin((TAU * (y - b.y)) / lam + ph), y + amp * 0.6 * Math.sin((TAU * (x - b.x)) / lam + ph)];
      };
    case 'ripple':
      return (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) || 1e-9;
        const fall = Math.exp(-r / (R * (1 + s)));
        const d = A * Math.sin((TAU * r) / lam) * fall;
        return [x + (dx / r) * d, y + (dy / r) * d];
      };
    case 'star-rings':
      return (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) || 1e-9;
        const th = Math.atan2(dy, dx);
        const d = A * Math.sin(p.lobes * th + (s * TAU * r) / Math.max(1, R)) * Math.min(1, r / (lam * 0.5));
        return [x + (dx / r) * d, y + (dy / r) * d];
      };
    default:
      return (x, y) => [x, y];
  }
}

export function generate({ boundsMm: b, params: p }) {
  const W = warpFn(b, p);
  const sp = p.lineSpacingMm;
  // Mønsteret lages litt større enn arket, så forvrengningen ikke drar inn tomme kanter
  const m = Math.max(b.w, b.h) * 0.25 + p.amplitudeMm;
  const E = { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m };
  const step = 0.6;
  const groups = [[], []];
  const seg = (x0, y0, x1, y1, g) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    const pl = [];
    for (let i = 0; i <= n; i++) pl.push(W(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n));
    groups[g].push(pl);
  };
  const cx = b.x + b.w * p.centerX;
  const cy = b.y + b.h * p.centerY;
  const pat = p.pattern;
  if (pat === 'horizontal' || pat === 'grid') for (let y = cy - Math.ceil((cy - E.y) / sp) * sp; y <= E.y + E.h; y += sp) seg(E.x, y, E.x + E.w, y, 0);
  if (pat === 'vertical' || pat === 'grid') for (let x = cx - Math.ceil((cx - E.x) / sp) * sp; x <= E.x + E.w; x += sp) seg(x, E.y, x, E.y + E.h, 1);
  if (pat === 'diagonal') {
    const d = sp * Math.SQRT2;
    for (let o = -E.h; o <= E.w; o += d) seg(E.x + o, E.y, E.x + o + E.h, E.y + E.h, 0);
  }
  if (pat === 'concentric') {
    const Rmax = Math.hypot(Math.max(cx - E.x, E.x + E.w - cx), Math.max(cy - E.y, E.y + E.h - cy));
    for (let r = sp; r <= Rmax; r += sp) {
      const n = Math.max(24, Math.ceil((TAU * r) / step));
      const pl = [];
      for (let i = 0; i <= n; i++) pl.push(W(cx + r * Math.cos((i / n) * TAU), cy + r * Math.sin((i / n) * TAU)));
      groups[0].push(pl);
    }
  }
  if (pat === 'checker') {
    const c = p.cellSizeMm;
    const i0 = Math.floor((E.x - cx) / c);
    const j0 = Math.floor((E.y - cy) / c);
    const i1 = Math.ceil((E.x + E.w - cx) / c);
    const j1 = Math.ceil((E.y + E.h - cy) / c);
    // Like mange linjer i hver rute, sentrert
    const n = Math.max(1, Math.floor(c / sp));
    const off = (c - (n - 1) * sp) / 2;
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const x = cx + i * c;
        const y = cy + j * c;
        const horiz = ((i + j) & 1) === 0;
        for (let k = 0; k < n; k++) {
          const t = off + k * sp;
          if (horiz) seg(x, y + t, x + c, y + t, 0);
          else seg(x + t, y, x + t, y + c, 1);
        }
      }
  }
  const finish = (pls) => pls.flatMap((pl) => clipPolyline(pl, b)).filter((pl) => pl.length > 1).map((pl) => simplify(pl, 0.03));
  if (p.layerMode === 'by-direction')
    return [
      { layerIndex: 0, name: 'Retning 1', polylines: finish(groups[0]) },
      { layerIndex: 1, name: 'Retning 2', polylines: finish(groups[1]) },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Op-art', polylines: finish([...groups[0], ...groups[1]]) }];
}
