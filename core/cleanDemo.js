// core/cleanDemo.js
// Testbilder til rensing av foto, regnet ut av programmet: et trykt bilde med raster på gulnet papir, et bilde bak glass
// og et falmet foto. truth er bildet slik det skal bli. DOM-fri.

import { createRng } from './prng.js';

export const CLEAN_DEMOS = { none: 'Testbilde av en trykt side', print: 'Testbilde av en trykt side', glass: 'Testbilde bak glass med gjenskinn', faded: 'Testbilde av et falmet foto' };

const TAU = Math.PI * 2;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const soft = (d, s) => Math.max(0, Math.min(1, 0.5 - d / s));

/** Motivet: en krukke med mønster foran en mørk vegg. u, v fra 0 til 1. Gir [r, g, b] fra 0 til 1. */
function scene(u, v, margin) {
  if (margin && (u < 0.09 || u > 0.91 || v < 0.08 || v > 0.84)) {
    // Papiret rundt bildet, med noen linjer under som ligner bildetekst
    const line = v > 0.875 && v < 0.96 && (v * 40) % 1 < 0.32 && u > 0.12 && u < 0.88 - 0.3 * (v > 0.94) && Math.sin(u * 310) > -0.75;
    return line ? [0.12, 0.12, 0.13] : [1, 1, 1];
  }
  const y = (v - 0.46) / 0.31;
  let c = mix([0.2, 0.27, 0.34], [0.42, 0.46, 0.46], v);
  if (v > 0.7) c = [0.5, 0.36, 0.24];
  const wide = y < -0.72 ? 0.36 + 0.1 * Math.max(0, -y - 0.82) * 5 : 0.36 + 0.42 * Math.sin(Math.min(1, (y + 0.72) / 1.6) * 2.75) ** 0.9;
  const x = (u - 0.5) / 0.36;
  const d = Math.max(Math.abs(x) - (Number.isFinite(wide) ? wide : 0.36), Math.abs(y) - 0.95);
  const t = x / Math.max(0.1, wide);
  if (d < 0.02) {
    const round = Math.sqrt(Math.max(0, 1 - Math.min(1, t * t)));
    const light = 0.35 + 0.65 * Math.max(0, 0.75 * round - 0.4 * t);
    const a = Math.asin(Math.max(-1, Math.min(1, t)));
    const band = Math.min(Math.abs(y + 0.3) - 0.035, Math.abs(y - 0.42) - 0.035);
    const wave = Math.abs(y - 0.06 - 0.16 * Math.sin(a * 6)) - 0.05;
    const paint = Math.max(soft(band, 0.02), soft(wave, 0.02));
    c = mix(c, mix([0.86, 0.6, 0.4], [0.2, 0.16, 0.24], paint).map((q) => q * light), soft(d, 0.02));
  }
  return c;
}

export function cleanDemo(kind = 'print', W = 720, H = 880) {
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  const truth = new Uint8ClampedArray(W * H * 4).fill(255);
  const rng = createRng(4);
  const printed = kind === 'print' || kind === 'none';
  const period = 5;
  // Raster: blekket ligger i punkter, tettere der bildet er mørkt. Hver farge har sin egen vinkel, som i trykk.
  const screen = (x, y, deg) => { const a = (deg * TAU) / 360; const [p, q] = [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)]; return 0.5 + 0.25 * (Math.cos((p * TAU) / period) + Math.cos((q * TAU) / period)); };
  const spots = [[0.3, 0.3, 0.075, 0.11], [0.63, 0.56, 0.06, 0.05]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const [u, v] = [(x + 0.5) / W, (y + 0.5) / H];
    const c = scene(u, v, printed);
    let s = c;
    if (printed) {
      const paper = [0.93, 0.87, 0.74].map((q) => q * (1 - 0.32 * Math.exp(-u * 9)));
      s = c.map((q, k) => paper[k] * (1 - 0.88 * Math.max(0, Math.min(1, (1 - q - screen(x, y, [15, 75, 45][k])) * 3.2 + 0.5))));
    } else if (kind === 'glass') {
      s = c.map((q) => 0.13 + 0.8 * q);
      for (const [a, b, ru, rv] of spots) { const g = Math.max(0, Math.min(1, (1.25 - Math.hypot((u - a) / ru, (v - b) / rv)) * 3)); s = mix(s, [1, 1, 1], g); }
    } else s = mix([0.62, 0.57, 0.5], [0.86, 0.82, 0.74], 0).map((q, k) => q + 0.27 * (c[k] - 0.45));
    for (let k = 0; k < 3; k++) {
      data[i + k] = 255 * s[k] + rng.range(-3, 3);
      truth[i + k] = 255 * c[k];
    }
  }
  return { data, width: W, height: H, truth: { data: truth, period, spots } };
}
