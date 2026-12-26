// Sprekker og brostein (core/crackNet.js, core/cobbles.js, core/photoSurface.js), målt mot testbilder med fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYINGS, layStones, toSheet } from '../core/cobbles.js';
import { area, centroid } from '../core/convex.js';
import { frame, pointCells, splitCells } from '../core/crackNet.js';
import { insideRings } from '../core/fillEngine.js';
import { isClosed, resample } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { surfaceDemo } from '../core/surfaceDemo.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const draw = (id, params = {}, image = null) => runPipeline({ generator: getGenerator(id), params: { ...defaultParams(getGenerator(id)), ...params }, globals: defaultGlobals(), inputs: { image } });
const lines = (r, i) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];
const onSheet = (r, why) => {
  const b = r.paper.boundsMm;
  assert.ok(r.layers.some((l) => l.polylines.length), why);
  for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > b.x - 0.1 && y > b.y - 0.1 && x < b.x + b.w + 0.1 && y < b.y + b.h + 0.1, why);
};
const B = { x: 0, y: 0, w: 180, h: 240 };
const sum = (list) => list.reduce((s, c) => s + Math.abs(area(c)), 0);

test('leire: flakene dekker hele flaten, uten hull og overlapp', () => {
  const { cells } = splitCells(frame(B), { size: 22, rng: createRng(3) });
  assert.ok(cells.length > 40);
  assert.ok(Math.abs(sum(cells.map((c) => c.poly)) - 180 * 240) < 1);
  assert.ok(cells.every((c) => c.age.length === c.poly.length));
  const round = pointCells(frame(B), cells.map((c) => centroid(c.poly)), 4);
  assert.ok(Math.abs(sum(round) - 180 * 240) < 1);
  // Våt og tørr mange ganger: flere kanter i hvert flak, nær seks
  const inner = round.filter((c) => c.every(([x, y]) => x > 1 && y > 1 && x < 179 && y < 239));
  const sidesOf = inner.reduce((s, c) => s + c.length, 0) / inner.length;
  assert.ok(sidesOf > 5.3 && sidesOf < 6.5, String(sidesOf));
});

test('brostein: alle leggemønstre dekker flaten uten at steinene ligger oppå hverandre', () => {
  for (const laying of LAYINGS) {
    const stones = layStones(B, { laying, size: 12, uneven: 0, rng: createRng(2) }).map((s) => toSheet(s.poly, B)).filter((q) => q.length > 2);
    const part = sum(stones) / (180 * 240);
    assert.ok(part > 0.93 && part < 1.04, `${laying}: ${part}`);
  }
});

test('sprekker og brostein: alle slag blir på arket, steinene er lukket, og tegningen er lik hver gang', () => {
  for (const o of [{}, { cycles: 9, detail: '4', wholeFlakes: true }, { crackMm: 0 }, { fantasy: 100, flakeFill: 'parallel' }, { kind: 'ice', detail: '4' }, { kind: 'ice', fantasy: 100 }, { kind: 'frost' }, { kind: 'frost', frostFrom: 'center', fantasy: 60 }]) {
    const r = draw('cracks', o);
    onSheet(r, JSON.stringify(o));
    assert.deepEqual(draw('cracks', o).layers, r.layers);
  }
  assert.ok(lines(draw('cracks'), 0).every((pl) => isClosed(pl, 0.05)));
  for (const laying of LAYINGS) for (const o of [{ detail: '4', grassPct: 60 }, { fantasy: 100, wholeStones: true, stoneFill: 'parallel' }]) {
    const r = draw('cobbles', { laying, stoneMm: 14, ...o });
    onSheet(r, laying);
    assert.deepEqual(draw('cobbles', { laying, stoneMm: 14, ...o }).layers, r.layers);
  }
});

test('sprekker i foto: linjene leses der de er', () => {
  for (const kind of ['mud', 'ice']) {
    const d = surfaceDemo(kind, 700, 700);
    const r = draw('cracks', { source: 'photo' }, d);
    onSheet(r, kind);
    const { place } = r.layers.find((l) => l.photo).photo;
    const k = place.w / d.width;
    const near = new Set();
    for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of resample(pl, k)) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) near.add(`${Math.round((x - place.x) / k) + a},${Math.round((y - place.y) / k) + b}`);
    const truth = d.truth.lines.flatMap((pl) => resample(pl, 2)).filter(([x, y]) => x > 25 && y > 25 && x < 675 && y < 675);
    const hit = truth.filter(([x, y]) => near.has(`${Math.round(x)},${Math.round(y)}`)).length / truth.length;
    if (process.env.VIS) console.log(kind, hit);
    assert.ok(hit > 0.85, `${kind}: ${hit}`);
  }
});

test('brostein i foto: steinene blir hver sitt lukkede felt', () => {
  for (const kind of ['arches', 'boulders']) {
    const d = surfaceDemo(kind, 700, 700);
    const r = draw('cobbles', { source: 'photo', cellsFromPhoto: 'cells' }, d);
    const { place } = r.layers.find((l) => l.photo).photo;
    const k = place.w / d.width;
    const cells = lines(r, 0);
    const mids = d.truth.stones.map(centroid).filter(([x, y]) => x > 60 && y > 60 && x < 640 && y < 640).map(([x, y]) => [place.x + x * k, place.y + y * k]);
    // En stein er funnet når midten ligger i et felt som ikke deles med en annen stein
    const alone = mids.filter((m) => cells.some((c) => insideRings([c], ...m) && mids.filter((q) => insideRings([c], ...q)).length === 1)).length / mids.length;
    if (process.env.VIS) console.log(kind, alone);
    assert.ok(alone > 0.8, `${kind}: ${alone}`);
  }
});

test('sprekker og brostein i foto: fiktiv del ligger i eget lag, og et tomt bilde gir ingen feil', () => {
  for (const [id, kind, layer] of [['cracks', 'mud', 4], ['cobbles', 'arches', 5]]) for (const fiction of ['grow', 'split']) {
    const r = draw(id, { source: 'photo', fiction }, surfaceDemo(kind, 360, 360));
    assert.ok(lines(r, layer).length > 10, `${id} ${fiction}`);
    onSheet(r, id);
    const blank = { id: 'x', width: 60, height: 60, data: new Uint8ClampedArray(14400).fill(120) };
    assert.ok(draw(id, { source: 'photo', fiction }, blank).layers);
  }
});
