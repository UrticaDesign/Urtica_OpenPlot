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

test('forslag: rangering av bildealgoritmer og vektorisering med mørkhet (ikke lyshet)', async () => {
  const { rankAlgorithms, suggestSettings } = await import('../core/imageAnalysis.js');
  const base = { lineArt: false, colorful: false, kind: 'photo', plainBackground: true, paperTone: false, borderMean: 0.95, p02: 0.2, p50: 0.7, p98: 0.95, edgeDensity: 0.08, straightness: 0.1, flat: false, std: 0.22, cx: 0.5, cy: 0.5, mean: 0.7, whiteFrac: 0.3, highKey: false, lowKey: false, inkCoverage: 0.3, subjectMean: 0.5 };
  const lineArt = rankAlgorithms({ ...base, lineArt: true, kind: 'line-art' });
  assert.equal(lineArt[0].id, 'centerline');
  const colour = rankAlgorithms({ ...base, colorful: true, kind: 'illustration' });
  assert.equal(colour[0].id, 'vectorize');
  const v = suggestSettings(gen('vectorize'), base, { w: 180, h: 120 });
  // lyseste nivå rett over papiret (mørkhet ≈ 0,05), mørkeste under blekket (mørkhet ≈ 0,8)
  assert.ok(v.params.minLevel < 0.2, `minLevel ${v.params.minLevel}`);
  assert.ok(v.params.maxLevel > 0.6, `maxLevel ${v.params.maxLevel}`);
  const t = suggestSettings(gen('vectorize'), { ...base, lineArt: true, kind: 'line-art', p50: 0.97, p02: 0.4 }, { w: 180, h: 120 });
  assert.ok(t.params.thresholdLevel < 0.45, `threshold ${t.params.thresholdLevel}`);
  // vanlige bilder med papirtone: ikke «Fjern bakgrunn» (visker ut lyse motiver)
  const pt = suggestSettings(gen('stippling'), { ...base, paperTone: true, borderMean: 0.85 }, { w: 180, h: 120 });
  assert.equal(pt.globals.backgroundRemoval, 0);
  assert.ok(pt.params.whiteThreshold >= 0.15);
});

test('vektorisering: fyllet følger ryddede omriss (få korte stumper)', () => {
  const g = gen('vectorize');
  const r = createRng(7);
  const noise = new Map();
  const img = { sampleDarkness: (x, y) => { const k = Math.round(x * 4) + ',' + Math.round(y * 4); if (!noise.has(k)) noise.set(k, (r.random() - 0.5) * 0.35); return Math.max(0, Math.min(1, 0.5 + 0.4 * Math.sin(x / 15) * Math.cos(y / 19) + noise.get(k))); } };
  const run = (extra) => g.generate({ boundsMm: B, params: { ...defaultParams(g), mode: 'threshold', ...extra }, rng: createRng(1), imageSampler: img })[0].polylines;
  const len = (pl) => pl.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pl[i][0], p[1] - pl[i][1]), 0);
  const raw = run({ shapeSmoothMm: 0, fillInsetMm: 0, fillMinRunMm: 0 }).filter((pl) => len(pl) < 1.5).length;
  const calm = run({}).filter((pl) => len(pl) < 1.5).length;
  assert.ok(calm < raw * 0.3, `${calm} vs ${raw}`);
  for (const fillPattern of ['wavy', 'concentric', 'dots']) assert.ok(run({ fillMode: 'pattern', fillPattern }).length > 10, fillPattern);
});

test('vektorisering: uro i fyllet endrer ikke omrisset, og linjer kan samles', async () => {
  const { createNoise } = await import('../core/noise.js');
  const g = gen('vectorize');
  const img = { sampleDarkness: (x, y) => (Math.hypot(x - 70, y - 90) < 35 ? 0.8 : 0.05) };
  const run = (extra) => g.generate({ boundsMm: B, params: { ...defaultParams(g), mode: 'threshold', layerMode: 'single', ...extra }, rng: createRng(1), noise: createNoise(1), imageSampler: img })[0].polylines;
  const plain = run({ fillMode: 'none' });
  const calmFill = run({});
  const wobbly = run({ fillWobbleMm: 1, fillAngleJitterDeg: 10, fillBreakMm: 5 });
  // omrisset er det samme (første polylinje er omrisset), fyllet er endret og delt i flere biter
  assert.deepEqual(wobbly[0], plain[0]);
  assert.ok(wobbly.length > calmFill.length);
  const joined = run({ joinLines: 'redwork', fillInsetMm: 0, joinLinesMm: 0.6 });
  assert.ok(joined.length < calmFill.length, `${joined.length} vs ${calmFill.length}`);
});
