import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, defaultParams } from '../generators/index.js';
import { groupStrokes, strokeArea } from '../core/charcoal.js';
import { turnCount, turnOf, shownAt } from '../core/charcoalView.js';
import { runPipeline } from '../core/pipeline.js';
import { exportSVG } from '../core/svgExporter.js';
import { defaultGlobals } from '../core/settings.js';
import { t } from '../core/i18n.js';

const gen = GENERATORS.find((x) => x.meta.id === 'charcoalGuide');
// En kule med lys fra venstre på hvitt papir, og en rød firkant
const W = 150, H = 200, data = new Uint8ClampedArray(W * H * 4).fill(255);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, dx = (x - 75) / 55, dy = (y - 75) / 55, r = dx * dx + dy * dy;
    if (r < 1) data[i] = data[i + 1] = data[i + 2] = Math.max(10, 230 * (0.45 - 0.6 * dx + 0.4 * Math.sqrt(1 - r)));
    if (y > 150 && y < 185 && x > 20 && x < 130) data.set([210, 40, 30], i);
  }
const image = { id: 'kule', width: W, height: H, data };
const run = (params = {}, globals = {}) => runPipeline({ generator: gen, params: { ...defaultParams(gen), ...params }, globals: { ...defaultGlobals(), seed: 5, ...globals }, inputs: { image } });
const layersOf = (r) => r.layers.filter((l) => l.polylines.length);

test('kulltegning: valgt antall grupper blir lag, med pause mellom og kull bare på skjermen', () => {
  for (const groups of [1, 4, 10]) {
    const r = run({ groups });
    assert.equal(layersOf(r).length, groups);
    assert.deepEqual(layersOf(r).map((l) => l.turn), Array.from({ length: groups }, (_, i) => i + 1));
    assert.equal(new Set(r.layers.map((l) => l.color)).size, groups);
    assert.deepEqual(r.layers.map((l) => !!l.pauseBefore), r.layers.map((_, i) => i > 0));
    assert.equal(turnCount(r.charcoal), groups * 2);
    assert.ok(r.layers.every((l) => l.guide !== 'charcoal'));
  }
  const svg = exportSVG({ layers: run({ groups: 3 }).layers, paper: run({ groups: 3 }).paper });
  assert.match(svg, /inkscape:label="1 Gruppe 1"/);
  assert.match(svg, /inkscape:label="! 2 Gruppe 2"/);
  assert.equal((svg.match(/groupmode="layer"/g) || []).length, 3);
});

test('kulltegning: lag for toner, og høyst 12 lag når både gruppe og tone deler', () => {
  assert.deepEqual(layersOf(run({ layerBy: 'tone', levels: 3 })).map((l) => l.name), ['Tone 1', 'Tone 2', 'Tone 3']);
  const both = layersOf(run({ layerBy: 'both', levels: 3, groups: 3 }));
  assert.equal(both.length, 9);
  assert.equal(both[1].name, 'Gruppe 1, tone 2');
  assert.equal(new Set(both.map((l) => l.color)).size, 9);
  for (const groups of [2, 5, 10]) for (const levels of [1, 5, 8]) for (const l of run({ layerBy: 'both', levels, groups }).layers) {
    assert.ok(l.layerIndex < 11);
    assert.notEqual(t(l.name, 'en'), l.name, l.name);
  }
  assert.equal(layersOf(run({ colorMode: 'color', layerBy: 'tone', levels: 4 }))[0].name, 'Farge 1');
});

test('kulltegning: gruppene går fra små til store, og flere grupper gir mer luft', () => {
  // 12 × 12 korte streker tett i tett, med økende lengde
  const strokes = [];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) strokes.push({ pts: [[i * 12, j * 5], [i * 12 + 3 + j * 0.5, j * 5]], widthMm: 4, level: 1 });
  const crowded = (groups, sizeWeight) => groupStrokes(strokes, { groups, gapMm: 10, sizeWeight }).info.reduce((a, q) => a + q.crowded, 0);
  assert.ok(crowded(9, 0) < crowded(2, 0) * 0.3, `${crowded(9, 0)} mot ${crowded(2, 0)}`);
  assert.ok(crowded(6, 0) <= crowded(6, 1));
  for (const order of ['small', 'large']) {
    const { group } = groupStrokes(strokes, { groups: 5, gapMm: 10, sizeWeight: 0.5, order });
    const mean = [0, 1, 2, 3, 4].map((g) => {
      const a = strokes.filter((_, i) => group[i] === g).map(strokeArea);
      return a.reduce((x, y) => x + y, 0) / a.length;
    });
    const sorted = mean.slice().sort((a, b) => (order === 'small' ? a - b : b - a));
    assert.deepEqual(mean, sorted);
  }
});

test('kulltegning: alle valg gir endelige punkter innenfor margen, og samme seed gir samme tegning', () => {
  const tries = [{}, { mark: 'outline' }, { mark: 'ticks' }, { numbers: false, keyRow: false }, { colorMode: 'color', skipPaper: false }, { levels: 1, paperPct: 0, contours: false }, { minWidthMm: 20, maxWidthMm: 2 }, { groupOrder: 'large' }, { designScalePct: 50, designRotateDeg: 30 }, { designScalePct: 180 }];
  for (const p of tries) {
    const r = run(p), b = r.paper.boundsMm;
    assert.ok(r.stats.total.polylines > 0, JSON.stringify(p));
    for (const l of [...r.layers, ...r.charcoal]) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x >= b.x - 1e-6 && x <= b.x + b.w + 1e-6 && y >= b.y - 1e-6 && y <= b.y + b.h + 1e-6, JSON.stringify(p));
  }
  assert.deepEqual(run().layers, run().layers);
});

test('kulltegning: kullet følger form, symmetri og flere kopier, og helt hvitt bilde gir tomt ark', () => {
  assert.ok(run({}, { shapeType: 'circle' }).charcoal.length);
  assert.ok(run({}, { symMode: 'mirror-x' }).charcoal.length);
  const one = run().charcoal.reduce((a, c) => a + c.polylines.length, 0);
  const two = run({}, { multiUpCols: 2 });
  assert.ok(two.charcoal.length && one > 0);
  assert.ok(two.charcoal.some((c) => c.polylines.some((pl) => pl[0][0] > two.paper.widthMm / 2)));
  const white = { id: 'hvit', width: 20, height: 20, data: new Uint8ClampedArray(1600).fill(255) };
  const r = runPipeline({ generator: gen, params: defaultParams(gen), globals: defaultGlobals(), inputs: { image: white } });
  assert.equal(r.stats.total.polylines, 0);
});

test('turene: plotteren og du bytter på', () => {
  assert.deepEqual([1, 2, 3].map(turnOf), [{ group: 1, plotter: true }, { group: 1, plotter: false }, { group: 2, plotter: true }]);
  assert.deepEqual(shownAt(3), { coal: 1, lines: 2 });
  assert.equal(shownAt(null).lines, Infinity);
});

test('kulltegning: flere detaljer gir flere smale streker og en tegning som ligner mer på bildet', () => {
  // Tynne mørke striper og en liten lys prikk i en mørk flate
  const n = 160, px = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 20; y < 140; y++) for (let x = 20; x < 140; x++) {
    const v = x < 80 ? (Math.floor(x / 4) % 2 ? 60 : 190) : Math.hypot(x - 110, y - 80) < 9 ? 235 : 60;
    px.set([v, v, v], (y * n + x) * 4);
  }
  const stripes = { id: 'striper', width: n, height: n, data: px };
  const count = (detail) => {
    const r = runPipeline({ generator: gen, params: { ...defaultParams(gen), detail, contours: false, keyRow: false }, globals: { ...defaultGlobals(), seed: 5 }, inputs: { image: stripes } });
    return r.charcoal.filter((c) => c.widthMm < 2).reduce((a, c) => a + c.polylines.length, 0);
  };
  assert.equal(count(0), 0);
  assert.ok(count(0.7) > 15, String(count(0.7)));
  assert.ok(count(1) >= count(0.5));
});

test('kulltegning: prøvefeltene under kutter ikke bort noe av bildet', () => {
  // En mørk stripe helt nederst i bildet må være med også når det er prøvefelt
  const n = 100, px = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 88; y < 99; y++) for (let x = 5; x < 95; x++) px.set([20, 20, 20], (y * n + x) * 4);
  const image = { id: 'bunn', width: n, height: n, data: px };
  for (const detail of [0, 0.7]) {
    const r = runPipeline({ generator: gen, params: { ...defaultParams(gen), detail, contours: false }, globals: { ...defaultGlobals(), seed: 5 }, inputs: { image } });
    assert.ok(r.charcoal.some((c) => !c.flat && c.polylines.length), String(detail));
  }
});
