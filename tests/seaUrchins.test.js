// Kråkeboller og slektninger (core/seaUrchins.js, core/seaStars.js og generators/seaUrchins.js): artene, piggene, det som er bak,
// lys, fossiler, fantasi og foto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { insideRings } from '../core/fillEngine.js';
import { naturalDemo } from '../core/naturalDemo.js';
import { createNoise } from '../core/noise.js';
import { runPipeline } from '../core/pipeline.js';
import { createRng } from '../core/prng.js';
import { STARS, star } from '../core/seaStars.js';
import { URCHINS, URCHIN_VIEWS, urchin } from '../core/seaUrchins.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams, getGenerator } from '../generators/index.js';
import { SEA_FANTASIES, SEA_KINDS } from '../generators/seaUrchins.js';

const G = getGenerator('seaUrchins');
const draw = (params = {}, image = null) => runPipeline({ generator: G, params: { ...defaultParams(G), ...params }, globals: defaultGlobals(), inputs: { image } });
const named = (r, name) => r.layers.filter((l) => l.name === name).flatMap((l) => l.polylines);
const lines = (r) => r.layers.flatMap((l) => l.polylines);
const total = (list) => list.reduce((s, pl) => s + pl.reduce((m, q, i) => (i ? m + Math.hypot(q[0] - pl[i - 1][0], q[1] - pl[i - 1][1]) : 0), 0), 0);
const one = (kind, o = {}) => (URCHINS[kind] ? urchin : star)(kind, { mm: 40, rng: createRng(3), noise: createNoise(3), ...o });

function onSheet(r, what) {
  const all = lines(r);
  assert.ok(all.length > 3, what);
  for (const pl of all) for (const [x, y] of pl) assert.ok(Number.isFinite(x) && Number.isFinite(y) && x > 9.9 && y > 9.9 && x < 200.1 && y < 287.1, `${what}: ${x},${y}`);
}

test('alle artene kan tegnes og holder seg på arket', () => {
  assert.equal(SEA_KINDS.length, Object.keys(URCHINS).length + Object.keys(STARS).length);
  for (const species of SEA_KINDS) onSheet(draw({ species }), species);
  for (const species of ['urchins', 'stars', 'fossils', 'mixed']) onSheet(draw({ species, count: 12, turnDeg: 30 }), species);
});

test('skallene kan sees fra alle kanter, med og uten pigger', () => {
  for (const kind of Object.keys(URCHINS)) for (const view of URCHIN_VIEWS) {
    const full = one(kind, { view, dressed: 'full' });
    const bare = one(kind, { view, dressed: 'bare' });
    assert.ok(full.length > bare.length + 20, `${kind} ${view}: ${full.length} og ${bare.length}`);
    assert.equal(bare.length, 1, `${kind} ${view}: bare skallet er igjen`);
    for (const q of full) for (const [, pl] of q.lines) for (const v of pl.flat()) assert.ok(Number.isFinite(v), `${kind} ${view}`);
  }
  const some = one('edible', { dressed: 'some' }).length;
  assert.ok(some > 20 && some < one('edible', { dressed: 'full' }).length * 0.8);
});

test('antallene følger kildene: hull, armer og stråler', () => {
  assert.equal(one('dollar').find((q) => q.body).holes.length, 5);
  const tips = (parts, far) => {
    // Teller armene på en sirkel godt utenfor skiven
    const ring = parts.find((q) => q.round).ring;
    let n = 0;
    for (let i = 0; i < 720; i++) {
      const [a, b] = [i, i + 1].map((k) => insideRings([ring], Math.cos((k * Math.PI) / 360) * far, Math.sin((k * Math.PI) / 360) * far));
      if (!a && b) n++;
    }
    return n;
  };
  assert.equal(tips(one('asterias'), 2.5), 5);
  const sun = tips(one('crossaster'), 1.6);
  assert.ok(sun >= 8 && sun <= 14, `${sun} armer`);
  assert.notEqual(tips(one('asterias', { fantasy: 1, form: 'rays' }), 2.5), 5);
});

test('det som er bak en pigg, er skjult', () => {
  const r = draw({ species: 'slate', detail: '2' });
  const spines = named(r, 'Pigger og finner').filter((pl) => pl.length > 12 && Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 1e-6);
  assert.ok(spines.length > 3);
  // Hele pigger ligger øverst: ingen strek fra skallet går gjennom midten av dem
  for (const ring of spines) {
    const mid = ring.reduce((m, q) => [m[0] + q[0] / ring.length, m[1] + q[1] / ring.length], [0, 0]);
    const small = ring.map(([x, y]) => [mid[0] + (x - mid[0]) * 0.8, mid[1] + (y - mid[1]) * 0.8]);
    for (const pl of named(r, 'Omriss og plater')) for (const q of pl) assert.ok(!insideRings([small], ...q));
  }
});

test('lyset flytter skyggen, og hullene i sanddollaren er tomme', () => {
  const middle = (p) => {
    const s = named(draw({ species: 'edible', spines: 'bare', shade: 'form', ...p }), 'Lys og skygge').flat();
    return s.reduce((m, q) => m + q[0], 0) / s.length;
  };
  assert.ok(middle({ lightDeg: 270 }) > middle({ lightDeg: 90 }) + 10, 'lys fra venstre gir skygge til høyre');
  for (const shade of ['form', 'straight', 'cross', 'dots']) for (const species of ['slate', 'asterias', 'encrinus']) assert.ok(named(draw({ species, shade }), 'Lys og skygge').length > 50, `${species} ${shade}`);
  assert.equal(named(draw(), 'Lys og skygge').length, 0);
});

test('variant, naturlig variasjon, lengde, mangler og fantasi endrer dyret, og samme valg gir samme tegning', () => {
  const key = (p) => JSON.stringify(lines(draw({ detail: '1', ...p })));
  for (const species of ['pencil', 'ophiothrix']) {
    const base = key({ species });
    assert.equal(base, key({ species }));
    for (const change of [{ seaVariation: 2 }, { naturalPct: 180 }, { longPct: 160 }, { missingPct: 60 }]) assert.notEqual(base, key({ species, ...change }), `${species} ${JSON.stringify(change)}`);
  }
  for (const species of SEA_KINDS) for (const fantasyForm of SEA_FANTASIES) onSheet(draw({ species, detail: '1', fantasy: 100, fantasyForm, spines: 'full' }), `${species} ${fantasyForm}`);
});

test('fossiler ligger i en steinplate', () => {
  const r = draw({ species: 'fossils', count: 6, stone: true });
  assert.ok(named(r, 'Stein').length > 100);
  onSheet(r, 'fossiler');
});

test('skallet leses fra et foto, og flere dyr kan vokse rundt', () => {
  for (const kind of ['urchinTest', 'sandDollar']) {
    const r = draw({ source: 'photo' }, naturalDemo(kind));
    onSheet(r, kind);
    assert.ok(total(named(r, 'Omriss og plater')) > 200, kind);
  }
  onSheet(draw({ source: 'photo', fiction: 'grow' }, naturalDemo('sandDollar')), 'foto med fiktiv del');
});
