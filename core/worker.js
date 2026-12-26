// core/worker.js
// Web Worker for tunge beregninger: new Worker('./core/worker.js', { type: 'module' }).
// Kjører hele pipelinen (generer -> klipp -> optimaliser -> statistikk) utenfor hovedtråden.
//
// Meldinger inn:  { type: 'run', jobId, generatorId, params, stack?, globals, image? }
//                 (stack = [{ generatorId, params, label }] for flere lag oppå hverandre)
//                 { type: 'setImage', image }   (image = { id, data, width, height } | null)
// Meldinger ut:   { type: 'progress', jobId, value }
//                 { type: 'result', jobId, result }
//                 { type: 'error', jobId, message }
// Avbryt gjøres ved at hovedtråden terminerer workeren.

import { getGenerator } from '../generators/index.js';
import { runPipeline } from './pipeline.js';

let image = null;
let mapData = null;
let audioData = null;
let modelData = null;
let vectorData = null;
let fontData = null;
let designData = null;

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'setImage') {
    image = msg.image;
    return;
  }
  if (msg.type !== 'run') return;
  const { jobId } = msg;
  if (msg.image !== undefined) image = msg.image;
  if (msg.mapData !== undefined) mapData = msg.mapData;
  if (msg.audioData !== undefined) audioData = msg.audioData;
  if (msg.modelData !== undefined) modelData = msg.modelData;
  if (msg.vectorData !== undefined) vectorData = msg.vectorData;
  if (msg.fontData !== undefined) fontData = msg.fontData;
  if (msg.designData !== undefined) designData = msg.designData;
  try {
    const result = runPipeline({
      generator: getGenerator(msg.generatorId),
      params: msg.params,
      stack: toStack(msg.stack),
      globals: msg.globals,
      inputs: { image, mapData, audioData, modelData, vectorData, fontData, designData },
      getGenerator,
      onProgress: (value) => self.postMessage({ type: 'progress', jobId, value }),
    });
    self.postMessage({ type: 'result', jobId, result });
  } catch (err) {
    self.postMessage({ type: 'error', jobId, message: err?.stack || String(err) });
  }
};

function toStack(stack) {
  if (!stack || !stack.length) return null;
  return stack.map((e) => ({ generator: getGenerator(e.generatorId), params: e.params, label: e.label, shapeArea: e.shapeArea, color: e.color }));
}
