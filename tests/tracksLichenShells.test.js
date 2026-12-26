// Barkbillespor, lav og skjell (core/beetleTracks.js, core/lichens.js, core/shells.js), målt mot testbilder med fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEETLES, BEETLE_KINDS, beetleTracks } from '../core/beetleTracks.js';
import { lichenSpots } from '../core/lichens.js';
import { naturalDemo } from '../core/naturalDemo.js';
import { withHoles } from '../core/naturePattern.js';
import { createNoise } from '../core/noise.js';
import { runPipeline } from '../core/pipeline.js';
import { length, resample } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { defaultGlobals } from '../core/settings.js';
import { SHELL_KINDS, shell } from '../core/shells.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const draw = (id, params = {}, image = null) => runPipeline({ generator: getGenerator(id), params: { ...defaultParams(getGenerator(id)), ...params }, globals: defaultGlobals(), inputs: { image } });
const named = (r, name) => r.layers.find((l) => l.name === name)?.polylines ?? [];
const onSheet = (r, why) => {
  const b = r.paper.boundsMm;
  assert.ok(r.layers.some((l) => l.polylines.length), why);
  for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > b.x - 0.1 && y > b.y - 0.1 && x < b.x + b.w + 0.1 && y < b.y + b.h + 0.1, `${why} ${x} ${y}`);
};
const tools = (n) => ({ rng: createRng(n), noise: createNoise(n) });
const total = (list) => list.reduce((s, pl) => s + length(pl), 0);

test('barkbiller: antall morganger følger arten, og larvegangene krysser ikke hverandre', () => {
  for (const kind of BEETLE_KINDS) for (const n of [1, 2, 3]) {
    const q = beetleTracks([{ kind, x: 0, y: 0, size: 100, angle: 0 }], { level: 2, asLines: true, ...tools(n) });
    const arms = q.mothers.length - (BEETLES[kind].chamber ? 1 : 0);
    assert.ok(arms >= BEETLES[kind].arms[0] && arms <= BEETLES[kind].arms[1], `${kind} ${arms}`);
    assert.ok(q.larvae.length > 20, kind);
    // Punkter fra to ulike larveganger ligger aldri oppå hverandre
    const seen = new Map();
    let hits = 0;
    q.larvae.forEach((pl, i) => resample(pl, 0.5).forEach(([x, y]) => {
      const key = `${Math.round(x / 0.4)},${Math.round(y / 0.4)}`;
      if (seen.has(key) && seen.get(key) !== i) hits++;
      seen.set(key, i);
    }));
    assert.ok(hits < 12, `${kind} ${n}: ${hits}`);
  }
});

test('barkbiller: gangene blir bredere utover, og flere gangsystemer viker for hverandre', () => {
  const q = beetleTracks([{ kind: 'birch', x: 0, y: 0, size: 100, angle: 0 }], { level: 2, ...tools(4) });
  const wide = (r, i) => Math.hypot(r[i][0] - r[r.length - 1 - i][0], r[i][1] - r[r.length - 1 - i][1]);
  const long = q.larvae.filter((r) => r.length > 40);
  assert.ok(long.filter((r) => wide(r, Math.floor(r.length * 0.42)) > wide(r, 2)).length > long.length * 0.95);
  assert.ok(q.holes.length > 3, 'lufthull');
  const one = draw('beetleTracks', { count: 1 });
  const many = draw('beetleTracks', { count: 9 });
  assert.ok(named(many, 'Morganger').length > named(one, 'Morganger').length);
});

test('lav: flekkene overlapper ikke, og mer dekning gir mer lav', () => {
  const b = { x: 0, y: 0, w: 180, h: 240 };
  const spots = lichenSpots(b, { size: 30, cover: 0.8, touching: false, rng: createRng(2) });
  for (const p of spots) for (const q of spots) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r);
  const some = total(named(draw('lichen', { coverPct: 30 }), 'Ruter og fliker'));
  const all = total(named(draw('lichen', { coverPct: 100 }), 'Ruter og fliker'));
  assert.ok(all > some * 1.3, `${some} ${all}`);
});

test('skjell: ribber og folder følger arten, og spiralene vokser jevnt', () => {
  const o = { ribs: 0, lines: 10, level: 2, wobble: 0, fantasy: 0 };
  assert.equal(shell('scallop', { ...o, ...tools(1) }).ribs.length, 16); // kilden: 15 til 17 folder
  for (const kind of SHELL_KINDS) {
    const s = shell(kind, { ...o, cells: true, ...tools(1) });
    const ys = s.rim.flat().map((q) => q[1]);
    assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 1) < 1e-6, kind);
    assert.ok(s.cells.length > 2, kind);
    assert.ok([...s.rim, ...s.ribs, ...s.growth, ...s.fine].every((pl) => pl.every((q) => q.every(Number.isFinite))), kind);
  }
});

test('alle slag og detaljnivåer holder seg på arket, og fyll og fantasi virker', () => {
  for (const [id, key, kinds, fill] of [['beetleTracks', 'species', [...BEETLE_KINDS, 'mixed'], 'trackFill'], ['lichen', 'kind', ['map', 'rings', 'leafy', 'mixed'], 'lichenFill'], ['shells', 'species', [...SHELL_KINDS, 'mixed'], 'shellFill']]) {
    for (const kind of kinds) for (const o of [{ detail: '1' }, { detail: '4', [fill]: 'parallel' }, { fantasy: 100, count: 7, arrange: 'beach' }]) {
      const r = draw(id, { [key]: kind, ...o });
      onSheet(r, `${id} ${kind} ${JSON.stringify(o)}`);
      if (o[fill]) assert.ok(named(r, 'Fyll').length > 5, `${id} ${kind}`);
    }
    assert.deepEqual(draw(id, { [key]: 'mixed' }).layers, draw(id, { [key]: 'mixed' }).layers);
  }
});

test('foto: linjene leses der de er', () => {
  for (const [id, kind, least, right0] of [['beetleTracks', 'tracks', 0.7, 0.85], ['lichen', 'mapLichen', 0.8, 0.85], ['shells', 'scallop', 0.8, 0.9]]) {
    const d = naturalDemo(kind, 600, 600);
    const r = draw(id, { source: 'photo', detail: '3' }, d);
    onSheet(r, kind);
    const { place } = r.layers.find((l) => l.photo).photo;
    const k = place.w / d.width;
    const reach = 7;
    const near = (list) => {
      const set = new Set();
      for (const [x, y] of list) for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) set.add(`${Math.round(x) + a},${Math.round(y) + b}`);
      return ([x, y]) => set.has(`${Math.round(x)},${Math.round(y)}`);
    };
    const inner = ([x, y]) => x > 15 && y > 15 && x < 585 && y < 585;
    const truth = d.truth.lines.flatMap((pl) => resample(pl, 2)).filter(inner);
    const read = r.layers.flatMap((l) => l.polylines).flatMap((pl) => resample(pl, k * 2)).map(([x, y]) => [(x - place.x) / k, (y - place.y) / k]).filter(inner);
    const found = truth.filter(near(read)).length / truth.length;
    const right = read.filter(near(truth)).length / read.length;
    if (process.env.VIS) console.log(kind, 'funnet', found.toFixed(3), 'riktig', right.toFixed(3));
    assert.ok(found > least && right > right0, `${kind}: ${found} ${right}`);
  }
});

test('foto: fiktiv del og fyll virker, og et tomt bilde gir ingen feil', () => {
  const blank = { id: 'x', width: 60, height: 60, data: new Uint8ClampedArray(14400).fill(120) };
  for (const [id, demo, fill] of [['beetleTracks', 'starTracks', 'trackFill'], ['lichen', 'leafLichen', 'lichenFill'], ['shells', 'snail', 'shellFill']]) {
    const d = naturalDemo(demo, 320, 320);
    for (const fiction of ['none', 'grow', 'split']) {
      const r = draw(id, { source: 'photo', fiction, [fill]: 'parallel' }, d);
      onSheet(r, `${id} ${fiction}`);
      if (fiction !== 'none') assert.ok(named(r, 'Fiktiv del').length > 5, `${id} ${fiction}`);
      if (fiction !== 'split') assert.ok(draw(id, { source: 'photo', fiction }, blank).layers);
    }
  }
});

test('foto av sneglehus: alle omgangene hører til motivet, og fyllet legges aldri dobbelt', () => {
  const d = naturalDemo('snail', 480, 480);
  const r = draw('shells', { source: 'photo' }, d);
  const all = r.layers.flatMap((l) => l.polylines).flat();
  const [xs, ys] = [0, 1].map((i) => all.map((q) => q[i]));
  assert.ok(Math.max(...ys) - Math.min(...ys) > (Math.max(...xs) - Math.min(...xs)) * 0.75, 'hele huset');
  const sq = (s, turn = 1) => [[-s, -s], [s, -s], [s, s], [-s, s]][turn > 0 ? 'slice' : 'reverse']();
  const cells = withHoles([sq(2), sq(9), sq(7, -1)]);
  assert.equal(cells.length, 2);
  assert.equal(cells[0].length, 3);
  assert.equal(cells[1].length, 1);
});
