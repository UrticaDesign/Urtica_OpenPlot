import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, defaultParams } from '../generators/index.js';
import { formatEdit, parseEdits } from '../generators/connectedSketch.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';

const g = GENERATORS.find((x) => x.meta.id === 'connectedSketch');
const B = { x: 10, y: 10, w: 120, h: 160 };
// Hvitt papir, to røde sirkler langt fra hverandre, en blå stripe og en mørk flekk
const img = {
  sampleChannel(x, y, c) {
    const red = Math.hypot(x - 40, y - 40) < 15 || Math.hypot(x - 100, y - 130) < 12;
    const blue = y > 80 && y < 95;
    const dark = Math.hypot(x - 100, y - 40) < 10;
    const rgb = dark ? [0.1, 0.1, 0.1] : red ? [0.85, 0.15, 0.15] : blue ? [0.2, 0.3, 0.8] : [0.97, 0.97, 0.95];
    return rgb['rgb'.indexOf(c)];
  },
  sampleDarkness: () => 0,
};
const run = (extra = {}) => g.generate({ boundsMm: B, params: { ...defaultParams(g), ...extra }, imageSampler: img, rng: createRng(1), noise: createNoise(1) });

test('sammenhengende skisse: hvert lag er én linje, og to røde klatter kobles med én tråd', () => {
  for (const threadMode of ['contour', 'hidden', 'shortest']) {
    const L = run({ threadMode });
    assert.equal(L.length, 3, threadMode);
    for (const l of L) assert.equal(l.polylines.length, 1, `${threadMode} ${l.name}`);
    const red = L.find((l) => l.patches.length === 2);
    assert.ok(red, threadMode);
    assert.equal(red.threads.length, 1);
    assert.ok(red.threads[0].lengthMm > 40 && red.threads[0].lengthMm < 200, `${threadMode}: ${red.threads[0].lengthMm}`);
    // Linjen er sammenhengende: ingen hopp lenger enn en tråd/bro
    const pl = red.polylines[0];
    const seg = (q, i) => Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    let threadMax = 0;
    for (const tp of red.threads[0].path.map((_, i, a) => (i ? seg(a, i) : 0))) threadMax = Math.max(threadMax, tp);
    for (let i = 1; i < pl.length; i++) assert.ok(seg(pl, i) < Math.max(12, threadMax + 0.01), `ingen store hopp (${threadMode})`);
  }
});

test('endringer av trådene: fjern (ta ut eller eget lag), flytt', () => {
  const t = run().find((l) => l.threads.length).threads[0];
  const edit = (act, extra = {}) => run({ threadEdits: formatEdit({ L: t.L, a: t.a, b: t.b, act, ...extra }) });
  const dropped = edit('remove', { drop: 'drop' });
  assert.equal(dropped.length, 3);
  assert.equal(dropped.find((l) => l.droppedPatches.length)?.droppedPatches.length, 1);
  const own = edit('remove', { drop: 'layer' });
  assert.equal(own.length, 4);
  assert.ok(own.every((l) => l.polylines.length === 1));
  const moved = edit('move', { via: [70, 20] });
  const mt = moved.find((l) => l.threads.length).threads[0];
  assert.equal(mt.edit, 'move');
  assert.deepEqual(mt.path[1], [70, 20]);
  assert.deepEqual(parseEdits('2|1.0,2.0|3.0,4.0|remove||layer'), [{ L: 2, a: [1, 2], b: [3, 4], act: 'remove', via: null, drop: 'layer' }]);
});

test('sammenhengende skisse gjennom hele kjeden: duplikatfjerning deler ikke linjen', () => {
  const W = 60, H = 80;
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const red = Math.hypot(x - 15, y - 15) < 9 || Math.hypot(x - 45, y - 65) < 8;
      const v = red ? [220, 40, 40] : [250, 250, 245];
      data[i] = v[0]; data[i + 1] = v[1]; data[i + 2] = v[2]; data[i + 3] = 255;
    }
  const r = runPipeline({ generator: g, params: { ...defaultParams(g), colorCount: 1 }, globals: defaultGlobals(), inputs: { image: { width: W, height: H, data } } });
  const drawn = r.layers.filter((l) => l.threads);
  assert.ok(drawn.length >= 1);
  for (const l of drawn) assert.equal(l.polylines.length, 1, l.name);
  assert.equal(drawn[0].threads.length, 1);
});
