// Tynnslip (core/thinSection.js, core/thinSlide.js, core/photoGrains.js), målt mot reglene i kildene og et testbilde med fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNoise } from '../core/noise.js';
import { insideRings } from '../core/fillEngine.js';
import { runPipeline } from '../core/pipeline.js';
import { createRng } from '../core/prng.js';
import { defaultGlobals } from '../core/settings.js';
import { thinDemo } from '../core/thinDemo.js';
import { colourOf, grains, interference, MINERAL_KEYS, MINERALS, mixedRock, retardation, ROCKS } from '../core/thinSection.js';
import { splitGrains } from '../core/photoGrains.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const stone = getGenerator('stone');
const draw = (params = {}, image = null) => runPipeline({ generator: stone, params: { ...defaultParams(stone), look: 'thin', ...params }, globals: defaultGlobals(), inputs: { image } });
const lines = (r, i) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];
const total = (list) => list.reduce((s, pl) => s + pl.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - pl[i][0], q[1] - pl[i][1]), 0), 0);
const onSheet = (r, why) => {
  const b = r.paper.boundsMm;
  assert.ok(r.layers.some((l) => l.polylines.length), why);
  for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > b.x - 0.1 && y > b.y - 0.1 && x < b.x + b.w + 0.1 && y < b.y + b.h + 0.1, `${why}: ${l.name}`);
};

test('interferensfarger: veiforskjellen gir de samme fargene som i kildene', () => {
  // Kvarts på 0,03 mm blir høyst hvit av første orden, glimmer og olivin går til andre orden eller høyere, kalkspat er blek
  assert.equal(colourOf(retardation(30, MINERALS.quartz.bire)), 0);
  assert.ok(retardation(30, MINERALS.olivine.bire) > 1100);
  assert.equal(colourOf(retardation(30, MINERALS.calcite.bire)), 5);
  assert.deepEqual(interference(0), [0, 0, 0]);
  const [r, g, b] = interference(660); // blå av andre orden
  assert.ok(b > r && b > g);
  const [r2, g2, b2] = interference(800); // grønn
  assert.ok(g2 > r2 && g2 > b2);
  const [r3, , b3] = interference(400); // gul
  assert.ok(r3 > b3 + 0.3);
  assert.deepEqual([400, 660, 800, 1060].map(colourOf), [1, 3, 4, 2]);
});

test('kornene dekker hele flaten og ligger i en fast rekkefølge', () => {
  const b = { x: 10, y: 10, w: 120, h: 90 };
  for (const key of ['granite', 'micaSchist', 'marble']) {
    const list = grains(b, ROCKS[key], { size: 14, natural: 0, layerDeg: 20, foldPct: 0, rng: createRng(3), noise: createNoise(3) });
    let hit = 0;
    for (let i = 0; i < 400; i++) {
      const [x, y] = [b.x + 1 + ((i * 37.7) % (b.w - 2)), b.y + 1 + ((i * 17.3) % (b.h - 2))];
      if (list.some((g) => insideRings([g.ring], x, y))) hit++;
    }
    assert.ok(hit > 396, `${key}: ${hit}`);
    const kinds = new Set(list.map((g) => g.mineral));
    for (const m of [...Object.keys(ROCKS[key].matrix), ...ROCKS[key].crystals.filter((c) => c[2] > 0.05).map((c) => c[0])]) assert.ok(kinds.has(m), `${key} mangler ${m}`);
  }
});

test('når bordet dreies 90°, er alt som før, og 45° gir andre mørke korn', () => {
  const [a, half, full] = [0, 45, 90].map((thinTurnDeg) => draw({ thinTurnDeg }));
  assert.deepEqual(full.layers, a.layers);
  assert.notDeepEqual(lines(half, 3), lines(a, 3));
  assert.deepEqual(lines(half, 0), lines(a, 0)); // kornene ligger der de lå
});

test('bergartene: riktige farger, alt på arket og likt hver gang', () => {
  for (const thinRock of [...Object.keys(ROCKS), 'own', 'samples']) for (const o of [{ detail: '4', thinView: 'circle', thinCross: true, thinLabel: true }, { detail: '1', fantasy: 100, thinForm: 'leaves', thinNaturalPct: 100, thinGrainMm: 8 }]) {
    const r = draw({ thinRock, ...o });
    onSheet(r, `${thinRock} ${JSON.stringify(o)}`);
    if (o.detail === '4' && thinRock !== 'basalt') assert.deepEqual(draw({ thinRock, ...o }).layers, r.layers);
  }
  // Marmor er blek av høy orden, og sandstein er grå og hvit
  const most = (r) => [6, 7, 8, 9, 10, 11].map((i) => total(lines(r, i))).reduce((m, v, i, all) => (v > all[m] ? i : m), 0);
  assert.equal(most(draw({ thinRock: 'marble' })), 5);
  assert.equal(most(draw({ thinRock: 'sandstone' })), 0);
});

test('hvert mineral kan velges alene, og uten farger er det bare linjer', () => {
  const off = Object.fromEntries(MINERAL_KEYS.map((k) => [`mix${k[0].toUpperCase()}${k.slice(1)}`, 0]));
  for (const k of MINERAL_KEYS) onSheet(draw({ thinRock: 'own', ...off, [`mix${k[0].toUpperCase()}${k.slice(1)}`]: 5 }), k);
  onSheet(draw({ thinRock: 'own', ...off }), 'ingen valgt');
  assert.deepEqual(Object.keys(mixedRock({}).matrix), ['quartz']);
  const bare = draw({ thinColour: 'none' });
  assert.ok(bare.layers.every((l) => l.layerIndex < 3));
});

test('én polarisator: bare mineraler med egen farge får streker', () => {
  const r = draw({ thinLight: 'plane' });
  assert.ok(lines(r, 7).length > 5); // brun biotitt
  assert.equal(lines(r, 6).length, 0); // kvarts og feltspat er klare
});

test('mikroskopfoto: kornene i testbildet finnes igjen', () => {
  const img = thinDemo('peridotite', 420, 420);
  const n = img.width * img.height;
  const ch = [0, 1, 2].map((c) => Float32Array.from({ length: n }, (_, i) => img.data[i * 4 + c] / 255));
  const got = splitGrains(ch, img.width, img.height, { sensitivity: 0.5, least: 60 });
  // For hvert stort korn i fasiten: ett lest felt dekker det meste av det, og feltet er ikke mye større enn kornet
  const real = new Map();
  for (let i = 0; i < n; i++) { const k = img.truth.owner[i]; if (!real.has(k)) real.set(k, new Map()); const m = real.get(k); m.set(got.labels[i], (m.get(got.labels[i]) ?? 0) + 1); }
  let [good, all] = [0, 0];
  for (const m of real.values()) {
    const size = [...m.values()].reduce((s, v) => s + v, 0);
    if (size < 900) continue;
    all++;
    const [id, most] = [...m].sort((p, q) => q[1] - p[1])[0];
    if (most > size * 0.8 && got.list[id].count < size * 1.35) good++;
  }
  assert.ok(good >= all * 0.7, `${good}/${all}`);
});

test('mikroskopfoto: tegningen får korngrenser og farger, også med fiktiv del', () => {
  const img = thinDemo('gabbro', 420, 420);
  for (const fiction of ['none', 'grow', 'split']) {
    const r = draw({ source: 'photo', fiction }, img);
    onSheet(r, fiction);
    assert.ok(lines(r, 0).length > 20, fiction);
    assert.ok([6, 7, 8, 9, 10, 11].filter((i) => lines(r, i).length).length >= 3, fiction);
    assert.equal(lines(r, 4).length > 0, fiction !== 'none');
  }
});

test('steinen sett med øyet er som før', () => {
  const eye = runPipeline({ generator: stone, params: defaultParams(stone), globals: defaultGlobals(), inputs: {} });
  assert.deepEqual(eye.layers.map((l) => l.name), ['Lag og korn', 'Fine detaljer']);
});
