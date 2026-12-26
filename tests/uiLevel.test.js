// Enkel visning: hvilke felt som vises, hva som telles som skjult, og at terningen lar skjulte felt stå.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASIC_FIELDS } from '../core/basicFields.js';
import { isAdvanced, advancedKeys } from '../core/uiLevel.js';
import { refreshRelevance, isRelevant } from '../core/relevance.js';
import { harmonize } from '../core/harmony.js';
import { GLOBAL_SECTIONS, KNOT_FILL_CONTROLS } from '../core/settings.js';
import { DESCRIPTIONS } from '../generators/catalog.js';
import { GENERATORS, PLACEMENT_PARAMS, defaultParams } from '../generators/index.js';

const fakeField = (_def) => {
  const cls = new Set();
  return { _def, hidden: false, cls, classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)) } };
};
const placement = new Set(PLACEMENT_PARAMS.map((d) => d.key));

test('enkel visning: hver algoritme har en liste med felt som finnes', () => {
  const ids = new Set(GENERATORS.map((g) => g.meta.id));
  for (const id of Object.keys(BASIC_FIELDS)) assert.ok(ids.has(id), `ukjent algoritme: ${id}`);
  for (const g of GENERATORS) {
    const list = BASIC_FIELDS[g.meta.id];
    assert.ok(list, `${g.meta.id} mangler i core/basicFields.js`);
    const keys = new Set(g.meta.params.map((d) => d.key));
    if (g.meta.sharedFill) for (const d of KNOT_FILL_CONTROLS) keys.add(d.key);
    for (const k of list) assert.ok(keys.has(k), `${g.meta.id}: ukjent felt ${k}`);
  }
});

test('enkel visning: 5–8 felt fra start, og stilvalget er alltid synlig', () => {
  for (const g of GENERATORS) {
    const id = g.meta.id;
    const p = { layerCount: 1, ...defaultParams(g) };
    const shown = g.meta.params.filter((d) => d.key && d.type !== 'heading' && !d.hidden && !placement.has(d.key) && isRelevant(d, p) && !isAdvanced(d, id));
    assert.ok(shown.length >= 5 && shown.length <= 8, `${id} viser ${shown.length} felt`);
    // Panelet, med overskrifter: ingen gruppe skal forsvinne fordi overskriften har en nøkkel
    const els = g.meta.params.filter((d) => !d.hidden).map((d) => fakeField(d));
    refreshRelevance({ children: els }, p, (d) => isAdvanced(d, id));
    const inPanel = els.filter((e) => e._def.type !== 'heading' && !placement.has(e._def.key) && !e.hidden && !e.cls.has('level-hidden'));
    assert.equal(inPanel.length, shown.length, `${id}: felt er skjult av en overskrift`);
    for (const d of g.meta.params) if (d.preset) assert.equal(isAdvanced(d, id), false, `${id}.${d.key}`);
  }
});

test('enkel visning: størrelse, rotasjon og flytting vises for alle', () => {
  for (const g of GENERATORS)
    for (const k of ['designRotateDeg', 'designScalePct', 'designOffsetXPct', 'designOffsetYPct'])
      assert.equal(isAdvanced(g.meta.params.find((d) => d.key === k), g.meta.id), false, `${g.meta.id}.${k}`);
});

test('enkel visning: de sjeldne feltene i Plotter-optimalisering er skjult', () => {
  const sec = GLOBAL_SECTIONS.find((s) => s.title === 'Plotter-optimalisering');
  const by = (k) => isAdvanced(sec.params.find((d) => d.key === k));
  for (const k of ['redwork', 'layerSpeeds', 'resumePct', 'svgNodeType', 'enableClipping']) assert.equal(by(k), true, k);
  for (const k of ['enableLineJoining', 'penLiftMode', 'nodeReduce', 'plotSpeedMmPerSec', 'splitPlotMinutes']) assert.equal(by(k), false, k);
});

test('skjulte felt telles, og skilles fra felt som ikke gjelder', () => {
  const [head, a, b, c] = [{ type: 'heading' }, { key: 'a' }, { key: 'b', advanced: true }, { key: 'c', advanced: true, showIf: { a: 2 } }].map((d) => fakeField(d));
  const root = { children: [head, a, b, c] };
  assert.equal(refreshRelevance(root, { a: 1 }, (d) => !!d.advanced), 1);
  assert.deepEqual([a.hidden, b.hidden, c.hidden], [false, false, true]);
  assert.deepEqual([a, b, c].map((e) => e.cls.has('level-hidden')), [false, true, false]);
  assert.equal(refreshRelevance(root, { a: 1 }, null), 0);
  assert.equal(b.cls.has('level-hidden'), false);
});

test('terningen endrer ikke skjulte felt, bare det en stil selv bestemmer', () => {
  for (const g of GENERATORS) {
    const hidden = advancedKeys(g.meta);
    const before = defaultParams(g);
    let n = 0;
    for (let i = 0; i < 12; i++) {
      const { params, preset, changed } = harmonize(g.meta, before, { hidden });
      const style = g.meta.presets?.[preset] || {};
      for (const k of hidden) assert.deepEqual(params[k], k in style ? style[k] : before[k], `${g.meta.id}.${k}`);
      n += changed.length;
    }
    assert.ok(n > 0, `${g.meta.id}: terningen endrer ingenting`);
  }
});

test('forklaringer: alle er lukket fra start, vises i begge visninger, og kan ikke bli borte for godt', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const js = readFileSync(new URL('../sketch.js', import.meta.url), 'utf8');
  const boxes = html.match(/<details class="(explain|seed-help|sub faq)[^>]*>/g) || [];
  assert.ok(boxes.length > 10);
  for (const b of boxes) assert.ok(!/\bopen\b|beginner-only/.test(b), b);
  assert.match(html, /id="btn-help-toggle"[^>]*aria-pressed="false"/);
  assert.match(js, /let allHelpOpen = false;/);
  assert.ok(!/hidehelp|hide-help/.test(js + html), 'valget skal ikke lagres');
});

test('«Om algoritmen»: kort tekst og kilder i samme lukkede boks', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<details class="explain"><summary>Om algoritmen<\/summary><p id="generator-desc"[^>]*><\/p><p id="generator-credits"[^>]*><\/p><\/details>/);
  for (const g of GENERATORS) {
    const d = DESCRIPTIONS[g.meta.id];
    assert.ok(d, `${g.meta.id} mangler tekst`);
    assert.ok(d.length <= 125, `${g.meta.id}: ${d.length} tegn, høyst 125`);
  }
});
