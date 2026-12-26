// Løk, kål og kongler (core/bulbCut.js, core/cones.js, core/cutDemo.js), målt mot testbilder med fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulbCut, CUTS } from '../core/bulbCut.js';
import { CONES, makeCone } from '../core/cones.js';
import { coneDemo, cutDemo } from '../core/cutDemo.js';
import { insideRings } from '../core/fillEngine.js';
import { folder, foldLine, keepApart } from '../core/fold.js';
import { createNoise } from '../core/noise.js';
import { isClosed, length, resample } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const draw = (id, params = {}, image = null) => runPipeline({ generator: getGenerator(id), params: { ...defaultParams(getGenerator(id)), ...params }, globals: defaultGlobals(), inputs: { image } });
const lines = (r, i) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];
const total = (list) => list.reduce((s, pl) => s + length(pl), 0);
const onSheet = (r, why) => {
  const b = r.paper.boundsMm;
  assert.ok(r.layers.some((l) => l.polylines.length), why);
  for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > b.x - 0.1 && y > b.y - 0.1 && x < b.x + b.w + 0.1 && y < b.y + b.h + 0.1, why);
};
const cross = (a, b) => {
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  let n = 0;
  for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) if (side(a[i - 1], a[i], b[j - 1]) * side(a[i - 1], a[i], b[j]) < 0 && side(b[j - 1], b[j], a[i - 1]) * side(b[j - 1], b[j], a[i]) < 0) n++;
  return n;
};

test('folder: linjer side om side krysser ikke hverandre', () => {
  const f = folder({ noise: createNoise(3), seed: 7, size: 20, amount: 1, calm: () => 1 });
  const rows = Array.from({ length: 8 }, (_, k) => foldLine(resample([[0, k * 3], [120, k * 3]], 1), f, 0.3));
  for (let i = 1; i < rows.length; i++) assert.equal(cross(rows[i - 1], rows[i]), 0, `linje ${i}`);
  assert.ok(length(rows[3]) > 160, 'linjene folder seg');
  const [kept] = keepApart([[[[0, 0], [50, 0]], [[0, 0.1], [50, 0.1]], [[0, 2], [50, 2]]]], 0.5);
  assert.equal(kept.length, 2);
});

test('løk og kål: ringene er lukket, og flere vekstpunkter gir ringer rundt hvert', () => {
  const cut = (o) => bulbCut({ center: [0, 0], radius: 80, rng: createRng(2), noise: createNoise(2), ...o });
  const one = cut({ kind: 'onion', level: 2 });
  assert.ok(one.lines.every((pl) => isClosed(pl, 0.01)));
  assert.equal(one.core.length, 1);
  assert.equal(cut({ kind: 'onion', level: 2, centers: 3 }).core.length, 3);
  assert.ok(cut({ kind: 'cabbage', level: 3 }).lines.length > cut({ kind: 'cabbage', level: 1 }).lines.length * 2);
});

test('kongler: spiralene krysser hverandre med det antallet arten har', () => {
  for (const [species, { m, n }] of Object.entries(CONES)) {
    const c = makeCone({ species, size: 200, tilt: 1, open: 0.3, level: 1, rng: createRng(1) });
    assert.ok(c.spirals[0].length >= m && c.spirals[1].length >= n * 0.8, `${species}: ${c.spirals.map((s) => s.length)}`);
  }
});

test('kongler: skjellene foran dekker dem bak', () => {
  const c = makeCone({ species: 'pine', size: 200, level: 3, rng: createRng(5) });
  assert.ok(c.scales.length > 40);
  // Ingen riller tegnes inni det synlige feltet til et skjell som ligger foran
  const first = c.scales.slice(0, 12).map((s) => s.ring);
  const own = c.scales.slice(12).flatMap((s) => s.front.length);
  assert.ok(own.some((k) => k > 1));
  const inside = c.lines.slice(40).flat().filter(([x, y]) => first.some((r) => insideRings([r], x, y))).length;
  assert.ok(inside / c.lines.slice(40).flat().length < 0.05, String(inside));
});

test('løk, kål og kongler: alle slag og oppsett blir på arket og er like hver gang', () => {
  for (const kind of [...Object.keys(CUTS), 'mixed']) for (const o of [{}, { count: 5, detail: '4', fantasy: 100 }, { foldPct: 250, layersPct: 250, detail: '2', cutFill: 'parallel' }]) {
    const r = draw('bulbCut', { kind, ...o });
    onSheet(r, kind);
    assert.deepEqual(draw('bulbCut', { kind, ...o }).layers, r.layers);
  }
  for (const species of [...Object.keys(CONES), 'mixed']) for (const o of [{ openPct: 100 }, { count: 5, tiltDeg: 40, openPct: 30, fantasy: 100 }, { tiltDeg: 90, turnDeg: 90, spirals: 'both', pair: '13:21', coneFill: 'parallel', detail: '4' }]) {
    const r = draw('cones', { species, ...o });
    onSheet(r, species);
    assert.deepEqual(draw('cones', { species, ...o }).layers, r.layers);
  }
});

test('snitt og kongler i foto: linjene leses der de er', () => {
  for (const [id, demo, least] of [['bulbCut', cutDemo('onion', 500, 500), 0.85], ['bulbCut', cutDemo('cabbage', 700, 700), 0.6], ['cones', coneDemo('pine', 480, 600), 0.6], ['cones', coneDemo('below', 480, 600), 0.55]]) {
    const r = draw(id, { source: 'photo' }, demo);
    onSheet(r, demo.id);
    const { place } = r.layers.find((l) => l.photo).photo;
    const k = place.w / demo.width;
    const near = new Set();
    for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of resample(pl, k)) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) near.add(`${Math.round((x - place.x) / k) + a},${Math.round((y - place.y) / k) + b}`);
    const truth = demo.truth.lines.flatMap((pl) => resample(pl, 2));
    const hit = truth.filter(([x, y]) => near.has(`${Math.round(x)},${Math.round(y)}`)).length / truth.length;
    if (process.env.VIS) console.log(demo.id, hit);
    assert.ok(hit > least, `${demo.id}: ${hit}`);
  }
});

test('snitt og kongler: fiktiv del ligger i eget lag, og et tomt bilde gir ingen feil', () => {
  for (const [id, demo] of [['bulbCut', cutDemo('onion', 360, 360)], ['cones', coneDemo('pine', 360, 450)]]) {
    for (const fiction of ['echo', 'split']) {
      const r = draw(id, { source: 'photo', fiction }, demo);
      assert.ok(total(lines(r, 5)) > 100, `${id} ${fiction}`);
      onSheet(r, id);
      const blank = { id: 'x', width: 60, height: 60, data: new Uint8ClampedArray(14400).fill(120) };
      assert.ok(draw(id, { source: 'photo', fiction }, blank).layers);
    }
  }
});
