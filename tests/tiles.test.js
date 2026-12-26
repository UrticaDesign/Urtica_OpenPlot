// Fliser som passer sammen, og strektykkelse som varierer. Begge er av som standard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultParams, getGenerator } from '../generators/index.js';
import { defaultGlobals } from '../core/settings.js';
import { runPipeline } from '../core/pipeline.js';
import { aroundTile, tileNoise, tilePlan } from '../core/tiles.js';
import { createNoise } from '../core/noise.js';
import { length } from '../core/polyline.js';

const draw = (id, globals = {}, params = {}) => {
  const generator = getGenerator(id);
  // Slås linjene sammen, forsvinner endene i skjøten
  return runPipeline({ generator, params: { ...defaultParams(generator), ...params }, globals: { ...defaultGlobals(), enableLineJoining: false, enableDeduplication: false, simplifyToleranceMm: 0, ...globals } });
};

/** Hvor strekene krysser kanten av flisen: [venstre og høyre] eller [topp og bunn], målt langs kanten. */
function crossings(res, plan) {
  const { area } = plan;
  const at = { left: [], right: [], top: [], low: [] };
  for (const l of res.layers) if (!l.screenOnly) for (const pl of l.polylines) for (const [x, y] of [pl[0], pl.at(-1)]) {
    if (Math.abs(x - area.x) < 0.01) at.left.push(y - area.y);
    if (Math.abs(x - area.x - area.w) < 0.01) at.right.push(y - area.y);
    if (Math.abs(y - area.y) < 0.01) at.top.push(x - area.x);
    if (Math.abs(y - area.y - area.h) < 0.01) at.low.push(x - area.x);
  }
  return at;
}
const match = (p, q) => p.filter((v) => q.some((w) => Math.abs(v - w) < 0.08)).length / Math.max(1, p.length);

const AREA = (res) => res.paper.boundsMm;

test('leire, granitt og rullestein fortsetter på motsatt side av flisen', () => {
  for (const [id, params] of [['cracks', {}], ['cracks', { crackMm: 0 }], ['cracks', { cycles: 8, roughPct: 100 }], ['stone', { kind: 'granite' }], ['stone', { kind: 'pebbles' }]]) {
    const generator = getGenerator(id);
    assert.ok(generator.meta.tiles({ ...defaultParams(generator), ...params }), id);
    const g = { tileMode: 'auto', tileAcross: 1, tileShape: 'square' };
    const res = draw(id, g, params);
    const at = crossings(res, tilePlan(AREA(res), g, true));
    const name = `${id} ${JSON.stringify(params)}`;
    assert.ok(at.left.length > 2 && at.top.length > 2, `${name} ${at.left.length} ${at.top.length} ${JSON.stringify(res.paper.boundsMm)} ${JSON.stringify(tilePlan(AREA(res), g, true).area)}`);
    for (const [p, q] of [['left', 'right'], ['top', 'low']]) assert.ok(match(at[p], at[q]) > 0.97 && match(at[q], at[p]) > 0.97, `${name} ${p} ${match(at[p], at[q])} ${match(at[q], at[p])}`);
  }
});

test('alle andre mønstre speiles, så kantene møtes', () => {
  for (const id of ['water', 'cobbles', 'schotter', 'truchet', 'wood']) {
    const g = { tileMode: 'auto', tileAcross: 1, tileShape: 'square' };
    const res = draw(id, g);
    const plan = tilePlan(AREA(res), g, false);
    const [cx, cy] = [plan.area.x + plan.area.w / 2, plan.area.y + plan.area.h / 2];
    const [w, h] = [(f) => f, (f) => f];
    const sum = (test) => res.layers.filter((l) => !l.screenOnly).flatMap((l) => l.polylines).filter((pl) => pl.every(test)).reduce((s, pl) => s + length(pl), 0);
    const [left, right] = [sum(([x]) => w(x) <= cx + 0.001), sum(([x]) => w(x) >= cx - 0.001)];
    const [top, low] = [sum(([, y]) => h(y) <= cy + 0.001), sum(([, y]) => h(y) >= cy - 0.001)];
    assert.ok(left > 10 && Math.abs(left - right) < 0.02 * left + 1 && Math.abs(top - low) < 0.02 * top + 1, `${id} ${left} ${right} ${top} ${low}`);
  }
});

test('flisene fyller tegneområdet og holder seg innenfor', () => {
  for (const tileShape of ['square', 'area']) for (const tileAcross of [1, 3]) {
    const b = { x: 10, y: 20, w: 190, h: 257 };
    const plan = tilePlan(b, { tileMode: 'auto', tileShape, tileAcross }, true);
    assert.ok(plan.area.x >= b.x - 1e-9 && plan.area.y >= b.y - 1e-9 && plan.area.w <= b.w + 1e-9 && plan.area.h <= b.h + 1e-9);
    if (tileShape === 'square') assert.ok(Math.abs(plan.tile.w - plan.tile.h) < 1e-9);
    const res = draw('stone', { tileMode: 'auto', tileShape, tileAcross }, { kind: 'pebbles' });
    const area = tilePlan(AREA(res), { tileMode: 'auto', tileShape, tileAcross }, true).area;
    for (const l of res.layers) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > area.x - 0.01 && y > area.y - 0.01 && x < area.x + area.w + 0.01 && y < area.y + area.h + 0.01);
    assert.ok(res.layers.find((l) => l.name.startsWith('Kanten på flisene')).screenOnly);
  }
  assert.equal(tilePlan({ x: 0, y: 0, w: 1, h: 1 }, { tileMode: 'none' }), null);
});

test('støyen er lik på begge sider av skjøten', () => {
  const b = { x: 5, y: 7, w: 80, h: 60 };
  const n = tileNoise(createNoise(4), b);
  for (let k = 0; k < 20; k++) {
    assert.ok(Math.abs(n.at(5, 7 + k * 3, 9) - n.at(85, 7 + k * 3, 9)) < 1e-9);
    assert.ok(Math.abs(n.at(5 + k * 4, 6.999, 9) - n.at(5 + k * 4, 7.001, 9)) < 0.01);
  }
  assert.equal(aroundTile([[6, 8]], b).length, 9);
});

test('tykke hovedlinjer og tynne småstreker, og en strek som er tegnet for hånd', () => {
  const len = (res, name) => res.layers.filter((l) => l.name === name).flatMap((l) => l.polylines).reduce((s, pl) => s + length(pl), 0);
  const plain = draw('leafVeins');
  const long = draw('leafVeins', { fxThickMm: 1.2, fxThickShape: 'long' });
  const even = draw('leafVeins', { fxThickMm: 1.2, fxThickShape: 'even' });
  assert.ok(len(long, 'Omriss og hovednerver') > len(plain, 'Omriss og hovednerver') * 2);
  assert.ok(len(long, 'Fint nett') < len(even, 'Fint nett') * 0.6);
  const hand = draw('spiderWeb', { fxThickMm: 1, fxThickShape: 'hand' });
  assert.ok(hand.layers.every((l) => l.polylines.every((pl) => pl.every((q) => q.every(Number.isFinite)))));
});
