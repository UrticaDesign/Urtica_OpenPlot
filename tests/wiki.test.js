// Wikien (tools/build-wiki.mjs): samme sider på alle språk, og ingen døde lenker mellom sidene.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildWiki, WIKI } from '../tools/build-wiki.mjs';
import { outline, readGuide } from '../tools/build-guide.mjs';

const files = buildWiki();
const BASE = 'https://github.com/UrticaDesign/Urtica_OpenPlot/wiki/';

test('startsidene har samme oppbygning på alle språk', () => {
  const read = (l) => outline(fs.readFileSync(`docs/wiki/${l}.md`, 'utf8').replace(/blob\/main\/assets\/guide\/[\w-]+\.pdf/g, 'pdf'));
  for (const lang of Object.keys(WIKI)) assert.deepEqual(read(lang), read('nb'), lang);
});

test('hvert kapittel er en side på alle språk', () => {
  const chapters = readGuide('nb').match(/^## /gm).length;
  assert.equal(Object.keys(files).length, (chapters + 1) * Object.keys(WIKI).length + 2);
});

test('lenker og bilder i wikien finnes, og ingen koder står igjen', () => {
  const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').trim().replace(/\s/g, '-');
  for (const [name, text] of Object.entries(files)) {
    assert.doesNotMatch(text.replace(/```[\s\S]*?```|`[^`]*`/g, ''), /\[\[|\{\{|\{#/, name);
    for (const [, href] of text.matchAll(/\]\((https:[^)]+)\)/g)) {
      if (!href.startsWith(BASE)) continue;
      const [page, hash] = href.slice(BASE.length).split('#').map(decodeURIComponent);
      assert.ok(files[`${page}.md`], `${name}: ${page}`);
      if (hash) assert.ok([...files[`${page}.md`].matchAll(/^#+ (.*)$/gm)].some((m) => slug(m[1]) === hash), `${name}: ${page}#${hash}`);
    }
    for (const [, file] of text.matchAll(/(?:Urtica_OpenPlot\/main|(?:blob|raw)\/main)\/([\w./-]+)/g)) assert.ok(fs.existsSync(file), `${name}: ${file}`);
  }
});
