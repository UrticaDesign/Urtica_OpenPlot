// generators/index.js
// Register over alle generatorer. Nye generatorer legges til her.

import * as joyPlot from './joyPlot.js';
import * as flowField from './flowField.js';
import * as schotter from './schotter.js';
import * as squiggleCam from './squiggleCam.js';
import * as photoSketch from './photoSketch.js';
import * as vectorize from './vectorize.js';
import * as centerline from './centerline.js';
import * as spiralPortrait from './spiralPortrait.js';
import * as concentricRings from './concentricRings.js';
import * as halftone from './halftone.js';
import * as stippling from './stippling.js';
import * as tspArt from './tspArt.js';
import * as imageFlow from './imageFlow.js';
import * as stringArt from './stringArt.js';
import * as lowPoly from './lowPoly.js';

import { WIDER_RANGES, widen } from '../core/ranges.js';

export const GENERATORS = [joyPlot, flowField, schotter, photoSketch, vectorize, centerline, squiggleCam, spiralPortrait, concentricRings, halftone, stippling, tspArt, imageFlow, stringArt, lowPoly];
for (const g of GENERATORS) widen(g.meta.params, WIDER_RANGES[g.meta.id]);

export function getGenerator(id) {
  return GENERATORS.find((g) => g.meta.id === id) || GENERATORS[0];
}

export function defaultParams(generator) {
  const out = {};
  for (const def of generator.meta.params) if (def.key) out[def.key] = def.default;
  return out;
}
