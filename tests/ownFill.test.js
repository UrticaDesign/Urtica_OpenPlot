// Mønstre med eget fyll og «Fyll og skravering» er samme fyll (core/ownFill.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getGenerator, defaultParams } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { FILL_PATTERNS } from '../core/fillEngine.js';
import { OWN_FILLS, FILL_DEFAULTS, ownFillOf, ownFillOn, ownFillLinked, ownFillExtended, linkOwnFill, ownFillFromShared, ownFiller } from '../core/ownFill.js';

const W = 60, H = 80;
const data = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) data.set([...(Math.hypot((i % W) - 30, Math.floor(i / W) - 40) < 20 ? [40, 36, 30] : i % W < 20 ? [120, 108, 84] : [230, 207, 160]), 255], i * 4);
const inputs = { image: { id: 'own', data, width: W, height: H } };
const small = { truchet: { tileSizeMm: 20 }, schotter: { cols: 6, rows: 8 }, voronoi: { pointCount: 60 }, circlePacking: { maxCircles: 80 }, lowPoly: { pointCount: 80 }, wood: { fillArea: 'bands' } };
const DRAWN = Object.keys(OWN_FILLS).filter((id) => id !== 'figureGround' && id !== 'textFrame'); // de to trenger kart eller skrift
const setup = (id, more = {}) => {
  const p = { ...defaultParams(getGenerator(id)), ...(small[id] || {}), ...more };
  if (!ownFillOn(id, p)) Object.assign(p, ownFillOf(id, p).turnOn());
  const e = { generatorId: id, params: p };
  const g = { ...defaultGlobals(), seed: 3 };
  return { p, e, g, linked: { ...g, ...linkOwnFill([e], e, g) } };
};
const run = (id, p, g) => runPipeline({ generator: getGenerator(id), params: p, globals: g, inputs }).layers;
const lines = (layers) => layers.map((l) => [l.layerIndex, l.polylines]);
const ink = (layers) => layers.reduce((s, l) => s + l.polylines.reduce((t, pl) => t + pl.slice(1).reduce((u, q, i) => u + Math.hypot(q[0] - pl[i][0], q[1] - pl[i][1]), 0), 0), 0);

test('eget fyll: standardverdiene er de samme som i settings.js', () => {
  const g = defaultGlobals();
  for (const [k, v] of Object.entries(FILL_DEFAULTS)) assert.equal(v, g[k], k);
});

for (const id of DRAWN) test(`eget fyll i ${id}: tegningen er uendret til noe i «Fyll og skravering» endres`, () => {
  const { p, g, linked } = setup(id);
  assert.ok(ownFillLinked(linked) && !ownFillExtended(linked));
  const before = run(id, p, g);
  assert.deepEqual(lines(run(id, p, linked)), lines(before));
  const all = ink(before);
  const inset = run(id, p, { ...linked, fillInsetMm: 1 });
  assert.ok(ink(inset) < all * 0.995, 'luft mot kanten');
  assert.ok(inset.every((l) => !l.guide));
  const only = run(id, p, { ...linked, fillShow: 'fill' });
  assert.ok(ink(only) > 0 && ink(only) < all * 1.1, 'bare fyll');
  // Trekronen er bare ett felt
  if (!['spaceColonization', 'treeCrown', 'leafVeins', 'seedHeads'].includes(id)) assert.ok(ink(run(id, p, { ...linked, fillWhich: 'smallest', fillSharePct: 1 })) < all * 0.95, 'noen få felt');
  for (const l of inset) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(x > 19.9 && x < 190.1 && y > 19.9 && y < 277.1);
});

test('eget fyll: alle mønstrene kan velges begge steder', () => {
  for (const id of Object.keys(OWN_FILLS)) {
    const p = { ...defaultParams(getGenerator(id)), ...(id === 'textFrame' ? { fontStyle: 'uploaded' } : {}) };
    const s = ownFillOf(id, p);
    const defs = Object.fromEntries(getGenerator(id).meta.params.map((d) => [d.key, d]));
    assert.ok(defs[s.spacing], id);
    for (const k of Object.keys({ ...s.turnOn(), ...s.turnOff(), ...s.setAngle(10) })) assert.ok(defs[k], `${id}.${k}`);
    Object.assign(p, s.turnOn());
    assert.ok(s.on(p), id);
    for (const pattern of FILL_PATTERNS) {
      const change = s.setPattern(pattern);
      for (const [k, v] of Object.entries(change)) if (defs[k].type === 'select') assert.ok(defs[k].options.includes(v), `${id}: ${k}=${v}`);
      Object.assign(p, change);
      assert.equal(s.pattern(p), pattern, id);
      assert.ok(s.on(p), id);
    }
    Object.assign(p, s.setAngle(33));
    assert.equal(s.angle(p), 33, id);
    Object.assign(p, s.turnOff());
    assert.ok(!s.on(p), id);
  }
});

test('eget fyll: mønster, avstand og vinkel fra «Fyll og skravering» havner i mønsteret', () => {
  const { p, e, linked: g } = setup('schotter');
  const put = (key, value) => {
    const was = g[key];
    g[key] = value;
    const res = ownFillFromShared(key, value, was, g, [e], e);
    Object.assign(g, res.globals);
    Object.assign(p, res.params(e) || {});
    return was;
  };
  put('fillPattern', 'wavy');
  const was = put('fillSpacingMm', 2);
  put('fillAngleDeg', -20);
  assert.deepEqual([p.fillStyle, p.fillSpacingMm, p.fillAngleDeg], ['wavy', 2, -20]);
  // Mål som ikke er endret, følger avstanden
  Object.assign(g, linkOwnFill([e], e, { ...g, fillSpacingMm: was }), { fillSpacingMm: 2 });
  assert.equal(g.fillWaveLenMm, 8);
  assert.ok(!ownFillExtended(g));
  put('fillShow', 'design');
  assert.deepEqual([p.fillStyle, g.fillSource], ['none', 'faces']);
  put('fillShow', 'both');
  assert.ok(ownFillOn('schotter', p) && g.fillSource === 'own');
  put('fillSource', 'faces');
  assert.ok(!ownFillOn('schotter', p));
});

test('eget fyll: slås av og på fra mønsteret, og et annet valg får stå', () => {
  const { p, e, linked } = setup('voronoi');
  p.cellHatching = false;
  const off = { ...linked, fillInsetMm: 2, ...linkOwnFill([e], e, { ...linked, fillInsetMm: 2 }) };
  assert.deepEqual([off.fillShow, off.fillSource, off.fillInsetMm], ['design', 'faces', 0]);
  p.cellHatching = true;
  const faces = { ...off, fillShow: 'both' };
  assert.deepEqual(linkOwnFill([e], e, faces), {});
  assert.equal(linkOwnFill([e], e, faces, true).fillSource, 'own');
  assert.equal('fillInsetMm' in linkOwnFill([e], e, { ...faces, fillInsetMm: 1 }, 'keep'), false);
  // «Bare fyll» beholdes
  assert.equal({ ...faces, fillShow: 'fill', ...linkOwnFill([e], e, { ...faces, fillShow: 'fill' }, true) }.fillShow, 'fill');
});

test('eget fyll: mønstre i lagstabelen følger med når det aktive laget ikke har fyll', () => {
  const { p, e, g } = setup('truchet');
  const top = { generatorId: 'lissajous', params: {} };
  const linked = { ...g, ...linkOwnFill([e, top], top, g) };
  assert.ok(ownFillLinked(linked));
  assert.equal(linked.fillSpacingMm, p.fillSpacingMm);
  const res = ownFillFromShared('fillSpacingMm', 3, linked.fillSpacingMm, { ...linked, fillSpacingMm: 3 }, [e, top], top);
  assert.deepEqual(res.params(e), { fillSpacingMm: 3 });
  assert.equal(res.params(top), null);
  assert.deepEqual(linkOwnFill([{ ...e, enabled: false }, top], top, g), {});
});

test('eget fyll: følger design som er dreid, skalert og speilet', () => {
  for (const [g, more] of [[{}, { designRotateDeg: 25 }], [{}, { designScalePct: 60, designOffsetXPct: 10 }], [{}, { designScalePct: 140 }], [{ symMode: 'mirror-xy' }, {}]]) {
    const { p, linked } = setup('schotter', { fillFollows: 'all', fillSpacingVariation: 0, ...more });
    const a = ink(run('schotter', p, { ...linked, ...g }));
    const b = ink(run('schotter', p, { ...linked, ...g, fillInsetMm: 1e-6 })); // fylt av «Fyll og skravering», nesten uten endring
    assert.ok(Math.abs(a - b) < a * 0.04, `${JSON.stringify([g, more])}: ${a} / ${b}`);
  }
});

test('eget fyll: figurer foran dekker fyllet bak, og ekstra fyll i Mondrian røres ikke', () => {
  const { p, linked } = setup('schotter', { fillFollows: 'all', sizeProgression: 'grow' });
  const g = { ...linked, fillInsetMm: 0.2 };
  assert.ok(ink(run('schotter', p, g)) < ink(run('schotter', { ...p, overlap: 'through' }, g)) * 0.95);
  const m = setup('mondrian', { secondFill: 'dots', secondFillShare: 1 });
  const extra = (layers) => layers.find((l) => l.name === 'Ekstra fyll').polylines.length;
  assert.equal(extra(run('mondrian', m.p, { ...m.linked, fillShow: 'fill', fillWhich: 'alternate' })), extra(run('mondrian', m.p, m.linked)));
});

test('eget fyll: feltet sendes videre med laget det hører til', () => {
  const to = [];
  const ring = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const own = ownFiller({ collectOwnFill: true });
  own.fill({ to, layer: 2, name: 'Fyll', rings: [ring], pattern: 'dots', spacing: 2, angle: Math.PI / 2, draw: () => [[[1, 1], [2, 2]]] });
  assert.equal(to.length, 0);
  assert.deepEqual([own.guides[0].layerIndex, own.guides[0].own.angleDeg, own.guides[0].polylines[0].length], [2, 90, 5]);
  ownFiller({}).fill({ to, rings: [ring], draw: () => [[[1, 1], [2, 2]]] });
  assert.equal(to.length, 1);
});
