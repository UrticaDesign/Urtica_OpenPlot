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
