// generators/crossHatching.js
// Kryss-skravering fra bilde (Kategori 5 #5): faste vinkler, ett nytt lag per tonenivå, tettere i mørke partier.
import { shadingParams, runShading } from '../core/imageShading.js';

export const meta = {
  id: 'crossHatching',
  name: 'Kryss-skravering',
  category: 'Bilde til plotter',
  usesImage: true,
  params: shadingParams({ toneLevels: 5, hatchSpacingMinMm: 0.5, hatchSpacingMaxMm: 2.2, secondaryAngleOffsetDeg: 90, strokeLengthMinMm: 20, strokeLengthMaxMm: 120, handJitterMm: 0, wobbleAmplitudeMm: 0, curvatureAmount: 0, angleJitterDeg: 0 }, { protect: false }),
};

export function generate(ctx) {
  return [{ layerIndex: 0, name: 'Skravering', polylines: runShading('cross-hatch', ctx) }];
}
