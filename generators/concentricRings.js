// generators/concentricRings.js
// Konsentriske ringer (Kategori 5A #3): sirkler rundt et fokuspunkt (f.eks. et øye) der ringene
// får bølgeutslag eller brytes opp i buer etter bildets mørkhet.

import { modulateGuide } from '../core/waveModulation.js';

export const meta = {
  id: 'concentricRings',
  name: 'Konsentriske ringer',
  category: 'Bilde til plotter',
  usesImage: true,
  seedless: true,
  params: [
    { key: 'centerXRatio', label: 'Senter vannrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'centerYRatio', label: 'Senter loddrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'ringSpacingMm', label: 'Avstand mellom ringene (mm)', type: 'range', min: 0.5, max: 10, step: 0.05, default: 2 },
    { key: 'mode', label: 'Modus', type: 'select', options: ['wavy', 'dashed', 'double-pass'], labels: { wavy: 'Bølgete ringer', dashed: 'Brutte buer', 'double-pass': 'Dobbel bølge i mørke partier' }, default: 'wavy' },
    { key: 'maxAmplitudeMm', label: 'Maks amplitude (mm)', type: 'range', min: 0.1, max: 6, step: 0.05, default: 0.9, showIf: { mode: '!dashed' } },
    { key: 'lineFill', label: 'Fyll (1 = rører naboringen)', type: 'range', min: 0.2, max: 1.5, step: 0.01, default: 0.9 },
    { key: 'waveFreqMin', label: 'Frekvens lyst (bølger/cm)', type: 'range', min: 0, max: 10, step: 0.1, default: 1 },
    { key: 'waveFreq', label: 'Frekvens mørkt (bølger/cm)', type: 'range', min: 0.5, max: 40, step: 0.1, default: 7 },
    { key: 'waveShape', label: 'Bølgeform', type: 'select', options: ['sine', 'triangle', 'sawtooth', 'square'], labels: { sine: 'Sinus', triangle: 'Trekant', sawtooth: 'Sagtann', square: 'Firkant (myk)' }, default: 'sine', showIf: { mode: '!dashed' } },
    { key: 'arcStepMm', label: 'Steglengde (mm)', type: 'range', min: 0.1, max: 2, step: 0.05, default: 0.3 },
    { key: 'toneCurve', label: 'Tonekurve', type: 'range', min: 0.1, max: 5, step: 0.01, default: 1 },
    { key: 'smoothingMm', label: 'Utjevning langs ringen (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 1 },
    { key: 'penLiftOnWhite', label: 'Løft pennen på hvitt', type: 'checkbox', default: true },
    { key: 'whiteThreshold', label: 'Hvitt under (mørkhet)', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.05 },
    { key: 'minSegmentMm', label: 'Min. segment (mm)', type: 'range', min: 0.1, max: 10, step: 0.05, default: 1 },
    { key: 'alternateDirection', label: 'Annenhver ring motsatt vei', type: 'checkbox', default: true },
  ],
};

export function generate({ boundsMm: b, params: p, imageSampler: img, progress }) {
  const cx = b.x + b.w * p.centerXRatio;
  const cy = b.y + b.h * p.centerYRatio;
  const rMax = Math.max(Math.hypot(b.x - cx, b.y - cy), Math.hypot(b.x + b.w - cx, b.y - cy), Math.hypot(b.x - cx, b.y + b.h - cy), Math.hypot(b.x + b.w - cx, b.y + b.h - cy));
  const fDark = Math.max(p.waveFreqMin, p.waveFreq) / 10;
  const ds = Math.min(p.arcStepMm, 1 / (Math.max(fDark, 0.01) * 12));
  const inside = (x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const ampMax = Math.min(p.maxAmplitudeMm, (p.ringSpacingMm / 2) * p.lineFill);
  const rings = Math.floor(rMax / p.ringSpacingMm);
  const out = [];
  for (let k = 1; k <= rings; k++) {
    const r = k * p.ringSpacingMm;
    const n = Math.max(12, Math.ceil((Math.PI * 2 * r) / ds));
    const rev = p.alternateDirection && k % 2 === 0 ? -1 : 1;
    const xs = new Float64Array(n + 1);
    const ys = new Float64Array(n + 1);
    const nx = new Float64Array(n + 1);
    const ny = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const a = (rev * i * Math.PI * 2) / n;
      nx[i] = Math.cos(a);
      ny[i] = Math.sin(a);
      xs[i] = cx + r * nx[i];
      ys[i] = cy + r * ny[i];
    }
    const lines = modulateGuide(
      { xs, ys, nx, ny },
      {
        ds: (Math.PI * 2 * r) / n,
        sample: (x, y) => (inside(x, y) ? img.sampleDarkness(x, y) : NaN),
        ampMin: 0,
        ampMax,
        fLight: Math.min(p.waveFreqMin, p.waveFreq) / 10,
        fDark,
        toneCurve: p.toneCurve,
        smoothingMm: p.smoothingMm,
        mode: p.mode === 'wavy' ? 'wave' : p.mode,
        waveShape: p.waveShape,
        penLiftOnWhite: p.penLiftOnWhite,
        whiteThreshold: p.whiteThreshold,
        minSegmentMm: p.minSegmentMm,
        phase0: k * 1.7,
      }
    );
    for (const l of lines) out.push(l);
    if ((k & 7) === 0) progress?.(k / rings);
  }
  return [{ layerIndex: 0, color: '#000000', name: 'Ringer', polylines: out }];
}
