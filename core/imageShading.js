// core/imageShading.js
// Felles grunnlag for de frittstående skraveringsgeneratorene fra bilde (Kategori 5 #5–#8):
// kryss-skravering, konturfølgende skravering, grådige lange linjer og skribling.
// Selve teknikkene ligger i core/hatching.js (de samme som skyggepasset i Foto-til-skisse bruker).

import { crossHatch, contourFlowStrokes, scribbleStrokes, greedyLongLines, handStroke } from './hatching.js';
import { simplify, length } from './polyline.js';

/** Parameterlisten, med egne standardverdier per generator. */
export function shadingParams(d, { angles = true, strokeLength = true, follow = false } = {}) {
  const ps = [
    { key: 'toneLevels', label: 'Tonenivåer', type: 'range', min: 2, max: 8, step: 1, default: d.toneLevels ?? 4 },
    { key: 'hatchSpacingMinMm', label: 'Tettest linjeavstand (mm)', type: 'range', min: 0.25, max: 1.5, step: 0.05, default: d.hatchSpacingMinMm ?? 0.6 },
    { key: 'hatchSpacingMaxMm', label: 'Lysest linjeavstand (mm)', type: 'range', min: 1, max: 6, step: 0.1, default: d.hatchSpacingMaxMm ?? 2.5 },
  ];
  if (angles) {
    ps.push(
      { key: 'primaryAngleDeg', label: 'Hovedvinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: d.primaryAngleDeg ?? 45 },
      { key: 'secondaryAngleOffsetDeg', label: 'Vinkel neste lag (°)', type: 'range', min: 15, max: 90, step: 1, default: d.secondaryAngleOffsetDeg ?? 60 },
    );
  }
  if (strokeLength) {
    ps.push(
      { key: 'strokeLengthMinMm', label: 'Strøklengde min (mm)', type: 'range', min: 1, max: 30, step: 0.5, default: d.strokeLengthMinMm ?? 8 },
      { key: 'strokeLengthMaxMm', label: 'Strøklengde maks (mm)', type: 'range', min: 5, max: 200, step: 1, default: d.strokeLengthMaxMm ?? 60 },
    );
  }
  if (follow) ps.push({ key: 'followImageContours', label: 'Følg formene i bildet', type: 'range', min: 0, max: 1, step: 0.01, default: d.followImageContours ?? 0.85 });
  ps.push(
    { key: 'enableHighlightProtection', label: 'Beskytt høylys (helt lyse partier får ingen streker)', type: 'checkbox', default: true },
    { type: 'heading', label: 'Håndtegnet uttrykk' },
    { key: 'handJitterMm', label: 'Håndskjelving (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: d.handJitterMm ?? 0.1 },
    { key: 'wobbleAmplitudeMm', label: 'Wobble (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: d.wobbleAmplitudeMm ?? 0.15 },
    { key: 'wobbleFrequency', label: 'Wobble-frekvens', type: 'range', min: 0.02, max: 0.4, step: 0.01, default: d.wobbleFrequency ?? 0.1, showIf: (p) => p.wobbleAmplitudeMm > 0 },
    { key: 'curvatureAmount', label: 'Bue i strøkene', type: 'range', min: 0, max: 1, step: 0.01, default: d.curvatureAmount ?? 0.15 },
    { key: 'angleJitterDeg', label: 'Vinkelvariasjon (°)', type: 'range', min: 0, max: 20, step: 0.5, default: d.angleJitterDeg ?? 3 },
  );
  return ps;
}

/** Kjører én teknikk og gir ferdige, forenklede strøk. */
export function runShading(technique, { boundsMm: b, params, rng, noise, imageSampler: img, progress }) {
  const o = { primaryAngleDeg: 45, secondaryAngleOffsetDeg: 60, strokeLengthMinMm: 8, strokeLengthMaxMm: 40, followImageContours: 0.85, ...params };
  o.minDarkness = 1 / Math.max(2, o.toneLevels);
  const dark = (x, y) => {
    const d = img.sampleDarkness(x, y);
    return o.enableHighlightProtection && d < 0.1 ? 0 : d;
  };
  let strokes;
  if (technique === 'cross-hatch') strokes = crossHatch(b, dark, o, rng, noise);
  else if (technique === 'contour-flow') strokes = contourFlowStrokes(b, dark, (x, y) => img.sampleGradient(x, y), o, rng, noise, progress);
  else if (technique === 'scribble') strokes = scribbleStrokes(b, img.createInkBuffer(0.5, dark), o, rng, noise, progress);
  else strokes = greedyLongLines(b, img.createInkBuffer(0.5, dark), o, rng, progress).map((s) => handStroke(s, o, rng, noise));
  return strokes.map((s) => simplify(s, 0.05)).filter((s) => s.length >= 2 && length(s) >= 0.6);
}
