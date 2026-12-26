import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, defaultParams } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';

for (const gen of GENERATORS.filter((g) => !(typeof g.meta.usesImage === 'function' ? g.meta.usesImage(defaultParams(g)) : g.meta.usesImage) && !g.meta.usesMap && !g.meta.usesAudio)) {
  test(`${gen.meta.id}: deterministisk, innenfor marg, standardverdier gyldige`, () => {
    for (const def of gen.meta.params) {
      if (def.type === 'range') assert.ok(def.default >= def.min && def.default <= def.max, def.key);
      if (def.type === 'select') assert.ok(def.options.includes(def.default), def.key);
    }
    const globals = { ...defaultGlobals(), seed: 1234 };
    const params = defaultParams(gen);
    const a = runPipeline({ generator: gen, params, globals });
    const b = runPipeline({ generator: gen, params, globals });
    assert.deepEqual(a.layers, b.layers);
    assert.ok(a.stats.total.polylines > 0, 'genererer linjer');
    const { x, y, w, h } = a.paper.boundsMm;
    for (const l of a.layers)
      for (const pl of l.polylines)
        for (const [px, py] of pl) {
          assert.ok(Number.isFinite(px) && Number.isFinite(py));
          assert.ok(px >= x - 1e-6 && px <= x + w + 1e-6 && py >= y - 1e-6 && py <= y + h + 1e-6);
        }
    // Faste motiver (stjernekart, testark) er like for alle seeds
    const seedless = typeof gen.meta.seedless === 'function' ? gen.meta.seedless(params) : gen.meta.seedless;
    if (!seedless) {
      const c = runPipeline({ generator: gen, params, globals: { ...globals, seed: 1235 } });
      assert.notDeepEqual(a.layers, c.layers);
    }
  });

  test(`${gen.meta.id}: tåler alle select-verdier, flere lag og A3 liggende`, () => {
    const globals = { ...defaultGlobals(), seed: 7, layerCount: 3, paperFormat: 'A3', orientation: 'landscape' };
    for (const def of gen.meta.params.filter((d) => d.type === 'select')) {
      for (const opt of def.options) {
        const params = { ...defaultParams(gen), [def.key]: opt };
        const r = runPipeline({ generator: gen, params, globals });
        assert.ok(r.layers.every((l) => l.layerIndex >= 0 && l.layerIndex < (gen.meta.maxLayers ?? 6)), `${def.key}=${opt}`);
      }
    }
  });
}
