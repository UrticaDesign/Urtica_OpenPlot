// Lys og skygge (core/light.js, core/shade.js) og flater i rommet (core/surface3d.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { darkness, lightFrom } from '../core/light.js';
import { createNoise } from '../core/noise.js';
import { createRng } from '../core/prng.js';
import { runPipeline } from '../core/pipeline.js';
import { relief } from '../core/relief.js';
import { defaultGlobals } from '../core/settings.js';
import { shadeLines } from '../core/shade.js';
import { SHELL_FANTASIES, SHELL_KINDS, SHELL_VIEWS, shell } from '../core/shells.js';
import { makeScene, turner } from '../core/surface3d.js';
import { GENERATORS, defaultParams } from '../generators/index.js';

const length = (list) => list.reduce((s, pl) => s + pl.slice(1).reduce((m, q, i) => m + Math.hypot(q[0] - pl[i][0], q[1] - pl[i][1]), 0), 0);
const R = 40;
const ball = {
  box: { x: 60, y: 60, w: 2 * R, h: 2 * R },
  facing(x, y) {
    const [u, v] = [(x - 100) / R, (y - 100) / R];
    const q = 1 - u * u - v * v;
    return q > 0 ? { n: [u, v, Math.sqrt(q)], z: Math.sqrt(q) * R, id: 0, hollow: false } : null;
  },
};
const p = { shade: 'form', lightDeg: 270, lightHeightDeg: 35, shadePct: 100, shadeSpacingMm: 0.8, shadeAngleDeg: 20, castShadow: false };
const middle = (list) => {
  const pts = list.flat();
  return [0, 1].map((k) => pts.reduce((s, q) => s + q[k], 0) / pts.length);
};

test('lyset kommer fra den retningen feltet sier', () => {
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} ${b}`));
  near(lightFrom(0, 0), [0, -1, 0]);
  near(lightFrom(90, 0), [1, 0, 0]);
  near(lightFrom(12, 90), [0, 0, 1]);
  assert.ok(darkness([1, 0, 0.2], lightFrom(90, 20)) < 0.2 && darkness([-1, 0, 0.2], lightFrom(90, 20)) > 0.9);
});

test('skyggen ligger på siden bort fra lyset, i alle strekmåter', () => {
  for (const shade of ['form', 'straight', 'cross', 'dots']) for (const [lightDeg, axis, sign] of [[270, 0, 1], [90, 0, -1], [0, 1, 1], [180, 1, -1]]) {
    const lines = shadeLines({ ...p, shade, lightDeg }, [ball]);
    assert.ok(lines.length > 5, shade);
    assert.ok((middle(lines)[axis] - 100) * sign > 6, `${shade} ${lightDeg}: ${middle(lines)}`);
    assert.ok(lines.flat().every(([x, y]) => Math.hypot(x - 100, y - 100) < R + 1), shade);
  }
  assert.deepEqual(shadeLines({ ...p, shade: 'none' }, [ball]), []);
});

test('mer styrke gir mer skygge, og kastet skygge faller på arket bak legemet', () => {
  assert.ok(length(shadeLines({ ...p, shadePct: 140 }, [ball])) > length(shadeLines({ ...p, shadePct: 60 }, [ball])) * 1.3);
  const cast = shadeLines({ ...p, castShadow: true }, [ball]).filter((pl) => pl.some(([x, y]) => Math.hypot(x - 100, y - 100) > R + 2));
  assert.ok(cast.length > 10 && cast.flat().every(([x]) => x > 85));
});

test('alle naturmønstre med lys: av som standard, og skyggen følger lyset, holder seg på arket og får eget lag', () => {
  const on = GENERATORS.filter((g) => g.meta.params.some((d) => d.key === 'lightHeightDeg'));
  assert.ok(on.length >= 12, on.map((g) => g.meta.id).join());
  const extra = { stone: { kind: 'pebbles' } };
  for (const g of on) {
    // Skjelettene er nye og tegnes med skygge fra start. De andre må ligne på tegninger som er laget før.
    assert.equal(defaultParams(g).shade, g.meta.id === 'skeletons' ? 'form' : 'none');
    const base = { ...defaultParams(g), detail: '1', shade: 'none', ...extra[g.meta.id] };
    const draw = (o) => runPipeline({ generator: g, params: { ...base, ...o }, globals: defaultGlobals() });
    const light = (r) => r.layers.find((l) => l.name === 'Lys og skygge')?.polylines ?? [];
    assert.equal(light(draw({})).length, 0, g.meta.id);
    const [a, b] = [draw({ shade: 'form' }), draw({ shade: 'form', lightDeg: 135 })];
    assert.ok(light(a).length > 5, `${g.meta.id}: ${light(a).length}`);
    assert.notDeepEqual(light(a), light(b), g.meta.id);
    const { x, y, w, h } = a.paper.boundsMm;
    assert.ok(light(a).flat().every(([u, v]) => u >= x - 0.01 && v >= y - 0.01 && u <= x + w + 0.01 && v <= y + h + 0.01), g.meta.id);
    // Resten av tegningen er den samme (brosteinens faste skygge finnes først fra nivå 3)
    assert.ok(draw({}).layers.length > 0 && a.layers.length > draw({}).layers.length, g.meta.id);
  }
});

test('relieff: en form buer ut mot lyset, og en grop motsatt', () => {
  const ring = Array.from({ length: 60 }, (_, i) => [50 + 20 * Math.cos((i / 60) * 2 * Math.PI), 50 + 20 * Math.sin((i / 60) * 2 * Math.PI)]);
  const [up] = relief([{ rings: [ring] }]);
  const [down] = relief([{ rings: [ring] }], { sign: -1 });
  assert.ok(up.facing(62, 50).n[0] > 0.2 && down.facing(62, 50).n[0] < -0.2);
  assert.equal(up.facing(75, 50), null);
  assert.deepEqual(relief([]), []);
  // Den fremste formen dekker den bak
  assert.equal(relief([{ rings: [ring] }, { rings: [ring.map(([x, y]) => [x + 15, y])] }])[0].facing(60, 50).id, 1);
});

test('det som ligger bak en flate, skjules', () => {
  const flat = (z, s) => ({ point: (u, v) => [(u - 0.5) * s, (v - 0.5) * s, z], nu: 4, nv: 4 });
  const scene = makeScene([flat(0, 2), flat(1, 1)], { px: 200 });
  const [a, b] = scene.show(Array.from({ length: 101 }, (_, i) => [-1 + i / 50, 0, 0]));
  assert.ok(Math.abs(a.at(-1)[0] + 0.5) < 0.05 && Math.abs(b[0][0] - 0.5) < 0.05);
  const [x, y, z] = turner(0, Math.PI / 2)([1, 0, 0]);
  assert.ok(Math.abs(x) < 1e-9 && y === 0 && Math.abs(z + 1) < 1e-9);
});

test('skjell: hver side og hver fantasi gir en hel tegning, og alder, bredde og slitasje endrer den', () => {
  const make = (kind, o) => shell(kind, { mm: 60, level: 2, rng: createRng(3), noise: createNoise(3), ...o });
  const flat = (s) => JSON.stringify([s.rim, s.ribs, s.growth]);
  for (const kind of SHELL_KINDS) {
    const base = flat(make(kind, {}));
    for (const o of [...SHELL_VIEWS.map((view) => ({ view })), ...SHELL_FANTASIES.map((fantasyForm) => ({ fantasy: 1, fantasyForm }))]) {
      const s = make(kind, o);
      assert.ok(s.rim.length && s.rim.flat(2).every(Number.isFinite), `${kind} ${JSON.stringify(o)}`);
      if (o.fantasy && kind !== 'nautilus') assert.notEqual(flat(s), base, `${kind} ${o.fantasyForm}`);
    }
    if (kind === 'nautilus') continue;
    for (const o of [{ age: 0.1 }, { fat: 1.3 }, { worn: 1 }, { wobble: 2 }]) assert.notEqual(flat(make(kind, o)), base, `${kind} ${JSON.stringify(o)}`);
  }
});
