// Fjær (core/feathers.js og generators/feathers.js): oppbygningen, artene, overlapp, foto og fantasi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEATHERS, FEATHER_FANTASIES, FEATHER_KINDS, feather } from '../core/feathers.js';
import { insideRings } from '../core/fillEngine.js';
import { naturalDemo } from '../core/naturalDemo.js';
import { createNoise } from '../core/noise.js';
import { runPipeline } from '../core/pipeline.js';
import { createRng } from '../core/prng.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const G = getGenerator('feathers');
const draw = (params = {}, image = null) => runPipeline({ generator: G, params: { ...defaultParams(G), ...params }, globals: defaultGlobals(), inputs: { image } });
const named = (r, name) => r.layers.filter((l) => l.name === name).flatMap((l) => l.polylines);
const lines = (r) => r.layers.flatMap((l) => l.polylines);
const one = (kind, o = {}) => feather(kind, { size: 200, rng: createRng(3), noise: createNoise(3), ...o });

function onSheet(r, what) {
  const all = lines(r);
  assert.ok(all.length > 2, what);
  for (const pl of all) for (const [x, y] of pl) assert.ok(Number.isFinite(x) && Number.isFinite(y) && x > 9.9 && y > 9.9 && x < 200.1 && y < 287.1, `${what}: ${x},${y}`);
}

test('hver fjær har posen nederst, spissen øverst og stråler på begge sider', () => {
  for (const kind of FEATHER_KINDS) {
    const f = one(kind);
    assert.ok(f.box[3] < 6 && f.box[1] < -190 && f.box[1] > -225, `${kind}: ${f.box}`);
    assert.ok(f.box[0] < -4 && f.box[2] > 4, kind);
    for (const key of ['main', 'barbs', 'dark', 'gleam', 'down']) for (const pl of f[key]) for (const q of pl) assert.ok(q.every(Number.isFinite), `${kind} ${key}`);
  }
});

test('forkanten av en svingfjær er smalest, og halefjæren til Caudipteryx er symmetrisk', () => {
  for (const kind of ['magpie', 'buzzard', 'eagleowl', 'microraptor']) assert.ok(FEATHERS[kind].vane[0] < FEATHERS[kind].vane[1] * 0.6, kind);
  assert.equal(...FEATHERS.caudipteryx.vane);
  // Kilden: forkanten hos dagens fugler har stråler under 24 grader, og hubroen 33
  for (const kind of ['magpie', 'buzzard']) assert.ok(FEATHERS[kind].angle[0] < 24, kind);
  assert.equal(FEATHERS.eagleowl.angle[0], 33);
  assert.ok(FEATHERS.microraptor.angle[1] < 24);
});

test('strålene holder seg innenfor omrisset, og mørke felt er tettere enn lyse', () => {
  const f = one('buzzard');
  let [all, out] = [0, 0];
  for (const pl of [...f.barbs, ...f.dark]) for (const q of pl.slice(1, -1)) { all++; if (!insideRings([f.ring], ...q)) out++; }
  assert.ok(out / all < 0.02, `${out} av ${all}`);
  assert.ok(f.dark.length > f.barbs.length);
  assert.ok(one('buzzard', { dense: 5 }).dark.length > f.dark.length);
});

test('detaljnivået gir flere streker uten å endre formen på fjæren', () => {
  for (const kind of ['jay', 'ostrich']) {
    const counts = [1, 2, 3, 4].map((level) => {
      const f = one(kind, { level, natural: 1, worn: 0.5 });
      return f.barbs.length + f.dark.length + f.gleam.length + f.down.length;
    });
    assert.ok(counts.every((n, i) => !i || n > counts[i - 1]), `${kind}: ${counts}`);
    assert.deepEqual(one(kind, { level: 3, natural: 1 }).main[0], one(kind, { level: 4, natural: 1 }).main[0]);
  }
});

test('alle arter, plasseringer og fantasier holder seg på arket', () => {
  for (const species of [...FEATHER_KINDS, 'mixed']) {
    onSheet(draw({ species, detail: '1' }), species);
    onSheet(draw({ species, detail: '4', wornPct: 100, naturalPct: 200, bendDeg: 60, turnDeg: 40 }), `${species} slitt`);
  }
  for (const arrange of ['rows', 'fan', 'wreath', 'fallen']) onSheet(draw({ species: 'mixed', count: 14, arrange, spreadDeg: 320, overlapPct: 100, detail: '2' }), arrange);
  for (const fantasyForm of FEATHER_FANTASIES) {
    const r = draw({ species: 'tawnyowl', fantasy: 100, fantasyForm });
    onSheet(r, fantasyForm);
    assert.notDeepEqual(lines(r), lines(draw({ species: 'tawnyowl' })), fantasyForm);
  }
});

test('fjær som ligger under andre, er skjult der de overlapper', () => {
  const full = (n) => named(draw({ species: 'caudipteryx', count: n, arrange: 'fan', spreadDeg: 30, detail: '1' }), 'Skaft og omriss');
  const cut = full(9);
  assert.ok(cut.length >= 9);
  // Bare den øverste er hel: to lukkede linjer (omriss og skaft). De andre har åpne ender.
  const closed = cut.filter((pl) => Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 0.01);
  assert.ok(closed.length < 9, `${closed.length} av ${cut.length}`);
});

test('ulike arter på samme ark får egne farger, og ett lag når det er valgt', () => {
  const many = draw({ species: 'mixed', count: 16 });
  for (const name of ['Blå felt', 'Grønne felt', 'Gule og brune felt', 'Grå felt']) assert.ok(named(many, name).length > 5, name);
  const few = draw({ species: 'mixed', count: 16, manyColors: false });
  assert.ok(named(few, 'Fargefelt').length > 20 && !named(few, 'Blå felt').length);
});

test('foto: fjæren leses, fyll og fiktiv del virker, og et tomt bilde gir ingen feil', () => {
  for (const kind of ['owlFeather', 'peacockFeather']) {
    const d = naturalDemo(kind, 420, 420);
    for (const fiction of ['none', 'grow', 'split']) {
      const r = draw({ source: 'photo', fiction, featherFill: 'parallel', count: 6 }, d);
      onSheet(r, `${kind} ${fiction}`);
      if (fiction !== 'none') assert.ok(named(r, 'Fiktiv del').length > 5, `${kind} ${fiction}`);
      if (fiction !== 'split') assert.ok(named(r, 'Fyll').length > 5, `${kind} ${fiction}`);
    }
  }
  const blank = { id: 'x', width: 60, height: 60, data: new Uint8ClampedArray(14400).fill(120) };
  assert.ok(draw({ source: 'photo' }, blank).layers);
});

test('lyset kan flyttes, og er av fra start', () => {
  assert.equal(named(draw(), 'Lys og skygge').length, 0);
  const middle = (p) => {
    const s = named(draw({ shade: 'form', ...p }), 'Lys og skygge').flat();
    return s.reduce((m, q) => m + q[0], 0) / s.length;
  };
  assert.ok(middle({ lightDeg: 270 }) > middle({ lightDeg: 90 }) + 5, 'lys fra venstre gir skygge til høyre');
});
