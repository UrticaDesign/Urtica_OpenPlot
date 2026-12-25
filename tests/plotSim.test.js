// Steg 8: simulering av plottet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, eventIndexAt, partialPolyline, penAt, densityGrid, formatClock, inkLook } from '../core/plotSim.js';
import { computeStats } from '../core/optimizer.js';

const layers = [
  { layerIndex: 0, polylines: [[[10, 0], [20, 0]], [[20, 10], [30, 10], [30, 20]]] },
  { layerIndex: 1, polylines: [[[5, 5], [6, 5]]] },
  { layerIndex: 2, screenOnly: true, polylines: [[[0, 0], [100, 100]]] },
];

test('tidslinjen følger samme tidsanslag som statistikken', () => {
  const tl = buildTimeline(layers, { drawSpeed: 50 });
  const st = computeStats(layers.filter((l) => !l.screenOnly), 50);
  assert.ok(Math.abs(tl.total - st.total.seconds) < 1e-9);
  assert.equal(tl.drawCount, 3);
  assert.equal(tl.perLayer.length, 2, 'lag som bare vises på skjermen tas ikke med');
  assert.ok(tl.events.every((e, i) => i === 0 || e.t0 >= tl.events[i - 1].t1 - 1e-12));
});

test('pennen er der den skal være, og ett lag kan simuleres alene', () => {
  const tl = buildTimeline(layers, { drawSpeed: 10 });
  const first = tl.events.find((e) => e.type === 'draw');
  const mid = penAt(tl, (first.t0 + first.t1) / 2);
  assert.equal(mid.down, true);
  assert.ok(Math.abs(mid.x - 15) < 1e-9 && mid.y === 0);
  const end = penAt(tl, tl.total + 1);
  assert.deepEqual([end.x, end.y, end.down, end.drawn], [0, 0, false, 3]);
  assert.equal(eventIndexAt(tl, -1), 0);
  const only = buildTimeline(layers, { drawSpeed: 10, onlyLayer: 1 });
  assert.equal(only.drawCount, 1);
  assert.deepEqual(partialPolyline([[0, 0], [10, 0], [10, 10]], 0.75), [[0, 0], [10, 0], [10, 5]]);
});

test('tetthet finner steder der pennen går over samme sted flere ganger', () => {
  const d = densityGrid([{ polylines: [[[0, 0.5], [10, 0.5]], [[5, -1], [5, 9]], [[0, 0.6], [10, 0.6]]] }], { x: 0, y: 0, w: 10, h: 10 }, 1);
  assert.equal(d.max, 3, 'tre streker krysser samme rute');
  assert.ok(d.overlapShare > 0.3 && d.overlapShare < 0.7);
  const one = densityGrid([{ polylines: [[[0, 0.5], [3, 0.5], [0, 0.5]]] }], { x: 0, y: 0, w: 10, h: 10 }, 1);
  assert.equal(one.max, 1, 'samme strek teller én gang per rute');
});

test('klokke og blekk', () => {
  assert.equal(formatClock(65), '1:05');
  assert.equal(formatClock(3725), '1:02:05');
  assert.ok(inkLook('brush').alpha < inkLook('gel').alpha);
  assert.ok(inkLook('ukjent').alpha > 0);
});
