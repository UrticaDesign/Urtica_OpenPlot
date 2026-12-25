// Linjer og noder (Urtica 25. des.): glidebryter for færre noder, redwork og nodetyper i SVG
import test from 'node:test';
import assert from 'node:assert/strict';
import { reduceNodesPct, redworkRoute, reduceNodes } from '../core/optimizer.js';
import { polylineToCurveData, exportSVG } from '../core/svgExporter.js';

const circle = (r, n, cx = 0, cy = 0) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);

test('færre noder: høyere prosent gir færre noder', () => {
  const big = Array.from({ length: 3000 }, (_, i) => { const t = i / 100; return [(5 + t * 2.5) * Math.cos(t), (5 + t * 2.5) * Math.sin(t)]; });
  const a = reduceNodesPct(big, 10).length, b = reduceNodesPct(big, 60).length, c = reduceNodesPct(big, 100).length;
  assert.ok(a > b && b > c, `${a} > ${b} > ${c}`);
});

test('færre noder: små former beskyttes (beholder formen)', () => {
  const small = circle(1.5, 200);
  const kept = reduceNodesPct(small, 100);
  assert.ok(kept.length >= 12, `liten sirkel beholder ${kept.length} noder`);
  // en fast grense på 1.5 mm ville ødelagt den lille sirkelen
  assert.ok(reduceNodes(small, 1.5).length < 6);
});

test('redwork: et nett blir én rute der hver linje går to ganger', () => {
  // T-form: tre linjer som møtes i (0,0)
  const pls = [[[0, 0], [10, 0]], [[0, 0], [-10, 0]], [[0, 0], [0, 10]]];
  const out = redworkRoute(pls, 0.1);
  assert.equal(out.length, 1);
  let len = 0;
  for (let i = 1; i < out[0].length; i++) len += Math.hypot(out[0][i][0] - out[0][i - 1][0], out[0][i][1] - out[0][i - 1][1]);
  assert.ok(Math.abs(len - 60) < 1e-6, `lengde ${len}`);
});

test('redwork: adskilte linjer blir hver sin rute', () => {
  const out = redworkRoute([[[0, 0], [5, 0]], [[20, 20], [25, 20]]], 0.1);
  assert.equal(out.length, 2);
});

test('nodetyper: symmetrisk og glatt gir kurver med Inkscape-nodetyper', () => {
  const pl = [[0, 0], [10, 0], [10, 10], [20, 10]];
  const sym = polylineToCurveData(pl, 'symmetric');
  assert.match(sym.d, /^M0 0C/);
  assert.equal(sym.types, 'czzc');
  const sm = polylineToCurveData(pl, 'smooth');
  assert.equal(sm.types, 'cccc'); // 90° hjørner beholdes som hjørner
  const svg = exportSVG({ layers: [{ layerIndex: 0, polylines: [circle(10, 24)] }], paper: { widthMm: 50, heightMm: 50 }, nodeType: 'smooth' });
  assert.match(svg, /sodipodi:nodetypes="s+"/);
});
