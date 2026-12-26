// Årringer fra foto (generators/woodPhoto.js): avlesningen måles mot testbilder der fasiten er kjent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endgrainDemo, ENDGRAIN_DEMOS } from '../core/endgrainDemo.js';
import { findOuter, findPith, outerThrough, traceRings, woodMask } from '../core/ringTrace.js';
import { toChannel, toLuminance } from '../core/imageFilters.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams } from '../generators/index.js';
import * as woodPhoto from '../generators/woodPhoto.js';
import { formatPoints, parsePoints } from '../generators/woodPhoto.js';

const TAU = Math.PI * 2;
const gen = woodPhoto; // fotodelen av «Treverk og årringer»
const demos = Object.fromEntries(Object.keys(ENDGRAIN_DEMOS).map((k) => [k, endgrainDemo(k, 600)]));
const draw = (kind, params = {}, globals = {}) =>
  runPipeline({ generator: gen, params: { ...defaultParams(gen), ...params }, globals: { ...defaultGlobals(), ...globals }, inputs: { image: demos[kind] } });
const photo = (r) => r.layers.find((l) => l.photo).photo;
const layer = (r, i) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];

/** Leser bildet og teller hvor mange av de ekte årringene som ble funnet. */
function read(kind) {
  const im = demos[kind];
  const { width: W, height: H, truth } = im;
  const lum = toLuminance(im.data, W, H);
  const mask = woodMask([0, 1, 2].map((c) => toChannel(im.data, W, H, c)), W, H);
  const pith = findPith(lum, W, H, mask);
  const outer = findOuter(pith, W, H, mask, 720).map((v) => v * 0.94);
  const traced = traceRings(lum, W, H, pith, outer, {});
  const off = (ring, f) => {
    let s = 0;
    for (let k = 0; k < 720; k += 8) {
      const a = (k / 720) * TAU;
      const x = pith[0] + Math.cos(a) * ring.r[k] - truth.pith[0];
      const y = pith[1] + Math.sin(a) * ring.r[k] - truth.pith[1];
      s += Math.abs(Math.hypot(x, y) - f(Math.atan2(y, x))) / 90;
    }
    return s;
  };
  const hits = truth.rings.filter((f) => traced.rings.some((q) => off(q, f) < 4)).length;
  return { mask, pithOff: Math.hypot(pith[0] - truth.pith[0], pith[1] - truth.pith[1]), traced, hits, all: truth.rings.length };
}

test('margen og årringene stemmer med fasiten, også med sprekker og skjev marg', () => {
  for (const [kind, part] of [['pine', 0.9], ['cracked', 0.85], ['birch', 0.7]]) {
    const r = read(kind);
    assert.ok(r.mask, `${kind}: bakgrunnen ble ikke skilt ut`);
    assert.ok(r.pithOff < 5, `${kind}: margen ligger ${r.pithOff.toFixed(1)} px feil`);
    assert.ok(r.hits >= r.all * part, `${kind}: ${r.hits} av ${r.all} årringer`);
    assert.ok(r.traced.rings.length <= r.all + 2, `${kind}: for mange ringer`);
    assert.ok(r.traced.clarity > 0.7);
  }
});

test('årringene krysser aldri hverandre', () => {
  for (const kind of Object.keys(demos)) {
    const { rings } = read(kind).traced;
    for (let n = 1; n < rings.length; n++) for (let k = 0; k < 720; k++) assert.ok(rings[n].r[k] >= rings[n - 1].r[k], `${kind}: ring ${n}`);
  }
});

test('et bilde uten årringer sier fra med lav tydelighet', () => {
  const size = 300;
  const data = new Uint8ClampedArray(size * size * 4);
  let v = 12345;
  for (let i = 0; i < data.length; i += 4) {
    v = (v * 1103515245 + 12345) & 0x7fffffff;
    data[i] = data[i + 1] = data[i + 2] = 90 + ((v >> 12) % 90);
    data[i + 3] = 255;
  }
  const r = runPipeline({ generator: gen, params: defaultParams(gen), globals: defaultGlobals(), inputs: { image: { id: 'støy', data, width: size, height: size } } });
  assert.ok(photo(r).clarity < 0.6, `tydelighet ${photo(r).clarity}`);
  for (const l of r.layers) for (const pl of l.polylines) for (const q of pl) assert.ok(q.every(Number.isFinite));
});

test('egne punkter: margen flyttes dit, og ytterkanten går gjennom punktene', () => {
  const own = draw('pine', { pithPoint: '0.5000,0.4000' });
  assert.ok(photo(own).ownPith);
  const b = own.paper.boundsMm;
  assert.ok(Math.abs(photo(own).pith[0] - (b.x + b.w * 0.5)) < 0.5);
  assert.ok(Math.abs(photo(own).pith[1] - (b.y + b.h * 0.4)) < 0.5);

  const outer = new Float32Array(720).fill(100);
  const set = outerThrough(outer, [0, 0], [[80, 0], [0, 120], [-90, 0]]);
  assert.ok(Math.abs(set[0] - 80) < 0.5);
  assert.ok(Math.abs(set[180] - 120) < 0.5);
  assert.ok(Math.abs(set[360] - 90) < 0.5);
  assert.deepEqual(outerThrough(outer, [0, 0], []), outer);
  assert.deepEqual(parsePoints(formatPoints([[0.25, 0.5], [0.1, 1]])), [[0.25, 0.5], [0.1, 1]]);
  assert.deepEqual(parsePoints('tull;2,3;0.5'), []);
});

test('punktene følger bildet når det beskjæres eller speilvendes', () => {
  const at = '0.6000,0.5000';
  const crop = draw('pine', { pithPoint: at }, { cropLeftPct: 20 });
  const b = crop.paper.boundsMm;
  assert.ok(Math.abs(photo(crop).pith[0] - (b.x + b.w * 0.5)) < 0.7);
  const flip = draw('pine', { pithPoint: at }, { flipHorizontal: true });
  const f = flip.paper.boundsMm;
  assert.ok(Math.abs(photo(flip).pith[0] - (f.x + f.w * 0.4)) < 0.7);
});

test('nivåer, tynning og sprekker', () => {
  const count = (o) => layer(draw('pine', o), 0).length;
  assert.ok(count({ detail: '1' }) <= count({ detail: '2' }));
  assert.ok(count({ everyRing: 3 }) <= Math.ceil(count({}) / 3) + 1);
  const l4 = draw('pine', { detail: '4', minGapMm: 0.4 });
  assert.ok(layer(l4, 1).length > 10, 'streker i sommerveden');
  const over = draw('cracked');
  const stop = draw('cracked', { cracks: 'break' });
  const drawn = draw('cracked', { cracks: 'draw' });
  assert.ok(layer(stop, 0).length > layer(over, 0).length, 'årringene deles ved sprekken');
  assert.ok(layer(drawn, 2).length > layer(stop, 2).length, 'sprekken tegnes');
});

test('alt ligger på arket, og samme bilde gir samme tegning', () => {
  const a = draw('cracked', { detail: '4', cracks: 'draw' });
  const b = draw('cracked', { detail: '4', cracks: 'draw' });
  assert.deepEqual(a.layers.map((l) => l.polylines), b.layers.map((l) => l.polylines));
  const { x, y, w, h } = a.paper.boundsMm;
  for (const l of a.layers) for (const pl of l.polylines) for (const q of pl) assert.ok(q[0] >= x - 0.01 && q[1] >= y - 0.01 && q[0] <= x + w + 0.01 && q[1] <= y + h + 0.01);
});
