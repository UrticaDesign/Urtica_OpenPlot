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

test('fase 5: mange former i rutenett og spredt, like eller ulike, uten overlapp', async () => {
  const { shapeRings: sr } = await import('../core/shapes.js');
  const b = { x: 0, y: 0, w: 200, h: 280 };
  const grid = sr({ shapeType: 'heart', shapeLayout: 'grid', shapeCols: 3, shapeRows: 4, shapeSizePct: 90 }, b, 2);
  assert.equal(grid.length, 12);
  const mixed = sr({ shapeType: 'star', shapeLayout: 'grid', shapeCols: 4, shapeRows: 4, shapeMix: 'cycle', shapeSizePct: 90 }, b, 2);
  assert.ok(mixed.length >= 16);
  const sc = sr({ shapeType: 'circle', shapeLayout: 'scatter', shapeCount: 20, shapeSizePct: 90, shapeSizeJitter: 0.5 }, b, 2);
  assert.ok(sc.length >= 10);
  const cs = sc.map((r) => { const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, (Math.max(...xs) - Math.min(...xs)) / 2]; });
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) assert.ok(Math.hypot(cs[i][0] - cs[j][0], cs[i][1] - cs[j][1]) >= cs[i][2] + cs[j][2] - 0.01);
});

test('fase 5: avrunding av hjørner gjør firkanten rund i hjørnene, men lar sirkelen være', async () => {
  const { shapeRings: sr } = await import('../core/shapes.js');
  const b = { x: 0, y: 0, w: 100, h: 100 };
  const sq = sr({ shapeType: 'rect', shapeSizePct: 100, shapeCornerRadiusMm: 10 }, b, 1)[0];
  assert.ok(sq.length > 20);
  assert.ok(!sq.some(([x, y]) => x < 1 && y < 1), 'hjørnet er avrundet');
  const c0 = sr({ shapeType: 'circle', shapeSizePct: 90 }, b, 1)[0];
  const c1 = sr({ shapeType: 'circle', shapeSizePct: 90, shapeCornerRadiusMm: 10 }, b, 1)[0];
  assert.equal(c0.length, c1.length);
});
