// generators/spiralPortrait.js
// Spiral-portrett (Kategori 5A #2): én sammenhengende spiral fra et valgbart senter og ut,
// med konstant buelengdesteg. Bildets mørkhet modulerer en bølge langs spiralen, så hele
// bildet tegnes i én uavbrutt strek (med «Løft pennen på hvitt» av blir det bokstavelig talt én linje).

import { modulateGuide } from '../core/waveModulation.js';

export const meta = {
  id: 'spiralPortrait',
  name: 'Spiral-portrett',
  category: 'Bilde til plotter',
  usesImage: true,
  seedless: true,
  params: [
    { key: 'spiralType', label: 'Spiraltype', type: 'select', options: ['archimedean', 'fermat', 'square'], labels: { archimedean: 'Arkimedisk (jevn avstand)', fermat: 'Fermat (tettere ytterst)', square: 'Firkantet' }, default: 'archimedean' },
    { key: 'centerXRatio', label: 'Senter vannrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'centerYRatio', label: 'Senter loddrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'spiralSpacingMm', label: 'Avstand mellom rundene (mm)', type: 'range', min: 0.5, max: 10, step: 0.05, default: 2.2 },
    { key: 'spiralHoleMm', label: 'Åpning i midten (mm)', type: 'range', min: 0, max: 80, step: 0.5, default: 0 },
    { key: 'arcStepMm', label: 'Steglengde (mm)', type: 'range', min: 0.1, max: 2, step: 0.05, default: 0.3 },
    { key: 'modulationMode', label: 'Modulering', type: 'select', options: ['wave', 'double-pass', 'dashed'], labels: { wave: 'Bølge', 'double-pass': 'Dobbel bølge i mørke partier', dashed: 'Stiplet (lengre streker i mørkt)' }, default: 'wave' },
    { key: 'maxAmplitudeMm', label: 'Maks amplitude (mm)', type: 'range', min: 0.1, max: 6, step: 0.05, default: 1, showIf: { modulationMode: '!dashed' } },
    { key: 'lineFill', label: 'Fyll (1 = rører naborunden)', type: 'range', min: 0.2, max: 1.5, step: 0.01, default: 0.9 },
    { key: 'minFreq', label: 'Frekvens lyst (bølger/cm)', type: 'range', min: 0, max: 10, step: 0.1, default: 1 },
    { key: 'maxFreq', label: 'Frekvens mørkt (bølger/cm)', type: 'range', min: 1, max: 40, step: 0.1, default: 8 },
    { key: 'waveShape', label: 'Bølgeform', type: 'select', options: ['sine', 'triangle', 'sawtooth', 'square'], labels: { sine: 'Sinus', triangle: 'Trekant', sawtooth: 'Sagtann', square: 'Firkant (myk)' }, default: 'sine', showIf: { modulationMode: '!dashed' } },
    { key: 'toneCurve', label: 'Tonekurve', type: 'range', min: 0.1, max: 5, step: 0.01, default: 1 },
    { key: 'smoothingMm', label: 'Utjevning langs linjen (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 1 },
    { key: 'penLiftOnWhite', label: 'Løft pennen på hvitt', type: 'checkbox', default: false },
    { key: 'whiteThreshold', label: 'Hvitt under (mørkhet)', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.05 },
    { key: 'minSegmentMm', label: 'Min. segment (mm)', type: 'range', min: 0.1, max: 10, step: 0.05, default: 1 },
  ],
};

/** Ledekurve med jevn buelengde. Returnerer { xs, ys, nx, ny }. */
export function spiralGuide(type, cx, cy, spacing, ds, rMax, hole = 0) {
  const xs = [];
  const ys = [];
  const nx = [];
  const ny = [];
  const push = (x, y, ux, uy) => {
    xs.push(x);
    ys.push(y);
    nx.push(ux);
    ny.push(uy);
  };
  if (type === 'square') {
    // Firkantspiral: sidene vokser med «spacing» annenhver gang
    let x = cx - hole;
    let y = cy - hole;
    let len = 2 * hole + spacing / 2;
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    let k = 0;
    while (len <= rMax * 2 + spacing) {
      const [dx, dy] = dirs[k % 4];
      const steps = Math.max(1, Math.round(len / ds));
      for (let i = 0; i < steps; i++) {
        x += (dx * len) / steps;
        y += (dy * len) / steps;
        push(x, y, -dy, dx);
      }
      k++;
      if (k % 2 === 0) len += spacing;
    }
  } else {
    const b = spacing / (Math.PI * 2);
    const aF = Math.sqrt((spacing * rMax * 0.6) / Math.PI); // Fermat: avstand = spacing ved 60 % av radius
    let th = type === 'fermat' ? 0.05 : 0.3;
    for (let guard = 0; guard < 5e6; guard++) {
      const r = hole + (type === 'fermat' ? aF * Math.sqrt(th) : b * th);
      if (r > rMax) break;
      const drdt = type === 'fermat' ? aF / (2 * Math.sqrt(th)) : b;
      const c = Math.cos(th);
      const s = Math.sin(th);
      const x = cx + r * c;
      const y = cy + r * s;
      // Tangent og normal (normal peker utover)
      let tx = drdt * c - r * s;
      let ty = drdt * s + r * c;
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      push(x, y, ty, -tx);
      th += ds / Math.max(1e-3, Math.hypot(r, drdt));
    }
  }
  return { xs: Float64Array.from(xs), ys: Float64Array.from(ys), nx: Float64Array.from(nx), ny: Float64Array.from(ny) };
}

export function generate({ boundsMm: b, params: p, imageSampler: img, progress }) {
  const cx = b.x + b.w * p.centerXRatio;
  const cy = b.y + b.h * p.centerYRatio;
  // Lang nok til å dekke hele tegneområdet fra senteret
  const rMax = Math.max(Math.hypot(b.x - cx, b.y - cy), Math.hypot(b.x + b.w - cx, b.y - cy), Math.hypot(b.x - cx, b.y + b.h - cy), Math.hypot(b.x + b.w - cx, b.y + b.h - cy));
  const fDark = Math.max(p.minFreq, p.maxFreq) / 10;
  const ds = Math.min(p.arcStepMm, 1 / (Math.max(fDark, 0.01) * 12));
  progress?.(0.1);
  const guide = spiralGuide(p.spiralType, cx, cy, p.spiralSpacingMm, ds, rMax, Math.max(0, p.spiralHoleMm ?? 0));
  progress?.(0.3);
  const inside = (x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const ampMax = Math.min(p.maxAmplitudeMm, (p.spiralSpacingMm / 2) * p.lineFill);
  const lines = modulateGuide(guide, {
    ds,
    sample: (x, y) => (inside(x, y) ? img.sampleDarkness(x, y) : NaN),
    ampMin: 0,
    ampMax,
    fLight: Math.min(p.minFreq, p.maxFreq) / 10,
    fDark,
    toneCurve: p.toneCurve,
    smoothingMm: p.smoothingMm,
    mode: p.modulationMode,
    waveShape: p.waveShape,
    penLiftOnWhite: p.penLiftOnWhite,
    whiteThreshold: p.whiteThreshold,
    minSegmentMm: p.minSegmentMm,
  });
  progress?.(1);
  return [{ layerIndex: 0, color: '#000000', name: 'Spiral', polylines: lines }];
}
