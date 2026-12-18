import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';
import { createPaper } from '../core/paper.js';
import { clipPolyline } from '../core/clipper.js';
import { dedupePolylines, joinPolylines, sortPolylines, computeStats } from '../core/optimizer.js';
import { exportSVG, buildFilename } from '../core/svgExporter.js';

test('prng er deterministisk', () => {
  const a = createRng(42), b = createRng(42), c = createRng(43);
  const sa = Array.from({ length: 5 }, () => a.random());
  const sb = Array.from({ length: 5 }, () => b.random());
  const sc = Array.from({ length: 5 }, () => c.random());
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every((v) => v >= 0 && v < 1));
});

test('støy er deterministisk og innenfor område', () => {
  const n1 = createNoise(7), n2 = createNoise(7);
  for (let i = 0; i < 200; i++) {
    const x = i * 0.37, y = i * 0.11;
    assert.equal(n1.simplex2(x, y), n2.simplex2(x, y));
    for (const type of ['perlin', 'simplex', 'ridged', 'billow']) {
      const v = n1.noise01(x, y, { type, octaves: 4 });
      assert.ok(v >= 0 && v <= 1, `${type} ${v}`);
    }
  }
});

test('papir: A4 liggende bytter bredde/høyde', () => {
  const p = createPaper({ format: 'A4', orientation: 'landscape' });
  assert.equal(p.widthMm, 297);
  assert.equal(p.heightMm, 210);
  assert.deepEqual(p.boundsMm, { x: 20, y: 20, w: 257, h: 170 });
});

test('Cohen-Sutherland klipper og deler linjer', () => {
  const b = { x: 0, y: 0, w: 10, h: 10 };
  // Går inn, ut og inn igjen
  const pieces = clipPolyline([[-5, 5], [5, 5], [5, 15], [8, 15], [8, 5]], b);
  assert.equal(pieces.length, 2);
  assert.deepEqual(pieces[0], [[0, 5], [5, 5], [5, 10]]);
  assert.deepEqual(pieces[1], [[8, 10], [8, 5]]);
  assert.equal(clipPolyline([[-5, -5], [-1, -1]], b).length, 0);
  for (const pl of pieces) for (const [x, y] of pl) assert.ok(x >= 0 && x <= 10 && y >= 0 && y <= 10);
});

test('dedupe fjerner samme segment i motsatt retning', () => {
  const out = dedupePolylines([[[0, 0], [10, 0]], [[10, 0], [0, 0]], [[0, 0], [0, 10]]], 0.05);
  assert.equal(out.length, 2);
});

test('join slår sammen linjer med felles endepunkt (også snudd)', () => {
  const out = joinPolylines([[[0, 0], [5, 0]], [[10, 0], [5, 0.05]], [[20, 20], [30, 30]]], 0.1);
  assert.equal(out.length, 2);
  const long = out.find((pl) => pl.length === 3);
  assert.ok(long, JSON.stringify(out));
  const ends = [long[0], long[long.length - 1]].map((p) => p[0]).sort((a, b) => a - b);
  assert.deepEqual(ends, [0, 10]);
});

test('sortering reduserer luftbevegelse', () => {
  const rng = createRng(1);
  const lines = Array.from({ length: 300 }, () => {
    const x = rng.range(0, 200), y = rng.range(0, 280);
    return [[x, y], [x + rng.range(-3, 3), y + rng.range(-3, 3)]];
  });
  const before = computeStats([{ layerIndex: 0, polylines: lines }]).total.travelMm;
  const after = computeStats([{ layerIndex: 0, polylines: sortPolylines(lines) }]).total.travelMm;
  assert.ok(after < before * 0.3, `${before} -> ${after}`);
  assert.equal(sortPolylines(lines).length, 300);
});

test('SVG er i mm, fill=none og har Inkscape-lag med nummer', () => {
  const paper = createPaper({ format: 'A5' });
  const svg = exportSVG({
    layers: [
      { layerIndex: 0, color: '#000', name: 'Kontur', polylines: [[[1, 1], [2, 2]]] },
      { layerIndex: 1, color: '#f00', polylines: [[[3, 3], [4, 4]]] },
    ],
    paper,
    penWidthMm: 0.5,
  });
  assert.match(svg, /width="148mm" height="210mm" viewBox="0 0 148 210"/);
  assert.match(svg, /inkscape:groupmode="layer" inkscape:label="1 Kontur"/);
  assert.match(svg, /inkscape:label="2 Lag 2"/);
  assert.match(svg, /fill="none"/);
  assert.doesNotMatch(svg, /clipPath|<rect/);
  assert.equal(buildFilename({ generatorId: 'joyPlot', format: 'A4', orientation: 'portrait', seed: 48291 }), 'joyPlot_A4_portrait_seed48291.svg');
  assert.equal(
    buildFilename({ generatorId: 'joyPlot', format: 'A4', orientation: 'portrait', seed: 7, date: new Date(2026, 11, 16, 9, 5, 3) }),
    'joyPlot_A4_portrait_seed7_20261216-090503.svg'
  );
});

test('ramme: enkel, dobbel og hjørnemerker, innenfor arket, eget lag', async () => {
  const { buildFrame } = await import('../core/frame.js');
  const { runPipeline } = await import('../core/pipeline.js');
  const { getGenerator, defaultParams } = await import('../generators/index.js');
  const { defaultGlobals } = await import('../core/settings.js');
  const paper = createPaper({ format: 'A4' });
  assert.equal(buildFrame(paper, { frameStyle: 'single', frameOffsetMm: 3 }).length, 1);
  assert.equal(buildFrame(paper, { frameStyle: 'double', frameOffsetMm: 3 }).length, 2);
  assert.equal(buildFrame(paper, { frameStyle: 'corner-ticks', frameOffsetMm: 3 }).length, 4);
  const big = buildFrame(paper, { frameStyle: 'single', frameOffsetMm: 50 })[0];
  for (const [x, y] of big) assert.ok(x >= 1 && x <= 209 && y >= 1 && y <= 296);
  const gen = getGenerator('schotter');
  const r = runPipeline({ generator: gen, params: defaultParams(gen), globals: { ...defaultGlobals(), showFrame: true, frameStyle: 'single', frameOffsetMm: 3 } });
  const frameLayer = r.layers.find((l) => l.name === 'Ramme');
  assert.ok(frameLayer && frameLayer.layerIndex === 1);
  const svg = exportSVG({ layers: r.layers, paper: r.paper });
  assert.match(svg, /inkscape:label="2 Ramme"/);
});

test('filnavn fra mal og relevante innstillinger', async () => {
  const { buildFilename } = await import('../core/svgExporter.js');
  const d = new Date(2026, 11, 17, 10, 5, 3);
  assert.equal(
    buildFilename({ generatorId: 'celticKnot', names: ['Keltiske knuter'], format: 'A4', orientation: 'portrait', seed: 7, date: d, template: '{algoritme}_{format}-{retning}_seed{seed}_{dato}_{tid}' }),
    'keltiske-knuter_A4-staende_seed7_2026-12-17_100503.svg'
  );
  const { DEFAULT_FILENAME_TEMPLATE: std } = await import('../core/svgExporter.js');
  assert.equal(buildFilename({ generatorId: 'celticKnot', names: ['Keltiske knuter'], format: 'A4', orientation: 'portrait', seed: 7, date: d, template: std }), 'keltiske-knuter_A4_seed7_2026-12-17_100503.svg');
  assert.equal(buildFilename({ generatorId: 'x', names: ['Spirograf'], format: 'A3', orientation: 'landscape', seed: 3, date: d, template: '{navn}_{algoritme}_{stil}_seed{seed}' }), 'spirograf_seed3.svg');
  const { isRelevant } = await import('../core/relevance.js');
  assert.equal(isRelevant({ showIf: { a: 'x' } }, { a: 'x' }), true);
  assert.equal(isRelevant({ showIf: { a: ['x', 'y'] } }, { a: 'z' }), false);
  assert.equal(isRelevant({ showIf: { a: '!none' } }, { a: 'none' }), false);
  assert.equal(isRelevant({ showIf: { on: true } }, { on: false }), false);
  assert.equal(isRelevant({ showIf: (p) => p.n > 1 }, { n: 2 }), true);
});

test('takk og kilder: hver algoritme har minst én kilde med tekst', async () => {
  const { GENERATORS } = await import('../generators/index.js');
  const { ALGO_CREDITS, DATA_CREDITS } = await import('../generators/credits.js');
  for (const g of GENERATORS) {
    const c = ALGO_CREDITS[g.meta.id];
    assert.ok(Array.isArray(c) && c.length > 0, `mangler kilde for ${g.meta.id}`);
    for (const [text, url] of c) { assert.ok(text.length > 5, g.meta.id); assert.ok(/^https?:\/\//.test(url), `${g.meta.id}: ${url}`); }
  }
  assert.ok(DATA_CREDITS.some(([t]) => /OpenStreetMap/.test(t)));
});

test('fase 5: papirformater uten US, eget format, alle rammestiler og registreringsmerker', async () => {
  const { PAPER_FORMATS, createPaper } = await import('../core/paper.js');
  const { buildFrame, FRAME_STYLES, buildRegistrationMarks, REG_STYLES } = await import('../core/frame.js');
  assert.ok(!Object.keys(PAPER_FORMATS).some((k) => /letter|legal|tabloid/i.test(k)));
  for (const k of ['A6', 'A2', 'B5', 'SQ20', 'P13x18', 'P50x70']) assert.ok(PAPER_FORMATS[k], k);
  const c = createPaper({ format: 'custom', orientation: 'landscape', customWidthMm: 300, customHeightMm: 200 });
  assert.equal(c.widthMm, 300);
  assert.equal(c.heightMm, 200);
  const paper = createPaper({ format: 'A5' });
  for (const st of FRAME_STYLES) {
    const f = buildFrame(paper, { frameStyle: st, frameOffsetMm: 3, frameLineCount: 2 });
    assert.ok(f.length > 0, st);
    for (const pl of f) for (const [x, y] of pl) assert.ok(x >= 0 && y >= 0 && x <= paper.widthMm && y <= paper.heightMm, st);
  }
  const edge = buildFrame(paper, { frameTarget: 'paper', frameOffsetMm: 5 })[0];
  assert.deepEqual(edge[0], [5, 5]);
  for (const st of REG_STYLES) assert.ok(buildRegistrationMarks(paper, 6, { regMarkStyle: st, regMarkPositions: 'corners-sides' }).length >= 8, st);
});

test('linjeviskelær: klipper under penselen og fjerner hele linjer ved klikk', async () => {
  const { applyEraseMarks } = await import('../core/lineEraser.js');
  const layers = [{ layerIndex: 0, polylines: [[[0, 0], [10, 0]], [[0, 5], [10, 5]]] }];
  const cut = applyEraseMarks(layers, [[5, 0, 1, false]]);
  assert.equal(cut[0].polylines.length, 3);
  assert.ok(cut[0].polylines.every((pl) => pl.every(([x, y]) => y !== 0 || Math.abs(x - 5) >= 0.99)));
  const whole = applyEraseMarks(layers, [[5, 5, 0.5, true]]);
  assert.equal(whole[0].polylines.length, 1);
  assert.equal(layers[0].polylines.length, 2, 'originalen er urørt');
});

test('nettverk-ruting: rutenett og kam tegnes med minst mulig løft og samme strek', async () => {
  const { routeNetwork, improveOrder, bridgeGaps } = await import('../core/penRoute.js');
  const grid = [];
  for (let i = 0; i <= 10; i++) {
    grid.push([[0, i * 10], [100, i * 10]]);
    grid.push([[i * 10, 0], [i * 10, 100]]);
  }
  const len = (ls) => ls.reduce((s, pl) => s + pl.slice(1).reduce((a, p, k) => a + Math.hypot(p[0] - pl[k][0], p[1] - pl[k][1]), 0), 0);
  const r = routeNetwork(grid, { crossings: true });
  assert.equal(r.length, 18); // 36 T-kryss langs kanten gir 18 strøk
  assert.ok(Math.abs(len(r) - len(grid)) < 1e-6);
  const comb = [[[0, 0], [100, 0]]];
  for (let i = 0; i <= 10; i++) comb.push([[i * 10, 0], [i * 10, 30]]);
  assert.equal(routeNetwork(comb, {}).length, 10);
  const lines = Array.from({ length: 40 }, (_, i) => [[(i * 37) % 100, (i * 53) % 100], [((i * 37) % 100) + 2, (i * 53) % 100]]);
  assert.equal(improveOrder(lines).length, 40);
  assert.equal(bridgeGaps([[[0, 0], [1, 0]], [[1.5, 0], [3, 0]], [[10, 0], [11, 0]]], 1).length, 2);
});

test('penntype og dypping: dypper ved start og etter valgt strekklengde, karene ligger på arket', async () => {
  const { applyPenAfter, applyPenBefore, dipWells } = await import('../core/penTypes.js');
  const paper = { widthMm: 210, heightMm: 297, boundsMm: { x: 20, y: 50, w: 170, h: 227 } };
  const layers = [{ layerIndex: 0, polylines: [[[30, 100], [180, 100]], [[30, 120], [180, 120]]] }];
  const g = { penType: 'brush', penTypeAffects: true, dipEnabled: true, dipEveryMm: 100, dipMotion: 'dip', dipRepeats: 1, dipWellPlacement: 'top', dipWellSizeMm: 30 };
  const res = applyPenAfter(layers, g, paper);
  assert.equal(res.dips, 3); // start + etter 100 mm + etter 200 mm
  assert.equal(res.notes.length, 0);
  const w = dipWells(g, paper, layers).list[0];
  assert.ok(w.y - w.r >= 0 && w.y + w.r <= 50);
  const before = applyPenBefore([{ layerIndex: 0, polylines: [[[0, 0], [0.1, 0]], [[0, 10], [0, 0]]] }], { penType: 'brush', penStrokeDirection: 'down', penMinStrokeMm: 1 });
  assert.equal(before[0].polylines.length, 1);
  assert.deepEqual(before[0].polylines[0][0], [0, 0]);
});

test('3D: konvekse legemer, STL og avrundet boks', async () => {
  const { convexHull3d, builtinModel, parseSTL, roundedBox, renderMesh } = await import('../core/mesh3d.js');
  const cube = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) cube.push([x, y, z]);
  assert.equal(convexHull3d(cube).length, 6);
  const ball = builtinModel('truncatedIcosahedron');
  assert.equal(ball.P.length / 3, 60);
  // 12 femkanter (3 trekanter) + 20 sekskanter (4 trekanter)
  assert.equal(ball.T.length / 3, 12 * 3 + 20 * 4);
  const buf = new ArrayBuffer(84 + 50);
  const dv = new DataView(buf);
  dv.setUint32(80, 1, true);
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => dv.setFloat32(84 + 12 + i * 4, v, true));
  assert.equal(parseSTL(buf).length, 9);
  const box = roundedBox([0, 0, 0], [1, 1, 1], 0.2, 3);
  const r = renderMesh(box, { x: 0, y: 0, w: 100, h: 100 }, { camera: { yawDeg: 30, elevationDeg: 30 }, edges: 'feature', featureDeg: 40, hatch: { levels: 2, spacingMm: 1, smooth: true } });
  assert.ok(r.edges.length >= 1 && r.hatch.length > 10);
});
