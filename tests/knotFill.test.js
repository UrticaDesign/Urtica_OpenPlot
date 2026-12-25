import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getGenerator, defaultParams } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals, GLOBAL_PARAMS, KNOT_FILL_CONTROLS } from '../core/settings.js';
import { FILL_PATTERNS } from '../core/fillEngine.js';
import { moveKnotFill, knotAreaOf, knotAreaChange, KNOT_SOURCES } from '../core/knotFill.js';

const knot = getGenerator('celticKnot');
const base = { cols: 5, layout: 'panel', panelShape: 'rect', breaks: 'none' };
const run = (g = {}, p = {}, generator = knot) => runPipeline({ generator, params: { ...defaultParams(generator), ...(generator === knot ? base : {}), ...p }, globals: { ...defaultGlobals(), ...g } }).layers;
const names = (layers) => layers.map((l) => l.name);
const FILL = { fillShow: 'both', fillSpacingMm: 0.8 };
const ink = (l) => l.polylines.reduce((s, pl) => s + pl.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - pl[i][0], q[1] - pl[i][1]), 0), 0);

test('knutefyll: «Fyll og skravering» fyller båndet, rommene mellom eller begge, hvert på sitt lag', () => {
  assert.deepEqual(names(run()), ['Knuter']);
  assert.deepEqual(names(run({ ...FILL, fillSource: 'band' })), ['Knuter', 'Fyll i båndet']);
  assert.deepEqual(names(run({ ...FILL, fillSource: 'holes' })), ['Knuter', 'Fyll mellom båndene']);
  const both = run({ ...FILL, fillSource: 'bandholes' });
  assert.deepEqual(names(both), ['Knuter', 'Fyll i båndet', 'Fyll mellom båndene']);
  assert.ok(both.every((l) => l.polylines.length > 20 && !l.guide));
  assert.equal(run({ ...FILL, fillSource: 'bandholes', fillLayer: 'same' }).length, 1);
});

test('knutefyll: alle mønstre og valgene for tetthet virker på knuten', () => {
  for (const fillPattern of FILL_PATTERNS) {
    const l = run({ ...FILL, fillSource: 'band', fillPattern, fillTileMm: 3 }).find((x) => x.name === 'Fyll i båndet');
    assert.ok(l?.polylines.length > 10, fillPattern);
  }
  const all = ink(run({ ...FILL, fillSource: 'holes' })[1]);
  assert.ok(ink(run({ ...FILL, fillSource: 'holes', fillWhich: 'alternate' })[1]) < all * 0.8);
  assert.ok(ink(run({ ...FILL, fillSource: 'holes', fillInsetMm: 0.5 })[1]) < all * 0.9);
  // Bare fyll: strekene i knuten er borte
  assert.deepEqual(names(run({ ...FILL, fillShow: 'fill', fillSource: 'band' }).filter((l) => l.polylines.length)), ['Fyll i båndet']);
});

test('knutefyll: følger design som er flyttet, skalert, dreid eller speilet', () => {
  for (const [g, p] of [[{}, { designScalePct: 60, designOffsetXPct: 15 }], [{}, { designRotateDeg: 30 }], [{ symMode: 'mirror-xy' }, {}], [{ shapeType: 'circle', shapeOutline: 'none' }, { layout: 'motif' }]]) {
    const l = run({ ...FILL, fillSource: 'band', ...g }, p);
    assert.deepEqual(names(l), ['Knuter', 'Fyll i båndet'], JSON.stringify([g, p]));
    const box = (x) => [0, 1].flatMap((i) => { const v = x.polylines.flat().map((q) => q[i]); return [v.reduce((a, c) => Math.min(a, c)), v.reduce((a, c) => Math.max(a, c))]; });
    const [k, f] = [box(l[0]), box(l[1])];
    k.forEach((v, i) => assert.ok(Math.abs(v - f[i]) < 3, `${JSON.stringify([g, p])}: ${k} / ${f}`));
  }
});

test('knutefyll: påvirker ikke knuten selv, og gir ikke fyll i andre mønstre', () => {
  assert.equal(ink(run({ ...FILL, fillSource: 'band' }, { layout: 'motif' })[0]), ink(run({}, { layout: 'motif' })[0]));
  const v = getGenerator('voronoi');
  assert.deepEqual(names(run({ ...FILL, fillSource: 'band' }, {}, v)), names(run({}, {}, v)));
});

test('knutefyll: panelet for knuten og «Fyll og skravering» er samme innstillinger', () => {
  const g = defaultGlobals();
  assert.equal(knotAreaOf(g), 'none');
  for (const a of KNOT_SOURCES) {
    Object.assign(g, knotAreaChange(a, g, defaultGlobals()));
    assert.equal(knotAreaOf(g), a);
    assert.equal(g.fillShow, 'both');
    assert.equal(g.fillSpacingMm, 0.8);
  }
  Object.assign(g, { fillShow: 'fill' }, knotAreaChange('band', { ...g, fillShow: 'fill' }));
  assert.equal(g.fillShow, 'fill');
  Object.assign(g, knotAreaChange('other', g));
  assert.equal(g.fillSource, 'faces');
  assert.equal(knotAreaOf(g), 'other');
  Object.assign(g, knotAreaChange('none', g));
  assert.equal(knotAreaOf(g), 'none');
  assert.deepEqual(KNOT_FILL_CONTROLS.find((d) => d.key === 'fillPattern').options, FILL_PATTERNS);
  for (const key of ['fillSpacingMm', 'fillAngleDeg']) assert.equal(KNOT_FILL_CONTROLS.find((d) => d.key === key), GLOBAL_PARAMS.find((d) => d.key === key));
});

test('knutefyll: eldre oppsett flyttes til de felles innstillingene', () => {
  const p = { cols: 5, knotFill: 'both', knotFillPattern: 'wavy', knotFillSpacingMm: 1, knotFillAngleDeg: 10 };
  const g = { ...defaultGlobals(), ...moveKnotFill([{ cols: 3 }, p], defaultGlobals()) };
  assert.deepEqual(p, { cols: 5 });
  assert.deepEqual([g.fillShow, g.fillSource, g.fillPattern, g.fillSpacingMm, g.fillAngleDeg, g.fillLayer], ['both', 'bandholes', 'wavy', 1, 10, 'own']);
  assert.equal(moveKnotFill([{ knotFill: 'none' }], defaultGlobals()), null);
  // Det felles fyllet var allerede i bruk: det beholdes
  assert.equal(moveKnotFill([{ knotFill: 'band' }], { fillShow: 'both' }), null);
});
