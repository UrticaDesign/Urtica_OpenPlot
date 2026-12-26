import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getGenerator, defaultParams } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { borderAround, BORDER_STYLES } from '../core/borders.js';
import { knockout } from '../core/knockout.js';
import { parseSVG } from '../core/vectorImport.js';

const cal = getGenerator('calendar');
const base = { ...defaultParams(cal), year: 2027 };
const layouts = cal.meta.params.find((d) => d.key === 'layout').options;
const places = cal.meta.params.find((d) => d.key === 'artPlace').options;
const setup = (id, globals = {}, stack = null) => ({ id: id + JSON.stringify(globals), name: 'x.json', kind: 'setup', preset: { generatorId: id, params: defaultParams(getGenerator(id)), stack, globals: { ...defaultGlobals(), ...globals } } });
const run = (params, designData = null, globals = {}) => runPipeline({ generator: cal, params: { ...base, ...params }, globals: { ...defaultGlobals(), ...globals }, inputs: { designData }, getGenerator });
const points = (layers) => layers.flatMap((l) => l.polylines.flat());
const within = (pts, b, d = 0.01) => pts.every(([x, y]) => x >= b.x - d && y >= b.y - d && x <= b.x + b.w + d && y <= b.y + b.h + d);
const svg = { id: 's', name: 's.svg', kind: 'svg', ...parseSVG('<svg width="100mm" height="50mm" viewBox="0 0 100 50"><path stroke="#ff0000" d="M0 0H100V50H0Z"/><path stroke="#0000ff" d="M0 25H100"/></svg>') };

test('alle oppsett holder seg i tegneområdet før klipping, stående og liggende, med alle rutevalg', () => {
  for (const layout of layouts) for (const [w, h] of [[170, 257], [257, 170], [85, 120]]) for (const grid of ['none', 'lines', 'boxes', 'rounded', 'circles']) for (const lang of ['nb', 'de']) {
    const b = { x: 20, y: 20, w, h };
    const out = cal.generate({ boundsMm: b, params: { ...base, layout, grid, lang } });
    assert.ok(points(out).every((p) => p.every(Number.isFinite)), `${layout} ${grid}`);
    assert.ok(within(points(out), b, 0.6), `${layout} ${w}x${h} ${grid} ${lang} går utenfor`);
  }
});

test('hver kant holder seg innenfor rektangelet og lar det være plass inni', () => {
  const r = { x: 5, y: 7, w: 120, h: 90 };
  for (const style of BORDER_STYLES) for (const sizeMm of [1, 6, 25]) for (const lines of [1, 4]) {
    const { polylines, inner } = borderAround(r, { style, sizeMm, lines });
    assert.equal(polylines.length > 0, style !== 'none', style);
    assert.ok(within(polylines.flat(), r, 0.05), `${style} ${sizeMm} går utenfor`);
    assert.ok(inner.w > 30 && inner.h > 20, `${style} ${sizeMm}: for lite plass`);
  }
});

test('knockout kutter bare det som ligger i rektangelet', () => {
  const out = knockout([[[0, 0], [10, 0]], [[0, 5], [10, 5]], [[4, 0], [5, 0]]], [{ x0: 3, y0: -1, x1: 6, y1: 1 }]);
  assert.deepEqual(out, [[[0, 0], [3, 0]], [[6, 0], [10, 0]], [[0, 5], [10, 5]]]);
});

test('SVG og oppsett kan stå på alle plassene i alle oppsett', () => {
  const flow = setup('spirograph');
  for (const layout of layouts) for (const artPlace of places.slice(1)) for (const d of [svg, flow]) {
    const without = run({ layout, artPlace });
    const r = run({ layout, artPlace, artBorder: 'double', artFit: 'cover' }, d);
    assert.ok(r.layers.some((l) => l.layerIndex >= 4 && l.polylines.length), `${layout} ${artPlace} ${d.kind}: designet mangler`);
    assert.ok(within(points(r.layers), r.paper.boundsMm));
    assert.ok(!without.layers.some((l) => l.layerIndex >= 4), 'uten fil står feltet tomt');
  }
});

test('lag og farger følger med, og kan samles på ett lag', () => {
  const colors = (r) => r.layers.filter((l) => l.layerIndex >= 4).map((l) => l.color);
  assert.deepEqual(colors(run({ artPlace: 'top' }, svg)), ['#ff0000', '#0000ff']);
  assert.equal(colors(run({ artPlace: 'top', artLayers: 'single' }, svg)).length, 1);
});

test('et oppsett tegnes på nytt i feltet, eller skaleres slik det er lagret', () => {
  const d = setup('flowField');
  const total = (r) => r.layers.filter((l) => l.layerIndex >= 4).flatMap((l) => l.polylines).reduce((s, pl) => s + pl.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - pl[i][0], p[1] - pl[i][1]), 0), 0);
  const area = { artPlace: 'top', artSharePct: 40 };
  const fresh = total(run(area, d)) / (170 * 100), saved = total(run({ ...area, artRecompute: 'saved', artFit: 'cover' }, d)) / (170 * 100);
  const full = runPipeline({ generator: getGenerator('flowField'), params: d.preset.params, globals: d.preset.globals });
  const fullDensity = full.stats.total.drawMm / (170 * 257);
  assert.ok(Math.abs(fresh / fullDensity - 1) < 0.25 || !Number.isFinite(fullDensity), `tetthet ${fresh} mot ${fullDensity}`);
  assert.ok(Number.isFinite(saved) && saved > 0);
});

test('ramme, merker og signatur i oppsettet følger ikke med inn i kalenderen', () => {
  const plain = run({ artPlace: 'top' }, setup('spirograph'));
  const busy = run({ artPlace: 'top' }, setup('spirograph', { showFrame: true, registrationMarks: true, showSignature: true, signatureText: 'U', cropMarksOn: true }));
  assert.equal(points(busy.layers).length, points(plain.layers).length);
});

test('et oppsett med flere lag, og en kalender inne i en kalender, virker', () => {
  const stack = ['spirograph', 'schotter'].map((id) => ({ generatorId: id, params: defaultParams(getGenerator(id)) }));
  assert.ok(run({ artPlace: 'right' }, setup('spirograph', {}, stack)).layers.filter((l) => l.layerIndex >= 4).length >= 2);
  assert.ok(run({ artPlace: 'left', layout: 'month' }, setup('calendar')).layers.some((l) => l.layerIndex >= 4));
});

test('designet bak kalenderen holder avstand til teksten', () => {
  const r = run({ layout: 'month', artPlace: 'behind', artClearMm: 1 }, setup('moire'));
  const text = r.layers.filter((l) => l.layerIndex < 2).flatMap((l) => l.polylines);
  const design = r.layers.filter((l) => l.layerIndex >= 4).flatMap((l) => l.polylines).flat();
  for (const pl of text.slice(0, 40)) {
    const xs = pl.map((p) => p[0]), ys = pl.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    assert.ok(!design.some(([x, y]) => x > x0 - 0.9 && x < x1 + 0.9 && y > y0 - 0.9 && y < y1 + 0.9));
  }
});

test('ukeplanen viser riktige datoer, også rundt nyttår', () => {
  // Uke 53 finnes i 2026, ikke i 2027
  const words = (params) => JSON.stringify(cal.generate({ boundsMm: { x: 0, y: 0, w: 170, h: 257 }, params: { ...base, layout: 'week', ...params } }));
  assert.notEqual(words({ year: 2026, week: 53 }), words({ year: 2026, week: 52 }));
  assert.equal(words({ year: 2027, week: 53 }), words({ year: 2027, week: 52 }));
});
