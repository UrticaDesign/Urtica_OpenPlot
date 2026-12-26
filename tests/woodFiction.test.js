// «Kun bilde» og «fiktiv del» i Årringer fra foto (core/woodFiction.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endgrainDemo } from '../core/endgrainDemo.js';
import { plankDemo } from '../core/plankDemo.js';
import { divide, dream, growRings, ringWidths, weld } from '../core/woodFiction.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';
import { length } from '../core/polyline.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams } from '../generators/index.js';
import * as woodPhoto from '../generators/woodPhoto.js';

const gen = woodPhoto; // fotodelen av «Treverk og årringer»
const log = endgrainDemo('pine', 500);
const board = plankDemo('cathedral', 420, 600);
const draw = (image, params = {}, globals = {}) => runPipeline({ generator: gen, params: { ...defaultParams(gen), ...params }, globals: { ...defaultGlobals(), ...globals }, inputs: { image } });
const lines = (r, i) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];
const tools = () => ({ rng: createRng(1), noise: createNoise(1) });

test('kun bilde: ingen fiktive lag', () => {
  for (const r of [draw(log), draw(board, { cut: 'plank' })]) assert.ok(r.layers.every((l) => l.layerIndex < 3 || !l.polylines.length));
});

test('veden fortsetter ut over arket, og fotoets linjer røres ikke av fantasien', () => {
  for (const [image, cut] of [[log, 'end'], [board, 'plank']]) {
    const calm = draw(image, { cut, fiction: 'grow', fantasy: 0 });
    const wild = draw(image, { cut, fiction: 'grow', fantasy: 100 });
    assert.deepEqual(lines(calm, 0), lines(wild, 0), `${cut}: fotolaget er likt`);
    assert.notDeepEqual(lines(calm, 3), lines(wild, 3));
    const b = calm.paper.boundsMm;
    for (const r of [calm, wild]) {
      const pts = lines(r, 3).flat();
      for (const [x, y] of pts) assert.ok(x >= b.x - 0.01 && y >= b.y - 0.01 && x <= b.x + b.w + 0.01 && y <= b.y + b.h + 0.01);
      // Alle fire hjørnene er dekket
      for (const [x, y] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) assert.ok(pts.some((q) => Math.hypot(q[0] - x, q[1] - y) < 22), `${cut}: tomt hjørne`);
    }
  }
});

test('delt ark: fotoet på den ene siden, den fiktive delen på den andre', () => {
  const r = draw(log, { fiction: 'split', splitSoftMm: 0, splitPct: 50, splitDeg: 0, fantasy: 60, splitLine: true });
  const b = r.paper.boundsMm;
  const mid = b.x + b.w / 2;
  for (const pl of lines(r, 0)) for (const q of pl) assert.ok(q[0] <= mid + 0.05);
  assert.ok(lines(r, 3).flat().some((q) => q[0] > mid + 20));
  assert.equal(lines(r, 4).length, 1);
});

test('treet som planke bruker årringbreddene, og samme variant gir samme tegning', () => {
  const a = draw(log, { fiction: 'twin' });
  assert.ok(lines(a, 3).length > 5);
  assert.equal(lines(a, 0).length, 0);
  assert.deepEqual(lines(a, 3), lines(draw(log, { fiction: 'twin' }), 3));
  assert.notDeepEqual(lines(a, 3), lines(draw(log, { fiction: 'twin', variation: 2 }), 3));
});

test('halv stokk: det som mangler i bildet, tegnes bare i den fiktive delen', () => {
  const only = draw(log, {}, { cropRightPct: 42 });
  const b = only.paper.boundsMm;
  for (const l of only.layers) for (const pl of l.polylines) for (const [x] of pl) assert.ok(x <= b.x + b.w + 0.05);
  const more = draw(log, { fiction: 'grow', fantasy: 0 }, { cropRightPct: 42 });
  const pith = more.layers.find((l) => l.photo).photo;
  const edge = pith.place.x + pith.place.w;
  assert.ok(lines(more, 0).flat().every((q) => q[0] <= edge + 0.1));
  assert.ok(lines(more, 3).flat().some((q) => q[0] > edge && Math.hypot(q[0] - pith.pith[0], q[1] - pith.pith[1]) < pith.place.h * 0.3), 'den manglende halvdelen er fylt ut');
});

test('nye årringer krysser ikke, og forskyvningen bretter ikke arket', () => {
  const outer = new Float32Array(360).fill(50);
  const widths = ringWidths([new Float32Array(360).fill(5), new Float32Array(360).fill(8), new Float32Array(360).fill(12)]);
  assert.deepEqual(widths, [5, 3, 4]);
  const rings = growRings(outer, widths, 200, { ...tools(), minWidth: 1 });
  let prev = outer;
  for (const r of rings) {
    assert.ok(r.every((v, k) => v > prev[k]));
    prev = r;
  }
  assert.ok(Math.min(...prev) >= 200);
  const warp = dream(1, tools());
  for (let x = 0; x < 200; x += 5)
    for (let y = 0; y < 200; y += 5) {
      const [a, b, c] = [warp(x, y, 1), warp(x + 0.1, y, 1), warp(x, y + 0.1, 1)];
      assert.ok((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0, `brett ved ${x}, ${y}`);
    }
});

test('linjer deles i grensen uten å miste noe, og skjøtes ende mot ende', () => {
  const ring = Array.from({ length: 101 }, (_, i) => [10 * Math.cos((i / 100) * Math.PI * 2), 10 * Math.sin((i / 100) * Math.PI * 2)]);
  ring[100] = [...ring[0]];
  const { yes, no } = divide([ring], (x) => x > 0);
  assert.equal(yes.length, 1);
  assert.equal(no.length, 1);
  assert.ok(Math.abs(length(yes[0]) + length(no[0]) - length(ring)) < 0.05);
  assert.equal(weld([...yes, ...no]).length, 1);
  assert.equal(weld([[[0, 0], [1, 0]], [[5, 5], [6, 6]]]).length, 2);
});
