// Marmorering med kam (core/combs.js og generators/marbling.js): kammene, mønstrene og lesing av fotoet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comb, curls, marbleMoves, MARBLE_PATTERNS, sprinkle } from '../core/combs.js';
import { naturalDemo } from '../core/naturalDemo.js';
import { runPipeline } from '../core/pipeline.js';
import { createRng } from '../core/prng.js';
import { defaultGlobals } from '../core/settings.js';
import { defaultParams, getGenerator } from '../generators/index.js';

const G = getGenerator('marbling');
const draw = (params = {}, image = null) => runPipeline({ generator: G, params: { ...defaultParams(G), ...params }, globals: defaultGlobals(), inputs: { image } });
const lines = (r) => r.layers.flatMap((l) => l.polylines);
const b = { x: 0, y: 0, w: 190, h: 277 };

/** Hvor mye en liten flate vokser i et punkt. 1 = uendret areal, negativ = flaten er brettet og linjer kan krysse. */
function growth(f, [x, y], e = 1e-4) {
  const [p, q, r] = [f([x, y]), f([x + e, y]), f([x, y + e])];
  return ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / (e * e);
}

test('en kam drar fargen mest ved tannen, og flytter den bare langs kammen', () => {
  const pull = comb({ deg: 90, gap: 20, shift: 10, soft: 2 });
  const move = (x) => pull([x, 50])[1] - 50;
  assert.ok(move(20) - move(30) > 8, `${move(20)} ${move(30)}`);
  assert.ok(Math.abs(move(20) - move(40)) < 1e-6, 'tennene er like');
  assert.ok(Math.abs(pull([33, 50])[0] - 33) < 1e-9);
  const back = comb({ deg: 90, gap: 20, shift: 10, soft: 2, back: true });
  assert.ok(back([20, 50])[1] < 41 && back([40, 50])[1] > 59, 'annenhver tann går motsatt vei');
});

test('ingen trekk bretter fargen, så linjer aldri krysser hverandre', () => {
  const rng = createRng(3);
  for (const pattern of MARBLE_PATTERNS) for (const deep of [0.7, 1.5]) for (const f of marbleMoves(pattern, b, { gap: 9, deep, rng, natural: 1 })) {
    for (let i = 0; i < 300; i++) {
      const g = growth(f, [rng.range(0, 190), rng.range(0, 277)]);
      assert.ok(Math.abs(g - 1) < 0.05, `${pattern} ${deep}: ${g}`);
    }
  }
  const spin = curls([{ x: 0, y: 0, size: 10, turn: 5 }]);
  assert.deepEqual(spin([20, 0]), [20, 0]);
  assert.ok(Math.abs(Math.hypot(...spin([3, 4])) - 5) < 1e-9);
});

test('dråpene dekker badet, med alle fargene', () => {
  const list = sprinkle(b, { size: 15, colors: 4, rng: createRng(2) });
  assert.deepEqual([...new Set(list.map((d) => d.color))], [0, 1, 2, 3]);
  for (const [x, y] of [[0, 0], [190, 0], [0, 277], [190, 277], [95, 138]]) assert.ok(list.some((d) => Math.hypot(d.x - x, d.y - y) < 40));
});

test('alle mønstre, utgangspunkt og ytterverdier tegner på arket, og hvert mønster er forskjellig', () => {
  const seen = new Set();
  const list = [...MARBLE_PATTERNS.map((pattern) => ({ pattern })), ...G.meta.starts.map((s) => s.params).filter((p) => !p.source), { combMm: 3, dropMm: 6, minGapMm: 1 }, { dropMm: 60, combMm: 30, deepPct: 150, turnDeg: 45 }, { marbleFill: 'parallel', partLayers: false, colors: 5 }, { pattern: 'hatip', fantasy: 100, handPct: 100, unrestPct: 100 }];
  for (const params of list) {
    const r = draw(params);
    const m = r.paper.boundsMm;
    assert.ok(lines(r).length > 5, JSON.stringify(params));
    for (const pl of lines(r)) for (const [x, y] of pl) assert.ok(x > m.x - 0.1 && y > m.y - 0.1 && x < m.x + m.w + 0.1 && y < m.y + m.h + 0.1, JSON.stringify(params));
    if (Object.keys(params).join() === 'pattern') seen.add(JSON.stringify(r.layers));
  }
  assert.equal(seen.size, MARBLE_PATTERNS.length);
  assert.deepEqual(draw().layers, draw().layers);
  assert.notDeepEqual(draw({ marbleVariation: 2 }).layers, draw().layers);
  assert.equal(draw({ colors: 5 }).layers.length, 5);
});

test('et foto av marmorert papir leses, og et eget foto kan tegnes med linjene', () => {
  for (const kind of ['marbledPaper', 'turkishPaper']) {
    const r = draw({ source: 'photo' }, naturalDemo(kind));
    const info = r.layers[0].photo;
    assert.ok(info.marbled && info.veins > 15, `${kind}: ${info.veins}`);
  }
  const [W, H] = [120, 170];
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) for (let c = 0; c < 3; c++) data[(y * W + x) * 4 + c] = 10;
  const start = G.meta.starts.find((s) => s.params.source === 'motif').params;
  const r = draw({ ...start, palePct: 0 }, { id: 'halv', width: W, height: H, data });
  const mid = r.paper.boundsMm.x + r.paper.boundsMm.w / 2;
  const side = [0, 0];
  for (const pl of lines(r)) for (const [x] of pl) side[x < mid ? 0 : 1]++;
  assert.ok(side[0] > side[1] * 8, side.join());
});
