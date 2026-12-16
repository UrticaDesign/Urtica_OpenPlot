// core/audioLoader.js
// Hovedtråden: dekoder lydfiler (MP3, WAV, OGG, M4A …) og opptak fra mikrofonen til mono lyd
// med lav samplingsrate, klar til å sendes til Web Workeren. Bruker Web Audio API.

import { AUDIO_RATE } from './audioSampler.js';

const MAX_SECONDS = 120;
let counter = 0;

function ctx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw new Error('Nettleseren støtter ikke Web Audio');
  return new AC();
}

/** Blander kanalene til mono og nedsampler (gjennomsnitt per utgangssample, som et enkelt lavpassfilter). */
function toMono(buffer) {
  const sr = buffer.sampleRate;
  const len = Math.min(buffer.length, Math.floor(MAX_SECONDS * sr));
  const chans = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  const k = sr / AUDIO_RATE;
  const n = Math.max(1, Math.floor(len / k));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * k);
    const b = Math.max(a + 1, Math.floor((i + 1) * k));
    let s = 0;
    for (let j = a; j < b && j < len; j++) for (const ch of chans) s += ch[j];
    out[i] = s / ((b - a) * chans.length);
  }
  return out;
}

async function decode(arrayBuffer, name) {
  const ac = ctx();
  try {
    const buffer = await new Promise((resolve, reject) => {
      const p = ac.decodeAudioData(arrayBuffer, resolve, reject);
      if (p && p.then) p.then(resolve, reject);
    });
    const samples = toMono(buffer);
    counter += 1;
    return { id: `${name}-${Date.now().toString(36)}-${counter}`, name, sampleRate: AUDIO_RATE, samples, duration: samples.length / AUDIO_RATE };
  } finally {
    ac.close?.();
  }
}

export async function loadAudioFile(file) {
  if (!file) throw new Error('Ingen fil');
  const name = file.name.replace(/\.[^.]+$/, '');
  try {
    return await decode(await file.arrayBuffer(), name);
  } catch {
    throw new Error('Lydfilen kunne ikke leses. Prøv MP3, WAV, M4A eller OGG.');
  }
}

/**
 * Starter opptak fra mikrofonen. Returnerer { stop(): Promise<lyd> }.
 * Opptaket stopper av seg selv etter maxSeconds.
 */
export async function startRecording(maxSeconds = 30) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Opptak støttes ikke i denne nettleseren');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((resolve) => (rec.onstop = resolve));
  rec.start();
  const timer = setTimeout(() => rec.state !== 'inactive' && rec.stop(), maxSeconds * 1000);
  return {
    stopped: done,
    async stop() {
      clearTimeout(timer);
      if (rec.state !== 'inactive') rec.stop();
      await done;
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      const stamp = new Date().toTimeString().slice(0, 5);
      return decode(await blob.arrayBuffer(), `opptak ${stamp}`);
    },
  };
}
