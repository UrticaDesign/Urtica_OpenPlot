// Treverk og årringer (generators/wood.js): ringene krysser ikke, avstandsvakten virker, og fyllet treffer riktig del.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getGenerator, defaultParams } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { shapeTester } from '../core/shapes.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';

const gen = getGenerator('wood');
const SPECIES = Object.keys(gen.meta.presets);
const b = { x: 20, y: 20, w: 170, h: 257 };
const params = (species, more = {}) => ({ ...defaultParams(gen), species, ...gen.meta.presets[species], ...more });
const draw = (p, seed = 5) => gen.generate({ boundsMm: b, params: p, rng: createRng(seed), noise: createNoise(seed) });
const layer = (layers, name) => layers.find((l) => l.name === name)?.polylines ?? [];
const closed = (pl) => Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 1e-6;
const inside = (pt, ring) => shapeTester([ring])(pt[0], pt[1]);
const area = (r) => Math.abs(r.slice(1).reduce((s, q, i) => s + r[i][0] * q[1] - q[0] * r[i][1], 0) / 2);
/** Korteste avstand fra punktene i a til strekene i c. */
const minDist = (a, c) => {
  let m = Infinity;
  for (const [x, y] of a)
    for (let i = 1; i < c.length; i++) {
      const [ax, ay] = c[i - 1], dx = c[i][0] - ax, dy = c[i][1] - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
  return m;
};

test('treverk: ringene ligger inni hverandre og krysser aldri, for alle treslag', () => {
  for (const s of SPECIES)
    for (const seed of [1, 2, 3]) {
      const rings = [...layer(draw(params(s, { minGapMm: 0.2, age: 30 }), seed), 'Kjerneved'), ...layer(draw(params(s, { minGapMm: 0.2, age: 30 }), seed), 'Årringer')].filter(closed).sort((p, q) => area(p) - area(q));
      assert.ok(rings.length > 8, `${s}: ${rings.length} hele ringer`);
      for (let i = 1; i < rings.length; i++) assert.ok(rings[i - 1].every((q) => inside(q, rings[i])), `${s} seed ${seed}: ring ${i}`);
    }
});

test('treverk: antall årringer er alderen, og nivå 1 har få ringer', () => {
  const n = (p) => layer(draw(p), 'Årringer').length + layer(draw(p), 'Kjerneved').length;
  assert.equal(n(params('spruce', { age: 25, climate: 0, waviness: 0, lobes: 0, eccentric: 0 })), 25);
  for (const s of SPECIES) assert.ok(n(params(s, { detail: '1' })) <= 24, s);
});

test('treverk: linjene holder avstand når ringene er for tette', () => {
  const far = draw(params('juniper', { age: 200, minGapMm: 1.2, bark: 'none' }));
  const near = draw(params('juniper', { age: 200, minGapMm: 0.3, bark: 'none' }));
  const ink = (ls) => ls.flatMap((l) => l.polylines).reduce((s, pl) => s + pl.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - pl[i][0], q[1] - pl[i][1]), 0), 0);
  assert.ok(ink(far) < ink(near) * 0.6);
  // Rund stamme: avstanden kan måles direkte
  const round = layer(draw(params('spruce', { age: 200, minGapMm: 0.8, waviness: 0, lobes: 0, eccentric: 0, bark: 'none' })), 'Årringer');
  for (let i = 1; i < round.length; i++) assert.ok(minDist(round[i], round[i - 1]) >= 0.8 * 0.85 - 0.05, `linje ${i}`);
});

test('treverk: alt får plass på arket, også barken', () => {
  for (const s of SPECIES)
    for (const barkThicknessMm of [1, 25])
      for (const l of draw(params(s, { detail: '3', bark: 'plates', barkThicknessMm })))
        for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x >= b.x - 1e-6 && x <= b.x + b.w + 1e-6 && y >= b.y - 1e-6 && y <= b.y + b.h + 1e-6, `${s} ${l.name}`);
});

test('treverk: «Fyll hele arket» og hjørnet dekker arket', () => {
  for (const view of ['cover', 'corner'])
    for (const s of SPECIES) {
      const outer = layer(draw(params(s, { view })), 'Årringer').filter(closed).sort((p, q) => area(q) - area(p))[0];
      for (const c of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) assert.ok(inside(c, outer), `${s} ${view}`);
    }
});

test('treverk: fyllet holder seg i den valgte delen', () => {
  const p = params('oak', { interpretation: 'creative', fillArea: 'heart' });
  const heart = layer(draw(p), 'Kjerneved').filter(closed).sort((q, r) => area(r) - area(q))[0];
  const mid = (pl) => pl[Math.floor(pl.length / 2)].map((v, k) => (v + pl[Math.floor((pl.length - 1) / 2)][k]) / 2);
  const inHeart = (fillArea) => {
    const lines = layer(draw({ ...p, fillArea }), 'Fyll');
    assert.ok(lines.length > 10, fillArea);
    return lines.filter((pl) => inside(mid(pl.length === 2 ? [pl[0], pl[1]] : pl), heart)).length / lines.length;
  };
  assert.ok(inHeart('heart') > 0.98);
  assert.ok(inHeart('sap') < 0.02);
});

test('treverk: én penn gir ett lag, og samme seed gir samme tre', () => {
  const p = params('oak', { detail: '3', partLayers: false, interpretation: 'creative' });
  const run = (seed) => runPipeline({ generator: gen, params: p, globals: { ...defaultGlobals(), seed } }).layers;
  assert.equal(run(4).length, 1);
  assert.deepEqual(run(4), run(4));
  assert.notDeepEqual(run(4), run(5));
});

// --- Planke (core/plank.js) ---
const board = (species, more = {}) => params(species, { cut: 'plank', ...more });
const segments = (pl) => pl.slice(1).map((q, i) => [pl[i], q]);
const crossing = ([a, c], [d, e]) => {
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, c, d) * side(a, c, e) < 0 && side(d, e, a) * side(d, e, c) < 0;
};

test('planke: årringene krysser aldri hverandre eller kvistene, og alt ligger på arket', () => {
  for (const s of SPECIES)
    for (const seed of [2, 9]) {
      const layers = draw(board(s, { detail: s === 'pine' ? '3' : '2', knots: 6, crook: 0.8, plankEdge: false }), seed);
      const lines = layers.filter((l) => l.name !== 'Margstråler og porer').flatMap((l) => l.polylines);
      assert.ok(lines.length > 20, s);
      const cells = new Map();
      lines.forEach((pl, id) => segments(pl).forEach((sg) => {
        for (const [x, y] of sg) assert.ok(x >= b.x - 1e-6 && x <= b.x + b.w + 1e-6 && y >= b.y - 1e-6 && y <= b.y + b.h + 1e-6, `${s} utenfor arket`);
        const [[x0, y0], [x1, y1]] = sg;
        for (let i = Math.floor(Math.min(x0, x1) / 5); i <= Math.floor(Math.max(x0, x1) / 5); i++)
          for (let j = Math.floor(Math.min(y0, y1) / 5); j <= Math.floor(Math.max(y0, y1) / 5); j++) {
            const k = `${i},${j}`, list = cells.get(k) ?? cells.set(k, []).get(k);
            for (const [other, q] of list) assert.ok(other === id || !crossing(sg, q), `${s} seed ${seed}: linje ${id} krysser ${other}`);
            list.push([id, sg]);
          }
      }));
    }
});

test('planke: rett stamme gir buer med toppen midt på planken, og retningen kan snus', () => {
  const calm = { waviness: 0, crook: 0, knots: 0, plankEdge: false, heartwood: false, archLength: 0.2 };
  const tops = (p, x, y) => layer(draw(p), 'Årringer').filter((pl) => pl.length > 20).map((pl) => pl.reduce((m, q) => (q[y] * (y ? 1 : -1) < m[y] * (y ? 1 : -1) ? q : m))).filter((q) => q[y] > b.y + 5 && q[y] < b.y + (y ? b.h : b.w) - 5).map((q) => q[x]);
  const up = tops(board('spruce', calm), 0, 1);
  assert.ok(up.length > 5 && up.every((x) => Math.abs(x - (b.x + b.w / 2)) < 3), `${up}`);
  const across = tops(board('spruce', { ...calm, grainDir: 'across' }), 1, 0);
  assert.ok(across.length > 5 && across.every((y) => Math.abs(y - (b.y + b.h / 2)) < 3), `${across}`);
});

test('planke: linjene holder avstand, også mot seg selv', () => {
  const p = board('juniper', { age: 200, minGapMm: 1, plankEdge: false, knots: 0 });
  const lines = draw(p).flatMap((l) => l.polylines);
  for (let i = 0; i < lines.length; i++) for (let j = 0; j < i; j++) assert.ok(minDist(lines[i], lines[j]) > 0.6, `${i} og ${j}`);
});

test('planke: fyllet følger delen, går utenom kvistene, og antall kvister stemmer', () => {
  const p = board('pine', { interpretation: 'creative', fillArea: 'all', woodFillAngleDeg: 0, knots: 4, detail: '1' });
  const layers = draw(p);
  const knots = layer(layers, 'Kvister');
  assert.equal(knots.length, 8); // to ringer i hver kvist på nivå 1
  const outer = knots.sort((q, r) => area(r) - area(q)).slice(0, 4);
  const mids = layer(layers, 'Fyll').map((pl) => [(pl[0][0] + pl.at(-1)[0]) / 2, (pl[0][1] + pl.at(-1)[1]) / 2]);
  assert.ok(mids.length > 50 && layer(layers, 'Fyll').flat().every((q) => !outer.some((k) => inside(q, k))));
  const ink = (fillArea) => layer(draw({ ...p, fillArea }), 'Fyll').reduce((s, pl) => s + segments(pl).reduce((t, [q, r]) => t + Math.hypot(q[0] - r[0], q[1] - r[1]), 0), 0);
  const all = ink('all');
  assert.ok(Math.abs(ink('heart') + ink('sap') - all) < all * 0.03);
});

test('planke: ytterpunktene for alle innstillinger gir en gyldig tegning', () => {
  const nums = gen.meta.params.filter((d) => d.type === 'range' && ['archLength', 'pithDist', 'sideways', 'crook', 'knots', 'knotMm', 'age', 'waviness'].includes(d.key));
  for (const d of nums)
    for (const v of [d.min, d.max]) {
      const ls = draw(board('oak', { [d.key]: v, interpretation: 'creative' }));
      assert.ok(ls.flatMap((l) => l.polylines).flat(2).every(Number.isFinite) && ls.length > 1, `${d.key} ${v}`);
    }
});
