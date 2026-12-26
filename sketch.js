// sketch.js
// Hovedkontroller: p5.js i instansmodus, dynamisk parameter-UI, seed-kontroll og eksport.
// p5 brukes kun til forhåndsvisning (og PNG). SVG bygges direkte fra polylinjene.

import { setLang, getLang, LANGS, LANG_NAMES, LANG_LOCALES, t as tr } from './core/i18n.js';
import { translateDocument } from './core/i18nDom.js';
import { GENERATORS, getGenerator, defaultParams, PLACEMENT_PARAMS } from './generators/index.js';
import { OWN_FILLS, ownFillOf, ownFillOn, ownFillLinked, linkOwnFill, ownFillFromShared, FILL_DEFAULTS } from './core/ownFill.js';
import { SHARED_FILL_KEYS, knotAreaOf, knotAreaChange, moveKnotFill } from './core/knotFill.js';
import { GLOBAL_SECTIONS, KNOT_FILL_CONTROLS, PREVIEW_ONLY_KEYS, EXPORT_SECTION, MAKER_SECTION, MARK_COLORS, defaultGlobals } from './core/settings.js';
import * as Maker from './core/makerspace.js';
import { parseVectorFile, BINARY_KINDS, detectKind } from './core/vectorImport.js';
import { exportGcode, exportHPGL, exportDXF, exportLayerSVGs } from './core/exporters.js';
import { buildZip } from './core/zip.js';
import { runPipeline, DEFAULT_LAYER_COLORS, shapeWallFor } from './core/pipeline.js';
import { FILENAME_PRESETS, exportSVG, buildFilename, DEFAULT_FILENAME_TEMPLATE } from './core/svgExporter.js';
import { PAPER_BACKGROUNDS, PAPER_TYPES, DARK_PAPERS, defaultMargin } from './core/paper.js';
import { HARMONY_IDS, HARMONY_LABELS, COLOR_PALETTES, harmonyColors, analyzeColors, rgbToHsl, hexToRgb } from './core/colorHelp.js';
import { PEN_TYPES, dipWells, cleaningLayers } from './core/penTypes.js';
import { normalizeSignature } from './core/signature.js';
import { randomSeed } from './core/prng.js';
import { saveFile } from './core/download.js';
import { APP_VERSION, APP_BUILT } from './core/version.js';
import { splitByTime } from './core/splitPlot.js';
import { listPenSets, getPenSet, savePenSet, deletePenSet, makePenSet, parsePenSetText, penSetJson, snapToPens } from './core/penSets.js';
import { brushStore, paperStore } from './core/keyProfiles.js';
import { SHAPE_LABELS } from './core/shapes.js';
import { imageColors } from './core/imageColors.js';
import { PROFILE_KEYS, listProfiles, getProfile, saveProfile, deleteProfile, makeProfile, parseProfileText, analyzeDrawing, evaluateProfile } from './core/penProfile.js';
import { listPresets, getPreset, savePreset, deletePreset, makePreset, parsePresetText } from './core/presetManager.js';
import { compactPreset, expandPreset, encodeCode, decodeCode, chunkCode } from './core/shareCode.js';
import { createPhotoDialog } from './core/photoDialog.js';
import { cleanFix, straighten } from './core/straighten.js';
import { installColorWheel } from './core/colorWheel.js';
import { charcoalCanvas, turnCount, turnOf, shownAt } from './core/charcoalView.js';
import { parseEdits as parseThreadEdits, formatEdit as formatThreadEdit } from './generators/connectedSketch.js';
import { canvasToPng } from './core/pngDpi.js';
import { variantSlug } from './core/moduleName.js';
import { moduleNamesFor, modulesInFilename } from './generators/moduleIndex.js';
import { designHash, peekVersion, registerVersion, listVersions, removeVersion, listDesigns, versionLabel } from './core/designVersions.js';
import qrcode from './vendor/qrcode.mjs';
import { FEEDBACK_EMAIL, PUBLIC_URL } from './feedback.config.js';
import { exportPDF, describeImage, dataUrlToBytes } from './core/pdfExporter.js';
import { PlotWorkerClient } from './core/workerClient.js';
import { motifCrop, paletteOfImage } from './core/imagePalette.js';
import { IMAGE_SECTION, computePlacement, cropRect } from './core/imageSampler.js';
import { loadImageFile, loadImageUrl, loadImageBlob, imageToPngBlob, loadDemoImage, imageFromPixels } from './core/imageLoader.js';
import { endgrainDemo } from './core/endgrainDemo.js';
import { plankDemo } from './core/plankDemo.js';
import { applyStart } from './core/starts.js';
import { treeDemo } from './core/treeDemo.js';
import { webDemo } from './core/webDemo.js';
import { leafDemo } from './core/leafDemo.js';
import { coneDemo, cutDemo } from './core/cutDemo.js';
import { naturalDemo } from './core/naturalDemo.js';
import { surfaceDemo } from './core/surfaceDemo.js';
import { seedDemo } from './core/seedDemo.js';
import { parsePoints, formatPoints } from './generators/woodPhoto.js';
import { refreshRelevance, isRelevant } from './core/relevance.js';
import { getUiLevel, setUiLevel, isAdvanced, advancedKeys } from './core/uiLevel.js';
import { applyEraseMarks } from './core/lineEraser.js';
import { computeStats } from './core/optimizer.js';
import { buildTimeline, eventIndexAt, partialPolyline, penAt, densityGrid, inkLook, formatClock } from './core/plotSim.js';
import { THEMES, themeVars, themeColors } from './core/themes.js';
import { harmonize, isHeavyValue } from './core/harmony.js';
import { DESCRIPTIONS } from './generators/catalog.js';
import { createAlgoPicker, algoThumb, buildAreas } from './core/algoPicker.js';
import { ABOUT_DOT_ART, PREPARE_IMAGE, DOT_ART_IDS } from './generators/about.js';
import { edgeAt as celticEdgeAt } from './generators/celticKnot.js';
import { saveLastImage, loadLastImage, clearLastImage } from './core/imageStore.js';
import { ALGO_CREDITS, ENGINE_CREDITS, DATA_CREDITS, DESIGN_CREDITS, creditsFor } from './generators/credits.js';
import { analyzeImage, describeBits as describeImageBits, suggestSettings, rankAlgorithms, IMAGE_NEEDS } from './core/imageAnalysis.js';
import { ringsFromImage, ringsFromSvgText } from './core/customShape.js';
import { clearOwnKeys, clearRuntimeCache } from './core/localData.js';
import { isHexColor, safeColors, knownPlaces } from './core/safePreset.js';
import { createMask, paintSegment, applyMask, recount, mmToImagePx } from './core/imageEraser.js';
import { createToneMask, paintTone, applyTone, countTone, toneOverlayPixels } from './core/toneBrush.js';
import { MAP_SECTION } from './core/mapContext.js';
import { MAP_PRESETS, getMapPreset } from './core/mapPresets.js';
import { lonLatToPixel, haversineM } from './core/geoProjection.js';
import { createDemoAudio } from './core/audioSampler.js';
import { loadAudioFile, startRecording } from './core/audioLoader.js';
import { parseSTL, parseOBJ } from './core/mesh3d.js';
import { loadPresetDem, loadPresetOsm, fetchDem, fetchOsm, searchPlace, readMapFile } from './core/mapFetcher.js';

const STORAGE_KEY = 'penplotter-generator:v1';
const LAST_IMAGE_KEY = 'penplotter-generator:lastImage';
const MARGIN_KEYS = ['marginTopMm', 'marginRightMm', 'marginBottomMm', 'marginLeftMm'];
const CROP_KEYS = ['cropLeftPct', 'cropRightPct', 'cropTopPct', 'cropBottomPct'];

// ---------------------------------------------------------------- tilstand
const state = loadState();
let result = null; // { paper, layers, stats, timing } – med linjeviskelæret brukt
let rawResult = null; // det generatoren ga, før linjeviskelæret
let stageNotice = ''; // beskjed fra kartet (se setStageNotice)
let p5inst = null;
let recomputeQueued = false;
const client = new PlotWorkerClient();
let currentImage = null; // { id, name, data, width, height, thumbnail }
let imageCanvas = null; // for bilde-underlaget i forhåndsvisningen
let busyTimer = null;
// Kart: lastede data (ikke lagret mellom økter, unntatt valgt område i globals)
let mapData = null; // { id, name, dem, ways, tracks }
let mapFile = null; // opplastet fil: { id, name, ways, tracks }
let liveMap = null; // hentet fra nettet: { key, dem, ways, name }
let mapLoading = null;
// Lyd (lydgeneratorene): demolyd til en fil lastes opp eller tas opp
let currentAudio = null;
let currentModel = null; // { id, name, triangles: Float32Array }
let currentVector = null; // { id, name, kind, layers, notes, gcode? } fra en annen maskin
let suggestion = null; // forslag ut fra bildet: { generatorId, imageId, text, undo: { params, globals } }
let recording = null;

function loadState() {
  const base = {
    generatorId: GENERATORS[0].meta.id,
    paramsByGenerator: {},
    globals: defaultGlobals(),
    stack: null, // lagstabel: [{ generatorId, params, enabled }]
    activeLayer: 0,
    locks: {}, // låste innstillinger per algoritme: { id: [nøkler] }
    userSet: {}, // innstillinger brukeren selv har endret: { id: [nøkler] }
    keepOnSwitch: false,
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) {
      base.generatorId = saved.generatorId || base.generatorId;
      base.paramsByGenerator = saved.paramsByGenerator || {};
      base.globals = { ...base.globals, ...(saved.globals || {}) };
      base.locks = saved.locks || {};
      base.userSet = saved.userSet || {};
      base.keepOnSwitch = !!saved.keepOnSwitch;
      base.autoCrop = saved.autoCrop;
      if (Array.isArray(saved.stack) && saved.stack.length) {
        base.stack = saved.stack.filter((e) => getGenerator(e.generatorId).meta.id === e.generatorId);
        base.activeLayer = Math.min(base.stack.length - 1, Math.max(0, saved.activeLayer | 0));
      }
    }
  } catch {
    /* ignorer ødelagt lagring */
  }
  // Hver økt starter med hvitt ark (Urtica 25. des.): sort eller farget papir og invertering
  // huskes ikke til neste gang. Papirfarge velges under «Papir & layout» (lenker og oppsett kan sette den).
  if (base.globals.paperBackground !== 'white' || base.globals.invert) {
    base.globals.paperBackground = 'white';
    base.globals.invert = false;
    base.globals.paperBeforeInvert = undefined;
  }
  // TSP-kunst styres nå av linjeavstanden (Urtica 25. des.: «for groft»). Det gamle antallet punkter
  // brukes bare når et lagret oppsett eller en delt lenke hentes fram igjen.
  for (const p of [base.paramsByGenerator.tspArt, ...(base.stack || []).filter((e) => e.generatorId === 'tspArt').map((e) => e.params)]) {
    if (p) delete p.pointCount;
  }
  // Knuten hadde sitt eget fyll en kort tid: nå er det samme fyll som «Fyll og skravering»
  {
    const knots = (base.stack || []).filter((e) => e.generatorId === 'celticKnot').map((e) => e.params);
    Object.assign(base.globals, moveKnotFill(knots, base.globals));
    moveKnotFill([base.paramsByGenerator.celticKnot], {});
  }
  for (const g of GENERATORS) {
    base.paramsByGenerator[g.meta.id] = { ...defaultParams(g), ...(base.paramsByGenerator[g.meta.id] || {}) };
  }
  knownPlacesInState(base);
  if (!base.stack || !base.stack.length) {
    base.stack = [{ generatorId: base.generatorId, params: { ...base.paramsByGenerator[base.generatorId] }, enabled: true }];
    base.activeLayer = 0;
  }
  // Det aktive laget redigeres via generatorvalget og parameterpanelet
  const act = base.stack[base.activeLayer];
  const g = getGenerator(act.generatorId);
  base.generatorId = g.meta.id;
  base.paramsByGenerator[g.meta.id] = { ...defaultParams(g), ...act.params };
  return base;
}

/** Oppsett med et sted som ikke lenger er på listen, beholder koordinatene som eget sted. */
function knownPlacesInState(s) {
  knownPlaces(s.globals, MAP_SECTION.params);
  for (const g of GENERATORS) knownPlaces(s.paramsByGenerator[g.meta.id], g.meta.params);
  for (const e of s.stack || []) knownPlaces(e.params, getGenerator(e.generatorId).meta.params);
}

let skipSave = false; // settes når brukeren har bedt om å glemme lagrede data
function saveState() {
  recordHistory();
  if (skipSave) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* lagring er valgfritt */
  }
}

const currentGenerator = () => getGenerator(state.generatorId);
const currentParams = () => state.paramsByGenerator[state.generatorId];

// ---------------------------------------------------------------- lagstabel
/** Skriver det som redigeres nå tilbake til det aktive laget i stabelen. */
function syncActiveLayer() {
  const e = state.stack[state.activeLayer];
  e.generatorId = state.generatorId;
  e.params = { ...currentParams() };
}

const enabledStack = () => state.stack.filter((e) => e.enabled !== false);

/** Bruker noe i stabelen (eller det aktive laget) lyd? */
function stackUsesAudio() {
  // Også når forstyrrelsen «Lyd» er valgt under Streker
  const fxAudio = [1, 2, 3].some((k) => state.globals[`fx${k}Type`] === 'audio');
  return fxAudio || currentGenerator().meta.usesAudio || enabledStack().some((e) => getGenerator(e.generatorId).meta.usesAudio);
}

/** Bruker noe i stabelen (eller det aktive laget) en 3D-modell? */
function stackUsesVector() {
  return currentGenerator().meta.usesVector || enabledStack().some((e) => getGenerator(e.generatorId).meta.usesVector);
}
function stackUsesModel() {
  return currentGenerator().meta.usesModel || enabledStack().some((e) => getGenerator(e.generatorId).meta.usesModel);
}

/** Bruker noe i stabelen (eller det aktive laget) kart? */
function stackUsesMap() {
  return currentGenerator().meta.usesMap || enabledStack().some((e) => getGenerator(e.generatorId).meta.usesMap);
}
function mapNeeds() {
  const gens = [currentGenerator(), ...enabledStack().map((e) => getGenerator(e.generatorId))].filter((g) => g.meta.usesMap);
  return new Set(gens.flatMap((g) => g.meta.needs || []));
}

/** Bruker generatoren bilde med disse innstillingene? (usesImage kan være en funksjon av innstillingene) */
function needsImage(gen, params) {
  const u = gen.meta.usesImage;
  return typeof u === 'function' ? !!u(params || {}) : !!u;
}

/** Bruker noe i stabelen (eller det aktive laget) bilde? */
function stackUsesImage() {
  return needsImage(currentGenerator(), currentParams()) || enabledStack().some((e) => needsImage(getGenerator(e.generatorId), e.params)) || fillUsesImage();
}

/** Det globale fyllet kan følge et bilde (tetthet etter mørke). */
function fillUsesImage() {
  const g = state.globals;
  return !!g.fillShow && g.fillShow !== 'design' && g.fillDensityVariation === 'image';
}

function activateLayer(i) {
  syncActiveLayer();
  state.activeLayer = Math.max(0, Math.min(state.stack.length - 1, i));
  const e = state.stack[state.activeLayer];
  const g = getGenerator(e.generatorId);
  state.generatorId = g.meta.id;
  state.paramsByGenerator[g.meta.id] = { ...defaultParams(g), ...e.params };
  document.getElementById('generator-select').value = g.meta.id;
  buildGeneratorPanel();
  updateImagePanelVisibility();
  renderStack();
}

/** Former et lag i stabelen kan ha for seg selv. */
const STACK_OWN_SHAPES = ['circle', 'ellipse', 'rect', 'roundedRect', 'diamond', 'polygon', 'star', 'heart', 'drop', 'flower', 'cloud', 'text'];

function renderStack() {
  const list = document.getElementById('stack-list');
  list.innerHTML = '';
  const multi = state.stack.length > 1;
  document.getElementById('stack').classList.toggle('multi', multi);
  if (!multi) return;
  state.stack.forEach((e, i) => {
    const li = document.createElement('li');
    li.className = i === state.activeLayer ? 'active' : '';
    const on = document.createElement('input');
    on.type = 'checkbox';
    on.checked = e.enabled !== false;
    on.title = 'Vis/skjul laget';
    on.addEventListener('click', (ev) => ev.stopPropagation());
    on.addEventListener('change', () => {
      e.enabled = on.checked;
      linkFill();
      scheduleRecompute();
    });
    const name = document.createElement('span');
    name.className = 'stack-name';
    const gen = getGenerator(i === state.activeLayer ? state.generatorId : e.generatorId);
    const colorNo = gen.meta.id === 'colorLayer' ? (i === state.activeLayer ? currentParams() : e.params).colorIndex : null;
    name.textContent = `${i + 1}. ${colorNo ? tr(`Farge ${colorNo}`) + ' · ' : ''}${tr(gen.meta.name)}`;
    const mk = (txt, title, fn, disabled = false) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = txt;
      b.title = title;
      b.disabled = disabled;
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        fn();
      });
      return b;
    };
    const move = (d) => {
      syncActiveLayer();
      const j = i + d;
      [state.stack[i], state.stack[j]] = [state.stack[j], state.stack[i]];
      if (state.activeLayer === i) state.activeLayer = j;
      else if (state.activeLayer === j) state.activeLayer = i;
      renderStack();
      scheduleRecompute();
    };
    // Lagstabel + form: hvert lag kan tegnes inne i formen, utenfor den eller over hele området
    let area = null;
    if (state.stack.length > 1 || (state.globals.shapeType && state.globals.shapeType !== 'none')) {
      const hasShape = state.globals.shapeType && state.globals.shapeType !== 'none';
      area = document.createElement('select');
      area.className = 'stack-area';
      area.title = 'Hvor dette laget tegnes: i forhold til formen, eller i en egen form bare for dette laget';
      const opts = hasShape ? [['global', 'Som valgt i Form'], ['inside', 'Inne i formen'], ['outside', 'Utenfor formen'], ['all', 'Hele området']] : [['global', 'Hele området']];
      for (const [v, t] of opts) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = t;
        area.append(o);
      }
      for (const [kind, label, list] of [['shape', 'Egen form for laget: inne i', STACK_OWN_SHAPES], ['shapeout', 'Egen form for laget: utenfor', ['circle', 'ellipse', 'rect', 'roundedRect']]]) {
        const grp = document.createElement('optgroup');
        grp.label = label;
        for (const t of list) {
          const o = document.createElement('option');
          o.value = `${kind}:${t}`;
          o.textContent = SHAPE_LABELS[t] || t;
          grp.append(o);
        }
        area.append(grp);
      }
      area.value = e.shapeArea || 'global';
      area.addEventListener('click', (ev) => ev.stopPropagation());
      area.addEventListener('change', () => {
        e.shapeArea = area.value;
        saveState();
        scheduleRecompute();
      });
    }
    li.append(
      on,
      stackColorInput(e),
      name,
      ...(area ? [area] : []),
      mk('▲', 'Flytt opp (plottes tidligere)', () => move(-1), i === 0),
      mk('▼', 'Flytt ned (plottes senere)', () => move(1), i === state.stack.length - 1),
      mk('✕', 'Fjern laget', () => {
        syncActiveLayer();
        state.stack.splice(i, 1);
        const a = state.activeLayer > i ? state.activeLayer - 1 : Math.min(state.activeLayer, state.stack.length - 1);
        state.activeLayer = -1;
        // Aktiver uten å skrive tilbake til det slettede laget
        state.activeLayer = a;
        const e2 = state.stack[a];
        const g = getGenerator(e2.generatorId);
        state.generatorId = g.meta.id;
        state.paramsByGenerator[g.meta.id] = { ...defaultParams(g), ...e2.params };
        document.getElementById('generator-select').value = g.meta.id;
        buildGeneratorPanel();
        updateImagePanelVisibility();
        renderStack();
        scheduleRecompute();
      })
    );
    li.addEventListener('click', () => {
      if (i !== state.activeLayer) activateLayer(i);
    });
    list.append(li);
  });
  paintStackColors();
}

/** Lagene i resultatet som kommer fra ett lag i lagstabelen. */
function resultLayersOf(entry, res = result) {
  const k = enabledStack().indexOf(entry);
  return k < 0 ? [] : (res?.layers || []).filter((l) => l.stackIndex === k);
}

// Sist viste farge per lag, så fargeruten er riktig også når laget er skjult
const stackColorSeen = new WeakMap();

/** Fargeruten i lagstabelen: fargen følger laget når det flyttes, og ↺ henter tilbake fargen fra algoritmen. */
function stackColorInput(entry) {
  const box = document.createElement('span');
  box.className = 'stack-color';
  const pick = document.createElement('input');
  pick.type = 'color';
  pick.title = 'Fargen på laget';
  pick.setAttribute('aria-label', 'Fargen på laget');
  pick.addEventListener('input', () => {
    entry.color = pick.value;
    // Fargen skal gjelde også om pennen er gitt en egen farge før
    const pc = penColors().slice();
    for (const l of resultLayersOf(entry)) if (pc[l.layerIndex]) pc[l.layerIndex] = '';
    state.globals.penColors = pc;
    for (const res of new Set([rawResult, result])) for (const l of resultLayersOf(entry, res)) l.color = l.autoColor = pick.value;
    applyPenColors();
    saveState();
    updateLegend();
    paintStackColors();
    p5inst?.redraw();
  });
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = '↺';
  reset.title = 'Tilbake til fargen fra algoritmen eller bildet';
  reset.addEventListener('click', () => {
    delete entry.color;
    renderStack();
    scheduleRecompute();
  });
  box.addEventListener('click', (ev) => ev.stopPropagation());
  box.append(pick, reset);
  return box;
}

function paintStackColors() {
  document.querySelectorAll('#stack-list .stack-color').forEach((box, i) => {
    const e = state.stack[i];
    if (!e) return;
    const layers = resultLayersOf(e);
    const color = (layers.find((l) => l.polylines.length) || layers[0])?.color || e.color || stackColorSeen.get(e);
    if (color) stackColorSeen.set(e, color);
    box.firstChild.disabled = !color;
    if (/^#[0-9a-f]{6}$/i.test(color || '')) box.firstChild.value = color;
    box.lastChild.hidden = !e.color;
  });
}

// ---------------------------------------------------------------- bilde i flere lag
/**
 * Bygger bildet som en lagstabel: løse fargelag, lysest først, og en presis strektegning øverst.
 * Mørke lag får litt større avstand, så streken over fortsatt er lett å lese.
 */
async function buildImageLayers() {
  if (!currentImage) await ensureImage();
  if (!currentImage) return;
  if (document.getElementById('recipe-crop').checked) cropToMotif(true);
  const colors = paletteOfImage(effectiveImage(), Number(document.getElementById('recipe-colors').value));
  const colorGen = getGenerator('colorLayer');
  const lines = getGenerator('preciseLines');
  const angles = [-52, -40, -60, -46];
  state.stack = colors.map((c, i) => ({
    generatorId: 'colorLayer',
    params: { ...defaultParams(colorGen), colorCount: colors.length, colorIndex: i + 1, angleDeg: angles[i % angles.length], ...(c.lab[0] < 25 ? { spacingMm: 1.6, shade: 0.2 } : {}) },
    enabled: true,
  }));
  state.stack.push({ generatorId: 'preciseLines', params: defaultParams(lines), enabled: true });
  state.activeLayer = state.stack.length - 1;
  state.generatorId = 'preciseLines';
  state.paramsByGenerator.preciseLines = defaultParams(lines);
  // Fargene og lagene skal være de som bygges her
  state.globals.penColors = [];
  state.globals.eraseMarks = [];
  lineEraseHistory.length = 0;
  setGlobal('layerDistribution', 'generator');
  document.getElementById('generator-select').value = state.generatorId;
  buildGeneratorPanel();
  updateImagePanelVisibility();
  renderStack();
  applyAutoOrientation();
  scheduleRecompute();
  document.getElementById('stack').scrollIntoView({ block: 'nearest' });
}

/** Beskjærer til motivet. Beskjæring brukeren har valgt selv, røres ikke. */
function cropToMotif(force = false) {
  const now = CROP_KEYS.map((k) => state.globals[k] || 0).join();
  const own = now !== '0,0,0,0' && now !== state.autoCrop;
  if (own || (!force && now !== state.autoCrop)) return;
  const crop = motifCrop(effectiveImage()) || {};
  setGlobal('linkCrop', false);
  for (const k of CROP_KEYS) setGlobal(k, crop[k] || 0);
  state.autoCrop = CROP_KEYS.map((k) => state.globals[k]).join();
}

function bindStackControls() {
  document.getElementById('btn-stack-add').addEventListener('click', () => {
    syncActiveLayer();
    // Nytt lag starter som en kopi av det aktive, klart til å endres
    const cur = state.stack[state.activeLayer];
    state.stack.splice(state.activeLayer + 1, 0, { generatorId: cur.generatorId, params: { ...cur.params }, enabled: true });
    activateLayer(state.activeLayer + 1);
    document.getElementById('gen-section').open = true;
    scheduleRecompute();
  });
  document.getElementById('btn-image-layers').addEventListener('click', () => buildImageLayers());
  renderStack();
}

// ---------------------------------------------------------------- beregning
function scheduleRecompute() {
  if (recomputeQueued) return;
  recomputeQueued = true;
  requestAnimationFrame(() => {
    recomputeQueued = false;
    recompute();
  });
}

async function recompute() {
  syncActiveLayer();
  const needsImage = stackUsesImage();
  if (needsImage && !currentImage) await ensureImage();
  await matchDemoImage();
  const needsMap = stackUsesMap();
  if (needsMap) await ensureMapData();
  const needsAudio = stackUsesAudio();
  if (needsAudio && !currentAudio) setAudio(createDemoAudio());
  const multi = state.stack.length > 1;
  const request = {
    generatorId: state.generatorId,
    params: { ...currentParams() },
    // Flere lag oppå hverandre: alle synlige lag beregnes, hvert med sine egne innstillinger
    stack: multi
      ? enabledStack().map((e) => {
          const g = getGenerator(e.generatorId);
          return { generatorId: g.meta.id, params: { ...defaultParams(g), ...e.params }, label: g.meta.name, shapeArea: e.shapeArea || 'global', color: e.color };
        })
      : null,
    globals: { ...state.globals, uiLang: getLang() },
    image: needsImage && currentImage ? effectiveImage() : null,
    mapData: needsMap ? mapData : null,
    audioData: needsAudio ? currentAudio : null,
    modelData: stackUsesModel() ? currentModel : null,
    vectorData: stackUsesVector() ? currentVector : null,
    fontData: currentFontData(),
  };
  // Vis fremdrift bare hvis beregningen tar litt tid
  clearTimeout(busyTimer);
  busyTimer = setTimeout(() => setBusy(true, 0), 150);
  try {
    rawResult = await client.run(request, (v) => setBusy(true, v));
    sheetQr = state.globals.qrOnSheet ? await buildSheetQr() : null;
    deriveResult();
  } catch (err) {
    if (err && err.cancelled) return; // erstattet av en nyere jobb eller avbrutt
    console.error('[penplotter] Feil i generator:', err);
    result = rawResult = null;
  }
  clearTimeout(busyTimer);
  setBusy(false);
  applyPenColors();
  paintStackColors();
  updateStats();
  scheduleProfileCheck();
  updateLegend();
  updateFilenamePreview();
  if (needsMap) updateMapStatus();
  else renderStageNotice();
  if (document.getElementById('stage-tools')) updateStageToolsVisibility();
  saveState();
  if (p5inst) p5inst.redraw();
}

let busyStart = 0;
let busyTick = null;
function setBusy(on, value = 0) {
  const el = document.getElementById('busy');
  if (on && el.hidden) {
    busyStart = performance.now();
    clearInterval(busyTick);
    busyTick = setInterval(() => {
      const s = (performance.now() - busyStart) / 1000;
      document.getElementById('busy-time').textContent = `${s.toFixed(0)} s`;
      document.getElementById('busy-warn').hidden = s < 4;
    }, 250);
  }
  if (!on) {
    clearInterval(busyTick);
    document.getElementById('busy-warn').hidden = true;
    document.getElementById('busy-time').textContent = '';
  }
  el.hidden = !on;
  if (on) {
    // Algoritmer som ikke melder fremdrift får en løpende stripe
    const known = value > 0;
    el.classList.toggle('indeterminate', !known);
    document.getElementById('busy-bar').style.width = known ? `${Math.round(value * 100)}%` : '35%';
    document.getElementById('busy-pct').textContent = known ? `${Math.round(value * 100)} %` : '…';
  }
}

function cancelCompute() {
  client.cancel();
  clearTimeout(busyTimer);
  setBusy(false);
  document.getElementById('stat-ms').textContent = 'avbrutt';
}

// ---------------------------------------------------------------- bilde
/** Velg stående/liggende etter bildets (beskårne) format. */
function applyAutoOrientation() {
  if (!currentImage || !state.globals.autoOrientation || !stackUsesImage()) return;
  const c = cropRect(currentImage.width, currentImage.height, state.globals);
  const want = c.w > c.h * 1.02 ? 'landscape' : 'portrait';
  if (state.globals.orientation !== want) setGlobal('orientation', want);
}

function setImage(img, orient = true) {
  currentImage = img;
  suggestion = null;
  imageCanvas = document.createElement('canvas');
  imageCanvas.width = img.width;
  imageCanvas.height = img.height;
  imageCanvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  resetEraser();
  resetTone();
  if (state.autoCrop) cropToMotif(); // beskjæringen fra forrige bilde gjelder ikke det nye
  if (orient) applyAutoOrientation();
  const thumb = document.getElementById('image-thumb');
  thumb.src = img.thumbnail;
  document.getElementById('image-name').textContent =
    img.name === 'demo' ? 'Demobilde: ammonitt (last opp ditt eget)' : `${img.name} · ${img.width}×${img.height}`;
  updatePhotoFix();
}

// --- «Rett opp bildet»: det rettede bildet erstatter bildet i programmet, og originalen beholdes ved siden av
let photoFix = null; // { id: bildet den gjelder, original: bilde eller null, png: originalen som bytes, fix }
let photoDialog = null;
const photoFixNow = () => (photoFix && currentImage && photoFix.id === currentImage.id ? photoFix : null);
function updatePhotoFix() {
  document.getElementById('photofix-status').hidden = !photoFixNow();
}
async function originalImage() {
  const now = photoFixNow();
  if (now && !now.original) now.original = await loadImageBlob(new Blob([now.png], { type: 'image/png' }), currentImage.name).catch(() => null);
  return now?.original || currentImage;
}
function usePhoto(img, fix, original) {
  woodDemoAuto = false;
  clearWoodPoints();
  // Beskjæringen gjaldt det gamle bildet
  if (!state.autoCrop) for (const k of CROP_KEYS) if (state.globals[k]) setGlobal(k, 0);
  photoFix = fix ? { id: img.id, original, fix } : null;
  setImage(img);
  if (img.name === 'demo' && !fix) forgetLastImage();
  else rememberImage(img);
  scheduleRecompute();
}
function setupPhotoDialog() {
  photoDialog = createPhotoDialog({
    control: buildControl,
    isEasy: beginner,
    apply: (fix, source) => {
      const made = straighten(source, fix);
      if (made) usePhoto(imageFromPixels(made, source.name), fix, source);
    },
  });
  document.getElementById('btn-photofix').addEventListener('click', async () => {
    if (!currentImage) await ensureImage();
    const original = await originalImage();
    photoDialog.open(original, photoFixNow()?.original ? cleanFix(photoFixNow().fix, original.width, original.height) : null);
  });
  document.getElementById('btn-photofix-original').addEventListener('click', async () => {
    const now = photoFixNow();
    const original = await originalImage();
    if (now && original !== currentImage) usePhoto(original, null, null);
  });
}

/** Sist brukte bilde huskes (også etter omlasting); ellers brukes demobildet. */
let ensuringImage = null;
// Når bildet hentes fram igjen (omlasting, lenke eller oppsett), beholdes arkretningen som er lagret. Den følger bare
// bildet når brukeren selv har byttet til en bildealgoritme.
let orientOnEnsure = false;
function ensureImage() {
  if (currentImage) return Promise.resolve();
  if (!ensuringImage) {
    ensuringImage = (async () => {
      let img = null;
      let saved = null;
      try {
        saved = (await loadLastImage()) || JSON.parse(localStorage.getItem(LAST_IMAGE_KEY) || 'null');
        const name = saved?.name || 'bilde';
        if (saved?.png) img = await loadImageBlob(new Blob([saved.png], { type: 'image/png' }), name).catch(() => null);
        if (!img && saved?.dataUrl) img = await loadImageUrl(saved.dataUrl, name);
      } catch {
        img = null;
      }
      if (img && saved?.original && saved.fix) photoFix = { id: img.id, original: null, png: saved.original, fix: saved.fix };
      if (!currentImage) setImage(img || (await loadDemoImage()), orientOnEnsure);
      orientOnEnsure = false;
      ensuringImage = null;
    })();
  }
  return ensuringImage;
}

async function rememberImage(img) {
  const entry = { name: img.name, dataUrl: img.thumbnail };
  // Tapsfri kopi av pikslene, så tegningen blir helt lik etter omlasting (JPEG-kopien alene ga små avvik)
  // Lagres som bytes, ikke Blob: WebKit (Safari) nekter å lagre Blob i privat vindu
  const png = await imageToPngBlob(img).then((b) => b && b.arrayBuffer()).catch(() => null);
  const fixed = photoFixNow()?.id === img.id ? photoFix : null;
  const original = fixed && (fixed.png || (await imageToPngBlob(fixed.original).then((b) => b && b.arrayBuffer()).catch(() => null)));
  if (currentImage !== img) return; // byttet eller glemt i mellomtiden
  // IndexedDB rommer store bilder; localStorage er reserve (og fjernes når IndexedDB virker, så plassen frigjøres)
  (png ? saveLastImage({ ...entry, png, ...(original && { original, fix: fixed.fix }) }).then((ok) => ok || saveLastImage(entry)) : saveLastImage(entry)).then((ok) => {
    try {
      if (ok) localStorage.removeItem(LAST_IMAGE_KEY);
      else localStorage.setItem(LAST_IMAGE_KEY, JSON.stringify(entry));
    } catch {
      /* for stort for lagringen: da huskes det ikke */
    }
  });
}

function forgetLastImage() {
  clearLastImage();
  try {
    localStorage.removeItem(LAST_IMAGE_KEY);
  } catch {
    /* ignorer */
  }
}

// Årringer lest fra foto trenger et bilde av treverk. Er det bare demobildet (ammonitten) som ligger inne, byttes det
// til et testbilde programmet har regnet ut, og tilbake igjen når en annen algoritme velges.
// Arket snus etter bildet bare når brukeren bytter algoritme, ikke når siden lastes på nytt (da finnes ikke noe resultat ennå).
const PHOTO_READERS = ['wood', 'treeCrown', 'spiderWeb', 'leafVeins', 'seedHeads', 'bulbCut', 'cones', 'cracks', 'cobbles', 'stone', 'water', 'beetleTracks', 'lichen', 'shells', 'feathers', 'skeletons', 'seaUrchins']; // leser et foto av naturen, og viser hva som ble funnet
const WOOD_TESTS = [
  { cut: 'end', name: 'Testbilde av furu', make: () => endgrainDemo('pine') },
  { cut: 'end', name: 'Testbilde av bjørk', make: () => endgrainDemo('birch') },
  { cut: 'end', name: 'Testbilde med sprekker', make: () => endgrainDemo('cracked') },
  { cut: 'plank', name: 'Testbilde av planke med kvister', make: () => plankDemo('cathedral') },
  { cut: 'plank', name: 'Testbilde med stående årringer', make: () => plankDemo('quarter') },
  { cut: 'plank', name: 'Testbilde av lys planke', make: () => plankDemo('faint') },
  { cut: 'tree', name: 'Testbilde av tre uten blader', make: () => treeDemo('winter') },
  { cut: 'tree', name: 'Testbilde av tre med blader', make: () => treeDemo('summer') },
  { cut: 'tree', name: 'Testbilde av tre i disig vær', make: () => treeDemo('hazy') },
  { cut: 'web', name: 'Testbilde av nett med dugg', make: () => webDemo('dew') },
  { cut: 'web', name: 'Testbilde av nett med åpen sektor', make: () => webDemo('sector') },
  { cut: 'web', name: 'Testbilde av svakt nett', make: () => webDemo('faint') },
  { cut: 'leaf', name: 'Testbilde av grønt blad', make: () => leafDemo('green') },
  { cut: 'leaf', name: 'Testbilde av høstblad', make: () => leafDemo('autumn') },
  { cut: 'leaf', name: 'Testbilde av blad på nært hold', make: () => leafDemo('close') },
  { cut: 'leaf', name: 'Testbilde av bregne', make: () => leafDemo('fern') },
  { cut: 'seeds', name: 'Testbilde av hundekjeks', make: () => seedDemo('umbel') },
  { cut: 'seeds', name: 'Testbilde av valmuekapsler', make: () => seedDemo('poppy') },
  { cut: 'seeds', name: 'Testbilde av tistel og havre i dis', make: () => seedDemo('mist') },
  { cut: 'cut', name: 'Testbilde av rødkål', make: () => cutDemo('cabbage') },
  { cut: 'cut', name: 'Testbilde av løk', make: () => cutDemo('onion') },
  { cut: 'cone', name: 'Testbilde av furukongle', make: () => coneDemo('pine') },
  { cut: 'cone', name: 'Testbilde av kongle sett rett på stilken', make: () => coneDemo('below') },
  { cut: 'cracks', name: 'Testbilde av tørr leire', make: () => surfaceDemo('mud') },
  { cut: 'cracks', name: 'Testbilde av sprekker i is', make: () => surfaceDemo('ice') },
  { cut: 'cobbles', name: 'Testbilde av brostein i buer', make: () => surfaceDemo('arches') },
  { cut: 'cobbles', name: 'Testbilde av kuppelstein', make: () => surfaceDemo('boulders') },
  { cut: 'stone', name: 'Testbilde av gneis', make: () => naturalDemo('gneiss') },
  { cut: 'stone', name: 'Testbilde av marmor', make: () => naturalDemo('marble') },
  { cut: 'stone', name: 'Testbilde av rullestein', make: () => naturalDemo('pebbles') },
  { cut: 'water', name: 'Testbilde av ringer i vann', make: () => naturalDemo('drops') },
  { cut: 'water', name: 'Testbilde av trær som speiler seg', make: () => naturalDemo('posts') },
  { cut: 'beetle', name: 'Testbilde av spor etter granbarkbille', make: () => naturalDemo('tracks') },
  { cut: 'beetle', name: 'Testbilde av spor som en stjerne', make: () => naturalDemo('starTracks') },
  { cut: 'lichen', name: 'Testbilde av kartlav', make: () => naturalDemo('mapLichen') },
  { cut: 'lichen', name: 'Testbilde av bladlav', make: () => naturalDemo('leafLichen') },
  { cut: 'shell', name: 'Testbilde av kamskjell', make: () => naturalDemo('scallop') },
  { cut: 'shell', name: 'Testbilde av sneglehus', make: () => naturalDemo('snail') },
  { cut: 'feather', name: 'Testbilde av uglefjær', make: () => naturalDemo('owlFeather') },
  { cut: 'feather', name: 'Testbilde av påfuglfjær', make: () => naturalDemo('peacockFeather') },
  { cut: 'bones', name: 'Testbilde av dinosaurskalle', make: () => naturalDemo('dinoSkull') },
  { cut: 'bones', name: 'Testbilde av froskeskjelett', make: () => naturalDemo('frogBones') },
  { cut: 'urchin', name: 'Testbilde av et kråkebolleskall', make: () => naturalDemo('urchinTest') },
  { cut: 'urchin', name: 'Testbilde av en sanddollar', make: () => naturalDemo('sandDollar') },
];
/** Hva bildet skal vise i algoritmene med egne testbilder: endeved, planke, tre, edderkoppnett, blad, vinterstander, snitt, kongle, sprekker, brostein, stein, vann, barkbillespor, lav, skjell, fjær eller skjelett. */
const PHOTO_KINDS = { treeCrown: 'tree', spiderWeb: 'web', leafVeins: 'leaf', seedHeads: 'seeds', bulbCut: 'cut', cones: 'cone', cracks: 'cracks', cobbles: 'cobbles', stone: 'stone', water: 'water', beetleTracks: 'beetle', lichen: 'lichen', shells: 'shell', feathers: 'feather', skeletons: 'bones', seaUrchins: 'urchin' };
const photoKind = (id, params) => (PHOTO_KINDS[id] ? PHOTO_KINDS[id] : params?.photoCut === 'plank' ? 'plank' : 'end');
let woodDemoAuto = false;
async function matchDemoImage() {
  if (!currentImage) return;
  const woods = [{ generatorId: state.generatorId, params: currentParams() }, ...enabledStack()].filter((e) => PHOTO_READERS.includes(e.generatorId) && needsImage(getGenerator(e.generatorId), e.params));
  if (woods.length) {
    // Et testbilde av endeved byttes når planke velges, og omvendt. Egne bilder røres ikke.
    const cut = photoKind(woods[0].generatorId, woods[0].params);
    const test = WOOD_TESTS.find((t) => t.name === currentImage.name);
    if (currentImage.name !== 'demo' && (!test || test.cut === cut)) return;
    const next = WOOD_TESTS.find((t) => t.cut === cut);
    const auto = woodDemoAuto || currentImage.name === 'demo';
    const img = imageFromPixels(next.make(), next.name);
    if (!auto) rememberImage(img);
    setImage(img, !!rawResult);
    woodDemoAuto = auto;
  } else if (woodDemoAuto) {
    woodDemoAuto = false;
    if (stackUsesImage()) setImage(await loadDemoImage(), !!rawResult);
    else currentImage = null;
  }
}

async function handleImageFile(file) {
  if (!file) return;
  try {
    const img = await loadImageFile(file);
    woodDemoAuto = false;
    clearWoodPoints();
    setImage(img);
    rememberImage(img);
    if (!autoSuggestForImage()) scheduleRecompute();
  } catch (err) {
    document.getElementById('image-name').textContent = err.message;
  }
}

function buildImagePanel() {
  const root = document.getElementById('image-params');
  root.innerHTML = '';
  for (const def of IMAGE_SECTION.params) {
    const ctrl = buildControl(def, () => state.globals[def.key], (v) => onGlobalChange(def.key, v));
    globalControls.set(def.key, ctrl);
    root.append(ctrl);
  }
  const input = document.getElementById('image-input');
  input.addEventListener('change', () => handleImageFile(input.files[0]));
  document.getElementById('btn-demo-image').addEventListener('click', () => {
    loadDemoImage().then((img) => {
      woodDemoAuto = false;
      clearWoodPoints();
      setImage(img);
      forgetLastImage();
      scheduleRecompute();
    });
  });
  const drop = document.getElementById('image-drop');
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    handleImageFile(e.dataTransfer.files[0]);
  });
  // Dra et bilde rett inn på arket også
  const stage = document.getElementById('stage');
  stage.addEventListener('dragover', (e) => e.preventDefault());
  stage.addEventListener('drop', (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (stackUsesAudio() && f && /^audio\//.test(f.type)) handleAudioFile(f);
    else if (stackUsesMap() && f && !/^image\//.test(f.type)) handleMapFile(f);
    else if (stackUsesImage()) handleImageFile(f);
  });
}

function updateImagePanelVisibility() {
  document.getElementById('image-section').hidden = !stackUsesImage();
  document.getElementById('audio-section').hidden = !stackUsesAudio();
  document.getElementById('model-section').hidden = !stackUsesModel();
  document.getElementById('vector-section').hidden = !stackUsesVector();
  document.getElementById('font-section').hidden = !stackUsesFont();
  const usesMap = stackUsesMap();
  document.getElementById('map-section').hidden = !usesMap;
  if (usesMap) updateMapStatus();
  else setStageNotice('');
  if (document.getElementById('stage-tools')) updateStageToolsVisibility();
}

// ---------------------------------------------------------------- lyd
function setAudio(a) {
  currentAudio = a;
  const secs = a.duration < 60 ? `${a.duration.toFixed(1)} s` : `${Math.floor(a.duration / 60)} min ${Math.round(a.duration % 60)} s`;
  document.getElementById('audio-name').textContent = a.name === 'demo' ? 'Demolyd (en kort melodi)' : `${a.name} · ${secs}`;
  document.getElementById('audio-status').textContent = a.duration > 30 ? 'Velg utsnitt med «Start» og «Lengde» i parameterne.' : '';
}

async function handleAudioFile(file) {
  if (!file) return;
  const status = document.getElementById('audio-status');
  status.textContent = 'Leser lydfilen …';
  try {
    setAudio(await loadAudioFile(file));
    scheduleRecompute();
  } catch (err) {
    status.textContent = err.message;
  }
}

async function toggleRecording() {
  const btn = document.getElementById('btn-audio-record');
  const status = document.getElementById('audio-status');
  if (recording) {
    const r = recording;
    recording = null;
    btn.classList.remove('recording');
    btn.textContent = '● Ta opp';
    status.textContent = 'Behandler opptaket …';
    try {
      setAudio(await r.stop());
      scheduleRecompute();
    } catch (err) {
      status.textContent = `Opptaket kunne ikke leses: ${err.message}`;
    }
    return;
  }
  try {
    recording = await startRecording(30);
    btn.classList.add('recording');
    btn.textContent = '■ Stopp';
    status.textContent = 'Tar opp (høyst 30 sekunder) …';
    recording.stopped.then(() => {
      if (recording) toggleRecording();
    });
  } catch (err) {
    recording = null;
    status.textContent =
      err?.name === 'NotAllowedError' || err?.name === 'SecurityError'
        ? 'Mikrofonen er ikke tillatt her. Ta opp med en annen app og last opp filen i stedet.'
        : `Opptak er ikke mulig: ${err.message}`;
  }
}

function buildAudioPanel() {
  const input = document.getElementById('audio-input');
  input.addEventListener('change', () => {
    handleAudioFile(input.files[0]);
    input.value = '';
  });
  const drop = document.getElementById('audio-drop');
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    handleAudioFile(e.dataTransfer.files[0]);
  });
  document.getElementById('btn-audio-record').addEventListener('click', toggleRecording);
  document.getElementById('btn-audio-demo').addEventListener('click', () => {
    setAudio(createDemoAudio());
    scheduleRecompute();
  });
}

// ---------------------------------------------------------------- 3D-modell
async function handleModelFile(file) {
  if (!file) return;
  const status = document.getElementById('model-status');
  status.textContent = 'Leser 3D-filen …';
  try {
    const isObj = /\.obj$/i.test(file.name);
    const triangles = isObj ? parseOBJ(await file.text()) : parseSTL(await file.arrayBuffer());
    const n = triangles.length / 9;
    if (n < 1) throw new Error('Fant ingen trekanter i filen.');
    currentModel = { id: `${file.name}:${file.size}:${Date.now()}`, name: file.name, triangles };
    document.getElementById('model-name').textContent = `${file.name} · ${n.toLocaleString(LANG_LOCALES[getLang()])} trekanter`;
    status.textContent = n > 200000 ? 'Stor modell: beregningen kan ta litt tid. Forenkle modellen (f.eks. i Blender eller en slicer) for raskere svar.' : '';
    const params = currentParams();
    if (currentGenerator().meta.id === 'meshModel' && params.source !== 'upload') {
      params.source = 'upload';
      buildGeneratorPanel();
    }
    scheduleRecompute();
  } catch (err) {
    status.textContent = `Kunne ikke lese filen: ${err.message}`;
  }
}

function buildModelPanel() {
  const input = document.getElementById('model-input');
  input.addEventListener('change', () => {
    handleModelFile(input.files[0]);
    input.value = '';
  });
  const drop = document.getElementById('model-drop');
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    handleModelFile(e.dataTransfer.files[0]);
  });
}

// ---------------------------------------------------------------- kart
const MAP_NO_DEM = 'Mangler høydedata her. Velg et ferdig område, eller trykk «Hent kartdata» (henting fra nettet virker ikke på testsiden).';
const MAP_OFFLINE = 'Høydedata for området kunne ikke hentes. Kartet trenger nett første gang et område brukes: koble til, og velg algoritmen eller området på nytt.';
let mapNotice = ''; // siste feilmelding/merknad (vises til neste handling)

function mapStatus(msg, warn = false) {
  const el = document.getElementById('map-status');
  el.textContent = msg;
  el.classList.toggle('warn', warn);
}

/** Dekker høydemodellen punktet (lat, lon)? */
function demCovers(dem, lat, lon) {
  if (!dem) return false;
  const [px, py] = lonLatToPixel(lon, lat, dem.zoom);
  return px >= dem.x0 && px < dem.x0 + dem.w && py >= dem.y0 && py < dem.y0 + dem.h;
}

/**
 * Et ferdig område som dekker kartet rundt (lat, lon): brukes når et eget område ikke kan hentes fra nettet.
 * Midtpunktet og halve radien rundt må være dekket. Ellers ville kartet stoppe midt på arket uten beskjed.
 */
const presetCovering = (lat, lon) => {
  const dLat = mapRadiusKm() / 2 / 110.54;
  const dLon = mapRadiusKm() / 2 / (111.32 * Math.cos((lat * Math.PI) / 180));
  const pts = [[lat, lon], [lat - dLat, lon], [lat + dLat, lon], [lat, lon - dLon], [lat, lon + dLon]];
  return MAP_PRESETS.find((p) => pts.every(([a, b]) => demCovers(p.dem, a, b))) || null;
};

/** Radius i km for det synlige kartet (også i målestokk-modus). */
function mapRadiusKm() {
  const g = state.globals;
  if (g.scaleMode !== 'scale') return g.radiusKm;
  const b = result?.paper?.boundsMm || { w: 170, h: 257 };
  return Math.max(0.3, Math.min(40, (Math.min(b.w, b.h) / 2) * Number(g.scaleDenominator) / 1e6));
}

function mapKey() {
  const g = state.globals;
  const preset = g.mapPreset !== 'custom' ? getMapPreset(g.mapPreset) : null;
  const base = preset ? `p:${preset.id}` : liveMap ? `l:${liveMap.key}` : `c:${presetCovering(g.mapLat, g.mapLon)?.id || '-'}`;
  return `${base}|f:${mapFile?.id || '-'}`;
}

/** Sørger for at kartdata for valgt område er lastet (ferdige områder lastes automatisk). */
async function ensureMapData() {
  const key = mapKey();
  if (mapData && mapData.id === key && !mapData.failed) return; // mislykket henting prøves på nytt neste gang
  if (mapLoading?.key === key) return mapLoading.promise;
  const promise = (async () => {
    const g = state.globals;
    const preset = g.mapPreset !== 'custom' ? getMapPreset(g.mapPreset) : null;
    let dem = null;
    let ways = [];
    let name = '';
    let failed = false;
    if (!preset && liveMap) {
      ({ dem, ways, name } = liveMap);
    } else {
      const base = preset || presetCovering(g.mapLat, g.mapLon);
      if (base) {
        mapStatus(`Laster kartdata for ${base.name} …`);
        try {
          dem = await loadPresetDem(base);
          if (mapNotice === MAP_OFFLINE) mapNotice = '';
        } catch (err) {
          console.warn('[penplotter] Høydedata:', err);
          mapNotice = MAP_OFFLINE;
          failed = true;
        }
        ways = await loadPresetOsm(base);
        name = base.name;
      }
    }
    if (mapFile) {
      ways = ways.concat(mapFile.ways);
      if (!preset && mapFile.name) name = mapFile.name;
    }
    if (mapKey() === key) mapData = { id: key, name, dem, ways, tracks: mapFile?.tracks || [], points: mapFile?.points || [], failed };
  })();
  mapLoading = { key, promise };
  try {
    await promise;
  } finally {
    if (mapLoading?.key === key) mapLoading = null;
  }
}

/** Forklarer hva som er lastet, og hva som mangler for generatorene i stabelen. */
function updateMapStatus() {
  if (mapLoading) return;
  const needs = mapNeeds();
  const g = state.globals;
  const d = mapData;
  const msgs = [];
  let warn = false;
  if (mapNotice) {
    msgs.push(mapNotice);
    warn = true;
  }
  if (needs.has('dem') && !d?.dem) {
    if (!mapNotice) msgs.push(MAP_NO_DEM);
    warn = true;
  } else if (d?.dem && !demCovers(d.dem, g.mapLat, g.mapLon)) {
    msgs.push('Midtpunktet ligger utenfor høydedataene. Trykk «Hent kartdata» eller velg et område.');
    warn = true;
  }
  if (needs.has('osm') && !d?.ways?.length && !d?.points?.length) {
    msgs.push('Gatekartene trenger data fra OpenStreetMap: last opp en .osm- eller .geojson-fil for området, eller trykk «Hent kartdata» (virker bare utenfor testsiden).');
    warn = true;
  }
  if (needs.has('gpx') && !d?.tracks?.length) {
    msgs.push('Last opp en GPX-fil med turen din (fra klokke, Strava, Garmin o.l.).');
    warn = true;
  }
  if (!msgs.length && d) {
    const parts = [d.name || 'Eget område'];
    if (d.dem) parts.push('høydedata');
    if (d.ways.length) parts.push(`${d.ways.length} kartlinjer`);
    if (d.tracks.length) parts.push(`${d.tracks.length} spor`);
    msgs.push(parts.join(' · '));
  }
  mapStatus(msgs.join(' '), warn);
  // Tydelig beskjed på tegneflaten når kartet mangler det viktigste (GPX-spor eller gatedata)
  let stageMsg = '';
  if (needs.has('gpx') && !d?.tracks?.length) stageMsg = 'Turkartet trenger en GPX-fil med turen din (fra klokke, Strava, Garmin o.l.). Last den opp under «Kart». Uten spor blir det bare bakgrunnskartet.';
  else if (needs.has('osm') && !d?.ways?.length) stageMsg = 'Gatekartet trenger kartdata fra OpenStreetMap. Testsiden kan ikke hente fra nettet: bruk «Hent kartdata» i nettversjonen eller offline-filen, eller last opp en .osm-fil under «Kart» (på openstreetmap.org: Eksporter).';
  else if (d?.failed && needs.has('dem')) stageMsg = MAP_OFFLINE;
  else if (needs.has('dem') && !d?.dem) stageMsg = mapNotice || MAP_NO_DEM;
  setStageNotice(stageMsg);
}

/** Beskjed øverst på tegneflaten (vises ikke i filene). Tom tekst skjuler den. */
function setStageNotice(text) {
  stageNotice = text;
  renderStageNotice();
}

/** Er arket tomt uten en annen forklaring, sies det fra, så det ikke ser ut som om programmet har stoppet. */
function renderStageNotice() {
  const el = document.getElementById('stage-notice');
  if (!el) return;
  const empty = rawResult && !rawResult.missingImage && !rawResult.missingMap && !rawResult.layers.some((l) => l.polylines.length);
  const text = stageNotice || (empty ? (stackUsesImage() ? 'Innstillingene ga ingen linjer. Bildet kan være for lyst: prøv et bilde med mer kontrast, eller trykk Angre.' : 'Innstillingene ga ingen linjer. Trykk Angre, eller nullstill algoritmen.') : '');
  el.querySelector('span').textContent = text;
  el.hidden = !text;
}

/** Henter høydedata og OpenStreetMap for et eget område (krever nett utenfor testsiden). */
async function fetchLiveMap(name = '') {
  const g = state.globals;
  const lat = g.mapLat;
  const lon = g.mapLon;
  const r = mapRadiusKm();
  mapNotice = '';
  mapStatus('Henter høydedata og kartdata …');
  const [demRes, osmRes] = await Promise.allSettled([fetchDem(lat, lon, r), fetchOsm(lat, lon, r)]);
  const dem = demRes.status === 'fulfilled' ? demRes.value : null;
  const ways = osmRes.status === 'fulfilled' ? osmRes.value : [];
  if (!dem && osmRes.status !== 'fulfilled') {
    const fallback = presetCovering(lat, lon);
    mapNotice =
      'Henting fra nettet er blokkert her. På testsiden virker de ferdige områdene og kartfiler du laster opp' +
      (fallback ? ` (høydedata fra «${fallback.name}» brukes).` : '.');
    liveMap = null;
  } else {
    if (!dem) mapNotice = `Høydedata kunne ikke hentes (${demRes.reason?.message || 'feil'}).`;
    else if (osmRes.status !== 'fulfilled' && mapNeeds().has('osm')) mapNotice = `Gatedata kunne ikke hentes (${osmRes.reason?.message || 'feil'}).`;
    liveMap = { key: `${lat.toFixed(4)},${lon.toFixed(4)},${r.toFixed(2)}`, dem, ways, name: name || liveMap?.name || '' };
  }
  setGlobal('mapPreset', 'custom');
  mapData = null;
  scheduleRecompute();
}

function goToPlace(r) {
  mapNotice = '';
  document.getElementById('map-results').innerHTML = '';
  if (r.preset) {
    setGlobal('mapPreset', r.preset);
    onGlobalChange('mapPreset', r.preset);
    return;
  }
  setGlobal('mapLat', +r.lat.toFixed(4));
  setGlobal('mapLon', +r.lon.toFixed(4));
  if (r.bbox) {
    const [s, n, w, e] = r.bbox;
    const km = Math.max(((n - s) * 110.54) / 2, ((e - w) * 111.32 * Math.cos((r.lat * Math.PI) / 180)) / 2);
    setGlobal('radiusKm', Math.round(Math.max(1, Math.min(30, km)) * 10) / 10);
  }
  setGlobal('scaleMode', 'radius');
  liveMap = null;
  fetchLiveMap(r.name);
}

async function searchMap() {
  const q = document.getElementById('map-search').value.trim();
  const box = document.getElementById('map-results');
  box.innerHTML = '';
  if (!q) return;
  const lq = q.toLowerCase();
  const results = MAP_PRESETS.filter((p) => p.name.toLowerCase().includes(lq) || p.id.includes(lq)).map((p) => ({ name: `${p.name} (ferdig område)`, preset: p.id }));
  mapStatus('Søker …');
  try {
    results.push(...(await searchPlace(q)));
    mapNotice = '';
  } catch {
    mapNotice = results.length ? '' : 'Stedssøk er blokkert her. Velg et ferdig område, skriv inn koordinater, eller last opp en kartfil.';
  }
  for (const r of results) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'link';
    b.textContent = r.name;
    b.addEventListener('click', () => goToPlace(r));
    box.append(b);
  }
  if (!results.length && !mapNotice) mapNotice = `Fant ingen steder for «${q}» i Norge, Sverige eller Danmark.`;
  updateMapStatus();
}

async function handleMapFile(file) {
  if (!file) return;
  try {
    const f = await readMapFile(file);
    mapFile = { id: `${file.name}-${Date.now().toString(36)}`, name: f.name, ways: f.ways || [], tracks: f.tracks || [], points: f.points || [] };
    mapNotice = '';
    liveMap = null;
    // Ligger filen inne i det valgte faste området (for eksempel verneområder), beholdes området
    // med høydedataene, og filen legges oppå. Ellers flyttes kartet til filen.
    const pre = getMapPreset(state.globals.mapPreset);
    const inside = pre && haversineM(pre.lat, pre.lon, f.lat, f.lon) / 1000 < pre.radiusKm * 1.5;
    if (!inside) {
      setGlobal('mapPreset', 'custom');
      setGlobal('mapLat', +f.lat.toFixed(4));
      setGlobal('mapLon', +f.lon.toFixed(4));
      setGlobal('radiusKm', Math.round(f.radiusKm * 10) / 10);
      setGlobal('scaleMode', 'radius');
    }
    const what = f.kind === 'gpx' ? `${mapFile.tracks.length} spor` : `${mapFile.ways.length} linjer${mapFile.points.length ? `, ${mapFile.points.length} punkter` : ''}`;
    document.getElementById('map-file-name').textContent = `Fil: ${file.name} (${what})`;
    document.getElementById('map-file-row').hidden = false;
    mapData = null;
    scheduleRecompute();
  } catch (err) {
    mapNotice = `Kunne ikke lese filen: ${err.message}`;
    updateMapStatus();
  }
}

function buildMapPanel() {
  const top = document.getElementById('map-preset-row');
  const root = document.getElementById('map-params');
  top.innerHTML = '';
  root.innerHTML = '';
  for (const def of MAP_SECTION.params) {
    const ctrl = buildControl(def, () => state.globals[def.key], (v) => {
      mapNotice = '';
      onGlobalChange(def.key, v);
    });
    if (def.key) globalControls.set(def.key, ctrl);
    (def.key === 'mapPreset' ? top : root).append(ctrl);
  }
  document.getElementById('btn-map-search').addEventListener('click', searchMap);
  document.getElementById('map-search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') searchMap();
  });
  document.getElementById('btn-map-fetch').addEventListener('click', () => fetchLiveMap());
  const input = document.getElementById('map-file');
  input.addEventListener('change', () => {
    handleMapFile(input.files[0]);
    input.value = '';
  });
  document.getElementById('btn-map-file-clear').addEventListener('click', () => {
    mapFile = null;
    mapData = null;
    document.getElementById('map-file-row').hidden = true;
    scheduleRecompute();
  });
}

// ---------------------------------------------------------------- UI-bygging
function buildControl(def, getValue, onChange) {
  const wrap = document.createElement('label');
  wrap.className = 'field';
  wrap.dataset.key = def.key;
  wrap._def = def;
  const title = document.createElement('span');
  title.textContent = def.label;

  if (def.type === 'heading') {
    const h = document.createElement('h3');
    h.className = 'param-heading';
    h.textContent = def.label;
    h._def = def;
    return h;
  }
  const value = getValue();
  let input;
  if (def.type === 'range') {
    const out = document.createElement('output');
    input = document.createElement('input');
    input.type = 'range';
    input.min = def.min;
    input.max = def.max;
    input.step = def.step;
    input.value = value;
    // Konsekvent: lite til venstre, mye til høyre. Der en lav verdi betyr «mer» (f.eks. finere
    // oppløsning i mm), snus glidebryteren.
    if (def.reverse) {
      input.dir = 'rtl';
      input.classList.add('reversed');
    }
    out.textContent = formatValue(value, def.step);
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      out.textContent = formatValue(v, def.step);
      onChange(v);
    });
    wrap.append(title, out, input);
    const fill = () => {
      const mn = parseFloat(input.min);
      const mx = parseFloat(input.max);
      input.style.setProperty('--fill', `${((parseFloat(input.value) - mn) / (mx - mn || 1)) * 100}%`);
    };
    input.addEventListener('input', fill);
    const extend = (v) => {
      // Verdier utenfor spennet utvider slideren, så den fortsatt kan brukes
      if (v < parseFloat(input.min)) input.min = v;
      if (v > parseFloat(input.max)) input.max = v;
    };
    wrap._set = (v) => {
      extend(v);
      input.value = v;
      out.textContent = formatValue(v, def.step);
      fill();
    };
    // Trykk på tallet for å skrive inn en eksakt verdi (også utenfor slider-spennet)
    out.title = 'Trykk for å skrive inn en verdi';
    out.classList.add('editable');
    out.addEventListener('click', (e) => {
      e.preventDefault();
      if (wrap.querySelector('input.value-edit')) return;
      const ed = document.createElement('input');
      ed.type = 'number';
      ed.className = 'value-edit';
      ed.step = 'any';
      ed.inputMode = 'decimal';
      ed.value = input.value;
      out.hidden = true;
      wrap.insertBefore(ed, input);
      ed.focus();
      ed.select();
      let done = false;
      const commit = (save) => {
        if (done) return;
        done = true;
        const v = parseFloat(String(ed.value).replace(',', '.'));
        ed.remove();
        out.hidden = false;
        if (!save || !Number.isFinite(v)) return;
        wrap._set(v);
        onChange(v);
      };
      ed.addEventListener('keydown', (k) => {
        if (k.key === 'Enter') commit(true);
        if (k.key === 'Escape') commit(false);
      });
      ed.addEventListener('blur', () => commit(true));
    });
    if (value < def.min || value > def.max) {
      extend(value);
      input.value = value;
    }
    fill();
  } else if (def.type === 'select') {
    input = document.createElement('select');
    for (const opt of def.options) {
      const o = document.createElement('option');
      o.value = String(opt);
      o.textContent = def.labels?.[opt] ?? String(opt);
      input.append(o);
    }
    input.value = String(value);
    input.addEventListener('change', () => {
      const raw = input.value;
      const v = typeof def.options[0] === 'number' ? parseFloat(raw) : raw;
      onChange(v);
    });
    wrap.append(title, input);
    wrap._set = (v) => (input.value = String(v));
  } else if (def.type === 'text') {
    if (def.singleLine) {
      input = document.createElement('input');
      input.type = 'text';
      input.autocapitalize = 'off';
      input.autocomplete = 'off';
    } else {
      input = document.createElement('textarea');
      input.rows = Math.min(6, Math.max(2, String(value ?? '').split('\n').length + 1));
    }
    input.spellcheck = false;
    input.className = 'param-text';
    input.value = String(value ?? '');
    let timer = null;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => onChange(input.value), 600);
    });
    input.addEventListener('change', () => {
      clearTimeout(timer);
      onChange(input.value);
    });
    wrap.append(title, input);
    if (def.speech) wrap.append(speechButton(input, (txt) => onChange(txt)));
    if (def.drafts) wrap.append(draftTools(input, (txt) => onChange(txt)));
    wrap._set = (v) => (input.value = String(v ?? ''));
  } else if (def.type === 'checkbox') {
    wrap.classList.add('checkbox');
    input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !!value;
    input.addEventListener('change', () => onChange(input.checked));
    wrap.append(input, title);
    wrap._set = (v) => (input.checked = !!v);
  }
  if (def.help || def.helpByValue) attachHelp(wrap, title, def, value);
  return wrap;
}

// Forklaringene er lukket fra start og åpnes én og én med «?», eller alle samlet med ❔ øverst.
// Valget huskes ikke, så de kan ikke bli borte for godt av et uheldig trykk.
let allHelpOpen = false;
const SHOW_HELP = 'Vis forklaringen';
const HIDE_HELP = 'Skjul forklaringen';

/** Hjelpetekst under et felt, bak et «?» ved navnet. `helpByValue` gir en tekst per valgt verdi (for valglister). */
function attachHelp(wrap, title, def, value) {
  const help = document.createElement('small');
  help.className = 'field-help';
  // span og ikke button: feltet er en <label>, og en knapp foran feltet ville tatt over trykk på navnet
  const btn = document.createElement('span');
  btn.className = 'help-btn';
  btn.textContent = '?';
  btn.setAttribute('role', 'button');
  btn.tabIndex = 0;
  let open = allHelpOpen;
  const paint = () => {
    btn.hidden = !help.textContent;
    help.hidden = !open || !help.textContent;
    btn.setAttribute('aria-expanded', String(open));
    btn.title = open ? HIDE_HELP : SHOW_HELP;
  };
  const setText = (v) => {
    help.textContent = def.helpByValue?.[v] ?? def.help ?? '';
    paint();
  };
  const toggle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    open = !open;
    paint();
  };
  btn.addEventListener('click', toggle);
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') toggle(e);
  });
  btn._setOpen = (on) => {
    open = on;
    paint();
  };
  setText(value);
  title.append(' ', btn);
  wrap.append(help);
  const set = wrap._set;
  wrap._set = (v) => {
    set?.(v);
    setText(v);
  };
  wrap.addEventListener('change', (e) => {
    const t = e.target;
    setText(t.type === 'checkbox' ? t.checked : t.value);
  });
}

/** Legger en fast forklaring i en lukket boks. Beskjeder om feil og status skal ikke hit, de må synes. */
function explainBox(el, title = 'Forklaring') {
  const d = document.createElement('details');
  d.className = 'explain';
  d.open = allHelpOpen;
  const sm = document.createElement('summary');
  sm.textContent = title;
  d.append(sm, el);
  return d;
}

function formatValue(v, step) {
  const decimals = step && step < 1 ? Math.min(3, String(step).split('.')[1]?.length || 0) : 0;
  return Number(v).toFixed(decimals);
}

const globalControls = new Map();

function buildGlobalPanel() {
  const root = document.getElementById('global-params');
  root.innerHTML = '';
  globalSections.length = 0;
  const byTitle = new Map();
  GLOBAL_SECTIONS.forEach((section, i) => {
    const det = document.createElement('details');
    det.className = 'group';
    det.open = false; // alt er lukket fra start
    const sum = document.createElement('summary');
    sum.textContent = section.title;
    det.append(sum);
    det._section = section;
    globalSections.push(det);
    for (const def of section.params) {
      const ctrl = buildControl(def, () => state.globals[def.key], (v) => {
        onGlobalChange(def.key, v);
        refreshGlobalRelevance();
      });
      globalControls.set(def.key, ctrl);
      if (def.key && def.type !== 'heading') addFavStar(ctrl, def.key);
      det.append(ctrl);
      if (def.key === 'layerDistribution') det.append(buildPenColorSection());
      if (def.key === 'shapeType') det.append(buildCustomShapeRow());
      if (def.key === 'signatureSource') det.append(buildSignatureRow());
      if (def.key === 'showNodes') det.append(buildMarksOffRow());
      if (def.key === 'simMode') det.append(buildSimRow());
    }
    const rs = document.createElement('button');
    rs.type = 'button';
    rs.className = 'link section-reset';
    rs.textContent = '↺ Nullstill seksjonen';
    rs.addEventListener('click', () => {
      const defs = defaultGlobals();
      for (const def of section.params) if (def.key && def.key in defs) setGlobal(def.key, defs[def.key]);
      if (section.params.some((d) => d.key === 'fillShow')) linkFill();
      if (section.params.some((d) => d.key === 'shapeType')) state.globals.customShape = null;
      if (section.params.some((d) => d.key === 'layerDistribution')) state.globals.penColors = [];
      applyPenColors();
      saveState();
      scheduleRecompute();
    });
    det.append(rs);
    if (section.title === 'Filnavn') {
      const help = document.createElement('p');
      help.className = 'muted filename-help';
      help.innerHTML = 'Felt du kan bruke: <code>{algoritme}</code> <code>{stil}</code> <code>{format}</code> <code>{retning}</code> <code>{seed}</code> <code>{dato}</code> <code>{tid}</code> <code>{lag}</code> <code>{navn}</code> (lagret oppsett), <code>{tittel}</code>, <code>{år}</code>, <code>{penn}</code>, <code>{papir}</code> og <code>{id}</code>. Tomme felt hoppes over. Velg «Egen mal» for å skrive din egen.';
      const prev = document.createElement('p');
      prev.id = 'filename-preview';
      prev.className = 'filename-preview';
      const mod = document.createElement('p');
      mod.className = 'muted';
      mod.textContent = 'Algoritmen er alltid med i filnavnet, og arten eller typen når den er valgt. Blir navnet langt, forkortes alt annet først. Lim inn et filnavn i «Søk etter algoritme» for å finne algoritmen igjen.';
      const text = document.createElement('div');
      text.append(mod, help);
      det.insertBefore(explainBox(text), rs);
      det.insertBefore(prev, rs);
      det.addEventListener('toggle', updateFilenamePreview);
    }
    if (section.title.startsWith('Penntype'))
      det.insertBefore(buildKeyProfileBox({ store: brushStore, id: 'brush', title: 'Mine pensler og dyppepenner', placeholder: 'Navn på penselen', saveText: 'Lagre penselen', saveTitle: 'Lagrer penntype, bredde, dypping, bevegelse i karet og fart', filePrefix: 'pensel' }), rs);
    if (section.title === 'Papir & layout')
      det.insertBefore(buildKeyProfileBox({ store: paperStore, id: 'paper', title: 'Mine papirformater', placeholder: 'Navn, for eksempel «Mitt A4 med 15 mm marg»', saveText: 'Lagre papiret', saveTitle: 'Lagrer format, retning, marger og papirtype', filePrefix: 'papir' }), det.querySelector('.field') || rs);
    if (section.title.startsWith('Penntype')) {
      const pn = document.createElement('p');
      pn.id = 'pen-notes';
      pn.className = 'pen-notes';
      pn.hidden = true;
      det.insertBefore(pn, rs);
      const fit = document.createElement('button');
      fit.type = 'button';
      fit.className = 'link dip-fit';
      fit.textContent = '⇲ Gjør plass til karene i margen';
      fit.title = 'Øker margen på siden der karene står, så de får plass utenfor tegningen';
      fit.addEventListener('click', () => {
        const g = state.globals;
        const side = { top: 'marginTopMm', bottom: 'marginBottomMm', left: 'marginLeftMm', right: 'marginRightMm' }[g.dipWellPlacement];
        if (!side) return;
        if (g.linkMargins) setGlobal('linkMargins', false);
        setGlobal(side, Math.min(120, (g.dipWellSizeMm ?? 30) + 10));
        saveState();
        scheduleRecompute();
      });
      det.insertBefore(fit, rs);
      const clean = document.createElement('button');
      clean.type = 'button';
      clean.className = 'link dip-clean';
      clean.id = 'btn-clean-brush';
      clean.textContent = '⬇ Last ned rengjøringsfil (vasker penselen i vannkaret)';
      clean.title = 'En egen kort SVG som rører penselen rundt i vannkaret, stryker av og er ferdig. Plott den mellom øktene.';
      clean.addEventListener('click', () => {
        const paper = result?.paper;
        if (!paper) return;
        const { layers } = cleaningLayers(state.globals, paper, state.globals.dipRepeats ?? 3);
        if (!layers.length) return;
        const svg = exportSVG({ layers, paper, penWidthMm: state.globals.penWidthMm, background: null });
        saveFile('rengjoring-pensel.svg', new Blob([svg], { type: 'image/svg+xml' }), 'image/svg+xml');
      });
      det.insertBefore(clean, rs);
    }
    if (section.title.startsWith('Penntype')) det._after = buildProfileSection();
    if (section === EXPORT_SECTION) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-export-other';
      btn.className = 'primary export-other';
      btn.textContent = 'Last ned i valgt format';
      btn.addEventListener('click', () => downloadOther());
      // Knappen for samlet nedlasting legges under avkrysningene for formatene
      const all = document.createElement('button');
      all.type = 'button';
      all.id = 'btn-export-bundle';
      all.className = 'primary export-other';
      all.textContent = 'Last ned valgte formater samlet (zip)';
      all.addEventListener('click', () => downloadBundle());
      const series = document.createElement('button');
      series.type = 'button';
      series.id = 'btn-export-series';
      series.className = 'export-other';
      series.textContent = 'Serie: 10 varianter med ulik seed (zip)';
      series.title = 'Lager ti SVG-filer med seed, seed + 1, … og samler dem i én zip, med et oversiktsark i PNG';
      series.addEventListener('click', () => downloadSeries(10, series));
      det.append(btn);
      det.append(all);
      det.append(series);
    }
    if (section === MAKER_SECTION) buildMakerControls(det);
    if (section.title === 'Plotter-optimalisering') {
      const ns = document.createElement('p');
      ns.id = 'node-status';
      ns.className = 'muted node-status';
      det.append(ns);
    }
    byTitle.set(section.title, det);
  });
  arrangeThemes(root, byTitle);
  document.getElementById('gen-section').after(buildFavSection());
  refreshGlobalRelevance();
}

/** Panelet i to nivåer (Urtica 25. des.): temaer med blå overskrift, og seksjonene under hvert tema.
 *  Det viktigste står øverst; lagrede oppsett står nederst. */
const PANEL_THEMES = [
  { id: 'paper', title: 'Papir og penn', sections: ['Papir & layout', 'Penn, lag & forhåndsvisning', 'Penntype, pensel og maling', 'Harmoniske proporsjoner'] },
  { id: 'lines', title: 'Form, streker og fyll', sections: ['Form (avgrens mønsteret)', 'Streker: forstyrrelser, hjørner og noder', 'Fyll og skravering'] },
  { id: 'frame', title: 'Ramme, signatur og kopier', sections: ['Ramme & merker', 'Signatur', 'Flere kopier på arket'] },
  { id: 'plot', title: 'Plotting og eksport', sections: ['Plotter-optimalisering', 'Filnavn', 'Eksport til andre formater', 'Eksperimentelt: andre makerspace-maskiner'] },
  { id: 'help', title: 'Hjelp og program', ids: ['faq-section', 'theme-section', 'privacy-section', 'feedback-section', 'offline-section', 'credits-section'] },
  { id: 'save', title: 'Lagring og deling', ids: ['preset-section'] },
];
function arrangeThemes(root, byTitle) {
  const placed = new Set();
  for (const t of PANEL_THEMES) {
    const box = document.createElement('section');
    box.className = 'theme';
    box.id = `theme-${t.id}`;
    const h = document.createElement('h2');
    h.className = 'theme-head';
    h.textContent = t.title;
    box.append(h);
    for (const title of t.sections || []) {
      const det = byTitle.get(title);
      if (!det) continue;
      box.append(det);
      if (det._after) box.append(det._after);
      placed.add(title);
    }
    for (const id of t.ids || []) {
      const el = document.getElementById(id);
      if (el) box.append(el);
    }
    root.append(box);
  }
  // Seksjoner som ikke står i listen, havner under «Papir og penn» så ingenting forsvinner
  for (const [title, det] of byTitle) if (!placed.has(title)) document.getElementById('theme-paper').append(det);
}

// ---------------------------------------------------------------- favoritter (★)
const FAV_KEY = 'penplotter-generator:favorites:v1';
const favControls = new Map();
function readFavs() {
  try {
    const v = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function writeFavs(list) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(list));
  } catch {
    /* ikke lagret */
  }
}
function addFavStar(ctrl, key) {
  const star = document.createElement('span');
  star.className = 'fav-star';
  star.setAttribute('role', 'button');
  star.tabIndex = 0;
  const paint = () => {
    const on = readFavs().includes(key);
    star.textContent = on ? '★' : '☆';
    star.title = on ? 'Fjern fra favoritter' : 'Legg til i favoritter (vises øverst)';
    star.classList.toggle('on', on);
  };
  paint();
  const toggle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const list = readFavs();
    const i = list.indexOf(key);
    if (i >= 0) list.splice(i, 1);
    else list.push(key);
    writeFavs(list);
    for (const s of document.querySelectorAll(`.fav-star[data-fav="${key}"]`)) s._paint?.();
    const old = document.getElementById('fav-section');
    const open = old?.open;
    const fresh = buildFavSection();
    if (old) old.replaceWith(fresh);
    if (open || i < 0) fresh.open = true;
  };
  star.dataset.fav = key;
  star._paint = paint;
  star.addEventListener('click', toggle);
  star.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') toggle(e);
  });
  ctrl.firstChild?.after(star);
}
function buildFavSection() {
  favControls.clear();
  const det = document.createElement('details');
  det.className = 'group fav-section';
  det.id = 'fav-section';
  const sum = document.createElement('summary');
  sum.textContent = '★ Favoritter';
  det.append(sum);
  const keys = readFavs();
  const defs = new Map(GLOBAL_SECTIONS.flatMap((sec) => sec.params).filter((d) => d.key).map((d) => [d.key, d]));
  let n = 0;
  for (const key of keys) {
    const def = defs.get(key);
    if (!def) continue;
    const ctrl = buildControl(def, () => state.globals[key], (v) => {
      globalControls.get(key)?._set?.(v);
      onGlobalChange(key, v);
      refreshGlobalRelevance();
    });
    favControls.set(key, ctrl);
    addFavStar(ctrl, key);
    det.append(ctrl);
    n++;
  }
  if (!n) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'Trykk ☆ ved en innstilling for å samle den her.';
    det.append(p);
  }
  return det;
}

const globalSections = [];
let uiLevel = getUiLevel();
const beginner = () => uiLevel === 'beginner';
// Seksjoner der brukeren har trykket «vis alle» i enkel visning (gjelder til siden lastes på nytt)
const revealed = new Set();
const FIELDS_HIDDEN = [(n) => (n === 1 ? '1 innstilling er skjult – vis den' : `${n} innstillinger er skjult – vis alle`), 'Vis færre innstillinger'];
const SECTIONS_HIDDEN = [(n) => (n === 1 ? '1 seksjon er skjult – vis den' : `${n} seksjoner er skjult – vis alle`), 'Vis færre seksjoner'];

/** Knappen nederst i en seksjon som sier hvor mye enkel visning skjuler, og viser det. */
function paintLevelMore(box, n, [more, less], refresh) {
  let btn = box.querySelector(':scope > .level-more');
  const open = beginner() && revealed.has(box);
  if (!btn) {
    if (!n && !open) return;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'link level-more';
    btn.addEventListener('click', () => {
      if (!revealed.delete(box)) revealed.add(box);
      refresh();
    });
    box.append(btn);
  }
  btn.hidden = !n && !open;
  btn.setAttribute('aria-expanded', String(open));
  const text = open ? less : more(n);
  if (btn._text !== text) btn.textContent = btn._text = text;
}

function refreshGlobalRelevance() {
  for (const det of globalSections) {
    const whole = !!det._section?.advanced;
    const hide = beginner() && !whole ? (d) => isAdvanced(d) : null;
    const n = refreshRelevance(det, state.globals, revealed.has(det) ? null : hide);
    det.classList.toggle('level-hidden', whole && beginner() && !revealed.has(det.parentElement));
    paintLevelMore(det, hide ? n : 0, FIELDS_HIDDEN, refreshGlobalRelevance);
  }
  // Hele seksjoner som er skjult, meldes nederst i temaet de hører til
  const boxes = new Set(globalSections.filter((d) => d._section?.advanced && d.parentElement).map((d) => d.parentElement));
  for (const box of boxes) paintLevelMore(box, box.querySelectorAll(':scope > details.level-hidden').length, SECTIONS_HIDDEN, refreshGlobalRelevance);
  const fit = document.querySelector('.dip-fit');
  if (fit) fit.hidden = !state.globals.dipEnabled || state.globals.dipWellPlacement === 'custom';
}

/** Enkel visning (nybegynner) eller alle innstillinger. */
function applyUiLevel(level) {
  uiLevel = level;
  setUiLevel(level);
  document.body.classList.toggle('ui-beginner', level === 'beginner');
  for (const b of document.querySelectorAll('[data-uilevel]')) b.setAttribute('aria-pressed', String(b.dataset.uilevel === level));
  refreshGlobalRelevance();
  refreshGenRelevance();
}
function bindUiLevel() {
  for (const b of document.querySelectorAll('[data-uilevel]')) b.addEventListener('click', () => applyUiLevel(b.dataset.uilevel));
  applyUiLevel(uiLevel);
}

/** Hjelpetekster under innstillingene: kan skjules for et mer kompakt panel. Huskes på enheten. */
/** ❔ øverst åpner eller lukker alle forklaringene. */
function bindHelpToggle() {
  const btn = document.getElementById('btn-help-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    allHelpOpen = !allHelpOpen;
    btn.setAttribute('aria-pressed', String(allHelpOpen));
    btn.title = allHelpOpen ? 'Skjul alle forklaringene' : 'Vis alle forklaringene';
    for (const b of document.querySelectorAll('.help-btn')) b._setOpen(allHelpOpen);
    for (const d of document.querySelectorAll('details.explain')) d.open = allHelpOpen;
  });
}

/** Søk i innstillingene: viser bare feltene som passer, og åpner seksjonene de står i. */
function bindSettingsSearch() {
  const input = document.getElementById('settings-search');
  if (!input) return;
  const status = document.getElementById('settings-search-status');
  let opened = null;
  const themes = () => [...document.querySelectorAll('#global-params > .theme')];
  const others = () => [document.getElementById('fav-section'), ...document.querySelectorAll('#global-params > .theme > details')].filter((d) => d && !globalSections.includes(d));
  const run = () => {
    const q = input.value.trim().toLowerCase();
    const panel = document.getElementById('panel');
    const fields = [...panel.querySelectorAll('#gen-params .field[data-key], #global-params .field[data-key]')];
    const groups = [document.getElementById('gen-section'), ...globalSections];
    document.body.classList.toggle('searching', !!q);
    if (!q) {
      for (const f of fields) f.classList.remove('search-miss');
      for (const g of [...groups, ...themes(), ...others()]) g.classList.remove('search-miss');
      if (opened) for (const [g, was] of opened) g.open = was;
      opened = null;
      if (status) status.textContent = '';
      return;
    }
    if (!opened) opened = groups.map((g) => [g, g.open]);
    let hits = 0;
    for (const g of groups) {
      let any = false;
      for (const f of g.querySelectorAll('[data-key].field')) {
        if (f.closest('#fav-section') && g.id !== 'fav-section') continue;
        // Navn, forklaring og valgene i nedtrekkslister, så «G-code» finner formatvalget
        const text = [...f.querySelectorAll('span, .field-help, option')].map((el) => el.textContent).join(' ');
        const ok = text.toLowerCase().includes(q) && !f.hidden;
        f.classList.toggle('search-miss', !ok);
        if (ok) {
          any = true;
          hits++;
        }
      }
      g.classList.toggle('search-miss', !any);
      g.open = any;
    }
    // Temaer og seksjoner uten treff tas bort, så treffene står rett under søkefeltet
    for (const g of others()) g.classList.add('search-miss');
    for (const t of themes()) t.classList.toggle('search-miss', !t.querySelector('.field[data-key]:not(.search-miss)'));
    if (status) status.textContent = hits ? `${hits} treff` : 'Ingen treff';
    // Ingen innstilling heter slik, men kartet er i bruk: kanskje det er et sted (f.eks. «Bergen»)
    const mapSec = document.getElementById('map-section');
    if (!hits && status && mapSec && !mapSec.hidden && q.length >= 2) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'link';
      btn.textContent = 'Søk etter stedet';
      btn.addEventListener('click', () => {
        const ms = document.getElementById('map-search');
        ms.value = input.value.trim();
        input.value = '';
        run();
        mapSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        searchMap();
      });
      status.replaceChildren('Ingen treff. ', btn);
    }
  };
  input.addEventListener('input', run);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      input.value = '';
      run();
    }
  });
}

function onGlobalChange(key, value) {
  const was = state.globals[key];
  state.globals[key] = value;
  if (key in FILL_DEFAULTS) ownFillChanged(key, value, was);
  syncSharedFill(key);
  if (/^fxCenter[XY]Pct$/.test(key)) showFocusCross({ key, type: 'range', min: 0 }, value, state.globals);
  favControls.get(key)?._set?.(value);
  if (key === 'fileNamePreset' && value !== 'custom' && FILENAME_PRESETS[value]) setGlobal('fileNameTemplate', FILENAME_PRESETS[value]);
  if (key === 'fileNameTemplate' || key === 'fileNamePreset' || key === 'fileTitle' || key === 'designVersions') updateFilenamePreview();
  if (key === 'layerCount') refreshGenRelevance();
  if (/^fx[123]Type$/.test(key) || key === 'fillDensityVariation' || key === 'fillShow') updateImagePanelVisibility();

  if (key === 'paperType' && PAPER_TYPES[value]?.color) setGlobal('paperBackground', PAPER_TYPES[value].color);
  if (key === 'penType') {
    const t = PEN_TYPES[value];
    if (t?.width) setGlobal('penWidthMm', t.width);
    if (t?.minStroke != null) setGlobal('penMinStrokeMm', t.minStroke);
    if (t?.passes) setGlobal('penPasses', t.passes);
    if (t?.dip) {
      setGlobal('dipEnabled', true);
      setGlobal('dipEveryMm', t.dipEvery);
      if (value === 'brush') {
        setGlobal('dipWater', true);
        setGlobal('dipSequence', 'rinse-on-layer');
      }
    } else if (value !== 'none') setGlobal('dipEnabled', false);
    if (t && t.reverse === false && state.globals.penStrokeDirection === 'any') setGlobal('penStrokeDirection', 'down');
  }
  if (key === 'paperFormat') {
    // Standardmarg per format (A5 15, A4 20, A3 25 mm)
    const m = defaultMargin(value);
    for (const k of MARGIN_KEYS) setGlobal(k, m);
  }
  if (state.globals.linkMargins && MARGIN_KEYS.includes(key)) {
    for (const k of MARGIN_KEYS) if (k !== key) setGlobal(k, value);
  }
  if (key === 'linkMargins' && value) {
    for (const k of MARGIN_KEYS) setGlobal(k, state.globals.marginTopMm);
  }

  // Låst beskjæring: alle fire sider følger den som endres
  if (state.globals.linkCrop && CROP_KEYS.includes(key)) {
    for (const k of CROP_KEYS) if (k !== key) setGlobal(k, value);
  }
  if (key === 'linkCrop' && value) {
    const v = Math.max(...CROP_KEYS.map((k) => state.globals[k] || 0));
    for (const k of CROP_KEYS) setGlobal(k, v);
  }

  // Inverter = hvit penn på sort papir: arket blir sort og strekene hvite
  if (key === 'invert') {
    if (value) {
      if (!isDarkPaper()) state.globals.paperBeforeInvert = state.globals.paperBackground;
      setGlobal('paperBackground', 'black');
    } else if (isDarkPaper()) {
      setGlobal('paperBackground', state.globals.paperBeforeInvert || 'white');
    }
    updateLegend();
  }

  if (key === 'autoOrientation' || key.startsWith('crop') || key === 'linkCrop') applyAutoOrientation();

  // Ferdig område: midtpunkt og radius følger området
  if (key === 'mapPreset' && value !== 'custom') {
    const p = getMapPreset(value);
    if (p) {
      setGlobal('mapLat', p.lat);
      setGlobal('mapLon', p.lon);
      setGlobal('radiusKm', p.radiusKm);
      setGlobal('scaleMode', 'radius');
    }
  }

  if (key === 'shapeType') renderStack();
  if ((key === 'shapeImageThreshold' || key === 'shapeImagePart') && (shapeSourceImage || shapeSourceSvg)) {
    if (shapeSourceImage) traceShapeImage();
    else if (key === 'shapeImagePart') traceShapeSvg();
    return;
  }

  if (PREVIEW_ONLY_KEYS.has(key)) {
    saveState();
    updateLegend();
    p5inst?.redraw();
  } else {
    scheduleRecompute();
  }
}

let relevanceQueued = false;
function setGlobal(key, value) {
  state.globals[key] = value;
  globalControls.get(key)?._set(value);
  syncSharedFill(key);
  favControls.get(key)?._set?.(value);
  if (!relevanceQueued) {
    relevanceQueued = true;
    queueMicrotask(() => {
      relevanceQueued = false;
      refreshGlobalRelevance();
    });
  }
}

// ---------------------------------------------------------------- forslag ut fra bildet

async function suggestFromImage() {
  const gen = currentGenerator();
  if (!currentImage) await ensureImage();
  const st = analyzeImage(effectiveImage(), state.globals);
  const b = result?.paper?.boundsMm || { w: 170, h: 257 };
  const s = suggestSettings(gen, st, b);
  const params = currentParams();
  const undo = { params: { ...params }, globals: Object.fromEntries(Object.keys(s.globals).map((k) => [k, state.globals[k]])) };
  Object.assign(params, s.params);
  for (const [k, v] of Object.entries(s.globals)) setGlobal(k, v);
  // Hver bit og hver setning får sin egen tekstnode, så oversettelsen finner dem (Fase 12)
  const parts = ['Bildet:', describeImageBits(st).join(' · '), ...s.notes];
  // De andre bildealgoritmene: hvilke passer dette bildet best? (Urtica 25. des.)
  const ranked = rankAlgorithms(st);
  const mine = ranked.find((r) => r.id === gen.meta.id);
  const alts = ranked.filter((r) => r.id !== gen.meta.id && GENERATORS.some((g) => g.meta.id === r.id)).slice(0, 4);
  if (alts.length && (!mine || mine.score < alts[0].score - 0.15)) parts.push('Denne algoritmen passer mindre godt for dette bildet. Prøv heller en av dem under.');
  suggestion = { generatorId: gen.meta.id, imageId: currentImage?.id, parts, undo, alts };
  buildGeneratorPanel();
  scheduleRecompute();
}

function undoSuggestion() {
  if (!suggestion) return;
  const params = state.paramsByGenerator[suggestion.generatorId];
  if (params) {
    for (const k of Object.keys(params)) delete params[k];
    Object.assign(params, suggestion.undo.params);
  }
  for (const [k, v] of Object.entries(suggestion.undo.globals)) setGlobal(k, v);
  suggestion = null;
  buildGeneratorPanel();
  scheduleRecompute();
}

function buildSuggestRow(gen) {
  const wrap = document.createElement('div');
  wrap.className = 'suggest-row';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '✨ Foreslå innstillinger ut fra bildet';
  btn.addEventListener('click', () => {
    btn.disabled = true;
    btn.textContent = 'Leser bildet …';
    suggestFromImage().catch((e) => {
      btn.disabled = false;
      btn.textContent = `Kunne ikke lese bildet: ${e.message}`;
    });
  });
  wrap.append(btn);
  if (IMAGE_NEEDS[gen.meta.id]) {
    const need = document.createElement('p');
    need.className = 'muted image-need';
    need.textContent = IMAGE_NEEDS[gen.meta.id];
    wrap.append(explainBox(need));
  }
  // Fagtekster: om prikkekunst og om å forberede bildet (lukket til man åpner dem)
  if (DOT_ART_IDS.includes(gen.meta.id)) wrap.append(aboutBox(ABOUT_DOT_ART));
  if (gen.meta.usesImage) wrap.append(aboutBox(PREPARE_IMAGE));
  if (suggestion && suggestion.generatorId === gen.meta.id) {
    const note = document.createElement('p');
    note.className = 'muted suggest-note';
    appendNoteParts(note, suggestion.parts);
    const undo = document.createElement('button');
    undo.type = 'button';
    undo.className = 'link';
    undo.textContent = 'Angre forslaget';
    undo.addEventListener('click', undoSuggestion);
    wrap.append(note, undo);
    if (suggestion.alts?.length) {
      const box = document.createElement('div');
      box.className = 'suggest-alts';
      const h = document.createElement('p');
      h.className = 'muted';
      h.textContent = 'Passer også godt for dette bildet:';
      box.append(h);
      for (const a of suggestion.alts) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'suggest-alt';
        const nm = document.createElement('strong');
        nm.textContent = getGenerator(a.id).meta.name;
        const why = document.createElement('span');
        why.textContent = a.why;
        b.append(nm, why);
        b.title = 'Bytt til denne algoritmen og foreslå innstillinger';
        b.addEventListener('click', () => {
          switchGenerator(a.id);
          document.getElementById('generator-select').value = a.id;
          suggestFromImage().catch(() => {});
        });
        box.append(b);
      }
      wrap.append(box);
    }
  }
  return wrap;
}

function updateSeedNote() {
  const el = document.getElementById('seed-note');
  if (!el) return;
  const gens = [[currentGenerator(), currentParams()], ...(state.stack.length > 1 ? enabledStack().map((e) => [getGenerator(e.generatorId), e.params || {}]) : [])];
  // Seed virker hvis minst én generator bruker den (seedless kan avhenge av innstillingene)
  const seedless = ([g, p]) => (typeof g.meta.seedless === 'function' ? g.meta.seedless({ ...defaultParams(g), ...p }) : g.meta.seedless);
  el.hidden = !gens.every(seedless);
}

const keySet = (obj, id) => new Set(obj[id] || []);
function setKey(obj, id, key, on) {
  const set = keySet(obj, id);
  if (on) set.add(key);
  else set.delete(key);
  obj[id] = [...set];
}

function heavyNote(wrap, def, v) {
  const heavy = isHeavyValue(def, v);
  wrap.classList.toggle('heavy', heavy);
  let note = wrap.querySelector('.heavy-note');
  if (heavy && !note) {
    note = document.createElement('small');
    note.className = 'heavy-note';
    note.textContent = '⚠ Høy verdi: beregningen kan ta tid';
    wrap.append(note);
  } else if (!heavy && note) note.remove();
}

/** Terningen: nye harmoniske innstillinger. Låste og egne endringer beholdes. */
function rollDice() {
  const gen = currentGenerator();
  const id = gen.meta.id;
  const keep = new Set([...keySet(state.locks, id), ...keySet(state.userSet, id)]);
  const hidden = beginner() && !revealed.has(document.getElementById('gen-params')) ? advancedKeys(gen.meta) : new Set();
  const rule = state.globals.propDice !== false && state.globals.propRule && state.globals.propRule !== 'none' ? state.globals.propRule : null;
  const res = harmonize(gen.meta, currentParams(), { keep, hidden, rule });
  state.paramsByGenerator[id] = res.params;
  buildGeneratorPanel();
  const note = document.getElementById('dice-note');
  if (note) {
    const kept = keep.size ? ` ${keep.size} innstilling${keep.size === 1 ? '' : 'er'} du har låst eller endret, ble beholdt.` : '';
    note.textContent = `Nye innstillinger${res.preset ? ` med stilen «${gen.meta.params.find((d) => d.preset)?.labels?.[res.preset] || res.preset}»` : ''}.${kept}`;
  }
  scheduleRecompute();
}

// Egne startpunkter per algoritme («mitt standardoppsett»), lagret i nettleseren
const USER_DEFAULTS_KEY = 'penplotter-generator:userdefaults:v1';
function readUserDefaults() {
  try {
    const v = JSON.parse(localStorage.getItem(USER_DEFAULTS_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}
function userDefaultFor(id) {
  return readUserDefaults()[id] || null;
}
function setUserDefault(id, params) {
  const all = readUserDefaults();
  if (params) all[id] = params;
  else delete all[id];
  try {
    localStorage.setItem(USER_DEFAULTS_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}
/** Standardverdier for algoritmen: mitt eget standardoppsett hvis det finnes, ellers appens. */
function startParams(gen) {
  const mine = { ...(userDefaultFor(gen.meta.id) || {}) };
  if (gen.meta.sharedFill) moveKnotFill([mine], {});
  return knownPlaces({ ...defaultParams(gen), ...mine }, gen.meta.params);
}

function resetGenerator() {
  const gen = currentGenerator();
  state.paramsByGenerator[gen.meta.id] = startParams(gen);
  if (gen.meta.sharedFill) {
    // Fyllvalgene i panelet nullstilles også, siden de vises her
    const defs = defaultGlobals();
    for (const k of SHARED_FILL_KEYS) setGlobal(k, defs[k]);
    updateImagePanelVisibility();
  }
  if (OWN_FILLS[gen.meta.id] && ownFillLinked(state.globals)) for (const [k, v] of Object.entries(FILL_DEFAULTS)) setGlobal(k, v);
  state.locks[gen.meta.id] = [];
  state.userSet[gen.meta.id] = [];
  buildGeneratorPanel();
  scheduleRecompute();
}

const PLACEMENT_KEYS = new Set(PLACEMENT_PARAMS.map((d) => d.key));

/** «Kom i gang»: ferdige utgangspunkt med ett trykk (bare algoritmer som har meta.starts). */
function buildStartRow(gen) {
  const id = gen.meta.id;
  const box = document.createElement('div');
  box.className = 'brush-box start-box';
  const head = document.createElement('div');
  head.className = 'param-heading';
  head.textContent = 'Kom i gang';
  const row = document.createElement('div');
  row.className = 'brush-row';
  for (const start of gen.meta.starts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = start.name;
    b.addEventListener('click', () => {
      Object.assign(currentParams(), applyStart(gen.meta, currentParams(), start, keySet(state.locks, id), PLACEMENT_KEYS));
      state.userSet[id] = [];
      buildGeneratorPanel();
      scheduleRecompute();
    });
    row.append(b);
  }
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = 'Velg et utgangspunkt, og endre det du vil i feltene under. «Alle innstillinger» har de samme feltene og alle de andre.';
  box.append(head, row, explainBox(hint));
  return box;
}

function buildDiceRow() {
  const row = document.createElement('div');
  row.className = 'dice-row';
  const dice = document.createElement('button');
  dice.type = 'button';
  dice.className = 'dice-btn';
  dice.textContent = '🎲 Tilfeldig design';
  dice.title = 'Nye, harmoniske innstillinger. Det du har låst (🔒) eller endret selv, beholdes.';
  dice.addEventListener('click', rollDice);
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = '↺ Nullstill';
  reset.title = 'Tilbake til standardinnstillingene for denne algoritmen';
  reset.addEventListener('click', resetGenerator);
  const forget = document.createElement('button');
  forget.type = 'button';
  forget.className = 'link';
  forget.textContent = 'Glem mine endringer';
  forget.title = 'Terningen kan da endre alt som ikke er låst';
  forget.addEventListener('click', () => {
    state.userSet[state.generatorId] = [];
    buildGeneratorPanel();
    saveState();
  });
  const note = document.createElement('p');
  note.id = 'dice-note';
  note.className = 'muted dice-note';
  const n = keySet(state.userSet, state.generatorId).size + keySet(state.locks, state.generatorId).size;
  note.textContent = n ? `Terningen beholder ${n} innstilling${n === 1 ? '' : 'er'} du har låst eller endret (merket med prikk).` : 'Trykk 🔒 ved en innstilling for å låse den.';
  // Mitt standardoppsett for denne algoritmen
  const mine = document.createElement('button');
  mine.type = 'button';
  mine.className = 'link';
  mine.id = 'btn-user-default';
  const hasMine = !!userDefaultFor(state.generatorId);
  mine.textContent = hasMine ? 'Glem mitt standardoppsett' : 'Lagre som mitt standardoppsett';
  mine.title = hasMine ? '«Nullstill» går da tilbake til appens standard' : '«Nullstill» går da tilbake til disse innstillingene i stedet for appens standard';
  mine.addEventListener('click', () => {
    const id = state.generatorId;
    if (userDefaultFor(id)) setUserDefault(id, null);
    else {
      const { layerCount, ...params } = currentParams();
      setUserDefault(id, params);
    }
    buildGeneratorPanel();
  });
  reset.title = hasMine ? 'Tilbake til mitt standardoppsett for denne algoritmen' : reset.title;
  row.append(dice, reset, forget, mine, note);
  return row;
}

/** Sammenleggbar fagtekst med lenker til kildene. */
function aboutBox({ title, items }) {
  const d = document.createElement('details');
  d.className = 'about-box';
  const sm = document.createElement('summary');
  sm.textContent = title;
  d.append(sm);
  const ul = document.createElement('ul');
  for (const [text, link] of items) {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = text;
    li.append(span);
    if (link) {
      const a = document.createElement('a');
      a.href = link[1];
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = link[0];
      li.append(' ', a);
    }
    ul.append(li);
  }
  d.append(ul);
  return d;
}

function buildGeneratorPanel() {
  linkFill();
  updateSeedNote();
  const gen = currentGenerator();
  const id = gen.meta.id;
  document.getElementById('gen-title').textContent = gen.meta.name;
  updateStageTitle();
  paintAlgoCard();
  paintGenFav();
  refreshPresetNameSuggestion();
  const desc = document.getElementById('generator-desc');
  if (desc) desc.textContent = DESCRIPTIONS[id] || '';
  const cred = document.getElementById('generator-credits');
  if (cred) {
    cred.innerHTML = '';
    const list = creditsFor(id);
    if (list.length) {
      cred.append('Bygger på: ');
      list.forEach((c, i) => { if (i) cred.append(' · '); cred.append(creditLink(c)); });
    }
  }
  const root = document.getElementById('gen-params');
  root.innerHTML = '';
  sharedFillControls.clear();
  genControls.clear();
  if (gen.meta.starts) root.append(buildStartRow(gen));
  root.append(buildDiceRow());
  if (needsImage(gen, currentParams()) && !gen.meta.readsRawImage) root.append(buildSuggestRow(gen));
  if (gen.meta.suggestGlobals) root.append(buildSuggestGlobalsRow(gen));
  const params = currentParams();
  const locks = keySet(state.locks, id);
  const userSet = keySet(state.userSet, id);
  for (const def of gen.meta.params) {
    if (gen.meta.sharedFill && gen.meta.sharedFill.before === def.key) root.append(...buildSharedFill(gen.meta.sharedFill));
    if (def.hidden) continue;
    const ctrl = buildControl(def, () => params[def.key], (v) => {
      const filled = ownFillOn(id, params);
      params[def.key] = v;
      // Innstillinger som må være like i alle lag av samme slag (fargelagene deler bildet mellom seg)
      if (def.stackShared) for (const e of state.stack) if (e.generatorId === id) e.params[def.key] = v;
      if (def.key === 'colorIndex') renderStack();
      setKey(state.userSet, id, def.key, true);
      ctrl.classList.add('user-set');
      if (def.type === 'range') heavyNote(ctrl, def, v);
      if (def.type === 'range') showFocusCross(def, v, params);
      // Stil-presets fyller inn mange parametere på én gang
      if (def.preset && gen.meta.presets?.[v]) {
        Object.assign(params, gen.meta.presets[v]);
        buildGeneratorPanel();
      } else if (def.onPick?.[v]) {
        // Et valg kan gi et eget utgangspunkt (f.eks. superellipse = ett avrundet kvadrat); låste verdier står
        const locked = keySet(state.locks, id);
        for (const [k, val] of Object.entries(def.onPick[v])) {
          if (locked.has(k)) continue;
          // Tekst som brukeren har skrevet selv, byttes aldri ut av en mal
          const pd = gen.meta.params.find((d) => d.key === k);
          if (pd?.type === 'text') {
            const known = [pd.default, ...Object.values(def.onPick).map((o) => o[k])].filter((x) => x != null);
            if (!known.includes(params[k]) && !known.map((x) => tr(x)).includes(params[k])) continue;
            params[k] = tr(val);
            continue;
          }
          // { min: 6 } hever tallet, men lar et høyere tall stå
          params[k] = val?.min != null ? Math.max(params[k], val.min) : val;
        }
        buildGeneratorPanel();
      } else {
        // Fyllet i mønsteret vises også i «Fyll og skravering»
        if (OWN_FILLS[id]) linkFill(!filled && ownFillOn(id, params));
        refreshGenRelevance();
      }
      scheduleRecompute();
    });
    if (def.key && def.type !== 'heading') {
      genControls.set(def.key, ctrl);
      const lock = document.createElement('button');
      lock.type = 'button';
      lock.className = 'lock-btn';
      const paint = () => {
        const on = keySet(state.locks, id).has(def.key);
        lock.textContent = on ? '🔒' : '🔓';
        lock.title = on ? 'Låst: terningen endrer ikke denne' : 'Lås, så terningen ikke endrer denne';
        ctrl.classList.toggle('locked', on);
      };
      lock.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        setKey(state.locks, id, def.key, !keySet(state.locks, id).has(def.key));
        paint();
        saveState();
      });
      paint();
      ctrl.prepend(lock);
      if (userSet.has(def.key)) ctrl.classList.add('user-set');
      if (locks.has(def.key)) ctrl.classList.add('locked');
      if (def.type === 'range') heavyNote(ctrl, def, params[def.key]);
    }
    root.append(ctrl);
    if (def.key && OWN_FILLS[id] && def.key === Object.keys(OWN_FILLS[id].setAngle(0))[0]) root.append(moreFillButton({ key: 'ownFillMore', basic: true, showIf: (p) => ownFillOn(id, p) }));
  }
  refreshGenRelevance();
}

/** Anbefalte fellesinnstillinger for algoritmen (f.eks. pensel og dypping for maling). Brukes bare når du trykker. */
function buildSuggestGlobalsRow(gen) {
  const wrap = document.createElement('div');
  wrap.className = 'suggest-globals';
  const p = document.createElement('p');
  p.className = 'hint';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btn-suggest-globals';
  const want = gen.meta.suggestGlobals;
  const paint = () => {
    const done = Object.entries(want).every(([k, v]) => state.globals[k] === v);
    p.textContent = done
      ? 'Pensel, dypping, skylling og tørkepause er slått på. Juster karene under «Penntype, pensel og maling».'
      : 'Til maling passer pensel, dypping i kar, skylling i vann og tørkepause mellom lagene.';
    btn.textContent = 'Slå på anbefalte maleinnstillinger';
    btn.hidden = done;
  };
  btn.addEventListener('click', () => {
    for (const [k, v] of Object.entries(want)) setGlobal(k, v);
    saveState();
    paint();
    scheduleRecompute();
  });
  paint();
  wrap.append(p, btn);
  return wrap;
}

/** Fargenøkkel for maling: nummer, farge og blandingsråd, med nedlasting som SVG til utskrift. */
function updatePaintKey() {
  const seen = new Map();
  for (const l of result?.layers || []) for (const it of l.paintKeys || (l.paintKey ? [l.paintKey] : [])) if (!seen.has(it.n)) seen.set(it.n, it);
  const items = [...seen.values()].sort((a, b) => a.n - b.n);
  let box = document.getElementById('paint-key');
  if (!items.length) {
    if (box) box.remove();
    return;
  }
  if (!box) {
    box = document.createElement('div');
    box.id = 'paint-key';
    box.className = 'paint-key';
    document.getElementById('gen-params')?.after(box);
  }
  box.innerHTML = '';
  const h = document.createElement('div');
  h.className = 'param-heading';
  h.textContent = 'Fargenøkkel og blandingsråd';
  box.append(h);
  const ul = document.createElement('ul');
  for (const it of items) {
    const li = document.createElement('li');
    const sw = document.createElement('i');
    sw.className = 'swatch';
    sw.style.background = it.hex;
    const num = document.createElement('b');
    num.className = 'no-i18n';
    num.textContent = ` ${it.n} `;
    const mix = document.createElement('span');
    mix.className = 'no-i18n';
    mix.textContent = translateMix(it.mix);
    li.append(sw, num, mix);
    ul.append(li);
  }
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = 'Blandingsrådene bygger på en enkel modell og vanlige kunstnerfarger. Bland litt, prøv på et restpapir og juster.';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Last ned fargenøkkel (SVG til utskrift)';
  btn.addEventListener('click', () => downloadPaintKey(items));
  box.append(ul, explainBox(note), btn);
}

/** Blandingsrådet på valgt språk: «2 deler Ultramarin + 1 del Titanhvit». */
function translateMix(text) {
  return String(text)
    .split(' + ')
    .map((part) => {
      const m = part.match(/^(\d+) (del|deler) (.+)$/);
      if (!m) return tr(part);
      return `${m[1]} ${tr(m[2])} ${tr(m[3])}`;
    })
    .join(' + ');
}

function downloadPaintKey(items) {
  const rowH = 16, w = 190, top = 20;
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const rows = items
    .map((it, i) => {
      const y = top + 14 + i * rowH;
      return `<circle cx="18" cy="${y}" r="6" fill="${it.hex}" stroke="#333" stroke-width="0.3"/><text x="18" y="${y + 1.6}" font-size="5" text-anchor="middle" font-family="sans-serif" fill="#000" stroke="#fff" stroke-width="0.6" paint-order="stroke">${it.n}</text><text x="30" y="${y + 1.8}" font-size="4.2" font-family="sans-serif">${esc(translateMix(it.mix))}</text>`;
    })
    .join('');
  const h = top + 20 + items.length * rowH;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#fff"/><text x="12" y="${top}" font-size="7" font-family="sans-serif" font-weight="bold">${esc(tr('Fargenøkkel'))}</text>${rows}</svg>`;
  saveFile(`fargenokkel-${state.generatorId}.svg`, new Blob([svg], { type: 'image/svg+xml' }), 'image/svg+xml');
}

/** Skjuler innstillinger som ikke gjelder for det som er valgt. Antall lag (globalt) tas med. */
// Fyllvalgene i knutens panel: samme innstillinger som i «Fyll og skravering», vist to steder
const sharedFillControls = new Map();
let sharedFillQueued = false;
/** En felles innstilling er endret: er den også vist i algoritmens panel, følger den med. */
function syncSharedFill(key) {
  if (!sharedFillControls.size || !SHARED_FILL_KEYS.includes(key)) return;
  sharedFillControls.get(key)?._set(state.globals[key]);
  sharedFillControls.get('knotFillArea')?._set(knotAreaOf(state.globals));
  if (sharedFillQueued) return;
  sharedFillQueued = true;
  queueMicrotask(() => {
    sharedFillQueued = false;
    refreshGenRelevance();
  });
}

/** Bygger de felles fyllvalgene inn i algoritmens panel, med en knapp til resten av valgene. */
function buildSharedFill(shared) {
  const out = [];
  for (const def of KNOT_FILL_CONTROLS) {
    const own = { ...def, showIf: (p) => isRelevant(shared, p) && isRelevant(def, p) };
    const area = def.key === 'knotFillArea';
    const ctrl = buildControl(own, () => (area ? knotAreaOf(state.globals) : state.globals[def.key]), (v) => {
      const change = area ? knotAreaChange(v, state.globals, defaultGlobals()) : { [def.key]: v };
      for (const [k, val] of Object.entries(change)) {
        setGlobal(k, val);
        onGlobalChange(k, val);
      }
    });
    if (def.type !== 'heading') sharedFillControls.set(def.key, ctrl);
    out.push(ctrl);
  }
  out.push(moreFillButton({ key: 'knotFillMore', basic: true, showIf: shared.showIf }));
  return out;
}

/** Knappen i algoritmens panel som åpner «Fyll og skravering». */
function moreFillButton(def) {
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'link shared-fill-more';
  more.textContent = 'Flere valg for fyllet';
  more._def = def;
  more.addEventListener('click', () => {
    const det = globalControls.get('fillShow').closest('details');
    det.open = true;
    det.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  return more;
}

// Mønstre med eget fyll (se core/ownFill.js): fyllet vises og endres både i panelet og i «Fyll og skravering»
const genControls = new Map();
/** Lagene i stabelen, der det aktive er det som redigeres nå. */
const fillEntries = () => state.stack.map((e, i) => (i === state.activeLayer ? { generatorId: state.generatorId, params: currentParams(), enabled: e.enabled } : e));

/** Får «Fyll og skravering» til å vise fyllet i mønsteret. was: verdier fra før siste endring. */
function linkFill(force = false, was = {}) {
  const entries = fillEntries();
  const change = linkOwnFill(entries, entries[state.activeLayer], { ...state.globals, ...was }, force);
  for (const [k, v] of Object.entries(change)) if (state.globals[k] !== v) setGlobal(k, v);
  if ('fillShow' in change || 'fillDensityVariation' in change) updateImagePanelVisibility();
  // Valg som bare gjelder mønstre med eget fyll, vises bare da
  const show = (key, on) => {
    for (const ctrl of [globalControls.get(key), favControls.get(key)]) {
      const opt = ctrl?.querySelector('option[value="own"]');
      if (opt) opt.hidden = opt.disabled = !on;
    }
  };
  show('fillSource', entries.some((e) => ownFillOf(e.generatorId, e.params)));
  show('fillPattern', state.globals.fillPattern === 'own');
}

/** Et valg i «Fyll og skravering» er endret: det skrives til mønsteret når fyllet er mønsterets eget. */
function ownFillChanged(key, value, was) {
  const entries = fillEntries();
  const res = ownFillFromShared(key, value, was, state.globals, entries, entries[state.activeLayer]);
  const wasLinked = ownFillLinked({ ...state.globals, [key]: was });
  for (const [k, v] of Object.entries(res.globals)) setGlobal(k, v);
  entries.forEach((e, i) => {
    const change = res.params(e);
    if (!change) return;
    const active = i === state.activeLayer;
    Object.assign(active ? currentParams() : state.stack[i].params, change);
    for (const [k, v] of Object.entries(change)) {
      setKey(state.userSet, e.generatorId, k, true);
      if (!active) continue;
      genControls.get(k)?._set?.(v);
      genControls.get(k)?.classList.add('user-set');
    }
  });
  // Når fyllet slås på herfra, hentes mønster, avstand og vinkel fra mønsteret
  if (!ownFillLinked(state.globals)) linkFill();
  else if (wasLinked) linkFill(false, { [key]: was });
  else linkFill('keep', { fillSource: 'faces' });
  refreshGenRelevance();
}

function refreshGenRelevance() {
  const root = document.getElementById('gen-params');
  const gid = state.generatorId;
  const hide = uiLevel === 'beginner' ? (d) => isAdvanced(d, gid) : null;
  const n = !root ? 0 : refreshRelevance(root, { layerCount: state.globals.layerCount, ...(currentGenerator().meta.sharedFill ? { ...state.globals, knotFillArea: knotAreaOf(state.globals) } : {}), ...currentParams() }, revealed.has(root) ? null : hide);
  if (root) paintLevelMore(root, n, FIELDS_HIDDEN, refreshGenRelevance);
  const sg = document.querySelector('#gen-params .suggest-globals');
  const cond = currentGenerator().meta.suggestGlobalsIf;
  if (sg) sg.hidden = !!cond && !cond(currentParams());
  updateSeedNote();
}

/** Alle algoritmene i det skjulte nedtrekket. Velgeren (core/algoPicker.js) er det brukeren ser. */
function fillGeneratorOptions() {
  const sel = document.getElementById('generator-select');
  sel.innerHTML = '';
  for (const m of buildAreas(GENERATORS.map((g) => g.meta)).flatMap((a) => a.groups).flatMap((g) => g.items)) sel.add(new Option(m.name, m.id));
  sel.value = state.generatorId;
}

function switchGenerator(newId) {
  if (newId === state.generatorId) return;
  addRecentGen(newId);
  if (!currentImage) orientOnEnsure = true;
  if (state.keepOnSwitch) {
    // Behold det forrige som lag: den nye algoritmen legges oppå i stabelen
    syncActiveLayer();
    const g = getGenerator(newId);
    state.stack.splice(state.activeLayer + 1, 0, { generatorId: g.meta.id, params: { ...(state.paramsByGenerator[g.meta.id] || defaultParams(g)) }, enabled: true });
    activateLayer(state.activeLayer + 1);
    applyAutoOrientation();
    scheduleRecompute();
    return;
  }
  state.generatorId = newId;
  // Mitt standardoppsett brukes når algoritmen ikke er endret ennå
  {
    const g = getGenerator(newId);
    const mine = userDefaultFor(g.meta.id);
    const cur = state.paramsByGenerator[g.meta.id];
    if (mine && (!cur || !keySet(state.userSet, g.meta.id).size)) state.paramsByGenerator[g.meta.id] = startParams(g);
  }
  // Viskede linjer hører til tegningen som var; ny algoritme starter uten
  if (state.globals.eraseMarks?.length) {
    state.globals.eraseMarks = [];
    lineEraseHistory.length = 0;
  }
  syncActiveLayer();
  buildGeneratorPanel();
  renderStack();
  updateImagePanelVisibility();
  applyAutoOrientation();
  // Verktøyene til den valgte algoritmen åpnes
  const genDet = document.getElementById('gen-title')?.closest('details');
  if (genDet) genDet.open = true;
  if (!autoSuggestForImage()) scheduleRecompute();
}

/** Bruker «Foreslå innstillinger» av seg selv første gang et opplastet bilde møter en bildealgoritme. */
const autoTuned = new Set();
function autoSuggestForImage() {
  const gen = currentGenerator();
  if (woodDemoAuto || gen.meta.readsRawImage || !needsImage(gen, currentParams()) || state.globals.imageAutoSuggest === false || !currentImage || currentImage.name === 'demo') return false;
  const key = `${currentImage.id}:${gen.meta.id}`;
  if (autoTuned.has(key)) return false;
  autoTuned.add(key);
  suggestFromImage();
  return true;
}

/** Navneforslag for nye oppsett (Urtica 25. des.): «<Algoritme> N», første ledige nummer. Kan overskrives. */
function suggestPresetName() {
  const design = String(state.globals.designName || '').trim();
  const taken = new Set(listPresets().map((p) => (typeof p === 'string' ? p : p.name)));
  // Designnavnet foreslås først (Urtica 25. des.)
  if (design && !taken.has(design)) return design;
  const base = design || tr(currentGenerator().meta.name);
  let n = 1;
  while (taken.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}
function refreshPresetNameSuggestion() {
  const input = document.getElementById('preset-name');
  if (!input) return;
  try {
    input.placeholder = suggestPresetName();
  } catch {
    /* lagringen er utilgjengelig */
  }
}

/** Algoritmens navn i den tomme toppkanten av tegneflaten. */
function updateStageTitle() {
  const el = document.getElementById('stage-title');
  if (!el) return;
  const gen = currentGenerator();
  el.textContent = gen.meta.name;
  el.title = DESCRIPTIONS[gen.meta.id] || '';
}

/** Knapp «↑ Til toppen» i panelet: vises når panelet er rullet ned (alle skjermer). */
function bindPanelTop() {
  const btn = document.getElementById('btn-panel-top');
  const panel = document.getElementById('panel');
  if (!btn || !panel) return;
  const scroller = () => (panel.scrollHeight > panel.clientHeight + 4 && getComputedStyle(panel).overflowY !== 'visible' ? panel : document.scrollingElement);
  const update = () => btn.classList.toggle('show', scroller().scrollTop > 400);
  panel.addEventListener('scroll', update, { passive: true });
  window.addEventListener('scroll', update, { passive: true });
  btn.addEventListener('click', () => {
    scroller().scrollTo({ top: 0, behavior: 'smooth' });
    panel.scrollTo?.({ top: 0, behavior: 'smooth' });
    document.getElementById('btn-algo-open')?.focus({ preventScroll: true });
  });
  update();
}

/** Små forklaringer ved pekeren (title) kan slås av under «Utseende». Huskes på enheten.
 *  Avslått: title flyttes til data-tip, også for elementer som lages senere. */
const TIPS_KEY = 'penplotter-generator:tooltips';
let tipsOff = false;
let tipsObserver = null;
function stripTitles(root) {
  const els = root.querySelectorAll ? root.querySelectorAll('[title]') : [];
  for (const el of [root, ...els]) {
    if (!el.getAttribute || !el.hasAttribute('title')) continue;
    if (el.closest?.('svg')) continue;
    el.dataset.tip = el.getAttribute('title');
    el.removeAttribute('title');
  }
}
function applyTooltips(on) {
  tipsOff = !on;
  document.body.classList.toggle('no-tips', tipsOff);
  if (tipsOff) {
    stripTitles(document.body);
    if (!tipsObserver) {
      tipsObserver = new MutationObserver((muts) => {
        if (!tipsOff) return;
        for (const m of muts) {
          if (m.type === 'attributes') stripTitles(m.target);
          else for (const n of m.addedNodes) if (n.nodeType === 1) stripTitles(n);
        }
      });
    }
    tipsObserver.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
  } else {
    tipsObserver?.disconnect();
    for (const el of document.querySelectorAll('[data-tip]')) {
      el.setAttribute('title', el.dataset.tip);
      delete el.dataset.tip;
    }
  }
}
function bindTooltipToggle() {
  const box = document.getElementById('tooltips-toggle');
  let on = true;
  try {
    on = localStorage.getItem(TIPS_KEY) !== 'off';
  } catch {
    /* standard: på */
  }
  if (box) {
    box.checked = on;
    box.addEventListener('change', () => {
      try {
        localStorage.setItem(TIPS_KEY, box.checked ? 'on' : 'off');
      } catch {
        /* ikke lagret */
      }
      applyTooltips(box.checked);
    });
  }
  if (!on) applyTooltips(false);
}

const GEN_FAV_KEY = 'penplotter-generator:fav-generators:v1';
function readGenFavs() {
  try {
    const v = JSON.parse(localStorage.getItem(GEN_FAV_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
// Sist brukte algoritmer, vist i velgeren
const GEN_RECENT_KEY = 'penplotter-generator:recent-generators:v1';
function readRecentGens() {
  try {
    const v = JSON.parse(localStorage.getItem(GEN_RECENT_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function addRecentGen(id) {
  try {
    localStorage.setItem(GEN_RECENT_KEY, JSON.stringify([id, ...readRecentGens().filter((x) => x !== id)].slice(0, 6)));
  } catch {
    /* ikke lagret */
  }
}
function toggleGenFav(id) {
  const list = readGenFavs();
  const i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1);
  else list.push(id);
  try {
    localStorage.setItem(GEN_FAV_KEY, JSON.stringify(list));
  } catch {
    /* ikke lagret */
  }
  paintGenFav();
}
/** Kortet øverst i panelet: bildet, navnet og gruppen til algoritmen som er valgt. */
function paintAlgoCard() {
  const { meta } = currentGenerator();
  document.getElementById('algo-current-pic').replaceChildren(algoThumb(meta.id));
  document.getElementById('algo-current-name').textContent = meta.name;
}
function paintGenFav() {
  const btn = document.getElementById('btn-gen-fav');
  if (!btn) return;
  const on = readGenFavs().includes(state.generatorId);
  btn.textContent = on ? '★' : '☆';
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
  btn.title = on ? 'Fjern algoritmen fra favoritter' : 'Legg algoritmen til i favoritter (vises øverst i listen)';
}

let algoPicker = null;
/** Første gang programmet åpnes på en enhet, vises velgeren som startside. Ikke når en lenke åpner en ferdig tegning. */
const START_KEY = 'penplotter-generator:start-shown:v1';
function showStartPage() {
  if (/[#&]k=/.test(location.hash)) return;
  try {
    if (localStorage.getItem(START_KEY)) return;
    localStorage.setItem(START_KEY, '1');
  } catch {
    return; // kan ikke huskes: ikke vis den hver gang
  }
  algoPicker.open({ start: true });
}

function buildGeneratorSelect() {
  const sel = document.getElementById('generator-select');
  fillGeneratorOptions();
  document.getElementById('btn-gen-fav').addEventListener('click', () => toggleGenFav(state.generatorId));
  sel.addEventListener('change', () => switchGenerator(sel.value));
  algoPicker = createAlgoPicker({
    metas: GENERATORS.map((g) => g.meta),
    tr,
    current: () => state.generatorId,
    favorites: readGenFavs,
    recent: readRecentGens,
    toggleFavorite: toggleGenFav,
    // Et helt filnavn eller en forkortelse fra et filnavn finner algoritmen, uansett språk
    findNamed: modulesInFilename,
    choose: (id) => {
      sel.value = id;
      switchGenerator(id);
    },
  });
  document.getElementById('btn-algo-open').addEventListener('click', () => algoPicker.open());
  document.getElementById('btn-algo-change').addEventListener('click', () => algoPicker.open());
  document.getElementById('btn-home').addEventListener('click', () => algoPicker.open());
  document.getElementById('btn-algo-search').addEventListener('click', () => algoPicker.open({ withSearch: true }));
  const keep = document.getElementById('keep-on-switch');
  keep.checked = !!state.keepOnSwitch;
  keep.addEventListener('change', () => {
    state.keepOnSwitch = keep.checked;
    saveState();
  });
}

// ---------------------------------------------------------------- utseende

const THEME_KEY = 'penplotter-theme';
function loadTheme() {
  try {
    // Bare et tema brukeren selv har valgt huskes; ellers er lyst tema standard
    const t = JSON.parse(localStorage.getItem(THEME_KEY));
    return t && t.chosen ? t : { id: 'light', custom: t?.custom };
  } catch {
    return { id: 'light' };
  }
}
function applyTheme(t) {
  const vars = themeVars(themeColors(t.id, t.custom));
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);
  document.documentElement.dataset.scheme = vars['color-scheme'] || 'light';
}
applyTheme(loadTheme());

/** Lenke (eller ren tekst) til en kilde: [tekst, url]. */
function creditLink([text, url]) {
  if (!url) return document.createTextNode(text);
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.textContent = text;
  return a;
}

// Takk og kilder: alle algoritmer, felles motorer og data med lenker.
function buildCreditsSection() {
  const root = document.getElementById('credits-list');
  if (!root) return;
  const add = (title, items) => {
    const h = document.createElement('h3');
    h.textContent = title;
    const ul = document.createElement('ul');
    for (const it of items) {
      const li = document.createElement('li');
      if (it.name) { const b = document.createElement('b'); b.textContent = it.name; li.append(b, ': '); it.items.forEach((c, i) => { if (i) li.append(' · '); li.append(creditLink(c)); }); }
      else li.append(creditLink(it));
      ul.append(li);
    }
    root.append(h, ul);
  };
  add('Data og kode fra andre', DATA_CREDITS);
  add('Felles byggesteiner', ENGINE_CREDITS);
  add('Designlære: proporsjoner og farger', DESIGN_CREDITS);
  const algos = GENERATORS.filter((g) => ALGO_CREDITS[g.meta.id]).map((g) => ({ name: g.meta.name, items: ALGO_CREDITS[g.meta.id] }));
  add('Algoritmene', algos);
}

// Personvern: slett alt programmet har lagret i nettleseren (to trykk for å bekrefte).
function buildPrivacySection() {
  const btn = document.getElementById('btn-forget-local');
  const status = document.getElementById('privacy-status');
  if (!btn) return;
  let armed = false;
  btn.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      btn.textContent = 'Trykk igjen for å slette innstillinger, lagrede oppsett, tekstutkast, skrifter, håndskrift, tema og siste bilde';
      setTimeout(() => { armed = false; btn.textContent = 'Glem alt som er lagret på denne enheten'; }, 6000);
      return;
    }
    const n = clearOwnKeys(localStorage);
    clearOwnKeys(sessionStorage);
    clearLastImage();
    clearRuntimeCache();
    skipSave = true;
    status.textContent = `Slettet ${n} lagrede elementer. Siden lastes på nytt …`;
    setTimeout(() => location.reload(), 900);
  });
}

function buildThemeSection() {
  const sel = document.getElementById('theme-select');
  const box = document.getElementById('theme-custom');
  if (!sel) return;
  for (const [id, t] of [...Object.entries(THEMES), ['custom', { label: 'Egne farger' }]]) {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = t.label;
    sel.append(o);
  }
  let theme = loadTheme();
  const inputs = [...box.querySelectorAll('input[type=color]')];
  const paint = (save = true) => {
    sel.value = theme.id;
    box.hidden = theme.id !== 'custom';
    const c = themeColors(theme.id, theme.custom);
    for (const inp of inputs) inp.value = c[inp.dataset.k];
    applyTheme(theme);
    if (!save) return;
    try {
      localStorage.setItem(THEME_KEY, JSON.stringify({ ...theme, chosen: true }));
    } catch {}
  };
  sel.addEventListener('change', () => {
    // Egne farger starter fra temaet du hadde
    theme = sel.value === 'custom' ? { id: 'custom', custom: { ...themeColors(theme.id, theme.custom) } } : { id: sel.value, custom: theme.custom };
    paint();
  });
  for (const inp of inputs)
    inp.addEventListener('input', () => {
      theme = { id: 'custom', custom: { ...themeColors(theme.id, theme.custom), [inp.dataset.k]: inp.value } };
      paint();
    });
  paint(false);
}

function setSeed(seed) {
  const s = Math.max(1, Math.min(999999, Math.round(seed) || 1));
  state.globals.seed = s;
  document.getElementById('seed-input').value = s;
  scheduleRecompute();
}

function bindTopControls() {
  const seedInput = document.getElementById('seed-input');
  seedInput.value = state.globals.seed;
  seedInput.addEventListener('change', () => setSeed(parseInt(seedInput.value, 10)));
  document.getElementById('btn-seed-prev').addEventListener('click', () => setSeed(state.globals.seed - 1));
  document.getElementById('btn-seed-next').addEventListener('click', () => setSeed(state.globals.seed + 1));
  document.getElementById('btn-seed-random').addEventListener('click', () => {
    // Algoritmer uten tilfeldighet: terningen gir nye harmoniske innstillinger i stedet
    if (!document.getElementById('seed-note').hidden) rollDice();
    else setSeed(randomSeed());
  });
  document.getElementById('btn-reset-params').addEventListener('click', resetGenerator);
  document.getElementById('btn-svg').addEventListener('click', downloadSVG);
  document.getElementById('btn-png').addEventListener('click', downloadPNG);
  document.getElementById('btn-pdf').addEventListener('click', downloadPDF);
  document.getElementById('btn-cancel').addEventListener('click', cancelCompute);

  window.addEventListener('keydown', (e) => {
    // Snarveier bare når man ikke skriver i et felt (tekstfelt, tekstområde, nedtrekk, redigerbart)
    const el = e.target instanceof Element ? e.target : document.activeElement;
    const tag = el?.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
    if (tag === 'INPUT' && el.type !== 'range' && el.type !== 'checkbox') return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    if (e.key === 'r' || e.key === 'R') setSeed(randomSeed());
    // Urtica 25. des.: 1 = SVG, 2 = PDF med innstillinger, 3 = PNG.
    // Både tallrekken og talltastaturet (e.code Numpad1–3 virker også når Num Lock er av).
    const num = { Digit1: '1', Numpad1: '1', Digit2: '2', Numpad2: '2', Digit3: '3', Numpad3: '3' }[e.code] || e.key;
    if (e.key === 's' || e.key === 'S' || num === '1') { e.preventDefault(); downloadSVG(); }
    else if (num === '2') { e.preventDefault(); downloadPDF(); }
    else if (num === '3') { e.preventDefault(); downloadPNG(); }
  });
  bindExportMenu();
}

/** «Mer ▾» øverst: alle formater samlet på ett sted. */
function bindExportMenu() {
  const btn = document.getElementById('btn-export-more');
  const menu = document.getElementById('export-menu');
  if (!btn || !menu) return;
  const close = () => {
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.hidden = !menu.hidden;
    btn.setAttribute('aria-expanded', String(!menu.hidden));
  });
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target)) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) close();
  });
  menu.addEventListener('click', (e) => {
    const item = e.target.closest('[data-export]');
    if (!item) return;
    close();
    const k = item.dataset.export;
    if (k === 'svg') downloadSVG();
    else if (k === 'pdfSettings') downloadPDF();
    else if (k === 'png') downloadPNG();
    else if (k === 'bundle') downloadBundle();
    else downloadOther(k);
  });
}

// ---------------------------------------------------------------- statistikk
function updateStats() {
  const $ = (id) => document.getElementById(id);
  if (!result) {
    for (const id of ['stat-lines', 'stat-lifts', 'stat-draw', 'stat-travel', 'stat-time']) $(id).textContent = '–';
    $('stat-ms').textContent = 'feil – se konsollen';
    return;
  }
  const t = result.stats.total;
  $('stat-lines').textContent = t.polylines.toLocaleString(LANG_LOCALES[getLang()]);
  $('stat-lifts').textContent = t.penLifts.toLocaleString(LANG_LOCALES[getLang()]);
  $('stat-draw').textContent = (t.drawMm / 1000).toFixed(1);
  $('stat-travel').textContent = (t.travelMm / 1000).toFixed(1);
  $('stat-time').textContent = formatDuration(t.seconds);
  $('stat-ms').textContent = `${Math.round(result.timing.generateMs + result.timing.postMs)} ms`;
  const ns = $('node-status');
  if (ns && t.nodesBefore != null) {
    const fmtN = (n) => String(n);
    const parts = [`Noder i tegningen: ${fmtN(t.nodesAfter)}.`];
    if (t.nodesBefore > t.nodesAfter) parts.push(`Før forenkling og sammenslåing: ${fmtN(t.nodesBefore)}.`);
    sentenceStatus(ns, parts);
  }
  const pn = $('pen-notes');
  if (pn) {
    const notes = [...(result.notes || [])];
    if (t.dips) notes.unshift(`Pennen dyppes ${t.dips} ganger.`);
    pn.textContent = notes.join(' ');
    pn.hidden = !notes.length;
  }
}

function formatDuration(sec) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} t ${m % 60} min`;
}

const isDarkPaper = () => DARK_PAPERS.has(state.globals.paperBackground);

/** Lag for eksport: på mørkt papir blir sort/standard strek hvit. */
/** Fokuspunktet til algoritmen (eller strekeffekten) i mm, eller null når algoritmen ikke har noe midtpunkt. */
function currentFocusMm() {
  const params = { layerCount: state.globals.layerCount, ...currentParams() };
  const g = state.globals;
  const cands = [
    ...currentGenerator().meta.params.filter((d) => d.key && isRelevant(d, params)).map((d) => [d, params]),
    ...GLOBAL_SECTIONS.flatMap((sec) => sec.params).filter((d) => d.key && /^fxCenterXPct$/.test(d.key) && isRelevant(d, g)).map((d) => [d, g]),
  ];
  for (const [d, src] of cands) {
    if (!/X/.test(d.key)) continue;
    const fr = focusFraction(d, src[d.key], src);
    if (!fr || !result?.paper) continue;
    const b = result.paper.boundsMm;
    return { x: b.x + b.w * fr.fx, y: b.y + b.h * fr.fy, arm: Math.max(4, Math.min(b.w, b.h) * 0.05) };
  }
  return null;
}

function exportLayers() {
  const layers = result.layers.filter((l) => !l.screenOnly);
  // Fokuskrysset kommer bare med i filen når det er krysset av (Urtica 25. des.)
  if (state.globals.focusMarkInFile) {
    const f = currentFocusMm();
    if (f) {
      const idx = Math.max(-1, ...result.layers.map((l) => l.layerIndex)) + 1;
      layers.push({ layerIndex: idx, name: 'Fokuspunkt', color: '#d81e1e', polylines: [[[f.x - f.arm, f.y], [f.x + f.arm, f.y]], [[f.x, f.y - f.arm], [f.x, f.y + f.arm]]] });
    }
  }
  // Lagnavnene i filen skrives på valgt språk
  for (let i = 0; i < layers.length; i++) if (layers[i].name) layers[i] = { ...layers[i], name: tr(layers[i].name) };
  if (!isDarkPaper()) return layers;
  return layers.map((l) => ({ ...l, color: l.color === '#111111' || l.color === '#000000' ? '#ffffff' : l.color }));
}

const exportBackground = () => (isDarkPaper() ? PAPER_BACKGROUNDS[state.globals.paperBackground] : null);

function layerColor(idx) {
  const bg = state.globals.paperBackground;
  const dark = DARK_PAPERS.has(bg);
  if (state.globals.monochromePreview) return dark ? '#f1f1f1' : '#111111';
  const layer = result?.layers.find((l) => l.layerIndex === idx);
  const c = layer?.color || DEFAULT_LAYER_COLORS[idx % DEFAULT_LAYER_COLORS.length];
  if (dark && (c === '#111111' || c === '#000000')) return '#f1f1f1';
  return c;
}

// ---------------------------------------------------------------- egen form
// Kildebildet for en egen form holdes i minnet, så terskel og invertering kan endres etterpå
let shapeSourceImage = null;

function setShapeStatus(text) {
  const el = document.getElementById('custom-shape-status');
  if (el) el.textContent = text;
}

function describeCustomShape() {
  const cs = state.globals.customShape;
  if (!cs?.rings?.length) return 'Ingen egen form lastet opp ennå.';
  const pts = cs.rings.reduce((n, r) => n + r.length, 0);
  return `Egen form: ${cs.name} (${cs.rings.length} ${cs.rings.length === 1 ? 'omriss' : 'omriss'}, ${pts} punkter)`;
}

function useCustomShape(name, source, rings) {
  if (!rings.length) {
    setShapeStatus('Fant ingen form. Prøv en annen terskel eller en fil med tydelig silhuett.');
    return;
  }
  state.globals.customShape = { name, source, rings };
  setGlobal('shapeType', 'custom');
  setShapeStatus(describeCustomShape());
  scheduleRecompute();
}

let shapeSourceSvg = null;
function traceShapeSvg() {
  if (!shapeSourceSvg) return;
  const rings = ringsFromSvgText(shapeSourceSvg.text);
  // «Det hvite er formen»: alt rundt figurene (innenfor rammen rundt dem) blir formen
  if (state.globals.shapeImagePart === 'light' && rings.length) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const m = 0.06;
    rings.unshift([[x0 - m, y0 - m], [x1 + m, y0 - m], [x1 + m, y1 + m], [x0 - m, y1 + m]]);
  }
  useCustomShape(shapeSourceSvg.name, 'svg', rings);
}

function traceShapeImage() {
  if (!shapeSourceImage) return;
  const rings = ringsFromImage(shapeSourceImage, { threshold: state.globals.shapeImageThreshold ?? 0.5, invert: state.globals.shapeImagePart === 'light' });
  useCustomShape(shapeSourceImage.name || 'bilde', 'image', rings);
}

async function handleShapeFile(file) {
  try {
    setShapeStatus('Leser formen …');
    if (/svg/i.test(file.type) || /\.svg$/i.test(file.name)) {
      const text = await file.text();
      shapeSourceImage = null;
      shapeSourceSvg = { name: file.name.replace(/\.[^.]+$/, ''), text };
      traceShapeSvg();
    } else {
      shapeSourceSvg = null;
      shapeSourceImage = await loadImageFile(file, 1200);
      traceShapeImage();
    }
  } catch (err) {
    console.error(err);
    setShapeStatus('Kunne ikke lese filen: ' + (err?.message || err));
  }
}

/** Opplasting av håndskrevet signatur og knapper for plassering, størrelse og vinkel. */
function buildSignatureRow() {
  const wrap = document.createElement('div');
  wrap.className = 'signature-row';
  const up = document.createElement('label');
  up.className = 'link sig-upload';
  up.textContent = 'Last opp håndskrevet signatur (SVG)';
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.svg,image/svg+xml';
  inp.hidden = true;
  const status = document.createElement('small');
  status.className = 'field-help sig-status';
  const showStatus = () => {
    const sv = state.globals.signatureSvg;
    status.textContent = sv ? `Bruker «${sv.name}» (${sv.lines.length} streker).` : 'Ingen håndskrevet signatur lastet opp ennå.';
  };
  inp.addEventListener('change', async () => {
    const file = inp.files[0];
    inp.value = '';
    if (!file) return;
    try {
      const rings = ringsFromSvgText(await file.text(), document, { raw: true });
      const sig = normalizeSignature(rings, file.name.replace(/\.[^.]+$/, ''));
      if (!sig) throw new Error('Fant ingen streker i filen');
      state.globals.signatureSvg = sig;
      setGlobal('signatureSource', 'svg');
      setGlobal('showSignature', true);
      showStatus();
      saveState();
      scheduleRecompute();
    } catch (err) {
      status.textContent = 'Kunne ikke lese filen: ' + (err?.message || err);
    }
  });
  up.append(inp);
  const pad = document.createElement('div');
  pad.className = 'sig-pad';
  const nudge = (key, delta, min, max) => () => {
    const v = Math.max(min, Math.min(max, Math.round(((state.globals[key] ?? 0) + delta) * 10) / 10));
    setGlobal(key, v);
    saveState();
    scheduleRecompute();
  };
  const buttons = [
    ['←', 'Flytt til venstre', nudge('signatureOffsetXMm', -1, -100, 100)],
    ['→', 'Flytt til høyre', nudge('signatureOffsetXMm', 1, -100, 100)],
    ['↑', 'Flytt opp', nudge('signatureOffsetYMm', -1, -100, 100)],
    ['↓', 'Flytt ned', nudge('signatureOffsetYMm', 1, -100, 100)],
    ['−', 'Mindre', nudge('signatureSizeMm', -0.5, 1, 40)],
    ['+', 'Større', nudge('signatureSizeMm', 0.5, 1, 40)],
    ['⟲', 'Roter mot klokka', nudge('signatureAngleDeg', -3, -90, 90)],
    ['⟳', 'Roter med klokka', nudge('signatureAngleDeg', 3, -90, 90)],
    ['◎', 'Tilbake til utgangspunktet', () => {
      for (const k of ['signatureOffsetXMm', 'signatureOffsetYMm', 'signatureAngleDeg']) setGlobal(k, 0);
      saveState();
      scheduleRecompute();
    }],
  ];
  for (const [txt, title, fn] of buttons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = txt;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.addEventListener('click', fn);
    pad.append(b);
  }
  wrap.append(up, status, pad);
  wrap._def = { type: 'custom', showIf: { showSignature: true } };
  showStatus();
  return wrap;
}

function buildCustomShapeRow() {
  const wrap = document.createElement('div');
  wrap.className = 'custom-shape';
  const up = document.createElement('label');
  up.className = 'link';
  up.textContent = 'Last opp egen form (SVG eller bilde)';
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.svg,image/svg+xml,image/*';
  inp.hidden = true;
  inp.addEventListener('change', () => {
    if (inp.files[0]) handleShapeFile(inp.files[0]);
    inp.value = '';
  });
  up.append(inp);
  const fromImg = document.createElement('button');
  fromImg.type = 'button';
  fromImg.className = 'link';
  fromImg.textContent = 'Bruk bildet fra Bilde-seksjonen som form';
  fromImg.addEventListener('click', async () => {
    if (!currentImage) await ensureImage();
    shapeSourceImage = effectiveImage();
    shapeSourceSvg = null;
    traceShapeImage();
  });
  const st = document.createElement('div');
  st.id = 'custom-shape-status';
  st.className = 'hint';
  st.textContent = describeCustomShape();
  wrap.append(up, fromImg, st);
  return wrap;
}

// ---------------------------------------------------------------- pennefarger
// Egne pennefarger per lag (også hvit, gull, sølv og kobber). Endrer bare fargen i
// forhåndsvisning og eksport, ikke linjene, så tegningen regnes ikke ut på nytt.
const PEN_COLORS = [
  ['', 'Automatisk'],
  ['#111111', 'Sort'],
  ['#555555', 'Grå'],
  ['#d6336c', 'Rosa'],
  ['#e03131', 'Rød'],
  ['#f08c00', 'Oransje'],
  ['#f2c200', 'Gul'],
  ['#2b8a3e', 'Grønn'],
  ['#0c8599', 'Turkis'],
  ['#1c7ed6', 'Blå'],
  ['#1b2a6b', 'Marineblå'],
  ['#7048e8', 'Lilla'],
  ['#8b5a2b', 'Brun'],
  ['#ffffff', 'Hvit'],
  ['#d4af37', 'Gull'],
  ['#c0c0c0', 'Sølv'],
  ['#b87333', 'Kobber'],
];
const PEN_PALETTES = {
  metallic: { label: 'Gull, sølv og kobber på sort', colors: ['#d4af37', '#c0c0c0', '#b87333', '#ffffff'], paper: 'black' },
  white: { label: 'Hvit penn på mørkeblått', colors: ['#ffffff', '#d4af37', '#c0c0c0'], paper: 'navy' },
  cmy: { label: 'Turkis, rosa og gul', colors: ['#0c8599', '#d6336c', '#f2c200', '#111111'], paper: 'white' },
};

function penColors() {
  return Array.isArray(state.globals.penColors) ? state.globals.penColors : [];
}

/** Bruker linjeviskelærets merker på det generatoren ga (raskt, uten ny beregning). */
function deriveResult() {
  if (!rawResult) return;
  const marks = state.globals.eraseMarks || [];
  const qr = state.globals.qrOnSheet && sheetQr ? sheetQr : null;
  if (!marks.length && !qr) {
    result = rawResult;
    return;
  }
  let layers = marks.length ? applyEraseMarks(rawResult.layers, marks) : rawResult.layers;
  if (qr) {
    const idx = Math.min(11, layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
    layers = [...layers, { layerIndex: idx, name: 'QR-kode med innstillingene', color: '#111111', polylines: qr }];
  }
  result = { ...rawResult, layers, stats: computeStats(layers.filter((l) => !l.screenOnly), state.globals.plotSpeedMmPerSec ?? 50) };
}

// QR-kode på selve arket: lenke med innstillingene, tegnet som korte vannrette streker per mørk rute
let sheetQr = null;
async function buildSheetQr() {
  const g = state.globals;
  const paper = rawResult?.paper;
  if (!g.qrOnSheet || !paper) return null;
  let text;
  try {
    text = g.qrContent === 'code' ? await currentCode() : await currentShareLink();
  } catch {
    return null;
  }
  let qr;
  try {
    qr = qrcode(0, 'L');
    qr.addData(text, 'Byte');
    qr.make();
  } catch {
    return null;
  }
  const n = qr.getModuleCount();
  const size = Math.max(10, Number(g.qrSizeMm) || 25);
  const m = size / n;
  const edge = 5;
  const corner = g.qrCorner || 'br';
  const x0 = corner === 'tl' || corner === 'bl' ? edge : paper.widthMm - edge - size;
  const y0 = corner === 'tl' || corner === 'tr' ? edge : paper.heightMm - edge - size;
  const pen = Math.max(0.15, Number(g.penWidthMm) || 0.4);
  const lines = Math.max(1, Math.ceil(m / pen));
  const out = [];
  for (let r = 0; r < n; r++)
    for (let k = 0; k < lines; k++) {
      const y = y0 + r * m + ((k + 0.5) * m) / lines;
      let c = 0;
      while (c < n) {
        if (!qr.isDark(r, c)) { c++; continue; }
        let e = c;
        while (e < n && qr.isDark(r, e)) e++;
        // Pennen er rund: trekk endene inn en halv pennebredde så rutene ikke vokser
        const a = x0 + c * m + pen / 2, b = x0 + e * m - pen / 2;
        out.push(b > a ? [[a, y], [b, y]] : [[a, y], [a + 0.01, y]]);
        c = e;
      }
    }
  return out;
}

function applyPenColors() {
  if (!result?.layers) return;
  const pc = penColors();
  for (const l of result.layers) {
    if (l.autoColor === undefined) l.autoColor = l.color;
    l.color = pc[l.layerIndex] || l.autoColor;
  }
}

function setPenColor(idx, color) {
  const pc = penColors().slice();
  while (pc.length <= idx) pc.push('');
  pc[idx] = color || '';
  state.globals.penColors = pc;
  applyPenColors();
  saveState();
  updateLegend();
  paintStackColors();
  p5inst?.redraw();
}

let penRowCount = -1;
function penRowN() {
  const maxIdx = result?.layers?.reduce((m, l) => Math.max(m, l.layerIndex), -1) ?? -1;
  return Math.min(12, Math.max(Math.round(state.globals.layerCount ?? 1), maxIdx + 1, 1));
}
/** Hele designet i én farge (Urtica 25. des.): alle lag får samme pennefarge. Lagene beholdes, så de kan fortsatt plottes hver for seg. */
function setOnePenColor(color) {
  state.globals.penColors = Array.from({ length: penRowN() }, () => color);
  applyPenColors();
  paintStackColors();
  saveState();
  updateLegend();
  p5inst?.redraw();
}
function buildPenColorRows(force = false) {
  const root = document.getElementById('pen-colors');
  if (!root) return;
  const n = penRowN();
  const names = new Map((result?.layers || []).map((l) => [l.layerIndex, l.name]));
  const key = n + '|' + [...names.values()].join(',') + '|' + penColors().join(',');
  if (!force && key === penRowCount) return;
  penRowCount = key;
  root.innerHTML = '';
  const pc = penColors();
  for (let i = 0; i < n; i++) {
    const row = document.createElement('div');
    row.className = 'pen-row';
    const lab = document.createElement('span');
    lab.className = 'pen-label';
    lab.textContent = `Penn ${i + 1}${names.get(i) ? ' · ' + names.get(i) : ''}`;
    const sel = document.createElement('select');
    const cur = pc[i] || '';
    for (const [hex, name] of PEN_COLORS) {
      const o = document.createElement('option');
      o.value = hex;
      o.textContent = name;
      sel.append(o);
    }
    if (cur && !PEN_COLORS.some(([h]) => h === cur)) {
      const o = document.createElement('option');
      o.value = cur;
      o.textContent = 'Egen farge';
      sel.append(o);
    }
    sel.value = cur;
    const pick = document.createElement('input');
    pick.type = 'color';
    pick.title = 'Velg en egen farge';
    pick.value = cur || layerColor(i);
    sel.addEventListener('change', () => {
      setPenColor(i, sel.value);
      pick.value = sel.value || layerColor(i);
    });
    pick.addEventListener('input', () => setPenColor(i, pick.value));
    pick.addEventListener('change', () => buildPenColorRows(true));
    row.append(lab, sel, pick);
    root.append(row);
  }
  // Hele designet i én farge: velg en farge (fargesirkelen åpnes), og alle lag får den
  const one = document.createElement('div');
  one.className = 'pen-row pen-one-color';
  const oneLab = document.createElement('span');
  oneLab.className = 'pen-label';
  oneLab.textContent = 'Hele designet i én farge';
  const onePick = document.createElement('input');
  onePick.type = 'color';
  onePick.title = 'Velg én farge for alle lag';
  onePick.value = pc[0] || layerColor(0);
  onePick.addEventListener('input', () => setOnePenColor(onePick.value));
  onePick.addEventListener('change', () => buildPenColorRows(true));
  one.append(oneLab, onePick);
  if (n > 1) root.append(one);
}

function applyPenPalette(id) {
  const pal = PEN_PALETTES[id];
  if (id === 'reset') {
    state.globals.penColors = [];
  } else if (pal) {
    state.globals.penColors = pal.colors.slice();
    if (pal.paper) setGlobal('paperBackground', pal.paper);
  }
  applyPenColors();
  buildPenColorRows(true);
  saveState();
  updateLegend();
  p5inst?.redraw();
}

function buildPenColorSection() {
  const wrap = document.createElement('div');
  wrap.className = 'pen-colors-wrap';
  const title = document.createElement('div');
  title.className = 'param-heading';
  title.textContent = 'Pennefarger (forhåndsvisning og SVG)';
  const rows = document.createElement('div');
  rows.id = 'pen-colors';
  const pal = document.createElement('select');
  pal.className = 'pen-palette';
  const first = document.createElement('option');
  first.value = '';
  first.textContent = 'Ferdige pennesett …';
  pal.append(first);
  for (const [id, p] of Object.entries(PEN_PALETTES)) {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = p.label;
    pal.append(o);
  }
  const r = document.createElement('option');
  r.value = 'reset';
  r.textContent = 'Tilbake til automatiske farger';
  pal.append(r);
  pal.addEventListener('change', () => {
    if (pal.value) applyPenPalette(pal.value);
    pal.value = '';
  });
  wrap.append(title, rows, pal, buildColorHelp());
  return wrap;
}

// Offline-versjonen viser hvilken versjon den er, i stedet for nedlastingslenken
/** Installerbar nett-app (Urtica 25. des.): tjenestearbeider (sw.js) lagrer programmet i nettleseren,
 *  og «Installer» gir eget ikon. Uten støtte (offline-filen, testsiden i Claude, Firefox) vises veiledning og nedlasting. */
let installPrompt = null;
const isStandalone = () => matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
function setInstallStatus(text) {
  const el = document.getElementById('install-status');
  if (!el) return;
  el.textContent = text;
  el.hidden = !text;
}
/** Hvilken nettleser og hvilket system siden kjører i, slik at Installer-knappen kan vise riktig fremgangsmåte. */
function installPlatform() {
  const ua = navigator.userAgent || '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) return 'ios';
  if (/Android/i.test(ua)) {
    if (/Firefox\//.test(ua)) return 'firefox-android';
    if (/SamsungBrowser/.test(ua)) return 'samsung';
    if (/EdgA\//.test(ua)) return 'edge-android';
    return 'chrome-android';
  }
  if (/Firefox\//.test(ua)) return /Windows/.test(ua) ? 'firefox-win' : 'firefox-other';
  if (/Edg\//.test(ua)) return 'edge';
  if (/OPR\//.test(ua)) return 'other';
  if (/Chrome\/|Chromium\//.test(ua)) return 'chrome';
  if (/Macintosh/.test(ua) && /Safari\//.test(ua)) return 'safari-mac';
  return 'other';
}
const INSTALL_HOW = {
  ios: 'Trykk Del-knappen (firkant med pil opp), velg «Legg til på Hjem-skjerm» og la «Åpne som nett-app» stå på hvis valget vises.',
  'chrome-android': 'Trykk menyen ⋮ › «Legg til på startskjermen» › «Installer».',
  'firefox-android': 'Trykk menyen ⋮ › «Installer».',
  samsung: 'Trykk installasjonsikonet i adressefeltet, eller menyen ☰ › «Legg til side på» › «Startskjerm».',
  'edge-android': 'Trykk menyen … › «Legg til på telefonen».',
  chrome: 'Trykk installasjonsikonet til høyre i adressefeltet, eller menyen ⋮ › «Cast, lagre og del» › «Installer siden som app».',
  edge: 'Trykk installasjonsikonet i adressefeltet, eller menyen … › «Apper» › «Installer dette nettstedet som en app».',
  'safari-mac': 'Velg menyen Arkiv › «Legg til i Dock» (macOS 14 Sonoma og nyere).',
  'firefox-win': 'Trykk knappen «Legg til fane på oppgavelinjen» til høyre i adressefeltet. Appen får Urtica OpenPlot-ikonet på oppgavelinjen og i Start-menyen. Vises ikke knappen, oppdater Firefox.',
  'firefox-other': 'Firefox på Mac og Linux kan ikke installere nett-apper. Last ned zip-filen under, som gir eget ikon, eller bruk Chrome, Edge eller Safari.',
  other: 'Se etter et installasjonsikon i adressefeltet eller i menyen. Finnes det ikke, last ned zip-filen under, som gir eget ikon.',
};
function showInstallHere() {
  const el = document.getElementById('install-here');
  if (!el) return;
  const text = isStandalone() || globalThis.__PP_OFFLINE__ ? '' : INSTALL_HOW[installPlatform()];
  el.textContent = text ? `${tr('I denne nettleseren:')} ${tr(text)}` : '';
  el.hidden = !text;
}
function openInstallSection() {
  const sec = document.getElementById('offline-section');
  if (!sec) return;
  sec.open = true;
  showInstallHere();
  const how = document.getElementById('install-how');
  if (how && !installPrompt) how.open = true;
  sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
// Brukerveiledningen som PDF (Urtica 25. des.): én fil per språk i assets/guide, lagret i appen for bruk uten nett
const GUIDE_FILES = { nb: 'veiledning-nb.pdf', da: 'vejledning-da.pdf', en: 'guide-en.pdf', sv: 'vagledning-sv.pdf', de: 'anleitung-de.pdf' };
function markGuideLang() {
  for (const b of document.querySelectorAll('[data-guide]')) b.setAttribute('aria-current', String(b.dataset.guide === getLang()));
}
// Skillelinjen mellom panelet og tegningen kan dras med mus, finger eller penn (Urtica 25. des.).
// Bredden huskes på denne enheten. Dobbeltklikk (eller dobbelttrykk) gir vanlig bredde igjen.
const PANEL_W_KEY = 'urtica-openplot:panel-w';
function panelWidthLimits() {
  return [220, Math.max(260, Math.round(window.innerWidth * 0.65))];
}
function setPanelWidth(px, save = false) {
  const root = document.documentElement;
  if (px == null) {
    root.style.removeProperty('--panel-user');
    try { localStorage.removeItem(PANEL_W_KEY); } catch {}
  } else {
    const [lo, hi] = panelWidthLimits();
    const w = Math.round(Math.max(lo, Math.min(hi, px)));
    root.style.setProperty('--panel-user', `${w}px`);
    if (save) try { localStorage.setItem(PANEL_W_KEY, String(w)); } catch {}
  }
  // Tegneflaten følger med (p5 lytter på resize)
  window.dispatchEvent(new Event('resize'));
}
function bindPanelResizer() {
  const handle = document.getElementById('panel-resizer');
  const panel = document.getElementById('panel');
  if (!handle || !panel) return;
  try {
    const saved = parseFloat(localStorage.getItem(PANEL_W_KEY));
    if (saved > 0) setPanelWidth(saved);
  } catch {}
  let drag = null;
  let raf = 0;
  let lastTap = 0;
  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const now = performance.now();
    if (now - lastTap < 350) {
      lastTap = 0;
      setPanelWidth(null);
      return;
    }
    lastTap = now;
    try { handle.setPointerCapture(e.pointerId); } catch {}
    drag = { id: e.pointerId, x0: e.clientX, w0: panel.getBoundingClientRect().width, w: null };
    handle.classList.add('dragging');
    document.body.classList.add('resizing');
  });
  handle.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    drag.w = drag.w0 + (e.clientX - drag.x0);
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (drag?.w != null) setPanelWidth(drag.w); });
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.w != null && Math.abs(drag.w - drag.w0) > 2) {
      setPanelWidth(drag.w, true);
      lastTap = 0;
    }
    drag = null;
    handle.classList.remove('dragging');
    document.body.classList.remove('resizing');
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
  handle.addEventListener('dblclick', () => setPanelWidth(null));
  // Hold bredden innenfor skjermen når vinduet endres eller iPad-en snus
  window.addEventListener('orientationchange', () => setTimeout(() => {
    const cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--panel-user'));
    if (cur > 0) setPanelWidth(cur);
  }, 300));
}

function bindGuide() {
  const status = document.getElementById('guide-status');
  for (const b of document.querySelectorAll('[data-guide]')) {
    b.addEventListener('click', async () => {
      const file = GUIDE_FILES[b.dataset.guide];
      const rel = `assets/guide/${file}`;
      try {
        if (location.protocol === 'file:') throw new Error('file');
        const res = await fetch(rel);
        if (!res.ok) throw new Error(String(res.status));
        await saveFile(`urtica-openplot-${file}`, await res.blob(), 'application/pdf');
        if (status) status.textContent = tr('Veiledningen er lastet ned.');
      } catch {
        // Offline-filen på egen datamaskin: PDF-ene ligger i mappen «veiledning» i zip-filen, ellers hentes de fra nettadressen
        if (status) status.textContent = tr('PDF-ene ligger også i mappen «veiledning» i offline-zip-filen.');
        const a = document.createElement('a');
        a.href = (PUBLIC_URL || '') + rel;
        a.target = '_blank';
        a.rel = 'noopener';
        a.click();
      }
    });
  }
  markGuideLang();
  showInstallHere();
  // Ikonfilene, til å gi en snarvei på skrivebordet Urtica OpenPlot-ikonet
  const iconStatus = document.getElementById('icon-status');
  for (const b of document.querySelectorAll('[data-iconfile]')) {
    b.addEventListener('click', async () => {
      const file = b.dataset.iconfile;
      const rel = `assets/icon/${file}`;
      try {
        if (location.protocol === 'file:') throw new Error('file');
        const res = await fetch(rel);
        if (!res.ok) throw new Error(String(res.status));
        await saveFile(file, await res.blob(), file.endsWith('.ico') ? 'image/x-icon' : 'image/png');
        if (iconStatus) iconStatus.textContent = tr('Ikonfilen er lastet ned.');
      } catch {
        if (iconStatus) iconStatus.textContent = tr('Ikonfilene ligger også i offline-zip-filen.');
        const a = document.createElement('a');
        a.href = (PUBLIC_URL || '') + rel;
        a.target = '_blank';
        a.rel = 'noopener';
        a.click();
      }
    });
  }
}
function bindInstall() {
  const top = document.getElementById('btn-install-top');
  const btn = document.getElementById('btn-install');
  if (globalThis.__PP_OFFLINE__ || isStandalone()) {
    if (top) top.hidden = true;
    if (isStandalone()) setInstallStatus('Appen er installert og kjører i eget vindu. Den virker uten nett.');
  }
  const ask = async () => {
    if (!installPrompt) return openInstallSection();
    installPrompt.prompt();
    const choice = await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    if (btn) btn.hidden = true;
    if (choice?.outcome === 'accepted') setInstallStatus('Appen installeres. Se etter ikonet Urtica OpenPlot.');
  };
  top?.addEventListener('click', ask);
  btn?.addEventListener('click', ask);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    if (btn) btn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    if (btn) btn.hidden = true;
    if (top) top.hidden = true;
    setInstallStatus('Appen er installert. Den virker uten nett.');
  });
  registerServiceWorker();
}
function registerServiceWorker() {
  if (globalThis.__PP_OFFLINE__ || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  // Testsiden i Claude ligger i en ramme der appen ikke kan installeres; da brukes bare vanlig nett
  if (window.top !== window.self) return;
  const hadController = !!navigator.serviceWorker.controller;
  // ?v=utgave: en ny utgave får en ny adresse, så et gammelt mellomlager hos GitHub Pages ikke kan gi en eldre sw.js
  navigator.serviceWorker
    .register(`sw.js?v=${APP_VERSION}`)
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      if (!hadController && !isStandalone()) setInstallStatus('Programmet er lagret i nettleseren og kan nå også brukes uten nett.');
    })
    .catch(() => {
      /* uten tjenestearbeider virker appen som vanlig nettside */
    });
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    if (!hadController) return;
    // Samme utgave som siden allerede kjører (for eksempel bare ny adresse til sw.js): ingenting å gjøre
    const v = await swVersion();
    if (v && v === APP_VERSION) return;
    // Ny utgave er klar. Har du ikke rukket å gjøre noe ennå, lastes den inn med en gang (høyst én gang
    // i minuttet); ellers kommer en beskjed, så ingenting du holder på med, går tapt.
    let last = 0;
    try { last = Number(sessionStorage.getItem('urtica-openplot:reloaded')) || 0; } catch {}
    if (!userActed && Date.now() - last > 60000) {
      try { sessionStorage.setItem('urtica-openplot:reloaded', String(Date.now())); } catch {}
      location.reload();
    } else showUpdateToast();
  });
}
/** Utgaven til tjenestearbeideren som styrer siden nå (eller null). */
function swVersion() {
  return new Promise((resolve) => {
    const c = navigator.serviceWorker.controller;
    if (!c) return resolve(null);
    const done = (e) => {
      if (e.data?.type !== 'version') return;
      navigator.serviceWorker.removeEventListener('message', done);
      resolve(e.data.version);
    };
    navigator.serviceWorker.addEventListener('message', done);
    c.postMessage('version');
    setTimeout(() => { navigator.serviceWorker.removeEventListener('message', done); resolve(null); }, 1500);
  });
}

// Har brukeren gjort noe siden siden ble åpnet? (Da lastes en ny utgave ikke inn automatisk.)
let userActed = false;
for (const ev of ['pointerdown', 'keydown', 'input']) window.addEventListener(ev, () => { userActed = true; }, { capture: true, once: true });

/** Ser etter en nyere utgave på nett (ved oppstart og når appen kommer fram igjen, høyst hvert 10. minutt). */
let lastUpdateCheck = 0;
async function checkForUpdate() {
  if (window.top !== window.self || !navigator.onLine) return;
  const now = Date.now();
  if (now - lastUpdateCheck < 10 * 60 * 1000) return;
  lastUpdateCheck = now;
  const offline = !!globalThis.__PP_OFFLINE__ || location.protocol === 'file:';
  const base = offline ? PUBLIC_URL : '';
  if (offline && !base) return;
  try {
    const res = await fetch(`${base}version.json?t=${now}`, { cache: 'no-store' });
    if (!res.ok) return;
    const info = await res.json();
    if (!info?.version || info.version === APP_VERSION) return;
    if (offline) {
      // Offline-filen oppdateres ikke av seg selv: si fra at en nyere finnes
      if (!info.built || !APP_BUILT || info.built > APP_BUILT) showUpdateToast('offline', info.built);
      return;
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      // Installerer den nye utgaven i bakgrunnen; controllerchange laster inn eller viser beskjed
      navigator.serviceWorker.register(`sw.js?v=${info.version}`).catch(() => showUpdateToast());
    } else {
      showUpdateToast();
    }
  } catch {
    /* uten nett: prøv igjen senere */
  }
}
function bindUpdateCheck() {
  setTimeout(checkForUpdate, 4000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  });
  showAppVersion();
}
const formatBuilt = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p2 = (n) => String(n).padStart(2, '0');
  return `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
function showAppVersion() {
  const el = document.getElementById('app-version');
  if (!el) return;
  el.querySelector('.v').textContent = `${formatBuilt(APP_BUILT)} (${APP_VERSION.slice(0, 7)})`;
}
function showUpdateToast(kind = 'web', built = '') {
  if (document.getElementById('update-toast')) return;
  const t = document.createElement('div');
  t.id = 'update-toast';
  t.className = 'update-toast';
  t.setAttribute('role', 'status');
  const txt = document.createElement('span');
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'primary';
  if (kind === 'offline') {
    txt.textContent = tr('En nyere utgave av Urtica OpenPlot finnes på nett. Last ned offline-versjonen på nytt for å få den.');
    go.textContent = tr('Åpne nettsiden');
    go.addEventListener('click', () => window.open(PUBLIC_URL, '_blank', 'noopener'));
    if (built) txt.title = formatBuilt(built);
  } else {
    txt.textContent = tr('En ny utgave av Urtica OpenPlot er klar. Innstillingene dine beholdes.');
    go.textContent = tr('Last inn på nytt');
    go.addEventListener('click', () => location.reload());
  }
  const later = document.createElement('button');
  later.type = 'button';
  later.textContent = tr('Senere');
  later.addEventListener('click', () => t.remove());
  t.append(txt, go, later);
  document.body.append(t);
}

const FF_PDF_HIDE_KEY = 'urtica-openplot:firefox-pdf-note';
const FF_PDF_TEXT = 'Firefox lagrer PDF-en i Nedlastinger og åpner den i tillegg i en ny fane. Det er Firefox sin egen innstilling, som siden ikke kan endre. Vil du at PDF-er bare skal lagres: Innstillinger › Generelt › Programmer › PDF › «Lagre fil».';
/** Beskjed etter PDF-nedlasting i Firefox: én gang per økt, og ikke igjen etter «Ikke vis igjen». */
function bindFirefoxPdfNote() {
  let shown = false;
  window.addEventListener('urtica:firefox-pdf', () => {
    if (shown || document.getElementById('pdf-toast')) return;
    try { if (localStorage.getItem(FF_PDF_HIDE_KEY) === '1') return; } catch {}
    shown = true;
    const t = document.createElement('div');
    t.id = 'pdf-toast';
    t.className = 'update-toast';
    t.setAttribute('role', 'status');
    const txt = document.createElement('span');
    txt.textContent = tr(FF_PDF_TEXT);
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'primary';
    ok.textContent = tr('Skjønner');
    ok.addEventListener('click', () => t.remove());
    const never = document.createElement('button');
    never.type = 'button';
    never.textContent = tr('Ikke vis igjen');
    never.addEventListener('click', () => {
      try { localStorage.setItem(FF_PDF_HIDE_KEY, '1'); } catch {}
      t.remove();
    });
    t.append(txt, ok, never);
    document.body.append(t);
  });
}

function setupOfflineSection() {
  if (!globalThis.__PP_OFFLINE__) return;
  for (const el of document.querySelectorAll('.offline-online')) el.hidden = true;
  const note = document.getElementById('offline-note');
  if (note) note.hidden = false;
}

// Fargehjelp: harmoni ut fra penn 1, ferdige paletter og råd ut fra lagene
const paperHex = () => PAPER_BACKGROUNDS[state.globals.paperBackground] || '#ffffff';
function penRowTotal() {
  const maxIdx = result?.layers?.filter((l) => !l.screenOnly).reduce((m, l) => Math.max(m, l.layerIndex), -1) ?? -1;
  return Math.min(12, Math.max(Math.round(state.globals.layerCount ?? 1), maxIdx + 1, 1));
}
function setAllPenColors(colors, paper) {
  state.globals.penColors = colors.slice();
  if (paper) setGlobal('paperBackground', paper);
  applyPenColors();
  buildPenColorRows(true);
  saveState();
  updateLegend();
  p5inst?.redraw();
}
function buildColorHelp() {
  const box = document.createElement('div');
  box.className = 'color-help';
  const h = document.createElement('div');
  h.className = 'param-heading';
  h.textContent = 'Fargehjelp';
  const row = document.createElement('div');
  row.className = 'color-help-row';
  const kind = document.createElement('select');
  kind.id = 'harmony-kind';
  for (const id of HARMONY_IDS) {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = HARMONY_LABELS[id];
    kind.append(o);
  }
  kind.value = 'triad';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btn-harmony';
  btn.textContent = 'Lag harmoni ut fra penn 1';
  btn.addEventListener('click', () => {
    let base = penColors()[0] || layerColor(0);
    const [, sat, l] = rgbToHsl(hexToRgb(base));
    // Sort, grå og hvit har ingen fargetone: start fra blått
    if (sat < 0.18 || l < 0.08 || l > 0.94) base = '#1c7ed6';
    setAllPenColors(snapIfWanted(harmonyColors(base, kind.value, Math.max(2, penRowTotal()), paperHex())));
  });
  row.append(kind, btn);
  const pal = document.createElement('select');
  pal.id = 'color-palette';
  const first = document.createElement('option');
  first.value = '';
  first.textContent = 'Paletter: Itten, Albers, natur og ekte penner …';
  pal.append(first);
  const groups = new Map();
  for (const p of COLOR_PALETTES) {
    if (!groups.has(p.group)) {
      const g = document.createElement('optgroup');
      g.label = p.group;
      groups.set(p.group, g);
      pal.append(g);
    }
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.label;
    groups.get(p.group).append(o);
  }
  pal.addEventListener('change', () => {
    const p = COLOR_PALETTES.find((x) => x.id === pal.value);
    // Paletter uten eget papir hører til lyst papir
    if (p) setAllPenColors(snapIfWanted(p.colors), p.paper || (isDarkPaper() ? 'white' : null));
    pal.value = '';
  });
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = 'Fargene i paletter for ekte penner er omtrentlige skjermfarger. Gjør en prøvestripe på papiret ditt.';
  const advice = document.createElement('ul');
  advice.id = 'color-advice';
  advice.className = 'color-advice';
  box.append(h, row, pal, buildImageColorRow(), explainBox(note), buildPenSetBox(), buildColorBlindRow(), advice);
  return box;
}

/** «Farger fra bildet»: de viktigste fargene i et bilde blir pennefarger (nærmeste penn i settet hvis valgt). */
function buildImageColorRow() {
  const wrap = document.createElement('div');
  wrap.className = 'color-help-row';
  const fromCurrent = document.createElement('button');
  fromCurrent.type = 'button';
  fromCurrent.id = 'btn-colors-from-image';
  fromCurrent.textContent = 'Farger fra bildet';
  fromCurrent.title = 'Henter de viktigste fargene i bildet som er lastet opp, eller ber om et bilde';
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = 'image/*';
  file.hidden = true;
  const status = document.createElement('span');
  status.className = 'muted status';
  status.id = 'image-colors-status';
  const use = (img) => {
    const n = Math.max(2, penRowTotal());
    const cols = imageColors(img, n, { paperHex: paperHex() });
    if (!cols.length) return (status.textContent = 'Fant ingen farger i bildet.');
    setAllPenColors(snapIfWanted(cols.map((c) => c.hex)));
    status.textContent = `${cols.length} farger fra bildet, størst flate først.`;
  };
  fromCurrent.addEventListener('click', () => {
    if (currentImage) use(currentImage);
    else file.click();
  });
  file.addEventListener('change', async () => {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    try {
      use(await loadImageFile(f, 600));
    } catch (err) {
      status.textContent = `Kunne ikke lese bildet: ${err.message}`;
    }
  });
  wrap.append(fromCurrent, file, status);
  return wrap;
}

/** Forhåndsvisning for fargeblindhet (bare på skjermen). */
function buildColorBlindRow() {
  const wrap = document.createElement('label');
  wrap.className = 'field';
  const t = document.createElement('span');
  t.textContent = 'Vis som ved fargeblindhet (bare på skjermen)';
  const sel = document.createElement('select');
  sel.id = 'colorblind-view';
  for (const [v, l] of [['', 'Vanlig fargesyn'], ['protan', 'Protanopi (rødblind)'], ['deutan', 'Deuteranopi (grønnblind, vanligst)'], ['tritan', 'Tritanopi (blåblind)'], ['achro', 'Gråtoner (ingen fargesyn)']]) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = l;
    sel.append(o);
  }
  sel.addEventListener('change', () => {
    const st = document.getElementById('stage');
    for (const c of ['cb-protan', 'cb-deutan', 'cb-tritan', 'cb-achro']) st?.classList.remove(c);
    if (sel.value) st?.classList.add('cb-' + sel.value);
  });
  wrap.append(t, sel);
  return wrap;
}
// Egne pennesett: pennene du eier, med navn, farge og tykkelse
function penSetStatus(text) {
  const el = document.getElementById('penset-status');
  if (el) el.textContent = text;
}
function currentPenColors() {
  return Array.from({ length: Math.max(1, penRowTotal(), penColors().length) }, (_, i) => penColors()[i] || layerColor(i));
}
function snapIfWanted(colors) {
  const box = document.getElementById('penset-snap');
  const set = box?.checked && getPenSet(document.getElementById('penset-select')?.value || '');
  if (!set) return colors;
  const r = snapToPens(colors, set);
  penSetStatus('Nærmeste penner: ' + r.matches.map((m, i) => `${i + 1} ${m.pen.name}`).join(', ') + '.');
  return r.colors;
}
function refreshPenSetList(selectName) {
  const sel = document.getElementById('penset-select');
  if (!sel) return;
  const keep = selectName ?? sel.value;
  sel.innerHTML = '';
  const first = document.createElement('option');
  first.value = '';
  first.textContent = 'Mine pennesett …';
  sel.append(first);
  for (const set of listPenSets()) {
    const o = document.createElement('option');
    o.value = set.name;
    o.textContent = `${set.name} (${set.pens.length})`;
    sel.append(o);
  }
  sel.value = listPenSets().some((x) => x.name === keep) ? keep : '';
  renderPenSetSwatches();
}
function renderPenSetSwatches() {
  const wrap = document.getElementById('penset-swatches');
  if (!wrap) return;
  wrap.innerHTML = '';
  const set = getPenSet(document.getElementById('penset-select')?.value || '');
  if (!set) return;
  for (const pen of set.pens) {
    const sw = document.createElement('span');
    sw.className = 'penset-swatch';
    sw.title = `${pen.name}, ${String(pen.widthMm).replace('.', ',')} mm`;
    const dot = document.createElement('i');
    dot.style.background = pen.color;
    const t = document.createElement('span');
    t.textContent = pen.name;
    sw.append(dot, t);
    wrap.append(sw);
  }
}
function applyPenSet(set) {
  setAllPenColors(set.pens.map((p) => p.color));
  const widths = [...new Set(set.pens.map((p) => p.widthMm))];
  if (widths.length === 1) setGlobal('penWidthMm', widths[0]);
}
function buildPenSetBox() {
  const box = document.createElement('div');
  box.className = 'penset-box';
  const h = document.createElement('div');
  h.className = 'param-subheading';
  h.textContent = 'Mine pennesett';
  const row1 = document.createElement('div');
  row1.className = 'preset-row';
  const sel = document.createElement('select');
  sel.id = 'penset-select';
  sel.setAttribute('aria-label', 'Mine pennesett');
  const use = document.createElement('button');
  use.type = 'button';
  use.id = 'btn-penset-use';
  use.textContent = 'Bruk';
  use.title = 'Gi lagene fargene fra settet';
  const del = document.createElement('button');
  del.type = 'button';
  del.textContent = 'Slett';
  row1.append(sel, use, del);
  const swatches = document.createElement('div');
  swatches.id = 'penset-swatches';
  swatches.className = 'penset-swatches';
  const snap = document.createElement('label');
  snap.className = 'field checkbox';
  const snapBox = document.createElement('input');
  snapBox.type = 'checkbox';
  snapBox.id = 'penset-snap';
  const snapText = document.createElement('span');
  snapText.textContent = 'Harmonier og paletter bruker bare pennene i settet (nærmeste farge)';
  snap.append(snapBox, snapText);
  const row2 = document.createElement('div');
  row2.className = 'preset-row two';
  const name = document.createElement('input');
  name.type = 'text';
  name.id = 'penset-name';
  name.placeholder = 'Navn på settet';
  name.setAttribute('aria-label', 'Navn på settet');
  const save = document.createElement('button');
  save.type = 'button';
  save.id = 'btn-penset-save';
  save.textContent = 'Lagre pennene';
  save.title = 'Lagre fargene i lagene og pennetykkelsen som et sett';
  row2.append(name, save);
  const names = document.createElement('input');
  names.type = 'text';
  names.id = 'penset-pen-names';
  names.className = 'penset-names';
  names.placeholder = 'Navn på pennene, med komma (valgfritt): Blå, Sort, Rød';
  names.setAttribute('aria-label', 'Navn på pennene');
  const row3 = document.createElement('div');
  row3.className = 'preset-row files';
  const down = document.createElement('button');
  down.type = 'button';
  down.className = 'link';
  down.textContent = 'Last ned sett';
  const upLabel = document.createElement('label');
  upLabel.className = 'link';
  upLabel.textContent = 'Last opp sett (.json)';
  const up = document.createElement('input');
  up.type = 'file';
  up.accept = '.json,application/json';
  up.hidden = true;
  upLabel.append(up);
  row3.append(down, upLabel);
  const status = document.createElement('p');
  status.id = 'penset-status';
  status.className = 'muted status';
  const swatchBtn = document.createElement('button');
  swatchBtn.type = 'button';
  swatchBtn.id = 'btn-penset-swatch';
  swatchBtn.className = 'wide';
  swatchBtn.textContent = 'Lag fargeprøve-ark med pennene';
  swatchBtn.title = 'Ett lag per penn: strek, flater med ulik tetthet og blanding med neste penn';
  box.append(h, row1, swatches, snap, row2, names, swatchBtn, row3, status);
  swatchBtn.addEventListener('click', () => {
    const set = sel.value && getPenSet(sel.value);
    if (set) applyPenSet(set);
    const n = Math.min(12, set ? set.pens.length : currentPenColors().length);
    const g = getGenerator('penTest');
    state.paramsByGenerator.penTest = { ...(state.paramsByGenerator.penTest || defaultParams(g)), testType: 'color-swatch', swatchPens: n };
    const keep = state.keepOnSwitch;
    state.keepOnSwitch = false;
    if (state.generatorId === 'penTest') {
      buildGeneratorPanel();
      scheduleRecompute();
    } else switchGenerator('penTest');
    state.keepOnSwitch = keep;
    const gs = document.getElementById('generator-select');
    if (gs) gs.value = 'penTest';
    penSetStatus(`Fargeprøve med ${n} penner. Plott den på papiret du skal bruke.`);
  });

  sel.addEventListener('change', renderPenSetSwatches);
  use.addEventListener('click', () => {
    const set = sel.value && getPenSet(sel.value);
    if (!set) return penSetStatus('Velg et sett i listen.');
    applyPenSet(set);
    penSetStatus(`Bruker «${set.name}».`);
  });
  del.addEventListener('click', () => {
    const set = sel.value && getPenSet(sel.value);
    if (!set) return penSetStatus('Velg et sett å slette.');
    if (set.builtin) return penSetStatus('Ferdige sett kan ikke slettes.');
    deletePenSet(set.name);
    refreshPenSetList('');
    penSetStatus(`Slettet «${set.name}».`);
  });
  save.addEventListener('click', () => {
    const n = name.value.trim();
    if (!n) {
      penSetStatus('Skriv inn et navn først.');
      name.focus();
      return;
    }
    const set = makePenSet(n, currentPenColors(), Number(state.globals.penWidthMm) || 0.4, names.value);
    if (savePenSet(set)) {
      refreshPenSetList(set.name);
      name.value = '';
      names.value = '';
      penSetStatus(`Lagret «${set.name}» med ${set.pens.length} ${set.pens.length === 1 ? 'penn' : 'penner'}.`);
    } else penSetStatus('Kunne ikke lagre i nettleseren. Bruk «Last ned sett».');
  });
  down.addEventListener('click', () => {
    const set = (sel.value && getPenSet(sel.value)) || makePenSet(name.value.trim() || 'Mine penner', currentPenColors(), Number(state.globals.penWidthMm) || 0.4, names.value);
    saveFile(`pennesett-${set.name.replace(/[^\w\-æøåÆØÅ ]+/g, '_')}.json`, new Blob([penSetJson(set)], { type: 'application/json' }), 'application/json');
  });
  up.addEventListener('change', async () => {
    const file = up.files[0];
    up.value = '';
    if (!file) return;
    try {
      const set = parsePenSetText(await file.text());
      savePenSet(set);
      refreshPenSetList(set.name);
      penSetStatus(`Lastet opp «${set.name}» med ${set.pens.length} penner.`);
    } catch (err) {
      penSetStatus(`Kunne ikke laste opp: ${err.message}`);
    }
  });
  queueMicrotask(() => refreshPenSetList());
  return box;
}
/** Boks for navngitte oppsett av en gruppe innstillinger (pensler, papirformater). */
function buildKeyProfileBox({ store, id, title, placeholder, saveText, saveTitle, filePrefix }) {
  const box = document.createElement('div');
  box.className = 'penset-box keyprofile-box';
  box.id = `${id}-profiles`;
  const h = document.createElement('div');
  h.className = 'param-subheading';
  h.textContent = title;
  const row1 = document.createElement('div');
  row1.className = 'preset-row';
  const sel = document.createElement('select');
  sel.id = `${id}-profile-select`;
  sel.setAttribute('aria-label', title);
  const use = document.createElement('button');
  use.type = 'button';
  use.textContent = 'Bruk';
  const del = document.createElement('button');
  del.type = 'button';
  del.textContent = 'Slett';
  row1.append(sel, use, del);
  const row2 = document.createElement('div');
  row2.className = 'preset-row two';
  const name = document.createElement('input');
  name.type = 'text';
  name.id = `${id}-profile-name`;
  name.placeholder = placeholder;
  name.setAttribute('aria-label', placeholder);
  const save = document.createElement('button');
  save.type = 'button';
  save.id = `btn-${id}-profile-save`;
  save.textContent = saveText;
  save.title = saveTitle;
  row2.append(name, save);
  const row3 = document.createElement('div');
  row3.className = 'preset-row files';
  const down = document.createElement('button');
  down.type = 'button';
  down.className = 'link';
  down.textContent = 'Last ned';
  const upLabel = document.createElement('label');
  upLabel.className = 'link';
  upLabel.textContent = 'Last opp (.json)';
  const up = document.createElement('input');
  up.type = 'file';
  up.accept = '.json,application/json';
  up.hidden = true;
  upLabel.append(up);
  row3.append(down, upLabel);
  const status = document.createElement('p');
  status.className = 'muted status';
  status.id = `${id}-profile-status`;
  box.append(h, row1, row2, row3, status);
  const say = (t) => (status.textContent = t);
  const refresh = (pick = sel.value) => {
    sel.innerHTML = '';
    const ph = document.createElement('option');
    ph.value = '';
    ph.textContent = '– velg –';
    sel.append(ph);
    for (const p of store.list()) {
      const o = document.createElement('option');
      o.value = p.name;
      o.textContent = p.name;
      if (!p.builtin) o.className = 'no-i18n';
      sel.append(o);
    }
    sel.value = pick && store.get(pick) ? pick : '';
  };
  const apply = (p) => {
    for (const [k, v] of Object.entries(p.values)) setGlobal(k, v);
    applyPenColors();
    refreshGlobalRelevance();
    saveState();
    scheduleRecompute();
  };
  use.addEventListener('click', () => {
    const p = sel.value && store.get(sel.value);
    if (!p) return say('Velg i listen først.');
    apply(p);
    say(`Bruker «${p.name}».`);
  });
  del.addEventListener('click', () => {
    const p = sel.value && store.get(sel.value);
    if (!p) return say('Velg i listen først.');
    if (p.builtin) return say('Ferdige oppsett kan ikke slettes.');
    store.remove(p.name);
    refresh('');
    say(`Slettet «${p.name}».`);
  });
  save.addEventListener('click', () => {
    const n = name.value.trim();
    if (!n) {
      say('Skriv inn et navn først.');
      name.focus();
      return;
    }
    const p = store.capture(n, state.globals);
    if (store.save(p)) {
      refresh(p.name);
      name.value = '';
      say(`Lagret «${p.name}».`);
    } else say('Kunne ikke lagre i nettleseren. Bruk «Last ned».');
  });
  down.addEventListener('click', () => {
    const p = (sel.value && store.get(sel.value)) || store.capture(name.value.trim() || title, state.globals);
    saveFile(`${filePrefix}-${p.name.replace(/[^\w\-æøåÆØÅ ]+/g, '_')}.json`, new Blob([store.toJson(p)], { type: 'application/json' }), 'application/json');
  });
  up.addEventListener('change', async () => {
    const file = up.files[0];
    up.value = '';
    if (!file) return;
    try {
      const p = store.parse(await file.text());
      store.save(p);
      refresh(p.name);
      say(`Lastet opp «${p.name}». Trykk «Bruk» for å ta det i bruk.`);
    } catch (err) {
      say(`Kunne ikke laste opp: ${err.message}`);
    }
  });
  queueMicrotask(() => refresh());
  return box;
}

function updateColorAdvice() {
  const ul = document.getElementById('color-advice');
  if (!ul || !result?.layers) return;
  const layers = result.layers.map((l) => ({ ...l, color: layerColor(l.layerIndex) }));
  const a = analyzeColors(layers, { paperHex: paperHex(), penWidthMm: Number(state.globals.penWidthMm) || 0.4, boundsMm: result.paper?.boundsMm });
  ul.innerHTML = '';
  for (const n of a.notes) {
    const li = document.createElement('li');
    li.className = 'advice-' + n.kind;
    const t = document.createElement('span');
    t.textContent = n.text;
    li.append(t);
    if (n.label) {
      const lab = document.createElement('span');
      lab.textContent = ' ' + n.label;
      li.append(lab);
    }
    if (n.extra) {
      const ex = document.createElement('b');
      ex.className = 'no-i18n';
      ex.textContent = ' ' + n.extra;
      li.append(ex);
    }
    ul.append(li);
  }
}

/** Farge for et merke på skjermen, med gjennomsiktighet. */
function markColor(key, fallback, alpha) {
  const hex = MARK_COLORS[state.globals[key]] || MARK_COLORS[fallback];
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
/** Knapp som slår av alle merker på skjermen på én gang: marg-guide, luftbevegelser og noder. */
function buildMarksOffRow() {
  const row = document.createElement('div');
  row.className = 'marks-off-row';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = '⊘ Slå av alle merker på skjermen';
  b.title = 'Skjuler marg-guide, luftbevegelser og noder. Tegningen og filen endres ikke.';
  b.addEventListener('click', () => {
    for (const k of ['showMarginGuide', 'showPenUpTravel', 'showNodes']) setGlobal(k, false);
    saveState();
    requestRedraw();
  });
  row.append(b);
  return row;
}

/** Lag som er skjult på skjermen (Urtica 25. des.). Gjelder bare visningen i denne økten; filen får alle lag. */
const hiddenLayers = new Set();
function updateLegend() {
  buildPenColorRows();
  updateColorAdvice();
  updatePaintKey();
  updateThreadBox();
  updateCoalBox();
  updateWoodBox();
  updateBrushBox();
  const el = document.getElementById('layer-legend');
  el.innerHTML = '';
  if (!result || result.layers.length < 2) return;
  for (const idx of [...hiddenLayers]) if (!result.layers.some((l) => l.layerIndex === idx)) hiddenLayers.delete(idx);
  for (const layer of result.layers) {
    const s = document.createElement('button');
    s.type = 'button';
    s.className = 'legend-item';
    const off = hiddenLayers.has(layer.layerIndex);
    s.classList.toggle('off', off);
    s.setAttribute('aria-pressed', String(!off));
    s.title = off ? 'Vis laget på skjermen' : 'Skjul laget på skjermen (filen får alltid alle lag)';
    // Navn og farge kan komme fra en delingslenke eller en fil, så de settes som tekst og stil, aldri som HTML
    const eye = document.createElement('span');
    eye.className = 'eye';
    eye.setAttribute('aria-hidden', 'true');
    eye.textContent = off ? '○' : '●';
    const swatch = document.createElement('i');
    swatch.className = 'swatch';
    swatch.style.background = layerColor(layer.layerIndex);
    const label = document.createElement('span');
    label.textContent = layer.name || 'Lag ' + (layer.layerIndex + 1);
    s.append(eye, swatch, `${layer.layerIndex + 1} `, label, ` · ${layer.polylines.length}`);
    s.addEventListener('click', () => {
      if (hiddenLayers.has(layer.layerIndex)) hiddenLayers.delete(layer.layerIndex);
      else hiddenLayers.add(layer.layerIndex);
      updateLegend();
      requestRedraw();
    });
    el.append(s);
  }
}

/** Fokuspunkt mens en glidebryter for midtpunkt dras: brøkdel av arket (0–1). Ryddes litt etter slipp. */
let focusCross = null;
let focusTimer = 0;
const FOCUS_KEYS = /^(focusCenter|center|fxCenter)([XY])(Ratio|Pct)?$/;
function focusFraction(def, v, all) {
  const m = FOCUS_KEYS.exec(def.key);
  // Bare glidebrytere som beskriver en plass på arket (0–1, eller 0–100 %); ikke fraktalens koordinater
  if (!m || def.type !== 'range' || (def.min ?? 0) < 0) return null;
  const scale = m[3] === 'Pct' ? 100 : 1;
  const f = (x) => Math.max(0, Math.min(1, Number(x) / scale));
  const partner = `${m[1]}${m[2] === 'X' ? 'Y' : 'X'}${m[3] || ''}`;
  const other = all?.[partner] == null ? 0.5 : f(all[partner]);
  return m[2] === 'X' ? { fx: f(v), fy: other } : { fx: other, fy: f(v) };
}
function showFocusCross(def, v, all) {
  const fr = focusFraction(def, v, all);
  if (!fr) return;
  focusCross = fr;
  clearTimeout(focusTimer);
  focusTimer = setTimeout(() => {
    focusCross = null;
    requestRedraw();
  }, 900);
  requestRedraw();
}

// ---------------------------------------------------------------- eksport
function exportMeta() {
  const g = state.globals;
  // Personvern: uten metadata får filen bare tittel og appnavn (ingen steder, tekster eller innstillinger).
  if (g.exportMetadata === false) return { title: 'penplotter', app: 'penplotter-generator' };
  return {
    title: `${state.generatorId} ${g.paperFormat} seed ${g.seed}`,
    generator: state.generatorId,
    seed: g.seed,
    params: currentParams(),
    stack: state.stack.length > 1 ? state.stack.map((e) => ({ generatorId: e.generatorId, params: e.params, enabled: e.enabled !== false, shapeArea: e.shapeArea, color: e.color })) : undefined,
    globals: g,
    created: new Date().toISOString(),
    app: 'penplotter-generator',
  };
}

function filenameFields() {
  const entries = state.stack.length > 1 ? state.stack.filter((e) => e.enabled !== false) : [{ generatorId: state.generatorId }];
  const all = moduleNamesFor(getLang());
  const names = (entries.length ? entries : [{ generatorId: state.generatorId }]).map((e) => all.get(e.generatorId) || getGenerator(e.generatorId).meta.name);
  // Arten eller typen gjelder én delmodul, så med flere ulike i samme tegning utelates den
  const gen = currentGenerator();
  const single = entries.every((e) => e.generatorId === state.generatorId);
  const style = single ? variantSlug(gen.meta, { ...defaultParams(gen), ...currentParams() }, tr) : '';
  const used = result?.layers ? result.layers.filter((l) => l.polylines?.length).length : 0;
  const g = state.globals;
  return {
    names,
    style,
    layers: used,
    setupName: document.getElementById('preset-select')?.value || '',
    title: g.fileTitle || '',
    pen: g.penType && g.penType !== 'none' ? PEN_TYPES[g.penType]?.label.split(/[ (/]/)[0] : '',
    paperType: PAPER_TYPES[g.paperType]?.label.split(/[ (/,]/)[0] || '',
  };
}

// ---------------------------------------------------------------- designnavn og versjoner
const designNameNow = () => String(state.globals.designName || '').trim();
const versionsOn = () => state.globals.designVersions !== false;
/** Bildet som tegningen bygger på (navn, størrelse, viskelær og pensel), så et nytt bilde gir ny versjon. */
function designImageId() {
  const entries = state.stack.length > 1 ? state.stack.filter((e) => e.enabled !== false) : [{ generatorId: state.generatorId }];
  if (!currentImage || !entries.some((e) => getGenerator(e.generatorId).meta.usesImage)) return '';
  return `${currentImage.name}:${currentImage.width}x${currentImage.height}:${eraser.version}:${tone.version}${photoFixNow() ? JSON.stringify(photoFix.fix) : ''}`;
}
const currentDesignHash = () => designHash(currentPreset(), designImageId());
/** Versjonsnummeret til filnavnet. peek = bare se (forhåndsvisningen), ellers lagres en ny versjon når designet er endret. */
function designVersion(peek) {
  const name = designNameNow();
  if (!name || !versionsOn()) return 0;
  const hash = currentDesignHash();
  const next = peekVersion(name, hash);
  if (peek || !next.isNew) return next.v;
  const v = registerVersion(name, hash, { setup: compactPreset(currentPreset(), genDefaults, defaultGlobals()), thumb: thumbnailDataUrl(72) });
  queueMicrotask(updateDesignVersionInfo);
  return v;
}

function updateDesignVersionInfo() {
  const info = document.getElementById('design-version');
  const box = document.getElementById('design-versions');
  if (!info) return;
  const name = designNameNow();
  if (!name) {
    info.textContent = tr('Står feltet tomt, brukes navnet på algoritmen i filnavnet.');
  } else if (!versionsOn()) {
    info.textContent = tr('Automatiske versjoner er slått av under «Filnavn».');
  } else {
    const p = peekVersion(name, currentDesignHash());
    info.textContent = p.isNew ? tr(`Neste nedlasting blir ${versionLabel(p.v)}.`) : tr(`Samme som ${versionLabel(p.v)}: nye nedlastinger får samme nummer.`);
  }
  renderVersionList();
  const list = document.getElementById('design-names');
  if (list) list.replaceChildren(...listDesigns().map((d) => Object.assign(document.createElement('option'), { value: d.name })));
  if (box) box.hidden = !name || !listVersions(name).length;
}

function renderVersionList() {
  const ul = document.getElementById('design-version-list');
  if (!ul) return;
  const name = designNameNow();
  const versions = name ? listVersions(name).slice().reverse() : [];
  ul.replaceChildren(
    ...versions.map((x) => {
      const li = document.createElement('li');
      if (x.thumb) {
        const img = document.createElement('img');
        img.src = x.thumb;
        img.alt = '';
        li.append(img);
      }
      const label = document.createElement('span');
      label.className = 'no-i18n';
      const d = new Date(x.created);
      label.textContent = `${versionLabel(x.v)} · ${d.toLocaleDateString(LANG_LOCALES[getLang()])} ${d.toLocaleTimeString(LANG_LOCALES[getLang()], { hour: '2-digit', minute: '2-digit' })}`;
      const load = document.createElement('button');
      load.type = 'button';
      load.className = 'link';
      load.textContent = tr('Hent fram');
      load.addEventListener('click', () => {
        recordNow();
        applyPreset(expandPreset(x.setup, genDefaults, defaultGlobals()), { keepSeed: false, keepName: true });
        const st = document.getElementById('design-status');
        if (st) st.textContent = tr(`${versionLabel(x.v)} er hentet fram. Har den et bilde, last det inn på nytt om tegningen ser feil ut.`);
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'link';
      del.textContent = tr('Slett');
      del.addEventListener('click', () => {
        removeVersion(name, x.v);
        updateDesignVersionInfo();
      });
      li.append(label, load, del);
      return li;
    })
  );
}

function bindDesignName() {
  const input = document.getElementById('design-name');
  if (!input) return;
  input.value = state.globals.designName || '';
  input.addEventListener('input', () => {
    state.globals.designName = input.value;
    updateFilenamePreview();
    refreshPresetNameSuggestion();
    saveState();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) input.blur();
  });
  updateDesignVersionInfo();
}

function filename(ext, { peek = false } = {}) {
  return buildFilename({
    generatorId: state.generatorId,
    format: state.globals.paperFormat,
    orientation: state.globals.orientation,
    seed: state.globals.seed,
    ext,
    date: new Date(),
    // Ferdige maler leses alltid fra listen, så eldre lagrede maler (med stående/liggende) ikke henger igjen
    template: (state.globals.fileNamePreset !== 'custom' && FILENAME_PRESETS[state.globals.fileNamePreset]) || state.globals.fileNameTemplate || DEFAULT_FILENAME_TEMPLATE,
    ...filenameFields(),
    designName: designNameNow(),
    version: designVersion(peek),
  });
}

/** Viser hvordan filnavnet blir, under malen i «Filnavn». */
function updateFilenamePreview() {
  const el = document.getElementById('filename-preview');
  if (!el) return;
  // Ordet «Eksempel» oversettes; selve filnavnet står i et eget element som ikke oversettes
  const label = document.createElement('span');
  label.textContent = 'Eksempel';
  const name = document.createElement('code');
  name.className = 'no-i18n';
  name.textContent = filename('svg', { peek: true });
  el.replaceChildren(label, ': ', name);
  updateDesignVersionInfo();
}

// Samlet nedlasting: mens «collector» er en liste, samles filene der i stedet for å lastes ned én og én
let collector = null;
function save(name, blob, mime) {
  if (collector) {
    collector.push({ name, data: blob });
    return true;
  }
  return saveFile(name, blob, mime);
}

/** Alle valgte formater (topp og sidepanel) i én zip-fil. */
const BUNDLE_FORMATS = [
  ['bundleSvg', () => downloadSVG()],
  ['bundlePng', () => downloadPNG()],
  ['bundlePdfSettings', () => downloadPDF()],
  ['bundlePdf', () => downloadOther('pdf')],
  ['bundleSvgLayers', () => downloadOther('svg-layers')],
  ['bundleGcode', () => downloadOther('gcode')],
  ['bundleHpgl', () => downloadOther('hpgl')],
  ['bundleDxf', () => downloadOther('dxf')],
];
async function downloadBundle() {
  if (!result) return;
  const g = state.globals;
  const chosen = BUNDLE_FORMATS.filter(([k]) => g[k]);
  if (!chosen.length) return;
  collector = [];
  try {
    for (const [, run] of chosen) await run();
    const files = [];
    const used = new Set();
    for (const f of collector) {
      let name = f.name;
      for (let i = 2; used.has(name); i++) name = f.name.replace(/(\.[^.]+)$/, `_${i}$1`);
      used.add(name);
      const data = f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : f.data;
      files.push({ name, data });
    }
    collector = null;
    const base = filename('x').replace(/\.x$/, '');
    await saveFile(`${base}_samlet.zip`, new Blob([buildZip(files)], { type: 'application/zip' }), 'application/zip');
  } finally {
    collector = null;
  }
}

/** Serie-eksport: n varianter med seed, seed + 1, … i én zip, med et lite oversiktsark. */
async function downloadSeries(n = 10, btn = null) {
  if (!result) return;
  const start = state.globals.seed;
  const label = btn?.textContent;
  const files = [];
  const thumbs = [];
  try {
    for (let i = 0; i < n; i++) {
      if (btn) btn.textContent = `Lager variant ${i + 1} av ${n} …`;
      state.globals.seed = Math.max(1, Math.min(999999, start + i));
      document.getElementById('seed-input').value = state.globals.seed;
      await recompute();
      if (!result) continue;
      files.push({ name: filename('svg'), data: exportSVG({ layers: exportLayers(), paper: result.paper, penWidthMm: state.globals.penWidthMm, meta: exportMeta(), background: exportBackground(), nodeType: state.globals.svgNodeType }) });
      thumbs.push({ seed: state.globals.seed, url: thumbnailDataUrl(240) });
    }
  } finally {
    state.globals.seed = start;
    document.getElementById('seed-input').value = start;
    await recompute();
    if (btn) btn.textContent = label;
  }
  if (!files.length) return;
  // Oversiktsark: alle variantene med seed under
  const cols = 5, cell = 240, pad = 28;
  const rows = Math.ceil(thumbs.length / cols);
  const sheet = document.createElement('canvas');
  sheet.width = cols * cell;
  sheet.height = rows * (cell + pad);
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.fillStyle = '#333333';
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < thumbs.length; i++) {
    const t = thumbs[i];
    const x = (i % cols) * cell, y = Math.floor(i / cols) * (cell + pad);
    if (t.url) {
      const img = new Image();
      await new Promise((r) => {
        img.onload = r;
        img.onerror = r;
        img.src = t.url;
      });
      const k = Math.min((cell - 12) / img.width, (cell - 12) / img.height);
      ctx.drawImage(img, x + (cell - img.width * k) / 2, y + 6, img.width * k, img.height * k);
    }
    ctx.fillText(`seed ${t.seed}`, x + cell / 2, y + cell + 18);
  }
  const png = await new Promise((r) => sheet.toBlob(r, 'image/png'));
  if (png) files.push({ name: 'oversikt.png', data: new Uint8Array(await png.arrayBuffer()) });
  const base = filename('x').replace(/\.x$/, '');
  await saveFile(`${base}_serie-${n}.zip`, new Blob([buildZip(files)], { type: 'application/zip' }), 'application/zip');
}

function downloadSVG() {
  if (!result) return;
  // Lange plott: flere filer på høyst valgt antall minutter, i en zip
  const splitMin = Number(state.globals.splitPlotMinutes) || 0;
  if (splitMin > 0 && !collector) {
    const parts = splitByTime(exportLayers(), splitMin, state.globals.plotSpeedMmPerSec ?? 50);
    if (parts.length > 1) {
      const base = filename('x').replace(/\.x$/, '');
      const files = parts.map((part, i) => ({
        name: `${base}_del${i + 1}av${parts.length}_${Math.max(1, Math.round(part.seconds / 60))}min.svg`,
        data: exportSVG({ layers: part.layers, paper: result.paper, penWidthMm: state.globals.penWidthMm, meta: exportMeta(), background: exportBackground(), nodeType: state.globals.svgNodeType }),
      }));
      return saveFile(`${base}_${parts.length}-deler.zip`, new Blob([buildZip(files)], { type: 'application/zip' }), 'application/zip');
    }
  }
  const svg = exportSVG({
    layers: exportLayers(),
    paper: result.paper,
    penWidthMm: state.globals.penWidthMm,
    meta: exportMeta(),
    background: exportBackground(),
    nodeType: state.globals.svgNodeType,
  });
  save(filename('svg'), new Blob([svg], { type: 'image/svg+xml' }), 'image/svg+xml');
}

/** G-code, HPGL, DXF eller én SVG per lag (zip), etter valget i «Eksport til andre formater». */
function downloadOther(fmt) {
  if (!result) return;
  const g = { ...state.globals, exportFormat: typeof fmt === 'string' ? fmt : state.globals.exportFormat };
  const layers = exportLayers();
  const paper = result.paper;
  const base = filename('x').replace(/\.x$/, '');
  // I en samlet nedlasting legges filene rett i den store zip-filen
  const zip = (files) => (collector ? files.forEach((f) => collector.push(f)) : saveFile(`${base}.zip`, new Blob([buildZip(files)], { type: 'application/zip' }), 'application/zip'));
  if (g.exportFormat === 'gcode') {
    const pen = {
      servo: [`M3 S${g.gcodePenUpS}`, `M3 S${g.gcodePenDownS}`],
      z: ['G0 Z5', 'G1 Z0 F1000'],
      spindle: ['M5', 'M3'],
      marlin: [`M280 P0 S${g.gcodePenUpS}`, `M280 P0 S${g.gcodePenDownS}`],
      klipper: [`SET_SERVO SERVO=pen ANGLE=${g.gcodePenUpS}`, `SET_SERVO SERVO=pen ANGLE=${g.gcodePenDownS}`],
    }[g.gcodePenMode] || ['M3 S0', 'M3 S90'];
    const flavor = { marlin: 'Marlin', klipper: 'Klipper' }[g.gcodePenMode] || 'GRBL';
    const opts = { flavor, pauseCommand: flavor === 'Klipper' ? 'PAUSE' : 'M0', penUpCommand: pen[0], penDownCommand: pen[1], penDelayMs: g.gcodePenDelayMs, drawFeed: g.gcodeDrawFeed, travelFeed: g.gcodeTravelFeed, flipY: g.gcodeFlipY };
    const used = layers.filter((l) => l.polylines.length);
    if (g.gcodeLayers === 'files' && used.length > 1) {
      return zip(used.map((l) => ({ name: `${base}_lag${l.layerIndex + 1}.gcode`, data: exportGcode([l], paper, { ...opts, layerPause: false }) })));
    }
    return save(`${base}.gcode`, new Blob([exportGcode(layers, paper, { ...opts, layerPause: true })], { type: 'text/plain' }), 'text/plain');
  }
  if (g.exportFormat === 'pdf') {
    const bytes = exportPDF({ layers, paper, penWidthMm: g.penWidthMm, title: base, drawingOnly: true, background: exportBackground() });
    return save(collector ? `${base}_bare-tegningen.pdf` : `${base}.pdf`, new Blob([bytes], { type: 'application/pdf' }), 'application/pdf');
  }
  if (g.exportFormat === 'hpgl') return save(`${base}.plt`, new Blob([exportHPGL(layers, paper)], { type: 'text/plain' }), 'text/plain');
  if (g.exportFormat === 'dxf') return save(`${base}.dxf`, new Blob([exportDXF(layers, paper)], { type: 'application/dxf' }), 'application/dxf');
  const files = exportLayerSVGs(layers, paper, { penWidthMm: g.penWidthMm, meta: exportMeta(), background: exportBackground(), baseName: base, nodeType: g.svgNodeType });
  if (files.length === 1) return save(files[0].name, new Blob([files[0].data], { type: 'image/svg+xml' }), 'image/svg+xml');
  return zip(files);
}

// ---------------------------------------------------------------- Eksperimentelt: makerspace-maskiner
/** Statuslinje: hver setning i sitt eget element, så hver setning oversettes for seg. */
/** Setter sammen en merknad av setninger; etiketter i «» blir egne tekstnoder så de oversettes hver for seg. */
function appendNoteParts(el, parts) {
  for (const part of parts) {
    const span = document.createElement('span');
    const bits = String(part).split(/(«[^»]*»)/);
    for (const b of bits) {
      if (!b) continue;
      const m = b.match(/^«([^»]*)»$/);
      if (m) span.append('«', document.createTextNode(m[1]), '»');
      else span.append(document.createTextNode(b));
    }
    span.append(' ');
    el.append(span);
  }
}

function sentenceStatus(el, parts, warn = false) {
  if (!el) return;
  el.textContent = '';
  for (const part of [].concat(parts).filter(Boolean)) {
    const span = document.createElement('span');
    span.textContent = part + ' ';
    el.append(span);
  }
  el.classList.toggle('warn', warn);
}
function makerStatus(parts, warn = false) {
  sentenceStatus(document.getElementById('maker-status'), parts, warn);
}

function buildMakerControls(det) {
  const intro = document.createElement('p');
  intro.className = 'muted';
  intro.textContent = 'Eksperimentelt: filene er laget etter vanlige oppsett, men maskiner og program er forskjellige. Test alltid først (i luft, på skrapmateriale eller med en prøvelapp).';
  det.insertBefore(intro, det.children[1] || null);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'btn-maker-export';
  btn.className = 'primary export-other';
  btn.textContent = 'Last ned for valgt maskin';
  btn.addEventListener('click', () => downloadMaker());
  const status = document.createElement('p');
  status.id = 'maker-status';
  status.className = 'muted status';
  det.append(btn, status);
}

/** Tegner lagene som PNG til trykk (print and cut). */
async function renderPrintPNG(layers, paper, dpi, marks, { crop = null, transparent = false } = {}) {
  const pxPerMm = dpi / 25.4;
  // crop: bare et utsnitt av arket (mm), f.eks. nøyaktig rundt kuttkonturen
  const ox = crop ? crop.x0 : 0;
  const oy = crop ? crop.y0 : 0;
  const w = Math.max(1, Math.round((crop ? crop.x1 - crop.x0 : paper.widthMm) * pxPerMm));
  const h = Math.max(1, Math.round((crop ? crop.y1 - crop.y0 : paper.heightMm) * pxPerMm));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!transparent) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.translate(-ox * pxPerMm, -oy * pxPerMm);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, state.globals.penWidthMm * pxPerMm);
  for (const l of layers) {
    ctx.strokeStyle = l.color && l.color !== '#ffffff' ? l.color : '#111111';
    ctx.beginPath();
    for (const pl of l.polylines) {
      if (pl.length < 2) continue;
      ctx.moveTo(pl[0][0] * pxPerMm, pl[0][1] * pxPerMm);
      for (let i = 1; i < pl.length; i++) ctx.lineTo(pl[i][0] * pxPerMm, pl[i][1] * pxPerMm);
    }
    ctx.stroke();
  }
  if (marks) {
    ctx.fillStyle = '#000000';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 0.5 * pxPerMm;
    ctx.lineCap = 'butt';
    for (const f of marks.fills) {
      ctx.beginPath();
      f.forEach(([x, y], i) => (i ? ctx.lineTo(x * pxPerMm, y * pxPerMm) : ctx.moveTo(x * pxPerMm, y * pxPerMm)));
      ctx.closePath();
      ctx.fill();
    }
    for (const pl of marks.lines) {
      ctx.beginPath();
      pl.forEach(([x, y], i) => (i ? ctx.lineTo(x * pxPerMm, y * pxPerMm) : ctx.moveTo(x * pxPerMm, y * pxPerMm)));
      ctx.stroke();
    }
  }
  const blob = await canvasToPng(canvas, dpi);
  return new Uint8Array(await blob.arrayBuffer());
}

async function downloadMaker() {
  if (!result) return;
  const g = state.globals;
  const layers = exportLayers();
  const paper = result.paper;
  const base = filename('x').replace(/\.x$/, '');
  const fmt = (v, d = 0) => Number(v).toLocaleString(LANG_LOCALES[getLang()], { maximumFractionDigits: d });
  const txt = (name, text, mime = 'text/plain') => save(name, new Blob([text], { type: mime }), mime);
  try {
    if (g.makerMachine === 'laser') {
      const { groups, stats } = Maker.laserGroups(layers, { assign: g.laserAssign, cutLayer: g.laserCutLayer });
      if (g.laserFormat === 'dxf') txt(`${base}_laser.dxf`, Maker.groupsToDXF(groups, paper), 'application/dxf');
      else txt(`${base}_laser.svg`, Maker.groupsToSVG(groups, paper, { title: base }), 'image/svg+xml');
      const msg = [`Laserfil: ${fmt(stats.cut)} kutt (rødt) og ${fmt(stats.score)} riller (blått).`];
      if (stats.openOnCut) msg.push(`${fmt(stats.openOnCut)} åpne linjer ligger på kuttlaget; de kutter bare et snitt, ikke en bit.`);
      if (!stats.cut && g.laserAssign !== 'all-score') msg.push('Ingen lukkede former ble funnet, så ingenting kuttes ut.');
      return makerStatus(msg, !!stats.openOnCut || (!stats.cut && g.laserAssign !== 'all-score'));
    }
    if (g.makerMachine === 'vinyl') {
      const { paths, stats } = Maker.vinylPaths(layers, paper, { source: g.vinylSource, minAreaMm2: g.vinylMinAreaMm2, overcutMm: g.vinylOvercutMm, weedBox: g.vinylWeedBox, weedMarginMm: g.vinylWeedMarginMm, weedLines: g.vinylWeedLines });
      const group = [{ name: 'Kutt', color: '#000000', dxfName: 'KUTT', aci: 7, polylines: paths }];
      if (g.vinylFormat === 'hpgl') txt(`${base}_vinyl.plt`, Maker.pathsToHPGL(paths, paper));
      else if (g.vinylFormat === 'dxf') txt(`${base}_vinyl.dxf`, Maker.groupsToDXF(group, paper), 'application/dxf');
      else txt(`${base}_vinyl.svg`, Maker.groupsToSVG(group, paper, { strokeMm: 0.1, title: base }), 'image/svg+xml');
      const msg = [`Vinylfil: ${fmt(stats.closed - stats.removedSmall)} lukkede former.`];
      if (stats.removedSmall) msg.push(`${fmt(stats.removedSmall)} små biter er fjernet.`);
      if (g.vinylSource === 'closed' && stats.open) msg.push(`${fmt(stats.open)} åpne linjer er utelatt.`);
      if (!stats.closed) msg.push('Tegningen har ingen lukkede former. Velg en algoritme med former, eller «Alle linjer».');
      return makerStatus(msg, !stats.closed);
    }
    if (g.makerMachine === 'printcut') {
      makerStatus('Lager kontur og PNG …');
      await new Promise((r) => setTimeout(r, 0));
      const contour = Maker.printCutContour(layers, paper, { bleedMm: g.pncBleedMm, penWidthMm: g.penWidthMm, outerOnly: g.pncOuterOnly });
      const marks = g.pncMarks ? Maker.cornerMarks(paper) : null;
      const groups = [{ name: 'Kuttkontur', color: '#ff0000', polylines: contour }];
      if (marks) groups.push({ name: 'Hjørnemerker (bare for trykk)', color: '#000000', polylines: marks.lines, fills: marks.fills, strokeMm: 0.5 });
      const png = await renderPrintPNG(layers, paper, g.pncDpi, marks);
      const print = exportSVG({ layers, paper, penWidthMm: g.penWidthMm, meta: null, background: null });
      const files = [
        { name: `${base}_trykk.png`, data: png },
        { name: `${base}_trykk.svg`, data: print },
        { name: `${base}_kuttkontur.svg`, data: Maker.groupsToSVG(groups, paper, { title: base }) },
      ];
      if (collector) files.forEach((f) => collector.push(f));
      else await saveFile(`${base}_print-and-cut.zip`, new Blob([buildZip(files)], { type: 'application/zip' }), 'application/zip');
      const msg = [`Print and cut: ${fmt(contour.length)} kuttkonturer, PNG i ${g.pncDpi} dpi og trykkfil som SVG (zip).`];
      // Merkene må stå fritt: sjekk at tegningen ikke går inn i hjørnene der merkene ligger
      const zone = 35;
      const W = paper.widthMm;
      const H = paper.heightMm;
      const near = marks && contour.some((pl) => pl.some(([x, y]) => (x < zone && y < zone) || (x > W - zone && y < zone) || (x < zone && y > H - zone)));
      if (near) msg.push('Tegningen går inn i hjørnene der merkene står. Øk margen, eller gjør tegningen mindre, så kutteren kan lese merkene.');
      if (!contour.length) msg.push('Fant ingen tegning å lage kontur rundt.');
      return makerStatus(msg, !contour.length || near);
    }
    if (g.makerMachine === 'silhouette') {
      const asSvg = g.silFormat === 'svg';
      const ext = asSvg ? 'svg' : 'dxf';
      const write = (groups) => (asSvg ? Maker.groupsToSVG(groups, paper, { strokeMm: 0.1, title: base }) : Maker.groupsToDXF(groups, paper));
      const mime = asSvg ? 'image/svg+xml' : 'application/dxf';
      const sizeNote = (b) => (b ? `Størrelse: ${fmt(b.w, 1)} × ${fmt(b.h, 1)} mm. Sjekk at målene stemmer i Silhouette Studio etter åpning.` : '');
      if (g.silUse === 'printcut') {
        makerStatus('Lager kontur og PNG …');
        await new Promise((r) => setTimeout(r, 0));
        const contour = Maker.printCutContour(layers, paper, { bleedMm: g.silBleedMm, penWidthMm: g.penWidthMm, outerOnly: g.silOuterOnly });
        const b = Maker.pathsBounds(contour);
        if (!b) return makerStatus('Fant ingen tegning å lage kontur rundt.', true);
        // PNG-en er klippet nøyaktig til kuttkonturens ytre mål, så de to kan midtstilles oppå hverandre i Studio
        const png = await renderPrintPNG(layers, paper, g.silDpi, null, { crop: b, transparent: true });
        const files = [
          { name: `${base}_silhouette_trykk.png`, data: png },
          { name: `${base}_silhouette_kuttkontur.${ext}`, data: write([{ name: 'Kuttkontur', color: '#ff0000', dxfName: 'KUTT', aci: 1, polylines: contour }]) },
        ];
        if (collector) files.forEach((f) => collector.push(f));
        else await saveFile(`${base}_silhouette_print-and-cut.zip`, new Blob([buildZip(files)], { type: 'application/zip' }), 'application/zip');
        return makerStatus([
          `Silhouette print and cut: ${fmt(contour.length)} kuttkonturer og PNG i ${g.silDpi} dpi (zip).`,
          sizeNote(b),
          'I Studio: åpne kuttkonturen, dra inn PNG-en, merk begge og midtstill dem. Slå på registreringsmerker under Sideoppsett, og hold tegningen utenfor det skraverte feltet.',
        ].filter(Boolean));
      }
      const { groups, stats } = Maker.silhouetteGroups(layers, { use: g.silUse, source: g.silSource, minAreaMm2: g.silMinAreaMm2 });
      const all = groups.flatMap((gr) => gr.polylines);
      txt(`${base}_silhouette_${g.silUse === 'sketch' ? 'penn' : 'kutt'}.${ext}`, write(groups), mime);
      const b = Maker.pathsBounds(all);
      if (g.silUse === 'sketch') {
        const msg = [`Silhouette Sketch-penn: ${fmt(stats.lines)} linjer på ${fmt(stats.pens)} lag (ett lag per penn).`, sizeNote(b)];
        if (!stats.lines) msg.push('Tegningen er tom.');
        return makerStatus(msg.filter(Boolean), !stats.lines);
      }
      const msg = [`Silhouette-kuttfil: ${fmt(stats.closed - stats.removedSmall)} lukkede former.`, sizeNote(b)];
      if (stats.removedSmall) msg.push(`${fmt(stats.removedSmall)} små biter er fjernet.`);
      if (g.silSource === 'closed' && stats.open) msg.push(`${fmt(stats.open)} åpne linjer er utelatt.`);
      if (!stats.closed && g.silSource === 'closed') msg.push('Tegningen har ingen lukkede former. Velg en algoritme med former, «Alle linjer», eller «Tegne med Sketch-penn».');
      return makerStatus(msg.filter(Boolean), !stats.closed && g.silSource === 'closed');
    }
    if (g.makerMachine === 'cnc') {
      const opts = { depthMm: g.cncDepthMm, depthStepMm: g.cncDepthStepMm, passDepthMm: g.cncPassDepthMm, safeZMm: g.cncSafeZMm, feed: g.cncFeed, plunge: g.cncPlunge, spindle: g.cncSpindle, origin: g.cncOrigin };
      if (g.cncFormat === 'dxf') {
        txt(`${base}_fres.dxf`, Maker.cncDXF(layers, paper, opts), 'application/dxf');
        return makerStatus('DXF med ett lag per dybde (navnet på laget sier dybden).');
      }
      const { text, stats } = Maker.exportCncGcode(layers, paper, opts);
      txt(`${base}_fres.nc`, text);
      return makerStatus(`G-code for fres: dybder ${stats.depths.map((d) => fmt(d, 2)).join(', ')} mm, omtrent ${fmt(stats.cutMm / 1000, 1)} m fresing, cirka ${fmt(Math.max(1, stats.minutes))} min uten flytting.`);
    }
    if (g.makerMachine === 'embroidery') {
      const pat = Maker.makeStitches(layers, { stitchMm: g.embStitchMm, type: g.embStitchType, trimMm: g.embTrimMm, hoop: g.embHoop, fitToHoop: g.embHoop !== 'free' });
      const name = (state.globals.fileTitle || currentGenerator().meta.id || 'design').slice(0, 16);
      const bytes = g.embFormat === 'dst' ? Maker.exportDST(pat, name) : g.embFormat === 'exp' ? Maker.exportEXP(pat) : Maker.exportPES(pat, name);
      const mime = 'application/octet-stream';
      save(`${base}.${g.embFormat}`, new Blob([bytes], { type: mime }), mime);
      const st = pat.stats;
      const msg = [`Broderifil: ${fmt(st.stitches)} sting, ${fmt(st.colors)} trådfarger, ${fmt(st.widthMm)} × ${fmt(st.heightMm)} mm, cirka ${fmt(Math.max(1, st.minutes))} min ved 600 sting/min.`];
      if (st.scale < 0.999 && g.embHoop !== 'free') msg.push(`Tegningen er skalert til ${fmt(st.scale * 100)} % for å passe i rammen.`);
      if (st.stitches > 60000) msg.push('Svært mange sting: velg en enklere tegning eller lengre sting.');
      if (!st.fits) msg.push('Designet er større enn rammen.');
      return makerStatus(msg, !st.fits || st.stitches > 60000);
    }
  } catch (err) {
    console.error(err);
    makerStatus(`Kunne ikke lage filen: ${err.message}`, true);
  }
}

// ---------------------------------------------------------------- fil fra en annen maskin
async function handleVectorFile(file) {
  if (!file) return;
  const status = document.getElementById('vector-status');
  status.textContent = 'Leser filen …';
  status.classList.remove('warn');
  try {
    if (file.size > 30 * 1024 * 1024) throw new Error('Filen er større enn 30 MB.');
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const kind = detectKind(file.name, head);
    if (!kind) throw new Error('Ukjent filtype. Bruk SVG, DXF, G-code, HPGL, DST, EXP eller PES.');
    const parsed = BINARY_KINDS.has(kind) ? parseVectorFile(file.name, { bytes: new Uint8Array(await file.arrayBuffer()) }) : parseVectorFile(file.name, { text: await file.text() });
    const n = parsed.layers.reduce((s2, l) => s2 + (l.travel ? 0 : l.polylines.length), 0);
    currentVector = { id: `${file.name}:${file.size}:${Date.now()}`, ...parsed };
    const kindName = { svg: 'SVG', dxf: 'DXF', gcode: 'G-code', hpgl: 'HPGL', dst: 'DST', exp: 'EXP', pes: 'PES' }[kind];
    document.getElementById('vector-name').textContent = `${file.name} · ${kindName} · ${n.toLocaleString(LANG_LOCALES[getLang()])} linjer`;
    const z = parsed.gcode?.zLevels?.length > 1 ? `${parsed.gcode.zLevels.length} Z-høyder.` : '';
    sentenceStatus(status, [...(parsed.notes || []), z.trim()]);
    scheduleRecompute();
  } catch (err) {
    status.textContent = `Kunne ikke lese filen: ${err.message}`;
    status.classList.add('warn');
  }
}

function buildVectorPanel() {
  const input = document.getElementById('vector-input');
  input.addEventListener('change', () => {
    handleVectorFile(input.files[0]);
    input.value = '';
  });
  const drop = document.getElementById('vector-drop');
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    handleVectorFile(e.dataTransfer.files[0]);
  });
}

// ---------------------------------------------------------------- skrift fra fil og egen håndskrift (steg 7)
const FONTS_KEY = 'urtica-openplot:fonts:v1';
const HAND_KEY = 'urtica-openplot:hand:v1';
const HAND_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅabcdefghijklmnopqrstuvwxyzæøåÄÖÜäöüß0123456789.,:;!?-–\'"()&/+@';
let fontStore = { active: null, list: [] };
let handFont = { name: 'Min håndskrift', kind: 'strokes', glyphs: {}, rev: 0 };

function loadFontStores() {
  try {
    const f = JSON.parse(localStorage.getItem(FONTS_KEY) || 'null');
    if (f && Array.isArray(f.list)) fontStore = f;
  } catch {}
  try {
    const h = JSON.parse(localStorage.getItem(HAND_KEY) || 'null');
    if (h && h.glyphs) handFont = { ...handFont, ...h, kind: 'strokes' };
  } catch {}
}
function saveFontStore() {
  // Eldste skrifter ryker først hvis nettleseren går tom for plass
  while (fontStore.list.length) {
    try {
      localStorage.setItem(FONTS_KEY, JSON.stringify(fontStore));
      return true;
    } catch {
      if (fontStore.list.length <= 1) break;
      fontStore.list.shift();
    }
  }
  return false;
}
function saveHandFont() {
  handFont.rev = (handFont.rev || 0) + 1;
  try {
    localStorage.setItem(HAND_KEY, JSON.stringify(handFont));
  } catch {}
  updateHandStatus();
  scheduleRecompute();
}
const activeFont = () => fontStore.list.find((f) => f.id === fontStore.active) || null;

/** Bruker noe i stabelen skrift fra fil eller egen håndskrift? */
function stackUsesFont() {
  return currentGenerator().meta.usesFont || enabledStack().some((e) => getGenerator(e.generatorId).meta.usesFont);
}
function currentFontData() {
  if (!stackUsesFont()) return null;
  const up = activeFont();
  const hand = Object.keys(handFont.glyphs || {}).length ? handFont : null;
  if (!up && !hand) return null;
  return { id: `${up?.id || '-'}|${hand ? hand.rev : '-'}`, uploaded: up, hand };
}

function fillFontSelect() {
  const sel = document.getElementById('font-saved');
  sel.textContent = '';
  for (const f of fontStore.list) {
    const o = document.createElement('option');
    o.value = f.id;
    o.textContent = f.name;
    o.className = 'no-i18n';
    sel.append(o);
  }
  sel.value = fontStore.active || '';
  document.getElementById('font-saved-row').hidden = !fontStore.list.length;
  const a = activeFont();
  const nameEl = document.getElementById('font-name');
  nameEl.textContent = a ? a.name : 'Ingen skriftfil lastet';
  nameEl.classList.toggle('no-i18n', !!a);
}

async function handleFontFile(file) {
  if (!file) return;
  const status = document.getElementById('font-status');
  status.classList.remove('warn');
  status.textContent = 'Leser skriften …';
  try {
    if (file.size > 15 * 1024 * 1024) throw new Error('Skriftfilen er større enn 15 MB.');
    const { parseFontFile } = await import('./core/fontOutline.js');
    const fd = parseFontFile(await file.arrayBuffer(), file.name);
    const n = Object.keys(fd.glyphs).length;
    if (n < 10) throw new Error('Fant nesten ingen bokstaver i filen.');
    fontStore.list = fontStore.list.filter((f) => f.id !== fd.id).concat(fd);
    fontStore.active = fd.id;
    const ok = saveFontStore();
    fillFontSelect();
    const lic = fd.license ? ` ${tr('Lisens i skriftfilen:')} ${fd.license.slice(0, 140)}` : '';
    status.textContent = `${tr(`${n} tegn klare.`)}${ok ? '' : ' ' + tr('Nettleseren har ikke plass til å huske skriften til neste gang.')}${lic}`;
    // Velg skriften i algoritmen med en gang
    if (currentGenerator().meta.usesFont && currentParams()) {
      currentParams().fontStyle = 'uploaded';
      buildGeneratorPanel();
    }
    scheduleRecompute();
  } catch (err) {
    status.textContent = `${tr('Kunne ikke lese skriften:')} ${tr(err.message)}`;
    status.classList.add('warn');
  }
}

function updateHandStatus() {
  const n = Object.values(handFont.glyphs || {}).filter((g) => g.contours?.length).length;
  document.getElementById('hand-status').textContent = n ? tr(`${n} tegn er tegnet.`) : tr('Ingen bokstaver tegnet ennå.');
}

function buildFontPanel() {
  loadFontStores();
  fillFontSelect();
  updateHandStatus();
  const input = document.getElementById('font-input');
  input.addEventListener('change', () => {
    handleFontFile(input.files[0]);
    input.value = '';
  });
  const drop = document.getElementById('font-drop');
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    handleFontFile(e.dataTransfer.files[0]);
  });
  document.getElementById('font-saved').addEventListener('change', (e) => {
    fontStore.active = e.target.value;
    saveFontStore();
    fillFontSelect();
    scheduleRecompute();
  });
  document.getElementById('btn-font-delete').addEventListener('click', () => {
    fontStore.list = fontStore.list.filter((f) => f.id !== fontStore.active);
    fontStore.active = fontStore.list.length ? fontStore.list[fontStore.list.length - 1].id : null;
    saveFontStore();
    fillFontSelect();
    scheduleRecompute();
  });
  document.getElementById('btn-hand-open').addEventListener('click', openHandPad);
  document.getElementById('btn-hand-close').addEventListener('click', () => (document.getElementById('hand-modal').hidden = true));
  document.getElementById('btn-hand-export').addEventListener('click', () => {
    const { rev, ...data } = handFont;
    saveFile(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'urtica-openplot-haandskrift.json');
  });
  document.getElementById('hand-import').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || typeof data.glyphs !== 'object') throw new Error('bad');
      // Bare tall i strøkene, ingenting annet tas med
      const glyphs = {};
      for (const [ch, g] of Object.entries(data.glyphs)) {
        if ([...ch].length !== 1 || !Array.isArray(g?.contours)) continue;
        const contours = g.contours.map((c) => (Array.isArray(c) ? c.filter((pt) => Array.isArray(pt) && pt.length === 2 && pt.every(Number.isFinite)) : [])).filter((c) => c.length > 1);
        glyphs[ch] = { adv: Number.isFinite(g.adv) ? g.adv : 0.6, contours };
      }
      handFont = { name: String(data.name || 'Min håndskrift').slice(0, 60), kind: 'strokes', glyphs, rev: handFont.rev };
      saveHandFont();
    } catch {
      document.getElementById('hand-status').textContent = 'Filen ser ikke ut som en håndskrift fra Urtica OpenPlot.';
    }
  });
  buildHandPad();
}

// Tegneflaten: grunnlinjen ved 70 % av høyden, versalhøyden er 1 enhet = 40 % av høyden
let handChar = 'A';
let handStroke = null;
function handGeom(cv) {
  const u = cv.height * 0.4;
  return { u, ox: cv.width * 0.12, oy: cv.height * 0.7 };
}
function drawHandPad() {
  const cv = document.getElementById('hand-pad');
  const c = cv.getContext('2d');
  const { u, ox, oy } = handGeom(cv);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, cv.width, cv.height);
  c.strokeStyle = '#9db4d0';
  c.lineWidth = 1.5;
  for (const y of [oy, oy - u]) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(cv.width, y);
    c.stroke();
  }
  c.setLineDash([6, 6]);
  for (const y of [oy - u * 0.62, oy + u * 0.4]) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(cv.width, y);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(ox, 0);
  c.lineTo(ox, cv.height);
  c.stroke();
  c.setLineDash([]);
  // Forrige tegn svakt til venstre som hjelp til størrelsen
  const g = handFont.glyphs[handChar];
  c.strokeStyle = '#111';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const pl of [...(g?.contours || []), ...(handStroke ? [handStroke] : [])]) {
    c.beginPath();
    pl.forEach(([x, y], i) => (i ? c.lineTo(ox + x * u, oy + y * u) : c.moveTo(ox + x * u, oy + y * u)));
    c.stroke();
  }
  if (g?.contours?.length) {
    c.strokeStyle = '#e8590c';
    c.setLineDash([3, 5]);
    c.beginPath();
    c.moveTo(ox + g.adv * u, 0);
    c.lineTo(ox + g.adv * u, cv.height);
    c.stroke();
    c.setLineDash([]);
  }
  document.querySelectorAll('#hand-chars button').forEach((b) => {
    b.classList.toggle('active', b.dataset.ch === handChar);
    b.classList.toggle('done', !!handFont.glyphs[b.dataset.ch]?.contours?.length);
  });
}
function finishGlyph(ch) {
  const g = handFont.glyphs[ch];
  if (!g) return;
  g.contours = g.contours.filter((c) => c.length > 1);
  if (!g.contours.length) {
    delete handFont.glyphs[ch];
    return;
  }
  // Bredden: høyre kant av tegnet pluss litt luft
  const maxX = Math.max(...g.contours.flat().map((p) => p[0]));
  g.adv = Math.round((Math.max(0.15, maxX) + 0.12) * 1000) / 1000;
}
function buildHandPad() {
  const box = document.getElementById('hand-chars');
  for (const ch of HAND_CHARS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = ch;
    b.dataset.ch = ch;
    b.className = 'no-i18n';
    b.addEventListener('click', () => {
      handChar = ch;
      drawHandPad();
    });
    box.append(b);
  }
  const cv = document.getElementById('hand-pad');
  const toUnits = (e) => {
    const r = cv.getBoundingClientRect();
    const { u, ox, oy } = handGeom(cv);
    const x = ((e.clientX - r.left) / r.width) * cv.width;
    const y = ((e.clientY - r.top) / r.height) * cv.height;
    return [Math.round(((x - ox) / u) * 1000) / 1000, Math.round(((y - oy) / u) * 1000) / 1000];
  };
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    handStroke = [toUnits(e)];
    drawHandPad();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!handStroke) return;
    const p = toUnits(e);
    const q = handStroke[handStroke.length - 1];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.012) {
      handStroke.push(p);
      drawHandPad();
    }
  });
  const end = () => {
    if (!handStroke) return;
    if (handStroke.length === 1) handStroke.push([handStroke[0][0] + 0.01, handStroke[0][1]]);
    const g = handFont.glyphs[handChar] || (handFont.glyphs[handChar] = { adv: 0.6, contours: [] });
    g.contours.push(simplifyStroke(handStroke, 0.006));
    handStroke = null;
    finishGlyph(handChar);
    saveHandFont();
    drawHandPad();
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  const step = (d) => {
    const i = HAND_CHARS.indexOf(handChar);
    handChar = [...HAND_CHARS][(i + d + HAND_CHARS.length) % HAND_CHARS.length];
    drawHandPad();
  };
  document.getElementById('btn-hand-prev').addEventListener('click', () => step(-1));
  document.getElementById('btn-hand-next').addEventListener('click', () => step(1));
  document.getElementById('btn-hand-undo').addEventListener('click', () => {
    const g = handFont.glyphs[handChar];
    if (!g) return;
    g.contours.pop();
    finishGlyph(handChar);
    saveHandFont();
    drawHandPad();
  });
  document.getElementById('btn-hand-clear').addEventListener('click', () => {
    delete handFont.glyphs[handChar];
    saveHandFont();
    drawHandPad();
  });
}
function openHandPad() {
  document.getElementById('hand-modal').hidden = false;
  drawHandPad();
  // Velg håndskriften i algoritmen
  const params = currentGenerator().meta.usesFont ? currentParams() : null;
  if (params && params.fontStyle !== 'hand') {
    params.fontStyle = 'hand';
    buildGeneratorPanel();
    scheduleRecompute();
  }
}
/** Ramer–Douglas–Peucker: færre punkter i et håndtegnet strøk uten å endre formen. */
function simplifyStroke(pl, tol) {
  if (pl.length < 3) return pl;
  const keep = new Uint8Array(pl.length);
  keep[0] = keep[pl.length - 1] = 1;
  const stack = [[0, pl.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pl[a], [bx, by] = pl[b];
    const L = Math.hypot(bx - ax, by - ay);
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      // Lukket strøk (start = slutt): avstand til startpunktet i stedet for til linjen
      const d = L < 1e-6 ? Math.hypot(pl[i][0] - ax, pl[i][1] - ay) : Math.abs((bx - ax) * (ay - pl[i][1]) - (ax - pl[i][0]) * (by - ay)) / L;
      if (d > best) (best = d), (bi = i);
    }
    if (best > tol) {
      keep[bi] = 1;
      stack.push([a, bi], [bi, b]);
    }
  }
  return pl.filter((_, i) => keep[i]);
}

// ---------------------------------------------------------------- tekstutkast og flettefelt
const DRAFTS_KEY = 'urtica-openplot:drafts:v1';
const VARIABLES = ['{dato}', '{år}', '{mottaker}', '{avsender}'];
function listDrafts() {
  try {
    return JSON.parse(localStorage.getItem(DRAFTS_KEY) || '[]');
  } catch {
    return [];
  }
}
/** Verktøylinje under et tekstfelt: flettefelt, større felt og utkast som huskes. */
function draftTools(input, onChange) {
  const bar = document.createElement('div');
  bar.className = 'draft-tools';
  for (const v of VARIABLES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip no-i18n';
    b.textContent = v;
    b.title = tr('Sett inn flettefeltet');
    b.addEventListener('click', () => {
      const s = input.selectionStart ?? input.value.length;
      const e2 = input.selectionEnd ?? s;
      input.value = input.value.slice(0, s) + v + input.value.slice(e2);
      input.focus();
      input.selectionStart = input.selectionEnd = s + v.length;
      onChange(input.value);
    });
    bar.append(b);
  }
  if (input.tagName === 'TEXTAREA') {
    const big = document.createElement('button');
    big.type = 'button';
    big.className = 'chip';
    big.textContent = '⤢ Større felt';
    big.addEventListener('click', () => {
      const on = !input.classList.toggle('big');
      input.rows = on ? 4 : 16;
    });
    bar.append(big);
  }
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'chip';
  save.textContent = '💾 Lagre utkast';
  const sel = document.createElement('select');
  sel.className = 'draft-select';
  const fill = () => {
    sel.textContent = '';
    const o0 = document.createElement('option');
    o0.value = '';
    o0.textContent = 'Utkast …';
    sel.append(o0);
    listDrafts().forEach((d, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.className = 'no-i18n';
      o.textContent = d.title;
      sel.append(o);
    });
    sel.hidden = sel.options.length < 2;
  };
  save.addEventListener('click', () => {
    const txt = input.value;
    if (!txt.trim()) return;
    const title = `${txt.split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 32) || '…'} · ${new Date().toLocaleDateString()}`;
    const list = listDrafts().filter((d) => d.text !== txt);
    list.unshift({ title, text: txt });
    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(list.slice(0, 30)));
    } catch {}
    fill();
    save.textContent = '✓ Lagret';
    setTimeout(() => (save.textContent = tr('💾 Lagre utkast')), 1500);
  });
  sel.addEventListener('change', () => {
    const d = listDrafts()[+sel.value];
    if (d) {
      input.value = d.text;
      onChange(d.text);
    }
    sel.value = '';
  });
  fill();
  bar.append(save, sel);
  return bar;
}

function formatParam(def, value) {
  if (def.type === 'checkbox') return tr(value ? 'Ja' : 'Nei');
  if (def.type === 'select') return tr(String(def.labels?.[value] ?? value));
  if (typeof value === 'number') return formatValue(value, def.step);
  return String(value ?? '');
}

function paramRows(defs, values) {
  const ctx = { layerCount: state.globals.layerCount, ...values };
  return defs.filter((d) => d.key && !d.previewOnly && isRelevant(d, ctx)).map((d) => [tr(d.label), formatParam(d, values[d.key])]);
}

async function downloadPDF() {
  if (!result) return;
  const gen = currentGenerator();
  const g = state.globals;
  const t = result.stats.total;
  const sections = [];
  // Kort innstillingskode som kan limes inn igjen under «Lagrede oppsett», så designet kan gjentas
  let code = '';
  try { code = await currentCode(); } catch (err) { console.warn(err); }
  if (code) sections.push({ title: 'Innstillingskode', text: 'Kopier koden og lim den inn under «Lagrede oppsett» > «Bruk koden» for å lage samme design igjen. Mellomrom og linjeskift i koden gjør ingenting.', lines: chunkCode(code, 64) });
  const trRows = (rows) => rows.map(([a, b]) => [tr(a), tr(b)]);
  const num = (n) => n.toLocaleString(LANG_LOCALES[getLang()]);
  sections.push({
    title: 'Plott',
    rows: trRows([
      ['Generator', gen.meta.name],
      ['Seed', String(g.seed)],
      ['Papir', `${g.paperFormat === 'custom' ? 'Eget format' : g.paperFormat} ${g.orientation === 'landscape' ? 'liggende' : 'stående'} (${result.paper.widthMm} × ${result.paper.heightMm} mm)`],
      ['Tegneområde', `${result.paper.boundsMm.w.toFixed(1)} × ${result.paper.boundsMm.h.toFixed(1)} mm`],
      ['Linjer / penneløft', `${num(t.polylines)} / ${num(t.penLifts)}`],
      ['Tegnelengde', `${(t.drawMm / 1000).toFixed(1)} m (luft ${(t.travelMm / 1000).toFixed(1)} m)`],
      ['Estimert plottetid', `${formatDuration(t.seconds)} ved ${g.plotSpeedMmPerSec} mm/s`],
      ...result.layers.map((l) => [`Lag ${l.layerIndex + 1}`, `${l.name || 'Lag ' + (l.layerIndex + 1)} · ${l.polylines.length} linjer`]),
      ['SVG-fil', filename('svg')],
    ]),
  });
  let image = null;
  if (stackUsesImage() && currentImage) {
    const d = describeImage(currentImage);
    image = { jpeg: dataUrlToBytes(currentImage.thumbnail), width: currentImage.width, height: currentImage.height };
    sections.push({
      title: 'Originalbilde',
      image: true,
      text: d.summary,
      rows: trRows([
        ['Fil', currentImage.name === 'demo' ? 'Demobilde' : currentImage.name],
        ['Gj.snitt lysstyrke', `${Math.round(d.meanBrightness * 100)} %`],
        ['Kontrast (std.avvik)', d.contrast.toFixed(2)],
        ['Mørke partier', `${Math.round(d.darkShare * 100)} % av bildet`],
        ['Lyse partier', `${Math.round(d.lightShare * 100)} % av bildet`],
      ]),
    });
    sections.push({ title: 'Bilde & forbehandling', rows: paramRows(IMAGE_SECTION.params, g) });
  }
  if (state.stack.length > 1) {
    syncActiveLayer();
    state.stack.forEach((e, i) => {
      const sg = getGenerator(e.generatorId);
      const off = e.enabled === false ? ' (skjult)' : '';
      sections.push({ title: `Stabel-lag ${i + 1}${off}: ${sg.meta.name}`, rows: paramRows(sg.meta.params, { ...defaultParams(sg), ...e.params }) });
    });
  } else {
    sections.push({ title: `Parametere: ${gen.meta.name}`, rows: paramRows(gen.meta.params, currentParams()) });
  }
  for (const sec of GLOBAL_SECTIONS) sections.push({ title: sec.title, rows: paramRows(sec.params, g) });

  // Hele PDF-en skrives på språket som er valgt i generatoren
  for (const sec of sections) {
    sec.title = tr(sec.title);
    if (sec.text) sec.text = tr(sec.text);
  }
  const bytes = exportPDF({
    layers: exportLayers(),
    paper: result.paper,
    penWidthMm: g.penWidthMm,
    title: `${tr(gen.meta.name)} – seed ${g.seed}`,
    subtitle: `${tr('Laget med Urtica OpenPlot.')} ${tr('Side 2 er vektortegningen.')} ${new Date().toLocaleString(LANG_LOCALES[getLang()])}`,
    sections,
    image,
    coverLabel: tr('PDF med innstillinger'),
    tr,
  });
  save(filename('pdf'), new Blob([bytes], { type: 'application/pdf' }), 'application/pdf');
}

// ---------------------------------------------------------------- lagrede oppsett
// Tilbakemelding: e-post med algoritmens navn og brukerens egen overskrift (adressen står i feedback.config.js)
function bindFeedback() {
  const st = (msg) => { const el = document.getElementById('fb-status'); if (el) el.textContent = msg; };
  document.getElementById('btn-fb-shot')?.addEventListener('click', () => {
    downloadPNG();
    st('Bildet er lastet ned. Legg det ved e-posten.');
  });
  document.getElementById('btn-fb-mail')?.addEventListener('click', async () => {
    const gen = currentGenerator();
    const own = document.getElementById('fb-title').value.trim();
    const subject = `${gen.meta.name}${own ? ' – ' + own : ''}`;
    let code = '';
    try { code = await currentCode(); } catch { /* uten kode */ }
    const body = [document.getElementById('fb-text').value.trim(), '', '---', `Algoritme: ${gen.meta.name}`, `Seed: ${state.globals.seed}`, code ? `Innstillingskode: ${code}` : '', `Nettleser: ${navigator.userAgent}`].filter((x) => x !== '').join('\n');
    location.href = `mailto:${FEEDBACK_EMAIL || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    st('E-postprogrammet åpnes. Husk å legge ved bildet.');
  });
}

function bindShareControls() {
  const input = document.getElementById('code-input');
  const status = (msg) => presetStatus(msg);
  document.getElementById('btn-code-apply')?.addEventListener('click', async () => {
    if (!input.value.trim()) return status('Lim inn en kode først.');
    try {
      await applyCode(input.value);
      status('Koden er brukt.');
    } catch (err) {
      status(`Koden virket ikke: ${err.message}`);
    }
  });
  const copy = async (text, okMsg) => {
    try {
      await navigator.clipboard.writeText(text);
      status(okMsg);
    } catch {
      input.value = text;
      input.select();
      status('Kunne ikke kopiere automatisk. Teksten står i feltet: kopier den selv.');
    }
  };
  document.getElementById('btn-code-copy')?.addEventListener('click', async () => copy(await currentCode(), 'Innstillingskoden er kopiert.'));
  document.getElementById('btn-share-link')?.addEventListener('click', async () => {
    const link = await currentShareLink();
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'Penplotter-design', url: link });
        return status('Lenken er delt.');
      } catch { /* avbrutt: kopier i stedet */ }
    }
    copy(link, 'Lenken er kopiert. Den åpner generatoren med de samme innstillingene.');
  });
  document.getElementById('btn-share-qr')?.addEventListener('click', async () => {
    const link = await currentShareLink();
    const c = qrCanvas(link);
    if (!c) return status('Innstillingene er for mange til én QR-kode. Bruk lenken eller «Eksporter som fil».');
    const img = document.getElementById('qr-preview');
    img.src = c.toDataURL('image/png');
    img.hidden = false;
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    save(filename('png').replace(/\.png$/, '_qr.png'), blob, 'image/png');
    status('QR-koden er lastet ned. Den åpner generatoren med de samme innstillingene.');
  });
}

/** Lenke med #k=…: bruk innstillingene i lenken når siden åpnes. */
async function applyCodeFromLink() {
  const m = /[#&]k=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!m) return;
  try {
    await applyCode(m[1]);
    presetStatus('Innstillingene fra lenken er brukt.');
  } catch (err) {
    console.warn(err);
  }
  window.history.replaceState?.(null, '', location.href.split('#')[0]);
}

function presetStatus(msg) {
  document.getElementById('preset-status').textContent = msg;
}

function refreshPresetList(selected = '') {
  const sel = document.getElementById('preset-select');
  sel.innerHTML = '<option value="">Velg oppsett …</option>';
  for (const name of listPresets()) {
    const o = document.createElement('option');
    o.value = name;
    o.textContent = name;
    o.className = 'no-i18n';
    sel.append(o);
  }
  sel.value = selected;
  renderPresetGallery();
}

/** Galleri: små forhåndsbilder av de lagrede oppsettene. Trykk for å bruke. */
function renderPresetGallery() {
  const box = document.getElementById('preset-gallery');
  if (!box) return;
  box.innerHTML = '';
  const names = listPresets();
  box.hidden = !names.length;
  for (const name of names) {
    const p = getPreset(name);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gallery-item';
    b.title = name;
    if (p?.thumb) {
      const img = document.createElement('img');
      img.src = p.thumb;
      img.alt = name;
      b.append(img);
    } else {
      const ph = document.createElement('span');
      ph.className = 'gallery-empty';
      ph.textContent = getGenerator(p?.generatorId).meta.name;
      b.append(ph);
    }
    const cap = document.createElement('span');
    cap.className = 'gallery-name no-i18n';
    cap.textContent = name;
    b.append(cap);
    b.addEventListener('click', () => {
      if (!p) return;
      document.getElementById('preset-select').value = name;
      applyPreset(p);
      presetStatus(`Bruker «${name}».`);
    });
    box.append(b);
  }
}

/** Tegner lagene på et lerret: px per mm, ekte pennetykkelse, valgfri bakgrunn (null = gjennomsiktig). */
function renderLayersCanvas(layers, paper, pxPerMm, background, penWidthMm) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(paper.widthMm * pxPerMm));
  c.height = Math.max(1, Math.round(paper.heightMm * pxPerMm));
  const ctx = c.getContext('2d');
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.scale(pxPerMm, pxPerMm);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(penWidthMm, 0.6 / pxPerMm);
  for (const l of layers) {
    ctx.strokeStyle = l.color || '#111111';
    ctx.beginPath();
    for (const pl of l.polylines) {
      if (pl.length < 2) continue;
      ctx.moveTo(pl[0][0], pl[0][1]);
      for (let i = 1; i < pl.length; i++) ctx.lineTo(pl[i][0], pl[i][1]);
    }
    ctx.stroke();
  }
  return c;
}

/** Lite forhåndsbilde (JPEG data-URL) av tegningen, til galleriet. */
function thumbnailDataUrl(maxPx = 140) {
  if (!result?.paper) return null;
  const paper = result.paper;
  const k = maxPx / Math.max(paper.widthMm, paper.heightMm);
  try {
    const layers = result.layers.filter((l) => !l.screenOnly).map((l) => ({ ...l, color: layerColor(l.layerIndex) }));
    return renderLayersCanvas(layers, paper, k, paperHex(), Math.max(0.3, Number(state.globals.penWidthMm) || 0.4)).toDataURL('image/jpeg', 0.75);
  } catch {
    return null;
  }
}

const genDefaults = (id) => defaultParams(getGenerator(id));

/** Innstillingskoden for det som vises nå (bare det som er endret fra standard). */
async function currentCode() {
  const preset = currentPreset();
  // Hvor langt avspillingen er kommet, hører ikke til designet (og ga ny QR-kode for hvert steg)
  preset.globals = { ...preset.globals, playbackProgress: defaultGlobals().playbackProgress };
  return encodeCode(compactPreset(preset, genDefaults, defaultGlobals()));
}

/** Lenke som åpner generatoren med de samme innstillingene. */
async function currentShareLink() {
  // Lenken skal virke for andre: den offentlige adressen, med mindre siden allerede åpnes derfra
  const here = location.href.split('#')[0];
  const base = PUBLIC_URL && !here.startsWith(PUBLIC_URL) && !/^https?:\/\/(localhost|127\.)/.test(here) ? PUBLIC_URL : here;
  return `${base}#k=${(await currentCode()).slice(5)}`;
}

/** Bruker en innstillingskode (fra PDF, lenke eller QR-kode). */
async function applyCode(text) {
  const c = await decodeCode(text);
  if (getGenerator(c.g).meta.id !== c.g) throw new Error(`Ukjent algoritme: ${c.g}`);
  const keep = document.getElementById('preset-keep-seed');
  const was = keep?.checked;
  if (keep) keep.checked = false;
  applyPreset(expandPreset(c, genDefaults, defaultGlobals()));
  if (keep) keep.checked = was;
}

/** QR-kode som PNG (med hvit kant rundt), eller null hvis lenken er for lang. */
function qrCanvas(text, px = 8) {
  let qr;
  try {
    qr = qrcode(0, 'M');
    qr.addData(text, 'Byte');
    qr.make();
  } catch {
    return null;
  }
  const n = qr.getModuleCount();
  const pad = 4;
  const c = document.createElement('canvas');
  c.width = c.height = (n + pad * 2) * px;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#000000';
  for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (qr.isDark(r, q)) ctx.fillRect((q + pad) * px, (r + pad) * px, px, px);
  return c;
}

function currentPreset() {
  syncActiveLayer();
  return makePreset({ generatorId: state.generatorId, params: currentParams(), globals: state.globals, stack: state.stack });
}

// ---------------------------------------------------------------- angre / gjør om / nullstill alt
// Hver endring tas vare på (samlet når man drar i en glidebryter), så man kan gå tilbake når man
// har forvillet seg ut i en retning man ikke ville. «Nullstill alt» kan også angres.
const history = { past: [], future: [], last: null, timer: null, restoring: false };
const snapState = () =>
  JSON.stringify({ generatorId: state.generatorId, paramsByGenerator: state.paramsByGenerator, globals: state.globals, stack: state.stack, activeLayer: state.activeLayer });

function recordHistory() {
  if (history.restoring) return;
  clearTimeout(history.timer);
  history.timer = setTimeout(() => {
    const snap = snapState();
    if (snap === history.last) return;
    if (history.last) {
      history.past.push(history.last);
      if (history.past.length > 80) history.past.shift();
      history.future.length = 0;
    }
    history.last = snap;
    updateHistoryButtons();
  }, 450);
}

function restoreSnapshot(snap) {
  const s = JSON.parse(snap);
  history.restoring = true;
  state.generatorId = s.generatorId;
  state.paramsByGenerator = s.paramsByGenerator;
  state.globals = s.globals;
  state.stack = s.stack;
  state.activeLayer = s.activeLayer;
  history.last = snap;
  refreshAllFromState();
  history.restoring = false;
  updateHistoryButtons();
}

function undoHistory() {
  clearTimeout(history.timer);
  const now = snapState();
  if (history.last !== now) {
    // En endring som ikke er tatt vare på ennå: ta den med, så «gjør om» kan hente den tilbake
    if (history.last) history.past.push(history.last);
    history.last = now;
  }
  const prev = history.past.pop();
  if (!prev) return;
  history.future.push(now);
  restoreSnapshot(prev);
}

function redoHistory() {
  const next = history.future.pop();
  if (!next) return;
  history.past.push(snapState());
  restoreSnapshot(next);
}

// ---------------------------------------------------------------- sammenlign to varianter
// Første trykk lagrer varianten som A. Etter en endring viser neste trykk A og B side om side.
const compareState = { a: null, urls: [] };
function compareCapture() {
  const layers = exportLayers();
  const svg = exportSVG({ layers, paper: result.paper, penWidthMm: state.globals.penWidthMm, meta: null, background: PAPER_BACKGROUNDS[state.globals.paperBackground] || '#ffffff' });
  const t = result.stats?.total || {};
  return { snap: snapState(), svg, stats: `${t.polylines ?? 0} linjer · ${((t.drawMm ?? 0) / 1000).toFixed(1)} m · ${Math.max(1, Math.round((t.seconds ?? 0) / 60))} min` };
}
function updateCompareButton() {
  const b = document.getElementById('btn-compare');
  if (!b) return;
  b.classList.toggle('on', !!compareState.a);
  b.textContent = compareState.a ? '⇄ Sammenlign med A' : '⇄ Sammenlign';
}
function closeCompare() {
  document.getElementById('compare-modal').hidden = true;
  for (const u of compareState.urls) URL.revokeObjectURL(u);
  compareState.urls = [];
}
function openCompare(b) {
  const show = (img, statsEl, v) => {
    const url = URL.createObjectURL(new Blob([v.svg], { type: 'image/svg+xml' }));
    compareState.urls.push(url);
    document.getElementById(img).src = url;
    document.getElementById(statsEl).textContent = v.stats;
  };
  show('compare-img-a', 'compare-stats-a', compareState.a);
  show('compare-img-b', 'compare-stats-b', b);
  compareState.b = b;
  document.getElementById('compare-modal').hidden = false;
}
function setupCompare() {
  const btn = document.getElementById('btn-compare');
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (!result) return;
    const now = compareCapture();
    if (!compareState.a || compareState.a.snap === now.snap) {
      compareState.a = now;
      updateCompareButton();
      btn.title = 'Variant A er lagret. Endre noe, og trykk igjen for å se A og B side om side.';
      return;
    }
    openCompare(now);
  });
  document.getElementById('btn-compare-close').addEventListener('click', closeCompare);
  document.getElementById('compare-modal').addEventListener('click', (e) => {
    if (e.target.id === 'compare-modal') closeCompare();
  });
  document.getElementById('btn-compare-keep-b').addEventListener('click', closeCompare);
  document.getElementById('btn-compare-use-a').addEventListener('click', () => {
    const a = compareState.a;
    closeCompare();
    // Kan angres: varianten som var (B) legges i angre-historikken
    clearTimeout(history.timer);
    history.past.push(snapState());
    history.future.length = 0;
    restoreSnapshot(a.snap);
  });
  document.getElementById('btn-compare-new-a').addEventListener('click', () => {
    compareState.a = compareState.b;
    closeCompare();
    updateCompareButton();
  });
  document.getElementById('btn-compare-forget').addEventListener('click', () => {
    compareState.a = null;
    closeCompare();
    updateCompareButton();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.getElementById('compare-modal').hidden) closeCompare();
  });
}

function updateHistoryButtons() {
  const u = document.getElementById('btn-undo');
  const r = document.getElementById('btn-redo');
  if (u) u.disabled = !history.past.length && history.last === snapState();
  if (r) r.disabled = !history.future.length;
}

/** Bygger hele panelet på nytt fra tilstanden (etter angre, nullstill eller innlasting). */
function refreshAllFromState() {
  document.getElementById('generator-select').value = state.generatorId;
  document.getElementById('seed-input').value = state.globals.seed;
  buildGeneratorPanel();
  renderStack();
  for (const [key, ctrl] of globalControls) ctrl._set?.(state.globals[key]);
  refreshGlobalRelevance();
  updateImagePanelVisibility();
  deriveResult();
  applyPenColors();
  scheduleRecompute();
  saveState();
}

let resetArmed = null;
function resetAll(btn) {
  if (!resetArmed) {
    btn.textContent = 'Trykk igjen';
    btn.classList.add('armed');
    resetArmed = setTimeout(() => {
      resetArmed = null;
      btn.textContent = '⟲ Nullstill';
      btn.classList.remove('armed');
    }, 3500);
    return;
  }
  clearTimeout(resetArmed);
  resetArmed = null;
  btn.textContent = '⟲ Nullstill';
  btn.classList.remove('armed');
  if (history.last !== snapState()) recordNow();
  const keepGen = state.generatorId;
  for (const g of GENERATORS) state.paramsByGenerator[g.meta.id] = defaultParams(g);
  state.globals = { ...defaultGlobals(), seed: state.globals.seed };
  state.generatorId = keepGen;
  state.stack = [{ generatorId: keepGen, params: { ...state.paramsByGenerator[keepGen] }, enabled: true }];
  state.activeLayer = 0;
  state.locks = {};
  state.userSet = {};
  refreshAllFromState();
}

function recordNow() {
  clearTimeout(history.timer);
  const snap = snapState();
  if (history.last && history.last !== snap) history.past.push(history.last);
  history.last = snap;
  history.future.length = 0;
}

function bindHistoryControls() {
  document.getElementById('btn-undo').addEventListener('click', undoHistory);
  document.getElementById('btn-redo').addEventListener('click', redoHistory);
  const reset = document.getElementById('btn-reset-all');
  reset.addEventListener('click', () => resetAll(reset));
  history.last = snapState();
  updateHistoryButtons();
  window.addEventListener('keydown', (e) => {
    const el = e.target instanceof Element ? e.target : null;
    if (el && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && el.type !== 'range' && el.type !== 'checkbox'))) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redoHistory();
      else undoHistory();
    }
  });
}

/** Oppsett laget før en algoritme fikk nye innstillinger, tolkes slik de var. */
const upgradeParams = (gen, params) => (gen.upgradeParams && params ? gen.upgradeParams(params) : params);

function applyPreset(preset, opts = {}) {
  const gen = getGenerator(preset.generatorId);
  if (gen.meta.id !== preset.generatorId) {
    presetStatus(`Ukjent generator: ${preset.generatorId}`);
    return;
  }
  const keepSeed = opts.keepSeed ?? document.getElementById('preset-keep-seed').checked;
  const seed = state.globals.seed;
  const designName = state.globals.designName;
  state.generatorId = gen.meta.id;
  const own = defaultParams(gen);
  state.paramsByGenerator[gen.meta.id] = { ...own, ...safeColors(upgradeParams(gen, preset.params), own) };
  state.globals = { ...state.globals, ...safeColors(preset.globals, defaultGlobals()) };
  const stack = (preset.stack || []).filter((e) => getGenerator(e.generatorId).meta.id === e.generatorId);
  if (stack.length > 1) {
    state.stack = stack.map((e) => ({ generatorId: e.generatorId, params: safeColors(upgradeParams(getGenerator(e.generatorId), e.params), defaultParams(getGenerator(e.generatorId))), enabled: e.enabled !== false, shapeArea: e.shapeArea, color: isHexColor(e.color) ? e.color : undefined }));
    state.activeLayer = 0;
    const g0 = getGenerator(state.stack[0].generatorId);
    state.generatorId = g0.meta.id;
    state.paramsByGenerator[g0.meta.id] = { ...defaultParams(g0), ...state.stack[0].params };
  } else {
    state.stack = [{ generatorId: gen.meta.id, params: { ...state.paramsByGenerator[gen.meta.id] }, enabled: true }];
    state.activeLayer = 0;
  }
  knownPlacesInState(state);
  // Oppsett fra da knuten hadde sitt eget fyll: fyllet flyttes til «Fyll og skravering»
  Object.assign(state.globals, moveKnotFill([
    ...state.stack.filter((e) => e.generatorId === 'celticKnot').map((e) => e.params),
    state.generatorId === 'celticKnot' ? state.paramsByGenerator.celticKnot : null,
  ], state.globals));
  if (keepSeed || !preset.globals?.seed) state.globals.seed = seed;
  // Designnavnet følger det du arbeider med, ikke oppsettet som hentes
  if (opts.keepName || !preset.globals?.designName) state.globals.designName = designName;
  const dn = document.getElementById('design-name');
  if (dn) dn.value = state.globals.designName || '';
  // Oppdater hele panelet
  document.getElementById('generator-select').value = state.generatorId;
  document.getElementById('seed-input').value = state.globals.seed;
  buildGeneratorPanel();
  renderStack();
  for (const [key, ctrl] of globalControls) ctrl._set?.(state.globals[key]);
  updateImagePanelVisibility();
  scheduleRecompute();
}

function bindPresetControls() {
  refreshPresetList();
  bindShareControls();
  const sel = document.getElementById('preset-select');
  const nameInput = document.getElementById('preset-name');
  // Enter i navnefeltet lagrer oppsettet
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      document.getElementById('btn-preset-save').click();
    }
  });
  document.getElementById('btn-preset-save').addEventListener('click', () => {
    const name = nameInput.value.trim() || nameInput.placeholder.replace(/^Forslag: /, '').trim() || sel.value;
    if (!name) {
      presetStatus('Skriv inn et navn først.');
      nameInput.focus();
      return;
    }
    if (savePreset(name, { ...currentPreset(), thumb: thumbnailDataUrl(140) })) {
      refreshPresetList(name);
      nameInput.value = '';
      refreshPresetNameSuggestion();
      presetStatus(`Lagret «${name}».`);
    } else presetStatus('Kunne ikke lagre i nettleseren. Bruk «Eksporter som fil».');
  });
  document.getElementById('btn-preset-load').addEventListener('click', () => {
    const p = sel.value && getPreset(sel.value);
    if (!p) return presetStatus('Velg et oppsett i listen.');
    applyPreset(p);
    presetStatus(`Bruker «${sel.value}».`);
  });
  sel.addEventListener('change', () => {
    if (sel.value) nameInput.placeholder = `Lagre over «${sel.value}», eller nytt navn`;
  });
  document.getElementById('btn-preset-delete').addEventListener('click', () => {
    if (!sel.value) return presetStatus('Velg et oppsett å slette.');
    const name = sel.value;
    deletePreset(name);
    refreshPresetList();
    presetStatus(`Slettet «${name}».`);
  });
  document.getElementById('btn-preset-export').addEventListener('click', () => {
    const name = sel.value || nameInput.value.trim() || `${state.generatorId}-oppsett`;
    const data = JSON.stringify({ ...currentPreset(), name }, null, 2);
    saveFile(`${name.replace(/[^\w\-æøåÆØÅ ]+/g, '_')}.json`, new Blob([data], { type: 'application/json' }), 'application/json');
  });
  const imp = document.getElementById('preset-import');
  imp.addEventListener('change', async () => {
    const file = imp.files[0];
    imp.value = '';
    if (!file) return;
    try {
      const preset = parsePresetText(await file.text());
      const name = preset.name || file.name.replace(/\.[^.]+$/, '');
      savePreset(name, preset);
      refreshPresetList(name);
      applyPreset(preset);
      presetStatus(`Importerte og bruker «${name}».`);
    } catch (err) {
      presetStatus(`Kunne ikke importere: ${err.message}`);
    }
  });
}

// ---------------------------------------------------------------- profil for penn og papir
// Profilen samler papir og penn. Tegningen sjekkes mot profilen etter hver beregning, og
// forslagene vises med to knapper hver gang: «Bruk forslagene» eller «Bare råd».
const profileUi = { dismissed: '', timer: null, last: null };

function profileStatus(msg) {
  const el = document.getElementById('profile-status');
  if (el) el.textContent = msg;
}

function refreshProfileList(selected = '') {
  const sel = document.getElementById('profile-select');
  if (!sel) return;
  sel.innerHTML = '';
  const ph = document.createElement('option');
  ph.value = '';
  ph.textContent = 'Velg profil …';
  sel.append(ph);
  for (const p of listProfiles()) {
    const o = document.createElement('option');
    o.value = p.name;
    o.textContent = p.builtin ? `${p.name} (ferdig)` : p.name;
    sel.append(o);
  }
  sel.value = selected;
}

function applyProfile(profile) {
  const defs = defaultGlobals();
  const before = state.globals.paperFormat;
  for (const k of PROFILE_KEYS) {
    const v = k in profile.values ? profile.values[k] : defs[k];
    if (v !== undefined) setGlobal(k, v);
  }
  if (state.globals.paperFormat !== before) {
    // Standardmarg for det nye formatet
    const m = defaultMargin(state.globals.paperFormat);
    for (const k of MARGIN_KEYS) setGlobal(k, m);
  }
  updateLegend();
  profileUi.dismissed = '';
  recordNow();
  saveState();
  scheduleRecompute();
}

function buildProfileSection() {
  const det = document.createElement('details');
  det.className = 'group';
  det.id = 'profile-section';
  const sum = document.createElement('summary');
  sum.textContent = 'Profil for penn og papir';
  det.append(sum);
  const intro = document.createElement('p');
  intro.className = 'muted';
  intro.textContent = 'En profil husker papir (format, type, farge) og penn (type og tykkelse). Tegningen sjekkes mot profilen, og du velger hver gang om forslagene bare er råd eller skal brukes.';
  det.append(explainBox(intro));
  const row1 = document.createElement('div');
  row1.className = 'preset-row';
  const sel = document.createElement('select');
  sel.id = 'profile-select';
  sel.setAttribute('aria-label', 'Profil for penn og papir');
  const use = document.createElement('button');
  use.type = 'button';
  use.textContent = 'Bruk';
  const del = document.createElement('button');
  del.type = 'button';
  del.textContent = 'Slett';
  del.title = 'Slett valgt profil';
  row1.append(sel, use, del);
  const row2 = document.createElement('div');
  row2.className = 'preset-row two';
  const name = document.createElement('input');
  name.type = 'text';
  name.id = 'profile-name';
  name.placeholder = 'Navn på profil';
  name.setAttribute('aria-label', 'Navn på profil');
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.textContent = 'Lagre';
  saveBtn.title = 'Lagre papir og penn slik de er innstilt nå';
  row2.append(name, saveBtn);
  const row3 = document.createElement('div');
  row3.className = 'preset-row files';
  const down = document.createElement('button');
  down.type = 'button';
  down.className = 'link';
  down.textContent = 'Last ned profil';
  const upLabel = document.createElement('label');
  upLabel.className = 'link';
  upLabel.textContent = 'Last opp profil (.json)';
  const up = document.createElement('input');
  up.type = 'file';
  up.accept = '.json,application/json';
  up.hidden = true;
  upLabel.append(up);
  row3.append(down, upLabel);
  const status = document.createElement('p');
  status.id = 'profile-status';
  status.className = 'muted status';
  const auto = document.createElement('label');
  auto.className = 'field checkbox';
  const autoBox = document.createElement('input');
  autoBox.type = 'checkbox';
  autoBox.id = 'profile-auto';
  autoBox.checked = state.globals.profileCheck !== false;
  const autoText = document.createElement('span');
  autoText.textContent = 'Sjekk tegningen mot penn og papir etter hver endring';
  auto.append(autoBox, autoText);
  const check = document.createElement('div');
  check.id = 'profile-check';
  check.className = 'profile-check';
  det.append(row1, row2, row3, status, auto, check);

  use.addEventListener('click', () => {
    const p = sel.value && getProfile(sel.value);
    if (!p) return profileStatus('Velg en profil i listen.');
    applyProfile(p);
    profileStatus(`Bruker «${p.name}».`);
  });
  del.addEventListener('click', () => {
    const p = sel.value && getProfile(sel.value);
    if (!p) return profileStatus('Velg en profil å slette.');
    if (p.builtin) return profileStatus('Ferdige profiler kan ikke slettes.');
    deleteProfile(p.name);
    refreshProfileList();
    profileStatus(`Slettet «${p.name}».`);
  });
  saveBtn.addEventListener('click', () => {
    const n = name.value.trim() || (sel.value && !getProfile(sel.value)?.builtin ? sel.value : '');
    if (!n) {
      profileStatus('Skriv inn et navn først.');
      name.focus();
      return;
    }
    if (saveProfile(makeProfile(n, state.globals))) {
      refreshProfileList(n);
      name.value = '';
      profileStatus(`Lagret «${n}».`);
    } else profileStatus('Kunne ikke lagre i nettleseren. Bruk «Last ned profil».');
  });
  down.addEventListener('click', () => {
    const chosen = sel.value && getProfile(sel.value);
    const p = chosen || makeProfile(name.value.trim() || 'Min profil', state.globals);
    const data = JSON.stringify({ type: 'penplotter-profile', version: 1, name: p.name, values: p.values }, null, 2);
    saveFile(`profil-${p.name.replace(/[^\w\-æøåÆØÅ ]+/g, '_')}.json`, new Blob([data], { type: 'application/json' }), 'application/json');
  });
  up.addEventListener('change', async () => {
    const file = up.files[0];
    up.value = '';
    if (!file) return;
    try {
      const p = parseProfileText(await file.text());
      saveProfile(p);
      refreshProfileList(p.name);
      applyProfile(p);
      profileStatus(`Lastet opp og bruker «${p.name}».`);
    } catch (err) {
      profileStatus(`Kunne ikke laste opp: ${err.message}`);
    }
  });
  autoBox.addEventListener('change', () => {
    state.globals.profileCheck = autoBox.checked;
    saveState();
    if (autoBox.checked) runProfileCheck();
    else renderProfileCheck(null);
  });
  det.addEventListener('toggle', () => {
    if (det.open) runProfileCheck();
  });
  queueMicrotask(() => refreshProfileList());
  return det;
}

function scheduleProfileCheck() {
  clearTimeout(profileUi.timer);
  if (state.globals.profileCheck === false) return;
  profileUi.timer = setTimeout(runProfileCheck, 60);
}

function runProfileCheck() {
  if (!result || state.globals.profileCheck === false) return renderProfileCheck(null);
  const gen = currentGenerator();
  const a = analyzeDrawing(result.layers, result.paper, state.globals.penWidthMm);
  const ev = evaluateProfile(a, state.globals, gen, currentParams(), result.stats?.total?.seconds || 0);
  renderProfileCheck(ev);
}

function renderProfileCheck(ev) {
  const box = document.getElementById('profile-check');
  if (!box) return;
  box.innerHTML = '';
  profileUi.last = ev;
  if (!ev) return;
  const badge = document.createElement('p');
  badge.className = `profile-badge ${ev.level}`;
  badge.textContent = ev.level === 'good' ? '✓ Passer godt' : ev.level === 'ok' ? '◐ OK' : '⚠ Advarsel';
  box.append(badge);
  const ul = document.createElement('ul');
  ul.className = 'profile-items';
  for (const it of ev.items) {
    const li = document.createElement('li');
    li.className = it.level;
    li.textContent = it.text;
    ul.append(li);
  }
  box.append(ul);
  if (!ev.suggestions.length) return;
  const sig = JSON.stringify(ev.suggestions);
  const head = document.createElement('p');
  head.className = 'profile-sugg-head';
  head.textContent = 'Forslag:';
  box.append(head);
  const sl = document.createElement('ul');
  sl.className = 'profile-suggestions';
  const fmt = (v) => (typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v));
  for (const sg of ev.suggestions) {
    const li = document.createElement('li');
    const lab = document.createElement('span');
    lab.textContent = sg.label;
    const val = document.createElement('span');
    val.className = 'no-i18n';
    val.textContent = `: ${fmt(sg.from)} → ${fmt(sg.to)}`;
    li.append(lab, val);
    sl.append(li);
  }
  box.append(sl);
  if (profileUi.dismissed === sig) {
    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = 'Forslagene vises bare som råd.';
    box.append(note);
    return;
  }
  const ask = document.createElement('p');
  ask.className = 'muted';
  ask.textContent = 'Skal forslagene brukes, eller bare være råd?';
  const row = document.createElement('div');
  row.className = 'preset-row two';
  const apply = document.createElement('button');
  apply.type = 'button';
  apply.className = 'primary';
  apply.textContent = 'Bruk forslagene';
  const advice = document.createElement('button');
  advice.type = 'button';
  advice.textContent = 'Bare råd';
  row.append(apply, advice);
  box.append(ask, row);
  apply.addEventListener('click', () => {
    const params = currentParams();
    let genChanged = false;
    for (const sg of ev.suggestions) {
      if (sg.scope === 'gen') {
        params[sg.key] = sg.to;
        genChanged = true;
      } else setGlobal(sg.key, sg.to);
    }
    if (genChanged) buildGeneratorPanel();
    recordNow();
    saveState();
    profileStatus('Forslagene er brukt. Trykk Angre for å gå tilbake.');
    scheduleRecompute();
  });
  advice.addEventListener('click', () => {
    profileUi.dismissed = sig;
    renderProfileCheck(ev);
  });
}

function downloadPNG() {
  const g = state.globals;
  if ((g.pngMode || 'sheet') === 'sheet' && result?.paper) {
    // Hele arket i valgt oppløsning med ekte pennetykkelse, eventuelt gjennomsiktig
    const dpi = Math.max(72, Math.min(600, Number(g.pngDpi) || 300));
    let pxPerMm = dpi / 25.4;
    const maxSide = 12000;
    const big = Math.max(result.paper.widthMm, result.paper.heightMm) * pxPerMm;
    if (big > maxSide) pxPerMm *= maxSide / big;
    // Lag som er skjult i oversikten (bare på skjermen, filen får alle lag)
    const layers = exportLayers()
      .filter((l) => !hiddenLayers.has(l.layerIndex))
      .map((l) => ({ ...l, color: g.monochromePreview ? (isDarkPaper() ? '#ffffff' : '#111111') : l.color }));
    const canvas = renderLayersCanvas(layers, result.paper, pxPerMm, g.pngTransparent ? null : paperHex(), Number(g.penWidthMm) || 0.4);
    return canvasToPng(canvas, pxPerMm * 25.4).then((blob) => blob && save(filename('png'), blob, 'image/png'));
  }
  if (!p5inst) return;
  const canvas = p5inst.canvas || document.querySelector('#canvas-holder canvas');
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob && save(filename('png'), blob, 'image/png')), 'image/png'));
}

// Gjør nyttige funksjoner tilgjengelige for testing i konsollen
window.penplotter = {
  checkForUpdate: () => { lastUpdateCheck = 0; return checkForUpdate(); },
  get result() {
    return result;
  },
  state,
  buildSVG: () =>
    result && exportSVG({ layers: exportLayers(), paper: result.paper, penWidthMm: state.globals.penWidthMm, meta: exportMeta(), background: exportBackground(), nodeType: state.globals.svgNodeType }),
  setSeed,
  client,
  cancel: cancelCompute,
  /** mm på arket → punkt i tegneflaten (for tester og hjelpeverktøy) */
  mmToScreen: (x, y) => {
    const { s, ox, oy } = viewTransform();
    return [ox + x * s, oy + y * s];
  },
};

// ---------------------------------------------------------------- p5-forhåndsvisning
function createSketch(holder) {
  return new p5((p) => {
    p.setup = () => {
      p.pixelDensity(window.devicePixelRatio || 1);
      p.createCanvas(holder.clientWidth, holder.clientHeight);
      p.noLoop();
    };

    p.windowResized = () => {
      p.resizeCanvas(holder.clientWidth, holder.clientHeight);
      p.redraw();
    };

    p.draw = () => {
      p.clear();
      if (!result) return;
      const { paper, layers } = result;
      const g = state.globals;
      const { s, ox, oy } = viewTransform();
      const ctx = p.drawingContext;

      p.push();
      p.translate(ox, oy);
      p.scale(s); // fra her: 1 enhet = 1 mm

      // Ark med skygge
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 4;
      p.noStroke();
      p.fill(PAPER_BACKGROUNDS[g.paperBackground] || '#ffffff');
      p.rect(0, 0, paper.widthMm, paper.heightMm);
      ctx.restore();

      // Bilde-underlag (kun skjerm): ligger nøyaktig der bildemotoren sampler
      if ((g.showImageUnderlay || imageToolActive()) && imageCanvas && stackUsesImage()) {
        const b = paper.boundsMm;
        const cr = cropRect(imageCanvas.width, imageCanvas.height, g);
        const pl = woodReading()?.place ?? computePlacement(cr.w, cr.h, b, g);
        ctx.save();
        ctx.beginPath();
        ctx.rect(b.x, b.y, b.w, b.h);
        ctx.clip();
        ctx.globalAlpha = imageToolActive() ? 0.5 : 0.3;
        if (pl.flip) {
          ctx.translate(pl.x + pl.w, pl.y);
          ctx.scale(-1, 1);
        } else {
          ctx.translate(pl.x, pl.y);
        }
        ctx.drawImage(imageCanvas, cr.x, cr.y, cr.w, cr.h, 0, 0, pl.w, pl.h);
        // Visket område: rødt mens viskelæret er i bruk, ellers papirfarget (som resultatet)
        if (eraser.mask && eraser.mask.count > 0) {
          ctx.globalAlpha = tool === 'erase' || tool === 'restore' ? 0.55 : 1;
          ctx.drawImage(tool === 'erase' || tool === 'restore' ? eraser.canvas : eraser.paperCanvas(g), cr.x, cr.y, cr.w, cr.h, 0, 0, pl.w, pl.h);
        }
        // Penselen: blått = forsterket, gult = dempet (bare mens penselen er valgt)
        if (toneTool() && tone.mask && tone.mask.count > 0) {
          ctx.globalAlpha = 0.85;
          const m = tone.mask;
          ctx.drawImage(toneOverlay(), cr.x * m.sx, cr.y * m.sy, cr.w * m.sx, cr.h * m.sy, 0, 0, pl.w, pl.h);
        }
        ctx.restore();
      }

      // Stiplet marg-guide (kun på skjerm, eksporteres aldri)
      if (g.showMarginGuide) {
        const b = paper.boundsMm;
        p.noFill();
        p.stroke(120, 150, 255, 150);
        p.strokeWeight(1 / s);
        ctx.setLineDash([4 / s, 4 / s]);
        p.rect(b.x, b.y, b.w, b.h);
        ctx.setLineDash([]);
      }

      p.noFill();
      p.strokeCap(p.ROUND);
      p.strokeJoin(p.ROUND);
      p.strokeWeight(g.penWidthMm);

      if (simActive()) drawSimulation(p, ctx, layers, g, s);
      else {
        const shown = drawCharcoal(ctx, paper);
        for (const layer of layers) {
          // Støttet kulltegning, tur for tur: gruppene plotteren ikke har kommet til, er skjult
          if (layer.turn > shown.lines || shown.own || shown.hide) continue;
          const c = p.color(layerColor(layer.layerIndex));
          c.setAlpha(shown.dim(layer) ? 90 : 225);
          p.stroke(c);
          for (const pl of layer.polylines) {
            p.beginShape();
            for (const pt of pl) p.vertex(pt[0], pt[1]);
            p.endShape();
          }
        }
      }

      // Luftbevegelser (pen-up): røde stiplede linjer, hvert lag starter i origo
      if (g.showPenUpTravel) {
        p.stroke(markColor('markTravelColor', 'red', 0.67));
        p.strokeWeight(Math.max(0.15, 1 / s));
        ctx.setLineDash([2.5 / s, 2.5 / s]);
        for (const layer of layers) {
          let pos = [0, 0];
          for (const pl of layer.polylines) {
            p.line(pos[0], pos[1], pl[0][0], pl[0][1]);
            pos = pl[pl.length - 1];
          }
        }
        ctx.setLineDash([]);
      }

      // Dyppekar (bare på skjermen): vann blått, maling i lagets farge
      if (g.dipEnabled) {
        const wells = dipWells(g, paper, layers).list;
        ctx.save();
        ctx.font = `${Math.max(2.2, 11 / s)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        for (const w of wells) {
          ctx.beginPath();
          ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
          ctx.fillStyle = w.kind === 'water' ? 'rgba(90,150,230,0.25)' : 'rgba(200,120,60,0.18)';
          if (w.kind === 'paint' && w.layer != null) {
            const c = p.color(layerColor(w.layer));
            c.setAlpha(60);
            ctx.fillStyle = c.toString();
          }
          ctx.fill();
          ctx.lineWidth = 1 / s;
          ctx.strokeStyle = 'rgba(60,90,160,0.8)';
          ctx.stroke();
          ctx.fillStyle = 'rgba(30,40,70,0.9)';
          ctx.fillText(tr(w.label), w.x, w.y + w.r + Math.max(3, 13 / s));
        }
        ctx.restore();
      }

      // Noder: punktene linjene består av (grønn = start, rød = slutt, blå = punkter underveis)
      syncViewToggles();
      if (g.showNodes) {
        const total = result.stats.total.points || 0;
        const all = total <= 80000;
        const r = Math.max(0.12, 1.6 / s);
        ctx.save();
        for (const layer of layers) {
          for (const pl of layer.polylines) {
            if (all) {
              ctx.fillStyle = markColor('markNodeColor', 'blue', 0.75);
              ctx.beginPath();
              for (let i = 1; i < pl.length - 1; i++) {
                ctx.moveTo(pl[i][0] + r * 0.7, pl[i][1]);
                ctx.arc(pl[i][0], pl[i][1], r * 0.7, 0, Math.PI * 2);
              }
              ctx.fill();
            }
            ctx.fillStyle = markColor('markStartColor', 'green', 0.9);
            ctx.beginPath();
            ctx.arc(pl[0][0], pl[0][1], r, 0, Math.PI * 2);
            ctx.fill();
            const z = pl[pl.length - 1];
            ctx.fillStyle = markColor('markEndColor', 'red', 0.9);
            ctx.beginPath();
            ctx.arc(z[0], z[1], r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Fokuspunkt: rødt, tykt kryss mens en glidebryter for midtpunkt flyttes (bare på skjermen)
      if (focusCross) {
        const b = paper.boundsMm;
        const fx = b.x + b.w * focusCross.fx;
        const fy = b.y + b.h * focusCross.fy;
        const arm = Math.max(4, Math.min(b.w, b.h) * 0.05);
        p.stroke(220, 30, 30, 235);
        p.strokeWeight(Math.max(0.8, 3.5 / s));
        p.line(fx - arm, fy, fx + arm, fy);
        p.line(fx, fy - arm, fx, fy + arm);
      }

      drawWoodPhoto(p.drawingContext, s);
      if (tool === 'light') drawLight(p.drawingContext, s);

      // Trådene mellom fargeklattene (Sammenhengende skisse): stiplet, med lengde, bare på skjermen
      if (threadsEditable() && (tool === 'threads' || threadSel)) {
        const ctx2 = p.drawingContext;
        const sel = selectedThread();
        ctx2.save();
        ctx2.lineCap = 'round';
        for (const t of allThreads()) {
          const on = sel && sameThread(t, sel);
          if (tool !== 'threads' && !on) continue;
          const path = on && threadDrag ? [t.path[0], threadDrag, t.path[t.path.length - 1]] : t.path;
          ctx2.setLineDash([6 / s, 4 / s]);
          ctx2.lineWidth = (on ? 4 : 2.2) / s;
          ctx2.strokeStyle = on ? 'rgba(20,20,20,0.95)' : 'rgba(255,255,255,0.9)';
          ctx2.beginPath();
          path.forEach((q, i) => (i ? ctx2.lineTo(q[0], q[1]) : ctx2.moveTo(q[0], q[1])));
          ctx2.stroke();
          ctx2.lineWidth = (on ? 2.2 : 1.3) / s;
          ctx2.strokeStyle = on ? '#ffd400' : t.color;
          ctx2.stroke();
          ctx2.setLineDash([]);
          const mid = path[Math.floor(path.length / 2)];
          ctx2.font = `${11 / s}px system-ui, sans-serif`;
          ctx2.fillStyle = 'rgba(255,255,255,0.85)';
          const label = `${t.lengthMm} mm`;
          const tw = ctx2.measureText(label).width;
          ctx2.fillRect(mid[0] + 3 / s, mid[1] - 12 / s, tw + 4 / s, 14 / s);
          ctx2.fillStyle = '#222';
          ctx2.fillText(label, mid[0] + 5 / s, mid[1] - 1 / s);
        }
        // Klatter som er tatt ut, og klattene man kan koble til
        for (const l of result.layers) {
          for (const d of l.droppedPatches || []) {
            ctx2.strokeStyle = 'rgba(200,30,30,0.9)';
            ctx2.lineWidth = 2 / s;
            const r = 5 / s;
            ctx2.beginPath();
            ctx2.moveTo(d.c[0] - r, d.c[1] - r); ctx2.lineTo(d.c[0] + r, d.c[1] + r);
            ctx2.moveTo(d.c[0] + r, d.c[1] - r); ctx2.lineTo(d.c[0] - r, d.c[1] + r);
            ctx2.stroke();
          }
          if (threadRelink && sel && l.patches?.length && l.patches[0].L === sel.L) {
            for (const pc of l.patches) {
              ctx2.strokeStyle = 'rgba(20,120,220,0.95)';
              ctx2.lineWidth = 2 / s;
              ctx2.beginPath();
              ctx2.arc(pc.c[0], pc.c[1], 6 / s, 0, Math.PI * 2);
              ctx2.stroke();
            }
          }
        }
        ctx2.restore();
      }

      // Penselmarkør for viskelæret
      if (brushCursor && (tool === 'erase' || tool === 'restore' || tool === 'erase-lines' || tool === 'erase-whole')) {
        p.noFill();
        p.stroke(tool === 'restore' ? 'rgba(40,140,220,0.9)' : 'rgba(220,40,40,0.9)');
        p.strokeWeight(1.5 / s);
        p.circle(brushCursor[0], brushCursor[1], brushMm());
      }
      if (brushCursor && toneTool()) {
        p.noFill();
        p.stroke(tool === 'tone-down' ? 'rgba(230,140,0,0.95)' : tool === 'tone-erase' ? 'rgba(90,90,90,0.9)' : 'rgba(28,110,214,0.95)');
        p.strokeWeight(1.5 / s);
        p.circle(brushCursor[0], brushCursor[1], toneSizeMm());
        // Myk kant: indre ring der full styrke slutter
        const hard = 1 - toneSoftness() * 0.95;
        if (hard < 0.97) {
          ctx.setLineDash([2 / s, 2 / s]);
          p.circle(brushCursor[0], brushCursor[1], toneSizeMm() * hard);
          ctx.setLineDash([]);
        }
      }
      p.pop();
    };
  }, holder);
}

// ---------------------------------------------------------------- kull på skjermen (Støttet kulltegning)
// Viser de brede kullstrekene under blyantlinjene, og spiller av turene: plotteren tegner en gruppe,
// du fyller den med kull, plotteren tegner neste.
// view: 'coal' = bare den ferdige kulltegningen, 'lines' = bare strekene plotteren tegner, 'both' = begge
const coalRun = { view: 'coal', turn: null, timer: null };
const coalData = () => (result?.charcoal?.length ? result.charcoal : null);
/** Tegner kullet, og gir hvilke grupper som vises nå. */
function drawCharcoal(ctx, paper) {
  const coal = coalData();
  if (!coal) return { lines: Infinity, dim: () => false };
  const { view } = coalRun;
  // Der kullet er lagt på, er blyanten svakere, så tegningen kan bedømmes
  const now = { ...shownAt(coalRun.turn), dim: (l) => view === 'both' && l.turn <= now.coal };
  now.hide = view === 'coal';
  if (view !== 'lines' && now.coal > 0) ctx.drawImage(charcoalCanvas(coal, paper, now.coal), 0, 0, paper.widthMm, paper.heightMm);
  // Lag etter tone har alle gruppene i seg: vis da midten av strekene i gruppene plotteren har kommet til
  now.own = coalRun.turn != null && !result.layers.some((l) => l.turn);
  if (now.own && !now.hide) {
    ctx.beginPath();
    for (const c of coal) if (c.group <= now.lines) for (const pl of c.polylines) pl.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.save();
    ctx.strokeStyle = '#1c7ed6';
    ctx.stroke();
    ctx.restore();
  }
  return now;
}
function setCoalTurn(t) {
  const coal = coalData();
  const max = coal ? turnCount(coal) : 0;
  coalRun.turn = t == null || t > max ? null : Math.max(1, t);
  // Turene viser både strekene og kullet
  if (coalRun.turn != null) coalRun.view = 'both';
  if (coalRun.turn == null) stopCoal();
  updateCoalTools();
  requestRedraw();
}
function stopCoal() {
  clearInterval(coalRun.timer);
  coalRun.timer = null;
}
function playCoal() {
  if (coalRun.timer) stopCoal();
  else {
    if (simRun.on) simStop();
    setCoalTurn(coalRun.turn ?? 1);
    coalRun.timer = setInterval(() => setCoalTurn(coalRun.turn + 1), 1400);
  }
  updateCoalTools();
}
function updateCoalTools() {
  const coal = coalData();
  document.getElementById('stage-tools').classList.toggle('has-coal', !!coal);
  if (!coal) {
    stopCoal();
    coalRun.turn = null;
    return;
  }
  const max = turnCount(coal);
  if (coalRun.turn > max) coalRun.turn = null;
  for (const b of document.querySelectorAll('[data-coal-view]')) {
    b.classList.toggle('on', b.dataset.coalView === coalRun.view);
    b.setAttribute('aria-pressed', String(b.dataset.coalView === coalRun.view));
  }
  document.getElementById('btn-coal-play').textContent = coalRun.timer ? tr('⏸ Pause') : tr('▶ Tur for tur');
  const t = coalRun.turn == null ? null : turnOf(coalRun.turn);
  document.getElementById('coal-info').textContent = !t
    ? tr('Ferdig tegning')
    : tr(t.plotter ? `Plotteren tegner gruppe ${t.group}` : `Du tegner gruppe ${t.group} med kull`);
}

/** Liste i panelet: hver gruppe med antall streker, bredde og hvor langt det er mellom dem. */
function updateCoalBox() {
  let box = document.getElementById('coal-box');
  const layers = (result?.layers || []).filter((l) => l.turnInfo);
  if (!layers.length) {
    box?.remove();
    return;
  }
  if (!box) {
    box = document.createElement('div');
    box.id = 'coal-box';
    box.className = 'paint-key thread-box';
    document.getElementById('gen-params')?.after(box);
  }
  box.innerHTML = '';
  const h = document.createElement('div');
  h.className = 'param-heading';
  h.textContent = tr('Gruppene');
  const ul = document.createElement('ul');
  const mm = (v) => (Math.round(v * 10) / 10).toLocaleString(LANG_LOCALES[getLang()]);
  for (const l of layers) {
    const q = l.turnInfo;
    const li = document.createElement('li');
    const sw = document.createElement('i');
    sw.className = 'swatch';
    sw.style.background = l.color;
    const b = document.createElement('b');
    b.textContent = ` ${tr(`Gruppe ${l.turn}`)} `;
    const txt = document.createElement('span');
    txt.textContent = [
      tr(`${q.count} streker`),
      tr(q.minWidth === q.maxWidth ? `${mm(q.minWidth)} mm brede` : `${mm(q.minWidth)}–${mm(q.maxWidth)} mm brede`),
      tr(q.gapTypical >= q.wantMm ? `vanligvis over ${mm(q.wantMm)} mm mellom dem` : `vanligvis ${mm(q.gapTypical)} mm mellom dem`),
    ].join(' · ');
    li.append(sw, b, txt);
    ul.append(li);
  }
  box.append(h, ul);
  const total = layers.reduce((a, l) => a + l.turnInfo.count, 0), crowded = layers.reduce((a, l) => a + l.turnInfo.crowded, 0);
  if (total && crowded / total > 0.5) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = tr('Mange streker ligger nærmere hverandre enn du ønsker. Flere grupper, bredere streker eller et enklere bilde gir større avstand.');
    box.append(p);
  }
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = tr('Trykk «▶ Tur for tur» under tegningen for å se hvordan dere bytter på. Kullet vises bare på skjermen. Filen har bare de tynne blyantlinjene.');
  box.append(explainBox(note));
}

// ---------------------------------------------------------------- simulering av plottet (steg 8)
const simRun = { on: false, playing: false, last: 0, key: null, tl: null, dKey: null, density: null };
const simActive = () => !!result && (simRun.on || (state.globals.playbackProgress ?? 100) < 100);

function simTimeline() {
  const g = state.globals;
  const key = [result, g.plotSpeedMmPerSec, g.simLayer].join('|');
  if (simRun.tl && simRun.key === key && simRun.res === result) return simRun.tl;
  simRun.res = result;
  simRun.key = key;
  simRun.tl = buildTimeline(result.layers, { drawSpeed: g.plotSpeedMmPerSec ?? 50, onlyLayer: g.simLayer && g.simLayer !== 'all' ? Number(g.simLayer) : null });
  return simRun.tl;
}
function simDensity() {
  const g = state.globals;
  if (simRun.density && simRun.dRes === result && simRun.dKey === `${g.penWidthMm}|${g.simLayer}`) return simRun.density;
  simRun.dRes = result;
  simRun.dKey = `${g.penWidthMm}|${g.simLayer}`;
  const only = g.simLayer && g.simLayer !== 'all' ? Number(g.simLayer) : null;
  const ls = result.layers.filter((l) => only == null || l.layerIndex === only);
  const pb = result.paper;
  simRun.density = densityGrid(ls, { x: 0, y: 0, w: pb.widthMm, h: pb.heightMm }, Math.max(0.5, (g.penWidthMm ?? 0.4) * 1.5));
  return simRun.density;
}

function drawSimulation(p, ctx, layers, g, s) {
  const tl = simTimeline();
  const mode = g.simMode || 'pen';
  const t = ((g.playbackProgress ?? 100) / 100) * tl.total;
  const idx = eventIndexAt(tl, t);
  const dark = DARK_PAPERS?.has?.(g.paperBackground) || false;
  // Resten av tegningen svakt i bakgrunnen
  if (g.simGhost || mode === 'density') {
    p.stroke(dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)');
    for (const layer of layers) for (const pl of layer.polylines) {
      p.beginShape();
      for (const pt of pl) p.vertex(pt[0], pt[1]);
      p.endShape();
    }
  }
  if (mode === 'density') {
    const d = simDensity();
    ctx.save();
    for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) {
      const v = d.counts[r * d.cols + c];
      if (v < 2) continue;
      // 2 ganger = gul, 3 = oransje, 4 eller flere = rød
      ctx.fillStyle = v >= 4 ? 'rgba(220,30,30,0.75)' : v === 3 ? 'rgba(245,130,20,0.65)' : 'rgba(250,200,30,0.55)';
      ctx.fillRect(d.x0 + c * d.cell, d.y0 + r * d.cell, d.cell, d.cell);
    }
    ctx.restore();
    setSimStatus(`${tr('Overlapp:')} ${Math.round(d.overlapShare * 100)} % ${tr('av streken går over en annen strek. Mest:')} ${d.max}×`);
    return;
  }
  const look = mode === 'ink' ? inkLook(g.penType) : null;
  ctx.save();
  if (look?.multiply && !dark) ctx.globalCompositeOperation = 'multiply';
  const w = g.penWidthMm * (look?.widthK ?? 1);
  p.strokeWeight(w);
  const colorFor = (e) => {
    if (mode === 'order') {
      const c = p.color(`hsl(${Math.round(230 - (230 * e.n) / Math.max(1, tl.drawCount - 1))}, 80%, 45%)`);
      return c;
    }
    const c = p.color(layerColor(e.layer));
    c.setAlpha(look ? Math.round(255 * look.alpha) : 225);
    return c;
  };
  const end = Math.min(idx, tl.events.length - 1);
  for (let i = 0; i <= end; i++) {
    const e = tl.events[i];
    if (e.type !== 'draw') continue;
    const f = i < idx ? 1 : Math.max(0, Math.min(1, (t - e.t0) / Math.max(1e-9, e.t1 - e.t0)));
    if (f <= 0) continue;
    const pl = f >= 1 ? e.pl : partialPolyline(e.pl, f);
    const c = colorFor(e);
    p.stroke(c);
    p.beginShape();
    for (const pt of pl) p.vertex(pt[0], pt[1]);
    p.endShape();
    // Blekkdråpe der pennen settes ned (fyllepenn, pensel, tusj)
    if (look?.blob) {
      p.noStroke();
      c.setAlpha(Math.round(255 * look.alpha * 0.6));
      p.fill(c);
      p.circle(e.pl[0][0], e.pl[0][1], w * (1 + look.blob));
      p.noFill();
    }
  }
  ctx.restore();
  const pen = penAt(tl, t);
  if (mode === 'pen' || mode === 'ink') {
    // Luftbevegelser som er gjort, og den som pågår
    ctx.save();
    p.stroke(markColor('markTravelColor', 'red', 0.35));
    p.strokeWeight(Math.max(0.12, 0.8 / s));
    ctx.setLineDash([2 / s, 2.5 / s]);
    if (mode === 'pen') for (let i = 0; i < Math.min(idx, tl.events.length); i++) {
      const e = tl.events[i];
      if (e.type === 'travel' && e.mm > 0.01) p.line(e.pl[0][0], e.pl[0][1], e.pl[1][0], e.pl[1][1]);
    }
    const cur = tl.events[idx];
    if (cur?.type === 'travel') {
      p.stroke(markColor('markTravelColor', 'red', 0.9));
      p.line(cur.pl[0][0], cur.pl[0][1], pen.x, pen.y);
    }
    ctx.setLineDash([]);
    ctx.restore();
  }
  if (simRun.on || (g.playbackProgress ?? 100) < 100) {
    // Pennen: fylt når den tegner, ring når den er løftet
    const r = Math.max(0.8, 5 / s);
    p.strokeWeight(Math.max(0.15, 1.4 / s));
    p.stroke(30, 30, 30, 230);
    if (pen.down) p.fill(220, 60, 30, 230);
    else p.fill(255, 255, 255, 200);
    p.circle(pen.x, pen.y, r * 2);
    p.noFill();
  }
  const layerName = pen.layer != null ? `${tr('Lag')} ${pen.layer + 1}` : '';
  setSimStatus(`${formatClock(t)} / ${formatClock(tl.total)} · ${layerName} · ${tr('Strek')} ${Math.min(tl.drawCount, pen.drawn + (pen.down ? 1 : 0))} / ${tl.drawCount} · ${pen.down ? tr('pennen tegner') : tr('pennen er løftet')}`);
}

let simStatusText = '';
function setSimStatus(txt) {
  if (txt === simStatusText) return;
  simStatusText = txt;
  const el = document.getElementById('sim-status');
  if (el) el.textContent = txt;
}

function simSetProgress(v) {
  state.globals.playbackProgress = Math.max(0, Math.min(100, v));
  globalControls.get('playbackProgress')?._set?.(state.globals.playbackProgress);
  requestRedraw();
}
function simTick(ts) {
  if (!simRun.playing) return;
  const dt = simRun.last ? Math.min(0.25, (ts - simRun.last) / 1000) : 0;
  simRun.last = ts;
  const tl = result ? simTimeline() : null;
  if (!tl || !tl.total) return simPause();
  const v = (state.globals.playbackProgress ?? 0) + ((dt * (Number(state.globals.simSpeed) || 30)) / tl.total) * 100;
  simSetProgress(v);
  if (v >= 100) {
    // Ferdig: tilbake til vanlig visning av hele tegningen
    simRun.on = false;
    return simPause();
  }
  requestAnimationFrame(simTick);
}
function simPlay() {
  if (!result) return;
  stopCoal();
  if (coalRun.turn != null) setCoalTurn(null);
  updateCoalTools();
  simRun.on = true;
  if ((state.globals.playbackProgress ?? 100) >= 100) simSetProgress(0);
  simRun.playing = true;
  simRun.last = 0;
  updateSimButtons();
  requestAnimationFrame(simTick);
}
function simPause() {
  simRun.playing = false;
  updateSimButtons();
  saveState();
}
function simStop() {
  simRun.playing = false;
  simRun.on = false;
  simSetProgress(100);
  setSimStatus('');
  simStatusText = '';
  const el = document.getElementById('sim-status');
  if (el) el.textContent = tr('Trykk ▶ for å se plottet bli tegnet.');
  updateSimButtons();
  saveState();
}
function simJumpLayer(dir) {
  const tl = result ? simTimeline() : null;
  if (!tl || !tl.perLayer.length) return;
  simRun.on = true;
  const t = ((state.globals.playbackProgress ?? 0) / 100) * tl.total;
  const starts = tl.perLayer.map((l) => l.t0);
  let target;
  if (dir > 0) target = starts.find((x) => x > t + 0.01) ?? tl.total;
  else target = [...starts].reverse().find((x) => x < t - 0.5) ?? 0;
  simSetProgress((target / tl.total) * 100);
  updateSimButtons();
}
function updateSimButtons() {
  const b = document.getElementById('btn-sim-play');
  if (b) b.textContent = simRun.playing ? tr('⏸ Pause') : tr('▶ Spill av');
  const st = document.getElementById('btn-stage-sim');
  if (st) {
    st.classList.toggle('on', simRun.on);
    st.setAttribute('aria-pressed', String(simRun.on));
    st.textContent = simRun.playing ? tr('⏸ Simulering') : tr('▶ Simuler');
  }
}
function buildSimRow() {
  const row = document.createElement('div');
  row.className = 'sim-row';
  const mk = (id, txt, title, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    if (id) b.id = id;
    b.textContent = txt;
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  row.append(
    mk('btn-sim-play', '▶ Spill av', 'Spill av plottet i valgt fart', () => (simRun.playing ? simPause() : simPlay())),
    mk(null, '⏮', 'Til start', () => {
      simRun.on = true;
      simSetProgress(0);
      updateSimButtons();
    }),
    mk(null, '◀ Lag', 'Til starten av laget (eller forrige lag)', () => simJumpLayer(-1)),
    mk(null, 'Lag ▶', 'Til neste lag', () => simJumpLayer(1)),
    mk(null, '⏹ Ferdig', 'Avslutt simuleringen og vis hele tegningen', simStop),
  );
  const st = document.createElement('p');
  st.id = 'sim-status';
  st.className = 'muted sim-status no-i18n';
  st.textContent = tr('Trykk ▶ for å se plottet bli tegnet.');
  const wrap = document.createElement('div');
  wrap.append(row, st);
  return wrap;
}

// ---------------------------------------------------------------- visning, zoom og bildeverktøy
// Zoom/flytt forhåndsvisningen (to fingre, musehjul eller knapper), flytt/zoom selve bildet,
// og viskelær som maler bort deler av bildet før det går til generatorene.
const view = { zoom: 1, panX: 0, panY: 0 };
let tool = 'view'; // 'view' | 'image' | 'erase' | 'restore' | 'erase-lines' | 'erase-whole' | 'tone-up' | 'tone-down' | 'tone-erase'
const TONE_TOOLS = new Set(['tone-up', 'tone-down', 'tone-erase']);
const toneTool = () => TONE_TOOLS.has(tool);
let brushCursor = null; // [xMm, yMm]
let redrawQueued = false;

function requestRedraw() {
  if (redrawQueued || !p5inst) return;
  redrawQueued = true;
  requestAnimationFrame(() => {
    redrawQueued = false;
    p5inst.redraw();
  });
}

/** Skjerm <-> mm. Uten zoom er arket sentrert med 28 px luft rundt. */
function viewTransform() {
  const p = p5inst;
  const paper = result?.paper;
  if (!p || !paper) return { s: 1, ox: 0, oy: 0 };
  const pad = 28;
  const s0 = Math.min((p.width - pad * 2) / paper.widthMm, (p.height - pad * 2) / paper.heightMm);
  const ox0 = (p.width - paper.widthMm * s0) / 2;
  const oy0 = (p.height - paper.heightMm * s0) / 2;
  return { s: s0 * view.zoom, ox: ox0 * view.zoom + view.panX, oy: oy0 * view.zoom + view.panY };
}

const screenToMm = (x, y) => {
  const t = viewTransform();
  return [(x - t.ox) / t.s, (y - t.oy) / t.s];
};

function zoomViewAt(fx, fy, newZoom) {
  const z = Math.max(0.5, Math.min(24, newZoom));
  view.panX = fx - ((fx - view.panX) * z) / view.zoom;
  view.panY = fy - ((fy - view.panY) * z) / view.zoom;
  view.zoom = z;
  updateZoomLabel();
  requestRedraw();
}

function resetView() {
  view.zoom = 1;
  view.panX = 0;
  view.panY = 0;
  updateZoomLabel();
  requestRedraw();
}

/** Zoomer så selve tegningen (alle linjer) fyller visningen. */
function fitToDrawing() {
  if (!result || !p5inst) return;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const l of result.layers) {
    for (const pl of l.polylines) {
      for (const [x, y] of pl) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (!(x1 > x0 && y1 > y0)) return resetView();
  // Grunnskala (zoom 1) og ønsket skala med litt luft
  view.zoom = 1;
  view.panX = 0;
  view.panY = 0;
  const t = viewTransform();
  const pad = 24;
  const want = Math.min((p5inst.width - pad * 2) / (x1 - x0), (p5inst.height - pad * 2) / (y1 - y0));
  const z = Math.max(0.5, Math.min(24, want / t.s));
  view.zoom = z;
  // Midten av tegningen i sentrum av visningen
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  view.panX = p5inst.width / 2 - (t.ox + cx * t.s) * z;
  view.panY = p5inst.height / 2 - (t.oy + cy * t.s) * z;
  updateZoomLabel();
  requestRedraw();
}

function updateZoomLabel() {
  const el = document.getElementById('zoom-level');
  if (el) el.textContent = `${Math.round(view.zoom * 100)} %`;
}

const imageToolActive = () => tool !== 'view' && !!currentImage && stackUsesImage();

// --- viskelær
const eraser = {
  mask: null,
  canvas: null, // rød markering av visket område (bildets piksler)
  history: [],
  version: 0,
  cache: null,
  paperCache: null,
  paperCanvas(g) {
    // Visket område tegnet i papirfargen, så underlaget viser resultatet
    const col = PAPER_BACKGROUNDS[g.paperBackground] || '#ffffff';
    if (this.paperCache && this.paperCache.version === this.version && this.paperCache.col === col) return this.paperCache.canvas;
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const x = c.getContext('2d');
    x.drawImage(this.canvas, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = col;
    x.fillRect(0, 0, c.width, c.height);
    this.paperCache = { version: this.version, col, canvas: c };
    return c;
  },
};

function resetEraser() {
  if (!currentImage) return;
  eraser.mask = createMask(currentImage.width, currentImage.height);
  eraser.canvas = document.createElement('canvas');
  eraser.canvas.width = currentImage.width;
  eraser.canvas.height = currentImage.height;
  eraser.history = [];
  eraser.version++;
  eraser.cache = null;
  updateEraserButtons();
}

/** Bildet slik generatorene ser det: visket område er hvitt, og penselen har forsterket eller dempet. */
function effectiveImage() {
  const img = currentImage;
  const base = erasedImage(img);
  if (!tone.mask || tone.mask.count === 0 || tone.mask.imgW !== img.width || tone.mask.imgH !== img.height) return base;
  if (!tone.cache || tone.cache.version !== tone.version || tone.cache.baseId !== base.id) {
    tone.cache = {
      version: tone.version,
      baseId: base.id,
      image: { id: `${base.id}:pensel${tone.version}`, data: applyTone(base.data, img.width, img.height, tone.mask), width: img.width, height: img.height, brush: { w: tone.mask.w, h: tone.mask.h, data: tone.mask.data.slice() } },
    };
  }
  return tone.cache.image;
}

function erasedImage(img) {
  if (!eraser.mask || eraser.mask.count === 0) return { id: img.id, data: img.data, width: img.width, height: img.height };
  if (!eraser.cache || eraser.cache.version !== eraser.version || eraser.cache.imgId !== img.id) {
    eraser.cache = {
      version: eraser.version,
      imgId: img.id,
      image: { id: `${img.id}:visket${eraser.version}`, data: applyMask(img.data, eraser.mask), width: img.width, height: img.height },
    };
  }
  return eraser.cache.image;
}

// --- pensel som forsterker eller demper (Urtica 25. des.). Masken følger bildet, også når algoritmen byttes.
const tone = { mask: null, cov: null, canvas: null, history: [], version: 0, cache: null, overlayVersion: -1 };
const toneSizeMm = () => state.globals.toneSizeMm ?? 10;
const toneStrength = () => state.globals.toneStrength ?? 0.5;
const toneSoftness = () => state.globals.toneSoftness ?? 0.6;

function resetTone() {
  if (!currentImage) return;
  tone.mask = createToneMask(currentImage.width, currentImage.height);
  tone.cov = new Float32Array(tone.mask.data.length);
  tone.canvas = document.createElement('canvas');
  tone.canvas.width = tone.mask.w;
  tone.canvas.height = tone.mask.h;
  tone.history = [];
  tone.version++;
  tone.cache = null;
  updateToneButtons();
}

function toneOverlay() {
  if (tone.overlayVersion !== tone.version) {
    tone.canvas.getContext('2d').putImageData(new ImageData(toneOverlayPixels(tone.mask), tone.mask.w, tone.mask.h), 0, 0);
    tone.overlayVersion = tone.version;
  }
  return tone.canvas;
}

function paintToneAt(aMm, bMm, snap, pressure = 1) {
  if (!result || !currentImage || !tone.mask) return;
  const g = state.globals;
  const b = result.paper.boundsMm;
  const A = mmToImagePx(aMm[0], aMm[1], currentImage.width, currentImage.height, b, g);
  const B = mmToImagePx(bMm[0], bMm[1], currentImage.width, currentImage.height, b, g);
  const r = (toneSizeMm() / 2) * (A.pxPerMmX + A.pxPerMmY) / 2;
  const mode = tool === 'tone-down' ? 'down' : tool === 'tone-erase' ? 'erase' : 'up';
  paintTone(tone.mask, tone.cov, snap, A.x, A.y, B.x, B.y, r, { mode, strength: toneStrength(), softness: toneSoftness(), pressure });
  tone.version++;
}

function toneUndo() {
  const prev = tone.history.pop();
  if (!prev) return;
  tone.mask.data.set(prev);
  countTone(tone.mask);
  tone.version++;
  updateToneButtons();
  requestRedraw();
  scheduleRecompute();
}

function toneClear() {
  if (!tone.mask || tone.mask.count === 0) return;
  tone.history.push(tone.mask.data.slice());
  tone.mask.data.fill(0);
  tone.mask.count = 0;
  tone.version++;
  updateToneButtons();
  requestRedraw();
  scheduleRecompute();
}

function updateToneButtons() {
  const u = document.getElementById('btn-tone-undo');
  const c = document.getElementById('btn-tone-clear');
  if (u) u.disabled = !tone.history.length;
  if (c) c.disabled = !tone.mask || tone.mask.count === 0;
}

/** Tegner maskecanvaset på nytt fra masken (etter angre/nullstill). */
function rebuildEraserCanvas() {
  const { width: W, height: H, data } = eraser.mask;
  const id = new ImageData(W, H);
  for (let i = 0; i < data.length; i++) {
    if (data[i]) {
      id.data[i * 4] = 230;
      id.data[i * 4 + 1] = 40;
      id.data[i * 4 + 2] = 40;
      id.data[i * 4 + 3] = 255;
    }
  }
  eraser.canvas.getContext('2d').putImageData(id, 0, 0);
}

const brushMm = () => state.globals.eraserSizeMm ?? 6;

function paintAt(aMm, bMm, value) {
  if (!result || !currentImage || !eraser.mask) return;
  const g = state.globals;
  const b = result.paper.boundsMm;
  const A = mmToImagePx(aMm[0], aMm[1], currentImage.width, currentImage.height, b, g);
  const B = mmToImagePx(bMm[0], bMm[1], currentImage.width, currentImage.height, b, g);
  const rx = (brushMm() / 2) * A.pxPerMmX;
  const ry = (brushMm() / 2) * A.pxPerMmY;
  paintSegment(eraser.mask, A.x, A.y, B.x, B.y, rx, ry, value);
  const ctx = eraser.canvas.getContext('2d');
  ctx.save();
  ctx.globalCompositeOperation = value ? 'source-over' : 'destination-out';
  ctx.strokeStyle = 'rgb(230,40,40)';
  ctx.fillStyle = 'rgb(230,40,40)';
  ctx.lineCap = 'round';
  ctx.lineWidth = rx + ry;
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.lineTo(B.x + 0.01, B.y);
  ctx.stroke();
  ctx.restore();
  eraser.version++;
}

const lineEraseHistory = [];
const lineTool = () => tool === 'erase-lines' || tool === 'erase-whole';

function addEraseMark(mm, refresh = true) {
  const marks = (state.globals.eraseMarks ||= []);
  const whole = tool === 'erase-whole';
  // Klikk for hele linjer: liten treffsone (minst 1,5 mm) så det er lett å treffe én linje
  const r = whole ? Math.max(0.75, brushMm() / 4) : brushMm() / 2;
  marks.push([Number(mm[0].toFixed(2)), Number(mm[1].toFixed(2)), Number(r.toFixed(2)), whole ? 1 : 0]);
  if (refresh) refreshAfterErase();
}

function refreshAfterErase() {
  deriveResult();
  applyPenColors();
  updateStats();
  updateEraserButtons();
  requestRedraw();
}

function lineEraseUndo() {
  const prev = lineEraseHistory.pop();
  if (!prev) return;
  state.globals.eraseMarks = prev;
  refreshAfterErase();
  saveState();
}

function lineEraseClear() {
  if (!state.globals.eraseMarks?.length) return;
  lineEraseHistory.push(state.globals.eraseMarks.slice());
  state.globals.eraseMarks = [];
  refreshAfterErase();
  saveState();
}

function eraserUndo() {
  if (lineTool()) return lineEraseUndo();
  const prev = eraser.history.pop();
  if (!prev) return;
  eraser.mask.data.set(prev);
  recount(eraser.mask);
  rebuildEraserCanvas();
  eraser.version++;
  updateEraserButtons();
  requestRedraw();
  scheduleRecompute();
}

/** Viskelæret krymper området (Urtica 25. des.): bildet beskjæres til det som ikke er visket bort. */
function eraserShrink() {
  if (lineTool() || !eraser.mask || eraser.mask.count === 0 || !currentImage) return;
  const { width: W, height: H, data } = eraser.mask;
  const g = state.globals;
  const l0 = Math.floor((W * (g.cropLeftPct || 0)) / 100), r0 = W - Math.floor((W * (g.cropRightPct || 0)) / 100);
  const t0 = Math.floor((H * (g.cropTopPct || 0)) / 100), b0 = H - Math.floor((H * (g.cropBottomPct || 0)) / 100);
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = t0; y < b0; y++)
    for (let x = l0; x < r0; x++) {
      if (data[y * W + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  if (x1 < 0) return;
  const pct = (v) => Math.max(0, Math.min(45, Math.round(v * 2) / 2));
  if (g.linkCrop) setGlobal('linkCrop', false);
  setGlobal('cropLeftPct', pct((x0 / W) * 100));
  setGlobal('cropRightPct', pct(((W - 1 - x1) / W) * 100));
  setGlobal('cropTopPct', pct((y0 / H) * 100));
  setGlobal('cropBottomPct', pct(((H - 1 - y1) / H) * 100));
  saveState();
  requestRedraw();
  scheduleRecompute();
}

function eraserClear() {
  if (lineTool()) return lineEraseClear();
  if (!eraser.mask || eraser.mask.count === 0) return;
  eraser.history.push(eraser.mask.data.slice());
  eraser.mask.data.fill(0);
  eraser.mask.count = 0;
  rebuildEraserCanvas();
  eraser.version++;
  updateEraserButtons();
  requestRedraw();
  scheduleRecompute();
}

function updateEraserButtons() {
  const u = document.getElementById('btn-erase-undo');
  const c = document.getElementById('btn-erase-clear');
  if (lineTool()) {
    const k = document.getElementById('btn-erase-shrink');
    if (k) k.hidden = true;
    if (u) u.disabled = !lineEraseHistory.length;
    if (c) c.disabled = !state.globals.eraseMarks?.length;
    return;
  }
  if (u) u.disabled = !eraser.history.length;
  if (c) c.disabled = !eraser.mask || eraser.mask.count === 0;
  const k = document.getElementById('btn-erase-shrink');
  if (k) {
    k.hidden = false;
    k.disabled = !eraser.mask || eraser.mask.count === 0;
  }
}

/** Styrke, størrelse og myk kant for penselen, og angre/fjern alt. */
function bindToneControls() {
  const sliders = [
    ['tone-size', 'toneSizeMm', toneSizeMm, (v) => `${v} mm`],
    ['tone-strength', 'toneStrength', toneStrength, (v) => `${Math.round(v * 100)} %`],
    ['tone-soft', 'toneSoftness', toneSoftness, (v) => `${Math.round(v * 100)} %`],
  ];
  for (const [id, key, get, fmt] of sliders) {
    const el = document.getElementById(id);
    const out = document.getElementById(`${id}-out`);
    if (!el) continue;
    const fill = () => el.style.setProperty('--fill', `${((el.value - el.min) / (el.max - el.min)) * 100}%`);
    el.value = get();
    out.textContent = fmt(get());
    fill();
    el.addEventListener('input', () => {
      fill();
      state.globals[key] = parseFloat(el.value);
      out.textContent = fmt(parseFloat(el.value));
      saveState();
      requestRedraw();
    });
  }
  document.getElementById('btn-tone-undo')?.addEventListener('click', toneUndo);
  document.getElementById('btn-tone-clear')?.addEventListener('click', toneClear);
  updateToneButtons();
}

function setTool(t) {
  tool = t;
  if (t === 'light') openLight();
  for (const b of document.querySelectorAll('#stage-tools [data-tool], #brush-box [data-tool]')) b.classList.toggle('on', b.dataset.tool === t);
  document.getElementById('stage-tools').dataset.tool = t;
  document.getElementById('canvas-holder')?.classList.toggle('knot-cursor', t === 'knot' || t === 'pith' || t === 'bark' || t === 'light');
  brushCursor = null;
  updateEraserButtons();
  if (woodPhotoOn()) updateWoodTools();
  requestRedraw();
}

/** Keltiske knuter med rutenett: kryssene kan slås av og på ved å trykke på arket. */
let viewToggleState = null;
/** Knappen «• Noder» på tegningen viser om nodene er på. */
function syncViewToggles() {
  const on = !!state.globals.showNodes;
  if (on === viewToggleState) return;
  viewToggleState = on;
  const b = document.getElementById('btn-show-nodes');
  if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
}

// ---------------------------------------------------------------- tråder i «Sammenhengende skisse»
// Trådene mellom fargeklattene vises stiplet, og kan beholdes, flyttes (dra), kobles om eller fjernes.
let threadSel = null; // { L, a, b } for valgt tråd
let threadRelink = false; // venter på trykk på en annen klatt
let threadDrag = null; // [x, y] i mm mens en tråd dras
const threadsEditable = () => currentGenerator().meta.id === 'connectedSketch' && !!result;
function allThreads() {
  const out = [];
  for (const l of result?.layers || []) for (const t of l.threads || []) out.push({ ...t, color: l.color, layerName: l.name, layerIndex: l.layerIndex });
  return out;
}
const sameThread = (t, q) => q && t.L === q.L && ((dist2(t.a, q.a) < 36 && dist2(t.b, q.b) < 36) || (dist2(t.a, q.b) < 36 && dist2(t.b, q.a) < 36));
function dist2(p, q) {
  return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
}
function selectedThread() {
  return threadSel ? allThreads().find((t) => sameThread(t, threadSel)) || null : null;
}
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function threadAt(mm, tolMm) {
  let best = null, bd = tolMm;
  for (const t of allThreads()) {
    for (let i = 1; i < t.path.length; i++) {
      const d = segDist(mm, t.path[i - 1], t.path[i]);
      if (d < bd) { bd = d; best = t; }
    }
  }
  return best;
}
/** Lagrer en endring for tråden (act: move, remove, relink, keep, eller reset for å ta den bort). */
function editThread(t, act, extra = {}) {
  if (!t) return;
  const params = currentParams();
  const list = String(params.threadEdits || '').split(';').filter(Boolean).filter((txt) => {
    const e = parseThreadEdits(txt)[0];
    return !e || !sameThread(e, t);
  });
  if (act !== 'reset') list.push(formatThreadEdit({ L: t.L, a: t.a, b: t.b, act, ...extra }));
  params.threadEdits = list.join(';');
  setKey(state.userSet, currentGenerator().meta.id, 'threadEdits', true);
  recordNow();
  if (act === 'remove') threadSel = null;
  threadRelink = false;
  scheduleRecompute();
  updateThreadTools();
}
function updateThreadTools() {
  const info = document.getElementById('thread-info');
  if (!info) return;
  const t = selectedThread();
  const edits = parseThreadEdits(currentParams().threadEdits || '');
  info.textContent = threadRelink
    ? tr('Trykk på klatten tråden skal kobles til.')
    : t
      ? `${tr('Valgt tråd:')} ${tr(t.layerName)}, ${t.lengthMm} mm`
      : tr('Trykk på en stiplet tråd for å velge den, eller dra den dit den skal gå.');
  for (const id of ['btn-thread-keep', 'btn-thread-relink', 'btn-thread-remove', 'btn-thread-layer']) {
    const b = document.getElementById(id);
    if (b) b.disabled = !t;
  }
  const reset = document.getElementById('btn-thread-reset');
  if (reset) reset.disabled = !t || !t.edit;
  const clear = document.getElementById('btn-thread-clear');
  if (clear) clear.disabled = !edits.length;
}

/** Liste i panelet: hvert lag med trådene sine, lengder, og om laget er én sammenhengende linje. */
function updateThreadBox() {
  let box = document.getElementById('thread-box');
  const layers = threadsEditable() ? (result?.layers || []).filter((l) => l.threads) : [];
  if (!layers.length) {
    if (box) box.remove();
    return;
  }
  if (!box) {
    box = document.createElement('div');
    box.id = 'thread-box';
    box.className = 'paint-key thread-box';
    document.getElementById('gen-params')?.after(box);
  }
  box.innerHTML = '';
  const h = document.createElement('div');
  h.className = 'param-heading';
  h.textContent = tr('Tråder mellom klattene');
  box.append(h);
  const ul = document.createElement('ul');
  for (const l of layers) {
    const li = document.createElement('li');
    const sw = document.createElement('i');
    sw.className = 'swatch';
    sw.style.background = l.color;
    const name = document.createElement('b');
    name.textContent = ` ${tr(l.name)} `;
    const ok = l.polylines.length === 1;
    const total = Math.round(l.threads.reduce((a, t) => a + t.lengthMm, 0));
    const txt = document.createElement('span');
    txt.textContent = ok
      ? tr(`én sammenhengende linje, ${l.threads.length} tråder, ${total} mm`)
      : tr('henger ikke sammen');
    if (!ok) txt.className = 'warn';
    li.append(sw, name, txt);
    if (l.droppedPatches?.length) {
      const d = document.createElement('span');
      d.className = 'muted';
      d.textContent = ` · ${tr(`${l.droppedPatches.length} klatter tatt ut`)}`;
      li.append(d);
    }
    const sub = document.createElement('div');
    sub.className = 'thread-list';
    l.threads.forEach((t, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'link';
      const tag = t.edit === 'move' ? ' ✎' : t.edit === 'relink' ? ' ⇄' : t.edit === 'keep' ? ' ✓' : '';
      b.textContent = `${i + 1}: ${t.lengthMm} mm${tag}`;
      if (sameThread(t, threadSel)) b.classList.add('on');
      b.addEventListener('click', () => {
        threadSel = { L: t.L, a: t.a, b: t.b };
        threadRelink = false;
        setTool('threads');
        updateThreadTools();
        updateThreadBox();
      });
      sub.append(b);
    });
    li.append(sub);
    ul.append(li);
  }
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = tr('Trykk «🧵 Tråder» på tegningen for å se trådene stiplet. Velg en tråd for å beholde, flytte, koble om eller fjerne den.');
  box.append(ul, explainBox(note));
}

// ---------------------------------------------------------------- lyskilden: en sol som dras på arket
/** Feltet for skyggelegging, når algoritmen har det og det kan brukes nå (core/light.js). */
function lightDef() {
  if (!result) return null;
  const { params } = currentGenerator().meta;
  const def = params.some((d) => d.key === 'lightHeightDeg') && params.find((d) => d.key === 'shade');
  return def && (typeof def.showIf !== 'function' || def.showIf(currentParams())) ? def : null;
}
/** Midten av arket er rett mot arket. Jo lenger ut, jo lavere står lyset. */
function lightRing() {
  const b = result.paper.boundsMm;
  return { x: b.x + b.w / 2, y: b.y + b.h / 2, r: Math.min(b.w, b.h) * 0.48 };
}
function openLight() {
  const def = lightDef();
  if (!def) return;
  if (currentParams().shade === 'none') {
    currentParams().shade = 'form';
    setKey(state.userSet, currentGenerator().meta.id, 'shade', true);
    endLight();
  }
  showLightInfo();
}
function showLightInfo() {
  const info = document.getElementById('light-info');
  const p = currentParams();
  if (info) info.textContent = `${Math.round(p.lightDeg)}°, ${tr('høyde')} ${Math.round(p.lightHeightDeg)}°`;
}
function moveLight([x, y]) {
  const c = lightRing();
  const [dx, dy] = [x - c.x, y - c.y];
  const far = Math.min(1, Math.hypot(dx, dy) / c.r);
  const p = currentParams();
  if (far > 0.02) p.lightDeg = (Math.round((Math.atan2(dx, -dy) * 180) / Math.PI) + 360) % 360;
  p.lightHeightDeg = Math.max(5, Math.min(90, Math.round((Math.acos(far) * 180) / Math.PI)));
  for (const key of ['lightDeg', 'lightHeightDeg']) setKey(state.userSet, currentGenerator().meta.id, key, true);
  showLightInfo();
  requestRedraw();
}
/** Når sola slippes: feltene i panelet følger med, og tegningen regnes ut på nytt. */
function endLight() {
  recordNow();
  buildGeneratorPanel();
  scheduleRecompute();
}
function drawLight(ctx, s) {
  if (!lightDef()) return;
  const c = lightRing();
  const p = currentParams();
  const far = Math.cos((p.lightHeightDeg * Math.PI) / 180) * c.r;
  const a = (p.lightDeg * Math.PI) / 180;
  const [x, y] = [c.x + Math.sin(a) * far, c.y - Math.cos(a) * far];
  ctx.save();
  ctx.lineWidth = 1.5 / s;
  ctx.strokeStyle = 'rgba(224,138,0,0.7)';
  ctx.setLineDash([6 / s, 5 / s]);
  ctx.beginPath();
  ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
  ctx.moveTo(x, y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 3 / s;
  ctx.strokeStyle = '#e08a00';
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const [u, v] = [Math.cos((k * Math.PI) / 4) / s, Math.sin((k * Math.PI) / 4) / s];
    ctx.moveTo(x + u * 15, y + v * 15);
    ctx.lineTo(x + u * 22, y + v * 22);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 11 / s, 0, Math.PI * 2);
  ctx.fillStyle = '#ffc83d';
  ctx.fill();
  ctx.lineWidth = 2 / s;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- årringer fra foto: marg, bark og før/etter
let woodSplit = 0; // så stor del av tegningen som viser bildet i stedet (0–1), bare på skjermen
let woodDrag = null; // { mm, i } mens et punkt dras (i = -1 for margen)
const woodPhotoOn = () => PHOTO_READERS.includes(currentGenerator().meta.id) && needsImage(currentGenerator(), currentParams()) && !!result && !!currentImage;
const woodReading = () => (woodPhotoOn() ? (result.layers || []).find((l) => l.photo)?.photo || null : null);

/** Hvor bildet ligger på arket. */
function imagePlacement() {
  const g = state.globals;
  const cr = cropRect(currentImage.width, currentImage.height, g);
  const own = woodReading()?.place; // med en fiktiv del er fotoet mindre enn arket
  if (own) return { cr, pl: own };
  return { cr, pl: computePlacement(cr.w, cr.h, result.paper.boundsMm, g) };
}
/** Punkt på arket (mm) → andel av hele bildet, eller null utenfor bildet. */
function mmToImageFraction([x, y]) {
  const { cr, pl } = imagePlacement();
  let u = (x - pl.x) / pl.w;
  const v = (y - pl.y) / pl.h;
  if (pl.flip) u = 1 - u;
  if (u < 0 || v < 0 || u > 1 || v > 1) return null;
  return [(cr.x + u * cr.w) / currentImage.width, (cr.y + v * cr.h) / currentImage.height];
}
function setWoodPoints(key, list) {
  currentParams()[key] = formatPoints(list);
  setKey(state.userSet, 'wood', key, true);
  recordNow();
  scheduleRecompute();
  updateWoodTools();
}
/** Punktene hører til ett bilde. */
function clearWoodPoints() {
  const params = state.paramsByGenerator.wood;
  if (params) Object.assign(params, { photoPithPoint: '', photoBarkPoints: '' });
}
/** Punktet som ligger under fingeren: -1 for margen, 0… for barken, null for ingen. */
function woodPointAt(mm, tolMm) {
  const read = woodReading();
  if (!read || read.plank || read.tree || read.web || read.leaf || read.seeds || read.cut || read.cone || read.cracks || read.cobbles || read.stone || read.water || read.beetle || read.lichen || read.shell || read.feather || read.bones || read.urchin) return null;
  const near = (q) => Math.hypot(q[0] - mm[0], q[1] - mm[1]) < tolMm;
  if (tool === 'pith') return near(read.pith) ? -1 : null;
  const i = read.bark.findIndex(near);
  return i < 0 ? null : i;
}
function woodTap(mm, hit) {
  const at = mmToImageFraction(mm);
  if (tool === 'pith') {
    if (at) setWoodPoints('photoPithPoint', [at]);
    return;
  }
  const list = parsePoints(currentParams().photoBarkPoints);
  if (hit != null) list.splice(hit, 1); // trykk på et punkt tar det bort
  else if (at) list.push(at);
  setWoodPoints('photoBarkPoints', list);
}
function woodMove(mm, i) {
  const at = mmToImageFraction(mm);
  if (!at) return;
  if (i < 0) return setWoodPoints('photoPithPoint', [at]);
  const list = parsePoints(currentParams().photoBarkPoints);
  list[i] = at;
  setWoodPoints('photoBarkPoints', list);
}

/** Bildet foran tegningen (før/etter), og punktene mens de settes. */
function drawWoodPhoto(ctx, s) {
  const read = woodReading();
  if (!read) return;
  const b = result.paper.boundsMm;
  if (woodSplit > 0 && imageCanvas) {
    const { cr, pl } = imagePlacement();
    const x = b.x + b.w * woodSplit;
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w * woodSplit, b.h);
    ctx.clip();
    ctx.save();
    ctx.translate(pl.flip ? pl.x + pl.w : pl.x, pl.y);
    if (pl.flip) ctx.scale(-1, 1);
    ctx.drawImage(imageCanvas, cr.x, cr.y, cr.w, cr.h, 0, 0, pl.w, pl.h);
    ctx.restore();
    ctx.restore();
    ctx.save();
    for (const [w, c] of [[4, 'rgba(255,255,255,0.9)'], [1.5, 'rgba(20,20,20,0.9)']]) {
      ctx.lineWidth = w / s;
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, b.y);
      ctx.lineTo(x, b.y + b.h);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (read.plank || read.tree || read.web || read.leaf || read.seeds || read.cut || read.cone || read.cracks || read.cobbles || read.stone || read.water || read.beetle || read.lichen || read.shell || read.feather || read.bones || read.urchin || (tool !== 'pith' && tool !== 'bark')) return;
  ctx.save();
  const dot = ([x, y], r, color) => {
    ctx.beginPath();
    ctx.arc(x, y, r / s, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2 / s;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  };
  read.bark.forEach((q, i) => dot(woodDrag?.i === i ? woodDrag.mm : q, 7, '#1c6ed6'));
  const c = woodDrag?.i === -1 ? woodDrag.mm : read.pith;
  dot(c, 8, read.ownPith ? '#c62828' : '#e08a00');
  ctx.restore();
}

function updateWoodTools() {
  const params = currentParams();
  const reset = document.getElementById('btn-wood-reset');
  if (reset) reset.disabled = !params.photoPithPoint && !params.photoBarkPoints;
  const info = document.getElementById('wood-info');
  if (!info) return;
  info.textContent = tool === 'pith'
    ? 'Trykk midt i margen.'
    : tool === 'bark'
      ? 'Trykk rett innenfor barken, gjerne flere steder rundt. Trykk på et punkt for å ta det bort.'
      : '';
}

/** Øverst i panelet: hva som ble lest, og testbildene programmet lager selv. */
function updateWoodBox() {
  const read = woodReading();
  let box = document.getElementById('wood-box');
  if (!read) {
    if (!PHOTO_READERS.includes(currentGenerator().meta.id) || !needsImage(currentGenerator(), currentParams())) box?.remove();
    return;
  }
  // Norsk tekst her; core/i18nDom.js oversetter den og bytter når språket byttes
  if (!box) {
    box = document.createElement('div');
    box.id = 'wood-box';
    box.className = 'brush-box wood-box';
    box.innerHTML = '<p class="wood-found"></p><p class="hint wood-help"></p><div class="param-heading">Prøv med et testbilde</div><div class="brush-row"></div><details class="explain"><summary>Forklaring</summary><p class="hint">Testbildene er regnet ut av programmet. Ingen foto er kopiert.</p></details>';
    document.getElementById('gen-params')?.before(box);
  }
  const cut = read.beetle ? 'beetle' : read.lichen ? 'lichen' : read.shell ? 'shell' : read.feather ? 'feather' : read.bones ? 'bones' : read.urchin ? 'urchin' : read.stone ? 'stone' : read.water ? 'water' : read.cracks ? 'cracks' : read.cobbles ? 'cobbles' : read.cut ? 'cut' : read.cone ? 'cone' : read.leaf ? 'leaf' : read.seeds ? 'seeds' : read.web ? 'web' : read.tree ? 'tree' : read.plank ? 'plank' : 'end';
  if (box.dataset.cut !== cut) {
    box.dataset.cut = cut;
    const row = box.querySelector('.brush-row');
    row.innerHTML = '';
    for (const t of WOOD_TESTS.filter((q) => q.cut === cut)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t.name;
      b.addEventListener('click', () => {
        const img = imageFromPixels(t.make(), t.name);
        woodDemoAuto = false;
        clearWoodPoints();
        setImage(img);
        rememberImage(img);
        scheduleRecompute();
      });
      row.append(b);
    }
  }
  const clear = `Tydelighet: ${Math.round(read.clarity * 100)} %`;
  if (read.leaf || read.seeds || read.cut || read.cone || read.cracks || read.cobbles || read.stone || read.water || read.beetle || read.lichen || read.shell || read.feather || read.bones || read.urchin) {
    box.querySelector('.wood-found').textContent = read.leaf ? `Fant ${read.veins} kraftige nerver. ${clear}` : read.cut || read.cone || read.cracks || read.cobbles || read.stone || read.water || read.beetle || read.lichen || read.shell || read.feather || read.bones || read.urchin ? `Fant ${read.veins} tydelige linjer. ${clear}` : `Fant ${read.branches} stilker og ${read.shapes} frø eller kapsler. ${clear}`;
    const note = box.querySelector('.wood-help');
    const weak = read.clarity < (read.leaf ? 0.3 : read.cut || read.cone || read.cracks || read.cobbles ? 0.45 : read.stone || read.water || read.beetle || read.lichen || read.shell || read.feather || read.bones || read.urchin ? 0.25 : 0.6);
    note.classList.toggle('warn', weak);
    if (read.leaf) note.textContent = weak
      ? 'Nervene er utydelige i dette bildet. Hold bladet mot lyset, beskjær bildet tettere, eller øk følsomheten.'
      : 'Mangler det fine nettet, velges nivå 4. Rusk fjernes med «Viskelær» på tegningen.';
    else if (read.cut || read.cone || read.cracks || read.cobbles || read.stone || read.water || read.beetle || read.lichen || read.shell || read.feather || read.bones || read.urchin) note.textContent = weak
      ? 'Linjene er utydelige i dette bildet. Ta det i jevnt lys mot en rolig bakgrunn, beskjær det tettere, eller øk følsomheten.'
      : 'Dra «Foto / tegning» for å se bildet mot tegningen. Skygger og flekker fjernes med «Viskelær» på tegningen.';
    else note.textContent = weak
      ? 'Plantene skiller seg lite fra bakgrunnen. Et foto mot lys himmel eller snø virker best.'
      : 'Dra «Foto / tegning» for å se bildet mot tegningen. Rusk fjernes med «Viskelær» på tegningen.';
    return;
  }
  if (read.web) {
    box.querySelector('.wood-found').textContent = `Fant ${read.spokes} eiker. ${clear}`;
    const note = box.querySelector('.wood-help');
    note.classList.toggle('warn', read.clarity < 0.6);
    note.textContent = read.clarity < 0.6
      ? 'Trådene er utydelige i dette bildet. Beskjær det tettere rundt nettet, eller prøv en annen tykkelse på tråden under «Alle innstillinger».'
      : 'Strå og kvister fjernes med «Viskelær» på tegningen. Dra «Foto / tegning» for å se bildet mot tegningen.';
    return;
  }
  if (read.tree) {
    box.querySelector('.wood-found').textContent = currentParams().style === 'silhouette' ? `Fant ${read.holes} lysåpninger. ${clear}` : `Fant ${read.branches} greiner. ${clear}`;
    const note = box.querySelector('.wood-help');
    note.classList.toggle('warn', read.clarity < 0.6);
    note.textContent = read.clarity < 0.6
      ? 'Treet skiller seg lite fra bakgrunnen. Hus og andre trær bak kan tas bort med «Viskelær» på tegningen, eller bildet kan beskjæres tettere.'
      : 'Hus, stolper og andre trær fjernes med «Viskelær» på tegningen. Dra «Foto / tegning» for å se bildet mot tegningen.';
    return;
  }
  box.querySelector('.wood-found').textContent = read.plank ? `Fant ${read.rings} linjer. ${clear}` : `Fant ${read.rings} årringer. ${clear}`;
  const help = box.querySelector('.wood-help');
  const weak = read.clarity < 0.6;
  help.classList.toggle('warn', weak);
  if (read.plank) {
    help.textContent = weak
      ? 'Fibrene er utydelige i dette bildet. Beskjær det tettere, sett fiberretningen selv, eller velg jevne linjer langs fibrene.'
      : 'Skygger, råte og merkelapper fjernes med «Viskelær» på tegningen. Dra «Foto / tegning» for å se bildet mot tegningen.';
  } else {
    help.textContent = weak
      ? 'Årringene er utydelige i dette bildet, så noen linjer kan være feil. Sett margen selv med «◎ Marg» på tegningen, beskjær bildet tettere, eller prøv den blå kanalen under «Alle innstillinger».'
      : 'Sitter margen eller barken feil, trykker du «◎ Marg» eller «◌ Bark» på tegningen og setter punktene selv. Dra «Foto / tegning» for å se bildet mot tegningen.';
  }
}

/** Forsterk og Demp øverst i panelet for algoritmer som har meta.brushInPanel, så de er lette å finne. */
function updateBrushBox() {
  const old = document.getElementById('brush-box');
  if (!currentGenerator().meta.brushInPanel || !currentImage) {
    old?.remove();
    return;
  }
  if (old) return;
  // Norsk tekst her; core/i18nDom.js oversetter den og bytter når språket byttes
  const box = document.createElement('div');
  box.id = 'brush-box';
  box.className = 'brush-box';
  const h = document.createElement('div');
  h.className = 'param-heading';
  h.textContent = 'Forsterk eller demp deler av tegningen';
  const row = document.createElement('div');
  row.className = 'brush-row';
  for (const [t, label] of [['tone-up', '✚ Forsterk'], ['tone-down', '− Demp'], ['tone-erase', '○ Fjern maling']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.tool = t;
    b.textContent = label;
    b.classList.toggle('on', tool === t);
    b.addEventListener('click', () => setTool(tool === t ? 'view' : t));
    row.append(b);
  }
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = 'Velg et verktøy og mal rett på tegningen. Bare området du maler på, endres. Størrelse, styrke og myk kant stilles under tegningen.';
  box.append(h, row, explainBox(note));
  document.getElementById('gen-params')?.before(box);
}

function knotEditable() {
  const gen = currentGenerator();
  if (gen.meta.id !== 'celticKnot') return false;
  const l = currentParams().layout;
  return l !== 'spiral' && l !== 'key';
}

function updateStageToolsVisibility() {
  const el = document.getElementById('stage-tools');
  const img = stackUsesImage();
  el.classList.toggle('has-image', img);
  const knot = knotEditable();
  el.classList.toggle('has-knot', knot);
  const kc = document.getElementById('knot-edit-count');
  if (kc) {
    const n = String(currentParams().tapEdits || '').split(';').filter(Boolean).length;
    kc.textContent = n ? `${n} endret` : '';
    document.getElementById('btn-knot-clear').disabled = !n;
  }
  if (!img && (tool === 'image' || tool === 'erase' || tool === 'restore' || toneTool())) setTool('view');
  if (!knot && tool === 'knot') setTool('view');
  const thr = threadsEditable();
  el.classList.toggle('has-threads', thr);
  if (!thr && tool === 'threads') setTool('view');
  if (thr) updateThreadTools();
  updateCoalTools();
  const lit = lightDef();
  el.classList.toggle('has-light', !!lit);
  if (!lit && tool === 'light') setTool('view');
  const wood = woodPhotoOn();
  el.classList.toggle('has-wood', wood);
  const plank = currentParams().photoCut === 'plank' || !!PHOTO_KINDS[currentGenerator().meta.id];
  el.classList.toggle('has-plank', wood && plank);
  if ((!wood || plank) && (tool === 'pith' || tool === 'bark')) setTool('view');
  if (wood) updateWoodTools();
}

/** Trykk på et kryss: bruddet slås av eller på (trykk igjen for å angre, eller bruk Angre). */
function knotTap(mm) {
  if (!result || !knotEditable()) return;
  const params = currentParams();
  const b = result.paper.boundsMm;
  const key = celticEdgeAt(params, b, mm, shapeWallFor(state.globals, b, state.globals.seed >>> 0, true));
  if (!key) return;
  const list = String(params.tapEdits || '').split(';').filter(Boolean);
  const i = list.indexOf(key);
  if (i >= 0) list.splice(i, 1);
  else list.push(key);
  params.tapEdits = list.join(';');
  setKey(state.userSet, currentGenerator().meta.id, 'tapEdits', true);
  scheduleRecompute();
}

function bindStageTools() {
  const holder = document.getElementById('canvas-holder');
  const pointers = new Map();
  let gesture = null;

  const local = (e) => {
    const r = holder.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const pinchInfo = () => {
    const pts = [...pointers.values()];
    const [a, b] = pts;
    return { d: Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  };

  const startSingle = (pt, e) => {
    const panButton = e.pointerType === 'mouse' && (e.button === 1 || e.button === 2);
    if (tool === 'view' || panButton) {
      gesture = { type: 'pan', last: pt };
    } else if (tool === 'threads') {
      const mm = screenToMm(pt[0], pt[1]);
      const { s: sc } = viewTransform();
      const hit = threadAt(mm, 10 / sc);
      if (threadRelink) gesture = { type: 'thread-relink', start: pt, last: pt };
      else if (hit) gesture = { type: 'thread-drag', t: hit, start: pt, last: pt, moved: false };
      else gesture = { type: 'knot-tap', start: pt, last: pt, threads: true };
    } else if (tool === 'light') {
      gesture = { type: 'light', start: pt, last: pt };
      moveLight(screenToMm(pt[0], pt[1]));
    } else if (tool === 'pith' || tool === 'bark') {
      const hit = woodPointAt(screenToMm(pt[0], pt[1]), 14 / viewTransform().s);
      gesture = { type: 'wood-point', start: pt, last: pt, hit, moved: false };
    } else if (tool === 'knot') {
      // Et kort trykk endrer krysset; drar man, flyttes visningen i stedet
      gesture = { type: 'knot-tap', start: pt, last: pt };
    } else if (tool === 'image') {
      gesture = { type: 'move-image', start: pt, ox: state.globals.offsetXMm ?? 0, oy: state.globals.offsetYMm ?? 0, changed: false };
    } else if (tool === 'erase-lines' || tool === 'erase-whole') {
      const mm = screenToMm(pt[0], pt[1]);
      const before = (state.globals.eraseMarks || []).slice();
      gesture = { type: 'line-erase', last: mm, before };
      addEraseMark(mm);
      brushCursor = mm;
      requestRedraw();
    } else if (toneTool()) {
      if (!tone.mask) return;
      const snapshot = tone.mask.data.slice();
      tone.cov.fill(0);
      const mm = screenToMm(pt[0], pt[1]);
      const pressure = penPressure(e);
      gesture = { type: 'tone', last: mm, snapshot };
      paintToneAt(mm, mm, snapshot, pressure);
      brushCursor = mm;
      requestRedraw();
    } else {
      if (!eraser.mask) return;
      const snapshot = eraser.mask.data.slice();
      const mm = screenToMm(pt[0], pt[1]);
      gesture = { type: 'paint', last: mm, snapshot, value: tool === 'erase' ? 1 : 0 };
      paintAt(mm, mm, gesture.value);
      brushCursor = mm;
      requestRedraw();
    }
  };

  const ERASING_TOOLS = new Set(['erase', 'restore', 'erase-lines', 'erase-whole', 'tone-up', 'tone-down', 'tone-erase']);
  // Apple Pencil: trykket styrer styrken (lett trykk = svakere). Finger og mus gir full styrke.
  const penPressure = (e) => (e?.pointerType === 'pen' && e.pressure > 0 ? Math.min(1, 0.25 + e.pressure * 0.9) : 1);
  const commitPending = () => {
    if (gesture?.type !== 'pending') return;
    clearTimeout(gesture.timer);
    const { start, ev } = gesture;
    gesture = null;
    if (pointers.size === 1) startSingle(start, ev);
  };

  holder.addEventListener('contextmenu', (e) => e.preventDefault());
  holder.addEventListener('pointerdown', (e) => {
    if (!result) return;
    try { holder.setPointerCapture?.(e.pointerId); } catch {}
    const pt = local(e);
    pointers.set(e.pointerId, pt);
    if (pointers.size === 1) {
      // Berøring med viskeverktøy: vent litt før noe viskes, så en finger nummer to (klyping for zoom)
      // rekker å komme. Da viskes ingenting.
      if (e.pointerType === 'touch' && ERASING_TOOLS.has(tool)) {
        const ev = { pointerType: e.pointerType, button: e.button, pressure: e.pressure };
        gesture = { type: 'pending', start: pt, ev, timer: setTimeout(() => commitPending(), 160) };
      } else startSingle(pt, e);
    } else if (pointers.size === 2) {
      // To fingre: avbryt et påbegynt visk eller penselstrøk og start klyping
      if (gesture?.type === 'pending') clearTimeout(gesture.timer);
      if (gesture?.type === 'line-erase') {
        state.globals.eraseMarks = gesture.before;
        refreshAfterErase();
      }
      if (gesture?.type === 'paint') {
        eraser.mask.data.set(gesture.snapshot);
        recount(eraser.mask);
        rebuildEraserCanvas();
        eraser.version++;
      }
      if (gesture?.type === 'tone') {
        tone.mask.data.set(gesture.snapshot);
        countTone(tone.mask);
        tone.version++;
      }
      const { d, m } = pinchInfo();
      gesture =
        tool === 'image'
          ? { type: 'pinch-image', d0: d, m0: m, zoom0: state.globals.zoom ?? 1, ox: state.globals.offsetXMm ?? 0, oy: state.globals.offsetYMm ?? 0 }
          : { type: 'pinch-view', d0: d, m0: m, zoom0: view.zoom, panX0: view.panX, panY0: view.panY };
      brushCursor = null;
      requestRedraw();
    }
  });

  holder.addEventListener('pointermove', (e) => {
    const pt = local(e);
    if ((tool === 'erase' || tool === 'restore' || toneTool()) && result) {
      brushCursor = screenToMm(pt[0], pt[1]);
      if (!gesture) requestRedraw();
    }
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, pt);
    if (gesture?.type === 'pending' && Math.hypot(pt[0] - gesture.start[0], pt[1] - gesture.start[1]) > 10) commitPending();
    if (!gesture || gesture.type === 'pending') return;
    const { s } = viewTransform();
    if ((gesture.type === 'knot-tap' || gesture.type === 'thread-relink') && Math.hypot(pt[0] - gesture.start[0], pt[1] - gesture.start[1]) > 8) {
      gesture = { type: 'pan', last: gesture.last };
    }
    if (gesture.type === 'light') {
      moveLight(screenToMm(pt[0], pt[1]));
      return;
    }
    if (gesture.type === 'wood-point') {
      if (Math.hypot(pt[0] - gesture.start[0], pt[1] - gesture.start[1]) > 8) gesture.moved = true;
      if (gesture.moved && gesture.hit == null) gesture = { type: 'pan', last: gesture.last };
      else if (gesture.moved) {
        woodDrag = { mm: screenToMm(pt[0], pt[1]), i: gesture.hit };
        requestRedraw();
        return;
      }
    }
    if (gesture.type === 'thread-drag') {
      if (Math.hypot(pt[0] - gesture.start[0], pt[1] - gesture.start[1]) > 6) gesture.moved = true;
      if (gesture.moved) {
        threadDrag = screenToMm(pt[0], pt[1]);
        requestRedraw();
      }
      return;
    }
    if (gesture.type === 'pan') {
      view.panX += pt[0] - gesture.last[0];
      view.panY += pt[1] - gesture.last[1];
      gesture.last = pt;
      requestRedraw();
    } else if (gesture.type === 'move-image') {
      const sign = 1;
      setGlobal('offsetXMm', gesture.ox + (sign * (pt[0] - gesture.start[0])) / s);
      setGlobal('offsetYMm', gesture.oy + (pt[1] - gesture.start[1]) / s);
      gesture.changed = true;
      requestRedraw();
    } else if (gesture.type === 'line-erase') {
      const mm = screenToMm(pt[0], pt[1]);
      // Fyll inn merker langs strøket så det ikke blir hull
      const step = Math.max(0.3, brushMm() / 4);
      const d = Math.hypot(mm[0] - gesture.last[0], mm[1] - gesture.last[1]);
      if (d >= step) {
        const n = Math.ceil(d / step);
        for (let k = 1; k <= n; k++) addEraseMark([gesture.last[0] + ((mm[0] - gesture.last[0]) * k) / n, gesture.last[1] + ((mm[1] - gesture.last[1]) * k) / n], false);
        gesture.last = mm;
        refreshAfterErase();
      }
      brushCursor = mm;
      requestRedraw();
    } else if (gesture.type === 'paint') {
      const mm = screenToMm(pt[0], pt[1]);
      paintAt(gesture.last, mm, gesture.value);
      gesture.last = mm;
      requestRedraw();
    } else if (gesture.type === 'tone') {
      const mm = screenToMm(pt[0], pt[1]);
      paintToneAt(gesture.last, mm, gesture.snapshot, penPressure(e));
      gesture.last = mm;
      brushCursor = mm;
      requestRedraw();
    } else if (gesture.type === 'pinch-view' && pointers.size >= 2) {
      const { d, m } = pinchInfo();
      const z = Math.max(0.5, Math.min(24, gesture.zoom0 * (d / gesture.d0)));
      // Punktet under fingrene ved start følger fingrene
      const qx = (gesture.m0[0] - gesture.panX0) / gesture.zoom0;
      const qy = (gesture.m0[1] - gesture.panY0) / gesture.zoom0;
      view.zoom = z;
      view.panX = m[0] - qx * z;
      view.panY = m[1] - qy * z;
      updateZoomLabel();
      requestRedraw();
    } else if (gesture.type === 'pinch-image' && pointers.size >= 2) {
      const { d, m } = pinchInfo();
      setGlobal('zoom', Math.max(0.2, Math.min(8, gesture.zoom0 * (d / gesture.d0))));
      setGlobal('offsetXMm', gesture.ox + (m[0] - gesture.m0[0]) / s);
      setGlobal('offsetYMm', gesture.oy + (m[1] - gesture.m0[1]) / s);
      gesture.changed = true;
      requestRedraw();
    }
  });

  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size > 0) {
      // Fra to fingre til én: fortsett som panorering (ikke mal ved et uhell)
      if (gesture && gesture.type.startsWith('pinch')) {
        const imageGesture = gesture.type === 'pinch-image';
        gesture = imageGesture ? { type: 'idle-image', changed: true } : { type: 'idle' };
      }
      return;
    }
    // Et kort trykk med ett viskeverktøy: visk på stedet
    if (gesture?.type === 'pending') {
      const start = gesture.start;
      clearTimeout(gesture.timer);
      gesture = null;
      if (e.type === 'pointerup') startSingle(start, { pointerType: 'touch', button: 0 });
    }
    if (gesture?.type === 'knot-tap') {
      if (gesture.threads) {
        threadSel = null;
        updateThreadTools();
        updateThreadBox();
        requestRedraw();
      } else knotTap(screenToMm(gesture.start[0], gesture.start[1]));
    }
    if (gesture?.type === 'light') endLight();
    if (gesture?.type === 'wood-point') {
      if (woodDrag) woodMove(woodDrag.mm, woodDrag.i);
      else woodTap(screenToMm(gesture.start[0], gesture.start[1]), gesture.hit);
      woodDrag = null;
      requestRedraw();
    }
    if (gesture?.type === 'thread-drag') {
      const t = gesture.t;
      threadSel = { L: t.L, a: t.a, b: t.b };
      if (gesture.moved && threadDrag) editThread(t, 'move', { via: threadDrag });
      threadDrag = null;
      updateThreadTools();
      updateThreadBox();
      requestRedraw();
    }
    if (gesture?.type === 'thread-relink') {
      const t = selectedThread();
      if (t) editThread(t, 'relink', { via: screenToMm(gesture.start[0], gesture.start[1]) });
      threadRelink = false;
      updateThreadTools();
    }
    if (gesture?.type === 'line-erase') {
      lineEraseHistory.push(gesture.before);
      if (lineEraseHistory.length > 30) lineEraseHistory.shift();
      updateEraserButtons();
      saveState();
    }
    if (gesture?.type === 'tone') {
      countTone(tone.mask);
      tone.history.push(gesture.snapshot);
      if (tone.history.length > 20) tone.history.shift();
      updateToneButtons();
      scheduleRecompute();
    }
    if (gesture?.type === 'paint') {
      eraser.history.push(gesture.snapshot);
      if (eraser.history.length > 20) eraser.history.shift();
      updateEraserButtons();
      scheduleRecompute();
    }
    if ((gesture?.type === 'move-image' || gesture?.type === 'pinch-image' || gesture?.type === 'idle-image') && gesture.changed) {
      saveState();
      scheduleRecompute();
    }
    gesture = null;
  };
  holder.addEventListener('pointerup', end);
  holder.addEventListener('pointercancel', end);
  holder.addEventListener('pointerleave', () => {
    if (!pointers.size && brushCursor) {
      brushCursor = null;
      requestRedraw();
    }
  });

  holder.addEventListener(
    'wheel',
    (e) => {
      if (!result) return;
      e.preventDefault();
      const [fx, fy] = local(e);
      const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      if (tool === 'image') {
        setGlobal('zoom', Math.max(0.2, Math.min(8, (state.globals.zoom ?? 1) * f)));
        requestRedraw();
        clearTimeout(bindStageTools.wheelTimer);
        bindStageTools.wheelTimer = setTimeout(() => {
          saveState();
          scheduleRecompute();
        }, 250);
      } else {
        zoomViewAt(fx, fy, view.zoom * f);
      }
    },
    { passive: false }
  );

  const center = () => [holder.clientWidth / 2, holder.clientHeight / 2];
  document.getElementById('btn-zoom-in').addEventListener('click', () => zoomViewAt(...center(), view.zoom * 1.4));
  document.getElementById('btn-zoom-out').addEventListener('click', () => zoomViewAt(...center(), view.zoom / 1.4));
  document.getElementById('btn-zoom-fit').addEventListener('click', fitToDrawing);
  document.getElementById('btn-zoom-page').addEventListener('click', resetView);
  // Visningsvalg på tegningen: noder av/på (samme valg som «Vis noder» i panelet)
  const nodeBtn = document.getElementById('btn-show-nodes');
  nodeBtn?.addEventListener('click', () => {
    setGlobal('showNodes', !state.globals.showNodes);
    saveState();
    syncViewToggles();
    requestRedraw();
  });
  document.getElementById('btn-stage-sim')?.addEventListener('click', () => (simRun.playing ? simPause() : simPlay()));
  for (const b of document.querySelectorAll('#stage-tools [data-tool]')) b.addEventListener('click', () => setTool(b.dataset.tool));
  const size = document.getElementById('eraser-size');
  const sizeOut = document.getElementById('eraser-size-out');
  size.value = brushMm();
  sizeOut.textContent = `${brushMm()} mm`;
  const sizeFill = () => size.style.setProperty('--fill', `${((size.value - size.min) / (size.max - size.min)) * 100}%`);
  sizeFill();
  size.addEventListener('input', () => {
    sizeFill();
    state.globals.eraserSizeMm = parseFloat(size.value);
    sizeOut.textContent = `${size.value} mm`;
    saveState();
    requestRedraw();
  });
  bindToneControls();
  document.getElementById('btn-erase-undo').addEventListener('click', eraserUndo);
  document.getElementById('btn-erase-clear').addEventListener('click', eraserClear);
  document.getElementById('btn-erase-shrink')?.addEventListener('click', eraserShrink);
  document.getElementById('btn-erase-done').addEventListener('click', () => setTool('view'));
  const thrBtn = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);
  thrBtn('btn-thread-keep', () => editThread(selectedThread(), 'keep'));
  thrBtn('btn-thread-remove', () => editThread(selectedThread(), 'remove', { drop: 'drop' }));
  thrBtn('btn-thread-layer', () => editThread(selectedThread(), 'remove', { drop: 'layer' }));
  thrBtn('btn-thread-reset', () => editThread(selectedThread(), 'reset'));
  thrBtn('btn-thread-relink', () => {
    if (!selectedThread()) return;
    threadRelink = true;
    updateThreadTools();
    requestRedraw();
  });
  thrBtn('btn-thread-clear', () => {
    currentParams().threadEdits = '';
    threadSel = null;
    threadRelink = false;
    recordNow();
    scheduleRecompute();
    updateThreadTools();
  });
  document.getElementById('wood-split')?.addEventListener('input', (e) => {
    woodSplit = e.target.value / 100;
    requestRedraw();
  });
  document.getElementById('btn-wood-reset')?.addEventListener('click', () => {
    clearWoodPoints();
    recordNow();
    scheduleRecompute();
    updateWoodTools();
  });
  document.getElementById('btn-knot-clear')?.addEventListener('click', () => {
    if (!knotEditable()) return;
    currentParams().tapEdits = '';
    scheduleRecompute();
  });
  updateZoomLabel();
  updateEraserButtons();
  updateStageToolsVisibility();
}

// ---------------------------------------------------------------- oppstart
function init() {
  // Egen fargesirkel for alle fargevalg (Urtica 25. des.)
  installColorWheel(tr);
  setupPhotoDialog();
  if (typeof window.p5 !== 'function') {
    document.getElementById('canvas-holder').innerHTML =
      '<p style="padding:2rem;color:#f88">Klarte ikke å laste p5.js. Last siden på nytt.</p>';
  }
  buildThemeSection();
  buildPrivacySection();
  buildCreditsSection();
  setupOfflineSection();
  setupCompare();
  buildGeneratorSelect();
  buildGeneratorPanel();
  buildGlobalPanel();
  buildImagePanel();
  buildMapPanel();
  buildAudioPanel();
  buildModelPanel();
  buildVectorPanel();
  buildFontPanel();
  updateImagePanelVisibility();
  bindTopControls();
  bindPresetControls();
  bindFeedback();
  showStartPage();
  applyCodeFromLink();
  bindHistoryControls();
  bindUiLevel();
  bindHelpToggle();
  bindSettingsSearch();
  bindStackControls();
  bindStageTools();
  document.getElementById('coal-view').addEventListener('click', (e) => {
    const b = e.target.closest('[data-coal-view]');
    if (!b) return;
    if (simRun.on) simStop();
    coalRun.view = b.dataset.coalView;
    updateCoalTools();
    requestRedraw();
  });
  document.getElementById('btn-coal-prev').addEventListener('click', () => {
    stopCoal();
    const coal = coalData();
    if (coal) setCoalTurn(coalRun.turn == null ? turnCount(coal) : coalRun.turn - 1);
  });
  document.getElementById('btn-coal-next').addEventListener('click', () => {
    stopCoal();
    setCoalTurn(coalRun.turn == null ? 1 : coalRun.turn + 1);
  });
  document.getElementById('btn-coal-play').addEventListener('click', playCoal);
  bindLanguage();
  bindPanelTop();
  bindTooltipToggle();
  bindInstall();
  bindGuide();
  bindUpdateCheck();
  bindFirefoxPdfNote();
  bindDesignName();
  bindPanelResizer();
  if (typeof window.p5 === 'function') p5inst = createSketch(document.getElementById('canvas-holder'));
  recompute();
}

/** Språkvalg øverst: norsk, dansk, engelsk, svensk eller tysk. Huskes på enheten. */
function bindLanguage() {
  let lang = 'nb';
  try {
    lang = localStorage.getItem('penplotter-lang') || (navigator.language || '').slice(0, 2);
  } catch {}
  if (lang === 'no' || lang === 'nn') lang = 'nb';
  if (!LANGS.includes(lang)) lang = 'nb';
  const sel = document.getElementById('lang-select');
  if (sel) {
    sel.innerHTML = '';
    for (const l of LANGS) {
      const o = document.createElement('option');
      o.value = l;
      o.textContent = LANG_NAMES[l];
      sel.append(o);
    }
    sel.value = lang;
    sel.addEventListener('change', () => {
      try {
        localStorage.setItem('penplotter-lang', sel.value);
      } catch {}
      applyLanguage(sel.value);
      // Signaturens dato følger språket
      if (state.globals.showSignature) scheduleRecompute();
    });
  }
  applyLanguage(lang);
}

function applyLanguage(lang) {
  setLang(lang);
  document.documentElement.lang = lang;
  translateDocument();
  if (result) {
    updateCoalTools();
    updateCoalBox();
  }
  markGuideLang();
  showInstallHere();
}

init();

/**
 * «🎤 Snakk inn»: tale til tekst med nettleserens talegjenkjenning (Chrome, Edge, Safari på Mac).
 * Lyden sendes til nettleserens leverandør (Google, Microsoft eller Apple) for å tolkes. På iPad
 * brukes mikrofonknappen på tastaturet (diktering) i tekstfeltet i stedet.
 */
function speechButton(input, onText) {
  const box = document.createElement('div');
  box.className = 'speech-row';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'speech-btn';
  btn.textContent = '🎤 Snakk inn';
  const note = document.createElement('div');
  note.className = 'speech-note';
  note.textContent = 'Personvern: talegjenkjenningen sender lyden til nettleserens leverandør (Google, Microsoft eller Apple). Ingen lyd lagres i appen.';
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  let rec = null;
  btn.addEventListener('click', () => {
    if (!SR) {
      note.textContent = 'Denne nettleseren har ikke talegjenkjenning. På iPad: trykk i tekstfeltet og bruk mikrofonknappen på tastaturet (diktering). På PC: bruk Chrome eller Edge.';
      input.focus();
      return;
    }
    if (rec) {
      rec.stop();
      return;
    }
    rec = new SR();
    const lang = document.documentElement.lang || 'nb';
    rec.lang = LANG_LOCALES[lang] || 'nb-NO';
    rec.interimResults = true;
    rec.continuous = false;
    const before = input.value.trim();
    btn.textContent = '⏹ Stopp';
    btn.classList.add('active');
    rec.onresult = (e) => {
      const said = Array.from(e.results, (r) => r[0].transcript).join(' ').trim();
      input.value = before ? `${before} ${said}` : said;
      if (e.results[e.results.length - 1].isFinal) onText(input.value);
    };
    rec.onerror = (e) => {
      note.textContent = e.error === 'not-allowed' ? 'Mikrofonen er ikke tillatt her. Gi nettleseren lov til å bruke mikrofonen, eller skriv teksten. På iPad: trykk i tekstfeltet og bruk mikrofonknappen på tastaturet (diktering).' : `Talegjenkjenningen stoppet (${e.error}).`;
    };
    rec.onend = () => {
      btn.textContent = '🎤 Snakk inn';
      btn.classList.remove('active');
      rec = null;
      onText(input.value);
    };
    try {
      rec.start();
    } catch {
      rec = null;
    }
  });
  box.append(btn, note);
  return box;
}
