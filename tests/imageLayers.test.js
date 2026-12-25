// Bilde i flere lag: løse fargelag under en presis strektegning
import test from 'node:test';
import assert from 'node:assert/strict';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { getGenerator, defaultParams } from '../generators/index.js';
import { motifCrop, paletteOfImage } from '../core/imagePalette.js';
import { compactPreset, expandPreset } from '../core/shareCode.js';

// Grå bakgrunn, rød firkant til venstre og blå til høyre
const W = 400, H = 300;
const image = { id: 'lagtest', width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const inside = y >= 90 && y < 210;
    const c = inside && x >= 80 && x < 180 ? [180, 20, 30] : inside && x >= 220 && x < 320 ? [30, 60, 190] : [140, 138, 132];
    image.data.set([...c, 255], (y * W + x) * 4);
  }
const colorLayer = (p = {}, extra = {}) => ({ generator: getGenerator('colorLayer'), params: { ...defaultParams(getGenerator('colorLayer')), colorCount: 2, ...p }, label: 'Fargelag', shapeArea: 'global', ...extra });
const lines = () => ({ generator: getGenerator('preciseLines'), params: defaultParams(getGenerator('preciseLines')), label: 'Strek', shapeArea: 'global' });
const run = (stack) => runPipeline({ generator: stack[0].generator, params: stack[0].params, globals: { ...defaultGlobals(), orientation: 'landscape' }, inputs: { image }, stack });
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const box = (layer) => {
  const p = layer.polylines.flat();
  return { x0: Math.min(...p.map((q) => q[0])), x1: Math.max(...p.map((q) => q[0])), y0: Math.min(...p.map((q) => q[1])), y1: Math.max(...p.map((q) => q[1])) };
};

test('fargene kommer fra motivet, ikke bakgrunnen', () => {
  const pal = paletteOfImage(image, 2).map((c) => rgb(c.hex));
  assert.equal(pal.length, 2);
  assert.ok(pal.some(([r, , b]) => r > b + 80), 'rød');
  assert.ok(pal.some(([r, , b]) => b > r + 80), 'blå');
});

test('beskjæringen går inn til motivet, men ikke inn i det', () => {
  const c = motifCrop(image);
  assert.ok(c.cropLeftPct > 10 && c.cropLeftPct <= 20, String(c.cropLeftPct));
  assert.ok(c.cropTopPct > 20 && c.cropTopPct <= 30, String(c.cropTopPct));
});

test('hvert fargelag dekker sin egen flate, og streken er presis', () => {
  const r = run([colorLayer({ colorIndex: 1 }), colorLayer({ colorIndex: 2 }), lines()]);
  assert.equal(r.layers.length, 3);
  const b = r.paper.boundsMm, mm = b.w / W;
  const [one, two] = r.layers;
  const red = rgb(one.color)[0] > rgb(one.color)[2] ? one : two, blue = red === one ? two : one;
  assert.ok(box(red).x1 < b.x + 200 * mm && box(blue).x0 > b.x + 200 * mm);
  // Strekene ligger innenfor 0,3 mm fra den virkelige kanten
  const e = box(r.layers[2]);
  for (const [got, want] of [[e.x0, b.x + 80 * mm], [e.x1, b.x + 320 * mm], [e.y0, b.y + 90 * mm], [e.y1, b.y + 210 * mm]]) assert.ok(Math.abs(got - want) < 0.3, `${got} ${want}`);
});

test('fargen på et lag kan byttes, og følger med i delt kode', () => {
  const r = run([colorLayer({ colorIndex: 1 }, { color: '#00aa55' }), lines()]);
  assert.equal(r.layers[0].color, '#00aa55');
  assert.equal(r.layers[0].stackIndex, 0);
  assert.notEqual(r.layers[1].color, '#00aa55');
  const defs = (id) => defaultParams(getGenerator(id));
  const stack = [{ generatorId: 'colorLayer', params: defs('colorLayer'), color: '#00aa55' }, { generatorId: 'preciseLines', params: defs('preciseLines') }];
  const back = expandPreset(compactPreset({ generatorId: 'preciseLines', params: defs('preciseLines'), globals: {}, stack }, defs, {}), defs, {});
  assert.equal(back.stack[0].color, '#00aa55');
});

test('endringer i ett fargelag rører ikke de andre', () => {
  const a = run([colorLayer({ colorIndex: 1 }), colorLayer({ colorIndex: 2 }), lines()]);
  const b = run([colorLayer({ colorIndex: 1, spacingMm: 3, strokeStyle: 'hatch' }), colorLayer({ colorIndex: 2 }), lines()]);
  assert.notDeepEqual(a.layers[0].polylines, b.layers[0].polylines);
  assert.deepEqual(a.layers[1].polylines, b.layers[1].polylines);
  assert.deepEqual(a.layers[2].polylines, b.layers[2].polylines);
});

test('alle strøktyper gir strøk, og «løst» = 0 holder seg til flaten', () => {
  for (const strokeStyle of ['zigzag', 'hatch', 'cross', 'follow']) {
    const r = run([colorLayer({ colorIndex: 1, strokeStyle, looseness: 0, spillMm: 0 }), lines()]);
    assert.ok(r.layers[0].polylines.length > 0, strokeStyle);
    const b = box(r.layers[0]), l = box(r.layers[1]);
    assert.ok(b.y0 > l.y0 - 1 && b.y1 < l.y1 + 1, strokeStyle);
  }
});
