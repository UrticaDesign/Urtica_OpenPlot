// generators/audioWave.js
// Lydbølger og musikk (Kategori 11 #2): en lydfil eller et opptak som (a) lineær lydbølge,
// (b) sirkulær «vinylbølge» (spiral eller ringer), (c) 3D-spektrogram med skjult linjefjerning,
// (d) radiale søyler, (e) frekvensringer, (f) lydstyrke som linjetetthet, (g) oscilloskop,
// (h) tonehøydekurve og (i) rytmeprikker (anslag).

import { audioSlice, envelope, smoothArray, spectrogram } from '../core/audioSampler.js';

export const meta = {
  id: 'audioWave',
  name: 'Lydbølger og musikk',
  category: 'Astronomi, lyd og verktøy',
  usesAudio: true,
  seedless: true,
  params: [
    { key: 'audioMode', label: 'Uttrykk', type: 'select', options: ['waveform', 'circular', 'spectrogram', 'radialBars', 'freqRings', 'density', 'oscilloscope', 'pitch', 'rhythm'], labels: { waveform: 'Lydbølge (lineær)', circular: 'Vinylbølge (sirkulær)', spectrogram: '3D-spektrogram (joyplot)', radialBars: 'Radiale søyler (sol)', freqRings: 'Frekvensringer (bass inn, diskant ut)', density: 'Lydstyrke som linjetetthet', oscilloscope: 'Oscilloskop (lydens egen figur)', pitch: 'Tonehøydekurve (melodien)', rhythm: 'Rytmeprikker (anslag)' }, default: 'waveform' },
    { key: 'startTimeSec', label: 'Start (sekunder)', type: 'range', min: 0, max: 60, step: 0.1, default: 0 },
    { key: 'durationSec', label: 'Lengde (sekunder)', type: 'range', min: 1, max: 30, step: 0.1, default: 10 },
    { key: 'amplitudeMm', label: 'Utslag (mm)', type: 'range', min: 5, max: 50, step: 0.5, default: 20 },
    { key: 'smoothing', label: 'Utjevning', type: 'range', min: 0, max: 0.95, step: 0.01, default: 0.3 },
    { type: 'heading', label: 'Lydbølge' },
    { key: 'waveformStyle', label: 'Stil', type: 'select', options: ['bars', 'continuous', 'mirrored-envelope'], labels: { bars: 'Søyler', continuous: 'Sammenhengende bølge', 'mirrored-envelope': 'Speilet omriss med fyll' }, default: 'bars', showIf: { audioMode: 'waveform' } },
    { key: 'mirrorWaveform', label: 'Speil om midtlinjen', type: 'checkbox', default: true, showIf: { audioMode: 'waveform' } },
    { key: 'rows', label: 'Antall rader (eller ringer)', type: 'range', min: 1, max: 20, step: 1, default: 1, showIf: (p) => p.audioMode === 'waveform' || (p.audioMode === 'rhythm' && p.rhythmLayout !== 'grid') },
    { key: 'barCount', label: 'Antall søyler per rad', type: 'range', min: 20, max: 600, step: 1, default: 160, showIf: { audioMode: 'waveform', waveformStyle: 'bars' } },
    { key: 'barWidthMm', label: 'Søylebredde (mm, 0 = én strek)', type: 'range', min: 0, max: 4, step: 0.1, default: 0.6, showIf: { audioMode: 'waveform', waveformStyle: 'bars' } },
    { key: 'fillSpacingMm', label: 'Avstand mellom fyllstreker (mm)', type: 'range', min: 0.2, max: 2, step: 0.05, default: 0.35, showIf: (p) => (p.audioMode === 'waveform' && p.waveformStyle === 'bars') || p.audioMode === 'radialBars' || p.audioMode === 'rhythm' },
    { type: 'heading', label: 'Vinylbølge' },
    { key: 'circularStyle', label: 'Form', type: 'select', options: ['spiral', 'rings'], labels: { spiral: 'Spiral (som en plate)', rings: 'Konsentriske ringer' }, default: 'spiral', showIf: { audioMode: 'circular' } },
    { key: 'turns', label: 'Antall runder', type: 'range', min: 3, max: 80, step: 1, default: 28, showIf: { audioMode: 'circular' } },
    { key: 'innerRadiusPct', label: 'Hull i midten (%)', type: 'range', min: 0, max: 90, step: 1, default: 18, showIf: { audioMode: ['circular', 'radialBars', 'freqRings'] } },
    { key: 'centerX', label: 'Midtpunkt, vannrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { audioMode: ['circular', 'radialBars', 'freqRings', 'oscilloscope'] } },
    { key: 'centerY', label: 'Midtpunkt, loddrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { audioMode: ['circular', 'radialBars', 'freqRings', 'oscilloscope'] } },
    { type: 'heading', label: 'Radiale søyler' },
    { key: 'radialCount', label: 'Antall søyler', type: 'range', min: 24, max: 720, step: 1, default: 180, showIf: { audioMode: 'radialBars' } },
    { key: 'radialBoth', label: 'Søylene går både innover og utover', type: 'checkbox', default: false, showIf: { audioMode: 'radialBars' } },
    { key: 'radialWidthMm', label: 'Søylebredde (mm, 0 = én strek)', type: 'range', min: 0, max: 4, step: 0.1, default: 0, showIf: { audioMode: 'radialBars' } },
    { type: 'heading', label: 'Frekvensringer' },
    { key: 'ringCount', label: 'Antall ringer (frekvensbånd)', type: 'range', min: 4, max: 80, step: 1, default: 28, showIf: { audioMode: 'freqRings' } },
    { type: 'heading', label: 'Linjetetthet' },
    { key: 'densityMinMm', label: 'Tettest (mm mellom linjene ved høy lyd)', type: 'range', min: 0.2, max: 5, step: 0.05, default: 0.4, showIf: { audioMode: 'density' } },
    { key: 'densityMaxMm', label: 'Glissest (mm ved stillhet)', type: 'range', min: 1, max: 30, step: 0.5, default: 8, showIf: { audioMode: 'density' } },
    { key: 'densityRows', label: 'Antall rader', type: 'range', min: 1, max: 30, step: 1, default: 6, showIf: { audioMode: 'density' } },
    { type: 'heading', label: 'Oscilloskop' },
    { key: 'scopeWindowMs', label: 'Hvor mye lyd figuren viser (ms)', type: 'range', min: 5, max: 2000, step: 1, default: 40, showIf: { audioMode: 'oscilloscope' } },
    { key: 'scopeDelayMs', label: 'Forsinkelse mellom aksene (ms)', type: 'range', min: 0.1, max: 30, step: 0.1, default: 2.5, help: 'Lyden er i mono, så figuren tegnes med lyden på den ene aksen og den samme lyden litt senere på den andre (som et oscilloskop i X/Y-modus). En rein tone gir en ellipse, akkorder gir rosetter.', showIf: { audioMode: 'oscilloscope' } },
    { key: 'scopeCopies', label: 'Antall figurer inni hverandre', type: 'range', min: 1, max: 16, step: 1, default: 1, showIf: { audioMode: 'oscilloscope' } },
    { type: 'heading', label: 'Tonehøyde' },
    { key: 'pitchStyle', label: 'Stil', type: 'select', options: ['line', 'ribbon', 'ticks'], labels: { line: 'Én linje', ribbon: 'Bånd (bredde etter lydstyrke)', ticks: 'Streker (lengde etter lydstyrke)' }, default: 'ribbon', showIf: { audioMode: 'pitch' } },
    { key: 'silenceLevel', label: 'Stillhet under (0–1)', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0.12, showIf: { audioMode: ['pitch', 'rhythm'] } },
    { type: 'heading', label: 'Rytme' },
    { key: 'rhythmLayout', label: 'Plassering', type: 'select', options: ['rows', 'circle', 'grid'], labels: { rows: 'Langs tidslinjen i rader', circle: 'Rundt en klokke', grid: 'Etter hverandre i rutenett' }, default: 'rows', showIf: { audioMode: 'rhythm' } },
    { key: 'dotMaxMm', label: 'Største prikk (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 8, showIf: { audioMode: 'rhythm' } },
    { key: 'dotStyle', label: 'Prikker', type: 'select', options: ['filled', 'ring', 'spiral'], labels: { filled: 'Fylte', ring: 'Ringer', spiral: 'Åpen spiral' }, default: 'filled', showIf: { audioMode: 'rhythm' } },
    { key: 'minGapMs', label: 'Korteste tid mellom anslag (ms)', type: 'range', min: 30, max: 1000, step: 5, default: 110, showIf: { audioMode: 'rhythm' } },
    { key: 'sensitivity', label: 'Følsomhet', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { audioMode: 'rhythm' } },
    { type: 'heading', label: 'Spektrogram' },
    { key: 'lineCount', label: 'Antall linjer (tidsrammer)', type: 'range', min: 30, max: 200, step: 1, default: 70, showIf: { audioMode: 'spectrogram' } },
    { key: 'fftSize', label: 'FFT-størrelse', type: 'select', options: [256, 512, 1024, 2048], default: 1024, showIf: { audioMode: 'spectrogram' } },
    { key: 'minFreqHz', label: 'Laveste frekvens (Hz)', type: 'range', min: 20, max: 500, step: 5, default: 50, showIf: { audioMode: ['spectrogram', 'freqRings', 'pitch'] } },
    { key: 'maxFreqHz', label: 'Høyeste frekvens (Hz)', type: 'range', min: 1000, max: 5500, step: 50, default: 4500, showIf: { audioMode: ['spectrogram', 'freqRings', 'pitch'] } },
    { key: 'hiddenLineRemoval', label: 'Skjul bakre linjer', type: 'checkbox', default: true, showIf: { audioMode: 'spectrogram' } },
  ],
};

export function generate({ boundsMm: b, params: p, audioData, progress }) {
  if (!audioData?.samples?.length) return [];
  const start = Math.min(p.startTimeSec, Math.max(0, audioData.duration - 0.5));
  const samples = audioSlice(audioData, start, p.durationSec);
  if (p.audioMode === 'circular') return circular(b, p, samples);
  if (p.audioMode === 'spectrogram') return spectro(b, p, samples, audioData.sampleRate, progress);
  if (p.audioMode === 'radialBars') return radialBars(b, p, samples);
  if (p.audioMode === 'freqRings') return freqRings(b, p, samples, audioData.sampleRate);
  if (p.audioMode === 'density') return density(b, p, samples);
  if (p.audioMode === 'oscilloscope') return oscilloscope(b, p, audioData);
  if (p.audioMode === 'pitch') return pitchCurve(b, p, samples, audioData.sampleRate);
  if (p.audioMode === 'rhythm') return rhythm(b, p, samples, audioData.sampleRate);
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

// ------------------------------------------------------------------ nye uttrykk

const TAU = Math.PI * 2;
const norm = (arr) => {
  let m = 0;
  for (const v of arr) m = Math.max(m, v);
  return m > 0 ? Array.from(arr, (v) => v / m) : Array.from(arr, () => 0);
};
const circleOf = (b, p) => {
  const cx = b.x + b.w * (p.centerX ?? 0.5);
  const cy = b.y + b.h * (p.centerY ?? 0.5);
  return { cx, cy, R: Math.min(b.w, b.h) / 2 };
};

/** Radiale søyler rundt et hull: lengden følger lydstyrken, som en sol eller et equalizer-hjul. */
function radialBars(b, p, samples) {
  const { cx, cy, R } = circleOf(b, p);
  const n = Math.max(8, Math.round(p.radialCount));
  const env = norm(smoothArray(envelope(samples, n).rms, p.smoothing * 0.5));
  const r0 = Math.max(2, (R * p.innerRadiusPct) / 100);
  const room = R - r0;
  const len = Math.min(p.amplitudeMm * 2.5, p.radialBoth ? Math.min(room, r0 * 0.9) : room);
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU - Math.PI / 2;
    const h = Math.max(0.3, env[i] * len);
    const ri = p.radialBoth ? r0 - h : r0;
    const ro = r0 + h;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const bw = Math.min(p.radialWidthMm, ((TAU * r0) / n) * 0.9);
    const strokes = bw < p.fillSpacingMm ? 1 : Math.max(2, Math.round(bw / p.fillSpacingMm) + 1);
    for (let s = 0; s < strokes; s++) {
      const off = strokes === 1 ? 0 : -bw / 2 + (bw * s) / (strokes - 1);
      const A = [cx + ux * ri - uy * off, cy + uy * ri + ux * off];
      const B = [cx + ux * ro - uy * off, cy + uy * ro + ux * off];
      lines.push(s % 2 ? [B, A] : [A, B]);
    }
  }
  return [{ layerIndex: 0, name: 'Radiale søyler', polylines: lines }];
}

/** Frekvensringer: hver ring er ett frekvensbånd (bass innerst), tiden går rundt med klokka. */
function freqRings(b, p, samples, sampleRate) {
  const { cx, cy, R } = circleOf(b, p);
  const rings = Math.max(2, Math.round(p.ringCount));
  const r0 = Math.max(1, (R * p.innerRadiusPct) / 100);
  const pitch = (R - r0) / rings;
  const n = Math.max(90, Math.min(900, Math.round((TAU * R) / 0.6)));
  const spec = spectrogram(samples, sampleRate, { frames: n, fftSize: 1024, bins: rings, minHz: p.minFreqHz, maxHz: p.maxFreqHz, smoothing: p.smoothing });
  const amp = Math.min(p.amplitudeMm, pitch * 1.25);
  const lines = [];
  // Ringene lukkes: de siste 4 % blandes mot starten så det ikke blir et hakk
  const blend = Math.max(2, Math.round(n * 0.04));
  for (let k = 0; k < rings; k++) {
    const base = r0 + pitch * (k + 0.5);
    const val = (i) => {
      const v = spec[i][k];
      if (i < n - blend) return v;
      const t = (i - (n - blend)) / blend;
      return v * (1 - t) + spec[0][k] * t;
    };
    const pl = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU - Math.PI / 2;
      const r = base + val(i % n) ** 2 * amp;
      pl.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    lines.push(pl);
  }
  return [{ layerIndex: 0, name: 'Frekvensringer', polylines: lines }];
}

/** Lydstyrke som linjetetthet: loddrette streker, tette der det er høyt og glisne der det er stille. */
function density(b, p, samples) {
  const rows = Math.max(1, Math.round(p.densityRows));
  const gapRow = rows > 1 ? Math.min(6, b.h * 0.03) : 0;
  const rowH = (b.h - gapRow * (rows - 1)) / rows;
  const per = Math.floor(samples.length / rows);
  const lo = Math.max(0.15, Math.min(p.densityMinMm, p.densityMaxMm));
  const hi = Math.max(lo, p.densityMaxMm);
  const lines = [];
  for (let r = 0; r < rows; r++) {
    const n = Math.max(20, Math.round(b.w / 0.1));
    const env = norm(smoothArray(envelope(samples.subarray(r * per, (r + 1) * per), n).rms, p.smoothing));
    const y0 = b.y + r * (rowH + gapRow);
    const y1 = y0 + rowH;
    // Gå langs raden; neste strek kommer når «avstanden» for lydstyrken her er gått
    let x = b.x;
    let k = 0;
    while (x <= b.x + b.w) {
      const i = Math.min(n - 1, Math.floor(((x - b.x) / b.w) * n));
      lines.push(k++ % 2 ? [[x, y1], [x, y0]] : [[x, y0], [x, y1]]);
      const e = Math.sqrt(env[i]);
      x += hi - (hi - lo) * e;
    }
  }
  return [{ layerIndex: 0, name: 'Linjetetthet', polylines: lines }];
}

/** Oscilloskop i X/Y-modus: lyden mot en forsinket kopi av seg selv (faseportrett). */
function oscilloscope(b, p, audio) {
  const { cx, cy, R } = circleOf(b, p);
  const sr = audio.sampleRate;
  const win = Math.max(8, Math.round((p.scopeWindowMs / 1000) * sr));
  const d = Math.max(1, Math.round((p.scopeDelayMs / 1000) * sr));
  const copies = Math.max(1, Math.round(p.scopeCopies));
  const start = Math.floor(Math.min(p.startTimeSec, Math.max(0, audio.duration - 0.2)) * sr);
  const lines = [];
  for (let c = 0; c < copies; c++) {
    const s0 = start + c * win;
    if (s0 + win + d >= audio.samples.length) break;
    const xs = smoothArray(audio.samples.subarray(s0, s0 + win), p.smoothing * 0.8);
    const ys = smoothArray(audio.samples.subarray(s0 + d, s0 + d + win), p.smoothing * 0.8);
    let m = 1e-9;
    for (let i = 0; i < win; i++) m = Math.max(m, Math.abs(xs[i]), Math.abs(ys[i]));
    const scale = (Math.min(R * 0.95, p.amplitudeMm * 4) * (1 - c / (copies + 0.5))) / m;
    // Tynn ut så punktene ligger minst 0,2 mm fra hverandre
    const pl = [];
    let last = null;
    for (let i = 0; i < win; i++) {
      const q = [cx + xs[i] * scale, cy - ys[i] * scale];
      if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) >= 0.2) {
        pl.push(q);
        last = q;
      }
    }
    if (pl.length > 1) lines.push(pl);
  }
  return [{ layerIndex: 0, name: 'Oscilloskop', polylines: lines }];
}

/** Tonehøyde: sterkeste frekvens per tidsramme (logaritmisk skala, lyse toner øverst). */
function pitchCurve(b, p, samples, sampleRate) {
  const n = Math.max(40, Math.min(1200, Math.round(b.w / 0.5)));
  const bins = 160;
  const spec = spectrogram(samples, sampleRate, { frames: n, fftSize: 2048, bins, minHz: p.minFreqHz, maxHz: p.maxFreqHz, smoothing: p.smoothing * 0.5 });
  const loud = norm(smoothArray(envelope(samples, n).rms, 0.6));
  const peak = spec.map((row) => {
    let bi = 0;
    for (let i = 1; i < bins; i++) if (row[i] > row[bi]) bi = i;
    // Parabeltilpasning for en jevnere kurve
    const a = row[bi - 1] ?? row[bi];
    const c = row[bi + 1] ?? row[bi];
    const den = a - 2 * row[bi] + c;
    return bi + (den < 0 ? (0.5 * (a - c)) / den : 0);
  });
  // Median over 5 rammer fjerner enkeltstående sprang
  const med = peak.map((_, i) => {
    const w = peak.slice(Math.max(0, i - 2), i + 3).sort((x, y) => x - y);
    return w[w.length >> 1];
  });
  const pad = Math.min(p.amplitudeMm / 2, b.h * 0.2);
  const yOf = (v) => b.y + b.h - pad - (v / (bins - 1)) * (b.h - 2 * pad);
  const xOf = (i) => b.x + ((i + 0.5) / n) * b.w;
  const on = (i) => loud[i] >= p.silenceLevel;
  const lines = [];
  const runs = [];
  let cur = [];
  let quiet = 0;
  for (let i = 0; i < n; i++) {
    if (on(i)) {
      // Korte pauser (opptil 3 rammer) bygges over, så melodien henger sammen
      if (quiet && quiet <= 3 && cur.length) for (let j = i - quiet; j < i; j++) cur.push(j);
      quiet = 0;
      cur.push(i);
    } else if (cur.length && ++quiet > 3) (runs.push(cur), (cur = []), (quiet = 0));
  }
  if (cur.length) runs.push(cur);
  // Store sprang (f.eks. en tromme midt i melodien) deler kurven i stedet for å tegne en loddrett strek
  const split = [];
  for (const run of runs) {
    let part = [run[0]];
    for (let k = 1; k < run.length; k++) {
      if (Math.abs(med[run[k]] - med[run[k - 1]]) > bins * 0.12) {
        split.push(part);
        part = [];
      }
      part.push(run[k]);
    }
    split.push(part);
  }
  for (const run of split) {
    if (run.length < 3) continue;
    const mid = run.map((i) => [xOf(i), yOf(med[i])]);
    if (p.pitchStyle === 'ticks') {
      run.forEach((i, k) => {
        if (k % 2) return;
        const h = Math.max(0.3, loud[i] * pad);
        const [x, y] = [xOf(i), yOf(med[i])];
        lines.push([[x, y - h], [x, y + h]]);
      });
      continue;
    }
    lines.push(mid);
    if (p.pitchStyle === 'ribbon') {
      const half = (i) => loud[i] * pad * 0.8;
      const top = run.map((i) => [xOf(i), yOf(med[i]) - half(i)]);
      const bot = run.map((i) => [xOf(i), yOf(med[i]) + half(i)]);
      lines.push([...top, ...bot.reverse(), top[0]]);
    }
  }
  return [{ layerIndex: 0, name: 'Tonehøyde', polylines: lines }];
}

/** Anslag (rytme): der lydstyrken øker brått. Gir tid og styrke (0..1) for hvert anslag. */
export function detectOnsets(samples, sampleRate, { minGapMs = 110, sensitivity = 0.5, floor = 0.1 } = {}) {
  const hop = Math.max(1, Math.round(sampleRate / 100)); // 10 ms
  const n = Math.max(4, Math.floor(samples.length / hop));
  const env = norm(envelope(samples, n).rms);
  const flux = env.map((v, i) => Math.max(0, v - (env[i - 1] ?? v)));
  const W = 25;
  const out = [];
  const gap = Math.max(1, Math.round(minGapMs / 10));
  let last = -Infinity;
  const fm = Math.max(...flux, 1e-9);
  for (let i = 1; i < n - 1; i++) {
    if (!(flux[i] >= flux[i - 1] && flux[i] > flux[i + 1])) continue;
    let mean = 0;
    let c = 0;
    for (let j = Math.max(0, i - W); j < Math.min(n, i + W); j++) (mean += flux[j]), c++;
    mean /= c;
    const thr = mean * (1 + 2.5 * (1 - sensitivity)) + fm * 0.04 * (1 - sensitivity);
    if (flux[i] < thr || env[i] < floor) continue;
    if (i - last < gap) {
      if (out.length && flux[i] > out[out.length - 1].raw) out[out.length - 1] = { t: i / n, raw: flux[i] };
      continue;
    }
    out.push({ t: i / n, raw: flux[i] });
    last = i;
  }
  const m = Math.max(1e-9, ...out.map((o) => o.raw));
  return out.map((o) => ({ t: o.t, strength: o.raw / m }));
}

function dot(cx, cy, r, style, fill) {
  const ring = [];
  const n = Math.max(16, Math.ceil((TAU * r) / 0.3));
  for (let i = 0; i <= n; i++) ring.push([cx + r * Math.cos((i / n) * TAU), cy + r * Math.sin((i / n) * TAU)]);
  if (style === 'ring') return [ring];
  const turns = Math.max(1, Math.ceil(r / (style === 'spiral' ? fill * 3 : fill)));
  const sp = [];
  const m = turns * 40;
  for (let i = 0; i <= m; i++) {
    const t = i / m;
    sp.push([cx + r * (1 - t) * Math.cos(t * turns * TAU), cy + r * (1 - t) * Math.sin(t * turns * TAU)]);
  }
  return style === 'spiral' ? [sp] : [[...ring, ...sp]];
}

/** Rytmeprikker: én prikk per anslag, størrelsen etter hvor kraftig anslaget er. */
function rhythm(b, p, samples, sampleRate) {
  const on = detectOnsets(samples, sampleRate, { minGapMs: p.minGapMs, sensitivity: p.sensitivity, floor: p.silenceLevel * 0.5 });
  const lines = [];
  const rMax = p.dotMaxMm / 2;
  const rOf = (s) => Math.max(0.3, rMax * (0.25 + 0.75 * s));
  if (p.rhythmLayout === 'circle') {
    const { cx, cy, R } = circleOf(b, p);
    const rings = Math.max(1, Math.round(p.rows));
    for (const o of on) {
      const pos = o.t * rings;
      const k = Math.min(rings - 1, Math.floor(pos));
      const rr = R - rMax - k * ((R - rMax) / (rings + 0.5));
      const a = (pos - k) * TAU - Math.PI / 2;
      lines.push(...dot(cx + rr * Math.cos(a), cy + rr * Math.sin(a), rOf(o.strength), p.dotStyle, p.fillSpacingMm));
    }
  } else if (p.rhythmLayout === 'grid') {
    const cell = p.dotMaxMm * 1.25;
    const cols = Math.max(1, Math.floor(b.w / cell));
    on.forEach((o, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const y = b.y + cell * (r + 0.5);
      if (y > b.y + b.h) return;
      lines.push(...dot(b.x + cell * (c + 0.5), y, rOf(o.strength), p.dotStyle, p.fillSpacingMm));
    });
  } else {
    const rows = Math.max(1, Math.round(p.rows));
    const rowH = b.h / rows;
    for (const o of on) {
      const pos = o.t * rows;
      const k = Math.min(rows - 1, Math.floor(pos));
      const x = b.x + rMax + (pos - k) * (b.w - 2 * rMax);
      const y = b.y + rowH * (k + 0.5);
      lines.push(...dot(x, y, Math.min(rOf(o.strength), rowH * 0.45), p.dotStyle, p.fillSpacingMm));
    }
  }
  return [{ layerIndex: 0, name: 'Rytme', polylines: lines }];
}
