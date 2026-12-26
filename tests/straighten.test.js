// Oppretting av skjeve foto (core/straighten.js), målt mot flater som er «fotografert» av et regnet kamera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skewDemo } from '../core/skewDemo.js';
import { FIX_MODES, cleanFix, defaultFix, goodQuad, planFix, quadMap, quadRatio, shrink, startPoints, straighten } from '../core/straighten.js';

const [W, H] = [900, 1200];
/** Et kamera med brennvidde f som ser på en flate som heller (rx, ry i grader). Gir bildepunktet for (x, y) på flaten. */
function camera({ f = 950, rx = 0, ry = 0, away = 3 } = {}) {
  const [a, b] = [(rx * Math.PI) / 180, (ry * Math.PI) / 180];
  return (x, y, z = 0) => {
    const [y1, z1] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    const [x2, z2] = [x * Math.cos(b) + z1 * Math.sin(b), -x * Math.sin(b) + z1 * Math.cos(b)];
    return [W / 2 + (f * x2) / (z2 + away), H / 2 + (f * y1) / (z2 + away)];
  };
}
const frac = (list) => list.map(([x, y]) => [x / W, y / H]);
const paint = (fn) => {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data.set([...fn(x + 0.5, y + 0.5), 255], (y * W + x) * 4);
  return { data, width: W, height: H };
};

test('fire hjørner: projeksjonen treffer hjørnene og midten', () => {
  const see = camera({ rx: 50, ry: 20 });
  const q = [[-1, -0.7], [1, -0.7], [1, 0.7], [-1, 0.7]].map((p) => see(...p));
  const f = quadMap(q);
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5], [0.2, 0.8]]) {
    const [a, b] = [f(u, v), see(u * 2 - 1, (v * 2 - 1) * 0.7)];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6);
  }
});

test('fire hjørner: riktig forhold mellom høyde og bredde blir funnet fra bildet', () => {
  for (const ratio of [0.5, 0.7071, 1, 1.4142, 2]) for (const [rx, ry] of [[45, 0], [50, 20], [35, -30], [0, 40], [0, 0]]) {
    const s = 0.8 / Math.max(1, ratio);
    const q = [[-s, -s * ratio], [s, -s * ratio], [s, s * ratio], [-s, s * ratio]].map((p) => camera({ rx, ry, f: 900 })(...p));
    const got = quadRatio(q, W, H);
    const slack = rx && ry ? 0.01 : 0.12; // med bare én helning må brennvidden gjettes
    assert.ok(Math.abs(got / ratio - 1) < slack, `${ratio} ${rx} ${ry}: ${got}`);
  }
});

test('fire hjørner: et rutenett på skrå blir rett igjen', () => {
  const see = camera({ rx: 48, ry: 15 });
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((p) => see(...p));
  // Tilbake fra bildet til flaten: firkanten fylles med ruter
  const f = quadMap(q);
  const img = { data: new Uint8ClampedArray(W * H * 4).fill(200), width: W, height: H };
  for (let v = 0; v < 1; v += 1 / 1600) for (let u = 0; u < 1; u += 1 / 1600) {
    const [x, y] = f(u, v);
    const dark = (Math.floor(u * 8) + Math.floor(v * 8)) % 2 ? 20 : 235;
    img.data.set([dark, dark, dark, 255], (Math.floor(y) * W + Math.floor(x)) * 4);
  }
  const out = straighten(img, { ...defaultFix('quad'), pts: frac(q) });
  assert.ok(Math.abs(out.width / out.height - 1) < 0.02, `${out.width} ${out.height}`);
  let right = 0;
  let n = 0;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (const [a, b] of [[0.3, 0.3], [0.7, 0.3], [0.5, 0.7]]) {
    const [x, y] = [Math.floor(((i + a) / 8) * out.width), Math.floor(((j + b) / 8) * out.height)];
    if (out.data[(y * out.width + x) * 4] < 128 === ((i + j) % 2 === 1)) right++;
    n++;
  }
  assert.equal(right, n);
});

test('sirkel: en oval blir rund, og bare det som er inni kan beholdes', () => {
  const [cx, cy, a, b, t] = [430, 560, 260, 150, 0.5];
  const img = paint((x, y) => {
    const [u, v] = [(x - cx) * Math.cos(t) + (y - cy) * Math.sin(t), -(x - cx) * Math.sin(t) + (y - cy) * Math.cos(t)];
    return Math.hypot(u / a, v / b) < 1 ? [40, 40, 40] : [170, 170, 170];
  });
  const pts = frac([[cx, cy], [cx + a * Math.cos(t), cy + a * Math.sin(t)], [cx - b * Math.sin(t), cy + b * Math.cos(t)]]);
  for (const around of [0, 30]) {
    const out = straighten(img, { ...defaultFix('circle'), pts, around });
    assert.equal(out.width, out.height);
    const R = out.width / 2 / (1 + around / 100);
    for (let i = 0; i < 40; i++) {
      const ang = (i / 40) * Math.PI * 2;
      const lum = (r) => out.data[(Math.floor(out.height / 2 + r * Math.sin(ang)) * out.width + Math.floor(out.width / 2 + r * Math.cos(ang))) * 4];
      assert.ok(lum(R * 0.96) < 60);
      if (around) assert.ok(lum(R * 1.05) > 150);
    }
  }
  const cut = straighten(img, { ...defaultFix('circle'), pts, round: true });
  assert.deepEqual([...cut.data.slice(0, 3)], [255, 255, 255]);
});

test('fat: kanten brettes ut til en rett frise, og en frise legges i ring', () => {
  // 12 felt rundt kanten på et fat
  const img = paint((x, y) => {
    const [dx, dy] = [(x - 450) / 380, (y - 600) / 380];
    const r = Math.hypot(dx, dy);
    const k = Math.floor((((Math.atan2(dx, -dy) / (2 * Math.PI)) + 1) % 1) * 12);
    return r > 0.6 && r < 1 && k % 2 ? [10, 10, 10] : [240, 240, 240];
  });
  const pts = frac([[450, 600], [830, 600], [450, 980]]);
  const out = straighten(img, { ...defaultFix('circle'), pts, result: 'strip', inner: 60 });
  assert.ok(out.width > out.height * 4);
  for (let k = 0; k < 12; k++) for (const v of [0.2, 0.5, 0.8]) {
    const lum = out.data[(Math.floor(v * out.height) * out.width + Math.floor(((k + 0.5) / 12) * out.width)) * 4];
    assert.ok(k % 2 ? lum < 60 : lum > 200, `${k} ${v} ${lum}`);
  }
  const ring = straighten(out, { ...defaultFix('ring'), inner: 60 });
  assert.equal(ring.width, ring.height);
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * Math.PI * 2;
    const lum = ring.data[(Math.floor(ring.height * (0.5 - 0.4 * Math.cos(a))) * ring.width + Math.floor(ring.width * (0.5 + 0.4 * Math.sin(a)))) * 4];
    assert.ok(k % 2 ? lum < 60 : lum > 200, `ring ${k}`);
  }
});

test('dyp skål: de skrå sidene blir bredere, og kanten ligger fast', () => {
  const pts = frac([[450, 600], [830, 600], [450, 980]]);
  const flat = planFix({ ...defaultFix('circle'), pts }, W, H);
  const deep = planFix({ ...defaultFix('circle'), pts, depth: 70 }, W, H);
  const r = (p, u) => p.at(u, 0.5)[0] - 450;
  assert.ok(Math.abs(r(flat, 1) - r(deep, 1)) < 1e-6);
  assert.ok(r(deep, 0.9) > r(flat, 0.9)); // punktet ligger lenger ut i fotoet, så feltet utenfor er strukket
  assert.ok(Math.abs(r(deep, 0.75) - (380 * Math.sin((35 * Math.PI) / 180)) / Math.sin((70 * Math.PI) / 180)) < 1e-6);
});

test('buet flate: ni punkter på en krum flate gir rette linjer', () => {
  const see = camera({ rx: 30 });
  const bent = (u, v) => see(u * 2 - 1, v * 2 - 1, 0.18 * (u * 2 - 1) ** 2);
  const pts = frac([0, 0.5, 1].flatMap((v) => [0, 0.5, 1].map((u) => bent(u, v))));
  const four = frac([bent(0, 0), bent(1, 0), bent(1, 1), bent(0, 1)]);
  const miss = (plan) => {
    let worst = 0;
    for (let v = 0.1; v < 1; v += 0.2) for (let u = 0.1; u < 1; u += 0.2) {
      const [a, b] = [plan.at(u, v), bent(u, v)];
      worst = Math.max(worst, Math.hypot(a[0] - b[0], a[1] - b[1]));
    }
    return worst;
  };
  const nine = miss(planFix({ ...defaultFix('grid'), pts }, W, H));
  const flat = miss(planFix({ ...defaultFix('quad'), pts: four }, W, H));
  assert.ok(nine < 12 && nine < flat * 0.5, `${nine} ${flat}`);
});

test('vase: like brede striper rundt blir like brede når mønsteret brettes ut', () => {
  // En rett sylinder sett rett forfra: radius 250, 12 striper på halvdelen som vises
  const img = paint((x, y) => {
    const s = (x - 450) / 250;
    if (Math.abs(s) >= 1 || y < 200 || y > 1000) return [200, 200, 200];
    return Math.floor(((Math.asin(s) + Math.PI / 2) / Math.PI) * 12) % 2 ? [20, 20, 20] : [235, 235, 235];
  });
  const side = [0, 1, 2, 3].map((i) => 200 + (800 * i) / 3);
  const pts = frac([...side.map((y) => [200, y]), ...side.map((y) => [700, y]), [450, 200], [450, 1000]]);
  const out = straighten(img, { ...defaultFix('vase'), pts, reach: 60 });
  assert.ok(Math.abs(out.height / out.width - 800 / (250 * ((2 * Math.PI) / 3))) < 0.02);
  const edges = [];
  const row = Math.floor(out.height / 2) * out.width;
  for (let x = 1; x < out.width; x++) if (out.data[(row + x) * 4] < 128 !== out.data[(row + x - 1) * 4] < 128) edges.push(x);
  const gaps = edges.slice(1).map((x, i) => x - edges[i]);
  assert.ok(edges.length >= 7 && Math.max(...gaps) - Math.min(...gaps) <= 4, `${gaps}`);
});

test('alle måter: startpunktene virker, bildet kan dreies, og dårlige punkter avvises', () => {
  const img = paint((x, y) => [x / 4, y / 5, 90]);
  for (const mode of FIX_MODES) {
    const fix = defaultFix(mode, W, H);
    assert.equal(fix.pts.length, startPoints(mode).length);
    const out = straighten(img, fix, 300);
    assert.ok(out && Math.max(out.width, out.height) <= 300 && out.data.length === out.width * out.height * 4, mode);
    const turned = straighten(img, { ...fix, turn: 1 }, 300);
    assert.deepEqual([turned.width, turned.height], [out.height, out.width]);
    // Øverst til venstre havner øverst til høyre
    assert.deepEqual([...turned.data.slice((turned.width - 1) * 4, turned.width * 4)], [...out.data.slice(0, 4)], mode);
    assert.ok(planFix(fix, W, H).lines.every((l) => l.length > 1));
  }
  const crossed = [[0.1, 0.1], [0.9, 0.9], [0.9, 0.1], [0.1, 0.9]];
  assert.equal(goodQuad(crossed.map(([u, v]) => [u * W, v * H])), false);
  assert.equal(straighten(img, { ...defaultFix('quad'), pts: crossed }), null);
});

test('testbildene: fasiten gir rett form, og midten av fatet kan settes for seg', () => {
  for (const mode of ['quad', 'grid']) {
    const d = skewDemo(mode, 450, 500);
    const plan = planFix({ ...defaultFix(mode), pts: d.truth.pts }, d.width, d.height);
    assert.ok(Math.abs(plan.h / plan.w / d.truth.ratio - 1) < (mode === 'quad' ? 0.03 : 0.12), `${mode} ${plan.h / plan.w}`);
  }
  // Ringen innerst på kanten skal være rund: tonen langs den er jevnt mørk bare når midten er riktig
  const d = skewDemo('circle', 900, 1000);
  const dark = (centre) => {
    const out = straighten(d, { ...defaultFix('circle'), pts: d.truth.pts, centre });
    const c = out.width / 2;
    return Array.from({ length: 90 }, (_, i) => out.data[(Math.floor(c + 0.6 * c * Math.sin(i * 0.07)) * out.width + Math.floor(c + 0.6 * c * Math.cos(i * 0.07))) * 4]).filter((v) => v < 160).length;
  };
  assert.ok(dark(true) > 80 && dark(false) < 40, `${dark(true)} ${dark(false)}`);
  const vase = skewDemo('vase', 450, 500);
  assert.ok(straighten(vase, { ...defaultFix('vase'), pts: vase.truth.pts }, 300));
});

test('lagret oppsett ryddes, og forminsking holder på tonen', () => {
  assert.equal(cleanFix(null), null);
  assert.equal(cleanFix({ mode: 'noe' }), null);
  const c = cleanFix({ mode: 'quad', pts: [[1]], around: 900, turn: -1, round: 'ja' });
  assert.deepEqual([c.pts.length, c.around, c.turn, c.round], [4, 100, 3, false]);
  const s = shrink(paint(() => [100, 150, 200]), 300);
  assert.deepEqual([s.width, s.height, ...s.data.slice(0, 4)], [225, 300, 100, 150, 200, 255]);
});
