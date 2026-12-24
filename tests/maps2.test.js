import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMapView } from '../core/geoProjection.js';
import { createRng } from '../core/prng.js';
import { fillDepressions, flowAccumulation, niceStep } from '../core/demTools.js';
import { textOnArc } from '../core/strokeFont.js';

// Syntetisk øy: en åsrygg midt i kartet, hav rundt (ned til −30 m)
const b = { x: 10, y: 10, w: 190, h: 277 };
const view = makeMapView({ lat: 60, lon: 10, radiusKm: 3, scaleMode: 'radius', boundsMm: b });
const elevation = (lat, lon) => {
  const dy = (lat - 60) * 111, dx = (lon - 10) * 55;
  const r = Math.hypot(dx * 0.8, dy);
  return 120 * Math.exp(-(r * r) / 2) + 15 * Math.sin(dx * 3) - 30 * Math.min(1, Math.max(0, r - 1.6));
};
const map = { view, elevation, ways: [], name: 'Testøy', project: () => [], simplifyMm: 0.1 };
const base = (G) => Object.fromEntries(G.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
const inside = (layers) => layers.every((l) => l.polylines.every((pl) => pl.every(([x, y]) => Number.isFinite(x) && x >= b.x - 0.6 && x <= b.x + b.w + 0.6 && y >= b.y - 0.6 && y <= b.y + b.h + 0.6)));

for (const id of ['orienteeringMap', 'seaChart', 'reliefMap', 'riverMap', 'circleMap']) {
  test(`${id}: tegner innenfor arket fra høydedata`, async () => {
    const G = await import(`../generators/${id}.js`);
    const layers = G.generate({ boundsMm: b, params: { ...base(G), controls: 5 }, mapData: map, rng: createRng(4) });
    assert.ok(layers.length >= 2, id);
    assert.ok(layers.some((l) => l.polylines.length > 5), id);
    assert.ok(inside(layers.filter((l) => !/Ring/.test(l.name))), id);
  });
}

test('orienteringskart: løypa har start, poster og mål', async () => {
  const G = await import('../generators/orienteeringMap.js');
  const layers = G.generate({ boundsMm: b, params: { ...base(G), controls: 6 }, mapData: map, rng: createRng(9) });
  const course = layers.find((l) => /Løype/.test(l.name));
  assert.ok(course && course.polylines.length >= 6 + 2 + 5);
});

test('sjøkart: dybdekurver og kompassrose', async () => {
  const G = await import('../generators/seaChart.js');
  const layers = G.generate({ boundsMm: b, params: base(G), mapData: map, rng: createRng(1) });
  assert.ok(layers.find((l) => l.name === 'Dybdekurver').polylines.length > 2);
  assert.ok(layers.find((l) => l.name === 'Kompassrose'));
});

test('demTools: groper fylles og vannet renner ut', () => {
  const cols = 5, rows = 5;
  const data = new Float32Array([9, 9, 9, 9, 9, 9, 5, 5, 5, 9, 9, 5, 1, 5, 9, 9, 5, 5, 5, 9, 9, 9, 9, 0.5, 9]);
  const filled = fillDepressions({ cols, rows, data }, 0);
  assert.ok(filled[12] >= 5 - 1e-3, 'gropa i midten fylles');
  const { acc } = flowAccumulation(filled, cols, rows);
  assert.ok(Math.max(...acc) > 2);
  assert.equal(niceStep(23), 20);
});

test('tekst langs sirkel: bokstavene ligger på radien', () => {
  const pls = textOnArc('ABC', 100, 100, 50, 0, 5);
  for (const pl of pls) for (const [x, y] of pl) { const r = Math.hypot(x - 100, y - 100); assert.ok(r > 49 && r < 57); }
});

test('puslespill og kalender', async () => {
  const J = await import('../generators/jigsaw.js');
  const jl = J.generate({ boundsMm: b, params: { ...base(J), numbers: true }, rng: createRng(2) });
  assert.equal(jl.length, 3);
  const C = await import('../generators/calendar.js');
  const { isoWeek } = C._test;
  assert.equal(isoWeek(2027, 0, 1), 53);
  assert.equal(isoWeek(2026, 0, 1), 1);
  const cl = C.generate({ boundsMm: b, params: { ...base(C), year: 2027 } });
  assert.ok(cl[0].polylines.length > 300);
});
