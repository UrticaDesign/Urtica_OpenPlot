// Sikkerhet: det som kommer fra lenker og filer, skal aldri kunne kjøre kode i programmet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decodeCode, encodeCode, MAX_UNPACKED_BYTES } from '../core/shareCode.js';
import { isHexColor, safeColors } from '../core/safePreset.js';
import { clearOwnKeys, isOwnKey } from '../core/localData.js';
import { withCsp } from '../tools/csp.mjs';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const sources = ['sketch.js', ...['core', 'generators'].flatMap((d) => fs.readdirSync(new URL(`../${d}`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`))];

test('HTML settes bare inn som faste tekster, aldri med verdier', () => {
  for (const f of sources) {
    const code = read(f);
    for (const m of code.matchAll(/\.(?:innerHTML|outerHTML)\s*\+?=\s*(.{0,40})/g)) {
      assert.match(m[1].trim() || "'", /^'/, `${f}: ${m[0]}`);
    }
    for (const m of code.matchAll(/\.(?:innerHTML|outerHTML)\s*\+?=\s*'[^'\n]*'\s*(.)/g)) assert.equal(m[1], ';', `${f}: ${m[0].slice(0, 60)}`);
    assert.doesNotMatch(code, /insertAdjacentHTML|document\.write|createContextualFragment|new Function\(|\beval\(/, f);
  }
});

test('farger i et oppsett må være fargekoder', () => {
  assert.ok(isHexColor('#a1b2c3') && isHexColor('#ABC'));
  for (const bad of ['red', '#12', '#ff0000">', 'url(x)', null, 3, {}]) assert.equal(isHexColor(bad), false);
  assert.deepEqual(safeColors({ a: '"><b>', b: '#00ff00', c: 'fri tekst' }, { a: '#112233', b: '#000000', c: '' }), { a: '#112233', b: '#00ff00', c: 'fri tekst' });
});

test('en innstillingskode kan ikke pakkes ut til mer enn grensen', async () => {
  const ok = { g: 'schotter', p: { cols: 9 }, G: {} };
  assert.deepEqual(await decodeCode(await encodeCode(ok)), ok);
  const big = zlib.deflateRawSync(Buffer.from(JSON.stringify({ g: 'schotter', x: 'a'.repeat(MAX_UNPACKED_BYTES + 10) })));
  await assert.rejects(decodeCode('PPG1-z' + big.toString('base64url')), /for stor/);
  await assert.rejects(decodeCode('PPG1-j' + 'A'.repeat(400_000)), /for stor/);
});

test('«Glem alt» sletter alle nøklene programmet bruker, og ingen andre', () => {
  for (const f of [...sources, 'index.html']) {
    for (const m of read(f).matchAll(/(?:local|session)Storage\.setItem\(\s*(?:'([^']+)'|([A-Z_]+))/g)) {
      const key = m[1] ?? new RegExp(`const ${m[2]} = '([^']+)'`).exec(read(f))?.[1];
      assert.ok(key && isOwnKey(key), `${f}: ${m[0]} → ${key}`);
    }
  }
  const map = new Map([['urtica-openplot:drafts:v1', 1], ['penplotter-lang', 1], ['annen-app', 1], ['urtica-openplot:hand:v1', 1]]);
  const storage = { get length() { return map.size; }, key: (i) => [...map.keys()][i] ?? null, removeItem: (k) => map.delete(k) };
  assert.equal(clearOwnKeys(storage), 3);
  assert.deepEqual([...map.keys()], ['annen-app']);
});

test('innholdsregelen i index.html og offline-filen passer til skriptene, og ingenting hentes fra andre', () => {
  const web = read('index.html');
  assert.equal(web, withCsp(web), 'kjør: node tools/csp.mjs');
  assert.doesNotMatch(web, /<script[^>]+src="https?:/);
  assert.doesNotMatch(web, /\son[a-z]+="/);
  const off = read('offline/urtica-openplot.html');
  assert.ok(off === withCsp(off, { offline: true }), 'bygg offline-filen på nytt');
});
