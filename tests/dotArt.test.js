// tests/dotArt.test.js — steg 5 (25. des.): nye prikkeformer, korte streker, temaer og mindre design regnet på nytt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, defaultParams } from '../generators/index.js';
import { GROUPS, THEMES } from '../generators/catalog.js';
import { runPipeline, designBounds } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { createRng } from '../core/prng.js';

const gen = (id) => GENERATORS.find((g) => g.meta.id === id);
const B = { x: 10, y: 10, w: 120, h: 160 };
const fakeImg = { sampleDarkness: (x, y) => Math.min(1, Math.max(0, (x - 10) / 120)) };

test('stippling: alle punktformer gir merker, spiral med sirkel er ett strøk som ender i en hel sirkel', () => {
  const g = gen('stippling');
  const styles = g.meta.params.find((p) => p.key === 'dotStyle').options;
  for (const s of ['spiralCircle', 'star', 'flower', 'square', 'triangle', 'zigzag']) assert.ok(styles.includes(s), s);
  for (const dotStyle of styles) {
    const L = g.generate({ boundsMm: B, params: { ...defaultParams(g), pointCount: 300, iterations: 2, dotStyle }, imageSampler: fakeImg, rng: createRng(3) });
    assert.ok(L[0].polylines.length > 50, dotStyle);
  }
  const L = g.generate({ boundsMm: B, params: { ...defaultParams(g), pointCount: 200, iterations: 1, dotStyle: 'spiralCircle', dotSizeMinMm: 1, dotSizeMaxMm: 1 }, imageSampler: fakeImg, rng: createRng(3) });
  const pl = L[0].polylines[0];
  // ett strøk per prikk, og den siste delen ligger på radius ≈ 0,5 mm rundt hele sirkelen
  assert.ok(L[0].polylines.length > 150 && L[0].polylines.length <= 200);
  const tail = pl.slice(-12);
  const [cx, cy] = pl[0]; // spiralen starter i midten (ingen åpning)
  const rs = tail.map(([x, y]) => Math.hypot(x - cx, y - cy));
  assert.ok(Math.max(...rs) - Math.min(...rs) < 0.12);
});

test('halftone: spiral med sirkel rundt', () => {
  const g = gen('halftone');
  const p = g.meta.params.find((q) => q.key === 'shape');
  assert.ok(p.options.includes('spiral-circle'));
  const L = g.generate({ boundsMm: B, params: { ...defaultParams(g), shape: 'spiral-circle' }, imageSampler: fakeImg, rng: createRng(1) });
  assert.ok(L.flatMap((l) => l.polylines).length > 20);
});

test('korte overlappende streker: tettest der bildet er mørkt, alle retninger', () => {
  const g = gen('shortStrokes');
  for (const direction of ['contour', 'gradient', 'angle', 'cross', 'random']) {
    const L = g.generate({ boundsMm: B, params: { ...defaultParams(g), strokeCount: 2000, direction }, imageSampler: fakeImg, rng: createRng(2) });
    const pls = L[0].polylines;
    assert.equal(pls.length, 2000, direction);
    const left = pls.filter((pl) => pl[0][0] < 70).length;
    assert.ok(left < pls.length - left, `${direction}: flere streker i mørk halvdel`);
  }
});

test('temaer dekker alle grupper nøyaktig én gang', () => {
  const inThemes = THEMES.flatMap(([, gs]) => gs);
  assert.deepEqual([...inThemes].sort(), GROUPS.map(([n]) => n).sort());
  assert.equal(new Set(inThemes).size, inThemes.length);
  const ids = GROUPS.flatMap(([, ids]) => ids);
  for (const g of GENERATORS) assert.ok(ids.includes(g.meta.id), `${g.meta.id} mangler i en gruppe`);
});

test('mindre design regnes ut på nytt: samme strektetthet, men innenfor det mindre området', () => {
  const g = gen('truchet');
  const globals = { ...defaultGlobals(), optimize: false };
  const run = (extra) => runPipeline({ generator: g, params: { ...defaultParams(g), designScalePct: 50, ...extra }, globals }).layers.flatMap((l) => l.polylines);
  const re = run({});
  const sh = run({ designRecompute: false });
  // regnet på nytt: flisene beholder sin størrelse i mm, så det blir omtrent en firedel så mange som når alt krympes
  assert.ok(re.length < sh.length * 0.5, `${re.length} vs ${sh.length}`);
  const all = re.flat();
  const b = designBounds(runPipeline({ generator: g, params: defaultParams(g), globals }).paper.boundsMm, { designScalePct: 50 });
  if (b.w > 1) for (const [x, y] of all) assert.ok(x >= b.x - 0.5 && x <= b.x + b.w + 0.5 && y >= b.y - 0.5 && y <= b.y + b.h + 0.5);
});
