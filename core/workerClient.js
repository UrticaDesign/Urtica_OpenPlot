// core/workerClient.js
// Hovedtrådens side av Web Workeren. Én jobb om gangen: en ny jobb (eller «Avbryt»)
// terminerer workeren som regner, slik at gamle beregninger aldri blokkerer nye.
// Faller tilbake til hovedtråden hvis Web Workers med ES-moduler ikke er tilgjengelig.

import { getGenerator } from '../generators/index.js';
import { runPipeline } from './pipeline.js';

export class PlotWorkerClient {
  // Offline-versjonen (én HTML-fil) legger workeren inn som tekst: globalThis.__PP_WORKER_URL__ (blob-URL)
  constructor(url = globalThis.__PP_WORKER_URL__ || new URL('./worker.js', import.meta.url)) {
    this.url = url;
    this.worker = null;
    this.workerImageId = undefined; // hvilket bilde workeren har
    this.jobId = 0;
    this.pending = null; // { jobId, resolve, reject, onProgress }
    this.fallback = typeof Worker === 'undefined';
  }

  get busy() {
    return !!this.pending;
  }

  ensureWorker() {
    if (this.worker || this.fallback) return;
    try {
      this.worker = new Worker(this.url, globalThis.__PP_WORKER_URL__ ? {} : { type: 'module' });
      this.workerImageId = undefined;
      this.workerMapId = undefined;
      this.workerAudioId = undefined;
      this.workerModelId = undefined;
      this.workerVectorId = undefined;
      this.workerFontId = undefined;
      this.workerDesignId = undefined;
      this.worker.onmessage = (e) => this.handleMessage(e.data);
      this.worker.onerror = (e) => {
        // Typisk når siden åpnes via file:// – bruk hovedtråden i stedet
        console.warn('[penplotter] Web Worker feilet, bruker hovedtråden:', e.message || e);
        e.preventDefault?.();
        this.killWorker();
        this.fallback = true;
        if (this.pending) {
          const job = this.pending;
          this.pending = null;
          this.runOnMainThread(job.request).then(job.resolve, job.reject);
        }
      };
    } catch (err) {
      console.warn('[penplotter] Kan ikke starte Web Worker, bruker hovedtråden:', err);
      this.fallback = true;
    }
  }

  killWorker() {
    if (this.worker) this.worker.terminate();
    this.worker = null;
    this.workerImageId = undefined;
    this.workerMapId = undefined;
    this.workerAudioId = undefined;
    this.workerModelId = undefined;
    this.workerVectorId = undefined;
    this.workerFontId = undefined;
    this.workerDesignId = undefined;
  }

  handleMessage(msg) {
    const job = this.pending;
    if (!job || msg.jobId !== job.jobId) return;
    if (msg.type === 'progress') {
      job.onProgress?.(msg.value);
    } else if (msg.type === 'result') {
      this.pending = null;
      job.resolve(msg.result);
    } else if (msg.type === 'error') {
      this.pending = null;
      job.reject(new Error(msg.message));
    }
  }

  /** Avbryter pågående jobb. Promiset avvises med { cancelled: true }. */
  cancel() {
    if (!this.pending) return;
    const job = this.pending;
    this.pending = null;
    this.killWorker();
    job.reject({ cancelled: true });
  }

  /**
   * request: { generatorId, params, globals, image }  (image = { id, data, width, height } | null)
   */
  run(request, onProgress) {
    if (this.pending) this.cancel();
    this.ensureWorker();
    if (this.fallback) return this.runOnMainThread(request);

    const jobId = ++this.jobId;
    return new Promise((resolve, reject) => {
      this.pending = { jobId, resolve, reject, onProgress, request };
      const msg = {
        type: 'run',
        jobId,
        generatorId: request.generatorId,
        params: request.params,
        stack: request.stack || null,
        globals: request.globals,
      };
      const imgId = request.image ? request.image.id : null;
      // Send bildet bare når workeren ikke allerede har det
      if (this.workerImageId !== imgId) {
        msg.image = request.image || null;
        this.workerImageId = imgId;
      }
      const mapId = request.mapData ? request.mapData.id : null;
      // Kartdata sendes også bare når de er nye
      if (this.workerMapId !== mapId) {
        msg.mapData = request.mapData || null;
        this.workerMapId = mapId;
      }
      const audioId = request.audioData ? request.audioData.id : null;
      if (this.workerAudioId !== audioId) {
        msg.audioData = request.audioData || null;
        this.workerAudioId = audioId;
      }
      const modelId = request.modelData ? request.modelData.id : null;
      if (this.workerModelId !== modelId) {
        msg.modelData = request.modelData || null;
        this.workerModelId = modelId;
      }
      const vectorId = request.vectorData ? request.vectorData.id : null;
      if (this.workerVectorId !== vectorId) {
        msg.vectorData = request.vectorData || null;
        this.workerVectorId = vectorId;
      }
      const fontId = request.fontData ? request.fontData.id : null;
      if (this.workerFontId !== fontId) {
        msg.fontData = request.fontData || null;
        this.workerFontId = fontId;
      }
      const designId = request.designData ? request.designData.id : null;
      if (this.workerDesignId !== designId) {
        msg.designData = request.designData || null;
        this.workerDesignId = designId;
      }
      this.worker.postMessage(msg);
    });
  }

  async runOnMainThread(request) {
    // Gi nettleseren en sjanse til å tegne fremdriftsindikatoren først
    await new Promise((r) => setTimeout(r, 0));
    return runPipeline({
      generator: getGenerator(request.generatorId),
      params: request.params,
      stack: request.stack ? request.stack.map((e) => ({ generator: getGenerator(e.generatorId), params: e.params, label: e.label })) : null,
      globals: request.globals,
      inputs: { image: request.image, mapData: request.mapData, audioData: request.audioData, modelData: request.modelData, vectorData: request.vectorData, fontData: request.fontData, designData: request.designData },
      getGenerator,
    });
  }
}
