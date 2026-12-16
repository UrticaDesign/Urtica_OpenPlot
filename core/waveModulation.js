// core/waveModulation.js
// Felles motor for bølgemodulasjon langs en ledekurve (spiral, ringer, skannelinjer).
// Ledekurven gis som punkter med jevn buelengde (ds) og normaler. Bildets mørkhet styrer
// bølgens amplitude og frekvens via en fase-akkumulator (glatte overganger uten brudd).
// DOM-fri.

export function waveValue(shape, phase) {
  const t = phase / (Math.PI * 2);
  const f = t - Math.floor(t);
  switch (shape) {
    case 'triangle':
      return 1 - 4 * Math.abs(f - 0.5);
    case 'sawtooth':
      return 2 * f - 1;
    case 'square':
      return Math.max(-1, Math.min(1, Math.sin(phase) * 3));
    default:
      return Math.sin(phase);
  }
}

/** Glidende gjennomsnitt; NaN (utenfor bildet) tas ikke med og forblir NaN. */
export function smoothArray(arr, radius) {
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

/**
 * @param guide  { xs, ys, nx, ny } (Float64Array, samme lengde), jevn avstand ds mellom punktene
 * @param o      { ds, sample(x,y)->mørkhet|NaN, ampMin, ampMax, fLight, fDark (bølger/mm),
 *                 toneCurve, smoothingMm, mode: 'wave'|'dashed'|'double-pass', waveShape,
 *                 penLiftOnWhite, whiteThreshold, minSegmentMm, phase0 }
 * @returns polylinjer
 */
export function modulateGuide(guide, o) {
  const { xs, ys, nx, ny } = guide;
  const n = xs.length;
  let dark = new Float64Array(n);
  for (let k = 0; k < n; k++) dark[k] = o.sample(xs[k], ys[k]);
  dark = smoothArray(dark, Math.round((o.smoothingMm ?? 0) / 2 / o.ds));

  const curve = o.toneCurve ?? 1;
  const passes = o.mode === 'double-pass' ? 2 : 1;
  const out = [];
  for (let pass = 0; pass < passes; pass++) {
    let phase = (o.phase0 ?? 0) + pass * Math.PI;
    let current = null;
    let whiteRun = 0;
    const flush = () => {
      if (current && current.length >= 2) out.push(current);
      current = null;
    };
    for (let k = 0; k < n; k++) {
      const raw = dark[k];
      if (Number.isNaN(raw)) {
        flush();
        continue;
      }
      const d = Math.pow(Math.max(0, Math.min(1, raw)), curve);
      const freq = o.fLight + (o.fDark - o.fLight) * d;
      phase += Math.PI * 2 * freq * o.ds;
      // Andre passering i «double-pass» tegnes bare der det er mørkt nok til å trenge det
      const amp = o.ampMin + (o.ampMax - o.ampMin) * d;
      const white = raw < (o.whiteThreshold ?? 0.05) || (pass === 1 && d < 0.45);
      let on = true;
      if (o.mode === 'dashed') {
        // Streklengden vokser med mørkhet: helt mørkt = sammenhengende
        on = Math.sin(phase) > 1 - 2 * d;
      }
      const disp = o.mode === 'dashed' ? 0 : waveValue(o.waveShape, phase) * amp;
      const pt = [xs[k] + nx[k] * disp, ys[k] + ny[k] * disp];
      if (!on || ((o.penLiftOnWhite || pass === 1) && white)) {
        whiteRun += o.ds;
        if (current && (whiteRun >= (o.minSegmentMm ?? 1) || !on)) flush();
        else if (current) current.push(pt);
        continue;
      }
      whiteRun = 0;
      if (!current) current = [];
      current.push(pt);
    }
    flush();
  }
  const min = o.minSegmentMm ?? 0;
  return out.filter((pl) => {
    let len = 0;
    for (let i = 1; i < pl.length; i++) len += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    return len >= Math.min(min, 0.6) && len > 0;
  });
}
