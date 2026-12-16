import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traceCenterlines } from '../core/centerline.js';
import { getGenerator } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';

const defaults = Object.fromEntries(getGenerator('centerline').meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));

function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

// Strektegning i mm: rektangel (hjørner), X-kryss og T-punkt, strekbredde 1.6 mm
const SEGS = [
  [[5, 5], [35, 5]], [[35, 5], [35, 25]], [[35, 25], [5, 25]], [[5, 25], [5, 5]], // rektangel
  [[45, 5], [75, 35]], [[75, 5], [45, 35]], // X med kryss i (60, 20)
  [[5, 45], [45, 45]], [[25, 45], [25, 70]], // T med punkt i (25, 45)
];
function lineArtGrid(cell = 0.2, halfWidth = 0.8) {
  const W = Math.round(80 / cell), H = Math.round(80 / cell);
  const data = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = [(i + 0.5) * cell, (j + 0.5) * cell];
    data[j * W + i] = SEGS.some(([a, b]) => segDist(p, a, b) <= halfWidth) ? 1 : 0;
  }
  return { cols: W, rows: H, data, cellMm: cell, x0: 0, y0: 0 };
}

const near = (lines, q, tol) => lines.some((pl) => pl.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol));

test('midtlinje: kryss og T-punkt ligger nøyaktig der strekene møtes', () => {
  const { junctions, lines } = traceCenterlines(lineArtGrid(), { ...defaults });
  const x = junctions.find((j) => Math.hypot(j[0] - 60, j[1] - 20) < 2);
  const t = junctions.find((j) => Math.hypot(j[0] - 25, j[1] - 45) < 2);
  assert.ok(x, 'fant X-krysset: ' + JSON.stringify(junctions));
  assert.ok(t, 'fant T-punktet');
  assert.ok(Math.hypot(x[0] - 60, x[1] - 20) < 0.3, `X-kryss avvik ${Math.hypot(x[0] - 60, x[1] - 20).toFixed(2)} mm`);
  assert.ok(Math.hypot(t[0] - 25, t[1] - 45) < 0.3, `T-punkt avvik ${Math.hypot(t[0] - 25, t[1] - 45).toFixed(2)} mm`);
  // Alle linjer som møtes i krysset har nøyaktig samme endepunkt
  const atX = lines.filter((pl) => [pl[0], pl[pl.length - 1]].some((p) => Math.hypot(p[0] - x[0], p[1] - x[1]) < 1e-9));
  assert.ok(atX.length >= 4, `${atX.length} linjer ender eksakt i X-krysset`);
});

test('midtlinje: rektangelets hjørner er skarpe og på riktig sted', () => {
  const { lines } = traceCenterlines(lineArtGrid(), { ...defaults });
  for (const c of [[5, 5], [35, 5], [35, 25], [5, 25]]) assert.ok(near(lines, c, 0.45), `hjørne ${c} mangler`);
});

test('midtlinje: ingen småtagger, og tykk strek kan fylles', () => {
  const { lines } = traceCenterlines(lineArtGrid(), { ...defaults });
  const total = lines.reduce((s, pl) => s + pl.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pl[i][0], p[1] - pl[i][1]), 0), 0);
  const expected = 30 * 2 + 20 * 2 + 2 * Math.hypot(30, 30) + 40 + 25;
  assert.ok(Math.abs(total - expected) < expected * 0.06, `lengde ${total.toFixed(1)} vs ${expected.toFixed(1)}`);
  const filled = traceCenterlines(lineArtGrid(0.2, 1.2), { ...defaults, thickLines: 'fill', penSpacingMm: 0.4 }).lines;
  assert.ok(filled.length >= lines.length * 3);
});

test('midtlinje-generator: strektegning og foto-modus kjører gjennom pipelinen', () => {
  const g = lineArtGrid(0.4);
  const w = g.cols, h = g.rows, data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const v = g.data[i] ? 0 : 255; data.set([v, v, v, 255], i * 4); }
  const image = { id: 'lineart', data, width: w, height: h };
  for (const source of ['line-art', 'photo']) {
    const r = runPipeline({ generator: getGenerator('centerline'), params: { ...defaults, source, markJunctions: true }, globals: { ...defaultGlobals(), paperFormat: 'A5' }, inputs: { image } });
    assert.ok(r.layers[0].polylines.length >= 4, source);
  }
});
