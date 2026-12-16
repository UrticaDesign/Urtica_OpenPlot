// core/worker.js
// Web Worker for tunge beregninger: new Worker('./core/worker.js', { type: 'module' }).
// Kjører hele pipelinen (generer -> klipp -> optimaliser -> statistikk) utenfor hovedtråden.
//
// Meldinger inn:  { type: 'run', jobId, generatorId, params, globals, image? }
//                 { type: 'setImage', image }   (image = { id, data, width, height } | null)
// Meldinger ut:   { type: 'progress', jobId, value }
//                 { type: 'result', jobId, result }
//                 { type: 'error', jobId, message }
// Avbryt gjøres ved at hovedtråden terminerer workeren.

import { getGenerator } from '../generators/index.js';
import { runPipeline } from './pipeline.js';

let image = null;

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'setImage') {
    image = msg.image;
    return;
  }
  if (msg.type !== 'run') return;
  const { jobId } = msg;
  if (msg.image !== undefined) image = msg.image;
  try {
    const result = runPipeline({
      generator: getGenerator(msg.generatorId),
      params: msg.params,
      globals: msg.globals,
      inputs: { image },
      onProgress: (value) => self.postMessage({ type: 'progress', jobId, value }),
    });
    self.postMessage({ type: 'result', jobId, result });
  } catch (err) {
    self.postMessage({ type: 'error', jobId, message: err?.stack || String(err) });
  }
};
