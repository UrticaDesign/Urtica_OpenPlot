// Trekroner fra foto (core/treePhoto.js, core/treeFiction.js), målt mot testbilder med kjent fasit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { treeDemo } from '../core/treeDemo.js';
import { distanceTo, groundRow, readBranches, tidy, treeness } from '../core/treePhoto.js';
import { toChannel, toLuminance } from '../core/imageFilters.js';
import { isClosed, length } from '../core/polyline.js';
import { polygonArea } from '../core/marchingSquares.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const gen = getGenerator('treeCrown');
const [W, H] = [480, 600];
const demos = Object.fromEntries(['winter', 'summer', 'hazy'].map((k) => [k, treeDemo(k, W, H)]));
const draw = (image, params = {}, globals = {}) => runPipeline({ generator: gen, params: { ...defaultParams(gen), source: 'photo', ...params }, globals: { ...defaultGlobals(), ...globals }, inputs: { image } });
const lines = (r, i) => r.layers.find((l) => l.layerIndex === i)?.polylines ?? [];
const total = (list) => list.reduce((s, pl) => s + length(pl), 0);
const channels = (d) => ({ b: toChannel(d.data, W, H, 2), grey: toLuminance(d.data, W, H) });

test('treet skilles fra himmelen, også med skyer og i disig vær', () => {
  for (const [k, least] of [['winter', 0.75], ['summer', 0.95], ['hazy', 0.7]]) {
    const d = demos[k];
    const { tree } = treeness(channels(d), W, H);
    const mask = Uint8Array.from(tree, (v) => (v > 0.5 ? 1 : 0));
    const g = groundRow(mask, W, H);
    assert.equal(g < H, k === 'hazy', `${k}: marka`);
    let [both, any] = [0, 0];
    for (let i = 0; i < g * W; i++) {
      const t = d.truth.cover[i] > 0.5;
      both += t && mask[i] ? 1 : 0;
      any += t || mask[i] ? 1 : 0;
    }
    assert.ok(both / any > least, `${k}: ${(both / any).toFixed(3)}`);
  }
});

test('et lyst tre mot mørk himmel leses med egen innstilling', () => {
  const d = demos.winter;
  const data = d.data.map((v, i) => (i % 4 === 3 ? v : 255 - v));
  const a = lines(draw(d), 0).length;
  const b = lines(draw({ ...d, id: 'inv', data }, { lightTree: true }), 0).length;
  assert.ok(Math.abs(a - b) < a * 0.25, `${a} og ${b}`);
});

test('greinene følger midten av de ekte greinene', () => {
  const d = demos.winter;
  const mask = tidy(Uint8Array.from(d.truth.cover, (v) => (v > 0.5 ? 1 : 0)), W, H, 10, 3);
  const list = readBranches(mask, W, H).filter((t) => t.seen > 8);
  assert.ok(list.length > 100);
  // Hvert punkt ligger i treet, og de tykke greinene er dekket av streker
  const on = new Uint8Array(W * H);
  for (const t of list) for (const [x, y] of t.pts) {
    assert.ok(mask[Math.floor(y) * W + Math.floor(x)]);
    on[Math.floor(y) * W + Math.floor(x)] = 1;
  }
  const near = distanceTo((i) => on[i] === 1, W, H);
  const big = d.truth.segs.filter((s) => s[4] > 1.5 && s[1] < H - 12);
  const hit = big.filter((s) => near[Math.floor(s[1]) * W + Math.floor(s[0])] < 4).length;
  assert.ok(hit / big.length > 0.95, `${hit} av ${big.length}`);
  // Den første streken er stammen, og går fra foten og opp
  assert.ok(list[0].pts[0][1] > H * 0.9 && list[0].pts.at(-1)[1] < H * 0.4);
});

test('nivåene går fra hovedform til alle kvister', () => {
  const n = ['1', '2', '3', '4'].map((detail) => lines(draw(demos.winter, { detail }), 0).length);
  assert.ok(n[0] >= 3 && n[0] < n[1] && n[1] < n[2] && n[2] < n[3], n.join(' '));
  const s = ['1', '3', '4'].map((detail) => lines(draw(demos.summer, { style: 'silhouette', detail }), 0));
  assert.equal(s[0].length, 1, 'nivå 1 er én lukket form');
  assert.ok(total(s[0]) < total(s[1]) && total(s[1]) <= total(s[2]) * 1.02);
});

test('silhuetten er lukket, og har ingen flekker under minstemålet', () => {
  for (const minAreaMm2 of [1, 8]) {
    const list = lines(draw(demos.summer, { style: 'silhouette', detail: '4', minAreaMm2 }), 0);
    assert.ok(list.length > 3);
    for (const pl of list) {
      assert.ok(isClosed(pl, 0.05));
      assert.ok(polygonArea(pl) >= minAreaMm2 * 0.45, `${polygonArea(pl)}`);
    }
  }
  const none = lines(draw(demos.summer, { style: 'silhouette', holes: false }), 0);
  assert.ok(none.length < lines(draw(demos.summer, { style: 'silhouette' }), 0).length);
});

test('den fiktive delen endrer ikke fotoets linjer, og holder seg på arket', () => {
  const plain = draw(demos.winter, { fiction: 'echo' });
  for (const fiction of ['grow', 'leaves', 'echo']) {
    const r = draw(demos.winter, { fiction, fantasy: 100 });
    assert.deepEqual(lines(r, 0), lines(plain, 0), fiction);
    const list = lines(r, 3);
    assert.ok(list.length > 5, fiction);
    const b = r.paper.boundsMm;
    for (const [x, y] of list.flat()) assert.ok(x >= b.x - 0.1 && y >= b.y - 0.1 && x <= b.x + b.w + 0.1 && y <= b.y + b.h + 0.1);
  }
  assert.deepEqual(lines(draw(demos.winter, { fiction: 'grow' }), 3), lines(draw(demos.winter, { fiction: 'grow' }), 3));
  assert.notDeepEqual(lines(draw(demos.winter, { fiction: 'grow' }), 3), lines(draw(demos.winter, { fiction: 'grow', variation: 2 }), 3));
});

test('røttene ligger under bakken', () => {
  const r = draw(demos.winter, { fiction: 'roots' });
  const foot = Math.max(...lines(r, 1).flat().map((q) => q[1]));
  assert.ok(lines(r, 3).length > 10);
  for (const q of lines(r, 3).flat()) assert.ok(q[1] > foot - 1.5);
});

test('et bilde uten tre gir ingen feil', () => {
  for (const v of [255, 128, 0]) {
    const image = { id: `flat${v}`, width: 60, height: 80, data: new Uint8ClampedArray(60 * 80 * 4).fill(v) };
    for (const style of ['branches', 'silhouette']) for (const fiction of ['none', 'grow', 'leaves', 'roots', 'echo']) assert.ok(draw(image, { style, fiction }).layers);
  }
});

test('fyllet lar lysåpningene stå tomme', () => {
  const r = draw(demos.summer, { style: 'silhouette', treeFill: 'parallel' });
  const rings = lines(r, 0);
  const inside = ([x, y]) => rings.reduce((n, pl) => n + pl.slice(1).reduce((m, q, i) => m + (pl[i][1] > y !== q[1] > y && x < ((q[0] - pl[i][0]) * (y - pl[i][1])) / (q[1] - pl[i][1]) + pl[i][0] ? 1 : 0), 0), 0) % 2 === 1;
  const mid = lines(r, 2).filter((pl) => length(pl) > 1).map((pl) => [(pl[0][0] + pl.at(-1)[0]) / 2, (pl[0][1] + pl.at(-1)[1]) / 2]);
  assert.ok(mid.length > 50);
  assert.ok(mid.filter(inside).length / mid.length > 0.98);
  assert.ok(lines(draw(demos.winter, { treeFill: 'parallel' }), 2).length > 10);
});

test('trær etter art: formen følger arten, og alt holder seg på arket', async () => {
  const { growTree, TREE_FANTASIES, TREE_KINDS } = await import('../core/treeGrow.js');
  const { createRng } = await import('../core/prng.js');
  const grow = (kind, o = {}) => growTree(kind, { rng: createRng(5), ...o });
  const box = (t) => {
    const q = t.branches.flatMap((b) => b.pts);
    const [xs, ys] = [q.map((v) => v[0]), q.map((v) => v[1])];
    return { wide: Math.max(...xs) - Math.min(...xs), high: Math.max(...ys), low: Math.min(...ys) };
  };
  const size = Object.fromEntries(TREE_KINDS.map((k) => [k, box(grow(k))]));
  for (const k of TREE_KINDS) assert.ok(size[k].high > 0.7 && size[k].high < 1.3 && size[k].low > -0.01, `${k}: ${JSON.stringify(size[k])}`);
  assert.ok(size.poplar.wide < size.birch.wide && size.birch.wide < size.oak.wide);
  // Kvistene henger på hengebjørk og sørgepil, og peker opp på ask
  const falls = (k) => {
    const list = grow(k).branches.filter((b) => b.order === 3);
    return list.filter((b) => b.pts.at(-1)[1] < b.pts[0][1]).length / list.length;
  };
  assert.ok(falls('birch') > 0.6 && falls('weepingWillow') > 0.8 && falls('ash') < 0.35, [falls('birch'), falls('weepingWillow'), falls('ash')].join(' '));
  // Greinene blir tynnere utover, og stammen er tykkest
  for (const b of grow('oak').branches) assert.ok(b.r.at(-1) <= b.r[0] * 1.001);
  const forms = [{}, ...TREE_FANTASIES.map((fantasyForm) => ({ fantasy: 1, fantasyForm })), { age: 0 }, { uneven: 1 }, { broken: 0.8 }, { wind: 1 }].map((o) => JSON.stringify(grow('beech', o).branches[7].pts));
  assert.equal(new Set(forms).size, forms.length);
  for (const more of [{ species: 'mixed', count: 9 }, { species: 'spruce', count: 5, style: 'silhouette' }, { addOn: 'roots', style: 'silhouette' }, { addOn: 'leaves', wind: -1 }, { fantasy: 100, addOn: 'grow' }]) {
    const r = runPipeline({ generator: gen, params: { ...defaultParams(gen), detail: '2', ...more }, globals: { ...defaultGlobals(), clipToMargin: false }, inputs: {} });
    const b = r.paper.boundsMm;
    assert.ok(r.layers.length);
    for (const [x, y] of r.layers.flatMap((l) => l.polylines).flat()) assert.ok(x > b.x - 0.6 && y > b.y - 0.6 && x < b.x + b.w + 0.6 && y < b.y + b.h + 0.6, `${JSON.stringify(more)} ${x} ${y}`);
  }
});
