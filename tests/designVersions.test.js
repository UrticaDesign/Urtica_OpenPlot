import test from 'node:test';
import assert from 'node:assert/strict';
import { designFileName, designHash, peekVersion, registerVersion, listVersions, removeVersion, listDesigns, versionLabel } from '../core/designVersions.js';
import { buildFilename, DEFAULT_FILENAME_TEMPLATE, FILENAME_PRESETS } from '../core/svgExporter.js';

function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test('designnavn blir trygt filnavn og beholder store bokstaver', () => {
  assert.equal(designFileName('Fugl i skog'), 'Fugl-i-skog');
  assert.equal(designFileName('  Ærlig Ørret på Å  '), 'Aerlig-Orret-pa-A');
  assert.equal(designFileName('a/b:c*?'), 'a-b-c');
  assert.equal(versionLabel(3), 'v03');
  assert.equal(versionLabel(112), 'v112');
});

test('samme design får samme nummer, endret design neste nummer', () => {
  const st = memStore();
  const setupA = { generatorId: 'flowField', params: { a: 1 }, globals: { seed: 5, designName: 'X', fileNamePreset: 'standard' } };
  const hA = designHash(setupA);
  // Filnavn-innstillinger endrer ikke designet
  assert.equal(designHash({ ...setupA, globals: { ...setupA.globals, designName: 'Y', fileNamePreset: 'short' } }), hA);
  assert.deepEqual(peekVersion('Fugl i skog', hA, st), { v: 1, isNew: true });
  assert.equal(registerVersion('Fugl i skog', hA, { setup: { g: 'flowField' } }, st), 1);
  assert.equal(registerVersion('fugl i SKOG', hA, {}, st), 1, 'samme navn, annen skrivemåte');
  const hB = designHash({ ...setupA, params: { a: 2 } });
  assert.notEqual(hB, hA);
  assert.deepEqual(peekVersion('Fugl i skog', hB, st), { v: 2, isNew: true });
  assert.equal(registerVersion('Fugl i skog', hB, {}, st), 2);
  assert.equal(registerVersion('Fugl i skog', hB, {}, st), 2);
  // Nytt bilde gir ny versjon
  assert.notEqual(designHash(setupA, 'fisk.jpg:100x80:0:0'), hA);
  assert.equal(listVersions('Fugl i skog', st).length, 2);
  assert.deepEqual(listDesigns(st).map((d) => d.name), ['Fugl i skog']);
  removeVersion('Fugl i skog', 2, st);
  assert.deepEqual(listVersions('Fugl i skog', st).map((x) => x.v), [1]);
  // Etter sletting av siste versjon fortsetter tellingen fra den som er igjen
  assert.equal(registerVersion('Fugl i skog', hB, {}, st), 2);
});

test('filnavn med designnavn og versjon', () => {
  const base = { generatorId: 'flowField', format: 'A4', orientation: 'portrait', seed: 7, ext: 'svg', date: new Date(2026, 11, 25, 13, 5, 9), names: ['Flytfelt'] };
  assert.equal(buildFilename({ ...base, template: DEFAULT_FILENAME_TEMPLATE, designName: 'Fugl i skog', version: 1 }), 'Fugl-i-skog_flytfelt_v01.svg');
  assert.equal(buildFilename({ ...base, template: DEFAULT_FILENAME_TEMPLATE, designName: 'Fugl i skog', version: 0 }), 'Fugl-i-skog_flytfelt.svg');
  assert.equal(buildFilename({ ...base, template: FILENAME_PRESETS.short, designName: 'Fugl', version: 3 }), 'Fugl_flytfelt_seed7_v03.svg');
  assert.equal(buildFilename({ ...base, template: '{versjon}_{designnavn}', designName: 'Fugl', version: 3 }), 'v03_Fugl_flytfelt.svg');
  // Uten designnavn: som før
  assert.equal(buildFilename({ ...base, template: DEFAULT_FILENAME_TEMPLATE }), 'flytfelt_A4_seed7_2026-12-25_130509.svg');
});

test('et design som er hentet fram igjen, får sitt gamle nummer', () => {
  const st = memStore();
  registerVersion('A', 'h1', {}, st);
  registerVersion('A', 'h2', {}, st);
  assert.deepEqual(peekVersion('A', 'h1', st), { v: 1, isNew: false });
  assert.equal(registerVersion('A', 'h1', {}, st), 1);
  assert.equal(registerVersion('A', 'h3', {}, st), 3);
});
