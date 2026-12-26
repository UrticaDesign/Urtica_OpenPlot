// Alle artsvalg i «Natur og kultur» skal endre tegningen, også «alle slag» når det bare er én ting på arket fra før
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaper } from '../core/paper.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';

const paper = createPaper({ format: 'A4', orientation: 'portrait', marginMm: 15 });
for (const id of ['spiderWeb', 'leafVeins', 'seedHeads', 'bulbCut', 'cones', 'beetleTracks', 'lichen', 'shells', 'treeCrown', 'feathers', 'skeletons', 'seaUrchins'])
  test(`${id}: hvert valg gir sin egen tegning`, async () => {
    const gen = await import(`../generators/${id}.js`);
    const def = gen.meta.params.find((d) => d.options?.includes('mixed'));
    const base = Object.fromEntries(gen.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
    const seen = new Map();
    for (const v of def.options) {
      const params = { ...base, detail: '1', [def.key]: v };
      for (const [k, x] of Object.entries(def.onPick?.[v] ?? {})) params[k] = Math.max(params[k], x.min);
      const out = JSON.stringify(gen.generate({ params, rng: createRng(1), noise: createNoise(1), paper, boundsMm: paper.boundsMm, widthMm: paper.widthMm, heightMm: paper.heightMm }).map((l) => l.polylines));
      assert.ok(!seen.has(out), `${v} er lik ${seen.get(out)}`);
      seen.set(out, v);
    }
  });

test('det som er bak, skjules som standard, og kan vises igjen', async () => {
  const { visibleShare, widen } = await import('../core/overlap.js');
  const box = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
  assert.equal(visibleShare(box(0, 0, 10), []), 1);
  assert.ok(Math.abs(visibleShare(box(0, 0, 10), [{ ring: box(5, -5, 30) }]) - 0.5) < 0.01);
  assert.ok(Math.min(...widen(box(0, 0, 10), 1).flat()) < -0.6 && Math.min(...widen([...box(0, 0, 10)].reverse(), 1).flat()) < -0.6);
  const gen = await import('../generators/seedHeads.js');
  const base = Object.fromEntries(gen.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
  const pods = (more) => gen.generate({ params: { ...base, species: 'honesty', count: 9, ...more }, rng: createRng(1), noise: createNoise(1), paper, boundsMm: paper.boundsMm }).find((l) => l.name === 'Frø og kapsler').polylines;
  const whole = (list) => list.every((pl) => Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 0.01);
  assert.ok(whole(pods({})), 'ingen halve kapsler');
  assert.ok(!whole(pods({ overlap: 'hide' })));
  assert.ok(pods({ overlap: 'show' }).length > pods({}).length);
});

test('kongler: skjellene er ulike, slitasje tar bort skjell, og formene gir hver sin kongle', async () => {
  const { makeCone, CONES, CONE_FANTASIES, CONE_TIPS } = await import('../core/cones.js');
  const cone = (o) => makeCone({ species: 'pine', size: 150, level: 1, rng: createRng(3), ...o });
  assert.ok(cone({ worn: 1 }).scales.length < cone({}).scales.length);
  assert.ok(cone({ species: 'hemlock' }).scales.length <= 25, 'høyst 25 skjell hos hemlokk');
  const all = [...Object.keys(CONES).map((species) => ({ species })), ...CONE_FANTASIES.map((form) => ({ form, fantasy: 1, level: 2 })), ...CONE_TIPS.slice(1).map((tip) => ({ tip, natural: 0.3, level: 2 })), { bend: 1 }, { uneven: 1, open: 0.5 }, { open: 0.5 }, { fat: 0.7 }, { natural: 1 }].map((o) => JSON.stringify(cone(o).lines) + JSON.stringify(cone(o).detail));
  assert.equal(new Set(all).size, all.length);
});
