// Stein og vann (core/rock.js, core/water.js, core/photoBands.js), målt mot kjente regler og testbilder med fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { insideRings } from '../core/fillEngine.js';
import { heightField, levelLines, levelRings } from '../core/heightField.js';
import { naturalDemo } from '../core/naturalDemo.js';
import { createNoise } from '../core/noise.js';
import { isClosed, resample } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { runPipeline } from '../core/pipeline.js';
import { layered } from '../core/rock.js';
import { defaultGlobals } from '../core/settings.js';
import { caustics, drops } from '../core/water.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const draw = (id, params = {}, image = null) => runPipeline({ generator: getGenerator(id), params: { ...defaultParams(getGenerator(id)), ...params }, globals: defaultGlobals(), inputs: { image } });
const lines = (r, i) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];
const onSheet = (r, why) => {
  const b = r.paper.boundsMm;
  assert.ok(r.layers.some((l) => l.polylines.length), why);
  for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > b.x - 0.1 && y > b.y - 0.1 && x < b.x + b.w + 0.1 && y < b.y + b.h + 0.1, why);
};
const B = { x: 0, y: 0, w: 120, h: 160 };
const tools = (seed) => ({ rng: createRng(seed), noise: createNoise(seed) });

test('nivålinjer: en sirkel får riktig radius, og kanten av flaten tegnes ikke', () => {
  const [g] = heightField(B, 0.5, (x, y) => 40 - Math.hypot(x - 60, y - 80));
  const [ring, ...rest] = levelLines(g, 10);
  assert.equal(rest.length, 0);
  assert.ok(ring.every(([x, y]) => Math.abs(Math.hypot(x - 60, y - 80) - 30) < 0.1));
  const [slope] = heightField(B, 0.5, (x) => x);
  assert.equal(levelLines(slope, 50).length, 1);
  const [half] = levelRings(slope, 50);
  assert.ok(isClosed(half, 0.01) && insideRings([half], 100, 80) && !insideRings([half], 20, 80));
});

test('gneis: lagene krysser aldri hverandre, og de mørke båndene er lukkede felt', () => {
  const q = layered(B, { band: 8, angle: 0.3, fold: 1.2, level: 2, ...tools(4) });
  const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const parts = q.main.flatMap((pl, i) => pl.slice(1).map((b, j) => ({ a: pl[j], b, i })));
  for (const s of parts) for (const t of parts) {
    if (s.i >= t.i || Math.abs(s.a[0] - t.a[0]) > 12 || Math.abs(s.a[1] - t.a[1]) > 12) continue;
    assert.ok(side(s.a, s.b, t.a) * side(s.a, s.b, t.b) >= 0 || side(t.a, t.b, s.a) * side(t.a, t.b, s.b) >= 0);
  }
  assert.ok(q.dark.length > 4 && q.dark.flat().every((r) => isClosed(r, 0.01)));
});

test('kvartsåre: lagene stopper ved åren og er flyttet på den andre siden', () => {
  const cut = { at: [60, 80], angle: Math.PI / 2, width: 8, shift: 12, wave: 0 };
  const o = { band: 16, uneven: 0, angle: 0, fold: 0, level: 2 };
  const q = layered(B, { ...o, cuts: [cut], ...tools(4) });
  assert.ok(q.main.every((pl) => pl.every(([x]) => Math.abs(x - 60) > 3)));
  const mean = (list) => list.map((pl) => pl.reduce((s, p) => s + p[1], 0) / pl.length);
  const left = mean(q.main.filter((pl) => pl[0][0] < 60));
  const right = mean(q.main.filter((pl) => pl[0][0] > 60));
  // Hver grense til venstre ligger 12 mm forskjøvet fra en grense til høyre
  const pairs = left.filter((y) => right.some((z) => Math.abs(Math.abs(z - y) - 12) < 0.6));
  assert.ok(pairs.length >= left.length - 2, `${pairs.length}/${left.length}`);
});

test('ringer i vann: én dråpe gir ringer med halv bølgelengde mellom linjene', () => {
  const q = drops({ x: 0, y: 0, w: 200, h: 200 }, { count: 1, wave: 12, calm: 1, level: 2, ...tools(2) });
  const radii = q.main.filter((pl) => isClosed(pl, 0.1)).map((pl) => pl.reduce((s, [x, y]) => s + Math.hypot(x - 100, y - 92), 0) / pl.length).sort((a, b) => a - b);
  assert.ok(radii.length > 8);
  const gaps = radii.slice(1).map((r, i) => r - radii[i]);
  assert.ok(gaps.every((g) => g > 3 && g < 9), gaps.map((g) => g.toFixed(1)).join(' '));
});

test('lys på bunnen: dypere vann gir flere og lengre lyslinjer', () => {
  const total = (depth) => caustics(B, { wave: 26, depth, angle: 0, spread: 1, level: 1, ...tools(3) }).main.reduce((s, pl) => s + pl.length, 0);
  assert.ok(total(0.2) < total(1) * 0.5);
});

test('stein og vann: alle slag og nivåer blir på arket og er like hver gang', () => {
  for (const [id, kinds, fill] of [['stone', ['gneiss', 'quartz', 'slab', 'marble', 'granite', 'pebbles'], 'rockFill'], ['water', ['drops', 'wind', 'mirror', 'light'], 'waterFill']]) for (const kind of kinds) for (const o of [{ detail: '4', eyes: 12, mirrored: 'sun' }, { detail: '1', fantasy: 100, [fill]: 'parallel', mirrored: 'hills', shore: true }]) {
    const r = draw(id, { kind, ...o });
    onSheet(r, `${kind} ${JSON.stringify(o)}`);
    if (o[fill] && kind !== 'light') assert.ok(lines(r, 3).length > 5, `${kind}: fyll`);
    if (o.detail === '4') assert.deepEqual(draw(id, { kind, ...o }).layers, r.layers);
  }
});

test('bånd i foto: grensene leses der de er, uten korn og støy', () => {
  for (const [id, kind, least] of [['stone', 'gneiss', 0.9], ['water', 'drops', 0.85], ['water', 'posts', 0.7]]) {
    const d = naturalDemo(kind, 600, 600);
    const r = draw(id, { source: 'photo', detail: '2' }, d);
    onSheet(r, kind);
    const { place } = r.layers.find((l) => l.photo).photo;
    const k = place.w / d.width;
    const near = (list, reach) => {
      const set = new Set();
      for (const [x, y] of list) for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) set.add(`${Math.round(x) + a},${Math.round(y) + b}`);
      return ([x, y]) => set.has(`${Math.round(x)},${Math.round(y)}`);
    };
    const inner = ([x, y]) => x > 15 && y > 15 && x < 585 && y < 585;
    const truth = d.truth.lines.flatMap((pl) => resample(pl, 2)).filter(inner);
    const read = r.layers.flatMap((l) => l.polylines).flatMap((pl) => resample(pl, k * 2)).map(([x, y]) => [(x - place.x) / k, (y - place.y) / k]).filter(inner);
    const found = truth.filter(near(read, 5)).length / truth.length;
    const right = read.filter(near(truth, 5)).length / read.length;
    if (process.env.VIS) console.log(kind, 'funnet', found.toFixed(3), 'riktig', right.toFixed(3));
    assert.ok(found > least && right > 0.85, `${kind}: ${found} ${right}`);
  }
});

test('stein og vann i foto: alle lesemåter og fiktiv del virker, og et tomt bilde gir ingen feil', () => {
  const blank = { id: 'x', width: 60, height: 60, data: new Uint8ClampedArray(14400).fill(120) };
  for (const [id, demo, ways, fill] of [['stone', 'marble', ['bands', 'flow', 'veins', 'cells'], 'rockFill'], ['water', 'drops', ['bands', 'flow', 'veins'], 'waterFill']]) {
    const d = naturalDemo(demo, 320, 320);
    for (const readAs of ways) for (const fiction of ['none', 'grow', 'split']) {
      const r = draw(id, { source: 'photo', readAs, fiction, [fill]: 'parallel' }, d);
      onSheet(r, `${id} ${readAs} ${fiction}`);
      if (fiction !== 'none') assert.ok(lines(r, 4).length > 5, `${id} ${readAs} ${fiction}`);
      if (fiction !== 'split') assert.ok(draw(id, { source: 'photo', readAs, fiction }, blank).layers);
    }
  }
});
