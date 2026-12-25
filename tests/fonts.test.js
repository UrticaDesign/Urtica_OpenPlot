// Steg 7: skrift fra fil (omriss og fyll), egen håndskrift, maler og flettefelt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Font, Glyph, Path } from '../vendor/opentype.mjs';
import { parseFontFile } from '../core/fontOutline.js';
import { glyphTextPolylines, glyphTextWidth } from '../core/glyphText.js';
import * as tf from '../generators/textFrame.js';
import { linkOwnFill } from '../core/ownFill.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { PAPER_FORMATS } from '../core/paper.js';

/** En liten skrift laget i testen: «A» er en trekant med hull, «I» et rektangel. */
function makeFontBuffer() {
  const notdef = new Glyph({ name: '.notdef', unicode: 0, advanceWidth: 500, path: new Path() });
  const space = new Glyph({ name: 'space', unicode: 32, advanceWidth: 250, path: new Path() });
  const a = new Path();
  a.moveTo(0, 0); a.lineTo(300, 700); a.lineTo(600, 0); a.close();
  a.moveTo(200, 100); a.lineTo(400, 100); a.lineTo(300, 400); a.close();
  const A = new Glyph({ name: 'A', unicode: 65, advanceWidth: 650, path: a });
  const i = new Path();
  i.moveTo(0, 0); i.lineTo(0, 700); i.quadraticCurveTo(100, 760, 200, 700); i.lineTo(200, 0); i.close();
  const I = new Glyph({ name: 'I', unicode: 73, advanceWidth: 260, path: i });
  const font = new Font({ familyName: 'Testskrift', styleName: 'Regular', unitsPerEm: 1000, ascender: 800, descender: -200, glyphs: [notdef, space, A, I] });
  return font.toArrayBuffer();
}

const defaults = Object.fromEntries(tf.meta.params.filter((p) => p.key).map((p) => [p.key, p.default]));
const rng = { random: () => 0.5, range: (a, b) => (a + b) / 2 };
const gen = (params, fontData = null, page = { w: 210, h: 297 }) =>
  tf.generate({ boundsMm: { x: 20, y: 20, w: page.w - 40, h: page.h - 40 }, widthMm: page.w, heightMm: page.h, params: { ...defaults, ...params }, fontData, rng, noise: null, uiLang: 'nb' });
const count = (layers, name) => layers.find((l) => l.name === name)?.polylines.length ?? 0;

test('skriftfil leses til omriss med riktig retning (y nedover) og hull', () => {
  const fd = parseFontFile(makeFontBuffer(), 'test.ttf');
  assert.equal(fd.kind, 'outline');
  assert.ok(fd.glyphs.A && fd.glyphs.I && fd.glyphs[' ']);
  assert.equal(fd.glyphs.A.contours.length, 2, 'ytterkant og hull');
  const ys = fd.glyphs.A.contours[0].map((p) => p[1]);
  assert.ok(Math.min(...ys) < -0.6 && Math.max(...ys) <= 0.001, 'toppen er over grunnlinjen (negativ y)');
  assert.ok(fd.glyphs.I.contours[0].length > 6, 'kurven er flatet ut');
  assert.throws(() => parseFontFile(new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 0, 0, 0]).buffer), /WOFF2/);
});

test('tekst med skrift fra fil: kant, fyll i eget lag, og bredde som følger skriften', () => {
  const fd = parseFontFile(makeFontBuffer(), 'test.ttf');
  const w1 = glyphTextWidth('AI', 10, fd);
  const w2 = glyphTextWidth('AIA', 10, fd);
  assert.ok(w2 > w1 && w1 > 5);
  const plain = gen({ fontStyle: 'uploaded', text: 'AIA', border: 'none' }, { uploaded: fd });
  assert.equal(count(plain, 'Tekst'), 5, 'to A med hull (2 + 2) og én I');
  assert.equal(count(plain, 'Fyll i bokstavene'), 0);
  const filled = gen({ fontStyle: 'uploaded', text: 'AIA', border: 'none', fontFill: 'parallel', fontFillSpacingMm: 1 }, { uploaded: fd });
  assert.ok(count(filled, 'Fyll i bokstavene') > 20);
  const onlyFill = gen({ fontStyle: 'uploaded', text: 'AIA', border: 'none', fontFill: 'cross', fontOutline: false }, { uploaded: fd });
  assert.equal(count(onlyFill, 'Tekst'), 0);
  assert.ok(count(onlyFill, 'Fyll i bokstavene') > 20);
  // Uten skriftfil brukes den innebygde énstreksskriften
  assert.ok(count(gen({ fontStyle: 'uploaded', text: 'AIA', border: 'none' }, null), 'Tekst') > 0);
});

test('egen håndskrift: enkeltbokstaver eller sammenhengende strek innen hvert ord', () => {
  const hand = { kind: 'strokes', glyphs: { a: { adv: 0.7, contours: [[[0, 0], [0.3, -0.6], [0.6, 0]]] }, b: { adv: 0.6, contours: [[[0, 0], [0, -1]], [[0, -0.5], [0.5, 0]]] } } };
  const sep = glyphTextPolylines('ab ab', 0, 50, 10, hand);
  assert.equal(sep.all.length, 6);
  const con = glyphTextPolylines('ab ab', 0, 50, 10, hand, { connect: true });
  assert.equal(con.all.length, 4, 'a+b henger sammen, siste strøk i b er eget');
  // Versalhøyde 1 = tekststørrelsen i mm
  const ys = sep.all.flat().map((p) => p[1]);
  assert.ok(Math.abs(Math.min(...ys) - 40) < 1e-6);
  const L = gen({ fontStyle: 'hand', text: 'ab', border: 'none', connectLetters: true }, { hand });
  assert.equal(count(L, 'Tekst'), 2);
});

test('maler: brev bryter linjer og fletter inn felt, kort har brettemerker, konvolutt har frimerkerute', () => {
  const letter = gen({ template: 'letter', border: 'none', sizeMm: 5, align: 'left', recipient: 'Ola', sender: 'Kari', text: 'Kjære {mottaker}! ' + 'ord '.repeat(200), signOff: 'Hilsen {avsender}' });
  const pls = letter.flatMap((l) => l.polylines);
  const xs = pls.flat().map((p) => p[0]);
  assert.ok(Math.max(...xs) <= 190.01 && Math.min(...xs) >= 19.99, 'teksten holder seg innenfor');
  const ys = pls.flat().map((p) => p[1]);
  assert.ok(Math.max(...ys) - Math.min(...ys) > 100, 'mange linjer');
  assert.equal(tf.fillVariables('Til {mottaker} fra {avsender}, {år}', { recipient: 'Ola\nVeien 1', sender: 'Kari' }, 'nb', new Date(2026, 11, 25)), 'Til Ola fra Kari, 2026');
  assert.deepEqual(tf.wrapLines(['a b c d'], 3, (s) => s.length), ['a b', 'c d']);
  const card = gen({ template: 'card', text: 'God jul', border: 'none' }, null, { w: 297, h: 210 });
  const marks = card.find((l) => l.name === 'Ramme').polylines;
  assert.equal(marks.length, 2);
  assert.ok(marks.every((pl) => Math.abs(pl[0][0] - 148.5) < 1e-9), 'brettemerker midt på arket');
  const tx = card.find((l) => l.name === 'Tekst').polylines.flat().map((p) => p[0]);
  assert.ok(Math.min(...tx) > 148.5, 'teksten står på forsiden (høyre halvdel)');
  const env = gen({ template: 'envelope', text: 'Ola\nVeien 1', border: 'none', stampBox: true }, null, { w: 229, h: 162 });
  assert.equal(env.find((l) => l.name === 'Ramme').polylines.length, 1);
  assert.ok(PAPER_FORMATS.C5 && PAPER_FORMATS.DL && PAPER_FORMATS.C6);
});

test('opplastet skrift: fyllet i bokstavene styres også fra «Fyll og skravering»', () => {
  const FD = { uploaded: parseFontFile(makeFontBuffer(), 'test.ttf') };
  const generator = { meta: tf.meta, generate: tf.generate };
  const params = { ...defaults, fontStyle: 'uploaded', text: 'AIA', border: 'none', fontFill: 'parallel', fontFillSpacingMm: 0.6 };
  const go = (g) => runPipeline({ generator, params, globals: { ...defaultGlobals(), ...g }, inputs: { fontData: FD } }).layers;
  const e = { generatorId: 'textFrame', params };
  const linked = linkOwnFill([e], e, defaultGlobals());
  assert.equal(linked.fillSource, 'own');
  const ink = (layers) => layers.reduce((s, l) => s + l.polylines.reduce((t, pl) => t + pl.slice(1).reduce((u, q, i) => u + Math.hypot(q[0] - pl[i][0], q[1] - pl[i][1]), 0), 0), 0);
  const [a, b] = [ink(go({})), ink(go(linked))];
  assert.equal(a, b);
  const near = ink(go({ ...linked, fillInsetMm: 1e-6 }));
  assert.ok(Math.abs(near - a) < a * 0.03, `${near} / ${a}`);
  assert.ok(ink(go({ ...linked, fillInsetMm: 0.3 })) < a);
});
