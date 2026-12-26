// Blader og vinterstander (core/leafVeins.js, core/veinPhoto.js, core/seedHeads.js), målt mot testbilder med fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEAVES, makeLeaf } from '../core/leafVeins.js';
import { leafDemo } from '../core/leafDemo.js';
import { seedDemo } from '../core/seedDemo.js';
import { HEADS } from '../core/seedHeads.js';
import { readVeins } from '../core/veinPhoto.js';
import { insideRings } from '../core/fillEngine.js';
import { toChannel, toLuminance } from '../core/imageFilters.js';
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
  for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > b.x - 0.1 && y > b.y - 0.1 && x < b.x + b.w + 0.1 && y < b.y + b.h + 0.1, why);
};

test('blader: nervene holder seg innenfor kanten hos alle artene', () => {
  for (const species of Object.keys(LEAVES)) for (const seed of [1, 2, 3]) {
    const leaf = makeLeaf({ species, level: 4, cell: 0.05, rng: createRng(seed), noise: createNoise(seed) });
    assert.ok(leaf.side.length >= 6, species);
    let [out, all] = [0, 0];
    for (const pl of [...leaf.side, ...leaf.fine, ...leaf.net]) for (const q of pl) {
      all++;
      if (!insideRings([leaf.rim], ...q)) out++;
    }
    assert.ok(out / all < 0.01, `${species}: ${out} av ${all} punkter utenfor`);
  }
});

test('blader: hvert detaljnivå legger til nerver, og arten bestemmer hvor mange', () => {
  const at = (detail, i) => total(lines(draw('leafVeins', { detail }), i));
  assert.equal(at('1', 1), 0);
  assert.ok(at('2', 1) > 100 && at('2', 2) === 0);
  assert.ok(at('3', 2) > 100 && at('4', 2) > at('3', 2) * 1.5);
  assert.ok(lines(draw('leafVeins', { species: 'willow' }), 1).length > lines(draw('leafVeins', { species: 'oak' }), 1).length);
});

test('blader og vinterstander: alle arter og oppsett blir på arket og er like hver gang', () => {
  for (const species of Object.keys(LEAVES)) onSheet(draw('leafVeins', { species, fantasy: 60 }), species);
  for (const layout of ['plate', 'scatter', 'wreath', 'twig']) {
    const o = { species: 'mixed', count: 11, layout, detail: '2', dew: 'rim', leafFill: 'parallel' };
    onSheet(draw('leafVeins', o), layout);
    assert.deepEqual(draw('leafVeins', o).layers, draw('leafVeins', o).layers);
  }
  for (const species of [...HEADS, 'mixed']) for (const o of [{ count: 1 }, { count: 6, wind: 1, detail: '2' }, { count: 2, headPct: 220, fantasy: 100, dew: 'tips', ground: true }]) {
    const r = draw('seedHeads', { species, ...o });
    onSheet(r, species);
    assert.ok(total(lines(r, 0)) > 50, species);
    assert.deepEqual(draw('seedHeads', { species, ...o }).layers, r.layers);
  }
});

test('blad i foto: nervene leses, og de kraftige skilles fra nettet', () => {
  const [W, H] = [480, 600];
  for (const kind of ['green', 'autumn', 'close']) {
    const d = leafDemo(kind, W, H);
    const r = readVeins([0, 1, 2].map((c) => toChannel(d.data, W, H, c)), toLuminance(d.data, W, H), W, H, {});
    assert.equal(r.whole, kind === 'close', kind);
    assert.equal(r.dark, kind === 'autumn', kind);
    const near = new Set();
    const strong = r.lines.filter((l) => l.strength > 0.2);
    for (const l of strong) for (const [x, y] of resample(l.pts, 1)) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) near.add(`${Math.round(x) + a},${Math.round(y) + b}`);
    const truth = [...d.truth.main, ...d.truth.side].flatMap((pl) => resample(pl, 2)).filter(([x, y]) => x > 12 && y > 12 && x < W - 12 && y < H - 12);
    const hit = truth.filter(([x, y]) => near.has(`${Math.round(x)},${Math.round(y)}`)).length / truth.length;
    assert.ok(hit > 0.75, `${kind}: ${hit}`);
    assert.ok(r.lines.length > strong.length * 2, 'også et fint nett');
  }
});

test('vinterstander i foto: kapslene blir lukkede former, og stenglene streker', () => {
  const d = seedDemo('poppy', 480, 600);
  const r = draw('seedHeads', { source: 'photo' }, d);
  const pods = lines(r, 1).filter((pl) => isClosed(pl, 0.1));
  assert.equal(pods.length, 3);
  assert.ok(lines(r, 0).length >= 3 && lines(r, 0).length < 12);
  assert.ok(total(lines(draw('seedHeads', { source: 'photo', seedFill: 'parallel' }, d), 2)) > 100);
});

test('foto: fiktiv del ligger i eget lag og endrer ikke det som er lest', () => {
  for (const [id, demo, layer] of [['leafVeins', leafDemo('green', 360, 450), 5], ['seedHeads', seedDemo('mist', 360, 450), 4]]) {
    for (const fiction of ['grow', 'echo']) {
      const r = draw(id, { source: 'photo', fiction }, demo);
      assert.ok(lines(r, layer).length > 3, `${id} ${fiction}`);
      onSheet(r, id);
    }
    const blank = { id: 'x', width: 60, height: 60, data: new Uint8ClampedArray(14400).fill(120) };
    assert.ok(draw(id, { source: 'photo', fiction: 'grow' }, blank).layers);
  }
});
