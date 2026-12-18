import test from 'node:test';
import assert from 'node:assert/strict';
import { runPipeline } from '../core/pipeline.js';
import { defaultGlobals } from '../core/settings.js';
import { GENERATORS, defaultParams } from '../generators/index.js';
import * as P from '../core/penProfile.js';

function check(gid, over = {}, gover = {}) {
  const gen = GENERATORS.find((g) => g.meta.id === gid);
  const params = { ...defaultParams(gen), ...over };
  const globals = { ...defaultGlobals(), seed: 5, penType: 'ballpoint', penWidthMm: 0.35, paperType: 'drawing', ...gover };
  const r = runPipeline({ generator: gen, params, globals });
  const a = P.analyzeDrawing(r.layers, r.paper, globals.penWidthMm);
  return P.evaluateProfile(a, globals, gen, params, r.stats.total.seconds);
}

test('profile: ballpoint flow field fits well', () => {
  assert.equal(check('flowField').level, 'good');
});

test('profile: dense fill gives warning with spacing suggestion', () => {
  const e = check('voronoi', {}, { fillShow: 'both', fillSpacingMm: 0.3 });
  assert.equal(e.level, 'warn');
  const s = e.suggestions.find((x) => x.key === 'fillSpacingMm');
  assert.ok(s && s.to > s.from);
});

test('profile: dark paper without opaque pen warns', () => {
  assert.equal(check('joyPlot', {}, { paperBackground: 'black', paperType: 'black' }).level, 'warn');
});

test('profile: make/parse round trip and built-ins', () => {
  assert.ok(P.BUILTIN_PROFILES.length >= 6);
  const p = P.makeProfile('Test', { ...defaultGlobals(), penType: 'fineliner', penWidthMm: 0.3 });
  const back = P.parseProfileText(JSON.stringify(p));
  assert.equal(back.name, 'Test');
  assert.equal(back.values.penType, 'fineliner');
  assert.throws(() => P.parseProfileText('{"x":1}'));
  assert.throws(() => P.parseProfileText('ikke json'));
});
