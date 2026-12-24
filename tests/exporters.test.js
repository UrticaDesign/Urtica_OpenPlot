import test from 'node:test';
import assert from 'node:assert/strict';
import { exportGcode, exportHPGL, exportDXF, exportLayerSVGs } from '../core/exporters.js';
import { buildZip, crc32 } from '../core/zip.js';
import { runPipeline, multiUpCells } from '../core/pipeline.js';
import { getGenerator, defaultParams } from '../generators/index.js';
import { defaultGlobals } from '../core/settings.js';

const paper = { format: 'A5', widthMm: 148, heightMm: 210 };
const layers = [
  { layerIndex: 0, name: 'Kontur', polylines: [[[10, 20], [30, 20], [30, 40]]] },
  { layerIndex: 1, name: 'Skygge', polylines: [[[50, 50], [60, 60]]] },
];

test('G-code: mm, absolutt, speilet Y, pennløft og pause mellom lag', () => {
  const g = exportGcode(layers, paper, { penUpCommand: 'M3 S0', penDownCommand: 'M3 S90', flipY: true, layerPause: true });
  assert.match(g, /^G21/m);
  assert.match(g, /^G90/m);
  assert.match(g, /^G0 X10 Y190 F6000$/m);
  assert.match(g, /^G1 X30 Y190 F3000$/m);
  assert.match(g, /^M3 S90$/m);
  assert.equal((g.match(/^M0 /gm) || []).length, 1);
});

test('HPGL: 40 enheter per mm, origo nede, én penn per lag', () => {
  const h = exportHPGL(layers, paper);
  assert.match(h, /^IN;/);
  assert.match(h, /PU400,7600;/);
  assert.match(h, /PD1200,7600,1200,6800;/);
  assert.match(h, /SP2;/);
});

test('DXF: R12 med ett lag per penn og speilet Y', () => {
  const d = exportDXF(layers, paper);
  assert.match(d, /AC1009/);
  assert.match(d, /\nLAYER\n2\nPEN1\n/);
  assert.match(d, /\nLAYER\n2\nPEN2\n/);
  assert.equal((d.match(/\nPOLYLINE\n/g) || []).length, 2);
  assert.match(d, /\nVERTEX\n8\nPEN1\n10\n10\n20\n190\n/);
  assert.match(d, /EOF\n$/);
});

test('SVG per lag og zip', () => {
  const files = exportLayerSVGs(layers, { ...paper, margins: {}, boundsMm: {} }, { penWidthMm: 0.4, baseName: 'x' });
  assert.equal(files.length, 2);
  assert.match(files[0].name, /x_lag1_kontur\.svg/);
  const z = buildZip(files);
  assert.equal(new DataView(z.buffer).getUint32(0, true), 0x04034b50);
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const end = z.length - 22;
  assert.equal(new DataView(z.buffer).getUint32(end, true), 0x06054b50);
  assert.equal(new DataView(z.buffer).getUint16(end + 10, true), 2);
});

test('multi-up: 2 × 3 celler, kopier, skjæremerker og registreringsmerker', () => {
  const cells = multiUpCells({ x: 10, y: 10, w: 100, h: 160 }, { multiUpCols: 2, multiUpRows: 3, multiUpGapMm: 4 });
  assert.equal(cells.cells.length, 6);
  assert.ok(Math.abs(cells.cells[1].x - (10 + 48 + 4)) < 1e-9);
  const gen = getGenerator('schotter');
  const base = { ...defaultGlobals(), paperFormat: 'A5', enableLineJoining: false, enableDeduplication: false };
  const one = runPipeline({ generator: gen, params: defaultParams(gen), globals: base });
  const many = runPipeline({ generator: gen, params: defaultParams(gen), globals: { ...base, multiUpCols: 2, multiUpRows: 2, cutMarks: true, registrationMarks: true } });
  const count = (r, name) => r.layers.filter((l) => !name || l.name === name).reduce((s, l) => s + l.polylines.length, 0);
  assert.ok(many.layers.some((l) => l.name === 'Skjæremerker'));
  // Hver kopi er en mindre versjon av samme tegning; 4 kopier + merker
  assert.ok(count(many) > count(one) * 3, `${count(many)} mot ${count(one)}`);
  const all = many.layers.flatMap((l) => l.polylines.flat());
  assert.ok(all.every(([x, y]) => x >= 0 && x <= 148 && y >= 0 && y <= 210));
});

test('G-code for Marlin og Klipper: egne pennkommandoer og pause', () => {
  const layers = [{ layerIndex: 0, polylines: [[[0, 0], [10, 0]]] }, { layerIndex: 1, polylines: [[[0, 5], [10, 5]]] }];
  const paper = { format: 'A4', widthMm: 210, heightMm: 297 };
  const m = exportGcode(layers, paper, { flavor: 'Marlin', penUpCommand: 'M280 P0 S90', penDownCommand: 'M280 P0 S30', layerPause: true });
  assert.ok(m.includes('M280 P0 S30') && m.includes('(Marlin)') && m.includes('M0 ; Bytt penn'));
  const k = exportGcode(layers, paper, { flavor: 'Klipper', pauseCommand: 'PAUSE', penUpCommand: 'SET_SERVO SERVO=pen ANGLE=90', penDownCommand: 'SET_SERVO SERVO=pen ANGLE=30', layerPause: true });
  assert.ok(k.includes('PAUSE ; Bytt penn') && !k.includes('\nM5'));
});
