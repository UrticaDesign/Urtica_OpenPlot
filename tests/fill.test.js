import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILL_PATTERNS, fillRings, insideRings, patternFill } from '../core/fillEngine.js';
import { applyGlobalFill } from '../core/globalFill.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';

const sq = [[10, 10], [60, 10], [60, 60], [10, 60], [10, 10]];
const b = { x: 0, y: 0, w: 100, h: 100 };

test('fyll: alle mønstre gir linjer innenfor formen', () => {
  for (const pattern of FILL_PATTERNS) {
    const out = fillRings([sq], { pattern, spacingMm: 2, angleDeg: 30 }, createRng(3), createNoise(3));
    assert.ok(out.length > 0, pattern);
    for (const pl of out) for (const [x, y] of pl) {
      assert.ok(x >= 9.5 && x <= 60.5 && y >= 9.5 && y <= 60.5, `${pattern} utenfor: ${x},${y}`);
    }
  }
});

test('fyll: tettere avstand gir flere streker, og samme seed gir samme resultat', () => {
  const a = fillRings([sq], { pattern: 'parallel', spacingMm: 4 });
  const c = fillRings([sq], { pattern: 'parallel', spacingMm: 1 });
  assert.ok(c.length > a.length * 2);
  const w1 = fillRings([sq], { pattern: 'grain', spacingMm: 2 }, createRng(9), createNoise(9));
  const w2 = fillRings([sq], { pattern: 'grain', spacingMm: 2 }, createRng(9), createNoise(9));
  assert.deepEqual(w1, w2);
});

test('fyll: insideRings og patternFill', () => {
  assert.equal(insideRings([sq], 30, 30), true);
  assert.equal(insideRings([sq], 80, 30), false);
  assert.ok(patternFill(sq, 'dots', 3, 0, createRng(1), createNoise(1)).length > 10);
});

test('globalt fyll: av som standard, «bare fyll» fjerner designet, «begge» beholder det', () => {
  const layers = [{ layerIndex: 0, name: 'L', polylines: [sq] }];
  assert.equal(applyGlobalFill(layers, {}, b, 1), layers);
  const g = { fillSource: 'closed', fillPattern: 'parallel', fillSpacingMm: 2, fillLayer: 'same' };
  const both = applyGlobalFill(layers, { ...g, fillShow: 'both' }, b, 1);
  const fillOnly = applyGlobalFill(layers, { ...g, fillShow: 'fill' }, b, 1);
  const count = (ls) => ls.reduce((n, l) => n + l.polylines.length, 0);
  assert.ok(count(both) > count(fillOnly));
  assert.ok(count(fillOnly) > 5);
  assert.ok(!fillOnly.some((l) => l.polylines.some((p) => p === sq)));
});

test('globalt fyll: rom mellom streker (faces) finner rutene i et rutenett', () => {
  const pls = [];
  for (let i = 0; i <= 4; i++) { pls.push([[10 + i * 20, 10], [10 + i * 20, 90]]); pls.push([[10, 10 + i * 20], [90, 10 + i * 20]]); }
  const out = applyGlobalFill([{ layerIndex: 0, name: 'L', polylines: pls }], { fillShow: 'both', fillSource: 'faces', fillPattern: 'parallel', fillSpacingMm: 2, fillLayer: 'own' }, b, 1);
  assert.ok(out.length >= 2);
  const fill = out.find((l) => l.layerIndex !== 0) || out[out.length - 1];
  assert.ok(fill.polylines.length > 50);
});
