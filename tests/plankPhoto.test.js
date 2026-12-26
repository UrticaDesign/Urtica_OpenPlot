// Årringer fra foto av planke (core/woodGrain.js): linjene måles mot testbilder der fasiten er kjent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plankDemo, PLANK_DEMOS } from '../core/plankDemo.js';
import { flowLines, readGrain, traceRidges } from '../core/woodGrain.js';
import { toLuminance } from '../core/imageFilters.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams } from '../generators/index.js';
import * as woodPhoto from '../generators/woodPhoto.js';

const gen = woodPhoto; // fotodelen av «Treverk og årringer»
const demos = Object.fromEntries(Object.keys(PLANK_DEMOS).map((k) => [k, plankDemo(k, 490, 700)]));
const draw = (kind, params = {}, globals = {}) =>
  runPipeline({ generator: gen, params: { ...defaultParams(gen), cut: 'plank', ...params }, globals: { ...defaultGlobals(), ...globals }, inputs: { image: demos[kind] } });
const lines = (r, i = 0) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];
const read = (im, o = {}) => readGrain(toLuminance(im.data, im.width, im.height), im.width, im.height, { finePx: 4, ...o });

test('linjene ligger i sommerveden, og årsgrensene blir funnet', () => {
  for (const kind of Object.keys(demos)) {
    const im = demos[kind];
    const { width: W, height: H, truth } = im;
    const found = traceRidges(read(im), { sensitivity: 0.5, gapPx: 4, minPx: 20, jumpPx: 8 }).map((q) => q.line);
    let ok = 0;
    let all = 0;
    const near = new Set();
    for (const [x, y] of found.flat()) {
      near.add(`${x >> 3},${y >> 3}`);
      if (truth.inKnot(x, y)) continue;
      const f = truth.age(x, y) % 1;
      all++;
      if (f > 0.5 || f < 0.1) ok++;
    }
    assert.ok(ok / all > 0.93, `${kind}: ${((100 * ok) / all).toFixed(0)} % av linjene ligger i sommerveden`);
    let hit = 0;
    let total = 0;
    for (let y = 20; y < H - 20; y += 20)
      for (let x = 10; x < W - 10; x++) {
        if (truth.inKnot(x, y) || Math.floor(truth.age(x, y) + 0.15) === Math.floor(truth.age(x + 1, y) + 0.15)) continue;
        total++;
        const c = [-1, 0, 1];
        if (c.some((i) => c.some((j) => near.has(`${(x >> 3) + i},${(y >> 3) + j}`)))) hit++;
      }
    assert.ok(hit / total > 0.88, `${kind}: ${((100 * hit) / total).toFixed(0)} % av årsgrensene er funnet`);
  }
});

test('fiberretningen finnes selv, og støy uten fibrer gir lav tydelighet', () => {
  for (const im of Object.values(demos)) {
    const g = read(im);
    assert.ok(Math.abs(Math.sin(g.angle)) > 0.97, 'loddrette fibrer');
    assert.ok(g.clarity > 0.7);
  }
  let v = 999;
  const noise = new Float32Array(300 * 400).map(() => 0.35 + (((v = (v * 1103515245 + 12345) & 0x7fffffff) >> 12) % 90) / 255);
  assert.ok(readGrain(noise, 300, 400, { finePx: 4 }).clarity < 0.4);
});

test('jevne linjer langs fibrene holder avstand', () => {
  const list = flowLines(read(demos.cathedral), { gapPx: 8, darkness: 0, minPx: 10 });
  assert.ok(list.length > 20);
  const pts = list.flatMap((line, id) => line.filter((_, i) => i % 3 === 0).map((q) => [...q, id]));
  let close = 0;
  for (let i = 0; i < pts.length; i += 7) if (pts.some((q) => q[2] !== pts[i][2] && Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]) < 8 * 0.4)) close++;
  assert.equal(close, 0);
});

test('alle måtene å tegne på gir linjer på arket, og samme bilde gir samme tegning', () => {
  for (const method of ['ridges', 'flow', 'contours'])
    for (const detail of ['1', '4']) {
      const r = draw('faint', { method, detail });
      assert.ok(lines(r).length > 3, `${method} ${detail}`);
      const { x, y, w, h } = r.paper.boundsMm;
      for (const l of r.layers) for (const pl of l.polylines) for (const q of pl) assert.ok(q[0] >= x - 0.01 && q[1] >= y - 0.01 && q[0] <= x + w + 0.01 && q[1] <= y + h + 0.01);
    }
  assert.deepEqual(lines(draw('faint')), lines(draw('faint')));
  assert.ok(lines(draw('cathedral', { detail: '4' }), 1).length > 20, 'fibrer på nivå 4');
});

test('planke på et bord: bakgrunnen leses ikke, og ytterkanten tegnes', () => {
  const im = demos.quarter;
  const W = 700;
  const H = 900;
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let p = 0; p < data.length; p += 4) (data[p] = 60), (data[p + 1] = 70), (data[p + 2] = 80);
  for (let y = 0; y < im.height; y++) data.set(im.data.subarray(y * im.width * 4, (y + 1) * im.width * 4), ((y + 100) * W + 105) * 4);
  const r = runPipeline({ generator: gen, params: { ...defaultParams(gen), cut: 'plank' }, globals: defaultGlobals(), inputs: { image: { id: 'bord', data, width: W, height: H } } });
  assert.equal(lines(r, 2).length, 1);
  const b = r.paper.boundsMm;
  for (const pl of lines(r)) for (const [x] of pl) assert.ok(x > b.x + b.w * 0.14 && x < b.x + b.w * 0.86, 'linje utenfor planken');
});
