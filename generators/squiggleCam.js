// generators/squiggleCam.js
// SquiggleCam (bølgelinjer): parallelle skannelinjer der mørke områder gir
// høyere frekvens og større amplitude. Fase-akkumulator gir glatte overganger.
//
// Frekvens oppgis i bølger per cm. Amplituden begrenses av linjeavstanden
// (linjefyll), slik at nabolinjer ikke kolliderer med mindre man vil det.

export const meta = {
  id: 'squiggleCam',
  name: 'Bølgelinjer (etter SquiggleCam)',
  category: 'Bilde til plotter',
  usesImage: true,
  seedless: true,
  params: [
    { key: 'lineCount', label: 'Antall linjer', type: 'range', min: 20, max: 200, step: 1, default: 70 },
    { key: 'lineAngleDeg', label: 'Linjevinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 0 },
    { key: 'modulation', label: 'Modulering', type: 'select', options: ['both', 'amplitude', 'frequency'], labels: { both: 'Amplitude + frekvens', amplitude: 'Bare amplitude', frequency: 'Bare frekvens' }, default: 'both' },
    { key: 'minFreq', label: 'Frekvens lyst (bølger/cm)', type: 'range', min: 0, max: 5, step: 0.1, default: 1 },
    { key: 'maxFreq', label: 'Frekvens mørkt (bølger/cm)', type: 'range', min: 1, max: 15, step: 0.1, default: 6 },
    { key: 'maxAmplitudeMm', label: 'Maks amplitude (mm)', type: 'range', min: 0.5, max: 8, step: 0.05, default: 2.5 },
    { key: 'minAmplitudeMm', label: 'Min. amplitude (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: 0 },
    { key: 'lineFill', label: 'Linjefyll (1 = rører naboen)', type: 'range', min: 0.3, max: 1.5, step: 0.01, default: 0.85 },
    { key: 'toneCurve', label: 'Tonekurve', type: 'range', min: 0.3, max: 3, step: 0.01, default: 1 },
    { key: 'smoothingMm', label: 'Utjevning langs linjen (mm)', type: 'range', min: 0, max: 6, step: 0.1, default: 1.2 },
    { key: 'waveShape', label: 'Bølgeform', type: 'select', options: ['sine', 'triangle', 'sawtooth', 'square'], labels: { sine: 'Sinus', triangle: 'Trekant', sawtooth: 'Sagtann', square: 'Firkant (myk)' }, default: 'sine' },
    { key: 'stepXMm', label: 'Maks steglengde (mm)', type: 'range', min: 0.1, max: 2, step: 0.05, default: 0.25 },
    { key: 'penLiftOnWhite', label: 'Løft pennen på hvitt', type: 'checkbox', default: true },
    { key: 'whiteThreshold', label: 'Hvitt under (mørkhet)', type: 'range', min: 0, max: 0.3, step: 0.005, default: 0.05 },
    { key: 'minSegmentMm', label: 'Min. segment (mm)', type: 'range', min: 0.5, max: 3, step: 0.05, default: 1 },
    { key: 'alternateDirection', label: 'Annenhver linje motsatt vei', type: 'checkbox', default: true },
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
    case 'square': {
      // Myk firkant: pennen får tid til å snu
      const v = Math.sin(phase) * 3;
      return Math.max(-1, Math.min(1, v));
    }
    case 'sine':
    default:
      return Math.sin(phase);
  }
}

/** Glidende gjennomsnitt over et vindu på `radius` prøver. NaN (utenfor) tas ikke med. */
function smoothArray(arr, radius) {
  if (radius < 1) return arr;
  const out = new Float64Array(arr.length);
  let sum = 0;
  let cnt = 0;
  const add = (v, s) => {
    if (!Number.isNaN(v)) {
      sum += s * v;
      cnt += s;
    }
  };
  for (let i = 0; i < Math.min(arr.length, radius + 1); i++) add(arr[i], 1);
  for (let i = 0; i < arr.length; i++) {
    out[i] = Number.isNaN(arr[i]) ? NaN : cnt > 0 ? sum / cnt : 0;
    if (i + radius + 1 < arr.length) add(arr[i + radius + 1], 1);
    if (i - radius >= 0) add(arr[i - radius], -1);
  }
  return out;
}

export function generate({ boundsMm, params: p, imageSampler: img, progress }) {
  const { x: bx, y: by, w: bw, h: bh } = boundsMm;
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const a = (p.lineAngleDeg * Math.PI) / 180;
  const dir = [Math.cos(a), Math.sin(a)];
  const nrm = [-Math.sin(a), Math.cos(a)];
  const halfLen = Math.abs(bw * dir[0]) / 2 + Math.abs(bh * dir[1]) / 2;
  const extentN = Math.abs(bw * nrm[0]) / 2 + Math.abs(bh * nrm[1]) / 2;
  const n = Math.round(p.lineCount);
  const spacing = (extentN * 2) / n;

  // Amplitude: begrenset av linjeavstand × linjefyll (fyll 1 = toppene møter naboens bunner)
  const ampMax = Math.min(p.maxAmplitudeMm, (spacing / 2) * p.lineFill);
  const ampMin = Math.min(p.minAmplitudeMm, ampMax);
  const fLight = Math.min(p.minFreq, p.maxFreq) / 10; // bølger per mm
  const fDark = Math.max(p.minFreq, p.maxFreq) / 10;
  // Minst 14 punkter per bølge i de mørkeste partiene, så kurvene blir runde
  const ds = Math.min(p.stepXMm, 1 / (Math.max(fDark, 0.01) * 14));
  const steps = Math.max(2, Math.ceil((halfLen * 2) / ds));
  const smoothRadius = Math.round(p.smoothingMm / 2 / ds);
  const curve = p.toneCurve;
  const mod = p.modulation;

  const polylines = [];
  for (let li = 0; li < n; li++) {
    const off = -extentN + (li + 0.5) * spacing;
    const ox = cx + nrm[0] * off;
    const oy = cy + nrm[1] * off;
    const reverse = p.alternateDirection && li % 2 === 1;

    // 1) Sample mørkhet langs linjen
    const xs = new Float64Array(steps + 1);
    const ys = new Float64Array(steps + 1);
    let dark = new Float64Array(steps + 1);
    for (let k = 0; k <= steps; k++) {
      const s = reverse ? halfLen - k * ds : -halfLen + k * ds;
      const x = ox + dir[0] * s;
      const y = oy + dir[1] * s;
      xs[k] = x;
      ys[k] = y;
      const insideB = x >= bx - 0.5 && x <= bx + bw + 0.5 && y >= by - 0.5 && y <= by + bh + 0.5;
      dark[k] = insideB ? img.sampleDarkness(x, y) : NaN;
    }
    // 2) Jevn ut langs linjen (fjerner flimmer fra bildestøy)
    dark = smoothArray(dark, smoothRadius);

    // 3) Bygg bølgen
    let phase = 0;
    let current = null;
    let whiteRun = 0;
    for (let k = 0; k <= steps; k++) {
      const raw = dark[k];
      if (Number.isNaN(raw)) {
        if (current) polylines.push(current);
        current = null;
        continue;
      }
      const d = Math.pow(Math.max(0, Math.min(1, raw)), curve);
      const freq = mod === 'amplitude' ? (fLight + fDark) / 2 : fLight + (fDark - fLight) * d;
      phase += Math.PI * 2 * freq * ds;
      const amp = mod === 'frequency' ? (raw > p.whiteThreshold ? ampMax : ampMin) : ampMin + (ampMax - ampMin) * d;
      const disp = wave(p.waveShape, phase) * amp;
      const pt = [xs[k] + nrm[0] * disp, ys[k] + nrm[1] * disp];

      if (p.penLiftOnWhite && raw < p.whiteThreshold) {
        whiteRun += ds;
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

  const kept = polylines.filter((pl) => {
    let len = 0;
    for (let i = 1; i < pl.length; i++) len += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    return len >= p.minSegmentMm;
  });
  return [{ layerIndex: 0, color: '#000000', name: 'Bølger', polylines: kept }];
}
