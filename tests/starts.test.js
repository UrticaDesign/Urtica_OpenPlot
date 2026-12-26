// «Kom i gang» i «Natur og kultur»: ett trykk gir et ferdig resultat, og «Alle innstillinger» bygger på «Enkel».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyStart } from '../core/starts.js';
import { isAdvanced } from '../core/uiLevel.js';
import { GROUPS } from '../generators/catalog.js';
import { PLACEMENT_PARAMS, defaultParams, getGenerator } from '../generators/index.js';

const nature = GROUPS.filter(([name]) => /^(Natur|Kultur|Håndverks)mønstre$/.test(name)).flatMap(([, ids]) => ids);
const placement = new Set(PLACEMENT_PARAMS.map((d) => d.key));

test('alle algoritmene i «Natur og kultur» har utgangspunkt med gyldige verdier', () => {
  assert.ok(nature.length >= 4);
  for (const id of nature) {
    const { meta } = getGenerator(id);
    assert.ok(meta.starts?.length >= 3 && meta.starts.length <= 7, id);
    assert.equal(new Set(meta.starts.map((s) => s.name)).size, meta.starts.length);
    for (const s of meta.starts)
      for (const [k, v] of Object.entries(s.params)) {
        const d = meta.params.find((q) => q.key === k);
        assert.ok(d, `${id}.${k} finnes ikke`);
        if (d.type === 'select') assert.ok(d.options.includes(v), `${id}.${k}=${v}`);
        if (d.type === 'range') assert.ok(v >= d.min && v <= d.max, `${id}.${k}=${v}`);
      }
  }
});

test('hovedvalgene i et utgangspunkt kan endres videre i «Enkel»', () => {
  for (const id of nature) {
    const { meta } = getGenerator(id);
    for (const s of meta.starts) {
      const keys = Object.keys(s.params);
      const simple = keys.filter((k) => !isAdvanced(meta.params.find((d) => d.key === k), id));
      assert.ok(!keys.length || simple.length, `${id}: ${s.name}`);
    }
  }
});

test('et utgangspunkt setter alt på nytt, men lar låste felt og plasseringen stå', () => {
  const g = getGenerator('wood');
  const messy = { ...defaultParams(g), age: 150, cracks: 5, designRotateDeg: 30, layerCount: 1 };
  const oak = { name: 'x', params: { species: 'oak' } };
  const a = applyStart(g.meta, messy, oak, new Set(['cracks']), placement);
  assert.equal(a.age, g.meta.presets.oak.age);
  assert.equal(a.cracks, 5);
  assert.equal(a.designRotateDeg, 30);
  assert.equal(a.layerCount, 1);
  assert.equal(messy.age, 150);
  assert.deepEqual(applyStart(g.meta, a, oak, new Set(['cracks']), placement), a);
});
