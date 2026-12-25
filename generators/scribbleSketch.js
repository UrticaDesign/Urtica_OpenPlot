// generators/scribbleSketch.js
// Skrible-skisse (Kategori 5 #8): sammenhengende kruseduller som vandrer gjennom mørke partier.
import { shadingParams, runShading } from '../core/imageShading.js';

export const meta = {
  id: 'scribbleSketch',
  name: 'Skrible-skisse',
  category: 'Bilde til plotter',
  usesImage: true,
  params: shadingParams({ toneLevels: 4, hatchSpacingMinMm: 0.7, hatchSpacingMaxMm: 3, handJitterMm: 0.3, wobbleAmplitudeMm: 0.3 }, { angles: false, protect: false, hand: false }),
};

export function generate(ctx) {
  return [{ layerIndex: 0, name: 'Skribling', polylines: runShading('scribble', ctx) }];
}
