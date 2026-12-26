// Delmodulen skal alltid kunne finnes igjen fra filnavnet alene (Urtica 26. des.).
import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, defaultParams } from '../generators/index.js';
import { moduleNames, findModules, variantLabel, variantSlug, shortenSlug, slugify, FULL_MAX, SHORT_MAX } from '../core/moduleName.js';
import { buildFilename, FILENAME_PRESETS, DEFAULT_FILENAME_TEMPLATE } from '../core/svgExporter.js';
import { LANGS, t } from '../core/i18n.js';

const byLang = LANGS.map((l) => moduleNames(GENERATORS.map((g) => ({ id: g.meta.id, name: t(g.meta.name, l) }))));
const date = new Date(2026, 11, 26, 8, 5, 9);
const base = { format: 'A4', orientation: 'portrait', seed: 48291, date };
const LONG = 'Et veldig langt navn på en tegning som skal henge i gangen';

test('hver delmodul har et eget navn og en egen kortform på hvert språk', () => {
  byLang.forEach((names, i) => {
    assert.equal(names.size, GENERATORS.length);
    for (const key of ['full', 'short']) assert.equal(new Set([...names.values()].map((n) => n[key])).size, GENERATORS.length, `${LANGS[i]}: like ${key}`);
    for (const [id, n] of names) assert.match(`${n.full} ${n.short}`, /^[a-z0-9]+(-[a-z0-9]+)* [a-z0-9]+(-[a-z0-9]+)*$/, id);
  });
});

test('delmodulen finnes igjen fra filnavnet, med alle maler, på alle språk og med langt designnavn', () => {
  for (const names of byLang) {
    for (const g of GENERATORS) {
      const id = g.meta.id;
      const style = variantSlug(g.meta, defaultParams(g));
      for (const template of [...Object.values(FILENAME_PRESETS), '{dato}', '{designnavn}', 'min egen tegning {seed}', `${'svært lang fast tekst '.repeat(12)}{algoritme}`]) {
        for (const designName of ['', LONG]) {
          const file = buildFilename({ ...base, generatorId: id, names: [names.get(id)], style, template, designName, version: designName ? 3 : 0, setupName: LONG, title: LONG, pen: 'Kulepenn', paperType: 'Akvarellpapir', layers: 4 });
          assert.ok(findModules(file, byLang).has(id), `${id}: ${file}`);
          assert.ok(file.length <= 185, file);
          if (designName && template !== '{designnavn}') assert.match(file, /v03/);
        }
      }
    }
  }
});

test('alt annet kortes før delmodulen, og versjonen blir stående', () => {
  const names = [byLang[0].get('celticKnot')];
  const full = { ...base, generatorId: 'celticKnot', names, style: 'Enkel flette' };
  assert.equal(buildFilename({ ...full, template: DEFAULT_FILENAME_TEMPLATE, designName: 'Fugl i skog', version: 1 }), 'Fugl-i-skog_keltiske-knuter-og-flettverk_enkel-flette_v01.svg');
  const long = buildFilename({ ...full, template: FILENAME_PRESETS.plotting, designName: LONG, version: 12, pen: 'Kulepenn', paperType: 'Akvarellpapir', layers: 4 });
  assert.ok(long.length <= 94, long);
  assert.match(long, /_keltiske-knuter-og-flettverk_.*_v12\.svg$/);
});

test('flere delmoduler: alle er med, samme delmodul nevnes én gang', () => {
  const pick = (ids) => ids.map((id) => byLang[0].get(id));
  const few = ['colorLayer', 'colorLayer', 'colorLayer', 'preciseLines'];
  const file = buildFilename({ ...base, generatorId: few[0], names: pick(few), template: DEFAULT_FILENAME_TEMPLATE });
  assert.match(file, /^fargelag\+presis-strektegning-av-foto_/);
  const six = ['colorLayer', 'preciseLines', 'celticKnot', 'topoContours', 'textFrame', 'starMap'];
  const long = buildFilename({ ...base, generatorId: six[0], names: pick(six), template: DEFAULT_FILENAME_TEMPLATE, designName: LONG, version: 2 });
  assert.deepEqual([...findModules(long, byLang)].sort(), [...six].sort(), long);
});

test('eldre filnavn, kopier og den tekniske id-en finnes også', () => {
  assert.deepEqual([...findModules('keltiske-knuter-og-flettverk_A4_seed7_2026-12-17_100503 (1).svg', byLang)], ['celticKnot']);
  assert.deepEqual([...findModules('joyPlot_A4_portrait_seed48291.svg', byLang)], ['joyPlot']);
  assert.equal(findModules('fugl', byLang).size, 0);
  assert.equal(findModules('', byLang).size, 0);
});

test('arten eller typen: skjulte og egne valg utelates, og stedet for et stjernekart er aldri med', () => {
  const gen = (id) => GENERATORS.find((g) => g.meta.id === id).meta;
  assert.equal(variantLabel(gen('starMap'), { place: 'oslo' }), '');
  assert.equal(variantLabel(gen('celticKnot'), { style: 'custom' }), '');
  assert.equal(variantLabel(gen('celticKnot'), { style: 'plait' }), 'Enkel flette');
  // Slik versjon 2.0 er bygget: arten, eller «foto» når arten er skjult
  const leaf = { id: 'x', params: [
    { key: 'source', options: ['species', 'photo'], labels: { photo: 'Fra foto' }, default: 'species' },
    { key: 'species', options: ['birch'], labels: { birch: 'Bjørk' }, default: 'birch', showIf: { source: 'species' } },
  ] };
  assert.equal(variantLabel(leaf, { source: 'species', species: 'birch' }), 'Bjørk');
  assert.equal(variantLabel(leaf, { source: 'photo', species: 'birch' }), 'Fra foto');
  assert.equal(variantLabel({ ...leaf, fileVariant: false }, {}), '');
});

test('hvert valg av art eller type gir sitt eget ord i filnavnet, på alle språk', () => {
  for (const l of LANGS) {
    for (const { meta } of GENERATORS) {
      const label = variantLabel(meta, {});
      const def = label && meta.params.find((d) => Object.values(d.labels || {}).includes(label));
      if (!def) continue;
      const slugs = def.options.map((v) => variantSlug(meta, { [def.key]: v }, (s) => t(s, l))).filter(Boolean);
      assert.equal(new Set(slugs).size, slugs.length, `${l} ${meta.id}: ${slugs}`);
    }
  }
});

test('forkorting skjer ved ordgrensen og ender ikke på et småord', () => {
  assert.equal(shortenSlug('kart-fra-bilde', 9), 'kart');
  assert.equal(shortenSlug('sprekker-i-leire-og-is', 20), 'sprekker-i-leire');
  assert.equal(slugify('Ærlig Ørret (på Å)'), 'aerlig-orret');
  assert.ok(SHORT_MAX < FULL_MAX);
});
