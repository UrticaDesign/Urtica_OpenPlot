// core/pipeline.js
// Hele kjeden fra generator til plotteklare lag: generer -> klipp -> optimaliser -> statistikk.
// DOM-fri, slik at den samme koden kan kjøres i core/worker.js senere.

import { createRng, hashSeed } from './prng.js';
import { createNoise } from './noise.js';
import { createPaper } from './paper.js';
import { clipLayers } from './clipper.js';
import { buildFrame } from './frame.js';
import { optimizeLayers, computeStats } from './optimizer.js';
import { createImageSampler, IMAGE_PARAM_KEYS, fitBoundsToImage, cropRect } from './imageSampler.js';

// Bufrer siste bildemotor: forbehandling (blur, skarphet) skal ikke kjøres på nytt
// når bare generator-parametere endres.
let samplerCache = { key: null, sampler: null };

function getSampler(image, boundsMm, globals) {
  if (!image) return null;
  const settings = {};
  for (const k of IMAGE_PARAM_KEYS) if (k in globals) settings[k] = globals[k];
  const key = JSON.stringify([image.id ?? image.width + 'x' + image.height, boundsMm, settings]);
  if (samplerCache.key !== key) {
    samplerCache = { key, sampler: createImageSampler(image, boundsMm, settings) };
  }
  return samplerCache.sampler;
}

/** Største antall plottelag totalt (også med lagstabel). */
export const MAX_LAYERS = 12;

export const DEFAULT_LAYER_COLORS = ['#111111', '#d6336c', '#1c7ed6', '#2b8a3e', '#f08c00', '#7048e8'];

/**
 * @param {object} o
 * @param {{ generate: Function, meta: object }} o.generator
 * @param {object} o.params      Generatorens egne parametere
 * @param {object} o.globals     Globale innstillinger (papir, seed, optimalisering ...)
 * @param {object} [o.inputs]    { image: {id,data,width,height}, mapData, audioData }
 * @param {Function} [o.onProgress]  kalles med 0..1 (generatorer rapporterer via ctx.progress)
 */
export function runPipeline({ generator, params, globals, inputs = {}, onProgress = null, stack = null }) {
  // Lagstabel: flere generatorer oppå hverandre, hver med egne innstillinger og egne lag.
  // Uten stabel er det én oppføring (generator + params).
  const entries = (stack && stack.length ? stack : [{ generator, params }]).filter((e) => e && e.generator);
  const usesImage = entries.some((e) => e.generator.meta.usesImage);
  const t0 = now();
  const paper = createPaper({
    format: globals.paperFormat,
    orientation: globals.orientation,
    margins: {
      top: globals.marginTopMm,
      right: globals.marginRightMm,
      bottom: globals.marginBottomMm,
      left: globals.marginLeftMm,
    },
  });

  // Bildegeneratorer: tilpass tegneområdet til bildets format (ingenting av bildet kuttes)
  if (usesImage && inputs.image && globals.fitAreaToImage) {
    const b = fitBoundsToImage(paper.boundsMm, inputs.image.width, inputs.image.height, globals);
    paper.boundsMm = b;
    paper.margins = { top: b.y, left: b.x, right: paper.widthMm - b.x - b.w, bottom: paper.heightMm - b.y - b.h };
  }

  const seed = globals.seed >>> 0;
  const rng = createRng(seed);
  const noise = createNoise(hashSeed(seed, 99));
  const layerCount = Math.max(1, Math.min(6, Math.round(globals.layerCount ?? 1)));
  const colors = globals.layerColors || DEFAULT_LAYER_COLORS;

  const imageSampler = usesImage ? getSampler(inputs.image, paper.boundsMm, globals) : null;
  if (usesImage && !imageSampler) {
    return { paper, layers: [], stats: computeStats([]), timing: { generateMs: 0, postMs: 0 }, missingImage: true };
  }

  let lastReport = 0;
  let stage = 0;
  const report = (f) => {
    if (!onProgress) return;
    const t = now();
    if (t - lastReport < 60 && f < 1) return;
    lastReport = t;
    onProgress(Math.max(0, Math.min(1, f)));
  };

  // Normaliser: slå sammen lag med samme indeks, gi farger. Hver oppføring i stabelen får sine
  // egne lagnumre etter den forrige, så hvert stabel-lag kan plottes med sin egen penn.
  const byIndex = new Map();
  let base = 0;
  const multi = entries.length > 1;
  entries.forEach((entry, k) => {
    stage = k;
    const raw = entry.generator.generate({
      widthMm: paper.widthMm,
      heightMm: paper.heightMm,
      margins: paper.margins,
      boundsMm: paper.boundsMm,
      params: { ...entry.params, layerCount },
      rng: k === 0 ? rng : createRng(hashSeed(seed, 1000 + k)),
      noise,
      imageSampler: entry.generator.meta.usesImage ? imageSampler : null,
      progress: (f) => report((stage + Math.max(0, Math.min(1, f))) / entries.length),
      mapData: inputs.mapData ?? null,
      audioData: inputs.audioData ?? null,
    });
    let maxIdx = -1;
    for (const layer of raw || []) {
      const local = Math.max(0, Math.min(5, layer.layerIndex | 0));
      maxIdx = Math.max(maxIdx, local);
      const idx = Math.min(MAX_LAYERS - 1, base + local);
      if (!byIndex.has(idx)) {
        const name = layer.name || (multi ? entry.generator.meta.name : undefined);
        byIndex.set(idx, {
          layerIndex: idx,
          name: multi && entry.label ? `${entry.label}${layer.name ? ' – ' + layer.name : ''}` : name,
          // Generatorer kan gi egne farger (f.eks. fargeseparasjon); svart betyr «bruk standard»
          color: layer.color && layer.color.toLowerCase() !== '#000000' ? layer.color : colors[idx % colors.length],
          polylines: [],
        });
      }
      const target = byIndex.get(idx);
      for (const pl of layer.polylines) target.polylines.push(pl);
    }
    base += Math.max(1, maxIdx + 1);
  });
  let layers = [...byIndex.values()].sort((a, b) => a.layerIndex - b.layerIndex);
  const t1 = now();

  if (globals.enableClipping !== false) layers = clipLayers(layers, paper.boundsMm);

  // Ramme legges til etter klipping, siden den ligger utenfor tegneområdet
  if (globals.showFrame) {
    const frame = buildFrame(paper, globals);
    if (frame.length) {
      if (globals.frameLayer === 'first') {
        let first = layers.find((l) => l.layerIndex === 0);
        if (!first) {
          first = { layerIndex: 0, color: colors[0], polylines: [] };
          layers.unshift(first);
        }
        first.polylines = first.polylines.concat(frame);
      } else {
        const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
        const existing = layers.find((l) => l.layerIndex === idx);
        if (existing) existing.polylines = existing.polylines.concat(frame);
        else layers.push({ layerIndex: idx, name: 'Ramme', color: colors[idx % colors.length], polylines: frame });
      }
    }
  }
  layers = optimizeLayers(layers, globals);
  const stats = computeStats(layers, globals.plotSpeedMmPerSec ?? 50);
  const t2 = now();

  return {
    paper,
    layers,
    stats,
    timing: { generateMs: t1 - t0, postMs: t2 - t1 },
  };
}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
