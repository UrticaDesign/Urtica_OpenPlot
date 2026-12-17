import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyStrokeEffects, hasStrokeEffects, offsetLine } from '../core/strokeEffects.js';

const b = { x: 0, y: 0, w: 100, h: 100 };
const square = [[10, 10], [50, 10], [50, 50], [10, 50], [10, 10]];
const layer = (pls) => [{ layerIndex: 0, name: 'T', polylines: pls }];

test('streffekter: av som standard', () => {
  assert.equal(hasStrokeEffects({}), false);
  const l = layer([square]);
  assert.equal(applyStrokeEffects(l, {}, b, 1), l);
});

test('streffekter: forstyrrelse flytter punkter, men henger sammen og er deterministisk', () => {
  const g = { fx1Type: 'noise', fx1Strength: 3, fx1ScaleMm: 20 };
  const a = applyStrokeEffects(layer([[[0, 20], [40, 20]], [[40, 20], [80, 20]]]), g, b, 5)[0].polylines;
  const c = applyStrokeEffects(layer([[[0, 20], [40, 20]], [[40, 20], [80, 20]]]), g, b, 5)[0].polylines;
  assert.deepEqual(a, c);
  assert.ok(a[0].length > 10);
  const end = a[0][a[0].length - 1];
  assert.ok(Math.hypot(end[0] - a[1][0][0], end[1] - a[1][0][1]) < 1e-9, 'strekene møtes fortsatt');
  assert.ok(a[0].some(([, y]) => Math.abs(y - 20) > 0.2));
});

test('streffekter: brudd deler opp, avrunding fjerner skarpe hjørner', () => {
  const br = applyStrokeEffects(layer([[[0, 0], [100, 0]]]), { fx1Type: 'breaks', fx1Strength: 2, fx1ScaleMm: 5 }, b, 2)[0].polylines;
  assert.ok(br.length > 5);
  const r = applyStrokeEffects(layer([square]), { fxCornerMode: 'fixed', fxCornerRadiusMm: 5 }, b, 1)[0].polylines[0];
  assert.ok(r.length > 12);
  assert.ok(!r.some(([x, y]) => x === 50 && y === 10), 'hjørnet er rundet');
  const minX = Math.min(...r.map((p) => p[0]));
  assert.ok(minX >= 10 - 1e-6);
});

test('streffekter: noder og doble streker', () => {
  const dots = applyStrokeEffects(layer([square]), { fxNodeType: 'circles', fxNodeSizeMm: 2, fxNodeLayer: 'own' }, b, 1);
  assert.equal(dots.length, 2);
  assert.equal(dots[1].polylines.length, 4);
  const multi = applyStrokeEffects(layer([[[0, 50], [100, 50]]]), { fxMultiCount: 3, fxMultiSpacingMm: 1 }, b, 1)[0].polylines;
  assert.equal(multi.length, 3);
  const ys = multi.map((pl) => pl[0][1]).sort((p, q) => p - q);
  assert.deepEqual(ys.map((y) => Math.round(y * 100) / 100), [49, 50, 51]);
  const cont = applyStrokeEffects(layer([[[0, 50], [100, 50]]]), { fxMultiCount: 2, fxMultiSpacingMm: 1, fxMultiEnds: 'continuous' }, b, 1)[0].polylines;
  assert.equal(cont.length, 1);
  const off = offsetLine([[0, 0], [10, 0]], 2);
  assert.deepEqual(off[0], [0, 2]);
});

test('streffekter: luke der strekene krysser', () => {
  const g = { fxMultiCount: 2, fxMultiSpacingMm: 1, fxMultiCrossings: 'gap' };
  const res = applyStrokeEffects(layer([[[0, 50], [100, 50]], [[50, 0], [50, 100]]]), g, b, 1)[0].polylines;
  assert.equal(res.length, 6, 'den andre streken deles i to');
});
