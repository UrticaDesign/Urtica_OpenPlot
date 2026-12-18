// Tester for utvidelsesforslagene (18. desember): pennesett, fargeprøve, oppdeling, strekretning
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePenSet, parsePenSetText, penSetJson, snapToPens, BUILTIN_PENSETS } from '../core/penSets.js';
import { splitByTime } from '../core/splitPlot.js';
import { orientPolyline } from '../core/optimizer.js';
import { penAllowsReverse, strokeDirectionOf } from '../core/penTypes.js';

test('pennesett: lage, lese, nærmeste penn', () => {
  const set = makePenSet('Mine', ['#112233', 'feil', '#ff0000'], 0.35, 'Mørk, x, Rød');
  assert.equal(set.pens.length, 2);
  const back = parsePenSetText(penSetJson(set));
  assert.deepEqual(back.pens, set.pens);
  assert.throws(() => parsePenSetText('{"pens":[]}'), /ingen penner/);
  const r = snapToPens(['#000000', '#ee1111'], BUILTIN_PENSETS[0]);
  assert.equal(r.matches[0].pen.name, 'Sort');
  assert.equal(r.matches[1].pen.name, 'Rød');
});

test('del opp lange plott: rekkefølge og tid per fil', () => {
  const line = (y) => [[0, y], [500, y]];
  const layers = [
    { layerIndex: 0, polylines: Array.from({ length: 30 }, (_, i) => line(i)) },
    { layerIndex: 1, polylines: Array.from({ length: 30 }, (_, i) => line(i + 40)) },
  ];
  const parts = splitByTime(layers, 1, 50); // 10 s per linje, høyst 60 s per fil
  assert.ok(parts.length >= 10);
  const all = parts.flatMap((p) => p.layers.flatMap((l) => l.polylines));
  assert.equal(all.length, 60);
  for (const p of parts) assert.ok(p.seconds <= 61);
  assert.equal(splitByTime(layers, 120, 50).length, 1);
});

test('samme strekretning: snur linjer og stopper snuing i optimaliseringen', () => {
  assert.deepEqual(orientPolyline([[5, 0], [0, 0]], 'right'), [[0, 0], [5, 0]]);
  assert.deepEqual(orientPolyline([[0, 0], [0, 5]], 'up'), [[0, 5], [0, 0]]);
  assert.equal(strokeDirectionOf({ strokeDirection: 'down' }), 'down');
  assert.equal(strokeDirectionOf({ penType: 'brush', penStrokeDirection: 'right', strokeDirection: 'down' }), 'right');
  assert.equal(penAllowsReverse({ strokeDirection: 'right' }), false);
  assert.equal(penAllowsReverse({ penType: 'ballpoint', penStrokeDirection: 'down' }), false);
  assert.equal(penAllowsReverse({}), true);
});

test('fargeprøve: ett lag per penn', async () => {
  const G = await import('../generators/penTest.js');
  const p = Object.fromEntries(G.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
  const out = G.generate({ boundsMm: { x: 10, y: 10, w: 190, h: 277 }, params: { ...p, testType: 'color-swatch', swatchPens: 5 } });
  assert.equal(out.length, 5);
  assert.ok(out.every((l) => l.polylines.length > 20));
});

// ---- forslag 1–35, resten
import { brushStore, paperStore } from '../core/keyProfiles.js';
import { parseLayerSpeeds, applyLayerSpeeds, resumeFrom, addPenTestStrokes } from '../core/plotExtras.js';
import { symmetrize } from '../core/symmetry.js';
import { imageColors } from '../core/imageColors.js';
import { rhythmSizes, generate as rhythmGenerate } from '../generators/rhythm.js';
import { fillRings } from '../core/fillEngine.js';
import { shapeRings } from '../core/shapes.js';
import { featherLines } from '../core/pipeline.js';
import { buildPrintMarks } from '../core/frame.js';
import { imageToneFill } from '../core/globalFill.js';

test('pensel- og papirprofiler: ferdige, lese og skrive', () => {
  assert.ok(brushStore.list().length >= 3);
  assert.ok(paperStore.list().some((p) => p.values.paperFormat === 'A4'));
  const p = brushStore.capture('Min', { penWidthMm: 2, dipEveryMm: 80, fremmed: 1 });
  assert.deepEqual(p.values, { penWidthMm: 2, dipEveryMm: 80 });
  const back = brushStore.parse(brushStore.toJson(p));
  assert.equal(back.values.dipEveryMm, 80);
  assert.throws(() => paperStore.parse(brushStore.toJson(p)), /riktig slag/);
});

test('fart per lag, gjenoppta og prøvestrek', () => {
  assert.deepEqual(parseLayerSpeeds('1:30, 3 = 80 %; 99:5, x'), { 0: 30, 2: 80 });
  const layers = [{ layerIndex: 0, polylines: [[[0, 0], [10, 0]], [[0, 5], [10, 5]]] }];
  assert.equal(applyLayerSpeeds(layers, { layerSpeeds: '1:40' })[0].speedPct, 40);
  const r = resumeFrom(layers, 75);
  assert.equal(r[0].polylines.length, 1);
  assert.ok(Math.abs(r[0].polylines[0][0][0] - 5) < 1e-9);
  const t = addPenTestStrokes(layers, { penTestStroke: true }, { widthMm: 210, heightMm: 297 });
  assert.equal(t[0].polylines.length, 3);
});

test('symmetri: speiling og kalejdoskop', () => {
  const b = { x: 0, y: 0, w: 100, h: 100 };
  const m = symmetrize([[[10, 10], [40, 20]]], b, { symMode: 'mirror-x' });
  assert.equal(m.length, 2);
  assert.ok(Math.abs(m[1][0][0] - 90) < 1e-9);
  const k = symmetrize([[[50, 50], [50, 0]]], b, { symMode: 'kaleido', symFolds: 6 });
  assert.ok(k.length >= 6);
});

test('farger fra bilde hopper over papiret', () => {
  const W = 20, H = 10, d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) d.set(i % W < 5 ? [200, 20, 20, 255] : [252, 252, 252, 255], i * 4);
  const c = imageColors({ data: d, width: W, height: H }, 1);
  assert.equal(c.length, 1);
  assert.match(c[0].hex, /^#c/);
});

test('rytme: regler og motiver innenfor tegneområdet', () => {
  assert.deepEqual(rhythmSizes('fibonacci', 6), [1, 1, 2, 3, 5, 8]);
  const b = { x: 10, y: 10, w: 100, h: 150 };
  for (const layout of ['row', 'column', 'mirror', 'grid', 'nested', 'spiral']) {
    const out = rhythmGenerate({ boundsMm: b, params: { rule: 'golden', count: 6, motif: 'square', layout, gapRatio: 0.2, echo: 2, layerCount: 1 } });
    for (const l of out) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x >= b.x - 0.01 && x <= b.x + b.w + 0.01 && y >= b.y - 0.01 && y <= b.y + b.h + 0.01, layout);
  }
});

test('nye fyllmønstre, konturlinjer og fyll etter bilde', () => {
  const ring = [[0, 0], [40, 0], [40, 30], [0, 30], [0, 0]];
  for (const pattern of ['herringbone', 'fishscale', 'seigaiha', 'basketweave']) assert.ok(fillRings([ring], { pattern, spacingMm: 1, tileMm: 6 }).length > 10, pattern);
  assert.equal(fillRings([ring], { pattern: 'concentric', spacingMm: 1, contourMax: 3 }).length, 3);
  const sampler = { sampleDarkness: (x) => x / 40 };
  const tone = imageToneFill([ring], { pattern: 'parallel', spacingMm: 1, angleDeg: 90 }, sampler, 4, 0.6);
  const left = tone.filter((pl) => pl[0][0] < 10).length, right = tone.filter((pl) => pl[0][0] > 30).length;
  assert.ok(right > left);
});

test('tekst som form, myk kant, hull og kuttlinje', () => {
  const b = { x: 0, y: 0, w: 120, h: 60 };
  const rings = shapeRings({ shapeType: 'text', shapeText: 'OK', shapeTextWeight: 20 }, b, 1);
  assert.ok(rings && rings.length >= 2); // O har hull
  const lines = [];
  for (let y = 1; y < 60; y += 1) lines.push([[0, y], [120, y]]);
  const sq = [[[10, 10], [110, 10], [110, 50], [10, 50], [10, 10]]];
  const f = featherLines(lines.map((pl) => pl.map(([x, y]) => [Math.max(10, Math.min(110, x)), y])).filter((pl) => pl[0][1] > 10 && pl[0][1] < 50), sq, 10, 3);
  assert.ok(f.length > 0 && f.every((pl) => pl.length >= 2));
  const paper = { widthMm: 210, heightMm: 297, boundsMm: { x: 20, y: 20, w: 170, h: 257 } };
  assert.equal(buildPrintMarks(paper, { holeMarks: '2' }).length, 4);
  assert.equal(buildPrintMarks(paper, { cutLineOn: true }).length, 1);
});
