// generators/squiggleCam.js
// SquiggleCam (bølgelinjer): parallelle skannelinjer der mørke områder gir
// høyere frekvens og større amplitude. Fase-akkumulator gir glatte overganger.

export const meta = {
  id: 'squiggleCam',
  name: 'SquiggleCam (bølgelinjer)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'lineCount', label: 'Antall linjer', type: 'range', min: 20, max: 200, step: 1, default: 80 },
    { key: 'lineAngleDeg', label: 'Linjevinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 0 },
    { key: 'stepXMm', label: 'Steglengde (mm)', type: 'range', min: 0.2, max: 2, step: 0.05, default: 0.3 },
    { key: 'minFreq', label: 'Min. frekvens', type: 'range', min: 0.05, max: 1, step: 0.01, default: 0.1 },
    { key: 'maxFreq', label: 'Maks frekvens', type: 'range', min: 0.5, max: 5, step: 0.05, default: 2.2 },
    { key: 'maxAmplitudeMm', label: 'Maks amplitude (mm)', type: 'range', min: 0.5, max: 8, step: 0.05, default: 1.6 },
    { key: 'waveShape', label: 'Bølgeform', type: 'select', options: ['sine', 'triangle', 'sawtooth', 'square'], default: 'sine' },
    { key: 'penLiftOnWhite', label: 'Løft pennen på hvitt', type: 'checkbox', default: true },
    { key: 'minSegmentMm', label: 'Min. segment (mm)', type: 'range', min: 0.5, max: 3, step: 0.05, default: 1 },
  ],
};

function wave(shape, phase) {
  const t = phase / (Math.PI * 2);
  const f = t - Math.floor(t);
  switch (shape) {
    case 'triangle':
      return 1 - 4 * Math.abs(f - 0.5);
    case 'sawtooth':
      return 2 * f - 1;
    case 'square':
      // Myk firkant så pennen ikke hopper loddrett
      return Math.max(-1, Math.min(1, Math.sin(phase) * 4));
    case 'sine':
    default:
      return Math.sin(phase);
  }
}

export function generate({ boundsMm, params: p, imageSampler: img, progress }) {
  const { x: bx, y: by, w: bw, h: bh } = boundsMm;
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const a = (p.lineAngleDeg * Math.PI) / 180;
  const dir = [Math.cos(a), Math.sin(a)];
  const nrm = [-Math.sin(a), Math.cos(a)];
  // Dekk hele tegneområdet uansett vinkel
  const halfDiag = Math.hypot(bw, bh) / 2;
  const extentN = Math.abs(bw * nrm[0]) / 2 + Math.abs(bh * nrm[1]) / 2;
  const n = Math.round(p.lineCount);
  const spacing = (extentN * 2) / n;
  const amp = Math.min(p.maxAmplitudeMm, spacing * 0.95);
  const whiteLimit = 0.04;

  const polylines = [];
  for (let li = 0; li < n; li++) {
    const off = -extentN + (li + 0.5) * spacing;
    const ox = cx + nrm[0] * off;
    const oy = cy + nrm[1] * off;
    let phase = 0;
    let current = null;
    let whiteRun = 0;
    // Annenhver linje går motsatt vei: kortere pen-up-reise
    const reverse = li % 2 === 1;
    const steps = Math.ceil((halfDiag * 2) / p.stepXMm);
    for (let k = 0; k <= steps; k++) {
      const s = reverse ? halfDiag - k * p.stepXMm : -halfDiag + k * p.stepXMm;
      const x = ox + dir[0] * s;
      const y = oy + dir[1] * s;
      if (x < bx - 1 || x > bx + bw + 1 || y < by - 1 || y > by + bh + 1) {
        if (current) {
          polylines.push(current);
          current = null;
        }
        continue;
      }
      const d = img.sampleDarkness(x, y);
      phase += (p.minFreq + (p.maxFreq - p.minFreq) * d) * p.stepXMm;
      const disp = wave(p.waveShape, phase) * amp * d;
      const pt = [x + nrm[0] * disp, y + nrm[1] * disp];

      if (p.penLiftOnWhite && d < whiteLimit) {
        whiteRun += p.stepXMm;
        if (current && whiteRun >= p.minSegmentMm) {
          polylines.push(current);
          current = null;
        } else if (current) {
          current.push(pt);
        }
        continue;
      }
      whiteRun = 0;
      if (!current) current = [];
      current.push(pt);
    }
    if (current) polylines.push(current);
    progress?.((li + 1) / n);
  }

  const minLen = p.minSegmentMm;
  const kept = polylines.filter((pl) => {
    let len = 0;
    for (let i = 1; i < pl.length; i++) len += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    return len >= minLen;
  });
  return [{ layerIndex: 0, color: '#000000', name: 'Bølger', polylines: kept }];
}
