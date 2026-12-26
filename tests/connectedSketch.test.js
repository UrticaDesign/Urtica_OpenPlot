import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, defaultParams } from '../generators/index.js';
import { formatEdit, parseEdits, pathLength } from '../generators/connectedSketch.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { applyStart } from '../core/starts.js';
import { connectDetails, densify } from '../core/connectDetails.js';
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

// Rød flate med en tynn, mørkere strek midt i og en lys side: detaljer som fargeklattene ikke viser
const W = 240, H = 320;
const detailed = (() => {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const inside = Math.hypot(x - 120, y - 160) < 90;
      const line = inside && Math.abs(x - 120 - 12 * Math.sin(y / 14)) < 1.5 && Math.abs(y - 160) < 50;
      const v = !inside ? [250, 250, 246] : line ? [120, 30, 30] : x < 120 ? [215, 70, 60] : [185, 45, 45];
      data.set([...v, 255], i);
    }
  return { width: W, height: H, data };
})();
const pipe = (params) => runPipeline({ generator: g, params: { ...defaultParams(g), ...params }, globals: { ...defaultGlobals(), fitAreaToImage: true }, inputs: { image: detailed } }).layers.filter((l) => l.threads);
const len = (layers) => layers.flatMap((l) => l.polylines).reduce((s, pl) => s + pathLength(pl), 0);

test('fine streker kommer med, og hvert lag er fortsatt én linje', () => {
  const plain = pipe({ colorCount: 1 });
  const fine = pipe({ colorCount: 1, fineLines: 0.7 });
  assert.ok(len(fine) > len(plain) + 60, `${len(fine)} mot ${len(plain)}`);
  for (const l of fine) assert.equal(l.polylines.length, 1);
});

test('utgangspunktene «Fine detaljer» gir én linje per lag, også uten uro helt ut til kanten', () => {
  const lengths = g.meta.starts.map((s) => {
    const layers = pipe(applyStart(g.meta, defaultParams(g), s));
    assert.ok(layers.length, s.name);
    for (const l of layers) assert.equal(l.polylines.length, 1, `${s.name}: ${l.name}`);
    return len(layers);
  });
  assert.ok(lengths[1] > lengths[0] && lengths[2] > lengths[1], lengths.join());
  // Motivet dekker hele bildet: linjene følger kanten av tegneområdet uten å bli klippet
  const edge = pipe({ colorCount: 2, skipPaper: false, wobbleMm: 0, detailMm: 0.2, smoothing: 0 });
  for (const l of edge) assert.equal(l.polylines.length, 1, l.name);
});

test('linjene ligger tettere i den mørke halvdelen når de følger lys og skygge', () => {
  const inkRatio = (layers) => {
    const pts = layers.flatMap((l) => l.polylines).flatMap((pl) => densify(pl, 0.3));
    const xs = pts.map((q) => q[0]), mid = (Math.min(...xs.slice(0, 1e4)) + Math.max(...xs.slice(0, 1e4))) / 2;
    return pts.filter((q) => q[0] > mid + 5).length / pts.filter((q) => q[0] < mid - 5).length;
  };
  const p = { colorCount: 1, wobbleMm: 0, detailMm: 0.3, minSpacingMm: 0.6 };
  assert.ok(inkRatio(pipe({ ...p, toneFollow: 1 })) > inkRatio(pipe(p)) * 1.15);
});

test('streker kobles med korte broer, også via hverandre, og de som ligger for langt unna, tas ikke med', () => {
  const base = [[[0, 0], [50, 0]]];
  const lines = [[[10, 2], [10, 12]], [[12, 12], [30, 12]], [[0, 40], [20, 40]], [[5, 0.1], [20, 0.1]]];
  const r = connectDetails(base, lines, { reachMm: 3, clearMm: 0.3, minLengthMm: 1 });
  assert.equal(r.paths.length, 1);
  assert.equal(r.attached, 2);
  assert.equal(r.dropped, 1); // for langt unna; den som lå oppå linjen, er ryddet bort før
  const pl = r.paths[0];
  assert.deepEqual([pl[0], pl[pl.length - 1]], [[0, 0], [50, 0]]);
  for (let i = 1; i < pl.length; i++) assert.ok(Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]) <= 3.0001);
  assert.ok(pl.some(([x, y]) => x === 30 && y === 12));
});
