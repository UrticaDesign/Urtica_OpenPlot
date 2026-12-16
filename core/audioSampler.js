// core/audioSampler.js
// Lydanalyse for lydgeneratorene: utsnitt, amplitude-omhylling og FFT-spektrogram. DOM-fri, så den
// kjører i Web Workeren. Selve dekodingen av lydfiler og opptak skjer i core/audioLoader.js.
//
// Lyddata: { id, name, sampleRate, samples: Float32Array (mono, −1..1), duration }

export const AUDIO_RATE = 11025; // nok for form og spekter opp til ~5,5 kHz, og lite å sende

/** Utsnitt [startSec, startSec + durationSec), klippet til lydens lengde. */
export function audioSlice(audio, startSec, durationSec) {
  const sr = audio.sampleRate;
  const n = audio.samples.length;
  const a = Math.max(0, Math.min(n - 1, Math.floor(startSec * sr)));
  const b = Math.max(a + 1, Math.min(n, Math.floor((startSec + durationSec) * sr)));
  return audio.samples.subarray(a, b);
}

/**
 * Deler signalet i n like biter og gir min, maks og RMS for hver, normalisert slik at
 * den høyeste toppen er 1.
 */
export function envelope(samples, n) {
  const min = new Float32Array(n);
  const max = new Float32Array(n);
  const rms = new Float32Array(n);
  const len = samples.length;
  let peak = 1e-9;
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * len) / n);
    const b = Math.max(a + 1, Math.floor(((i + 1) * len) / n));
    let lo = 0;
    let hi = 0;
    let sq = 0;
    for (let j = a; j < b && j < len; j++) {
      const v = samples[j];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
      sq += v * v;
    }
    min[i] = lo;
    max[i] = hi;
    rms[i] = Math.sqrt(sq / Math.max(1, b - a));
    peak = Math.max(peak, hi, -lo);
  }
  let rpeak = 1e-9;
  for (let i = 0; i < n; i++) rpeak = Math.max(rpeak, rms[i]);
  for (let i = 0; i < n; i++) {
    min[i] /= peak;
    max[i] /= peak;
    rms[i] /= rpeak;
  }
  return { min, max, rms };
}

/** Eksponentiell utjevning fram og tilbake (uten faseforskyvning), s = 0..0.99. */
export function smoothArray(arr, s) {
  if (s <= 0) return arr;
  const out = Float32Array.from(arr);
  for (let i = 1; i < out.length; i++) out[i] = out[i - 1] * s + out[i] * (1 - s);
  for (let i = out.length - 2; i >= 0; i--) out[i] = out[i + 1] * s + out[i] * (1 - s);
  return out;
}

/** Radix-2 FFT på stedet (re, im har lengde 2^k). */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

/**
 * Spektrogram: `frames` tidsrammer jevnt fordelt over utsnittet, hver med `bins` verdier
 * (0..1, desibelskala) fra minHz til maxHz på logaritmisk frekvensakse.
 * smoothing (0..0.95) jevner ut over tid slik Web Audio sin AnalyserNode gjør.
 */
export function spectrogram(samples, sampleRate, { frames = 60, fftSize = 1024, bins = 200, minHz = 40, maxHz = 5000, smoothing = 0.5, floorDb = -70 } = {}) {
  const N = fftSize;
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  const nyq = sampleRate / 2;
  const hi = Math.min(maxHz, nyq * 0.98);
  const lo = Math.max(1, Math.min(minHz, hi / 2));
  // Frekvens for hver utgangsbøtte (logaritmisk), og hvilke FFT-bøtter den dekker
  const edges = Array.from({ length: bins + 1 }, (_, i) => lo * (hi / lo) ** (i / bins));
  const out = [];
  let prev = null;
  let peakDb = -Infinity;
  const raw = [];
  for (let f = 0; f < frames; f++) {
    const center = Math.floor(((f + 0.5) / frames) * samples.length);
    const start = center - N / 2;
    for (let i = 0; i < N; i++) {
      const j = start + i;
      re[i] = j >= 0 && j < samples.length ? samples[j] * win[i] : 0;
      im[i] = 0;
    }
    fft(re, im);
    const mag = new Float32Array(N / 2);
    for (let k = 0; k < N / 2; k++) mag[k] = Math.hypot(re[k], im[k]) / N;
    const row = new Float32Array(bins);
    for (let b = 0; b < bins; b++) {
      const k0 = (edges[b] / nyq) * (N / 2);
      const k1 = (edges[b + 1] / nyq) * (N / 2);
      let v = 0;
      if (k1 - k0 < 1) {
        // Smal bøtte: interpoler mellom FFT-bøttene
        const k = (k0 + k1) / 2;
        const i0 = Math.floor(k);
        const t = k - i0;
        v = (mag[i0] || 0) * (1 - t) + (mag[i0 + 1] || 0) * t;
      } else {
        for (let k = Math.floor(k0); k < Math.ceil(k1); k++) v = Math.max(v, mag[k] || 0);
      }
      row[b] = v;
    }
    if (prev && smoothing > 0) for (let b = 0; b < bins; b++) row[b] = prev[b] * smoothing + row[b] * (1 - smoothing);
    prev = row;
    raw.push(row);
  }
  for (const row of raw) for (const v of row) peakDb = Math.max(peakDb, 20 * Math.log10(v + 1e-12));
  for (const row of raw) {
    const r = new Float32Array(bins);
    for (let b = 0; b < bins; b++) r[b] = Math.max(0, (20 * Math.log10(row[b] + 1e-12) - (peakDb + floorDb)) / -floorDb);
    out.push(r);
  }
  return out;
}

/**
 * Demolyd (ingen fil trengs): en kort melodi med overtoner, anslag og en trommerytme,
 * så lydgeneratorene viser noe med en gang. Deterministisk.
 */
export function createDemoAudio(seconds = 10, sampleRate = AUDIO_RATE) {
  const n = Math.floor(seconds * sampleRate);
  const s = new Float32Array(n);
  const notes = [0, 4, 7, 12, 7, 4, 2, 5, 9, 14, 9, 5, 0, 7, 12, 16, 12, 7, -5, 2, 7, 11, 7, 2];
  const beat = 0.42;
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const k = Math.floor(t / beat);
    const tn = t - k * beat;
    const f = 220 * 2 ** (notes[k % notes.length] / 12);
    const env = Math.min(1, tn * 60) * Math.exp(-tn * 4.5);
    let v = 0;
    for (let h = 1; h <= 5; h++) v += (Math.sin(2 * Math.PI * f * h * t) / h) * (h === 2 ? 0.6 : 1);
    v *= env * 0.35;
    // Bass på hvert fjerde slag og en hi-hat imellom
    const bt = t % (beat * 4);
    v += Math.sin(2 * Math.PI * 55 * t) * Math.exp(-bt * 3) * 0.35;
    const ht = t % (beat / 2);
    v += rnd() * Math.exp(-ht * 60) * 0.12;
    // Lang crescendo og decrescendo over hele lyden
    v *= 0.35 + 0.65 * Math.sin((Math.PI * t) / seconds);
    s[i] = v;
  }
  return { id: 'demo-audio', name: 'demo', sampleRate, samples: s, duration: seconds };
}
