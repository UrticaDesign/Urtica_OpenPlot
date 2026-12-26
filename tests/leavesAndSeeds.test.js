// Blader og vinterstander (core/leafVeins.js, core/veinPhoto.js, core/seedHeads.js), målt mot testbilder med fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEAVES, bites, makeLeaf, subtract } from '../core/leafVeins.js';
import { FERNS, FERN_KINDS, makeFern } from '../core/ferns.js';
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

test('bregner: hver art har sine egne kjennetegn', () => {
  const make = (species, o = {}) => makeFern({ species, level: 3, mm: 230, rng: createRng(3), noise: createNoise(3), ...o });
  for (const species of Object.keys(FERNS)) {
    const f = make(species, { level: 4, natural: 0.5 });
    assert.ok(f.rims.every((q) => isClosed(q)), species);
    assert.ok([...f.rims, ...f.side, ...f.fine, ...f.net].every((pl) => pl.every((q) => q.every(Number.isFinite))), species);
  }
  const reach = (f, a, b) => Math.max(...f.parts.filter((q) => q.k >= a && q.k < b).flatMap((q) => q.ring.map((r) => Math.abs(r[0]))));
  // Strutseving smalner mot grunnen, einstape er bredest nederst
  assert.ok(reach(make('ostrichFern'), 0, 4) < reach(make('ostrichFern'), 18, 24) * 0.4);
  assert.ok(reach(make('bracken'), 0, 2) > reach(make('bracken'), 7, 9) * 1.4);
  assert.equal(make('hartsTongue').rims.length, 1);
  for (const species of FERN_KINDS) assert.ok(make(species, { sori: true }).spores.length > 10, species);
});

test('bregner: utrulling, slitasje og fantasi endrer bladet, og alt blir på arket', () => {
  const top = (unfold) => Math.max(...makeFern({ species: 'maleFern', mm: 230, unfold, rng: createRng(3), noise: createNoise(3) }).main[0].map((q) => q[1]));
  assert.ok(top(0.3) < top(0.7) && top(0.7) < top(1));
  for (const species of [...FERN_KINDS, 'rowan', 'ash', 'mixedFerns']) for (const o of [{ unfold: 40, fantasy: 70 }, { count: 7, layout: 'rosette', damage: 60, detail: '2' }]) onSheet(draw('leafVeins', { species, ...o }), species);
  for (const species of Object.keys(LEAVES)) for (const fantasyForm of ['curl', 'spikes', 'frill', 'lobes']) onSheet(draw('leafVeins', { species, fantasy: 100, fantasyForm, natural: 100, damage: 50, leafFill: 'parallel' }), `${species} ${fantasyForm}`);
});

test('blader: gnag og hull gir lukkede ringer, og ulikheter gir ulike blader', () => {
  const own = (k) => ({ rng: createRng(k), noise: createNoise(k) });
  for (const species of Object.keys(LEAVES)) {
    const leaf = makeLeaf({ species, natural: 0.8, ...own(4) });
    const holes = bites(leaf.rims, 0.6, own(5));
    const rings = subtract(leaf.rim, holes);
    assert.ok(rings.length > 1 && rings.every((q) => isClosed(q)), species);
    const inHole = holes.filter((h) => insideRings(rings, h.reduce((s, q) => s + q[0] / h.length, 0), h.reduce((s, q) => s + q[1] / h.length, 0)));
    assert.equal(inHole.length, 0, species);
  }
  const width = (seed, natural) => { const xs = makeLeaf({ species: 'beech', natural, ...own(seed) }).rim.map((q) => q[0]); return Math.max(...xs) - Math.min(...xs); };
  const range = (natural) => { const w = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => width(k, natural)); return Math.max(...w) - Math.min(...w); };
  assert.ok(range(1) > range(0) * 1.5);
});

test('vinterstander: en skjult kapsel går helt bort, uten lokk eller stilk igjen', () => {
  for (const count of [5, 9, 14, 20]) for (const seedVariation of [1, 2, 3, 4, 5, 6]) for (const wind of [0, 0.6]) {
    const r = draw('seedHeads', { species: 'poppy', count, seedVariation, wind });
    const name = `${count} ${seedVariation} ${wind}`;
    // Kropp og lokk følges ad, og hver stengel ender i en kapsel
    const shapes = lines(r, 1);
    assert.ok(shapes.every((q) => isClosed(q, 0.05)), name);
    assert.equal(shapes.length % 2, 0, name);
    const foot = Math.max(...lines(r, 0).flat().map((q) => q[1]));
    const stems = lines(r, 0).filter((pl) => [pl[0], pl.at(-1)].some((q) => Math.abs(q[1] - foot) < 0.5));
    if (count < 20) assert.equal(stems.length, shapes.length / 2, name);
    if (count < 10) assert.equal(shapes.length, count * 2, name);
  }
});

test('blader: det som er gnagd løs, faller av, og stilken sitter fast', () => {
  for (const species of Object.keys(LEAVES)) for (const leafVariation of [1, 2, 3]) {
    const all = lines(draw('leafVeins', { species, damage: 100, leafVariation, detail: '2' }), 0);
    const big = all.reduce((m, pl) => (isClosed(pl, 0.05) && length(pl) > length(m) ? pl : m), [[0, 0]]);
    // Alle strekene ligger helt eller delvis i det største stykket, eller i enden av stilken
    const alone = all.filter((pl) => pl !== big && !pl.some((q) => insideRings([big], ...q) || big.some((r) => Math.hypot(r[0] - q[0], r[1] - q[1]) < 1.5)));
    assert.equal(alone.length, 0, `${species} ${leafVariation}`);
  }
});
