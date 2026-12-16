// core/pipeline.js
// Hele kjeden fra generator til plotteklare lag: generer -> klipp -> optimaliser -> statistikk.
// DOM-fri, slik at den samme koden kan kjøres i core/worker.js senere.

import { createRng, hashSeed } from './prng.js';
import { createNoise } from './noise.js';
import { createPaper } from './paper.js';
import { clipLayers } from './clipper.js';
import { optimizeLayers, computeStats } from './optimizer.js';

export const DEFAULT_LAYER_COLORS = ['#111111', '#d6336c', '#1c7ed6', '#2b8a3e', '#f08c00', '#7048e8'];

/**
 * @param {object} o
 * @param {{ generate: Function, meta: object }} o.generator
 * @param {object} o.params      Generatorens egne parametere
 * @param {object} o.globals     Globale innstillinger (papir, seed, optimalisering ...)
 * @param {object} [o.inputs]    { imageSampler, mapData, audioData } for senere faser
 */
export function runPipeline({ generator, params, globals, inputs = {} }) {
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

  const seed = globals.seed >>> 0;
  const rng = createRng(seed);
  const noise = createNoise(hashSeed(seed, 99));
  const layerCount = Math.max(1, Math.min(6, Math.round(globals.layerCount ?? 1)));
  const colors = globals.layerColors || DEFAULT_LAYER_COLORS;

  const raw = generator.generate({
    widthMm: paper.widthMm,
    heightMm: paper.heightMm,
    margins: paper.margins,
    boundsMm: paper.boundsMm,
    params: { ...params, layerCount },
    rng,
    noise,
    imageSampler: inputs.imageSampler ?? null,
    mapData: inputs.mapData ?? null,
    audioData: inputs.audioData ?? null,
  });

  // Normaliser: slå sammen lag med samme indeks, gi farger
  const byIndex = new Map();
  for (const layer of raw || []) {
    const idx = Math.max(0, Math.min(5, layer.layerIndex | 0));
    if (!byIndex.has(idx)) {
      byIndex.set(idx, {
        layerIndex: idx,
        name: layer.name,
        color: colors[idx % colors.length],
        polylines: [],
      });
    }
    const target = byIndex.get(idx);
    for (const pl of layer.polylines) target.polylines.push(pl);
  }
  let layers = [...byIndex.values()].sort((a, b) => a.layerIndex - b.layerIndex);
  const t1 = now();

  if (globals.enableClipping !== false) layers = clipLayers(layers, paper.boundsMm);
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
