// Velgeren for algoritmer: alt skal kunne nås, og søket skal finne det
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GENERATORS } from '../generators/index.js';
import { THEMES, THEME_INFO } from '../generators/catalog.js';
import { t } from '../core/i18n.js';
import { buildAreas, searchAlgos, splitName, groupLabel, ICONS } from '../core/algoPicker.js';

const metas = GENERATORS.map((g) => g.meta);
const nb = (s) => s;
const ids = (q, tr = nb) => searchAlgos(metas, q, tr).map((m) => m.id);

test('hver algoritme står i nøyaktig ett område, og ingen havner i «Annet»', () => {
  const areas = buildAreas(metas);
  const all = areas.flatMap((a) => a.groups).flatMap((g) => g.items).map((m) => m.id);
  assert.deepEqual([...all].sort(), metas.map((m) => m.id).sort());
  assert.ok(!areas.some((a) => a.name === 'Annet'));
  assert.equal(areas.reduce((n, a) => n + a.count, 0), metas.length);
});

test('hvert område har en enkel forklaring på flisen', () => {
  assert.deepEqual(THEMES.map(([name]) => name).filter((name) => !THEME_INFO[name]), []);
});

test('en algoritme uten gruppe kan likevel nås', () => {
  const areas = buildAreas([...metas, { id: 'helt-ny', name: 'Helt ny' }]);
  assert.deepEqual(areas.at(-1).groups.flatMap((g) => g.items.map((m) => m.id)), ['helt-ny']);
});

test('hver algoritme har eksempelbilde i docs/guide/thumbs eller et symbol', () => {
  const missing = metas.map((m) => m.id).filter((id) => !ICONS[id] && !fs.existsSync(`docs/guide/thumbs/${id}.jpg`));
  assert.deepEqual(missing, [], 'kjør tools/build-guide-images.mjs thumbs');
});

test('søket finner navn, beskrivelse, gruppe og oversatte navn, med navnetreff først', () => {
  assert.equal(ids('keltisk')[0], 'celticKnot');
  assert.ok(ids('sjokart').includes('seaChart')); // uten ø
  assert.ok(ids('spiker').includes('stringArt')); // bare i beskrivelsen
  assert.ok(ids('optiske illusjoner').includes('moire')); // gruppen
  assert.equal(ids('jigsaw', (s) => t(s, 'en'))[0], 'jigsaw');
  assert.deepEqual(ids('finnesikke'), []);
  assert.deepEqual(ids('  '), []);
});

test('algoritmer søket peker direkte på, står først selv om teksten ikke passer', () => {
  assert.deepEqual(searchAlgos(metas, 'fugl_truch_v02', nb, new Set(['truchet'])).map((m) => m.id), ['truchet']);
});

test('navn med parentes deles i navn og tillegg', () => {
  assert.deepEqual(splitName('Harmonograf (pendeltegning)'), ['Harmonograf', 'pendeltegning']);
  assert.deepEqual(splitName('Labyrint'), ['Labyrint', '']);
});

test('gruppenavn mister forstavelsen inne i området', () => {
  assert.equal(groupLabel('Foto: konturer og skisser', nb), 'Konturer og skisser');
  assert.equal(groupLabel('Foto: konturer og skisser', (s) => t(s, 'en')), 'Contours and sketches');
  assert.equal(groupLabel('Ekte steder og stjernehimmel', nb), 'Ekte steder og stjernehimmel');
});
