import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signatureString, buildSignature } from '../core/signature.js';
import { distributeLayers, DISTRIBUTIONS } from '../core/layerDistribution.js';
import { textPolylines, textWidth } from '../core/strokeFont.js';

const paper = { widthMm: 210, heightMm: 297, boundsMm: { x: 20, y: 20, w: 170, h: 257 } };

test('signaturtekst fletter inn seed og år', () => {
  const s = signatureString({ signatureText: 'Navn {år}', includeSeedInSignature: true }, 42, new Date(2026, 11, 17));
  assert.equal(s, 'Navn 2026 · 42');
});

test('signatur ligger i bunnmargen', () => {
  const pls = buildSignature(paper, { signatureText: 'Test', signatureSizeMm: 4 }, 1);
  assert.ok(pls.length > 0);
  for (const pl of pls) for (const [x, y] of pl) {
    assert.ok(y > 277 && y < 297, 'y i margen');
    assert.ok(x <= 190.5 && x > 100, 'høyrejustert');
  }
});

test('små bokstaver og stiler gir linjer', () => {
  for (const style of ['simplex', 'duplex', 'script', 'broadnib']) {
    assert.ok(textPolylines('æøå abc', 0, 10, 5, { keepCase: true, style }).length > 5);
    assert.ok(textWidth('abc', 5, { keepCase: true, style }) > 0);
  }
});

test('lagfordeling beholder alle linjer', () => {
  const pls = Array.from({ length: 60 }, (_, i) => [[20 + i * 2, 20 + i * 4], [25 + i * 2, 20 + (i % 3) * 30 + i * 4]]);
  const layers = [{ layerIndex: 0, color: '#000', polylines: pls }];
  for (const mode of DISTRIBUTIONS) {
    const out = distributeLayers(layers, mode, 3, paper.boundsMm, 7, ['#1', '#2', '#3']);
    assert.equal(out.reduce((s, l) => s + l.polylines.length, 0), 60, mode);
    if (!['generator', 'single'].includes(mode)) assert.ok(out.length >= 2, mode);
  }
});

test('strekskriften kan tegne alle vanlige tegn, og de gamle tegnene er som før', () => {
  const unknown = JSON.stringify(textPolylines('?', 0, 10, 5, { keepCase: true }));
  for (const keepCase of [true, false])
    for (const ch of 'ßẞèéêëàáâçñóòôíîïúûšžæøåäöüÈÉÊËÀÇÑÔÎÆØÅÄÖÜ&%"@«»_*#’‘“”„‚…—–×€§<>[]') {
      const p = textPolylines(ch, 0, 10, 5, { keepCase });
      assert.ok(p.length, ch);
      assert.notEqual(JSON.stringify(p), unknown, `${ch} ble tegnet som spørsmålstegn`);
      assert.ok(p.flat(2).every(Number.isFinite), ch);
    }
  // Målt før de nye tegnene ble lagt til
  assert.equal(textWidth('Æøå Éü 5°/(x)!', 6, { keepCase: true }).toFixed(2), '59.20');
});
