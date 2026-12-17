// generators/audioWave.js
// Lydbølger og musikk (Kategori 11 #2): en lydfil eller et opptak som (a) lineær lydbølge,
// (b) sirkulær «vinylbølge» (spiral eller ringer) eller (c) 3D-spektrogram med skjult linjefjerning.

import { audioSlice, envelope, smoothArray, spectrogram } from '../core/audioSampler.js';

export const meta = {
  id: 'audioWave',
  name: 'Lydbølger og musikk',
  category: 'Astronomi, lyd og verktøy',
  usesAudio: true,
  seedless: true,
  params: [
    { key: 'audioMode', label: 'Uttrykk', type: 'select', options: ['waveform', 'circular', 'spectrogram'], labels: { waveform: 'Lydbølge (lineær)', circular: 'Vinylbølge (sirkulær)', spectrogram: '3D-spektrogram (joyplot)' }, default: 'waveform' },
    { key: 'startTimeSec', label: 'Start (sekunder)', type: 'range', min: 0, max: 60, step: 0.1, default: 0 },
    { key: 'durationSec', label: 'Lengde (sekunder)', type: 'range', min: 1, max: 30, step: 0.1, default: 10 },
    { key: 'amplitudeMm', label: 'Utslag (mm)', type: 'range', min: 5, max: 50, step: 0.5, default: 20 },
    { key: 'smoothing', label: 'Utjevning', type: 'range', min: 0, max: 0.95, step: 0.01, default: 0.3 },
    { type: 'heading', label: 'Lydbølge' },
    { key: 'waveformStyle', label: 'Stil', type: 'select', options: ['bars', 'continuous', 'mirrored-envelope'], labels: { bars: 'Søyler', continuous: 'Sammenhengende bølge', 'mirrored-envelope': 'Speilet omriss med fyll' }, default: 'bars', showIf: { audioMode: 'waveform' } },
    { key: 'mirrorWaveform', label: 'Speil om midtlinjen', type: 'checkbox', default: true, showIf: { audioMode: 'waveform' } },
    { key: 'rows', label: 'Antall rader', type: 'range', min: 1, max: 20, step: 1, default: 1, showIf: { audioMode: 'waveform' } },
    { key: 'barCount', label: 'Antall søyler per rad', type: 'range', min: 20, max: 600, step: 1, default: 160, showIf: { audioMode: 'waveform', waveformStyle: 'bars' } },
    { key: 'barWidthMm', label: 'Søylebredde (mm, 0 = én strek)', type: 'range', min: 0, max: 4, step: 0.1, default: 0.6, showIf: { audioMode: 'waveform', waveformStyle: 'bars' } },
    { key: 'fillSpacingMm', label: 'Avstand mellom fyllstreker (mm)', type: 'range', min: 0.2, max: 2, step: 0.05, default: 0.35, showIf: { audioMode: 'waveform', waveformStyle: 'bars' } },
    { type: 'heading', label: 'Vinylbølge' },
    { key: 'circularStyle', label: 'Form', type: 'select', options: ['spiral', 'rings'], labels: { spiral: 'Spiral (som en plate)', rings: 'Konsentriske ringer' }, default: 'spiral', showIf: { audioMode: 'circular' } },
    { key: 'turns', label: 'Antall runder', type: 'range', min: 3, max: 80, step: 1, default: 28, showIf: { audioMode: 'circular' } },
    { key: 'innerRadiusPct', label: 'Hull i midten (%)', type: 'range', min: 0, max: 90, step: 1, default: 18, showIf: { audioMode: 'circular' } },
    { key: 'centerX', label: 'Midtpunkt, vannrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { audioMode: 'circular' } },
    { key: 'centerY', label: 'Midtpunkt, loddrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { audioMode: 'circular' } },
    { type: 'heading', label: 'Spektrogram' },
    { key: 'lineCount', label: 'Antall linjer (tidsrammer)', type: 'range', min: 30, max: 200, step: 1, default: 70, showIf: { audioMode: 'spectrogram' } },
    { key: 'fftSize', label: 'FFT-størrelse', type: 'select', options: [256, 512, 1024, 2048], default: 1024, showIf: { audioMode: 'spectrogram' } },
    { key: 'minFreqHz', label: 'Laveste frekvens (Hz)', type: 'range', min: 20, max: 500, step: 5, default: 50, showIf: { audioMode: 'spectrogram' } },
    { key: 'maxFreqHz', label: 'Høyeste frekvens (Hz)', type: 'range', min: 1000, max: 5500, step: 50, default: 4500, showIf: { audioMode: 'spectrogram' } },
    { key: 'hiddenLineRemoval', label: 'Skjul bakre linjer', type: 'checkbox', default: true, showIf: { audioMode: 'spectrogram' } },
  ],
};

export function generate({ boundsMm: b, params: p, audioData, progress }) {
  if (!audioData?.samples?.length) return [];
  const start = Math.min(p.startTimeSec, Math.max(0, audioData.duration - 0.5));
  const samples = audioSlice(audioData, start, p.durationSec);
  if (p.audioMode === 'circular') return circular(b, p, samples);
  if (p.audioMode === 'spectrogram') return spectro(b, p, samples, audioData.sampleRate, progress);
  return waveform(b, p, samples);
}

function waveform(b, p, samples) {
  const rows = Math.max(1, Math.round(p.rows));
  const rowH = b.h / rows;
  const amp = Math.min(p.amplitudeMm, (p.mirrorWaveform ? rowH / 2 : rowH) * 0.92);
  const lines = [];
  const per = Math.floor(samples.length / rows);
  for (let r = 0; r < rows; r++) {
    const seg = samples.subarray(r * per, (r + 1) * per);
    const cy = b.y + rowH * (r + 0.5);
    const base = p.mirrorWaveform ? cy : b.y + rowH * (r + 1) - rowH * 0.04;
    if (p.waveformStyle === 'continuous') {
      // Den faktiske bølgeformen: min/maks per 0,25 mm, koblet til én sikksakklinje
      const n = Math.max(20, Math.floor(b.w / 0.25));
      const e = envelope(seg, n);
      const lo = smoothArray(e.min, p.smoothing * 0.6);
      const hi = smoothArray(e.max, p.smoothing * 0.6);
      const pl = [];
      for (let i = 0; i < n; i++) {
        const x = b.x + ((i + 0.5) / n) * b.w;
        const a = p.mirrorWaveform ? base - hi[i] * amp : base - Math.max(hi[i], -lo[i]) * amp;
        const c = p.mirrorWaveform ? base - lo[i] * amp : base;
        if (i % 2) pl.push([x, a], [x, c]);
        else pl.push([x, c], [x, a]);
      }
      lines.push(pl);
      continue;
    }
    if (p.waveformStyle === 'mirrored-envelope') {
      const n = Math.max(20, Math.floor(b.w / 0.5));
      const env = smoothArray(envelope(seg, n).rms, p.smoothing);
      const xs = Array.from({ length: n }, (_, i) => b.x + (i / (n - 1)) * b.w);
      const top = xs.map((x, i) => [x, base - env[i] * amp]);
      const bot = xs.map((x, i) => [x, p.mirrorWaveform ? base + env[i] * amp : base]);
      lines.push([...top, ...bot.reverse(), top[0]]);
      // Fyll med loddrette streker
      const step = p.fillSpacingMm;
      for (let x = b.x + step / 2, k = 0; x < b.x + b.w; x += step, k++) {
        const i = Math.min(n - 1, Math.round(((x - b.x) / b.w) * (n - 1)));
        const h = env[i] * amp;
        if (h < 0.15) continue;
        const y0 = base - h;
        const y1 = p.mirrorWaveform ? base + h : base;
        lines.push(k % 2 ? [[x, y0], [x, y1]] : [[x, y1], [x, y0]]);
      }
      continue;
    }
    // Søyler
    const n = Math.max(2, Math.round(p.barCount));
    const env = smoothArray(envelope(seg, n).rms, p.smoothing * 0.5);
    const pitch = b.w / n;
    const bw = Math.min(p.barWidthMm, pitch * 0.9);
    for (let i = 0; i < n; i++) {
      const h = Math.max(0.3, env[i] * amp);
      const xc = b.x + pitch * (i + 0.5);
      const y0 = base - h;
      const y1 = p.mirrorWaveform ? base + h : base;
      const strokes = bw < p.fillSpacingMm ? 1 : Math.max(2, Math.round(bw / p.fillSpacingMm) + 1);
      for (let s = 0; s < strokes; s++) {
        const x = strokes === 1 ? xc : xc - bw / 2 + (bw * s) / (strokes - 1);
        lines.push(s % 2 ? [[x, y1], [x, y0]] : [[x, y0], [x, y1]]);
      }
    }
  }
  return [{ layerIndex: 0, name: 'Lydbølge', polylines: lines }];
}

function circular(b, p, samples) {
  const cx = b.x + b.w * (p.centerX ?? 0.5);
  const cy = b.y + b.h * (p.centerY ?? 0.5);
  const R = Math.min(b.w, b.h) / 2;
  const r0 = (R * p.innerRadiusPct) / 100;
  const turns = Math.max(1, Math.round(p.turns));
  const pitch = (R - r0) / turns;
  const amp = Math.min(p.amplitudeMm, pitch * 0.48 * 2) / 2; // utslaget deles på begge sider av sporet
  const lines = [];
  if (p.circularStyle === 'rings') {
    const per = Math.floor(samples.length / turns);
    for (let t = 0; t < turns; t++) {
      const rr = r0 + pitch * (t + 0.5);
      const n = Math.max(60, Math.ceil((2 * Math.PI * rr) / 0.4));
      const env = smoothArray(peaks(envelope(samples.subarray(t * per, (t + 1) * per), n)), p.smoothing * 0.7);
      const pl = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const r = rr + (env[i % n] - 0.5) * 2 * amp;
        pl.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
      lines.push(pl);
    }
  } else {
    // Spiral innenfra og ut, med utslag etter lydstyrken (som sporet på en plate)
    const total = Math.ceil(turns * 2 * Math.PI * ((r0 + R) / 2) / 0.4);
    const env = smoothArray(peaks(envelope(samples, total)), p.smoothing * 0.7);
    const pl = [];
    for (let i = 0; i < total; i++) {
      const t = i / (total - 1);
      const a = t * turns * Math.PI * 2 - Math.PI / 2;
      const r = r0 + pitch * 0.5 + t * (R - r0 - pitch) + (env[i] - 0.5) * 2 * amp;
      pl.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    lines.push(pl);
  }
  return [{ layerIndex: 0, name: 'Vinylbølge', polylines: lines }];
}

/** Toppverdi per bit (0..1): gir mer liv i sporet enn RMS. */
const peaks = (e) => e.max.map((v, i) => Math.max(v, -e.min[i]));

function spectro(b, p, samples, sampleRate, progress) {
  const rows = Math.max(2, Math.round(p.lineCount));
  const bins = Math.max(40, Math.min(600, Math.round(b.w / 0.5)));
  const spec = spectrogram(samples, sampleRate, {
    frames: rows,
    fftSize: Number(p.fftSize),
    bins,
    minHz: p.minFreqHz,
    maxHz: p.maxFreqHz,
    smoothing: p.smoothing,
  });
  progress?.(0.6);
  const amp = p.amplitudeMm;
  // Første linje øverst (bakerst), siste nederst (forrest); utslaget går oppover
  const top = b.y + Math.min(amp, b.h * 0.5);
  const gap = (b.y + b.h - top) / Math.max(1, rows - 1);
  const xs = Array.from({ length: bins }, (_, i) => b.x + (i / (bins - 1)) * b.w);
  const horizon = new Float32Array(bins).fill(Infinity);
  const lines = [];
  for (let r = rows - 1; r >= 0; r--) {
    const base = top + r * gap;
    // Demp kantene litt så linjene lander på grunnlinjen
    const ys = Array.from(spec[r], (v, i) => {
      const edge = Math.min(1, i / (bins * 0.04), (bins - 1 - i) / (bins * 0.04));
      return base - v * v * amp * Math.max(0, edge);
    });
    let cur = [];
    for (let i = 0; i < bins; i++) {
      const vis = !p.hiddenLineRemoval || ys[i] <= horizon[i] + 1e-6;
      if (vis) cur.push([xs[i], ys[i]]);
      else if (cur.length) {
        if (cur.length > 1) lines.push(cur);
        cur = [];
      }
      if (ys[i] < horizon[i]) horizon[i] = ys[i];
    }
    if (cur.length > 1) lines.push(cur);
  }
  return [{ layerIndex: 0, name: 'Spektrogram', polylines: lines }];
}
