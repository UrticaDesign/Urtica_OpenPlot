// Brukerveiledningen (docs/guide): samme innhold på alle språk, og navn som finnes i programmet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GUIDES, readGuide, outline, resolveGuide } from '../tools/build-guide.mjs';
import { GROUPS } from '../generators/catalog.js';

const langs = Object.keys(GUIDES);

test('veiledningen har samme oppbygning, knappenavn og lenker på alle språk', () => {
  const nb = outline(readGuide('nb'));
  for (const lang of langs) assert.deepEqual(outline(readGuide(lang)), nb, lang);
});

test('alle navn i veiledningen finnes i programmet', () => {
  for (const lang of langs) {
    const md = resolveGuide(lang);
    assert.doesNotMatch(md.replace(/`[^`]*`/g, ''), /\[\[|\{\{(?!shot|thumb)/, lang);
  }
});

test('interne lenker i veiledningen peker på et kapittel', () => {
  const src = readGuide('nb');
  const ids = new Set([...src.matchAll(/\{#([\w-]+)\}/g)].map((m) => m[1]));
  for (const [, id] of src.matchAll(/\]\(#([\w-]+)\)/g)) assert.ok(ids.has(id), id);
});

test('algoritmene har eksempelbilde, og veiledningen finnes som PDF', () => {
  // Disse tre tegner ingenting uten egne kartdata
  const none = ['streetMap', 'figureGround', 'gpxTrack'];
  for (const id of GROUPS.flatMap((g) => g[1])) if (!none.includes(id)) assert.ok(fs.existsSync(`docs/guide/thumbs/${id}.jpg`), `mangler ${id}: node tools/build-guide-images.mjs thumbs`);
  for (const lang of ['nb', 'da', 'en']) assert.ok(fs.existsSync(`assets/guide/${GUIDES[lang].file}`), lang);
});
