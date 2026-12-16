// generators/index.js
// Register over alle generatorer. Nye generatorer legges til her.

import * as joyPlot from './joyPlot.js';
import * as flowField from './flowField.js';
import * as schotter from './schotter.js';
import * as squiggleCam from './squiggleCam.js';
import * as photoSketch from './photoSketch.js';
import * as vectorize from './vectorize.js';

export const GENERATORS = [joyPlot, flowField, schotter, photoSketch, vectorize, squiggleCam];

export function getGenerator(id) {
  return GENERATORS.find((g) => g.meta.id === id) || GENERATORS[0];
}

export function defaultParams(generator) {
  const out = {};
  for (const def of generator.meta.params) if (def.key) out[def.key] = def.default;
  return out;
}
