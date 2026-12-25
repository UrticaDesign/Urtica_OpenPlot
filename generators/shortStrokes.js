// generators/shortStrokes.js
// Korte, overlappende streker etter tonen i bildet (Urtica 25. des., steg 5). Mange små strøk legges
// oppå hverandre, tettest der bildet er mørkt, slik en tegner bygger opp skygge med blyant eller penn.
// Retningen kan følge formene i bildet, stå i fast vinkel, krysse hverandre eller være tilfeldig.

import { sampleGrid } from '../core/edgeTrace.js';
import { TONE_PARAMS, makeTone } from '../core/toneControls.js';

export const meta = {
  id: 'shortStrokes',
  name: 'Korte overlappende streker',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'strokeCount', label: 'Antall streker', type: 'range', min: 200, max: 40000, step: 100, default: 6000 },
    { key: 'strokeLenMinMm', label: 'Strekens lengde i lyse partier (mm)', type: 'range', min: 0.5, max: 30, step: 0.1, default: 2 },
    { key: 'strokeLenMaxMm', label: 'Strekens lengde i mørke partier (mm)', type: 'range', min: 0.5, max: 40, step: 0.1, default: 6 },
    { key: 'direction', label: 'Retning', type: 'select', options: ['contour', 'gradient', 'angle', 'cross', 'random'], labels: { contour: 'Følger formene (langs konturene)', gradient: 'Fra lyst mot mørkt (på tvers av konturene)', angle: 'Fast vinkel', cross: 'Kryss: to vinkler i mørke partier', random: 'Tilfeldig' }, default: 'contour' },
    { key: 'angleDeg', label: 'Vinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { direction: ['angle', 'cross'] } },
    { key: 'angleJitterDeg', label: 'Vinkelvariasjon (°)', type: 'range', min: 0, max: 90, step: 1, default: 12 },
    { key: 'curve', label: 'Bøy strekene (0 = rette)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.15 },
    { key: 'toneCurve', label: 'Tonekurve (høyere = mer kontrast)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1.3 },
    { key: 'whiteThreshold', label: 'Ingen streker der mørkhet er under', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.06 },
    { key: 'detailMm', label: 'Detalj i retningen (fin ← → rolig; mm)', type: 'range', min: 0.5, max: 8, step: 0.1, default: 2 },
    ...TONE_PARAMS,
  ],
  presets: {
    pencil: { label: 'Blyantskisse', strokeCount: 9000, strokeLenMinMm: 2, strokeLenMaxMm: 5, direction: 'contour', angleJitterDeg: 15, curve: 0.2 },
    hatch: { label: 'Rask skravering', strokeCount: 5000, strokeLenMinMm: 3, strokeLenMaxMm: 8, direction: 'cross', angleDeg: 45, angleJitterDeg: 6, curve: 0 },
    fur: { label: 'Pels og gress', strokeCount: 12000, strokeLenMinMm: 1.5, strokeLenMaxMm: 4, direction: 'gradient', angleJitterDeg: 25, curve: 0.35 },
  },
};

export function generate({ boundsMm: b, params: p, imageSampler: img, rng, progress }) {
  progress?.(0.02);
  const tone = makeTone(p);
  const tc = p.toneCurve ?? 1.3;
  const dark = (x, y) => Math.pow(tone(img ? img.sampleDarkness(x, y) : 0.5 + 0.5 * Math.sin(x / 9) * Math.cos(y / 11)), tc);
  const cell = Math.max(0.5, p.detailMm ?? 2);
  const grid = sampleGrid(b, cell, dark);
  const { cols, rows, data } = grid;
  const at = (x, y) => {
    const i = Math.max(0, Math.min(cols - 1, Math.floor((x - b.x) / cell)));
    const j = Math.max(0, Math.min(rows - 1, Math.floor((y - b.y) / cell)));
    return data[j * cols + i];
  };
  // Gradient (retning fra lyst mot mørkt), glattet over naboruter
  const grad = (x, y) => {
    const h = cell * 1.5;
    return [at(x + h, y) - at(x - h, y), at(x, y + h) - at(x, y - h)];
  };
  const lo = Math.min(p.strokeLenMinMm, p.strokeLenMaxMm);
  const hi = Math.max(p.strokeLenMinMm, p.strokeLenMaxMm);
  const base = ((p.angleDeg ?? 45) * Math.PI) / 180;
  const jit = ((p.angleJitterDeg ?? 0) * Math.PI) / 180;
  const thr = p.whiteThreshold ?? 0.06;
  const want = Math.round(p.strokeCount);
  const out = [];
  let tries = 0;
  const maxTries = want * 40;
  while (out.length < want && tries < maxTries) {
    tries++;
    const x = b.x + rng.random() * b.w;
    const y = b.y + rng.random() * b.h;
    const d = dark(x, y);
    if (d < thr || rng.random() > d) continue;
    let a;
    if (p.direction === 'random') a = rng.random() * Math.PI;
    else if (p.direction === 'angle') a = base;
    else if (p.direction === 'cross') a = d > 0.45 && rng.bool(0.5) ? base + Math.PI / 2 : base;
    else {
      const [gx, gy] = grad(x, y);
      const g = Math.atan2(gy, gx);
      a = Math.hypot(gx, gy) < 1e-4 ? base : p.direction === 'gradient' ? g : g + Math.PI / 2;
    }
    a += rng.range(-1, 1) * jit;
    const len = (lo + (hi - lo) * d) * rng.range(0.8, 1.2);
    out.push(stroke(x, y, a, len, (p.curve ?? 0) * rng.range(-1, 1)));
    if ((out.length & 1023) === 0) progress?.(0.05 + 0.9 * (out.length / want));
  }
  progress?.(1);
  return [{ layerIndex: 0, color: '#000000', name: 'Streker', polylines: out }];
}

/** Én kort strek med midtpunkt (x, y), vinkel a og lengde len; bend bøyer den som en bue. */
function stroke(x, y, a, len, bend) {
  const c = Math.cos(a), s = Math.sin(a);
  if (Math.abs(bend) < 0.02) return [[x - (c * len) / 2, y - (s * len) / 2], [x + (c * len) / 2, y + (s * len) / 2]];
  const n = 6;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n - 0.5;
    const off = bend * len * 0.5 * (0.25 - t * t);
    pts.push([x + c * t * len - s * off, y + s * t * len + c * off]);
  }
  return pts;
}
