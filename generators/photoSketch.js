// generators/photoSketch.js
// Foto-til-skisse (Multi-pass Kunstnerskisse). Bygges ett pass om gangen:
//   Pass 1 – Konturpass (FERDIG): kanter (DoG/Sobel/Canny) sporet til polylinjer,
//            med arkitekt-overshoot, naturlige brudd, flere strøk og håndtegnet wobble.
//   Pass 2 – Skyggepass (kommer): kryss-skravering, konturfølgende strøk, skribling.
//   Pass 3 – Detalj- og fokuspass (kommer): aksenter og uttoning rundt et fokuspunkt.

import { sampleGrid, detectEdgeLines } from '../core/edgeTrace.js';
import { chaikin, simplify, resample, length, isClosed, endTangent } from '../core/polyline.js';

const PRESETS = {
  'portrait-pencil': {
    edgeMethod: 'dog', edgeSensitivity: 0.55, edgeDetailBlurPx: 1.2, traceResolutionMm: 0.35,
    outlinePasses: 2, outlineOvershootMm: 1.2, outlineGapProb: 0.12, minOutlineLengthMm: 2.5,
    simplifyToleranceMm: 0.12, handJitterMm: 0.35, wobbleAmplitudeMm: 0.25, wobbleFrequency: 0.12,
  },
  'architectural-ink': {
    edgeMethod: 'canny', edgeSensitivity: 0.5, edgeDetailBlurPx: 1.0, traceResolutionMm: 0.3,
    outlinePasses: 1, outlineOvershootMm: 3, outlineGapProb: 0, minOutlineLengthMm: 4,
    simplifyToleranceMm: 0.35, handJitterMm: 0, wobbleAmplitudeMm: 0, wobbleFrequency: 0.1,
  },
  'loose-charcoal': {
    edgeMethod: 'dog', edgeSensitivity: 0.45, edgeDetailBlurPx: 2.2, traceResolutionMm: 0.5,
    outlinePasses: 3, outlineOvershootMm: 2, outlineGapProb: 0.25, minOutlineLengthMm: 3,
    simplifyToleranceMm: 0.2, handJitterMm: 0.9, wobbleAmplitudeMm: 0.7, wobbleFrequency: 0.08,
  },
  'technical-pen': {
    edgeMethod: 'canny', edgeSensitivity: 0.6, edgeDetailBlurPx: 0.8, traceResolutionMm: 0.25,
    outlinePasses: 1, outlineOvershootMm: 0, outlineGapProb: 0, minOutlineLengthMm: 1.5,
    simplifyToleranceMm: 0.08, handJitterMm: 0, wobbleAmplitudeMm: 0, wobbleFrequency: 0.1,
  },
  'comic-ink': {
    edgeMethod: 'dog', edgeSensitivity: 0.7, edgeDetailBlurPx: 1.5, traceResolutionMm: 0.3,
    outlinePasses: 1, outlineOvershootMm: 0.5, outlineGapProb: 0.04, minOutlineLengthMm: 2,
    simplifyToleranceMm: 0.15, handJitterMm: 0.1, wobbleAmplitudeMm: 0.15, wobbleFrequency: 0.1,
  },
};

const PRESET_LABELS = {
  'portrait-pencil': 'Portrett, blyant',
  'architectural-ink': 'Arkitekt, tusj',
  'loose-charcoal': 'Løs kull',
  'technical-pen': 'Teknisk penn',
  'comic-ink': 'Tegneserie-tusj',
};

const base = PRESETS['portrait-pencil'];

export const meta = {
  id: 'photoSketch',
  name: 'Foto-til-skisse',
  category: 'Bilde til plotter',
  usesImage: true,
  presets: PRESETS,
  params: [
    { key: 'sketchPreset', label: 'Stil', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'portrait-pencil', preset: true },
    { key: 'enableOutlinePass', label: 'Konturpass', type: 'checkbox', default: true },

    { type: 'heading', label: 'Konturpass' },
    { key: 'edgeMethod', label: 'Kantmetode', type: 'select', options: ['dog', 'canny', 'sobel'], labels: { dog: 'DoG (tegnede linjer)', canny: 'Canny (rene kanter)', sobel: 'Sobel' }, default: base.edgeMethod },
    { key: 'edgeSensitivity', label: 'Følsomhet', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: base.edgeSensitivity },
    { key: 'edgeDetailBlurPx', label: 'Detaljnivå (blur, høyere = færre detaljer)', type: 'range', min: 0.5, max: 4, step: 0.05, default: base.edgeDetailBlurPx },
    { key: 'traceResolutionMm', label: 'Sporingsoppløsning (mm)', type: 'range', min: 0.2, max: 1, step: 0.01, default: base.traceResolutionMm },
    { key: 'outlinePasses', label: 'Antall strøk per linje', type: 'range', min: 1, max: 3, step: 1, default: base.outlinePasses },
    { key: 'outlineOvershootMm', label: 'Overshoot (mm)', type: 'range', min: 0, max: 5, step: 0.1, default: base.outlineOvershootMm },
    { key: 'outlineGapProb', label: 'Brudd i linjene', type: 'range', min: 0, max: 0.4, step: 0.01, default: base.outlineGapProb },
    { key: 'minOutlineLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 1, max: 15, step: 0.1, default: base.minOutlineLengthMm },
    { key: 'simplifyToleranceMm', label: 'Forenkling (mm)', type: 'range', min: 0.05, max: 1.5, step: 0.01, default: base.simplifyToleranceMm },

    { type: 'heading', label: 'Håndtegnet uttrykk' },
    { key: 'handJitterMm', label: 'Håndskjelving (mm)', type: 'range', min: 0, max: 2.5, step: 0.05, default: base.handJitterMm },
    { key: 'wobbleAmplitudeMm', label: 'Wobble (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: base.wobbleAmplitudeMm },
    { key: 'wobbleFrequency', label: 'Wobble-frekvens', type: 'range', min: 0.02, max: 0.4, step: 0.01, default: base.wobbleFrequency },
  ],
};

/** Ett håndtegnet strøk av en kontur. */
function drawStroke(src, p, rng, noise, passIndex) {
  const closed = isClosed(src, 1e-3);
  let pts = resample(src, 0.5);
  if (pts.length < 2) return [];

  // Overshoot: forleng åpne linjer litt forbi endepunktene, som en arkitekt-skisse
  if (!closed && p.outlineOvershootMm > 0) {
    const t0 = endTangent(pts, false);
    const t1 = endTangent(pts, true);
    const e0 = p.outlineOvershootMm * rng.range(0.3, 1);
    const e1 = p.outlineOvershootMm * rng.range(0.3, 1);
    const a = pts[0];
    const b = pts[pts.length - 1];
    pts = [[a[0] + t0[0] * e0, a[1] + t0[1] * e0], ...pts, [b[0] + t1[0] * e1, b[1] + t1[1] * e1]];
    pts = resample(pts, 0.5);
  }

  // Skjelving (hele strøket forskyves litt) + wobble langs normalen
  const jit = p.handJitterMm * (passIndex === 0 ? 0.35 : 1);
  const ox = rng.range(-1, 1) * jit;
  const oy = rng.range(-1, 1) * jit;
  const nOff = rng.range(0, 1000);
  let s = 0;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(next[1] - prev[1]);
    let ny = next[0] - prev[0];
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    const w = p.wobbleAmplitudeMm > 0 ? noise.simplex2(s * p.wobbleFrequency, nOff) * p.wobbleAmplitudeMm : 0;
    out.push([pts[i][0] + ox + nx * w, pts[i][1] + oy + ny * w]);
  }
  if (closed && passIndex === 0 && p.handJitterMm === 0 && p.wobbleAmplitudeMm === 0) out[out.length - 1] = out[0].slice();

  // Naturlige brudd: små hull i lengre linjer
  const pieces = [];
  if (p.outlineGapProb > 0) {
    let cur = [out[0]];
    let dist = 0;
    let gapLeft = 0;
    for (let i = 1; i < out.length; i++) {
      const d = Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
      dist += d;
      if (gapLeft > 0) {
        gapLeft -= d;
        if (gapLeft <= 0) cur = [out[i]];
        continue;
      }
      cur.push(out[i]);
      // Sannsynlighet per 10 mm linje
      if (dist > 3 && rng.random() < (p.outlineGapProb * d) / 10) {
        pieces.push(cur);
        cur = [];
        gapLeft = rng.range(0.8, 2.5);
        dist = 0;
      }
    }
    if (cur.length >= 2) pieces.push(cur);
  } else {
    pieces.push(out);
  }
  return pieces;
}

export function generate({ boundsMm, params: p, rng, noise, imageSampler: img, progress }) {
  const layers = [];

  if (p.enableOutlinePass) {
    progress?.(0.05);
    const grid = sampleGrid(boundsMm, p.traceResolutionMm, (x, y) => img.sampleBrightness(x, y));
    progress?.(0.25);
    let lines = detectEdgeLines(grid, {
      method: p.edgeMethod,
      sensitivity: p.edgeSensitivity,
      blurCells: p.edgeDetailBlurPx,
    });
    progress?.(0.6);

    // Rydd trappetrinn fra rutenettet, forenkle og fjern småbiter
    lines = lines
      .map((pl) => simplify(chaikin(pl, 2), Math.min(p.simplifyToleranceMm, p.traceResolutionMm * 0.5)))
      .filter((pl) => pl.length >= 2 && length(pl) >= p.minOutlineLengthMm);

    const strokes = [];
    for (let li = 0; li < lines.length; li++) {
      for (let k = 0; k < p.outlinePasses; k++) {
        for (const piece of drawStroke(lines[li], p, rng, noise, k)) {
          const simp = simplify(piece, p.simplifyToleranceMm * (p.wobbleAmplitudeMm > 0 ? 0.4 : 1));
          if (simp.length >= 2 && length(simp) >= 0.6) strokes.push(simp);
        }
      }
      if ((li & 63) === 0) progress?.(0.6 + (0.4 * li) / lines.length);
    }
    layers.push({ layerIndex: 0, color: '#000000', name: 'Kontur', polylines: strokes });
  }

  progress?.(1);
  return layers;
}
