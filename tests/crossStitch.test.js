// Korssting: farger fra bildet, avstand fra samme punkt til flere mm, og gamle oppsett uendret (Urtica 26. des.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runPipeline } from '../core/pipeline.js';
import { getGenerator, defaultParams } from '../generators/index.js';
import { createImageSampler } from '../core/imageSampler.js';
import { defaultGlobals } from '../core/settings.js';

const gen = getGenerator('crossStitch');
const B = { x: 0, y: 0, w: 120, h: 80 };
const COLORS = [[230, 200, 40], [220, 30, 30], [30, 60, 200], [20, 20, 20]];

/** Hvitt bilde med fire fargede felt med luft rundt. */
function makeImage() {
  const W = 240, H = 160, data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 40; y < 120; y++) for (let x = 40; x < 200; x++) data.set(COLORS[Math.floor((x - 40) / 40)], (y * W + x) * 4);
  return { id: 'korssting', data, width: W, height: H };
}
const image = makeImage();
const plain = { contrast: 1, blurRadiusPx: 0, sharpenAmount: 0, scaleMode: 'cover' };
const draw = (params = {}, settings = {}) => gen.generate({ boundsMm: B, params: { ...defaultParams(gen), ...params }, imageSampler: createImageSampler(image, B, { ...plain, ...settings }) });
const drawn = (layers) => layers.flatMap((l) => l.polylines).reduce((s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1]), 0);
const singles = { longLines: false };

test('antall farger styrer antall lag, og fargene kommer fra bildet', () => {
  for (const n of [1, 2, 3, 4]) assert.equal(draw({ colorCount: n }).length, n);
  const four = draw({ colorCount: 12 });
  assert.equal(four.length, 4, 'ikke flere lag enn farger i bildet');
  for (const c of COLORS) {
    const near = four.some((l) => [1, 3, 5].every((k, q) => Math.abs(parseInt(l.color.slice(k, k + 2), 16) - c[q]) < 40)); // bildejusteringen gjør fargene litt klarere
    assert.ok(near, `mangler ${c}: ${four.map((l) => l.color)}`);
  }
  assert.equal(draw({ colorCount: 12, backstitch: true }).at(-1).name, 'Baksting');
});

test('avstand 0: nabokryss møtes i samme punkt; ellers er avstanden den som er valgt', () => {
  for (const gapMm of [0, 0.5, 3, 8]) {
    const slashes = draw({ ...singles, colorCount: 1, stitchMm: 2, gapMm })[0].polylines.filter(([a, b]) => (a[0] - b[0]) * (a[1] - b[1]) < 0);
    const y = Math.max(...slashes.map(([a, b]) => Math.max(a[1], b[1])));
    const row = slashes.filter(([a, b]) => Math.abs(Math.max(a[1], b[1]) - y) < 1e-6).map(([a, b]) => [Math.min(a[0], b[0]), Math.max(a[0], b[0])]).sort((p, q) => p[0] - q[0]);
    assert.ok(row.length > 2);
    for (let i = 0; i < row.length; i++) {
      assert.ok(Math.abs(row[i][1] - row[i][0] - 2) < 1e-6, 'kryssene beholder størrelsen');
      if (i) assert.ok(Math.abs(row[i][0] - row[i - 1][1] - gapMm) < 1e-6, `avstand ${gapMm}`);
    }
  }
});

test('lange streker gir samme tegning med langt færre streker', () => {
  const a = draw(singles), b = draw();
  assert.ok(Math.abs(drawn(a) - drawn(b)) < 1e-6);
  const count = (l) => l.reduce((s, q) => s + q.polylines.length, 0);
  assert.ok(count(b) < count(a) / 4, `${count(b)} mot ${count(a)}`);
});

test('forstørret bilde gir flere kryss i samme størrelse', () => {
  const one = drawn(draw(singles)), two = drawn(draw(singles, { zoom: 1.5 }));
  assert.ok(two > one * 2 && two < one * 2.5, `${one} → ${two}`);
});

test('gamle oppsett gir samme kryss som før', () => {
  const up = gen.upgradeParams({ cellMm: 2.6, stitchInset: 0.12, levels: '3', threshold: 0.25, backstitch: false, serpentine: true });
  assert.equal(up.colorMode, 'tone');
  assert.ok(!('cellMm' in up) && !('stitchInset' in up));
  const l = draw(up);
  assert.equal(l.length, 1);
  const [a, b] = l[0].polylines[0];
  assert.ok(Math.abs(Math.abs(a[0] - b[0]) - 2.6 * 0.76) < 1e-9);
  assert.ok(Math.abs(up.stitchMm + up.gapMm - 2.6) < 1e-9);
});

test('ytterpunkter og helt hvitt bilde går bra', () => {
  for (const p of [{ stitchMm: 0.5, colorCount: 12 }, { stitchMm: 10, gapMm: 8 }, { colorStitch: 'tone', levels: '4', backstitch: true }, { minPatch: 30, paperLimit: 1 }])
    for (const l of draw(p)) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x >= -1e-6 && y >= -1e-6 && x <= B.w + 1e-6 && y <= B.h + 1e-6);
  const white = { id: 'hvit', width: 20, height: 20, data: new Uint8ClampedArray(1600).fill(255) };
  const r = runPipeline({ generator: gen, params: defaultParams(gen), globals: defaultGlobals(), inputs: { image: white } });
  assert.equal(r.layers.reduce((s, l) => s + l.polylines.length, 0), 0);
});
