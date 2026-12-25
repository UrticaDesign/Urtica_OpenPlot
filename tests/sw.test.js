// Den installerbare nett-appen: sw.js må lages på nytt (node tools/build-sw.mjs) når koden endres,
// ellers får installerte apper ikke den nye versjonen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

test('sw.js er laget fra dagens filer', () => {
  const out = execFileSync(process.execPath, ['tools/build-sw.mjs', '--check'], { encoding: 'utf8' });
  assert.match(out, /oppdatert/);
});

test('manifestet har navn, start og ikoner i 192 og 512 px', () => {
  const m = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
  assert.equal(m.name, 'Urtica OpenPlot');
  assert.equal(m.display, 'standalone');
  for (const size of ['192x192', '512x512']) {
    const icon = m.icons.find((i) => i.sizes === size);
    assert.ok(icon, size);
    assert.ok(fs.existsSync(icon.src), icon.src);
  }
});

test('alle filene i sw.js finnes', () => {
  const s = fs.readFileSync('sw.js', 'utf8');
  const files = JSON.parse(s.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
  const guides = JSON.parse(s.match(/const GUIDES = (\[[\s\S]*?\]);/)[1]);
  assert.ok(guides.length >= 3);
  for (const f of [...files, ...guides]) if (f !== './') assert.ok(fs.existsSync(f), f);
});
