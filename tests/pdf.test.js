import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportPDF, describeImage } from '../core/pdfExporter.js';
import { createPaper } from '../core/paper.js';

const latin = (b) => Buffer.from(b).toString('latin1');

test('PDF: gyldig struktur, forside, vektorlinjer på side 2, A3 skaleres til A4, æøå i tekst', () => {
  const paper = createPaper({ format: 'A3' });
  const bytes = exportPDF({
    layers: [{ layerIndex: 0, color: '#d6336c', polylines: [[[25, 25], [272, 395]]] }],
    paper,
    title: 'Prøve æøå',
    sections: [{ title: 'Innstillinger', rows: [['Følsomhet', '0.55'], ['Lang verdi', 'ord '.repeat(80)]] }],
  });
  const s = latin(bytes);
  assert.ok(s.startsWith('%PDF-1.4'));
  assert.ok(s.trimEnd().endsWith('%%EOF'));
  assert.match(s, /\/Count 3/);
  // A4 i punkter: 595.276 x 841.89
  assert.match(s, /\/MediaBox \[0 0 595\.27\d 841\.8\d+\]/);
  assert.match(s, / m [\d.]+ [\d.]+ l S/);
  assert.match(s, /\\370/); // ø i WinAnsi (oktal 370)
  // xref-offsets peker på objektene
  const xref = parseInt(s.match(/startxref\n(\d+)/)[1], 10);
  assert.equal(s.slice(xref, xref + 4), 'xref');
  const first = s.slice(xref).split('\n')[3];
  const off = parseInt(first.slice(0, 10), 10);
  assert.equal(s.slice(off, off + 7), '1 0 obj');
});

test('PDF: A5 beholder ekte størrelse, mange rader gir flere sider', () => {
  const paper = createPaper({ format: 'A5' });
  const rows = Array.from({ length: 150 }, (_, i) => [`Rad ${i}`, 'verdi']);
  const s = latin(exportPDF({ layers: [], paper, sections: [{ title: 'Mye', rows }] }));
  assert.match(s, /\/MediaBox \[0 0 419\.52\d* 595\.27\d*\]/);
  assert.ok(parseInt(s.match(/\/Count (\d+)/)[1], 10) >= 3);
});

test('PDF: forsiden har «PDF» i stor skrift, tegningen lagres én gang, og bare-tegningen er uendret', () => {
  const paper = createPaper({ format: 'A4', orientation: 'landscape' });
  const layers = [{ layerIndex: 0, color: '#000000', polylines: [[[25, 25], [272, 185]]] }];
  const s = latin(exportPDF({ layers, paper, title: 'Tittel', coverLabel: 'PDF med innstillinger', sections: [{ title: 'A', rows: [] }] }));
  assert.match(s, /\(PDF\) Tj/);
  assert.match(s, /\(PDF med innstillinger\) Tj/);
  assert.equal(s.match(/\/Dr1 Do/g).length, 2); // forsiden og side 2
  assert.equal(s.match(/ l S/g).length, 2); // én strek i tegningen og én skillelinje i teksten
  const boxes = [...s.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [+m[1], +m[2]]);
  assert.ok(boxes[0][0] < boxes[0][1], 'forsiden er stående');
  assert.ok(boxes[1][0] > boxes[1][1], 'side 2 har arkets eget format');
  const only = latin(exportPDF({ layers, paper, title: 'Tittel', drawingOnly: true }));
  assert.match(only, /\/Count 1/);
  assert.doesNotMatch(only, /Dr1|\(PDF\)/);
});

test('PDF: setningen om skalering oversettes', () => {
  const s = latin(exportPDF({ layers: [], paper: createPaper({ format: 'A3' }), tr: () => 'Scaled' }));
  assert.match(s, /Scaled/);
});

test('bildebeskrivelse', () => {
  const w = 10, h = 20, data = new Uint8ClampedArray(w * h * 4).fill(20);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  const d = describeImage({ data, width: w, height: h });
  assert.match(d.summary, /Gråtonebilde, mørkt/);
  assert.match(d.summary, /Stående/);
});

test('oppsett: tolker JSON og SVG-metadata', async () => {
  const { parsePresetText } = await import('../core/presetManager.js');
  const p = parsePresetText('{"generatorId":"schotter","params":{"cols":5}}');
  assert.equal(p.generatorId, 'schotter');
  const svg = '<svg><metadata><![CDATA[{"generator":"joyPlot","params":{"lineCount":40},"globals":{"seed":7}}]]></metadata></svg>';
  const q = parsePresetText(svg);
  assert.equal(q.generatorId, 'joyPlot');
  assert.equal(q.globals.seed, 7);
  assert.throws(() => parsePresetText('{"foo":1}'));
});
