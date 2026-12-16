import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createImageSampler, computePlacement } from '../core/imageSampler.js';
import { gaussianBlur, sobel } from '../core/imageFilters.js';
import { runPipeline } from '../core/pipeline.js';
import { getGenerator } from '../generators/index.js';
import { defaultGlobals } from '../core/settings.js';

// Horisontal gradient: sort til venstre, hvit til høyre
function gradientImage(w = 100, h = 50) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = Math.round((x / (w - 1)) * 255);
      const i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  return { id: 'grad', data, width: w, height: h };
}

const neutral = { contrast: 1, blurRadiusPx: 0, sharpenAmount: 0, whiteCutoff: 1, blackClip: 0 };

test('plassering: cover fyller, contain passer inn, speiling', () => {
  const b = { x: 10, y: 10, w: 100, h: 100 };
  const cover = computePlacement(200, 100, b, { scaleMode: 'cover' });
  assert.equal(cover.h, 100);
  assert.equal(cover.w, 200);
  const contain = computePlacement(200, 100, b, { scaleMode: 'contain' });
  assert.equal(contain.w, 100);
  assert.equal(contain.h, 50);
});

test('sampler: mørkhet følger gradienten og utenfor bildet er hvitt', () => {
  const b = { x: 0, y: 0, w: 100, h: 50 };
  const s = createImageSampler(gradientImage(), b, { ...neutral, scaleMode: 'stretch' });
  assert.ok(s.sampleDarkness(2, 25) > 0.9);
  assert.ok(s.sampleDarkness(98, 25) < 0.1);
  assert.ok(Math.abs(s.sampleBrightness(50, 25) - 0.5) < 0.05);
  assert.equal(s.sampleBrightness(-20, 25), 1);
  // Gradient peker mot lysere (høyre)
  const g = s.sampleGradient(50, 25);
  assert.ok(g.gx > 0 && Math.abs(g.angle) < 0.2);
  const f = createImageSampler(gradientImage(), b, { ...neutral, scaleMode: 'stretch', flipHorizontal: true });
  assert.ok(f.sampleDarkness(98, 25) > 0.9);
  assert.ok(f.sampleGradient(50, 25).gx < 0);
});

test('tone: invert og kontrast', () => {
  const b = { x: 0, y: 0, w: 100, h: 50 };
  const inv = createImageSampler(gradientImage(), b, { ...neutral, scaleMode: 'stretch', invert: true });
  assert.ok(inv.sampleDarkness(98, 25) > 0.9);
  const hi = createImageSampler(gradientImage(), b, { ...neutral, scaleMode: 'stretch', contrast: 3 });
  assert.ok(hi.sampleDarkness(30, 25) > 0.9);
});

test('blekkbuffer lyses opp langs linjer', () => {
  const b = { x: 0, y: 0, w: 100, h: 50 };
  const s = createImageSampler(gradientImage(), b, { ...neutral, scaleMode: 'stretch' });
  const ink = s.createInkBuffer(1);
  const before = ink.lineScore(0, 25, 30, 25);
  ink.lightenLine(0, 25, 30, 25, 0.5);
  assert.ok(ink.lineScore(0, 25, 30, 25) < before - 0.4);
  assert.ok(ink.mean() > 0);
});

test('filtre: blur bevarer gjennomsnitt, sobel finner kant', () => {
  const w = 20, h = 20;
  const src = new Float32Array(w * h).map((_, i) => ((i % w) < 10 ? 0 : 1));
  const bl = gaussianBlur(src, w, h, 2);
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(Math.abs(mean(bl) - mean(src)) < 0.01);
  const { mag } = sobel(src, w, h);
  assert.ok(mag[5 * w + 10] > 0.9 && mag[5 * w + 3] < 0.01);
});

test('SquiggleCam: mer blekk i mørke områder, innenfor marg', () => {
  const gen = getGenerator('squiggleCam');
  const globals = { ...defaultGlobals(), seed: 1, blurRadiusPx: 0, scaleMode: 'stretch' };
  const r = runPipeline({ generator: gen, params: Object.fromEntries(gen.meta.params.map((d) => [d.key, d.default])), globals, inputs: { image: gradientImage(200, 100) } });
  const { x, y, w, h } = r.paper.boundsMm;
  let left = 0, right = 0;
  for (const l of r.layers)
    for (const pl of l.polylines)
      for (let i = 1; i < pl.length; i++) {
        const [px, py] = pl[i];
        assert.ok(px >= x - 1e-6 && px <= x + w + 1e-6 && py >= y - 1e-6 && py <= y + h + 1e-6);
        const d = Math.hypot(px - pl[i - 1][0], py - pl[i - 1][1]);
        if (px < x + w / 2) left += d; else right += d;
      }
  assert.ok(left > right * 1.3, `${left} vs ${right}`);
  // Uten bilde: tomt resultat, ingen krasj
  const none = runPipeline({ generator: gen, params: {}, globals });
  assert.equal(none.missingImage, true);
});

// Mørk sirkel på hvit bakgrunn
function circleImage(w = 200, h = 200) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const inside = Math.hypot(x - w / 2, y - h / 2) < w * 0.3;
      const i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = inside ? 20 : 255;
      data[i + 3] = 255;
    }
  return { id: 'circle', data, width: w, height: h };
}

test('Foto-til-skisse: konturpasset finner sirkelens omriss for alle stiler og metoder', () => {
  const gen = getGenerator('photoSketch');
  const defaults = Object.fromEntries(gen.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
  const globals = { ...defaultGlobals(), seed: 3, paperFormat: 'A5', scaleMode: 'contain' };
  for (const [name, preset] of Object.entries(gen.meta.presets)) {
    for (const method of ['dog', 'canny', 'sobel']) {
      const params = { ...defaults, ...preset, edgeMethod: method, sketchPreset: name, enableShadingPass: false, enableDetailPass: false };
      const r = runPipeline({ generator: gen, params, globals, inputs: { image: circleImage() } });
      const layer = r.layers.find((l) => l.layerIndex === 0);
      assert.ok(layer && layer.name === 'Kontur', `${name}/${method}: konturlag`);
      // Sirkel: radius 0.3 * bildebredde; bildet er 'contain' i A5-tegneområdet (118 mm bredt)
      const b = r.paper.boundsMm;
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const R = 0.3 * Math.min(b.w, b.h);
      let near = 0, total = 0;
      for (const pl of layer.polylines) for (const [x, y] of pl) {
        total++;
        if (Math.abs(Math.hypot(x - cx, y - cy) - R) < 3 + (preset.handJitterMm + preset.wobbleAmplitudeMm + preset.outlineOvershootMm) * 1.5) near++;
      }
      assert.ok(total > 20, `${name}/${method}: punkter ${total}`);
      assert.ok(near / total > 0.85, `${name}/${method}: ${near}/${total} nær omrisset`);
      const drawn = r.stats.total.drawMm;
      const circ = 2 * Math.PI * R;
      assert.ok(drawn > circ * 0.6 * preset.outlinePasses && drawn < circ * 1.6 * preset.outlinePasses + 20, `${name}/${method}: lengde ${drawn.toFixed(0)} vs omkrets ${circ.toFixed(0)}`);
    }
  }
});

// Mykt gradient-bilde med mørk sirkel: gir skygger
function shadedImage(w = 160, h = 200) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const r = Math.hypot(x - w / 2, y - h / 2) / (w * 0.45);
      const v = Math.round(255 * Math.min(1, Math.max(0, r)));
      const i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  return { id: 'shade', data, width: w, height: h };
}

test('Foto-til-skisse: skyggepasset gir mer blekk i mørke partier for alle stiler', () => {
  const gen = getGenerator('photoSketch');
  const defaults = Object.fromEntries(gen.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
  const globals = { ...defaultGlobals(), seed: 5, paperFormat: 'A5', scaleMode: 'contain' };
  for (const style of ['contour-flow', 'cross-hatch', 'scribble', 'greedy-long-line', 'mixed']) {
    const params = { ...defaults, shadingStyle: style, enableOutlinePass: false };
    const r = runPipeline({ generator: gen, params, globals, inputs: { image: shadedImage() } });
    const layer = r.layers[0];
    assert.ok(layer && layer.polylines.length > 5, `${style}: strøk`);
    const b = r.paper.boundsMm;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const R = 0.45 * Math.min(b.w, b.h * 0.8);
    let inner = 0, outer = 0;
    for (const pl of layer.polylines)
      for (let i = 1; i < pl.length; i++) {
        const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
        const rr = Math.hypot(pl[i][0] - cx, pl[i][1] - cy) / R;
        if (rr < 0.4) inner += d; else if (rr > 0.6 && rr < 1) outer += d;
      }
    // Indre sirkel (r<0.4) har mindre areal enn ringen, men skal likevel ha mer blekk per areal
    const innerDensity = inner / (0.16), outerDensity = outer / (1 - 0.36);
    assert.ok(innerDensity > outerDensity * 1.3, `${style}: ${innerDensity.toFixed(0)} vs ${outerDensity.toFixed(0)}`);
  }
});

test('Foto-til-skisse: kontur og skygge på hvert sitt lag', () => {
  const gen = getGenerator('photoSketch');
  const defaults = Object.fromEntries(gen.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
  const r = runPipeline({ generator: gen, params: defaults, globals: { ...defaultGlobals(), seed: 1 }, inputs: { image: circleImage() } });
  assert.deepEqual(r.layers.map((l) => l.name), ['Kontur', 'Skygge']);
  const one = runPipeline({ generator: gen, params: { ...defaults, separateOutlineAndShadingLayers: false }, globals: { ...defaultGlobals(), seed: 1 }, inputs: { image: circleImage() } });
  assert.equal(one.layers.length, 1);
});

test('beskjæring: venstre halvdel kuttet gir bare lyse toner igjen', () => {
  const b = { x: 0, y: 0, w: 100, h: 50 };
  const s = createImageSampler(gradientImage(), b, { ...neutral, scaleMode: 'stretch', cropLeftPct: 45 });
  assert.equal(s.width, 55);
  assert.ok(s.sampleDarkness(2, 25) < 0.6);
  assert.ok(s.sampleDarkness(98, 25) < 0.1);
});

test('Marching Squares: sirkel gir én lukket kontur med riktig areal', async () => {
  const { isolines, polygonArea } = await import('../core/marchingSquares.js');
  const cols = 60, rows = 60, cell = 1;
  const data = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) data[j * cols + i] = 20 - Math.hypot(i + 0.5 - 30, j + 0.5 - 30);
  const lines = isolines({ cols, rows, data, cellMm: cell, x0: 0, y0: 0 }, 0, { padValue: -100 });
  assert.equal(lines.length, 1);
  const a = polygonArea(lines[0]);
  assert.ok(Math.abs(a - Math.PI * 400) < 15, `areal ${a}`);
});

test('Vektorisering: alle moduser gir linjer innenfor marg, farger får egne lag og farge', () => {
  const gen = getGenerator('vectorize');
  const defaults = Object.fromEntries(gen.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
  const globals = { ...defaultGlobals(), seed: 2, paperFormat: 'A5', scaleMode: 'contain' };
  // Fargebilde: rød sirkel og blå firkant på hvit bakgrunn
  const w = 120, h = 160, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    let c = [255, 255, 255];
    if (Math.hypot(x - 40, y - 50) < 25) c = [220, 30, 30];
    if (x > 60 && x < 110 && y > 90 && y < 150) c = [30, 40, 200];
    data.set([...c, 255], i);
  }
  const image = { id: 'col', data, width: w, height: h };
  for (const mode of ['threshold', 'multilevel', 'edges', 'color']) {
    for (const fillMode of ['none', 'hatch', 'cross-hatch']) {
      const r = runPipeline({ generator: gen, params: { ...defaults, mode, fillMode }, globals, inputs: { image } });
      assert.ok(r.stats.total.polylines > 0, `${mode}/${fillMode}`);
      const { x, y, w: bw, h: bh } = r.paper.boundsMm;
      for (const l of r.layers) for (const pl of l.polylines) for (const [px, py] of pl)
        assert.ok(px >= x - 1e-6 && px <= x + bw + 1e-6 && py >= y - 1e-6 && py <= y + bh + 1e-6);
      if (mode === 'color') {
        assert.equal(r.layers.length, 2, 'to farger utenom papiret');
        assert.ok(r.layers.every((l) => /^#[0-9a-f]{6}$/.test(l.color) && l.color !== '#111111'));
      }
    }
  }
});

test('tilpass tegneområdet til bildet: liggende bilde på stående ark gir bredt, lavt område', async () => {
  const { fitBoundsToImage } = await import('../core/imageSampler.js');
  const b = fitBoundsToImage({ x: 20, y: 20, w: 170, h: 257 }, 400, 200, {});
  assert.equal(b.w, 170);
  assert.equal(b.h, 85);
  assert.equal(b.y, 20 + (257 - 85) / 2);
  const gen = getGenerator('squiggleCam');
  const r = runPipeline({ generator: gen, params: Object.fromEntries(gen.meta.params.map((d) => [d.key, d.default])), globals: { ...defaultGlobals(), fitAreaToImage: true }, inputs: { image: gradientImage(200, 100) } });
  assert.ok(Math.abs(r.paper.boundsMm.w / r.paper.boundsMm.h - 2) < 1e-6);
});

test('Foto-til-skisse pass 3: uttoning fjerner strøk langt fra fokus, men ikke i fokus', () => {
  const gen = getGenerator('photoSketch');
  const defaults = Object.fromEntries(gen.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
  const globals = { ...defaultGlobals(), seed: 5, paperFormat: 'A5', scaleMode: 'contain' };
  const base = { ...defaults, enableShadingPass: true, enableOutlinePass: false };
  const off = runPipeline({ generator: gen, params: { ...base, enableDetailPass: false }, globals, inputs: { image: circleImage() } });
  const on = runPipeline({
    generator: gen,
    params: { ...base, enableDetailPass: true, focusCenterX: 0.5, focusCenterY: 0.5, focusRadiusRatio: 0.15, vignetteFade: 1, detailBoost: 0 },
    globals,
    inputs: { image: circleImage() },
  });
  const b = off.paper.boundsMm;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = (0.15 * Math.hypot(b.w, b.h)) / 2;
  const count = (r, inside) => {
    let n = 0;
    for (const l of r.layers) for (const pl of l.polylines) for (const [x, y] of pl) if ((Math.hypot(x - cx, y - cy) <= R * 0.9) === inside) n++;
    return n;
  };
  assert.ok(count(on, false) < count(off, false) * 0.5, 'mye mindre utenfor fokus');
  assert.ok(count(on, true) > count(off, true) * 0.6, 'fokus beholdes');
});
