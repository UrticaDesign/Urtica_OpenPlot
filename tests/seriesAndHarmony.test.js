// Serier på ett ark og harmonisering. Begge er av som standard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, defaultParams, getGenerator } from '../generators/index.js';
import { defaultGlobals } from '../core/settings.js';
import { runPipeline } from '../core/pipeline.js';
import { seriesGrid, seriesStep } from '../core/series.js';
import { evenWeight, harmonize, lineOrder, placeWeight, smoothLine } from '../core/harmonize.js';
import { length } from '../core/polyline.js';

const draw = (id, globals = {}, params = {}) => {
  const generator = getGenerator(id);
  return runPipeline({ generator, params: { ...defaultParams(generator), ...params }, globals: { ...defaultGlobals(), ...globals } });
};
const inside = (res, slack = 0.01) => res.layers.every((l) => l.polylines.every((pl) => pl.every(([x, y]) => x >= -slack && y >= -slack && x <= res.paper.widthMm + slack && y <= res.paper.heightMm + slack)));
const box = { x: 10, y: 10, w: 180, h: 260 };

test('en serie velger rutenett og gir hver kopi sitt eget trinn', () => {
  const generator = getGenerator('leafVeins');
  const entries = [{ generator, params: defaultParams(generator) }];
  const g = seriesGrid({ ...defaultGlobals(), series: 'kind' }, entries, box);
  const n = g.seriesCount;
  assert.ok(g.multiUpCols * g.multiUpRows >= n);
  const steps = Array.from({ length: n }, (_, k) => seriesStep(g, entries, k, n));
  assert.equal(new Set(steps.map((s) => s.label)).size, n, 'alle etikettene er ulike');
  assert.ok(steps.every((s) => s.entries[0].params.species !== 'mixed'));
  // Et rutenett brukeren har valgt selv, blir stående
  assert.equal(seriesGrid({ ...defaultGlobals(), series: 'kind', multiUpCols: 4 }, entries, box).multiUpCols, 4);
  const fantasy = [0, 1, 2, 3, 4, 5].map((k) => seriesStep({ series: 'fantasy' }, entries, k, 6).entries[0].params.fantasy);
  assert.deepEqual(fantasy, [0, 20, 40, 60, 80, 100]);
});

test('serien tegnes på arket med etikettene i et eget lag, på alle fem språk', () => {
  for (const [uiLang, mode] of [['nb', 'kind'], ['da', 'detail'], ['en', 'fantasy'], ['sv', 'variation'], ['de', 'kind']]) {
    const res = draw('leafVeins', { series: mode, uiLang });
    const labels = res.layers.filter((l) => l.name === 'Etiketter');
    assert.equal(labels.length, 1, mode);
    assert.ok(labels[0].polylines.length > 5);
    assert.ok(!res.layers.some((l) => l !== labels[0] && l.layerIndex === labels[0].layerIndex));
    assert.ok(inside(res), mode);
  }
  assert.ok(!draw('leafVeins', { series: 'kind', seriesLabels: false }).layers.some((l) => l.name === 'Etiketter'));
});

test('serier virker også for algoritmer uten egne trinn, og på et lite ark', () => {
  const res = draw('schotter', { series: 'fantasy', paperSize: 'A6' });
  assert.ok(res.layers.some((l) => l.name === 'Etiketter' && l.polylines.length));
  assert.ok(inside(res));
});

test('alle algoritmene i «Natur og kultur» har trinn i serien', () => {
  for (const generator of GENERATORS.filter((g) => g.meta.starts)) {
    const entries = [{ generator, params: defaultParams(generator) }];
    for (const mode of ['variation', 'detail', 'fantasy']) {
      const [before, step] = [1, 2].map((k) => seriesStep({ series: mode }, entries, k, 6));
      // Uten et eget valg får kopien et nytt frø
      if (!step.newSeed) assert.notDeepEqual(step.entries[0].params, before.entries[0].params, `${generator.meta.id} ${mode}`);
      else if (typeof generator.meta.seedless === 'function' ? generator.meta.seedless(entries[0].params) : generator.meta.seedless) assert.fail(`${generator.meta.id} ${mode}: alle kopiene blir like`);
    }
  }
});

test('mykere kurver holder på endene og de skarpe hjørnene', () => {
  const jagged = Array.from({ length: 41 }, (_, i) => [i, i % 2 ? 0.5 : 0]);
  const soft = smoothLine(jagged, 3);
  assert.deepEqual([soft[0], soft.at(-1)], [jagged[0], jagged.at(-1)]);
  assert.ok(length(soft) < length(jagged) - 2);
  const square = [[0, 0], [30, 0], [30, 30], [0, 30], [0, 0]];
  const kept = smoothLine(square, 2.5);
  for (const [x, y] of square) assert.ok(kept.some((q) => Math.hypot(q[0] - x, q[1] - y) < 0.01), `${x},${y}`);
});

test('jevnere tyngde tynner det tetteste, men tømmer det aldri', () => {
  const lines = [];
  for (let y = 20; y < 250; y += 12) for (let x = 20; x < 170; x += 12) lines.push([[x, y], [x + 6, y]]);
  const thin = lines.length;
  for (let i = 0; i < 400; i++) lines.push([[90 + (i % 20), 100 + i / 20], [95 + (i % 20), 100 + i / 20]]);
  const out = evenWeight([{ layerIndex: 0, polylines: lines }], box, 0.8)[0].polylines;
  const dense = out.length - thin;
  assert.ok(dense < 380 && dense > 200, `${dense}`);
});

test('hovedlinjene får følge, og små frø blir stående', () => {
  const layers = [
    { layerIndex: 0, name: 'Stengler', polylines: [[[20, 20], [20, 200]], ...Array.from({ length: 40 }, (_, i) => [[40 + i, 40], [40 + i, 55]])] },
    { layerIndex: 1, name: 'Frø', polylines: Array.from({ length: 60 }, (_, i) => [[40 + i, 80], [40.6 + i, 80]]) },
  ];
  const out = lineOrder(layers, box, 0.6);
  assert.ok(out[0].polylines.length > layers[0].polylines.length);
  assert.equal(out[1].polylines.length, 60);
});

test('plasseringen flytter mot midten, men aldri ut av området', () => {
  const layers = [{ layerIndex: 0, polylines: [[[15, 15], [60, 15], [60, 60], [15, 60], [15, 15]]] }];
  const [pl] = placeWeight(layers, box, 1, {})[0].polylines;
  assert.ok(Math.abs((pl[0][0] + pl[1][0]) / 2 - 100) < 0.1);
  const wide = [{ layerIndex: 0, polylines: [[[10, 10], [190, 10], [100, 270], [10, 10]]] }];
  assert.deepEqual(placeWeight(wide, box, 1, {}), wide);
});

test('rå tegning er uendret, og «før og etter» vises bare på skjermen', () => {
  const layers = [{ layerIndex: 0, polylines: [[[20, 20], [30, 30], [40, 20]]] }];
  assert.equal(harmonize(layers, box, { harmony: 'none' }), layers);
  const res = draw('seedHeads', { harmony: 'strong', harmonyShowRaw: true });
  const raw = res.layers.find((l) => l.name.startsWith('Rå tegning'));
  assert.ok(raw.screenOnly && raw.polylines.length);
  assert.ok(res.layers.filter((l) => !l.screenOnly).every((l) => l.polylines.length || l.name !== 'Frø og kapsler'));
  assert.ok(inside(res));
});
