import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, shapeRings, clipToShape } from '../core/shapes.js';
import { normalizeRings, ringsFromImage } from '../core/customShape.js';

const b = { x: 20, y: 20, w: 170, h: 257 };
const lines = Array.from({ length: 40 }, (_, i) => [[20, 20 + i * 6.5], [190, 20 + i * 6.5]]);

test('alle former gir ringer innenfor tegneområdet og klipper', () => {
  for (const type of SHAPES) {
    if (type === 'none' || type === 'custom') continue;
    const rings = shapeRings({ shapeType: type, shapeSizePct: 90 }, b, 3);
    assert.ok(rings && rings.length, type);
    for (const r of rings) for (const [x, y] of r) assert.ok(x >= b.x - 0.01 && x <= b.x + b.w + 0.01 && y >= b.y - 0.01 && y <= b.y + b.h + 0.01, type);
    const inn = clipToShape(lines, rings, 'inside');
    const out = clipToShape(lines, rings, 'outside');
    assert.ok(inn.length > 0 && out.length > 0, type);
    for (const pl of inn) assert.ok(pl.length >= 2);
  }
});

test('sirkel: linjestykkene inne har riktig lengde', () => {
  const rings = shapeRings({ shapeType: 'circle', shapeSizePct: 50 }, { x: 0, y: 0, w: 100, h: 100 });
  const [pl] = clipToShape([[[0, 50], [100, 50]]], rings, 'inside');
  assert.ok(Math.abs(pl[pl.length - 1][0] - pl[0][0] - 50) < 0.1);
});

test('egen form fra bilde og normalisering', () => {
  const W = 60, H = 60, data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 15; y < 45; y++) for (let x = 10; x < 50; x++) { const o = (y * W + x) * 4; data[o] = data[o + 1] = data[o + 2] = 0; }
  const rings = ringsFromImage({ width: W, height: H, data }, { threshold: 0.5 });
  assert.equal(rings.length, 1);
  const xs = rings[0].map((p) => p[0]);
  assert.ok(Math.max(...xs) <= 1.001 && Math.min(...xs) >= -1.001);
  const custom = shapeRings({ shapeType: 'custom', customShape: { rings } }, b, 1);
  assert.ok(custom.length === 1);
  assert.equal(normalizeRings([[[0, 0], [1, 0]]]).length, 0);
});
