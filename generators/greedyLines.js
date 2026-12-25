// generators/greedyLines.js
// Subtraktiv skissing (Kategori 5 #7): grådige rette strøk der de dekker mest mørkhet; mørkheten trekkes fra etter hvert strøk.
import { shadingParams, runShading } from '../core/imageShading.js';

export const meta = {
  id: 'greedyLines',
  name: 'Subtraktiv skissing (lange linjer)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: shadingParams({ toneLevels: 3, hatchSpacingMinMm: 1.4, hatchSpacingMaxMm: 3, handJitterMm: 0, wobbleAmplitudeMm: 0.05, curvatureAmount: 0.05 }, { angles: false, strokeLength: false, spacingMax: false }),
};

export function generate(ctx) {
  return [{ layerIndex: 0, name: 'Linjer', polylines: runShading('greedy-long-line', ctx) }];
}
