// Alle artsvalg i «Natur og kultur» skal endre tegningen, også «alle slag» når det bare er én ting på arket fra før
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaper } from '../core/paper.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';

const paper = createPaper({ format: 'A4', orientation: 'portrait', marginMm: 15 });
for (const id of ['spiderWeb', 'leafVeins', 'seedHeads', 'bulbCut', 'cones', 'beetleTracks', 'lichen', 'shells'])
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
