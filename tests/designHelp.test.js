// Harmoniske proporsjoner og fargehjelp
import test from 'node:test';
import assert from 'node:assert/strict';
import { PROPORTION_IDS, PROPORTION_RULES, proportionBounds, proportionGuides, snapToRule, seriesFor } from '../core/proportions.js';
import { harmonyColors, analyzeColors, contrastRatio, deltaE, detectHarmony, COLOR_PALETTES, HARMONY_IDS } from '../core/colorHelp.js';
import { harmonize } from '../core/harmony.js';
import { GENERATORS } from '../generators/index.js';

const B = { x: 20, y: 20, w: 170, h: 257 };

test('proporsjoner: tegneområdet får regelens sideforhold og ligger innenfor', () => {
  for (const id of PROPORTION_IDS.slice(1)) {
    for (const place of ['center', 'cut', 'optical']) {
      const nb = proportionBounds({}, B, { propRule: id, propShapeArea: true, propPlace: place, propSizePct: 80 });
      assert.ok(Math.abs(nb.h / nb.w - PROPORTION_RULES[id].ratio) < 1e-6, id);
      assert.ok(nb.x >= B.x - 1e-6 && nb.y >= B.y - 1e-6 && nb.x + nb.w <= B.x + B.w + 1e-6 && nb.y + nb.h <= B.y + B.h + 1e-6, id + ' ' + place);
    }
  }
  assert.deepEqual(proportionBounds({}, B, { propRule: 'none', propShapeArea: true }), B);
});

test('proporsjoner: alle hjelpelinjer er endelige tall', () => {
  for (const kind of ['lines', 'diagonals', 'spiral', 'islamic', 'vesica']) {
    const L = proportionGuides(B, { propRule: 'golden', propGuides: true, propGuideKind: kind });
    assert.ok(L.length > 0, kind);
    for (const pl of L) for (const [x, y] of pl) assert.ok(Number.isFinite(x) && Number.isFinite(y), kind);
  }
});

test('proporsjoner: rekker og terning', () => {
  assert.deepEqual(seriesFor('golden', 40), [1, 2, 3, 5, 8, 13, 21, 34]);
  assert.deepEqual(seriesFor('silver', 30), [1, 2, 5, 12, 29]);
  assert.equal(snapToRule({ key: 'petals', type: 'range', min: 1, max: 40, step: 1 }, 7, 'golden'), 8);
  assert.equal(snapToRule({ key: 'angleDeg', type: 'range', min: 0, max: 360, step: 0.1 }, 140, 'golden'), 137.508);
  for (const g of GENERATORS.slice(0, 30)) {
    const res = harmonize(g.meta, {}, { rule: 'fibonacci', random: () => 0.42 });
    for (const d of g.meta.params) if (d.type === 'range' && res.params[d.key] != null) assert.ok(res.params[d.key] >= d.min - 1e-9 && res.params[d.key] <= d.max + 1e-9, g.meta.id + ' ' + d.key);
  }
});

test('fargehjelp: harmonier, kontrast og råd', () => {
  for (const k of HARMONY_IDS) {
    const c = harmonyColors('#1c7ed6', k, 4);
    assert.equal(c.length, 4);
    assert.ok(c.includes('#1c7ed6'), k);
    for (const x of c) assert.match(x, /^#[0-9a-f]{6}$/);
  }
  assert.ok(contrastRatio('#000000', '#ffffff') > 20);
  assert.ok(deltaE('#1c5fd6', '#1c60d0') < 10);
  assert.equal(detectHarmony(['#ff0000', '#00ffff']), 'complementary');
  const L = [
    { layerIndex: 0, color: '#fafafa', polylines: [[[0, 0], [10, 0]]] },
    { layerIndex: 1, color: '#1c5fd6', polylines: [[[0, 0], [10, 0]]] },
    { layerIndex: 2, color: '#1c60d0', polylines: [[[0, 0], [10, 0]]] },
  ];
  const a = analyzeColors(L, { paperHex: '#ffffff', boundsMm: { w: 100, h: 100 } });
  assert.ok(a.notes.some((n) => n.kind === 'warn' && /synes nesten ikke/.test(n.text)));
  assert.ok(a.notes.some((n) => /nesten like/.test(n.text)));
  assert.ok(COLOR_PALETTES.length >= 15);
});

test('maling: fargedeling, strøk, grenser og blandingsråd', async () => {
  const { segmentImage, brushFill, boundaryPolylines, mixHint, mergeSmallRegions } = await import('../core/paintSegment.js');
  const { createRng } = await import('../core/prng.js');
  // Et lite bilde: rød sirkel på blått, med en hvit stripe
  const img = { sampleChannel(x, y, c) {
    const inC = (x - 50) ** 2 + (y - 50) ** 2 < 25 ** 2;
    const stripe = y > 85 && y < 92;
    const rgb = stripe ? [1, 1, 1] : inC ? [0.85, 0.15, 0.1] : [0.1, 0.25, 0.7];
    return rgb[{ r: 0, g: 1, b: 2 }[c]];
  } };
  const b = { x: 0, y: 0, w: 100, h: 100 };
  const seg = segmentImage(img, b, { resMm: 1, colors: 3, blur: 0, cleanup: 1, minAreaMm2: 5, rng: createRng(1) });
  assert.equal(seg.centers.length, 3);
  assert.ok(seg.centers[0].lab[0] >= seg.centers[1].lab[0] && seg.centers[1].lab[0] >= seg.centers[2].lab[0], 'lysest først');
  for (const style of ['follow', 'flow', 'hatch']) {
    const mask = new Uint8Array(seg.W * seg.H);
    for (let i = 0; i < mask.length; i++) mask[i] = seg.labels[i] === 1 || seg.labels[i] === 2 ? 1 : 0;
    const pls = brushFill(seg, mask, { spacingMm: 3, style, strokeLenMm: 40, rng: createRng(2) });
    assert.ok(pls.length > 5, style);
    for (const pl of pls) for (const [x, y] of pl) assert.ok(x >= -1 && x <= 101 && y >= -1 && y <= 101, style);
  }
  const lines = boundaryPolylines(seg, { smooth: 1 });
  assert.ok(lines.length >= 2);
  const m = mixHint([0.17, 0.23, 0.6]);
  assert.match(m.text, /Ultramarin|Ftaloblå/);
  const lab = new Uint8Array([0, 0, 0, 0, 1, 0, 0, 0, 0]);
  assert.deepEqual([...mergeSmallRegions(lab, 3, 3, 2)], [0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

test('maling etter tall og mal fra bilde: lag og fargenøkkel', async () => {
  const { GENERATORS } = await import('../generators/index.js');
  const { createRng } = await import('../core/prng.js');
  const img = { sampleChannel(x, y, c) { const v = [x / 120, y / 160, ((x + y) % 40) / 40][{ r: 0, g: 1, b: 2 }[c]]; return Math.max(0, Math.min(1, v)); } };
  const b = { x: 10, y: 10, w: 100, h: 140 };
  for (const id of ['paintByNumber', 'paintFromImage']) {
    const g = GENERATORS.find((x) => x.meta.id === id);
    const params = Object.fromEntries(g.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
    const out = g.generate({ boundsMm: b, params, imageSampler: img, rng: createRng(3), progress: () => {} });
    assert.ok(out.length >= 2, id);
    assert.ok(out.some((l) => l.paintKey || l.paintKeys), id + ' fargenøkkel');
    for (const l of out) for (const pl of l.polylines) for (const [x, y] of pl) assert.ok(Number.isFinite(x) && Number.isFinite(y));
  }
});
