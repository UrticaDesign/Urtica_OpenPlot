// Suminagashi (core/marbling.js og generators/suminagashi.js): dråpene, bevegelsene i vannet og fotoet i ringene.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breath, brushDrops, cutRing, drags, dropParents, dropPlaces, dropRing, swirls, toneLines } from '../core/marbling.js';
import { insideRings } from '../core/fillEngine.js';
import { createNoise } from '../core/noise.js';
import { runPipeline } from '../core/pipeline.js';
import { length } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const draw = (params = {}, image = null) => runPipeline({ generator: getGenerator('suminagashi'), params: { ...defaultParams(getGenerator('suminagashi')), ...params }, globals: defaultGlobals(), inputs: { image } });
const lines = (r) => r.layers.flatMap((l) => l.polylines);
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - y * r[(i + 1) % r.length][0], 0) / 2);
const b = { x: 0, y: 0, w: 190, h: 277 };

/** Antall ekte kryss mellom linjene (og en linje med seg selv). */
function crossings(list) {
  const cells = new Map();
  let hits = 0;
  list.forEach((pl, k) => {
    for (let i = 1; i < pl.length; i++) {
      const [p, q] = [pl[i - 1], pl[i]];
      const seg = { p, q, k, i };
      const seen = new Set();
      for (let x = Math.floor(Math.min(p[0], q[0]) / 2); x <= Math.floor(Math.max(p[0], q[0]) / 2); x++) for (let y = Math.floor(Math.min(p[1], q[1]) / 2); y <= Math.floor(Math.max(p[1], q[1]) / 2); y++) {
        const key = `${x},${y}`;
        for (const o of cells.get(key) ?? []) {
          if (seen.has(o) || (o.k === k && (Math.abs(o.i - i) < 2 || Math.abs(o.i - i) > pl.length - 3))) continue;
          seen.add(o);
          const side = (a, c, d) => (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
          if (side(p, q, o.p) * side(p, q, o.q) < 0 && side(o.p, o.q, p) * side(o.p, o.q, q) < 0) hits++;
        }
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(seg);
      }
    }
  });
  return hits;
}
const centers = [{ x: 60, y: 90, rings: 9, gap: 4, turn: 0 }, { x: 105, y: 110, rings: 7, gap: 4, turn: 1 }, { x: 80, y: 170, rings: 8, gap: 4, turn: 2 }];

test('en dråpe skyver de andre utover uten at de mister areal', () => {
  const drops = [{ x: 50, y: 50, r: 20 }, { x: 58, y: 52, r: 15 }, { x: 90, y: 40, r: 12 }];
  drops.forEach((d, i) => assert.ok(Math.abs(area(dropRing(drops, i, { fine: 0.005 })) - Math.PI * [20 * 20 + 15 * 15, 15 * 15, 12 * 12][i]) < 3, `dråpe ${i}`));
  const flower = [{ x: 0, y: 0, r: 20, petals: 6, depth: 0.5, turn: 0 }];
  assert.ok(Math.abs(area(dropRing(flower, 0, { fine: 0.005 })) - Math.PI * 400) < 3);
  assert.deepEqual(dropParents(drops), [-1, 0, -1]);
});

test('ringene får den avstanden som er valgt, og blir tettere utover når dråpene er like store', () => {
  for (const even of [1, 0]) {
    const drops = brushDrops([{ x: 0, y: 0, rings: 10, gap: 4 }], { ink: 0.4, even });
    const r = drops.map((d, i) => ({ d, r: Math.sqrt(area(dropRing(drops, i, { fine: 0.003 })) / Math.PI) })).filter((q) => q.d.ink).map((q) => q.r);
    const gaps = r.slice(1).map((v, i) => r[i] - v);
    assert.ok(Math.abs(r[0] - 40) < 0.1);
    if (even) assert.ok(gaps.every((g) => Math.abs(g - 4) < 0.05), gaps.join());
    else assert.ok(gaps.every((g, i) => !i || g > gaps[i - 1]), gaps.join());
  }
});

test('ingen linjer krysser hverandre, heller ikke med pust, drag og bølger rundt dråpene', () => {
  const noise = createNoise(3);
  const star = centers.map((c) => ({ a: [c.x + 40, c.y], b: [c.x + 8, c.y + 5], wide: 6 }));
  for (const together of [true, false]) for (const petals of [0, 5]) for (const amount of [0, 0.6]) {
    const drops = brushDrops(centers, { ink: 0.5, together, petals, depth: 0.6 });
    const air = breath({ noise, size: 60, amount, seed: 5 });
    const pull = drags(star);
    const spin = swirls(centers.map((c) => ({ x: c.x, y: c.y, size: 30, turn: 2 * amount })));
    const flow = (q) => pull(spin(air ? air(q) : q));
    const list = drops.flatMap((d, i) => (d.ink ? [dropRing(drops, i, { flow, fine: 0.002 }), dropRing(drops, i, { share: 0.5, flow, fine: 0.002 })] : []));
    assert.equal(crossings(list), 0, `${together} ${petals} ${amount}`);
    assert.ok(list.every((r) => r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]), 'lukket');
  }
});

test('den ferdige tegningen har ingen linjekryss, heller ikke med de sterkeste valgene', () => {
  // I de trangeste virvlene ligger ringene tettere enn regnenøyaktigheten. «Minste avstand» fjerner dem før de tegnes.
  for (const params of [{ fantasy: 100, unrestPct: 100 }, { fantasy: 100, places: 1, rings: 30, strokes: 4 }, { drag: 'hair', dragPct: 100, unrestPct: 100 }]) assert.equal(crossings(lines(draw(params))), 0, JSON.stringify(params));
});

test('pust og drag endrer formen, men ikke størrelsen på flatene', () => {
  const drops = [{ x: 90, y: 130, r: 40 }];
  const before = area(dropRing(drops, 0, { fine: 0.005 }));
  for (const flow of [breath({ noise: createNoise(8), size: 70, amount: 1, seed: 2 }), drags([{ a: [30, 130], b: [120, 130], wide: 15 }])]) {
    const ring = dropRing(drops, 0, { flow, fine: 0.005 });
    assert.ok(Math.abs(area(ring) / before - 1) < 0.03, `${area(ring)} ${before}`);
    assert.ok(length(ring) > 2 * Math.PI * 40 * 1.04);
  }
});

test('klippet ring holder seg på arket og har samme innside', () => {
  const ring = dropRing([{ x: 10, y: 20, r: 60 }], 0);
  const cut = cutRing(ring, b);
  assert.ok(cut.every(([x, y]) => x >= -1e-9 && y >= -1e-9 && x <= 190 && y <= 277));
  for (const [x, y] of [[5, 5], [40, 30], [100, 100], [10, 79]]) assert.equal(insideRings([cut], x, y), insideRings([ring], x, y));
  assert.equal(cutRing(dropRing([{ x: 500, y: 20, r: 60 }], 0), b), null);
});

test('stedene ligger på arket og fordelt', () => {
  const places = dropPlaces(b, 12, createRng(4));
  assert.ok(places.every((q) => q.x > 20 && q.x < 170 && q.y > 30 && q.y < 250));
  for (const p of places) for (const q of places) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 20);
});

test('alle utgangspunkt og ytterverdier tegner på arket, likt hver gang', () => {
  const g = getGenerator('suminagashi');
  const extreme = [{ places: 24, rings: 20, ringMm: 1, unrestPct: 100 }, { places: 1, rings: 1, strokes: 1 }, { drag: 'star', dragCount: 24, dragPct: 100 }, { petals: 16, petalPct: 95 }, { inkFill: 'concentric', colors: 3 }, { inkFill: 'parallel', partLayers: false, strokes: 8 }, { together: false, evenPct: 0, places: 8 }];
  for (const params of [...g.meta.starts.filter((s) => s.params.source !== 'motif').map((s) => s.params), ...extreme]) {
    const r = draw(params);
    const m = r.paper.boundsMm;
    assert.ok(lines(r).length, JSON.stringify(params));
    for (const pl of lines(r)) for (const [x, y] of pl) assert.ok(x > m.x - 0.1 && y > m.y - 0.1 && x < m.x + m.w + 0.1 && y < m.y + m.h + 0.1, JSON.stringify(params));
    if (params.inkFill && params.partLayers !== false) assert.ok(r.layers.filter((l) => l.name.startsWith('Fyll')).length === 3);
  }
  assert.deepEqual(draw({ drag: 'blow' }).layers, draw({ drag: 'blow' }).layers);
  assert.notDeepEqual(draw({ sumiVariation: 2 }).layers, draw({ sumiVariation: 3 }).layers);
});

test('fotoet i ringene: flere streker der det er mørkt, og svake ringer i lyset når det er valgt', () => {
  const [W, H] = [120, 170];
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) for (let c = 0; c < 3; c++) data[(y * W + x) * 4 + c] = 10;
  const start = getGenerator('suminagashi').meta.starts.find((s) => s.params.source === 'motif').params;
  const sides = (params) => {
    const r = draw({ ...start, ...params }, { id: 'halv', width: W, height: H, data });
    const mid = r.paper.boundsMm.x + r.paper.boundsMm.w / 2;
    const out = [0, 0];
    for (const pl of lines(r)) for (let i = 1; i < pl.length; i++) out[(pl[i][0] + pl[i - 1][0]) / 2 < mid ? 0 : 1] += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    return out;
  };
  const [dark, light] = sides({ palePct: 100 });
  assert.ok(dark > light * 2.5 && light > 1000, `${dark} ${light}`);
  const [dark0, light0] = sides({ palePct: 0 });
  assert.ok(light0 < dark0 * 0.05, `${dark0} ${light0}`);
  assert.equal(toneLines([[[0, 0], [10, 0]]], 2, 4, () => 0).length, 0);
});
