import test from 'node:test';
import assert from 'node:assert/strict';
import { designHash, VIEW_ONLY_GLOBALS } from '../core/designVersions.js';
import { setPngDpi } from '../core/pngDpi.js';
import { makeStitches, exportPES } from '../core/makerspace.js';
import { defaultGlobals, PREVIEW_ONLY_KEYS } from '../core/settings.js';
import { getGenerator, defaultParams } from '../generators/index.js';
import { runPipeline } from '../core/pipeline.js';

// Feil funnet i gjennomtestingen 25. desember 2026

test('versjoner: avspilling og visning av noder gir ikke nytt versjonsnummer', () => {
  const globals = defaultGlobals();
  const h = (g) => designHash({ generatorId: 'schotter', params: {}, globals: { ...globals, ...g } });
  assert.equal(h({ playbackProgress: 37, showNodes: true, simMode: 'pen', showMarginGuide: false }), h({}));
  assert.notEqual(h({ penWidthMm: 1.7 }), h({}), 'pennbredden står i filen');
  assert.notEqual(h({ marginTopMm: 33 }), h({}));
  for (const k of VIEW_ONLY_GLOBALS) assert.ok(PREVIEW_ONLY_KEYS.has(k) && k in globals, k);
});

test('PNG får oppløsningen skrevet inn, og bare én gang', () => {
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
  const out = setPngDpi(setPngDpi(png, 72), 300);
  assert.equal(out.length, png.length + 21);
  assert.equal(new DataView(out.buffer).getUint32(41), 11811);
  assert.equal(String.fromCharCode(...out.slice(-8, -4)), 'IEND');
});

test('PES: stingdelen slutter med FF 00, så andre programmer ikke leser ikonene som sting', () => {
  const pat = makeStitches([{ color: '#000000', polylines: [[[10, 10], [60, 10], [60, 70], [10, 10]]] }], { hoop: '100x100' });
  const b = exportPES(pat);
  const block = 22 + 20 + 14 + 2 + 12 + 1 + 463; // hode, etikett, FF 00, ikonmål, mellomrom, antall farger, fargeliste
  const len = b[block + 2] | (b[block + 3] << 8) | (b[block + 4] << 16);
  assert.equal(b[block + len - 1], 0xff);
  assert.equal(b[block + len], 0x00);
});

test('reaksjon–diffusjon: alle mønstre og startvalg gir linjer (fire av sju ga tomt ark)', () => {
  const g = getGenerator('reactionDiffusion');
  const run = (extra) => runPipeline({ generator: g, params: { ...defaultParams(g), gridWidth: 90, iterations: 1200, ...extra }, globals: defaultGlobals() }).stats.total.polylines;
  for (const [name, v] of Object.entries(g.meta.presets)) assert.ok(run({ ...v, preset: name }) > 0, name);
  for (const seedPattern of g.meta.params.find((d) => d.key === 'seedPattern').options) assert.ok(run({ seedPattern }) > 0, seedPattern);
});

test('form: kanten av en flyttet form stopper ved margen', () => {
  const g = getGenerator('schotter');
  for (const off of [{ shapeOffsetXPct: -50 }, { shapeOffsetYPct: 50 }]) {
    const r = runPipeline({ generator: g, params: defaultParams(g), globals: { ...defaultGlobals(), shapeType: 'circle', ...off } });
    const { x, y, w, h } = r.paper.boundsMm;
    assert.ok(r.layers.flatMap((l) => l.polylines.flat()).every(([px, py]) => px >= x - 1e-6 && py >= y - 1e-6 && px <= x + w + 1e-6 && py <= y + h + 1e-6));
  }
});

test('fraktalkurver: stor luft mellom fliser gir fortsatt en tegning innenfor arket', () => {
  const g = getGenerator('spaceFilling');
  const r = runPipeline({ generator: g, params: { ...defaultParams(g), curveType: 'gosper', order: 5, fitMode: 'tile', tilesAcross: 15, tileGapMm: 17.5 }, globals: defaultGlobals() });
  assert.ok(r.stats.total.polylines > 0);
});

test('ingenting tegnes utenfor arket: dreid signatur og kopier i sirkel', () => {
  const g = getGenerator('schotter');
  for (const extra of [{ showSignature: true, signatureAngleDeg: 90 }, { multiUpLayout: 'circle' }]) {
    const r = runPipeline({ generator: g, params: defaultParams(g), globals: { ...defaultGlobals(), ...extra } });
    assert.ok(r.layers.flatMap((l) => l.polylines.flat()).every(([x, y]) => x >= -1e-6 && y >= -1e-6 && x <= r.paper.widthMm + 1e-6 && y <= r.paper.heightMm + 1e-6));
  }
});
