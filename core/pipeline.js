// core/pipeline.js
// Hele kjeden fra generator til plotteklare lag: generer -> klipp -> optimaliser -> statistikk.
// DOM-fri, slik at den samme koden kan kjøres i core/worker.js senere.

import { createRng, hashSeed } from './prng.js';
import { createNoise } from './noise.js';
import { createPaper } from './paper.js';
import { clipLayers } from './clipper.js';
import { buildFrame, buildRegistrationMarks } from './frame.js';
export { buildRegistrationMarks };
import { buildSignature } from './signature.js';
import { distributeLayers } from './layerDistribution.js';
import { shapeRings, shapeOutline, clipToShape } from './shapes.js';
import { applyStrokeEffects } from './strokeEffects.js';
import { applyGlobalFill } from './globalFill.js';
import { optimizeLayers, computeStats } from './optimizer.js';
import { applyPenBefore, applyPenAfter, penAllowsReverse } from './penTypes.js';
import { createImageSampler, IMAGE_PARAM_KEYS, fitBoundsToImage, cropRect } from './imageSampler.js';
import { buildMapContext } from './mapContext.js';
import { maskPolygon, clipToConvex, mapDecorations } from './mapGeometry.js';

// Bufrer siste bildemotor: forbehandling (blur, skarphet) skal ikke kjøres på nytt
// når bare generator-parametere endres.
let samplerCache = { key: null, sampler: null };

function getSampler(image, boundsMm, globals) {
  if (!image) return null;
  const settings = {};
  for (const k of IMAGE_PARAM_KEYS) if (k in globals) settings[k] = globals[k];
  const key = JSON.stringify([image.id ?? image.width + 'x' + image.height, boundsMm, settings]);
  if (samplerCache.key !== key) {
    samplerCache = { key, sampler: createImageSampler(image, boundsMm, settings) };
  }
  return samplerCache.sampler;
}

/** Største antall plottelag totalt (også med lagstabel). */
export const MAX_LAYERS = 12;

export const DEFAULT_LAYER_COLORS = ['#111111', '#d6336c', '#1c7ed6', '#2b8a3e', '#f08c00', '#7048e8'];

/**
 * @param {object} o
 * @param {{ generate: Function, meta: object }} o.generator
 * @param {object} o.params      Generatorens egne parametere
 * @param {object} o.globals     Globale innstillinger (papir, seed, optimalisering ...)
 * @param {object} [o.inputs]    { image: {id,data,width,height}, mapData, audioData }
 * @param {Function} [o.onProgress]  kalles med 0..1 (generatorer rapporterer via ctx.progress)
 */
export function runPipeline({ generator, params, globals, inputs = {}, onProgress = null, stack = null }) {
  // Lagstabel: flere generatorer oppå hverandre, hver med egne innstillinger og egne lag.
  // Uten stabel er det én oppføring (generator + params).
  const entries = (stack && stack.length ? stack : [{ generator, params }]).filter((e) => e && e.generator);
  const usesImage = entries.some((e) => e.generator.meta.usesImage);
  const t0 = now();
  const paper = createPaper({
    format: globals.paperFormat,
    orientation: globals.orientation,
    customWidthMm: globals.paperCustomWidthMm,
    customHeightMm: globals.paperCustomHeightMm,
    margins: {
      top: globals.marginTopMm,
      right: globals.marginRightMm,
      bottom: globals.marginBottomMm,
      left: globals.marginLeftMm,
    },
  });

  // Flere kopier på ett ark (multi-up): arket deles i celler, og tegningen lages i første celle
  const grid = multiUpCells(paper.boundsMm, globals);
  const cell0 = grid.cells[0];
  let drawBounds = cell0;

  // Bildegeneratorer: tilpass tegneområdet til bildets format (ingenting av bildet kuttes)
  if (usesImage && inputs.image && globals.fitAreaToImage) {
    drawBounds = fitBoundsToImage(cell0, inputs.image.width, inputs.image.height, globals);
  }
  if (grid.cells.length === 1) {
    paper.boundsMm = drawBounds;
    paper.margins = { top: drawBounds.y, left: drawBounds.x, right: paper.widthMm - drawBounds.x - drawBounds.w, bottom: paper.heightMm - drawBounds.y - drawBounds.h };
  }

  const seed = globals.seed >>> 0;
  const layerCount = Math.max(1, Math.min(6, Math.round(globals.layerCount ?? 1)));
  const colors = globals.layerColors || DEFAULT_LAYER_COLORS;

  const imageSampler = usesImage ? getSampler(inputs.image, drawBounds, globals) : null;
  if (usesImage && !imageSampler) {
    return { paper, layers: [], stats: computeStats([]), timing: { generateMs: 0, postMs: 0 }, missingImage: true };
  }

  let lastReport = 0;
  const report = (f) => {
    if (!onProgress) return;
    const t = now();
    if (t - lastReport < 60 && f < 1) return;
    lastReport = t;
    onProgress(Math.max(0, Math.min(1, f)));
  };

  const usesMap = entries.some((e) => e.generator.meta.usesMap);
  const mapCtx = usesMap && inputs.mapData ? trackSources(buildMapContext(inputs.mapData, globals, drawBounds)) : null;
  if (usesMap && !mapCtx) {
    return { paper, layers: [], stats: computeStats([]), timing: { generateMs: 0, postMs: 0 }, missingMap: true };
  }

  const variants = grid.cells.length > 1 && !!globals.multiUpVariants;
  const runs = variants ? grid.cells.length : 1;
  const copies = [];
  for (let c = 0; c < runs; c++) {
    const runSeed = c === 0 ? seed : hashSeed(seed, 5000 + c) >>> 0;
    let layers = generateAll({
      entries,
      paper,
      boundsMm: drawBounds,
      seed: runSeed,
      layerCount,
      colors,
      imageSampler,
      inputs,
      mapCtx,
      progress: (f) => report((c + f) / runs),
    });
    // Fyll: lukkede former, formen eller hele området (design, fyll eller begge)
    layers = applyGlobalFill(layers, globals, drawBounds, runSeed, colors);
    // Streffekter (forstyrrelser, avrunding, noder, doble streker) for alle algoritmer
    layers = applyStrokeEffects(layers, globals, drawBounds, runSeed, colors);
    if (globals.enableClipping !== false) layers = clipLayers(layers, drawBounds);
    // Kartmaske: sirkel eller sekskant
    const mask = mapCtx ? maskPolygon(globals.maskShape, drawBounds) : null;
    if (mask) layers = layers.map((l) => ({ ...l, polylines: clipToConvex(l.polylines, mask) }));
    // Form som avgrenser mønsteret (sirkel, hjerte, stjerne ...)
    layers = applyShape(layers, globals, drawBounds, runSeed, colors);
    // Lagfordeling: linjene fordeles på pennene etter valgt regel
    if (globals.layerDistribution && globals.layerDistribution !== 'generator') {
      layers = distributeLayers(layers, globals.layerDistribution, layerCount, drawBounds, runSeed, colors);
    }
    if (mapCtx) {
      const extra = [];
      if (globals.maskOutline) extra.push(mask ? [...mask, mask[0]] : [[drawBounds.x, drawBounds.y], [drawBounds.x + drawBounds.w, drawBounds.y], [drawBounds.x + drawBounds.w, drawBounds.y + drawBounds.h], [drawBounds.x, drawBounds.y + drawBounds.h], [drawBounds.x, drawBounds.y]]);
      extra.push(...mapDecorations(mapCtx.view, paper, drawBounds, { ...globals, title: mapCtx.name, sources: mapCtx.usedSources }));
      if (extra.length) {
        const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
        layers.push({ layerIndex: idx, name: 'Kartinfo', color: colors[idx % colors.length], polylines: extra });
      }
    }
    copies.push(layers);
  }
  const t1 = now();

  // Flytt kopiene på plass i hver celle
  let layers;
  if (grid.cells.length === 1) layers = copies[0];
  else {
    const byIdx = new Map();
    grid.cells.forEach((cell, k) => {
      const dx = cell.x - cell0.x;
      const dy = cell.y - cell0.y;
      for (const l of copies[variants ? k : 0]) {
        if (!byIdx.has(l.layerIndex)) byIdx.set(l.layerIndex, { ...l, polylines: [] });
        const t = byIdx.get(l.layerIndex);
        for (const pl of l.polylines) t.polylines.push(pl.map(([x, y]) => [x + dx, y + dy]));
      }
    });
    layers = [...byIdx.values()].sort((a, b) => a.layerIndex - b.layerIndex);
  }

  // Ramme legges til etter klipping, siden den ligger utenfor tegneområdet
  if (globals.showFrame) {
    const frame = buildFrame(paper, globals);
    if (frame.length) {
      if (globals.frameLayer === 'first') {
        let first = layers.find((l) => l.layerIndex === 0);
        if (!first) {
          first = { layerIndex: 0, color: colors[0], polylines: [] };
          layers.unshift(first);
        }
        first.polylines = first.polylines.concat(frame);
      } else {
        const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
        const existing = layers.find((l) => l.layerIndex === idx);
        if (existing) existing.polylines = existing.polylines.concat(frame);
        else layers.push({ layerIndex: idx, name: 'Ramme', color: colors[idx % colors.length], polylines: frame });
      }
    }
  }
  // Signatur i margen (eget lag eller lag 1), også utenfor tegneområdet
  if (globals.showSignature) {
    const sig = buildSignature(paper, globals, seed);
    if (sig.length) {
      if (globals.signatureLayer === 'own') {
        const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
        layers.push({ layerIndex: idx, name: 'Signatur', color: colors[idx % colors.length], polylines: sig });
      } else {
        let first = layers.find((l) => l.layerIndex === 0);
        if (!first) {
          first = { layerIndex: 0, color: colors[0], polylines: [] };
          layers.unshift(first);
        }
        first.polylines = first.polylines.concat(sig);
      }
    }
  }
  // Skjæremerker for multi-up: eget lag, plottes til slutt
  if (grid.cells.length > 1 && globals.cutMarks) {
    const marks = buildCutMarks(grid, paper);
    if (marks.length) {
      const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
      layers.push({ layerIndex: idx, name: 'Skjæremerker', color: colors[idx % colors.length], polylines: marks });
    }
  }
  // Registreringsmerker: samme kors i hvert hjørne på hvert lag, så pennene treffer hverandre
  if (globals.registrationMarks) {
    const reg = buildRegistrationMarks(paper, globals.regMarkSizeMm ?? 6, globals);
    layers = layers.map((l) => (l.polylines.length ? { ...l, polylines: l.polylines.concat(reg.map((pl) => pl.slice())) } : l));
  }
  // Penntype: korte strøk og retning før optimaliseringen, flere strøk og dypping etterpå
  layers = applyPenBefore(layers, globals);
  layers = optimizeLayers(layers, { ...globals, allowReverse: penAllowsReverse(globals) });
  const pen = applyPenAfter(layers, globals, paper);
  layers = pen.layers;
  const stats = computeStats(layers, globals.plotSpeedMmPerSec ?? 50);
  stats.total.dips = pen.dips;
  const t2 = now();

  return {
    paper,
    layers,
    stats,
    notes: pen.notes,
    timing: { generateMs: t1 - t0, postMs: t2 - t1 },
  };
}

/**
 * Formen med strekeffektene (forstyrrelser og hjørneavrunding) brukt på kanten,
 * slik at både avgrensningen og kanten følger den forstyrrede formen.
 */
export function shapeRingsWithFx(globals, b, seed, grow = 0) {
  const base = shapeRings(globals, b, seed, grow);
  if (!base) return base;
  const g2 = { ...globals, fxNodeType: 'none', fxMultiCount: 1, fxLayers: 'all', fxArea: 'all' };
  for (const k of [1, 2, 3]) if (g2[`fx${k}Type`] === 'breaks') g2[`fx${k}Type`] = 'none';
  const closed = base.map((r) => [...r, r[0]]);
  const res = applyStrokeEffects([{ layerIndex: 0, polylines: closed }], g2, b, seed + 17, []);
  const pls = res[0]?.polylines;
  if (!pls || !pls.length) return base;
  return pls
    .filter((pl) => pl.length >= 4)
    .map((pl) => {
      const a = pl[0], z = pl[pl.length - 1];
      return Math.hypot(a[0] - z[0], a[1] - z[1]) < 1e-6 ? pl.slice(0, -1) : pl;
    });
}

/**
 * Klipper lagene mot valgt form. Lag med shapeArea (fra lagstabelen) bestemmer selv:
 * 'inside', 'outside' eller 'all'; ellers gjelder globals.shapeMode.
 * Kanten rundt formen legges på lag 1 eller eget lag.
 */
export function applyShape(layers, globals, b, seed, colors) {
  if (!globals.shapeType || globals.shapeType === 'none') return layers;
  const gap = Math.max(0, globals.shapeGapMm ?? 0);
  const fx = !!globals.shapeFx;
  const rings = (grow) => (fx ? shapeRingsWithFx(globals, b, seed, grow) : shapeRings(globals, b, seed, grow));
  const ringsIn = rings(-gap);
  const ringsOut = rings(gap);
  if (!ringsIn) return layers;
  const mode = globals.shapeMode || 'inside';
  let out = [];
  const extra = [];
  for (const l of layers) {
    const area = l.shapeArea && l.shapeArea !== 'global' ? l.shapeArea : mode;
    if (area === 'all') out.push(l);
    else if (area === 'outside') out.push({ ...l, polylines: clipToShape(l.polylines, ringsOut, 'outside') });
    else if (area === 'both') {
      out.push({ ...l, polylines: clipToShape(l.polylines, ringsIn, 'inside') });
      extra.push(...clipToShape(l.polylines, ringsOut, 'outside'));
    } else out.push({ ...l, polylines: clipToShape(l.polylines, ringsIn, 'inside') });
  }
  const nextIdx = () => Math.min(MAX_LAYERS - 1, out.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
  if (extra.length) {
    const idx = nextIdx();
    out.push({ layerIndex: idx, name: 'Bakgrunn (utenfor formen)', color: colors[idx % colors.length], polylines: extra });
  }
  if (globals.shapeOutline && globals.shapeOutline !== 'none') {
    const base = rings(0);
    let lines = shapeOutline(base);
    if (globals.shapeOutline === 'double') {
      const g2 = Math.max(0.3, globals.shapeOutlineGapMm ?? 1.2);
      // Den andre streken legges mot mønsteret, eller utover når mønsteret ligger utenfor
      lines.push(...shapeOutline(rings(mode === 'outside' ? g2 : -g2)));
    }
    // Noder og doble streker på kanten (forstyrrelser og hjørner er allerede med i formen)
    if (fx) {
      const g3 = { ...globals, fx1Type: 'none', fx2Type: 'none', fx3Type: 'none', fxCornerMode: 'none', fxLayers: 'all', fxArea: 'all', fxNodeLayer: 'same' };
      lines = applyStrokeEffects([{ layerIndex: 0, polylines: lines }], g3, b, seed + 17, colors)[0]?.polylines || lines;
    }
    if (globals.shapeOutlineLayer === 'own') {
      const idx = nextIdx();
      out.push({ layerIndex: idx, name: 'Kant rundt formen', color: colors[idx % colors.length], polylines: lines });
    } else {
      let first = out.find((l) => l.layerIndex === 0);
      if (!first) {
        first = { layerIndex: 0, color: colors[0], polylines: [] };
        out.unshift(first);
      }
      first.polylines = first.polylines.concat(lines);
    }
  }
  out = out.filter((l) => l.polylines.length);
  return out.sort((a, c) => a.layerIndex - c.layerIndex);
}

/** Kjører alle generatorene i stabelen i ett tegneområde og slår sammen lagene. */
function generateAll({ entries, paper, boundsMm, seed, layerCount, colors, imageSampler, inputs, mapCtx, progress }) {
  const rng = createRng(seed);
  const noise = createNoise(hashSeed(seed, 99));
  const byIndex = new Map();
  let base = 0;
  const multi = entries.length > 1;
  entries.forEach((entry, k) => {
    const raw = entry.generator.generate({
      widthMm: paper.widthMm,
      heightMm: paper.heightMm,
      margins: paper.margins,
      boundsMm,
      params: { ...entry.params, layerCount },
      rng: k === 0 ? rng : createRng(hashSeed(seed, 1000 + k)),
      noise,
      imageSampler: entry.generator.meta.usesImage ? imageSampler : null,
      progress: (f) => progress((k + Math.max(0, Math.min(1, f))) / entries.length),
      mapData: entry.generator.meta.usesMap ? mapCtx : null,
      audioData: entry.generator.meta.usesAudio ? inputs.audioData ?? null : null,
    });
    let maxIdx = -1;
    for (const layer of raw || []) {
      const local = Math.max(0, Math.min(5, layer.layerIndex | 0));
      maxIdx = Math.max(maxIdx, local);
      const idx = Math.min(MAX_LAYERS - 1, base + local);
      if (!byIndex.has(idx)) {
        const name = layer.name || (multi ? entry.generator.meta.name : undefined);
        byIndex.set(idx, {
          layerIndex: idx,
          name: multi && entry.label ? `${entry.label}${layer.name ? ' – ' + layer.name : ''}` : name,
          // Generatorer kan gi egne farger (f.eks. fargeseparasjon); svart betyr «bruk standard»
          color: layer.color && layer.color.toLowerCase() !== '#000000' ? layer.color : colors[idx % colors.length],
          shapeArea: entry.shapeArea,
          polylines: [],
        });
      }
      const target = byIndex.get(idx);
      for (const pl of layer.polylines) target.polylines.push(pl);
    }
    base += Math.max(1, maxIdx + 1);
  });
  return [...byIndex.values()].sort((a, b) => a.layerIndex - b.layerIndex);
}

/** Deler tegneområdet i kolonner × rader med mellomrom. */
export function multiUpCells(b, g = {}) {
  const cols = Math.max(1, Math.min(8, Math.round(g.multiUpCols ?? 1)));
  const rows = Math.max(1, Math.min(8, Math.round(g.multiUpRows ?? 1)));
  if (cols * rows === 1) return { cols, rows, gap: 0, cells: [b] };
  const gap = Math.max(0, g.multiUpGapMm ?? 6);
  const w = (b.w - gap * (cols - 1)) / cols;
  const h = (b.h - gap * (rows - 1)) / rows;
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: b.x + c * (w + gap), y: b.y + r * (h + gap), w: Math.max(1, w), h: Math.max(1, h) });
  return { cols, rows, gap, cells, bounds: b };
}

/** Skjæremerker: korte streker ved hver skjærelinje, utenfor tegningen og midt i mellomrommene. */
export function buildCutMarks(grid, paper) {
  const { cols, rows, gap, cells, bounds: b } = grid;
  const len = 4;
  const xs = [b.x];
  for (let c = 1; c < cols; c++) xs.push(cells[c].x - gap / 2);
  xs.push(b.x + b.w);
  const ys = [b.y];
  for (let r = 1; r < rows; r++) ys.push(cells[r * cols].y - gap / 2);
  ys.push(b.y + b.h);
  const out = [];
  const clampY = (y) => Math.max(0.5, Math.min(paper.heightMm - 0.5, y));
  const clampX = (x) => Math.max(0.5, Math.min(paper.widthMm - 0.5, x));
  for (const x of xs) {
    out.push([[x, clampY(b.y - 2 - len)], [x, clampY(b.y - 2)]]);
    out.push([[x, clampY(b.y + b.h + 2)], [x, clampY(b.y + b.h + 2 + len)]]);
  }
  for (const y of ys) {
    out.push([[clampX(b.x - 2 - len), y], [clampX(b.x - 2), y]]);
    out.push([[clampX(b.x + b.w + 2), y], [clampX(b.x + b.w + 2 + len), y]]);
  }
  // Små kors der skjærelinjene møtes inne på arket
  for (let i = 1; i < xs.length - 1; i++)
    for (let j = 1; j < ys.length - 1; j++) {
      const a = Math.min(1.5, gap / 2 - 0.2);
      if (a <= 0.2) continue;
      out.push([[xs[i] - a, ys[j]], [xs[i] + a, ys[j]]], [[xs[i], ys[j] - a], [xs[i], ys[j] + a]]);
    }
  return out;
}

/** Registreringsmerker: kors med sirkel midt i margen i alle fire hjørner. */
function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** Noterer hvilke kartdata generatoren faktisk leser, så kildehenvisningen på kartet blir riktig. */
function trackSources(ctx) {
  const used = new Set();
  const out = Object.create(null);
  for (const k of Object.keys(ctx)) {
    if (k === 'elevation' || k === 'dem') Object.defineProperty(out, k, { enumerable: true, get() { if (ctx[k]) used.add('dem'); return ctx[k]; } });
    else if (k === 'ways') Object.defineProperty(out, k, { enumerable: true, get() { if (ctx[k]?.length) used.add('osm'); return ctx[k]; } });
    else out[k] = ctx[k];
  }
  out.usedSources = used;
  return out;
}
