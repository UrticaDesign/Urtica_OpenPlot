// generators/flowHatching.js
// Konturfølgende skravering (Kategori 5 #6): strøk langs bildets former (vinkelrett på lysgradienten), tetthet etter tonen.
import { shadingParams, runShading } from '../core/imageShading.js';

export const meta = {
  id: 'flowHatching',
  name: 'Konturfølgende skravering',
  category: 'Bilde til plotter',
  usesImage: true,
  params: shadingParams({ toneLevels: 4, hatchSpacingMinMm: 0.6, hatchSpacingMaxMm: 3, strokeLengthMinMm: 5, strokeLengthMaxMm: 30 }, { follow: true, secondary: false, protect: false }),
};

export function generate(ctx) {
  return [{ layerIndex: 0, name: 'Skravering', polylines: runShading('contour-flow', ctx) }];
}
