// core/pipeline.js
// Hele kjeden fra generator til plotteklare lag: generer -> klipp -> optimaliser -> statistikk.
// DOM-fri, slik at den samme koden kan kjøres i core/worker.js senere.

import { append } from './polyline.js';
import { createRng, hashSeed } from './prng.js';
import { distanceGrid } from './fillEngine.js';
import { createNoise } from './noise.js';
import { createPaper } from './paper.js';
import { clipLayers, clipPolyline } from './clipper.js';
import { buildFrame, buildRegistrationMarks, buildPrintMarks } from './frame.js';
export { buildRegistrationMarks };
import { buildSignature } from './signature.js';
import { distributeLayers } from './layerDistribution.js';
import { shapeRings, shapeOutline, clipToShape, shapeTester, wallJoin } from './shapes.js';
import { applyStrokeEffects, hasStrokeEffects } from './strokeEffects.js';
import { applyGlobalFill, applyOwnFill, fillActive } from './globalFill.js';
import { ownFillExtended } from './ownFill.js';
import { isKnotSource } from './knotFill.js';
import { applySymmetry } from './symmetry.js';
import { applyLayerSpeeds, addPenTestStrokes, resumeFrom, markWetness, addDryTime } from './plotExtras.js';
import { exhibitBounds, exhibitPanels, applyPanels } from './exhibit.js';
import { proportionBounds, proportionGuides } from './proportions.js';
import { optimizeLayers, computeStats } from './optimizer.js';
import { applyPenBefore, applyPenAfter, penAllowsReverse, strokeDirectionOf } from './penTypes.js';
import { createImageSampler, IMAGE_PARAM_KEYS, fitBoundsToImage, cropRect } from './imageSampler.js';
import { buildMapContext } from './mapContext.js';
import { harmonize, harmonyOf } from './harmonize.js';
import { seriesGrid, seriesLabel, seriesOn, seriesStep } from './series.js';
import { layTiles, tileEdges, tilePlan } from './tiles.js';
import { applyEraseMarks } from './lineEraser.js';
import { fieldGlobals, PLAIN_GLOBALS } from './placedDesign.js';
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
 * @param {object} [o.inputs]    { image: {id,data,width,height}, mapData, audioData, designData }
 * @param {Function} [o.getGenerator]  finner en generator fra id (til oppsett lagt inn i kalenderen)
 * @param {Function} [o.onProgress]  kalles med 0..1 (generatorer rapporterer via ctx.progress)
 */
export function runPipeline({ generator, params, globals, inputs = {}, onProgress = null, stack = null, getGenerator = null }) {
  // Lagstabel: flere generatorer oppå hverandre, hver med egne innstillinger og egne lag.
  // Uten stabel er det én oppføring (generator + params).
  const entries = (stack && stack.length ? stack : [{ generator, params }]).filter((e) => e && e.generator);
  const usesImage = entries.some(needsImage);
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

  // Utstillingsoppsett: optisk midte, passepartout, gyllent snitt eller kvadrat
  if (globals.exhibitLayout && globals.exhibitLayout !== 'none') {
    const nb = exhibitBounds(paper, paper.boundsMm, globals);
    paper.boundsMm = nb;
    paper.margins = { top: nb.y, left: nb.x, right: paper.widthMm - nb.x - nb.w, bottom: paper.heightMm - nb.y - nb.h };
  }

  // Harmoniske proporsjoner: tegneområdet får regelens sideforhold og plassering
  if (globals.propRule && globals.propRule !== 'none' && globals.propShapeArea) {
    const nb = proportionBounds(paper, paper.boundsMm, globals);
    paper.boundsMm = nb;
    paper.margins = { top: nb.y, left: nb.x, right: paper.widthMm - nb.x - nb.w, bottom: paper.heightMm - nb.y - nb.h };
  }

  // Flere kopier på ett ark (multi-up): arket deles i celler, og tegningen lages i første celle
  // En serie viser et nytt trinn i hver kopi, og velger selv et rutenett hvis det ikke er satt noe
  const series = seriesOn(globals);
  const upGlobals = series ? seriesGrid(globals, entries, paper.boundsMm) : globals;
  const grid = multiUpCells(paper.boundsMm, upGlobals);
  if (upGlobals.seriesCount) grid.cells.length = Math.min(grid.cells.length, upGlobals.seriesCount);
  const cell0 = grid.base || grid.cells[0];
  // Etikettene får en stripe under hver tegning
  const labelMm = series && grid.cells.length > 1 && globals.seriesLabels !== false ? Math.min(globals.seriesLabelMm ?? 3.5, cell0.h / 6) : 0;
  let drawBounds = labelMm ? { ...cell0, h: cell0.h - labelMm * 1.7 } : cell0;

  // Bildegeneratorer: tilpass tegneområdet til bildets format (ingenting av bildet kuttes)
  // (meta.wholeSheet: algoritmen legger selv bildet på arket, og bruker resten til noe annet)
  if (usesImage && inputs.image && globals.fitAreaToImage && !entries.some((e) => e.generator.meta.wholeSheet?.(e.params || {}))) {
    drawBounds = fitBoundsToImage(drawBounds, inputs.image.width, inputs.image.height, globals);
  }
  const usesMap = entries.some((e) => e.generator.meta.usesMap);
  // Fliser: tegningen lages i én flis (eller en firedel av den), og legges utover hele feltet etterpå
  const tiles = usesMap ? null : tilePlan(drawBounds, globals, entries.every((e) => e.generator.meta.tiles?.(e.params || {}) && (e.params.designScalePct ?? 100) === 100 && !e.params.designRotateDeg));
  const wholeBounds = drawBounds;
  if (grid.cells.length === 1) {
    paper.boundsMm = drawBounds;
    paper.margins = { top: drawBounds.y, left: drawBounds.x, right: paper.widthMm - drawBounds.x - drawBounds.w, bottom: paper.heightMm - drawBounds.y - drawBounds.h };
  }

  if (tiles) drawBounds = tiles.base;

  const seed = globals.seed >>> 0;
  const layerCount = Math.max(1, Math.min(6, Math.round(globals.layerCount ?? 1)));
  const colors = globals.layerColors || DEFAULT_LAYER_COLORS;

  const fillImage = !!globals.fillShow && globals.fillShow !== 'design' && globals.fillDensityVariation === 'image';
  const imageSampler = usesImage || (fillImage && inputs.image) ? getSampler(inputs.image, drawBounds, globals) : null;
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

  const mapCtx = usesMap && inputs.mapData ? trackSources(buildMapContext(inputs.mapData, globals, drawBounds)) : null;
  if (usesMap && !mapCtx) {
    return { paper, layers: [], stats: computeStats([]), timing: { generateMs: 0, postMs: 0 }, missingMap: true };
  }

  // Algoritmer som bygger seg nøyaktig etter formen (puslespill): formen de skal følge, eller null
  const exactGlobals = entries.map((e) => exactShapeGlobals(e, globals));

  const ownFill = ownFillExtended(globals);
  const variants = grid.cells.length > 1 && (series || !!globals.multiUpVariants);
  const runs = variants ? grid.cells.length : 1;
  const copies = [];
  const labels = [];
  const raws = [];
  for (let c = 0; c < runs; c++) {
    const step = series && runs > 1 ? seriesStep(globals, entries, c, runs) : null;
    if (labelMm) labels.push(seriesLabel(step.label, cell0.x, cell0.y + cell0.h, cell0.w, labelMm));
    const runSeed = c === 0 || (step && !step.newSeed) ? seed : hashSeed(seed, 5000 + c) >>> 0;
    const exactWalls = exactGlobals.map((g) => (g ? exactWallFor(g, wholeBounds, runSeed) : null));
    let layers = generateAll({
      entries: step ? step.entries : entries,
      exactWalls,
      paper,
      uiLang: globals.uiLang || 'nb',
      boundsMm: drawBounds,
      tile: tiles?.mode === 'wrap',
      seed: runSeed,
      layerCount,
      colors,
      imageSampler,
      inputs,
      renderSetup: setupRenderer(inputs, getGenerator, globals.uiLang || 'nb'),
      mapCtx,
      progress: (f) => report((c + f) / runs),
      collectOwnFill: ownFill,
      fillGuides: fillActive(globals) && isKnotSource(globals.fillSource),
      shapeWall: tiles ? null : shapeWallFor(globals, drawBounds, runSeed),
      shapeOutline: !tiles && entries.some((e) => e.generator.meta.shapeAware) ? shapeWallFor(globals, drawBounds, runSeed, true) : null,
    });
    // Mønsterets egne felt, når noe i «Fyll og skravering» er endret (før symmetrien, som fyllet mønstrene tegner selv)
    if (ownFill) layers = applyOwnFill(layers, globals, drawBounds, runSeed, colors, fillImage ? imageSampler : null);
    // Symmetri: én sektor kopieres rundt midten (speiling, rotasjon eller kalejdoskop)
    layers = applySymmetry(layers, drawBounds, globals);
    // Fyll: lukkede former, formen eller hele området (design, fyll eller begge)
    layers = applyGlobalFill(layers, globals, drawBounds, runSeed, colors, fillImage ? imageSampler : null);
    // Streffekter (forstyrrelser, avrunding, noder, doble streker) for alle algoritmer
    layers = applyStrokeEffects(layers, globals, drawBounds, runSeed, colors, { audio: inputs?.audioData });
    if (tiles) layers = layTiles(tiles.mode === 'mirror' ? clipLayers(layers, drawBounds) : layers, tiles);
    else if (globals.enableClipping !== false) layers = clipLayers(layers, drawBounds);
    // Kartmaske: sirkel eller sekskant
    const mask = mapCtx ? maskPolygon(globals.maskShape, wholeBounds) : null;
    if (mask) layers = layers.map((l) => ({ ...l, polylines: clipToConvex(l.polylines, mask) }));
    // Form som avgrenser mønsteret (sirkel, hjerte, stjerne ...)
    // Knuter som er bygget etter formen, klippes ikke (små løkker ved innhakk skal ikke kuttes)
    const builtForShape = entries.length === 1 && entries[0].generator.meta.shapeAware && (!entries[0].shapeArea || entries[0].shapeArea === 'global') && entries[0].generator.meta.fitsShape?.(entries[0].params);
    layers = applyShape(layers, globals, wholeBounds, runSeed, colors, { noClip: !!builtForShape, exact: exactWalls, ownEdge: entries.some((e, k) => exactWalls[k]?.replacesOutline && e.generator.meta.drawsShapeEdge?.(e.params || {})) });
    // Paneler (diptyk, triptyk, rutenett): ett motiv delt opp med luft imellom
    layers = applyPanels(layers, exhibitPanels(wholeBounds, globals), !!globals.exhibitPanelOutline);
    // Harmonisering: mykere kurver, jevnere tyngde, tydelige hovedlinjer og plassering (av som standard)
    if (harmonyOf(globals)) {
      if (globals.harmonyShowRaw) raws.push(layers.flatMap((l) => l.polylines));
      layers = harmonize(layers, wholeBounds, globals);
    }
    // Lagfordeling: linjene fordeles på pennene etter valgt regel
    if (globals.layerDistribution && globals.layerDistribution !== 'generator') {
      layers = distributeLayers(layers, globals.layerDistribution, layerCount, wholeBounds, runSeed, colors);
    }
    if (mapCtx) {
      const extra = [];
      if (globals.maskOutline) extra.push(mask ? [...mask, mask[0]] : [[wholeBounds.x, wholeBounds.y], [wholeBounds.x + wholeBounds.w, wholeBounds.y], [wholeBounds.x + wholeBounds.w, wholeBounds.y + wholeBounds.h], [wholeBounds.x, wholeBounds.y + wholeBounds.h], [wholeBounds.x, wholeBounds.y]]);
      append(extra, mapDecorations(mapCtx.view, paper, wholeBounds, { ...globals, title: mapCtx.name, sources: mapCtx.usedSources }));
      if (extra.length) {
        const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
        layers.push({ layerIndex: idx, name: 'Kartinfo', color: colors[idx % colors.length], polylines: extra });
      }
    }
    copies.push(layers);
  }
  // Etikettene og den rå tegningen får egne lag, med samme nummer i alle kopiene
  const extraLayer = (lists, props) => {
    const idx = Math.min(MAX_LAYERS - 1, Math.max(-1, ...copies.flatMap((ls) => ls.map((l) => l.layerIndex))) + 1);
    lists.forEach((polylines, c) => copies[c].push({ layerIndex: idx, color: colors[idx % colors.length], ...props, polylines }));
  };
  if (labels.length) extraLayer(labels, { name: 'Etiketter' });
  if (tiles && globals.tileEdges) extraLayer(copies.map(() => tileEdges(tiles)), { name: 'Kanten på flisene (bare på skjermen)', color: '#c9a227', screenOnly: true });
  if (raws.length) extraLayer(raws, { name: 'Rå tegning (bare på skjermen)', color: '#c4c4c4', screenOnly: true });
  const t1 = now();

  // Flytt kopiene på plass i hver celle
  let layers;
  if (grid.cells.length === 1) layers = copies[0];
  else {
    const byIdx = new Map();
    const ccx = cell0.x + cell0.w / 2, ccy = cell0.y + cell0.h / 2;
    grid.cells.forEach((cell, k) => {
      const t = grid.transforms?.[k];
      let move;
      if (!t || (!t.rot && t.scale === 1 && !t.mirror)) {
        const dx = (t ? t.cx - cell0.w / 2 : cell.x) - cell0.x;
        const dy = (t ? t.cy - cell0.h / 2 : cell.y) - cell0.y;
        move = ([x, y]) => [x + dx, y + dy];
      } else {
        const c = Math.cos(t.rot), s2 = Math.sin(t.rot), m = t.mirror ? -1 : 1;
        move = ([x, y]) => {
          const u = (x - ccx) * t.scale * m, v = (y - ccy) * t.scale;
          return [t.cx + u * c - v * s2, t.cy + u * s2 + v * c];
        };
      }
      for (const l of copies[variants ? k : 0]) {
        if (!byIdx.has(l.layerIndex)) byIdx.set(l.layerIndex, { ...l, polylines: [] });
        const tl = byIdx.get(l.layerIndex);
        for (const pl of l.polylines) tl.polylines.push(pl.map(move));
      }
    });
    layers = [...byIdx.values()].sort((a, b) => a.layerIndex - b.layerIndex);
  }

  // Hjelpelinjer for harmoniske proporsjoner: bare på skjermen
  if (globals.propRule && globals.propRule !== 'none' && globals.propGuides) {
    const guides = proportionGuides(wholeBounds, globals);
    if (guides.length) {
      const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
      layers.push({ layerIndex: idx, name: 'Hjelpelinjer (bare på skjermen)', color: '#c9a227', polylines: guides, screenOnly: true });
    }
  }
  // Ramme legges til etter klipping, siden den ligger utenfor tegneområdet
  if (globals.showFrame) {
    const frame = buildFrame(paper, globals);
    if (frame.length) {
      if (globals.frameInFile === false) {
        // Bare på skjermen: eget lag som ikke tas med i filene
        const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
        layers.push({ layerIndex: idx, name: 'Ramme (bare på skjermen)', color: colors[idx % colors.length], polylines: frame, screenOnly: true });
      } else if (globals.frameLayer === 'first') {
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
  if (grid.cells.length > 1 && globals.cutMarks && !upGlobals.seriesCount && grid.layout === 'grid' && grid.cells.length === grid.cols * grid.rows) {
    const marks = buildCutMarks(grid, paper);
    if (marks.length) {
      const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
      layers.push({ layerIndex: idx, name: 'Skjæremerker', color: colors[idx % colors.length], polylines: marks });
    }
  }
  // Beskjærings-, midt- og brettemerker: eget lag
  if (globals.cropMarksOn || globals.centerMarksOn || globals.cutLineOn || (globals.foldMarks && globals.foldMarks !== 'none') || (globals.holeMarks && globals.holeMarks !== 'none')) {
    const pm = buildPrintMarks(paper, globals);
    if (pm.length) {
      const idx = Math.min(MAX_LAYERS - 1, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
      layers.push({ layerIndex: idx, name: 'Merker', color: colors[idx % colors.length], polylines: pm });
    }
  }
  // Ingenting tegnes utenfor arket: en dreid eller flyttet signatur, merker og kopier i sirkel kan ellers havne der
  if (globals.enableClipping !== false) {
    const sheet = { x: 0, y: 0, w: paper.widthMm, h: paper.heightMm };
    const off = ([x, y]) => x < 0 || y < 0 || x > sheet.w || y > sheet.h;
    layers = layers.map((l) => (l.polylines.some((pl) => pl.some(off)) ? { ...l, polylines: l.polylines.flatMap((pl) => (pl.some(off) ? clipPolyline(pl, sheet) : [pl])) } : l));
  }
  // Registreringsmerker: samme kors i hvert hjørne på hvert lag, så pennene treffer hverandre
  if (globals.registrationMarks) {
    const reg = buildRegistrationMarks(paper, globals.regMarkSizeMm ?? 6, globals);
    layers = layers.map((l) => (l.polylines.length ? { ...l, polylines: l.polylines.concat(reg.map((pl) => pl.slice())) } : l));
  }
  // Penntype: korte strøk og retning før optimaliseringen, flere strøk og dypping etterpå
  layers = applyPenBefore(layers, globals);
  const nodesBefore = countPoints(layers);
  layers = optimizeLayers(layers, { ...globals, allowReverse: penAllowsReverse(globals), strokeDir: strokeDirectionOf(globals) });
  const nodesAfter = countPoints(layers);
  // Prøvestrek før hvert lag, akvarell-rekkefølge og gjenoppta fra en prosent (før dypping, så første dypp kommer med)
  layers = addPenTestStrokes(layers, globals, paper);
  if (globals.dipEnabled && globals.paintWetFirst) layers = markWetness(layers);
  if (globals.resumePct > 0) layers = resumeFrom(layers.map((l) => ({ ...l, lightFirst: !!globals.dipEnabled && globals.paintLightFirst !== false })), globals.resumePct);
  const pen = applyPenAfter(layers, globals, paper);
  layers = pen.layers;
  if (globals.dipEnabled && globals.paintDryMinutes > 0) layers = addDryTime(layers, globals.paintDryMinutes);
  layers = applyLayerSpeeds(layers, globals);
  const stats = computeStats(layers.filter((l) => !l.screenOnly), globals.plotSpeedMmPerSec ?? 50);
  stats.total.nodesBefore = nodesBefore;
  stats.total.nodesAfter = nodesAfter;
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
/**
 * Innstillingene for formen et lag bygges nøyaktig etter (meta.shapeExact), eller null når laget
 * ikke har noen form, eller når designet dreies, flyttes, skaleres eller speiles etterpå.
 */
function exactShapeGlobals(e, g) {
  const p = e.params || {};
  if (!e.generator.meta.shapeExact || (g.symMode && g.symMode !== 'none')) return null;
  if (p.designRotateDeg || (p.designScalePct ?? 100) !== 100 || p.designOffsetXPct || p.designOffsetYPct) return null;
  const area = e.shapeArea || 'global';
  const own = /^shape(out)?:(.+)$/.exec(area);
  if (own) return { ...g, shapeType: own[2], shapeLayout: 'one', shapeFx: false, shapeMode: own[1] ? 'outside' : 'inside', shapeOutline: 'none' };
  if (!g.shapeType || g.shapeType === 'none' || area === 'all') return null;
  return area === 'global' ? g : { ...g, shapeMode: area };
}

/** Formen til et lag som bygges nøyaktig etter den. edge: laget skal tegne kanten av formen selv. */
function exactWallFor(g, b, seed) {
  const wall = shapeWallFor(g, b, seed, true);
  if (!wall) return null;
  const gapMm = Math.max(0, g.shapeGapMm ?? 0);
  const outline = g.shapeOutline || 'none';
  const same = outline !== 'none' && gapMm === 0; // «Kant rundt formen» er den samme linjen
  const replacesOutline = same && outline === 'single' && !hasStrokeEffects(g);
  const outerRings = g.shapeMode === 'both' ? shapeWallFor({ ...g, shapeMode: 'outside' }, b, seed, true)?.rings : null;
  return { ...wall, exact: true, gapMm, outerRings, edge: !same || replacesOutline, replacesOutline };
}

/** Klipper et lag som allerede er bygget etter formen: linjer som ligger på kanten, røres ikke. */
function clipExact(polylines, rings, keep) {
  const test = shapeTester(rings);
  const want = keep !== 'outside';
  const corners = new Set(rings.flat().map(([x, y]) => `${x},${y}`));
  const onEdge = (p) => corners.has(`${p[0]},${p[1]}`) || nearRings(p, rings);
  const ok = (p) => (test(p[0], p[1]) === want || onEdge(p));
  return polylines.flatMap((pl) => (pl.every(ok) ? [pl] : clipToShape([pl], rings, keep)));
}
function nearRings([x, y], rings, d = 0.02) {
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[j], q = r[i];
      if (x < Math.min(a[0], q[0]) - d || x > Math.max(a[0], q[0]) + d || y < Math.min(a[1], q[1]) - d || y > Math.max(a[1], q[1]) + d) continue;
      const dx = q[0] - a[0], dy = q[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < d) return true;
    }
  return false;
}

/**
 * «Formen som vegg» til generatorer som selv kan vende langs formen (keltiske knuter):
 * { mode: 'inside' | 'outside', inside(x, y) } i mm, eller null.
 */
export function shapeWallFor(globals, b, seed, force = false) {
  // force: generatorer som bygger seg selv etter formen (keltiske knuter) får formen også når kanten klipper
  if (!globals.shapeType || globals.shapeType === 'none' || (globals.shapeEdge !== 'wall' && !force)) return null;
  const gap = Math.max(0, globals.shapeGapMm ?? 0);
  const mode = globals.shapeMode === 'outside' ? 'outside' : 'inside';
  const grow = mode === 'outside' ? gap : -gap;
  const rings = globals.shapeFx ? shapeRingsWithFx(globals, b, seed >>> 0, grow) : shapeRings(globals, b, seed >>> 0, grow);
  const t = shapeTester(rings);
  if (!t) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { mode, inside: t, bbox: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, rings };
}

export function shapeRingsWithFx(globals, b, seed, grow = 0) {
  const base = shapeRings(globals, b, seed, grow);
  if (!base) return base;
  const g2 = { ...globals, fxNodeType: 'none', fxMultiCount: 1, fxThickMm: 0, fxLayers: 'all', fxArea: 'all' };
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
export function applyShape(layers, globals, b, seed, colors, opts = {}) {
  const hasGlobal = !!globals.shapeType && globals.shapeType !== 'none';
  const ownShape = (l) => /^shape(out)?:/.test(l.shapeArea || '');
  if (!hasGlobal && !layers.some(ownShape)) return layers;
  const gap = Math.max(0, globals.shapeGapMm ?? 0);
  const fx = !!globals.shapeFx;
  const rings = (grow) => (fx ? shapeRingsWithFx(globals, b, seed, grow) : shapeRings(globals, b, seed, grow));
  const ringsIn = hasGlobal ? rings(-gap) : null;
  const ringsOut = hasGlobal ? rings(gap) : null;
  if (hasGlobal && !ringsIn) return layers;
  // Egen form per lag i lagstabelen (for eksempel sirkel på lag 1 og utenfor et rektangel på lag 2)
  const ownCache = new Map();
  const ownRings = (type, grow) => {
    const k = type + ':' + grow;
    if (!ownCache.has(k)) ownCache.set(k, shapeRings({ ...globals, shapeType: type, shapeLayout: 'one' }, b, seed, grow));
    return ownCache.get(k);
  };
  const mode = globals.shapeMode || 'inside';
  const feather = Math.max(0, globals.shapeFeatherMm ?? 0);
  let out = [];
  const extra = [];
  for (const l of layers) {
    const exact = !!opts.exact?.[l.stackIndex];
    if (exact && l.shapeFree) {
      out.push(l);
      continue;
    }
    if (ownShape(l)) {
      const [kind, type] = l.shapeArea.split(':');
      const r = ownRings(type, kind === 'shape' ? -gap : gap);
      if (exact && r) {
        out.push({ ...l, polylines: clipExact(l.polylines, r, kind === 'shape' ? 'inside' : 'outside') });
        continue;
      }
      out.push(r ? { ...l, polylines: clipToShape(l.polylines, r, kind === 'shape' ? 'inside' : 'outside') } : l);
      continue;
    }
    if (!hasGlobal) {
      out.push(l);
      continue;
    }
    const area = l.shapeArea && l.shapeArea !== 'global' ? l.shapeArea : mode;
    // Formen som vegg: linjene snur langs kanten i stedet for å slutte der
    const wall = globals.shapeEdge === 'wall';
    const maxMm = Math.max(1, globals.shapeWallMaxMm ?? 30);
    const cut = (pls, rings, keep) => {
      const c = clipToShape(pls, rings, keep);
      return wall ? wallJoin(c, rings, maxMm) : c;
    };
    if (exact) {
      if (area !== 'outside') out.push({ ...l, polylines: clipExact(l.polylines, ringsIn, 'inside') });
      else out.push({ ...l, polylines: clipExact(l.polylines, ringsOut, 'outside') });
      // Kanten av formen er allerede med inne i formen
      if (area === 'both') append(extra, clipExact(l.polylines.filter((pl) => !pl.every((p) => nearRings(p, ringsIn))), ringsOut, 'outside'));
      continue;
    }
    if (area === 'all' || (opts.noClip && area === 'inside')) out.push(l);
    else if (area === 'inside' && feather > 0) out.push({ ...l, polylines: featherLines(cut(l.polylines, ringsIn, 'inside'), ringsIn, feather, seed) });
    else if (area === 'outside') out.push({ ...l, polylines: cut(l.polylines, ringsOut, 'outside') });
    else if (area === 'both') {
      out.push({ ...l, polylines: cut(l.polylines, ringsIn, 'inside') });
      append(extra, cut(l.polylines, ringsOut, 'outside'));
    } else out.push({ ...l, polylines: cut(l.polylines, ringsIn, 'inside') });
  }
  const nextIdx = () => Math.min(MAX_LAYERS - 1, out.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
  if (extra.length) {
    const idx = nextIdx();
    out.push({ layerIndex: idx, name: 'Bakgrunn (utenfor formen)', color: colors[idx % colors.length], polylines: extra });
  }
  if (hasGlobal && !opts.ownEdge && globals.shapeOutline && globals.shapeOutline !== 'none') {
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
    // En flyttet eller stor form stopper ved margen, som resten av tegningen (ellers kjører pennen utenfor arket)
    const outside = ([x, y]) => x < b.x - 1e-6 || y < b.y - 1e-6 || x > b.x + b.w + 1e-6 || y > b.y + b.h + 1e-6;
    if (globals.enableClipping !== false && lines.some((pl) => pl.some(outside))) lines = lines.flatMap((pl) => clipPolyline(pl, b));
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

/**
 * Myk kant: hver linje får en tilfeldig grense i kantsonen og kuttes der den kommer nærmere kanten,
 * så mønsteret blir glissere mot kanten i stedet for å stoppe brått.
 */
export function featherLines(polylines, rings, featherMm, seed = 1) {
  if (!rings || !(featherMm > 0) || !polylines.length) return polylines;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const bb = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  const cell = Math.max(0.25, Math.min(featherMm / 6, Math.max(bb.w, bb.h) / 500));
  const grid = distanceGrid(rings, bb, cell);
  if (!grid) return polylines;
  const dist = (x, y) => {
    const i = Math.floor((x - grid.x0) / cell);
    const j = Math.floor((y - grid.y0) / cell);
    if (i < 0 || j < 0 || i >= grid.cols || j >= grid.rows) return 0;
    return grid.data[j * grid.cols + i];
  };
  const rng = createRng(hashSeed(seed, 4242));
  const out = [];
  for (const pl of polylines) {
    // Kvadratrot gir flere linjer som når nesten helt ut, og færre helt inne: jevn overgang
    const limit = featherMm * Math.sqrt(rng.random());
    // Bare overgangspunktene legges til, så rette linjer ikke får hundrevis av punkter
    let cur = [];
    let last = null; // siste punkt som var innenfor grensen
    const visit = (x, y, vertex) => {
      if (dist(x, y) >= limit) {
        if (!cur.length || vertex) cur.push([x, y]);
        last = [x, y];
      } else {
        if (cur.length) {
          const e = cur[cur.length - 1];
          if (last && (last[0] !== e[0] || last[1] !== e[1])) cur.push(last);
          if (cur.length >= 2) out.push(cur);
        }
        cur = [];
        last = null;
      }
    };
    for (let i = 0; i < pl.length; i++) {
      const p = pl[i];
      if (i > 0) {
        const q = pl[i - 1];
        const L = Math.hypot(p[0] - q[0], p[1] - q[1]);
        const n = Math.min(400, Math.floor(L / cell));
        for (let k = 1; k < n; k++) visit(q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n, false);
      }
      visit(p[0], p[1], true);
    }
    if (cur.length) {
      const e = cur[cur.length - 1];
      if (last && (last[0] !== e[0] || last[1] !== e[1])) cur.push(last);
      if (cur.length >= 2) out.push(cur);
    }
  }
  return out;
}

/** Bruker denne generatoren bilde med disse innstillingene? (usesImage kan være en funksjon) */
function needsImage(e) {
  const u = e.generator.meta.usesImage;
  return typeof u === 'function' ? !!u(e.params || {}) : !!u;
}

// Siste utregnede oppsett: kalenderen tegnes på nytt ved hver endring, men designet i den er ofte det samme
let setupCache = { key: null, layers: null };

/**
 * Et oppsett (JSON) som skal inn i et felt i en annen tegning: gir en funksjon (w, h) => lag i mm fra (0, 0).
 * Uten mål regnes det ut på sitt eget ark, slik det er lagret.
 */
function setupRenderer({ designData: data, fontData = null }, getGenerator, uiLang) {
  if (data?.kind !== 'setup' || !getGenerator) return null;
  return (w = 0, h = 0) => {
    const key = [data.id, w.toFixed(3), h.toFixed(3), uiLang, fontData?.id].join('|');
    if (setupCache.key === key) return setupCache.layers;
    const { preset } = data;
    // Et ark er minst 30 mm: et mindre felt regnes ut større og krympes
    const up = w && h ? Math.max(1, 30 / Math.min(w, h)) : 1;
    const globals = { ...(w && h ? fieldGlobals(preset.globals, w * up, h * up) : { ...preset.globals, ...PLAIN_GLOBALS }), uiLang };
    const stack = preset.stack?.filter((e) => e.enabled !== false).map((e) => ({ generator: getGenerator(e.generatorId), params: e.params, shapeArea: e.shapeArea, color: e.color }));
    let { layers } = runPipeline({ generator: getGenerator(preset.generatorId), params: preset.params, stack, globals, inputs: { fontData } });
    if (!w && preset.globals.eraseMarks?.length) layers = applyEraseMarks(layers, preset.globals.eraseMarks);
    layers = layers.filter((l) => !l.screenOnly).map((l) => ({
      layerIndex: l.layerIndex,
      name: l.name,
      color: preset.globals.penColors?.[l.layerIndex] || l.color,
      polylines: up === 1 ? l.polylines : l.polylines.map((pl) => pl.map(([x, y]) => [x / up, y / up])),
    }));
    setupCache = { key, layers };
    return layers;
  };
}

/** Kjører alle generatorene i stabelen i ett tegneområde og slår sammen lagene. */
function generateAll({ entries, exactWalls = [], paper, boundsMm, seed, layerCount, colors, imageSampler, inputs, mapCtx, progress, shapeWall = null, shapeOutline = null, uiLang = 'nb', fillGuides = false, collectOwnFill = false, tile = false, renderSetup = null }) {
  const rng = createRng(seed);
  const noise = createNoise(hashSeed(seed, 99));
  const byIndex = new Map();
  let base = 0;
  const guides = [];
  const multi = entries.length > 1;
  entries.forEach((entry, k) => {
    // Mindre design regnes ut på nytt i det mindre området (Urtica 25. des.), så strekene får
    // samme tetthet i mm i stedet for å krympe sammen. Større design skaleres som før.
    const ep = entry.params || {};
    const scaleK = (ep.designScalePct ?? 100) / 100;
    const recompute = scaleK < 0.999 && ep.designRecompute !== false;
    const eb = recompute ? designBounds(boundsMm, ep) : boundsMm;
    const raw = entry.generator.generate({
      widthMm: paper.widthMm,
      heightMm: paper.heightMm,
      margins: paper.margins,
      boundsMm: eb,
      params: { ...entry.params, layerCount },
      rng: k === 0 ? rng : createRng(hashSeed(seed, 1000 + k)),
      noise,
      imageSampler: needsImage(entry) ? imageSampler : null,
      progress: (f) => progress((k + Math.max(0, Math.min(1, f))) / entries.length),
      mapData: entry.generator.meta.usesMap ? mapCtx : null,
      audioData: entry.generator.meta.usesAudio ? inputs.audioData ?? null : null,
      modelData: entry.generator.meta.usesModel ? inputs.modelData ?? null : null,
      vectorData: entry.generator.meta.usesVector ? inputs.vectorData ?? null : null,
      designData: entry.generator.meta.usesDesign ? inputs.designData ?? null : null,
      renderSetup: entry.generator.meta.usesDesign ? renderSetup : null,
      fontData: entry.generator.meta.usesFont ? inputs.fontData ?? null : null,
      uiLang,
      fillGuides,
      collectOwnFill,
      tile,
      // Lag med egen formregel (lagstabelen) får ikke veggen
      shapeWall: exactWalls[k] ? exactWalls[k] : entry.shapeArea && entry.shapeArea !== 'global' ? null : entry.generator.meta.shapeAware ? shapeOutline : shapeWall,
    });
    let maxIdx = -1;
    const turned = recompute
      ? clipDesign(rotateDesign(raw || [], eb, ep.designRotateDeg, ep.designRotateFit !== false), boundsMm)
      : placeDesign(rotateDesign(raw || [], boundsMm, entry.params.designRotateDeg, entry.params.designRotateFit !== false), boundsMm, entry.params);
    for (const layer of turned) {
      // Vanligvis høyst 6 lag per algoritme; maling kan ha flere (én farge per lag)
      const local = Math.max(0, Math.min((entry.generator.meta.maxLayers ?? 6) - 1, layer.layerIndex | 0));
      const idx = Math.min(MAX_LAYERS - 1, base + local);
      const target0 = {
        layerIndex: idx,
        name: multi && entry.label ? `${entry.label}${layer.name ? ' – ' + layer.name : ''}` : layer.name || (multi ? entry.generator.meta.name : undefined),
        // Generatorer kan gi egne farger (f.eks. fargeseparasjon); svart betyr «bruk standard»
        // En farge brukeren har valgt for laget i lagstabelen, går foran
        color: entry.color || (layer.color && layer.color.toLowerCase() !== '#000000' ? layer.color : colors[idx % colors.length]),
        shapeArea: entry.shapeArea,
        stackIndex: k, // hvilket lag i lagstabelen linjene kommer fra
      };
      // Felt i mønsteret som «Fyll og skravering» skal fylle
      if (layer.guide === 'own') {
        maxIdx = Math.max(maxIdx, local);
        guides.push({ ...layer, group: k, target: target0, turnDeg: ep.designRotateDeg || 0 });
        continue;
      }
      // Hjelpelinjer til fyllet i knuter: følger med gjennom plassering og symmetri, men er ikke et lag i tegningen
      if (layer.guide) {
        guides.push({ ...layer, group: k, fillGapMm: (layer.fillGapMm || 0) * (recompute ? 1 : Math.max(1, scaleK)) });
        continue;
      }
      maxIdx = Math.max(maxIdx, local);
      if (!byIndex.has(idx)) byIndex.set(idx, { ...target0, polylines: [] });
      const target = byIndex.get(idx);
      if (layer.fillGapMm) target.fillGapMm = Math.max(target.fillGapMm || 0, layer.fillGapMm);
      if (layer.shapeFree) target.shapeFree = true; // klippes ikke mot formen (tall til baksiden)
      if (layer.paintKey) target.paintKey = layer.paintKey;
      if (layer.paintKeys) target.paintKeys = layer.paintKeys;
      // Sammenhengende skisse: trådene mellom fargeklattene, til verktøyet «🧵 Tråder» på arket
      if (layer.keepRetrace) target.keepRetrace = true;
      if (layer.threads) target.threads = layer.threads;
      if (layer.patches) target.patches = layer.patches;
      if (layer.photo) target.photo = layer.photo; // «Årringer fra foto»: avlesningen, bare til skjermen
      if (layer.droppedPatches) target.droppedPatches = layer.droppedPatches;
      for (const pl of layer.polylines) target.polylines.push(pl);
    }
    base += Math.max(1, maxIdx + 1);
  });
  return [...byIndex.values()].sort((a, b) => a.layerIndex - b.layerIndex).concat(guides);
}

// Feltene som skal fylles, klippes ikke: fyllet i dem klippes når det er tegnet
const isOwn = (l) => l.guide === 'own';
const clipDesign = (layers, b) => [...clipLayers(layers.filter((l) => !isOwn(l)), b), ...layers.filter(isOwn)];

function countPoints(layers) {
  let n = 0;
  for (const l of layers) if (!l.screenOnly) for (const pl of l.polylines) n += pl.length;
  return n;
}

/**
 * Roterer et design rundt midten av tegneområdet. fit: krymp så det roterte designet holder seg
 * innenfor området (bare hvis det ellers ville gått utenfor).
 */
export function rotateDesign(layers, b, deg, fit = true) {
  const a = ((deg || 0) * Math.PI) / 180;
  if (Math.abs(a) < 1e-6) return layers;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const c = Math.cos(a), s = Math.sin(a);
  const out = layers.map((l) => ({ ...l, polylines: l.polylines.map((pl) => pl.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c])) }));
  if (!fit) return out;
  let mx = 0, my = 0, ox = 0, oy = 0;
  for (const l of layers) if (!isOwn(l)) for (const pl of l.polylines) for (const [x, y] of pl) { ox = Math.max(ox, Math.abs(x - cx)); oy = Math.max(oy, Math.abs(y - cy)); }
  for (const l of out) if (!isOwn(l)) for (const pl of l.polylines) for (const [x, y] of pl) { mx = Math.max(mx, Math.abs(x - cx)); my = Math.max(my, Math.abs(y - cy)); }
  // Hold det roterte designet innenfor området, men ikke strammere enn originalen var
  const limX = Math.max(b.w / 2, ox), limY = Math.max(b.h / 2, oy);
  const k = Math.min(1, mx > 0 ? limX / mx : 1, my > 0 ? limY / my : 1);
  if (k >= 0.9999) return out;
  return out.map((l) => ({ ...l, polylines: l.polylines.map((pl) => pl.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k])) }));
}

/** Området et mindre design tegnes i: samme midte og flytting som placeDesign. */
export function designBounds(b, p = {}) {
  const k = (p.designScalePct ?? 100) / 100;
  const dx = ((p.designOffsetXPct ?? 0) / 100) * b.w, dy = ((p.designOffsetYPct ?? 0) / 100) * b.h;
  const w = b.w * k, h = b.h * k;
  return { x: b.x + (b.w - w) / 2 + dx, y: b.y + (b.h - h) / 2 + dy, w, h };
}

/** Skalerer og flytter ett design (ett lag i lagstabelen) i tegneområdet, og klipper mot margen. */
export function placeDesign(layers, b, p = {}) {
  const k = (p.designScalePct ?? 100) / 100;
  const dx = ((p.designOffsetXPct ?? 0) / 100) * b.w, dy = ((p.designOffsetYPct ?? 0) / 100) * b.h;
  if (Math.abs(k - 1) < 1e-6 && !dx && !dy) return layers;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const move = ([x, y]) => [cx + (x - cx) * k + dx, cy + (y - cy) * k + dy];
  return layers.map((l) => ({ ...l, polylines: isOwn(l) ? l.polylines.map((pl) => pl.map(move)) : l.polylines.flatMap((pl) => clipPolyline(pl.map(move), b)) }));
}

/** Deler tegneområdet i kolonner × rader med mellomrom. */
export function multiUpCells(b, g = {}) {
  const cols = Math.max(1, Math.min(12, Math.round(g.multiUpCols ?? 1)));
  const rows = Math.max(1, Math.min(12, Math.round(g.multiUpRows ?? 1)));
  const layout = g.multiUpLayout || 'grid';
  const count = Math.max(1, Math.round(g.multiUpCount ?? 6));
  const special = ['random', 'circle', 'cascade'].includes(layout);
  if (cols * rows === 1 && !special) return { cols, rows, gap: 0, cells: [b], layout: 'grid' };
  if (special && count === 1) return { cols, rows, gap: 0, cells: [b], layout: 'grid' };
  const gap = Math.max(0, g.multiUpGapMm ?? 6);
  const w = Math.max(1, (b.w - gap * (cols - 1)) / cols);
  const h = Math.max(1, (b.h - gap * (rows - 1)) / rows);
  const cells = [];
  const tf = []; // per kopi: { cx, cy, rot, scale, mirror }
  const rng = createRng(hashSeed((g.seed ?? 1) >>> 0, 6100));
  if (layout === 'random') {
    // Spredt: tilfeldige plasser, med variasjon i størrelse og rotasjon
    const sj = Math.max(0, Math.min(0.9, g.multiUpScaleJitter ?? 0.3));
    const rj = g.multiUpRotJitterDeg ?? 20;
    const placed = [];
    for (let t = 0; t < count * 200 && cells.length < count; t++) {
      const sc = 1 - sj * rng.random();
      const cw = w * sc, ch = h * sc;
      const x = b.x + rng.random() * Math.max(0, b.w - cw), y = b.y + rng.random() * Math.max(0, b.h - ch);
      const r = Math.hypot(cw, ch) / 2;
      if (g.multiUpOverlap === false && placed.some(([px, py, pr]) => Math.hypot(px - (x + cw / 2), py - (y + ch / 2)) < (pr + r) * 0.7)) continue;
      placed.push([x + cw / 2, y + ch / 2, r]);
      cells.push({ x, y, w: cw, h: ch });
      tf.push({ cx: x + cw / 2, cy: y + ch / 2, rot: ((rng.random() * 2 - 1) * rj * Math.PI) / 180, scale: sc, mirror: false });
    }
  } else if (layout === 'circle') {
    // Rundt en sirkel, hver kopi vendt mot midten
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const R = Math.max(0, Math.min(b.w - w, b.h - h) / 2);
    for (let k = 0; k < count; k++) {
      const a = -Math.PI / 2 + (k / count) * Math.PI * 2;
      const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      cells.push({ x: x - w / 2, y: y - h / 2, w, h });
      tf.push({ cx: x, cy: y, rot: g.multiUpRotateCopies === false ? 0 : a + Math.PI / 2, scale: 1, mirror: false });
    }
  } else if (layout === 'cascade') {
    // Trapp: hver kopi litt forskjøvet og mindre
    const shrink = 1 - Math.max(0, Math.min(0.2, g.multiUpScaleJitter ?? 0.08));
    for (let k = 0; k < count; k++) {
      const t = count > 1 ? k / (count - 1) : 0;
      const sc = Math.pow(shrink, k);
      const x = b.x + w / 2 + t * (b.w - w), y = b.y + h / 2 + t * (b.h - h);
      cells.push({ x: x - (w * sc) / 2, y: y - (h * sc) / 2, w: w * sc, h: h * sc });
      tf.push({ cx: x, cy: y, rot: 0, scale: sc, mirror: false });
    }
  } else {
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        let x = b.x + c * (w + gap), y = b.y + r * (h + gap);
        let rot = 0, mirror = false;
        if (layout === 'brick' && r % 2 === 1) {
          x += (w + gap) / 2;
          if (x + w > b.x + b.w + 0.01) continue; // den siste i forskjøvet rad får ikke plass
        }
        if (layout === 'mirror') mirror = (r + c) % 2 === 1;
        if (layout === 'rotate') rot = Math.abs(w - h) < 0.01 ? ((r + c) % 4) * (Math.PI / 2) : ((r + c) % 2) * Math.PI;
        cells.push({ x, y, w, h });
        tf.push({ cx: x + w / 2, cy: y + h / 2, rot, scale: 1, mirror });
      }
  }
  if (!cells.length) return { cols, rows, gap: 0, cells: [b], layout: 'grid' };
  // Tegningen lages i en celle med samme størrelse som alle (før skalering) og flyttes ut
  const first = { x: b.x, y: b.y, w, h };
  return { cols, rows, gap, cells, bounds: b, layout, transforms: tf, base: layout === 'grid' ? null : first };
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
