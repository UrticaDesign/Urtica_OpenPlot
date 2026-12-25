import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meta, generate, edgeAt } from '../generators/celticKnot.js';
import { createRng } from '../core/prng.js';
import { countCrossings } from '../core/tube.js';
import { shapeWallFor } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';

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

test('keltisk knute i alle slags former: ingen streker krysser, også med brede bånd', () => {
  const wall = (shapeType) => shapeWallFor({ ...defaultGlobals(), shapeType }, b, 7, true);
  const cases = [
    { panelShape: 'circle', cols: 7, breaks: 'random', symmetry: 'mirror-both', bandWidth: 0.5 }, // «Dobbel kant med midtlinje» i sirkel
    { panelShape: 'heart', cols: 10 },
    { panelShape: 'diamond', cols: 10 },
    { shape: 'triangle', cols: 10 },
    { shape: 'cross', cols: 10 },
    { shape: 'star', cols: 14 },
    { layout: 'motif', motifKind: 'star', motifN: 4, bandWidth: 0.34 },
    { layout: 'ring', sectors: 6, rings: 3, breaks: 'checker', bandWidth: 0.5 },
  ];
  for (const { shape, ...o } of cases) {
    const params = { ...std, layout: 'panel', breaks: 'none', bandWidth: 0.42, linesInBand: 3, ...o };
    const [knot] = generate({ boundsMm: b, params, rng: createRng(7), shapeWall: shape ? wall(shape) : null });
    assert.ok(knot.polylines.length > 10, JSON.stringify(o));
    assert.equal(countCrossings(knot.polylines, { ends: true }), 0, `${shape || ''} ${JSON.stringify(o)}`);
  }
});

test('keltisk knute i ring fra «Form»-delen er ikke tom, og frittstående knuter er hele', () => {
  const ring = shapeWallFor({ ...defaultGlobals(), shapeType: 'ring' }, b, 7, true);
  const params = { ...std, layout: 'panel', breaks: 'none', cols: 10 };
  assert.ok(generate({ boundsMm: b, params, rng: createRng(7), shapeWall: ring })[0].polylines.length > 50);
  // Hver firkløver har like mange streker, så antallet går opp i antall knuter
  const one = generate({ boundsMm: b, params: { ...params, panelShape: 'rect', breaks: 'islands', cols: 3 }, rng: createRng(7) })[0].polylines.length;
  const many = generate({ boundsMm: b, params: { ...params, panelShape: 'circle', breaks: 'islands', cols: 13 }, rng: createRng(7) })[0].polylines;
  assert.ok(one > 0 && many.length % 8 === 0);
  assert.equal(countCrossings(many, { ends: true }), 0);
});

test('keltisk knute i tekst: hver bokstav får sin egen knute, og trykk på et kryss gjelder bare den bokstaven', () => {
  const text = shapeWallFor({ ...defaultGlobals(), shapeType: 'text', shapeText: 'OLA' }, b, 7, true);
  const params = { ...std, layout: 'panel', breaks: 'none', cols: 7, linesInBand: 2, bandWidth: 0.3 };
  const draw = (tapEdits) => generate({ boundsMm: b, params: { ...params, tapEdits }, rng: createRng(7), shapeWall: text })[0].polylines;
  const before = draw('');
  assert.equal(countCrossings(before, { ends: true }), 0);
  const outer = text.rings.filter((r) => !text.rings.some((o) => o !== r && within(r, o)));
  assert.equal(outer.length, 3);
  const count = (pls, r) => pls.filter((pl) => within([pl[0]], r)).length;
  for (const r of outer) assert.ok(count(before, r) > 30);
  // Et trykk i første bokstav
  const x = Math.min(...outer[0].map((q) => q[0]));
  const y = (Math.min(...outer[0].map((q) => q[1])) + Math.max(...outer[0].map((q) => q[1]))) / 2;
  const key = Array.from({ length: 60 }, (_, i) => edgeAt(params, b, [x + 3 + i * 0.2, y], text)).find(Boolean);
  assert.match(key, /^\d+\/[hv]/);
  const after = draw(key);
  const same = outer.filter((r) => JSON.stringify(before.filter((pl) => within([pl[0]], r))) === JSON.stringify(after.filter((pl) => within([pl[0]], r))));
  assert.equal(same.length, 2);
});

function within(r, o) {
  const [x0, x1, y0, y1] = [Math.min(...o.map((q) => q[0])), Math.max(...o.map((q) => q[0])), Math.min(...o.map((q) => q[1])), Math.max(...o.map((q) => q[1]))];
  return r[0][0] > x0 && r[0][0] < x1 && r[0][1] > y0 && r[0][1] < y1;
}

test('keltisk knute: trange steder som før ga kryssende streker', () => {
  // En form med en midje som smalner helt inn (som halen på en fisk)
  const fish = Array.from({ length: 120 }, (_, i) => { const t = (Math.PI * i) / 60; return [Math.cos(t) - 0.36 * Math.sin(t) ** 2, 0.9 * Math.sin(t) * Math.cos(t)]; });
  const g = defaultGlobals();
  for (const [globals, o] of [
    [null, { panelShape: 'diamond', breaks: 'stripes', bandWidth: 0.65, cols: 10 }],
    [null, { layout: 'motif', motifKind: 'star', motifN: 3, bandWidth: 0.65 }],
    [{ shapeType: 'house' }, { bandWidth: 0.2, cols: 14 }],
    [{ shapeType: 'blob' }, { breaks: 'random', bandWidth: 0.8, cols: 14 }],
    [{ shapeType: 'custom', customShape: { name: 'fisk', source: 'svg', rings: [fish] } }, { bandWidth: 0.5, cols: 10 }],
  ]) {
    const shapeWall = globals && shapeWallFor({ ...g, ...globals }, b, 7, true);
    const [knot] = generate({ boundsMm: b, params: { ...std, layout: 'panel', breaks: 'none', linesInBand: 3, ...o }, rng: createRng(7), shapeWall });
    assert.ok(knot.polylines.length > 10);
    assert.equal(countCrossings(knot.polylines, { ends: true }), 0, JSON.stringify(o));
  }
});
