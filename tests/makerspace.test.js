import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../core/makerspace.js';
import * as V from '../core/vectorImport.js';

const sq = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
const layers = [
  { layerIndex: 0, name: 'A', color: '#ff0000', polylines: [sq(20, 20, 60), sq(40, 40, 20), [[10, 150], [100, 170], [150, 120]]] },
  { layerIndex: 1, name: 'B', color: '#0000ff', polylines: [[[30, 100], [90, 100]]] },
];
const paper = { widthMm: 210, heightMm: 297, format: 'A4' };

test('broderi: DST, EXP og PES kan leses tilbake med samme sting', () => {
  const pat = M.makeStitches(layers, { hoop: '100x100' });
  assert.ok(pat.stats.fits);
  assert.equal(pat.stats.colors, 2);
  const orig = pat.stitches.filter((s) => s.cmd === 'stitch');
  for (const [w, r] of [[M.exportDST, V.readDST], [M.exportEXP, V.readEXP], [M.exportPES, V.readPES]]) {
    const back = r(w(pat, 'test')).stitches;
    const pts = new Set(orig.map((s) => `${s.x},${s.y}`));
    const got = back.filter((s) => s.cmd === 'stitch');
    assert.ok(got.length >= orig.length);
    assert.ok(got.every((s) => pts.has(`${s.x},${s.y}`)));
    assert.equal(back.filter((s) => s.cmd === 'color').length, 1);
  }
});

test('laser: lukkede former kuttes (hull først), åpne linjer rilles', () => {
  const { groups, stats } = M.laserGroups(layers, {});
  assert.deepEqual([stats.cut, stats.score], [2, 2]);
  assert.deepEqual(groups[1].polylines[0][0], [40, 40]);
  const back = V.parseSVG(M.groupsToSVG(groups, paper));
  assert.deepEqual(back.layers.map((l) => l.color), ['#0000ff', '#ff0000']);
  const dxf = V.parseDXF(M.groupsToDXF(groups, paper));
  assert.deepEqual(dxf.layers.map((l) => l.name), ['RILL', 'KUTT']);
});

test('vinyl, print and cut og CNC gir gyldige filer', () => {
  const v = M.vinylPaths(layers, paper, { weedLines: true });
  assert.equal(v.stats.closed, 2);
  assert.ok(V.parseHPGL(M.pathsToHPGL(v.paths, paper)).layers[0].polylines.length === v.paths.length);
  const c = M.printCutContour(layers, paper, { bleedMm: 2 });
  assert.ok(c.length >= 1 && c.every((pl) => M.isClosedPath(pl, 0.01)));
  const g = M.exportCncGcode(layers, paper, {});
  assert.deepEqual(g.stats.depths, [1, 1.5]);
  const back = V.parseGcode(g.text);
  assert.deepEqual(back.gcode.zLevels, [-0.5, -1, -1.5]);
});

test('SVG-leser: kurver, buer, transform, enheter og hoppede elementer', () => {
  const r = V.parseSVG('<svg width="100mm" height="50mm" viewBox="0 0 200 100"><g transform="translate(10,10)"><path d="M0 0 C 10 0 20 10 20 20 A 10 10 0 0 1 40 20 z" stroke="red"/><circle cx="50" cy="50" r="10" fill="blue"/></g><text>x</text></svg>');
  assert.equal(r.layers.length, 2);
  assert.deepEqual(r.layers[0].polylines[0][0], [5, 5]);
  assert.equal(r.notes.length, 1);
  const circle = r.layers[1].polylines[0];
  const xs = circle.map((p) => p[0]);
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 10) < 0.05);
});
