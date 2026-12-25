// Penselen som forsterker og demper områder i bildet (Urtica 25. des.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createToneMask, paintTone, applyTone, countTone } from '../core/toneBrush.js';

// 100×60 bilde: venstre halvdel mellomgrå (128), høyre halvdel hvit, en svart stripe øverst
function makeImage() {
  const W = 100, H = 60, px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y * W + x) * 4;
    const v = y < 5 ? 0 : x < 50 ? 128 : 255;
    px[k] = px[k + 1] = px[k + 2] = v; px[k + 3] = 255;
  }
  return { W, H, px };
}
const lum = (px, W, x, y) => { const k = (y * W + x) * 4; return Math.round(0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2]); };
function stroke(mask, ax, ay, bx, by, r, opts) {
  const cov = new Float32Array(mask.data.length);
  const snap = mask.data.slice();
  paintTone(mask, cov, snap, ax, ay, bx, by, r, opts);
  countTone(mask);
}

test('forsterk gjør området mørkere, demp lysere, resten er urørt', () => {
  const { W, H, px } = makeImage();
  const m = createToneMask(W, H);
  stroke(m, 25, 30, 25, 30, 8, { mode: 'up', strength: 0.8, softness: 0 });
  stroke(m, 25, 50, 25, 50, 6, { mode: 'down', strength: 1, softness: 0 });
  const out = applyTone(px, W, H, m);
  assert.ok(lum(out, W, 25, 30) < 100, 'forsterket grå blir mørkere');
  assert.ok(lum(out, W, 25, 50) > 230, 'dempet grå blir nesten hvit');
  assert.equal(lum(out, W, 80, 30), 255, 'umalt hvitt er urørt');
  assert.equal(lum(out, W, 10, 20), 128, 'umalt grått er urørt');
});

test('helt hvitt får en jevn tone, men aldri mørkere enn motivets mørkeste', () => {
  const { W, H, px } = makeImage();
  const m = createToneMask(W, H);
  stroke(m, 75, 30, 75, 30, 10, { mode: 'up', strength: 1, softness: 0 });
  const out = applyTone(px, W, H, m);
  const v = lum(out, W, 75, 30);
  assert.ok(v < 250, 'hvitt får tone');
  assert.ok(v > 60, 'men blir ikke svart');
});

test('ett strøk over seg selv blir ikke sterkere, myk kant gir overgang, fjern maling nullstiller', () => {
  const { W, H } = makeImage();
  const m = createToneMask(W, H);
  const cov = new Float32Array(m.data.length);
  const snap = m.data.slice();
  paintTone(m, cov, snap, 20, 30, 40, 30, 6, { mode: 'up', strength: 0.5, softness: 0.8 });
  paintTone(m, cov, snap, 40, 30, 20, 30, 6, { mode: 'up', strength: 0.5, softness: 0.8 });
  const mid = m.data[Math.round(30 * m.sy) * m.w + Math.round(30 * m.sx)];
  assert.ok(Math.abs(mid - 0.5) < 0.02, `midten ${mid}`);
  const edge = m.data[Math.round(35 * m.sy) * m.w + Math.round(30 * m.sx)];
  assert.ok(edge > 0 && edge < 0.5, `kanten ${edge}`);
  stroke(m, 30, 30, 30, 30, 20, { mode: 'erase', strength: 1, softness: 0 });
  assert.equal(countTone(m), 0);
});

test('Apple Pencil: lett trykk gir svakere strøk, fargetonen beholdes', () => {
  const W = 40, H = 40, px = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { px[i * 4] = 200; px[i * 4 + 1] = 120; px[i * 4 + 2] = 60; px[i * 4 + 3] = 255; }
  const m = createToneMask(W, H);
  stroke(m, 20, 20, 20, 20, 8, { mode: 'up', strength: 1, softness: 0, pressure: 0.3 });
  const t = m.data[20 * m.w + 20];
  assert.ok(Math.abs(t - 0.3) < 0.01);
  const out = applyTone(px, W, H, m);
  const k = (20 * W + 20) * 4;
  assert.ok(out[k] < 200 && out[k] > out[k + 1] && out[k + 1] > out[k + 2], 'rød > grønn > blå som før');
});
