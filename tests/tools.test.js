import test from 'node:test';
import assert from 'node:assert/strict';
import { hysteresisThreshold, buildLineInk, rankFilter } from '../core/lineInk.js';
import { createMask, paintSegment, applyMask, mmToImagePx } from '../core/imageEraser.js';
import { removeBackground } from '../core/imageSampler.js';
import { runPipeline } from '../core/pipeline.js';
import { getGenerator, defaultParams } from '../generators/index.js';
import { defaultGlobals } from '../core/settings.js';

test('hysterese: svak strekbit beholdes når den henger sammen med en sterk', () => {
  const W = 10;
  const H = 3;
  const d = new Float32Array(W * H);
  for (let x = 0; x < 10; x++) d[W + x] = x < 3 ? 0.9 : 0.35; // sterk start, svak fortsettelse
  d[2 * W + 9] = 0; // isolert
  const bin = hysteresisThreshold(d, W, H, 0.5, 0.2);
  for (let x = 0; x < 10; x++) assert.equal(bin[W + x], 1);
  const plain = hysteresisThreshold(d, W, H, 0.5, 0.5);
  assert.equal(plain[W + 6], 0);
});

test('flatehåndtering «ignore» fjerner store flater, men beholder tynne streker', () => {
  const W = 60;
  const H = 40;
  const d = new Float32Array(W * H);
  for (let y = 5; y < 35; y++) for (let x = 5; x < 25; x++) d[y * W + x] = 1; // stor flate
  for (let y = 5; y < 35; y++) d[y * W + 45] = 1; // tynn strek
  const { ink } = buildLineInk(d, W, H, null, { cellMm: 0.2, flattenPaper: false, fillHandling: 'ignore', maxLineWidthMm: 1 });
  assert.ok(ink[20 * W + 15] < 0.1, 'flaten er borte');
  assert.ok(ink[20 * W + 45] > 0.9, 'streken er igjen');
});

test('rankFilter gir glidende maks', () => {
  const a = Float32Array.from([0, 0, 1, 0, 0, 0]);
  assert.deepEqual([...rankFilter(a, 6, 1, 1, true)], [0, 1, 1, 1, 0, 0]);
});

test('viskelær: maler kapsel og gjør pikslene hvite', () => {
  const m = createMask(20, 10);
  paintSegment(m, 5, 5, 15, 5, 2, 2, 1);
  assert.ok(m.count > 30);
  assert.equal(m.data[5 * 20 + 10], 1);
  assert.equal(m.data[0], 0);
  const px = new Uint8ClampedArray(20 * 10 * 4);
  const out = applyMask(px, m);
  assert.equal(out[(5 * 20 + 10) * 4], 255);
  assert.equal(out[0], 0);
  paintSegment(m, 10, 5, 10, 5, 1, 1, 0);
  assert.equal(m.data[5 * 20 + 10], 0);
});

test('mmToImagePx treffer hjørnene av bildet', () => {
  const b = { x: 10, y: 10, w: 100, h: 50 };
  const s = { scaleMode: 'stretch', zoom: 1 };
  const a = mmToImagePx(10, 10, 200, 100, b, s);
  const c = mmToImagePx(110, 60, 200, 100, b, s);
  assert.ok(Math.abs(a.x) < 1e-6 && Math.abs(a.y) < 1e-6);
  assert.ok(Math.abs(c.x - 200) < 1e-6 && Math.abs(c.y - 100) < 1e-6);
});

test('fjern bakgrunn gjør skjev papirtone hvit og beholder strek', () => {
  const W = 80;
  const H = 40;
  const lum = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) lum[y * W + x] = 0.6 + 0.3 * (x / W); // gradert papir
  for (let y = 0; y < H; y++) lum[y * W + 40] = 0.1; // strek
  const out = removeBackground(lum, W, H, 1);
  assert.ok(out[20 * W + 5] > 0.97 && out[20 * W + 75] > 0.97);
  assert.ok(out[20 * W + 40] < 0.4);
});

test('lagstabel: hvert lag får egne lagnumre etter hverandre', () => {
  const a = getGenerator('schotter');
  const b = getGenerator('joyPlot');
  const r = runPipeline({
    stack: [
      { generator: a, params: defaultParams(a), label: 'Schotter' },
      { generator: b, params: defaultParams(b), label: 'Joy' },
    ],
    globals: { ...defaultGlobals(), paperFormat: 'A5' },
  });
  assert.deepEqual(r.layers.map((l) => l.layerIndex), [0, 1]);
  assert.match(r.layers[1].name, /^Joy/);
  assert.ok(r.layers.every((l) => l.polylines.length > 0));
});

test('midtlinje + skravering: eget lag, deterministisk med frø, tettere i mørke felt', async () => {
  const { runPipeline } = await import('../core/pipeline.js');
  const { getGenerator, defaultParams } = await import('../generators/index.js');
  const { defaultGlobals } = await import('../core/settings.js');
  const W = 200, H = 200;
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      // venstre halvdel mørkegrå, høyre hvit, en svart strek midt på
      let v = x < 100 ? 90 : 255;
      if (Math.abs(x - 150) < 2) v = 0;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  const gen = getGenerator('centerline');
  const run = () => runPipeline({ generator: gen, params: { ...defaultParams(gen), shadingMode: 'cross-hatch', flattenPaper: false, fillHandling: 'ignore' }, globals: { ...defaultGlobals(), paperFormat: 'A5', seed: 7 }, inputs: { image: { id: 't', data, width: W, height: H } } });
  const a = run();
  const shade = a.layers.find((l) => /skravering/i.test(l.name));
  assert.ok(shade && shade.polylines.length > 20, 'skraveringslag finnes');
  const b = run();
  assert.equal(JSON.stringify(a.layers), JSON.stringify(b.layers));
  const cx = (a.paper.boundsMm.x + a.paper.boundsMm.w / 2);
  let left = 0, right = 0;
  for (const pl of shade.polylines) for (const [x] of pl) (x < cx ? left++ : right++);
  assert.ok(left > right * 3, `mørk side har mest skravering (${left} mot ${right})`);
});

test('stippling og TSP: punkter der det er mørkt, TSP gir én linje', async () => {
  const { runPipeline } = await import('../core/pipeline.js');
  const { getGenerator, defaultParams } = await import('../generators/index.js');
  const { defaultGlobals } = await import('../core/settings.js');
  const W = 100, H = 100;
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const v = i % W < 50 ? 30 : 255;
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const image = { id: 's', data, width: W, height: H };
  const globals = { ...defaultGlobals(), paperFormat: 'A5', enableLineJoining: false };
  const st = getGenerator('stippling');
  const a = runPipeline({ generator: st, params: { ...defaultParams(st), pointCount: 400, iterations: 5 }, globals, inputs: { image } });
  const dots = a.layers[0].polylines;
  const cx = a.paper.boundsMm.x + a.paper.boundsMm.w / 2;
  const left = dots.filter((pl) => pl[0][0] < cx).length;
  assert.ok(dots.length > 300 && left > dots.length * 0.9, `punktene ligger i det mørke feltet (${left}/${dots.length})`);
  const tsp = getGenerator('tspArt');
  const b = runPipeline({ generator: tsp, params: { ...defaultParams(tsp), pointCount: 400, iterations: 5, lineMode: 'one', cleanBackground: false }, globals, inputs: { image } });
  assert.equal(b.layers[0].polylines.length, 1);
  assert.ok(b.layers[0].polylines[0].length >= 390);
  // Flere linjer: hvert område får sin linje, og ingen linje krysser det hvite feltet
  const c = runPipeline({ generator: tsp, params: { ...defaultParams(tsp), pointCount: 400, iterations: 5, lineMode: 'several', lineCount: 3 }, globals, inputs: { image } });
  assert.ok(c.layers.flatMap((l) => l.polylines).length >= 3);
  const right = c.layers.flatMap((l) => l.polylines).flat().filter(([x]) => x > cx + 5).length;
  assert.equal(right, 0, 'ingen streker over det hvite feltet');
});

test('delaunay: n punkter i konveks posisjon gir 2n-2-h trekanter, alle med tom omsirkel', async () => {
  const { delaunay } = await import('../core/delaunay.js');
  const pts = [[0, 0], [10, 0], [10, 10], [0, 10], [5, 5], [2, 7], [8, 3]];
  const tris = delaunay(pts);
  assert.equal(tris.length, 2 * pts.length - 2 - 4);
  for (const [a, b, c] of tris) {
    const [ax, ay] = pts[a], [bx, by] = pts[b], [cx, cy] = pts[c];
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / D;
    const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / D;
    const r2 = (ax - ux) ** 2 + (ay - uy) ** 2;
    pts.forEach((p, i) => { if (i !== a && i !== b && i !== c) assert.ok((p[0] - ux) ** 2 + (p[1] - uy) ** 2 >= r2 - 1e-6); });
  }
});

test('nye bildegeneratorer kjører og gir gyldige linjer', async () => {
  const { runPipeline } = await import('../core/pipeline.js');
  const { getGenerator, defaultParams } = await import('../generators/index.js');
  const { defaultGlobals } = await import('../core/settings.js');
  const W = 80, H = 80;
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const v = Math.round(255 * Math.min(1, Math.hypot(x - 40, y - 40) / 40));
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  for (const id of ['imageFlow', 'stringArt', 'lowPoly']) {
    const g = getGenerator(id);
    assert.equal(g.meta.id, id);
    const r = runPipeline({ generator: g, params: defaultParams(g), globals: { ...defaultGlobals(), paperFormat: 'A5' }, inputs: { image: { id: 'g', data, width: W, height: H } } });
    const pls = r.layers.flatMap((l) => l.polylines);
    assert.ok(pls.length > 0, id);
    assert.ok(pls.every((pl) => pl.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))), id);
  }
});
