// Rensing av foto (core/photoClean.js), målt mot testbilder der programmet vet hvordan bildet skal bli.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanDemo } from '../core/cleanDemo.js';
import { toChannel, toLuminance } from '../core/imageFilters.js';
import { CLEAN_FIELDS, CLEAN_KINDS, CLEAN_PRESETS, cleanPhoto, dotPeriod, glareMask, suggestClean } from '../core/photoClean.js';
import { cleanFix, defaultFix, straighten } from '../core/straighten.js';
import { thinDemo } from '../core/thinDemo.js';

const [W, H] = [540, 660];
const off = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) if (i % 4 < 3) s += (a[i] - b[i]) ** 2; return Math.sqrt(s / (a.length * 0.75)); };

test('avstanden mellom trykkpunktene finnes, og vanlige bilder får ingen', () => {
  const d = cleanDemo('print', W, H);
  assert.ok(Math.abs(dotPeriod(toLuminance(d.data, W, H), W, H) - d.truth.period) < 0.5);
  for (const img of [cleanDemo('glass', W, H), cleanDemo('faded', W, H), thinDemo('granite', 420, 420)]) assert.equal(dotPeriod(toLuminance(img.data, img.width, img.height), img.width, img.height), null);
});

test('striper er ikke trykkpunkter', () => {
  const lum = Float32Array.from({ length: 300 * 300 }, (_, i) => 0.5 + 0.4 * Math.sin((i % 300) * 1.1 + Math.floor(i / 300) * 0.3));
  assert.equal(dotPeriod(lum, 300, 300), null);
});

test('forslaget passer til bildet', () => {
  for (const kind of ['print', 'glass', 'faded']) assert.equal(suggestClean(cleanDemo(kind, W, H)), kind);
});

test('hvert bilde kommer nærmere slik det skal være', () => {
  for (const [kind, most] of [['print', 0.5], ['glass', 0.65], ['faded', 0.85]]) {
    const d = cleanDemo(kind, W, H);
    const out = cleanPhoto(d, { clean: kind, ...CLEAN_PRESETS[kind] });
    const [was, is] = [off(d.data, d.truth.data), off(out.data, d.truth.data)];
    assert.ok(is < was * most, `${kind}: ${was.toFixed(1)} -> ${is.toFixed(1)}`);
  }
});

test('trykkpunktene forsvinner, men kanten på krukka står', () => {
  const d = cleanDemo('print', W, H);
  const out = cleanPhoto(d, { clean: 'print', ...CLEAN_PRESETS.print });
  const lum = (img) => toLuminance(img.data, W, H);
  const spread = (l, x0, y0) => { const v = []; for (let y = y0; y < y0 + 24; y++) for (let x = x0; x < x0 + 24; x++) v.push(l[y * W + x]); const m = v.reduce((s, q) => s + q, 0) / v.length; return Math.sqrt(v.reduce((s, q) => s + (q - m) ** 2, 0) / v.length); };
  const [a, b] = [lum(d), lum(out)];
  const [x, y] = [Math.round(W * 0.14), Math.round(H * 0.3)]; // veggen
  assert.ok(spread(b, x, y) < spread(a, x, y) * 0.12);
  // Papiret er hvitt også inn mot bokryggen
  const paper = (px) => out.data.slice((Math.round(H * 0.5) * W + px) * 4, (Math.round(H * 0.5) * W + px) * 4 + 3);
  for (const px of [20, W - 20]) assert.ok(Math.min(...paper(px)) > 215, `${px}: ${paper(px)}`);
});

test('gjenskinn: flekkene finnes, papir og lyse ting regnes ikke med', () => {
  const ch = (img) => [0, 1, 2].map((c) => toChannel(img.data, W, H, c));
  const d = cleanDemo('glass', W, H);
  const mask = glareMask(ch(d), W, H);
  for (const [u, v] of d.truth.spots) assert.ok(mask[Math.round(v * H) * W + Math.round(u * W)] > 0.95);
  assert.ok(mask.reduce((s, v) => s + v, 0) / mask.length < 0.1);
  assert.ok(!glareMask(ch({ data: cleanDemo('print', W, H).truth.data }), W, H).some((v) => v > 0.5));
});

test('bare rens: ingenting flyttes, og oppsettet tåler å bli lagret', () => {
  const d = cleanDemo('faded', 300, 360);
  const flat = straighten(d, defaultFix('flat'));
  assert.deepEqual([flat.width / flat.height, flat.data.length], [300 / 360, flat.width * flat.height * 4]);
  assert.equal(cleanPhoto(d, defaultFix('flat')), d); // vanlig foto er urørt
  const fix = { ...defaultFix('quad'), clean: 'print', ...CLEAN_PRESETS.print };
  assert.deepEqual(cleanFix(JSON.parse(JSON.stringify(fix)), 300, 360), fix);
  assert.equal(cleanFix({ mode: 'flat', clean: 'noe', cleanDots: 900 }).clean, 'none');
  for (const k of CLEAN_KINDS) for (const f of CLEAN_FIELDS.slice(1)) assert.ok(CLEAN_PRESETS[k][f.key] >= f.min && CLEAN_PRESETS[k][f.key] <= f.max);
});
