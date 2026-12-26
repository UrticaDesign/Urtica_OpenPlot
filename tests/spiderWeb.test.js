// Edderkoppnett (core/spiderWeb.js, core/webPhoto.js), målt mot testbilder med kjent fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEBS, cutDiscs, dewDrops, orbWeb } from '../core/spiderWeb.js';
import { webDemo } from '../core/webDemo.js';
import { joinStraight, readWeb } from '../core/webPhoto.js';
import { toLuminance } from '../core/imageFilters.js';
import { length } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const gen = getGenerator('spiderWeb');
const draw = (params = {}, image = null, globals = {}) => runPipeline({ generator: gen, params: { ...defaultParams(gen), ...params }, globals: { ...defaultGlobals(), ...globals }, inputs: { image } });
const lines = (r, i) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];
const total = (list) => list.reduce((s, pl) => s + length(pl), 0);
const box = { x: 0, y: 0, w: 180, h: 180 };
const make = (id, more = {}) => orbWeb({ box, web: WEBS[id], level: 3, radii: WEBS[id].radii, mesh: 90 * WEBS[id].mesh, hang: 0, rng: createRng(3), ...more });

test('korsedderkoppen: 33 eiker, flest nedover, slik det er målt', () => {
  let [up, side, down] = [0, 0, 0];
  for (let s = 1; s <= 30; s++) {
    const w = make('cross', { rng: createRng(s) });
    assert.equal(w.angles.length, 33);
    for (const a of w.angles) {
      const q = Math.sin(a);
      if (q > Math.SQRT1_2) down++;
      else if (q < -Math.SQRT1_2) up++;
      else side++;
    }
  }
  // Målt: 6,8 opp, 7,8 til hver side og 10,7 ned
  assert.ok(Math.abs(up / 30 - 6.8) < 0.8 && Math.abs(side / 60 - 7.8) < 0.8 && Math.abs(down / 30 - 10.7) < 0.9, `${up / 30} ${side / 60} ${down / 30}`);
});

test('fangtråden holder avstand, og går sjelden av', () => {
  const w = make('cross');
  assert.ok(w.spiral.length < 25, `${w.spiral.length} biter`);
  // Avstand mellom rundene rett ned fra navet
  const hits = [];
  for (const pl of w.spiral) for (let i = 1; i < pl.length; i++) {
    const [p, q] = [pl[i - 1], pl[i]];
    const [a, b] = [p[0] - w.center[0], q[0] - w.center[0]];
    if (a > 0 !== b > 0 && p[1] > w.center[1]) hits.push(p[1] + ((q[1] - p[1]) * a) / (a - b));
  }
  hits.sort((a, b) => a - b);
  const mesh = 90 * WEBS.cross.mesh;
  const gaps = hits.slice(1).map((v, i) => v - hits[i]);
  assert.ok(gaps.length > 12);
  for (const g of gaps) assert.ok(g > mesh * 0.6 && g < mesh * 1.4, `${g}`);
});

test('sektoredderkoppen har en åpen sektor med bare signaltråden', () => {
  const w = make('sector');
  const signal = w.spokes.at(-1);
  const a = Math.atan2(signal[1][1] - w.center[1], signal[1][0] - w.center[0]);
  assert.ok(a < -1 && a > -2.2, 'oppe');
  for (const pl of w.spiral) for (const [x, y] of pl) {
    const d = Math.abs(((Math.atan2(y - w.center[1], x - w.center[0]) - a + Math.PI * 5) % (Math.PI * 2)) - Math.PI);
    assert.ok(d > 0.12, `fangtråd i sektoren: ${d}`);
  }
});

test('alle arter, nivåer og former holder seg på arket og er like hver gang', () => {
  for (const species of [...Object.keys(WEBS), 'mixed'])
    for (const more of [{ detail: '1' }, { detail: '4', damage: 1, hang: 1, dew: 'all', count: 3 }, { fantasy: 100, fantasyForm: 'swirl' }, { fantasy: 100, fantasyForm: 'star', surround: 'ring' }, { fantasy: 100, fantasyForm: 'flower', surround: 'corner' }]) {
      const r = draw({ species, ...more });
      const b = r.paper.boundsMm;
      assert.ok(total(lines(r, 0)) > 50, species);
      for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > b.x - 0.1 && y > b.y - 0.1 && x < b.x + b.w + 0.1 && y < b.y + b.h + 0.1, `${species} ${JSON.stringify(more)} ${x} ${y}`);
      assert.deepEqual(draw({ species, ...more }).layers, r.layers);
    }
  assert.notDeepEqual(lines(draw(), 1), lines(draw({ webVariation: 2 }), 1));
});

test('nivåene gir flere tråder, og slitasje gir færre', () => {
  const n = ['1', '2', '3'].map((detail) => total(lines(draw({ detail }), 1)));
  assert.ok(n[0] < n[1] && n[1] < n[2]);
  assert.ok(total(lines(draw({ damage: 0.8 }), 1)) < n[2] * 0.95);
});

test('duggdråper ligger på tråden, dekker ikke hverandre, og tråden stopper ved dem', () => {
  const pl = [[0, 0], [60, 0], [60, 40]];
  const drops = dewDrops([pl], { spacing: 3, size: 2, vary: 0.5, rng: createRng(1) });
  assert.ok(drops.length > 20);
  for (const [i, a] of drops.entries()) {
    assert.ok(Math.abs(a[1]) < 1e-9 || Math.abs(a[0] - 60) < 1e-9);
    for (const c of drops.slice(i + 1)) assert.ok(Math.hypot(a[0] - c[0], a[1] - c[1]) >= a[2] + c[2]);
  }
  const cut = cutDiscs([pl], drops);
  for (const q of cut.flat()) for (const d of drops) assert.ok(Math.hypot(q[0] - d[0], q[1] - d[1]) > d[2] - 1e-6);
  assert.ok(total(cut) > 100 - drops.reduce((s, d) => s + d[2] * 2, 0) - 10);
});

test('nett i foto: navet, eikene og trådavstanden leses riktig', () => {
  for (const kind of ['dew', 'sector', 'faint']) {
    const d = webDemo(kind, 640, 640);
    const r = readWeb(toLuminance(d.data, 640, 640), 640, 640);
    const off = Math.hypot(r.hub[0] - d.truth.hub[0], r.hub[1] - d.truth.hub[1]);
    assert.ok(off < 8, `${kind}: navet er ${off} piksler feil`);
    assert.ok(Math.abs(r.angles.length - d.truth.angles.length) <= 3, `${kind}: ${r.angles.length} av ${d.truth.angles.length} eiker`);
    assert.ok(Math.abs(r.mesh / d.truth.mesh - 1) < 0.15, `${kind}: ${r.mesh} mot ${d.truth.mesh}`);
    if (kind === 'dew') assert.ok(r.drops.length > 500);
  }
});

test('foto: den fiktive delen ligger utenfor bildet og endrer ikke det som er lest', () => {
  const d = webDemo('dew', 480, 480);
  const g = { cropRightPct: 35 };
  const plain = draw({ source: 'photo' }, d, g);
  assert.equal(lines(plain, 4).length, 0);
  const r = draw({ source: 'photo', fiction: 'grow' }, d, g);
  const { place } = r.layers.find((l) => l.photo).photo;
  assert.ok(lines(r, 4).length > 5);
  for (const [x, y] of lines(r, 4).flat()) assert.ok(x <= place.x + 0.1 || y <= place.y + 0.1 || x >= place.x + place.w - 0.1 || y >= place.y + place.h - 0.1);
  assert.ok(draw({ source: 'photo', dew: 'photo' }, { id: 'x', width: 50, height: 50, data: new Uint8ClampedArray(10000).fill(90) }).layers);
});

test('biter skjøtes rett fram i et kryss', () => {
  const out = joinStraight([[[0, 0], [10, 0]], [[10, 0], [20, 0]], [[10, 0], [10, 10]], [[10, -10], [10, 0]]], 1);
  assert.equal(out.length, 2);
  for (const pl of out) assert.ok(Math.abs(length(pl) - 20) < 1e-9);
});
