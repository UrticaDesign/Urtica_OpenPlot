// generators/photoSketch.js
// Foto-til-skisse (Multi-pass Kunstnerskisse). Bygges ett pass om gangen:
//   Pass 1 – Konturpass (FERDIG): kanter (DoG/Sobel/Canny) sporet til polylinjer,
//            med arkitekt-overshoot, naturlige brudd, flere strøk og håndtegnet wobble.
//   Pass 2 – Skyggepass (FERDIG): kryss-skravering, konturfølgende strøk, skribling,
//            grådige lange linjer eller blandet, i toneLevels nivåer.
//   Pass 3 – Detalj- og fokuspass (FERDIG): ekstra fine detaljer rundt et fokuspunkt, og strøkene
//            tones ut (brytes opp og tynnes) mot kantene, slik en kunstner lar en skisse «løses opp».

import { sampleGrid, detectEdgeLines } from '../core/edgeTrace.js';
import { chaikin, simplify, resample, length, isClosed, endTangent } from '../core/polyline.js';
import { crossHatch, contourFlowStrokes, scribbleStrokes, greedyLongLines, hatchRegion, handStroke } from '../core/hatching.js';

const PRESETS = {
  'portrait-pencil': {
    enableDetailPass: true, focusCenterX: 0.5, focusCenterY: 0.38, focusRadiusRatio: 0.45, vignetteFade: 0.55, detailBoost: 0.5,
    edgeMethod: 'dog', edgeSensitivity: 0.55, edgeDetailBlurPx: 1.2, traceResolutionMm: 0.35,
    outlinePasses: 2, outlineOvershootMm: 1.2, outlineGapProb: 0.12, minOutlineLengthMm: 2.5,
    simplifyToleranceMm: 0.12, handJitterMm: 0.35, wobbleAmplitudeMm: 0.25, wobbleFrequency: 0.12,
    shadingStyle: 'contour-flow', toneLevels: 4, hatchSpacingMinMm: 0.7, hatchSpacingMaxMm: 3, primaryAngleDeg: 45, secondaryAngleOffsetDeg: 60, strokeLengthMinMm: 5, strokeLengthMaxMm: 25, followImageContours: 0.7, darknessMultiPass: 1, angleJitterDeg: 4, curvatureAmount: 0.25,
  },
  'architectural-ink': {
    enableDetailPass: false, focusCenterX: 0.5, focusCenterY: 0.5, focusRadiusRatio: 0.6, vignetteFade: 0.3, detailBoost: 0.3,
    edgeMethod: 'canny', edgeSensitivity: 0.5, edgeDetailBlurPx: 1.0, traceResolutionMm: 0.3,
    outlinePasses: 1, outlineOvershootMm: 3, outlineGapProb: 0, minOutlineLengthMm: 4,
    simplifyToleranceMm: 0.35, handJitterMm: 0, wobbleAmplitudeMm: 0, wobbleFrequency: 0.1,
    shadingStyle: 'cross-hatch', toneLevels: 4, hatchSpacingMinMm: 0.6, hatchSpacingMaxMm: 2.5, primaryAngleDeg: 45, secondaryAngleOffsetDeg: 90, strokeLengthMinMm: 12, strokeLengthMaxMm: 70, followImageContours: 0, darknessMultiPass: 1, angleJitterDeg: 0, curvatureAmount: 0,
  },
  'loose-charcoal': {
    enableDetailPass: true, focusCenterX: 0.5, focusCenterY: 0.45, focusRadiusRatio: 0.4, vignetteFade: 0.75, detailBoost: 0.2,
    edgeMethod: 'dog', edgeSensitivity: 0.45, edgeDetailBlurPx: 2.2, traceResolutionMm: 0.5,
    outlinePasses: 3, outlineOvershootMm: 2, outlineGapProb: 0.25, minOutlineLengthMm: 3,
    simplifyToleranceMm: 0.2, handJitterMm: 0.9, wobbleAmplitudeMm: 0.7, wobbleFrequency: 0.08,
    shadingStyle: 'scribble', toneLevels: 3, hatchSpacingMinMm: 0.9, hatchSpacingMaxMm: 4, primaryAngleDeg: 30, secondaryAngleOffsetDeg: 70, strokeLengthMinMm: 8, strokeLengthMaxMm: 30, followImageContours: 0.4, darknessMultiPass: 1, angleJitterDeg: 10, curvatureAmount: 0.5,
  },
  'technical-pen': {
    enableDetailPass: false, focusCenterX: 0.5, focusCenterY: 0.5, focusRadiusRatio: 0.6, vignetteFade: 0.2, detailBoost: 0.5,
    edgeMethod: 'canny', edgeSensitivity: 0.6, edgeDetailBlurPx: 0.8, traceResolutionMm: 0.25,
    outlinePasses: 1, outlineOvershootMm: 0, outlineGapProb: 0, minOutlineLengthMm: 1.5,
    simplifyToleranceMm: 0.08, handJitterMm: 0, wobbleAmplitudeMm: 0, wobbleFrequency: 0.1,
    shadingStyle: 'cross-hatch', toneLevels: 5, hatchSpacingMinMm: 0.45, hatchSpacingMaxMm: 2, primaryAngleDeg: 45, secondaryAngleOffsetDeg: 45, strokeLengthMinMm: 15, strokeLengthMaxMm: 80, followImageContours: 0, darknessMultiPass: 1, angleJitterDeg: 0, curvatureAmount: 0,
  },
  'comic-ink': {
    enableDetailPass: false, focusCenterX: 0.5, focusCenterY: 0.45, focusRadiusRatio: 0.5, vignetteFade: 0.4, detailBoost: 0.4,
    edgeMethod: 'dog', edgeSensitivity: 0.7, edgeDetailBlurPx: 1.5, traceResolutionMm: 0.3,
    outlinePasses: 1, outlineOvershootMm: 0.5, outlineGapProb: 0.04, minOutlineLengthMm: 2,
    simplifyToleranceMm: 0.15, handJitterMm: 0.1, wobbleAmplitudeMm: 0.15, wobbleFrequency: 0.1,
    shadingStyle: 'mixed', toneLevels: 3, hatchSpacingMinMm: 0.5, hatchSpacingMaxMm: 2, primaryAngleDeg: 30, secondaryAngleOffsetDeg: 90, strokeLengthMinMm: 4, strokeLengthMaxMm: 18, followImageContours: 0.8, darknessMultiPass: 2, angleJitterDeg: 3, curvatureAmount: 0.15,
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
    { key: 'enableShadingPass', label: 'Skyggepass', type: 'checkbox', default: true },
    { key: 'separateOutlineAndShadingLayers', label: 'Kontur og skygge på hvert sitt lag', type: 'checkbox', default: true, showIf: { enableOutlinePass: true, enableShadingPass: true } },

    { type: 'heading', label: 'Konturpass' },
    { key: 'edgeMethod', label: 'Kantmetode', type: 'select', options: ['dog', 'canny', 'sobel'], labels: { dog: 'DoG (tegnede linjer)', canny: 'Canny (rene kanter)', sobel: 'Sobel' }, default: base.edgeMethod, showIf: { enableOutlinePass: true } },
    { key: 'edgeSensitivity', label: 'Følsomhet', type: 'range', min: 0.05, max: 1, step: 0.01, default: base.edgeSensitivity, showIf: { enableOutlinePass: true } },
    { key: 'edgeDetailBlurPx', label: 'Detaljnivå (færre ← → flere detaljer)', reverse: true, type: 'range', min: 0.5, max: 10, step: 0.05, default: base.edgeDetailBlurPx, showIf: { enableOutlinePass: true } },
    { key: 'traceResolutionMm', label: 'Sporingsoppløsning (mm)', type: 'range', min: 0.2, max: 1, step: 0.01, default: base.traceResolutionMm, showIf: { enableOutlinePass: true } },
    { key: 'outlinePasses', label: 'Antall strøk per linje', type: 'range', min: 1, max: 3, step: 1, default: base.outlinePasses, showIf: { enableOutlinePass: true } },
    { key: 'outlineOvershootMm', label: 'Overshoot (mm)', type: 'range', min: 0, max: 5, step: 0.1, default: base.outlineOvershootMm, showIf: { enableOutlinePass: true } },
    { key: 'outlineGapProb', label: 'Brudd i linjene', type: 'range', min: 0, max: 0.4, step: 0.01, default: base.outlineGapProb, showIf: { enableOutlinePass: true } },
    { key: 'minOutlineLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 1, max: 15, step: 0.1, default: base.minOutlineLengthMm, showIf: { enableOutlinePass: true } },
    { key: 'simplifyToleranceMm', label: 'Forenkling (mm)', type: 'range', min: 0.05, max: 1.5, step: 0.01, default: base.simplifyToleranceMm, showIf: { enableOutlinePass: true } },

    { type: 'heading', label: 'Skyggepass' },
    { key: 'shadingStyle', label: 'Skyggestil', type: 'select', options: ['contour-flow', 'cross-hatch', 'scribble', 'greedy-long-line', 'mixed'], labels: { 'contour-flow': 'Konturfølgende strøk', 'cross-hatch': 'Kryss-skravering', scribble: 'Skribling', 'greedy-long-line': 'Lange linjer (subtraktiv)', mixed: 'Blandet' }, default: base.shadingStyle, showIf: { enableShadingPass: true } },
    { key: 'toneLevels', label: 'Tonenivåer', type: 'range', min: 2, max: 7, step: 1, default: base.toneLevels, showIf: { enableShadingPass: true } },
    { key: 'hatchSpacingMinMm', label: 'Tettest linjeavstand (mm)', type: 'range', min: 0.3, max: 1.5, step: 0.05, default: base.hatchSpacingMinMm, showIf: { enableShadingPass: true } },
    { key: 'hatchSpacingMaxMm', label: 'Lysest linjeavstand (mm)', type: 'range', min: 1.5, max: 6, step: 0.1, default: base.hatchSpacingMaxMm, showIf: { enableShadingPass: true } },
    { key: 'primaryAngleDeg', label: 'Hovedvinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: base.primaryAngleDeg, showIf: { enableShadingPass: true } },
    { key: 'secondaryAngleOffsetDeg', label: 'Vinkel neste lag (°)', type: 'range', min: 15, max: 90, step: 1, default: base.secondaryAngleOffsetDeg, showIf: { enableShadingPass: true } },
    { key: 'strokeLengthMinMm', label: 'Strøklengde min (mm)', type: 'range', min: 2, max: 15, step: 0.5, default: base.strokeLengthMinMm, showIf: { enableShadingPass: true } },
    { key: 'strokeLengthMaxMm', label: 'Strøklengde maks (mm)', type: 'range', min: 10, max: 80, step: 1, default: base.strokeLengthMaxMm, showIf: { enableShadingPass: true } },
    { key: 'followImageContours', label: 'Følg formene i bildet', type: 'range', min: 0, max: 1, step: 0.01, default: base.followImageContours, showIf: { enableShadingPass: true } },
    { key: 'darknessMultiPass', label: 'Ekstra lag i mørkeste partier', type: 'range', min: 1, max: 3, step: 1, default: base.darknessMultiPass, showIf: { enableShadingPass: true } },
    { key: 'enableHighlightProtection', label: 'Beskytt høylys', type: 'checkbox', default: true, showIf: { enableShadingPass: true } },

    { type: 'heading', label: 'Detalj- og fokuspass' },
    { key: 'enableDetailPass', label: 'Fokus og uttoning', type: 'checkbox', default: base.enableDetailPass },
    { key: 'focusCenterX', label: 'Fokuspunkt vannrett (0 = venstre, 1 = høyre)', type: 'range', min: 0, max: 1, step: 0.01, default: base.focusCenterX, showIf: { enableDetailPass: true } },
    { key: 'focusCenterY', label: 'Fokuspunkt loddrett (0 = topp, 1 = bunn)', type: 'range', min: 0, max: 1, step: 0.01, default: base.focusCenterY, showIf: { enableDetailPass: true } },
    { key: 'focusRadiusRatio', label: 'Fokusområdets størrelse', type: 'range', min: 0.05, max: 1.5, step: 0.01, default: base.focusRadiusRatio, showIf: { enableDetailPass: true } },
    { key: 'vignetteFade', label: 'Uttoning utenfor fokus', type: 'range', min: 0, max: 1, step: 0.01, default: base.vignetteFade, showIf: { enableDetailPass: true } },
    { key: 'detailBoost', label: 'Ekstra detaljer i fokus', type: 'range', min: 0, max: 1, step: 0.01, default: base.detailBoost, showIf: { enableDetailPass: true } },

    { type: 'heading', label: 'Håndtegnet uttrykk' },
    { key: 'handJitterMm', label: 'Håndskjelving (mm)', type: 'range', min: 0, max: 2.5, step: 0.05, default: base.handJitterMm },
    { key: 'wobbleAmplitudeMm', label: 'Wobble (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: base.wobbleAmplitudeMm },
    { key: 'wobbleFrequency', label: 'Wobble-frekvens', type: 'range', min: 0.02, max: 0.4, step: 0.01, default: base.wobbleFrequency, showIf: (p) => p.wobbleAmplitudeMm > 0 },
    { key: 'curvatureAmount', label: 'Bue i strøkene', type: 'range', min: 0, max: 1, step: 0.01, default: base.curvatureAmount },
    { key: 'angleJitterDeg', label: 'Vinkelvariasjon (°)', type: 'range', min: 0, max: 20, step: 0.5, default: base.angleJitterDeg },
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

function shadingPass(boundsMm, p, rng, noise, img, progress) {
  const protect = p.enableHighlightProtection;
  const dark = (x, y) => {
    const d = img.sampleDarkness(x, y);
    return protect && d < 0.12 ? 0 : d;
  };
  const o = {
    ...p,
    // Håndpreget i skyggene er mildere enn i konturene
    wobbleAmplitudeMm: p.wobbleAmplitudeMm * 0.5,
    handJitterMm: p.handJitterMm * 0.3,
    minDarkness: 1 / Math.max(2, p.toneLevels),
  };
  let strokes = [];
  const gradient = (x, y) => img.sampleGradient(x, y);
  switch (p.shadingStyle) {
    case 'cross-hatch':
      strokes = crossHatch(boundsMm, dark, o, rng, noise);
      break;
    case 'scribble': {
      const ink = img.createInkBuffer(0.5, dark);
      strokes = scribbleStrokes(boundsMm, ink, o, rng, noise, progress);
      break;
    }
    case 'greedy-long-line': {
      const ink = img.createInkBuffer(0.5, dark);
      strokes = greedyLongLines(boundsMm, ink, o, rng, progress).map((s) => handStroke(s, o, rng, noise));
      break;
    }
    case 'mixed': {
      strokes = contourFlowStrokes(boundsMm, dark, gradient, o, rng, noise, progress);
      // Kryss-skravering bare i de mørkeste tonene
      const levels = Math.max(2, Math.round(p.toneLevels));
      const t = (levels - 1) / levels;
      const angle = ((p.primaryAngleDeg + p.secondaryAngleOffsetDeg) * Math.PI) / 180;
      for (const run of hatchRegion(boundsMm, angle, p.hatchSpacingMinMm * 1.3, (x, y) => dark(x, y) > t))
        strokes.push(handStroke(run, o, rng, noise));
      break;
    }
    case 'contour-flow':
    default:
      strokes = contourFlowStrokes(boundsMm, dark, gradient, o, rng, noise, progress);
  }

  // Ekstra lag i de mørkeste partiene (dypere sorttoner)
  for (let m = 2; m <= p.darknessMultiPass; m++) {
    const t = 0.62 + 0.12 * (m - 2);
    const angle = ((p.primaryAngleDeg - 90 + 20 * m) * Math.PI) / 180;
    for (const run of hatchRegion(boundsMm, angle, p.hatchSpacingMinMm * 1.2, (x, y) => dark(x, y) > t, { phase: rng.random() }))
      strokes.push(handStroke(run, o, rng, noise));
  }
  return strokes
    .map((st) => simplify(st, 0.05))
    .filter((st) => st.length >= 2 && length(st) >= 0.8);
}

export function generate({ boundsMm, params: p, rng, noise, imageSampler: img, progress }) {
  const layers = [];
  const outlineOnly = p.enableOutlinePass && !p.enableShadingPass;
  const sub = (a, b) => (f) => progress?.(a + (b - a) * f);
  const outlineProgress = outlineOnly ? progress : sub(0, 0.4);
  const shadeProgress = p.enableOutlinePass ? sub(0.4, 1) : progress;

  const focus = p.enableDetailPass ? makeFocus(boundsMm, p) : null;

  if (p.enableShadingPass) {
    let strokes = shadingPass(boundsMm, p, rng.fork(2), noise, img, shadeProgress);
    if (focus) strokes = fadeStrokes(strokes, focus, noise, p.vignetteFade, 1);
    const idx = p.separateOutlineAndShadingLayers && p.enableOutlinePass ? 1 : 0;
    layers.push({ layerIndex: idx, color: '#000000', name: idx === 1 ? 'Skygge' : 'Skisse', polylines: strokes });
  }

  if (p.enableOutlinePass) {
    const progress = outlineProgress;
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

    // Pass 3: finere kanter inne i fokusområdet (øyne, munn, detaljer i motivet)
    if (focus && p.detailBoost > 0) {
      const res = Math.max(0.12, p.traceResolutionMm * (1 - 0.5 * p.detailBoost));
      const fine = detectEdgeLines(sampleGrid(boundsMm, res, (x, y) => img.sampleBrightness(x, y)), {
        method: p.edgeMethod,
        sensitivity: Math.min(1, p.edgeSensitivity + 0.25 * p.detailBoost),
        blurCells: Math.max(0.5, p.edgeDetailBlurPx * (1 - 0.5 * p.detailBoost)),
      })
        .map((pl) => simplify(chaikin(pl, 2), Math.min(p.simplifyToleranceMm, res * 0.5)))
        .filter((pl) => pl.length >= 2 && length(pl) >= Math.max(0.8, p.minOutlineLengthMm * 0.5));
      // Bare de nye detaljene som ligger godt inne i fokus, og som ikke dobler en eksisterende linje
      const near = nearIndex(lines, 0.9);
      for (const pl of clipToFocus(fine, focus, 0.75)) {
        const mid = pl[Math.floor(pl.length / 2)];
        if (!near(mid)) lines.push(pl);
      }
    }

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
    if (focus) {
      const faded = fadeStrokes(strokes, focus, noise, p.vignetteFade * 0.7, 2);
      strokes.length = 0;
      for (const f of faded) strokes.push(f);
    }
    const own = p.separateOutlineAndShadingLayers || !p.enableShadingPass;
    if (own) layers.push({ layerIndex: 0, color: '#000000', name: 'Kontur', polylines: strokes });
    else layers[0].polylines = strokes.concat(layers[0].polylines);
  }

  progress?.(1);
  return layers;
}

// ---------------------------------------------------------------- pass 3: fokus og uttoning
/** Fokusområde i mm: sentrum og radius (andel av halve diagonalen). */
function makeFocus(b, p) {
  const r = (p.focusRadiusRatio * Math.hypot(b.w, b.h)) / 2;
  return { x: b.x + b.w * p.focusCenterX, y: b.y + b.h * p.focusCenterY, r: Math.max(1, r) };
}

/** 1 inne i fokus, faller mot 0 utover (hvor fort styres av fade). */
function focusWeight(f, x, y, fade) {
  const d = Math.hypot(x - f.x, y - f.y) / f.r;
  if (d <= 1 || fade <= 0) return 1;
  return Math.max(0, 1 - (d - 1) * fade * 2.2);
}

/**
 * Toner ut strøk utenfor fokus: hvert punkt beholdes når vekten pluss litt jevn støy er over en
 * grense, så strøkene brytes opp og tynnes gradvis i stedet for å kuttes i en skarp sirkel.
 */
function fadeStrokes(strokes, f, noise, fade, salt) {
  if (fade <= 0) return strokes;
  const out = [];
  for (const pl of strokes) {
    const pts = resample(pl, 0.6);
    let cur = [];
    for (const [x, y] of pts) {
      const w = focusWeight(f, x, y, fade);
      const n = noise.simplex2(x * 0.08 + salt * 31.7, y * 0.08 - salt * 17.3) * 0.5 + 0.5;
      const keep = w >= 1 || w > 0.15 + 0.85 * n;
      if (keep) cur.push([x, y]);
      else {
        if (cur.length >= 2 && length(cur) >= 0.8) out.push(cur);
        cur = [];
      }
    }
    if (cur.length >= 2 && length(cur) >= 0.8) out.push(cur);
  }
  return out.map((pl) => simplify(pl, 0.05));
}

/** Deler polylinjer og beholder bare bitene inne i (en andel av) fokusradien. */
function clipToFocus(lines, f, ratio) {
  const r2 = (f.r * ratio) ** 2;
  const out = [];
  for (const pl of lines) {
    let cur = [];
    for (const p of pl) {
      if ((p[0] - f.x) ** 2 + (p[1] - f.y) ** 2 <= r2) cur.push(p);
      else {
        if (cur.length >= 2) out.push(cur);
        cur = [];
      }
    }
    if (cur.length >= 2) out.push(cur);
  }
  return out;
}

/** Raskt oppslag: finnes det et punkt på en eksisterende linje innen d mm? */
function nearIndex(lines, d) {
  const cell = d;
  const grid = new Set();
  const key = (i, j) => i * 100003 + j;
  for (const pl of lines) for (const p of resample(pl, d * 0.5)) grid.add(key(Math.floor(p[0] / cell), Math.floor(p[1] / cell)));
  return ([x, y]) => {
    const i = Math.floor(x / cell);
    const j = Math.floor(y / cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (grid.has(key(i + a, j + b))) return true;
    return false;
  };
}
