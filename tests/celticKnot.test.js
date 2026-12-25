import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meta, generate, edgeAt } from '../generators/celticKnot.js';
import { createRng } from '../core/prng.js';
import { countCrossings } from '../core/tube.js';

const b = { x: 20, y: 20, w: 257, h: 170 };
const std = Object.fromEntries(meta.params.filter((p) => p.key).map((p) => [p.key, p.default]));
const make = (o) => {
  const params = { ...std, layout: 'panel', panelShape: 'circle', breaks: 'none', bandWidth: 0.32, linesInBand: 5, curvature: 0.7, showGrid: true, ...o };
  const layers = generate({ boundsMm: b, params, rng: createRng(7) });
  return { params, grid: layers.find((l) => l.name === 'Rutenett').polylines, knot: layers[0].polylines };
};
const lenOf = ([a, c]) => Math.hypot(a[0] - c[0], a[1] - c[1]);

test('keltisk knute i sirkel: jevne ruter og løkker helt ut til kanten, uansett antall ruter', () => {
  for (const cols of [5, 8, 13, 20]) {
    const { grid, knot } = make({ cols });
    const lens = grid.map(lenOf);
    // Ingen ruter klemt flate mot kanten (gjorde båndene til én tykk strek og løkkene til smale øyne)
    assert.ok(Math.min(...lens) > 0.3 * Math.max(...lens), `${cols}: ${Math.min(...lens)} / ${Math.max(...lens)}`);
    // Ytterkanten er like langt fra midten rundt hele sirkelen
    const reach = new Array(24).fill(0);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    for (const pl of knot) for (const [x, y] of pl) {
      const k = Math.floor(((Math.atan2(y - cy, x - cx) / (Math.PI * 2) + 1) % 1) * 24);
      reach[k] = Math.max(reach[k], Math.hypot(x - cx, y - cy));
    }
    assert.ok(Math.max(...reach) <= b.h / 2 + 0.01, `${cols}: innenfor sirkelen`);
    assert.ok(Math.min(...reach) > 0.92 * Math.max(...reach), `${cols}: jevn kant`);
    assert.equal(countCrossings(knot, { ends: true }), 0, `${cols}: ingen streker krysser`);
  }
});

test('keltisk knute i sirkel: trykk på et kryss gir et brudd der, også nær sømmen i hjørnene', () => {
  const { params, grid } = make({ cols: 13 });
  const keys = new Set(grid.map(([a, c]) => edgeAt(params, b, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2])));
  assert.equal(keys.size, grid.length);
  assert.ok(!keys.has(null));
});
