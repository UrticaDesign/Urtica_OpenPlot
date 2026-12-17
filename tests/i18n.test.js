import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t, setLang, formatDate } from '../core/i18n.js';
import { KEYS } from '../i18n/keys.js';
import { DA } from '../i18n/da.js';
import { EN } from '../i18n/en.js';

test('alle tekster har dansk og engelsk oversettelse med like mange tall', () => {
  assert.equal(DA.length, KEYS.length);
  assert.equal(EN.length, KEYS.length);
  KEYS.forEach((k, i) => {
    const n = (k.match(/#/g) || []).length;
    assert.ok(DA[i] && EN[i], `mangler: ${k}`);
    assert.equal((DA[i].match(/#/g) || []).length, n, `dansk #: ${k}`);
    assert.equal((EN[i].match(/#/g) || []).length, n, `engelsk #: ${k}`);
  });
});

test('tall settes inn igjen, og sammensatte etiketter oversettes del for del', () => {
  setLang('en');
  assert.equal(t('Antall lag'), 'Number of layers');
  assert.equal(t('Penn 3 · Lag 2'), 'Pen 3 · Layer 2');
  assert.equal(t('ukjent'), 'ukjent');
  setLang('nb');
  assert.equal(t('Antall lag'), 'Antall lag');
});

test('dato i signaturen følger språket', () => {
  const d = new Date(2026, 11, 17);
  assert.equal(formatDate(d, 'auto', 'nb'), '17.12.2026');
  assert.equal(formatDate(d, 'auto', 'en'), '17 December 2026');
  assert.equal(formatDate(d, 'long', 'da'), '17. december 2026');
  assert.equal(formatDate(d, 'iso', 'nb'), '2026-12-17');
});
