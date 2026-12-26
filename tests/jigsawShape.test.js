// Puslespill som følger formen fra «Form» (core/shapePieces.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getGenerator, defaultParams } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { createRng } from '../core/prng.js';
import { SHAPES, shapeRings, shapeTester } from '../core/shapes.js';
import { cutPieces, shapeParts, bboxOf } from '../core/shapePieces.js';

const gen = getGenerator('jigsaw');
const run = (params = {}, globals = {}, stack = null) =>
  runPipeline({ generator: gen, params: { ...defaultParams(gen), ...params }, globals: { ...defaultGlobals(), seed: 3, ...globals }, stack }).layers;
const layer = (ls, name) => ls.find((l) => l.name === name);
const areaOf = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const cross = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < -1e-9 && o(c, d, a) * o(c, d, b) < -1e-9;
};
const b = { x: 20, y: 20, w: 170, h: 257 };

for (const type of SHAPES.filter((t) => t !== 'none' && t !== 'custom')) test(`puslespill i ${type}: brikkene dekker formen, og ingen kutt krysser hverandre eller kanten`, () => {
  for (const [seed, jitter] of [[1, 0], [2, 1]]) {
    const rings = shapeRings({ ...defaultGlobals(), shapeType: type, shapeText: 'ABO' }, b, 7);
    const all = bboxOf(rings), cell = all.w / 8;
    const inside = shapeTester(rings);
    for (const part of shapeParts(rings)) {
      const box = bboxOf(part);
      const r = cutPieces({ rings: part, cols: Math.max(1, Math.round(box.w / cell)), rows: Math.max(1, Math.round(box.h / cell)), jitter, minPiece: 0.35, rng: seeded(seed), tab: knob });
      const total = r.pieces.reduce((s, q) => s + q.area, 0);
      const want = part.reduce((s, q) => s + (part.some((o) => o !== q && shapeTester([o])(...q[0])) ? -1 : 1) * areaOf(q), 0);
      assert.ok(Math.abs(total - want) < want * 0.002 + 0.05, `${type}: ${total} mot ${want}`);
      if (r.pieces.length > 1) for (const q of r.pieces) assert.ok(q.area >= r.cellArea * 0.349, `${type}: for liten brikke`);
      const segs = r.cuts.flatMap((c, k) => c.slice(1).map((q, i) => [c[i], q, k]));
      for (const [p, q] of segs) assert.ok(inside((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), `${type}: kutt utenfor formen`);
      for (let i = 0; i < segs.length; i++)
        for (let j = i + 2; j < segs.length; j++) {
          const [p, q] = segs[i], [s, t] = segs[j];
          if (Math.max(p[0], q[0]) < Math.min(s[0], t[0]) || Math.max(s[0], t[0]) < Math.min(p[0], q[0])) continue;
          assert.ok(!cross(p, q, s, t), `${type}: kutt krysser`);
        }
    }
  }
});
function seeded(n) { const r = createRng(n); return () => r.random(); }
const knob = (k) => { const s = 0.22 * k; return [[0, 0], [0.5 - s * 0.35, 0], [0.5 - s * 0.7, -s * 0.7], [0.5 - s * 0.4, -s * 1.3], [0.5 + s * 0.4, -s * 1.3], [0.5 + s * 0.7, -s * 0.7], [0.5 + s * 0.35, 0], [1, 0]]; };

test('uten form er puslespillet som før, og formen gir kanten én gang', () => {
  const plain = run();
  assert.deepEqual(plain.map((l) => l.name), ['Brikker', 'Ytterkant']);
  assert.deepEqual(plain.map((l) => l.polylines), run({ minEdgePct: 0 }).map((l) => l.polylines));
  const heart = run({}, { shapeType: 'heart' });
  assert.deepEqual(heart.map((l) => l.name), ['Brikker', 'Ytterkant']);
  // Uten «Tegn ytterkanten» gjelder «Kant rundt formen»
  assert.equal(run({ drawFrame: false }, { shapeType: 'heart', shapeOutline: 'none' }).length, 1);
  assert.ok(layer(run({ drawFrame: false }, { shapeType: 'heart', shapeOutlineLayer: 'own' }), 'Kant rundt formen'));
});

test('utenfor formen, begge steder og flere former', () => {
  const g = { ...defaultGlobals(), seed: 3, shapeType: 'circle', shapeSizePct: 60 };
  const inside = shapeTester(shapeRings(g, b, 3));
  const mid = (pl) => pl[Math.floor(pl.length / 2)];
  const out = layer(run({}, { ...g, shapeMode: 'outside' }), 'Brikker');
  assert.ok(out.polylines.length && out.polylines.every((pl) => !inside(...mid(pl))));
  const both = run({}, { ...g, shapeMode: 'both' });
  assert.ok(layer(both, 'Bakgrunn (utenfor formen)').polylines.length > 5);
  assert.ok(layer(both, 'Brikker').polylines.every((pl) => inside(...mid(pl))));
  const many = run({ cols: 12 }, { shapeType: 'heart', shapeLayout: 'grid' });
  assert.equal(layer(many, 'Ytterkant').polylines.length, 12);
});

test('som lag oppå et annet mønster: begge følger formen, og en egen form for laget virker', () => {
  const moire = getGenerator('moire');
  const stack = (shapeArea) => [{ generator: moire, params: defaultParams(moire), label: 'M' }, { generator: gen, params: { ...defaultParams(gen), numbers: true }, label: 'P', shapeArea }];
  const ls = run({}, { shapeType: 'heart' }, stack('global'));
  assert.ok(layer(ls, 'P – Ytterkant') && layer(ls, 'P – Nummer (bakside)') && ls.some((l) => l.name.startsWith('M')));
  const own = run({}, {}, stack('shape:circle'));
  assert.equal(layer(own, 'P – Ytterkant').polylines.length, 1);
});

test('dreid design, streffekter og fyll virker fortsatt sammen med formen', () => {
  const inside = shapeTester(shapeRings({ ...defaultGlobals(), shapeType: 'heart' }, b, 3, 0.6));
  for (const [p, g] of [[{ designRotateDeg: 20 }, {}], [{}, { fx1Type: 'noise', fx1Strength: 2 }], [{}, { symMode: 'mirror-x' }], [{}, { fillShow: 'both', fillSource: 'area' }], [{}, { fillShow: 'both', fillSource: 'faces' }]]) {
    const ls = run(p, { shapeType: 'heart', shapeOutline: 'none', ...g });
    assert.ok(layer(ls, 'Brikker').polylines.length);
    for (const l of ls) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(inside(x, y) || nearHeart(x, y), JSON.stringify([p, g, l.name, x, y]));
  }
});
const heart = shapeRings({ ...defaultGlobals(), shapeType: 'heart' }, b, 3)[0];
const nearHeart = (x, y) => heart.some(([u, v]) => Math.hypot(u - x, v - y) < 3);

test('variasjonen gir tydelig ulike knotter, og hele kanter får knott også med store knotter', () => {
  for (const tabStyle of ['classic', 'round']) {
    // Høyden på knottene: avstanden fra rutenettlinjen, målt på de vannrette kuttene
    const spread = (jitter) => {
      const hs = [];
      const pls = layer(run({ cols: 10, tabStyle, jitter }), 'Brikker').polylines.filter((pl) => Math.abs(pl[0][0] - pl[pl.length - 1][0]) > 100);
      for (const pl of pls) for (let c = 0; c < 10; c++) hs.push(Math.max(...pl.filter(([x]) => x >= 20 + c * 17 && x <= 37 + c * 17).map(([, y]) => Math.abs(y - pl[0][1]))));
      const m = hs.reduce((s, v) => s + v, 0) / hs.length;
      return Math.sqrt(hs.reduce((s, v) => s + (v - m) ** 2, 0) / hs.length) / m;
    };
    assert.ok(spread(0) < 0.08, `${tabStyle}: ${spread(0)}`);
    assert.ok(spread(100) > 0.18 && spread(100) > spread(45) && spread(45) > spread(0), `${tabStyle}: ${spread(45)} ${spread(100)}`);
  }
  const r = cutPieces({ rings: [[[0, 0], [200, 0], [200, 140], [0, 140]]], cols: 20, rows: 14, jitter: 0, rng: seeded(2), tab: (k) => knob(k * 1.45) });
  assert.equal(r.pieces.length, 280);
  assert.ok(r.tabs > r.edges * 0.95, `${r.tabs}/${r.edges}`);
});
