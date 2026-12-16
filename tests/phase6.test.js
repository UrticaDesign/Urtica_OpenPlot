import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getGenerator, defaultParams } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { makeSky, localToUtc, starCount, gmstDeg, julianDate } from '../core/starCatalog.js';
import { createDemoAudio, envelope, spectrogram, fft, audioSlice } from '../core/audioSampler.js';

test('siderisk tid og presesjon: kjente verdier', () => {
  // GMST 2000-01-01 12:00 UT = 280,46°
  assert.ok(Math.abs(gmstDeg(julianDate(Date.UTC(2000, 0, 1, 12))) - 280.46) < 0.01);
  // Polarstjernen står omtrent like høyt som breddegraden
  const sky = makeSky(59.91, 10.75, Date.UTC(2026, 11, 24, 21));
  const [alt] = sky.horizon(37.95, 89.26);
  assert.ok(Math.abs(alt - 59.91) < 1.2, `Polaris ${alt}`);
  // Canopus står aldri over horisonten i Tromsø
  for (let h = 0; h < 24; h += 2) assert.ok(makeSky(69.65, 18.96, Date.UTC(2026, 0, 15, h)).horizon(95.99, -52.7)[0] < 0);
  assert.equal(starCount(6.5), 8874);
  assert.ok(starCount(5) > 1500 && starCount(5) < 1700);
});

test('lokal tid med sommertid', () => {
  assert.equal(new Date(localToUtc(2026, 12, 24, 22, 0)).toISOString(), '2026-12-24T21:00:00.000Z');
  assert.equal(new Date(localToUtc(2026, 7, 1, 12, 0)).toISOString(), '2026-07-01T10:00:00.000Z');
  // Sommertid begynner siste søndag i mars (29. mars 2026) kl. 02 norsk tid
  assert.equal(new Date(localToUtc(2026, 3, 29, 1, 30)).toISOString(), '2026-03-29T00:30:00.000Z');
  assert.equal(new Date(localToUtc(2026, 3, 29, 3, 30)).toISOString(), '2026-03-29T01:30:00.000Z');
  assert.equal(new Date(localToUtc(2026, 7, 1, 12, 0, 'utc')).toISOString(), '2026-07-01T12:00:00.000Z');
});

test('FFT, omhylling og spektrogram', () => {
  const re = Float32Array.from({ length: 16 }, (_, i) => Math.sin((2 * Math.PI * 3 * i) / 16));
  const im = new Float32Array(16);
  fft(re, im);
  const mags = Array.from(re, (r, i) => Math.hypot(r, im[i]));
  assert.equal(mags.indexOf(Math.max(...mags.slice(0, 8))), 3);
  const a = createDemoAudio(4);
  const e = envelope(a.samples, 50);
  assert.ok(Math.max(...e.rms) <= 1 + 1e-6 && Math.max(...e.max) <= 1 + 1e-6);
  // En ren 440 Hz-tone gir toppen i bøtta nær 440 Hz
  const sr = 11025;
  const tone = Float32Array.from({ length: sr }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / sr));
  const [row] = spectrogram(tone, sr, { frames: 1, bins: 100, minHz: 100, maxHz: 4000, fftSize: 2048 });
  const peak = row.indexOf(Math.max(...row));
  const hz = 100 * (4000 / 100) ** ((peak + 0.5) / 100);
  assert.ok(Math.abs(hz - 440) < 30, `topp ved ${hz} Hz`);
  assert.equal(audioSlice(a, 1, 2).length, 2 * a.sampleRate);
});

const within = (r, pad = 1e-6) => {
  const { x, y, w, h } = r.paper.boundsMm;
  for (const l of r.layers) for (const pl of l.polylines) for (const [px, py] of pl) {
    assert.ok(Number.isFinite(px) && Number.isFinite(py));
    assert.ok(px >= x - pad && px <= x + w + pad && py >= y - pad && py <= y + h + pad);
  }
};

test('lydbølger: alle uttrykk og stiler gir linjer innenfor marg', () => {
  const gen = getGenerator('audioWave');
  const audioData = createDemoAudio(6);
  const globals = { ...defaultGlobals(), seed: 3 };
  const none = runPipeline({ generator: gen, params: defaultParams(gen), globals });
  assert.equal(none.stats.total.polylines, 0);
  for (const audioMode of ['waveform', 'circular', 'spectrogram'])
    for (const style of ['bars', 'continuous', 'mirrored-envelope'])
      for (const circularStyle of ['spiral', 'rings']) {
        const params = { ...defaultParams(gen), audioMode, waveformStyle: style, circularStyle, rows: 3, startTimeSec: 1 };
        const r = runPipeline({ generator: gen, params, globals, inputs: { audioData } });
        assert.ok(r.stats.total.polylines > 0, `${audioMode}/${style}/${circularStyle}`);
        within(r);
      }
});

test('stjernekart og testark på alle formater', () => {
  for (const id of ['starMap', 'penTest'])
    for (const paperFormat of ['A5', 'A4', 'A3'])
      for (const orientation of ['portrait', 'landscape']) {
        const gen = getGenerator(id);
        const r = runPipeline({ generator: gen, params: { ...defaultParams(gen), showGrid: true, showMilkyWayOutline: true, showConstellationNames: true }, globals: { ...defaultGlobals(), paperFormat, orientation } });
        assert.ok(r.stats.total.polylines > 50, `${id} ${paperFormat} ${orientation}`);
        within(r, 0.01);
      }
});
