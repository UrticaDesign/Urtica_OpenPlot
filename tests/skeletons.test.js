// Skjeletter (core/skeletons.js, core/boneShade.js og generators/skeletons.js): antall knokler, deler, overlapp, lys, funn og foto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boneSolid } from '../core/boneShade.js';
import { insideRings } from '../core/fillEngine.js';
import { naturalDemo } from '../core/naturalDemo.js';
import { runPipeline } from '../core/pipeline.js';
import { createRng } from '../core/prng.js';
import { defaultGlobals } from '../core/settings.js';
import { SKELETON_FANTASIES, SKELETON_KINDS, SKELETON_PARTS, skeleton } from '../core/skeletons.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const G = getGenerator('skeletons');
const draw = (params = {}, image = null) => runPipeline({ generator: G, params: { ...defaultParams(G), ...params }, globals: defaultGlobals(), inputs: { image } });
const named = (r, name) => r.layers.filter((l) => l.name === name).flatMap((l) => l.polylines);
const lines = (r) => r.layers.flatMap((l) => l.polylines);
const total = (list) => list.reduce((s, pl) => s + pl.reduce((m, q, i) => (i ? m + Math.hypot(q[0] - pl[i - 1][0], q[1] - pl[i - 1][1]) : 0), 0), 0);
const bones = (kind, o = {}) => skeleton(kind, { part: 'whole', fantasy: 0, form: 'wings', rng: createRng(4), pose: [0, 0], ...o });

function onSheet(r, what) {
  const all = lines(r);
  assert.ok(all.length > 3, what);
  for (const pl of all) for (const [x, y] of pl) assert.ok(Number.isFinite(x) && Number.isFinite(y) && x > 9.9 && y > 9.9 && x < 200.1 && y < 287.1, `${what}: ${x},${y}`);
}

test('alle arter har hele knokler, og delene er utsnitt av hele dyret', () => {
  for (const kind of SKELETON_KINDS) {
    const all = bones(kind);
    assert.ok(all.length > 40, `${kind}: ${all.length}`);
    for (const q of all) for (const [x, y] of [...(q.ring ?? q.line), ...q.holes.flat()]) assert.ok(Number.isFinite(x) && Number.isFinite(y), kind);
    for (const part of SKELETON_PARTS) {
      const some = bones(kind, { part });
      assert.ok(some.length > 0 && some.length <= all.length, `${kind} ${part}`);
    }
  }
});

test('hver art kan tegnes, hel og som skalle, og holder seg på arket', () => {
  for (const species of SKELETON_KINDS) for (const part of ['whole', 'skull']) onSheet(draw({ species, part }), `${species} ${part}`);
  onSheet(draw({ species: 'mixed', count: 12, turnDeg: 40 }), 'mixed');
});

test('knokler som ligger bak andre, er skjult', () => {
  const front = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
  const r = draw({ species: 'trex', part: 'skull', shade: 'none' });
  assert.ok(insideRings([front], 5, 5));
  // Tennene i kjeven starter i kanten av kjevebeinet, og ingen tann er tegnet to ganger
  const teeth = named(r, 'Tenner, klør og horn');
  assert.ok(teeth.length > 10);
  assert.equal(new Set(teeth.map((pl) => pl.map((q) => q.map((v) => v.toFixed(2))).join())).size, teeth.length);
});

test('lyset flytter skyggen, og alle måtene å skyggelegge på virker', () => {
  const skull = { species: 'trex', part: 'skull' };
  const middle = (r) => {
    const s = named(r, 'Skygge').flat();
    return s.reduce((m, q) => m + q[1], 0) / s.length;
  };
  assert.ok(middle(draw({ ...skull, lightDeg: 0 })) > middle(draw({ ...skull, lightDeg: 180 })) + 5, 'lys ovenfra gir skygge nederst');
  assert.equal(named(draw({ ...skull, shade: 'none' }), 'Skygge').length, 0);
  for (const shade of ['form', 'straight', 'cross', 'dots']) assert.ok(named(draw({ ...skull, shade, lightDeg: 90 }), 'Skygge').length > 50, shade);
  assert.ok(total(named(draw({ ...skull, shadePct: 180 }), 'Skygge')) > total(named(draw({ ...skull, shadePct: 40 }), 'Skygge')) * 1.4);
  assert.ok(named(draw({ ...skull, castShadow: true }), 'Skygge').length > named(draw(skull), 'Skygge').length);
});

test('flaten på en knokkel heller ut mot kanten, og hullene er tomme', () => {
  const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  const s = boneSolid([{ ring: box(0, 0, 60, 20), holes: [box(40, 5, 50, 15)], big: false }]);
  assert.ok(s.facing(20, 2).n[1] < -0.2 && s.facing(20, 18).n[1] > 0.2);
  assert.ok(Math.abs(s.facing(20, 10).n[1]) < 0.15 && s.facing(20, 10).z > s.facing(20, 2).z);
  assert.equal(s.facing(45, 10), null);
  assert.equal(s.facing(80, 10), null);
});

test('funn: spredte og manglende knokler, og fossil i en steinplate', () => {
  const key = (r) => JSON.stringify(named(r, 'Knokler'));
  assert.notEqual(key(draw()), key(draw({ scatterPct: 60 })));
  assert.ok(total(named(draw({ missingPct: 70 }), 'Knokler')) < total(named(draw(), 'Knokler')) * 0.95);
  const r = draw({ species: 'ichthyosaur', stone: true, scatterPct: 100 });
  assert.ok(named(r, 'Stein').length > 50);
  onSheet(r, 'fossil');
});

test('variant, naturlig variasjon og fantasi endrer dyret, og samme valg gir samme tegning', () => {
  const key = (p) => JSON.stringify(lines(draw(p)));
  const base = key({ species: 'cat' });
  assert.equal(base, key({ species: 'cat' }));
  assert.notEqual(base, key({ species: 'cat', skeletonVariation: 2 }));
  assert.notEqual(base, key({ species: 'cat', naturalPct: 200 }));
  for (const fantasyForm of SKELETON_FANTASIES) for (const species of SKELETON_KINDS) {
    const r = draw({ species, fantasy: 100, fantasyForm });
    onSheet(r, `${species} ${fantasyForm}`);
    assert.notEqual(JSON.stringify(lines(r)), key({ species }), `${species} ${fantasyForm}`);
  }
});

test('skallen leses fra et foto, og flere skjeletter kan vokse rundt', () => {
  const image = naturalDemo('dinoSkull');
  const r = draw({ source: 'photo' }, image);
  onSheet(r, 'foto');
  assert.ok(total(named(r, 'Knokler')) > 200);
  onSheet(draw({ source: 'photo', fiction: 'grow' }, image), 'foto med fiktiv del');
});
