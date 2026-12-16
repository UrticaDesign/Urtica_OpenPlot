// sketch.js
// Hovedkontroller: p5.js i instansmodus, dynamisk parameter-UI, seed-kontroll og eksport.
// p5 brukes kun til forhåndsvisning (og PNG). SVG bygges direkte fra polylinjene.

import { GENERATORS, getGenerator, defaultParams } from './generators/index.js';
import { GLOBAL_SECTIONS, PREVIEW_ONLY_KEYS, defaultGlobals } from './core/settings.js';
import { runPipeline, DEFAULT_LAYER_COLORS } from './core/pipeline.js';
import { exportSVG, buildFilename } from './core/svgExporter.js';
import { PAPER_BACKGROUNDS, defaultMargin } from './core/paper.js';
import { randomSeed } from './core/prng.js';
import { saveFile } from './core/download.js';
import { listPresets, getPreset, savePreset, deletePreset, makePreset, parsePresetText } from './core/presetManager.js';
import { exportPDF, describeImage, dataUrlToBytes } from './core/pdfExporter.js';
import { PlotWorkerClient } from './core/workerClient.js';
import { IMAGE_SECTION, computePlacement, cropRect } from './core/imageSampler.js';
import { loadImageFile, createDemoImage } from './core/imageLoader.js';

const STORAGE_KEY = 'penplotter-generator:v1';
const MARGIN_KEYS = ['marginTopMm', 'marginRightMm', 'marginBottomMm', 'marginLeftMm'];

// ---------------------------------------------------------------- tilstand
const state = loadState();
let result = null; // { paper, layers, stats, timing }
let p5inst = null;
let recomputeQueued = false;
const client = new PlotWorkerClient();
let currentImage = null; // { id, name, data, width, height, thumbnail }
let imageCanvas = null; // for bilde-underlaget i forhåndsvisningen
let busyTimer = null;

function loadState() {
  const base = {
    generatorId: GENERATORS[0].meta.id,
    paramsByGenerator: {},
    globals: defaultGlobals(),
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) {
      base.generatorId = saved.generatorId || base.generatorId;
      base.paramsByGenerator = saved.paramsByGenerator || {};
      base.globals = { ...base.globals, ...(saved.globals || {}) };
    }
  } catch {
    /* ignorer ødelagt lagring */
  }
  for (const g of GENERATORS) {
    base.paramsByGenerator[g.meta.id] = { ...defaultParams(g), ...(base.paramsByGenerator[g.meta.id] || {}) };
  }
  return base;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* lagring er valgfritt */
  }
}

const currentGenerator = () => getGenerator(state.generatorId);
const currentParams = () => state.paramsByGenerator[state.generatorId];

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
  const gen = currentGenerator();
  if (gen.meta.usesImage && !currentImage) setImage(createDemoImage());
  const request = {
    generatorId: state.generatorId,
    params: { ...currentParams() },
    globals: { ...state.globals },
    image: gen.meta.usesImage && currentImage
      ? { id: currentImage.id, data: currentImage.data, width: currentImage.width, height: currentImage.height }
      : null,
  };
  // Vis fremdrift bare hvis beregningen tar litt tid
  clearTimeout(busyTimer);
  busyTimer = setTimeout(() => setBusy(true, 0), 150);
  try {
    result = await client.run(request, (v) => setBusy(true, v));
  } catch (err) {
    if (err && err.cancelled) return; // erstattet av en nyere jobb eller avbrutt
    console.error('[penplotter] Feil i generator:', err);
    result = null;
  }
  clearTimeout(busyTimer);
  setBusy(false);
  updateStats();
  updateLegend();
  saveState();
  if (p5inst) p5inst.redraw();
}

function setBusy(on, value = 0) {
  const el = document.getElementById('busy');
  el.hidden = !on;
  if (on) document.getElementById('busy-bar').style.width = `${Math.round(value * 100)}%`;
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
  if (!currentImage || !state.globals.autoOrientation || !currentGenerator().meta.usesImage) return;
  const c = cropRect(currentImage.width, currentImage.height, state.globals);
  const want = c.w > c.h * 1.02 ? 'landscape' : 'portrait';
  if (state.globals.orientation !== want) setGlobal('orientation', want);
}

function setImage(img) {
  currentImage = img;
  imageCanvas = document.createElement('canvas');
  imageCanvas.width = img.width;
  imageCanvas.height = img.height;
  imageCanvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  applyAutoOrientation();
  const thumb = document.getElementById('image-thumb');
  thumb.src = img.thumbnail;
  document.getElementById('image-name').textContent =
    img.name === 'demo' ? 'Demobilde (last opp ditt eget)' : `${img.name} · ${img.width}×${img.height}`;
}

async function handleImageFile(file) {
  if (!file) return;
  try {
    setImage(await loadImageFile(file));
    scheduleRecompute();
  } catch (err) {
    document.getElementById('image-name').textContent = `Kunne ikke lese bildet: ${err.message}`;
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
    setImage(createDemoImage());
    scheduleRecompute();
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
    if (currentGenerator().meta.usesImage) handleImageFile(e.dataTransfer.files[0]);
  });
}

function updateImagePanelVisibility() {
  document.getElementById('image-section').hidden = !currentGenerator().meta.usesImage;
}

// ---------------------------------------------------------------- UI-bygging
function buildControl(def, getValue, onChange) {
  const wrap = document.createElement('label');
  wrap.className = 'field';
  wrap.dataset.key = def.key;
  const title = document.createElement('span');
  title.textContent = def.label;

  if (def.type === 'heading') {
    const h = document.createElement('h3');
    h.className = 'param-heading';
    h.textContent = def.label;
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
    out.textContent = formatValue(value, def.step);
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      out.textContent = formatValue(v, def.step);
      onChange(v);
    });
    wrap.append(title, out, input);
    wrap._set = (v) => {
      input.value = v;
      out.textContent = formatValue(v, def.step);
    };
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
  } else if (def.type === 'checkbox') {
    wrap.classList.add('checkbox');
    input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !!value;
    input.addEventListener('change', () => onChange(input.checked));
    wrap.append(input, title);
    wrap._set = (v) => (input.checked = !!v);
  }
  return wrap;
}

function formatValue(v, step) {
  const decimals = step && step < 1 ? Math.min(3, String(step).split('.')[1]?.length || 0) : 0;
  return Number(v).toFixed(decimals);
}

const globalControls = new Map();

function buildGlobalPanel() {
  const root = document.getElementById('global-params');
  root.innerHTML = '';
  GLOBAL_SECTIONS.forEach((section, i) => {
    const det = document.createElement('details');
    det.className = 'group';
    det.open = i < 2;
    const sum = document.createElement('summary');
    sum.textContent = section.title;
    det.append(sum);
    for (const def of section.params) {
      const ctrl = buildControl(def, () => state.globals[def.key], (v) => onGlobalChange(def.key, v));
      globalControls.set(def.key, ctrl);
      det.append(ctrl);
    }
    root.append(det);
  });
}

function onGlobalChange(key, value) {
  state.globals[key] = value;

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

  if (key === 'autoOrientation' || key.startsWith('crop')) applyAutoOrientation();

  if (PREVIEW_ONLY_KEYS.has(key)) {
    saveState();
    p5inst?.redraw();
  } else {
    scheduleRecompute();
  }
}

function setGlobal(key, value) {
  state.globals[key] = value;
  globalControls.get(key)?._set(value);
}

function buildGeneratorPanel() {
  const gen = currentGenerator();
  document.getElementById('gen-title').textContent = gen.meta.name;
  const root = document.getElementById('gen-params');
  root.innerHTML = '';
  const params = currentParams();
  for (const def of gen.meta.params) {
    root.append(
      buildControl(def, () => params[def.key], (v) => {
        params[def.key] = v;
        // Stil-presets fyller inn mange parametere på én gang
        if (def.preset && gen.meta.presets?.[v]) {
          Object.assign(params, gen.meta.presets[v]);
          buildGeneratorPanel();
        }
        scheduleRecompute();
      })
    );
  }
}

function buildGeneratorSelect() {
  const sel = document.getElementById('generator-select');
  const byCat = new Map();
  for (const g of GENERATORS) {
    if (!byCat.has(g.meta.category)) byCat.set(g.meta.category, []);
    byCat.get(g.meta.category).push(g);
  }
  for (const [cat, gens] of byCat) {
    const og = document.createElement('optgroup');
    og.label = cat;
    for (const g of gens) {
      const o = document.createElement('option');
      o.value = g.meta.id;
      o.textContent = g.meta.name;
      og.append(o);
    }
    sel.append(og);
  }
  sel.value = state.generatorId;
  sel.addEventListener('change', () => {
    state.generatorId = sel.value;
    buildGeneratorPanel();
    updateImagePanelVisibility();
    applyAutoOrientation();
    scheduleRecompute();
  });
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
  document.getElementById('btn-seed-random').addEventListener('click', () => setSeed(randomSeed()));
  document.getElementById('btn-reset-params').addEventListener('click', () => {
    state.paramsByGenerator[state.generatorId] = defaultParams(currentGenerator());
    buildGeneratorPanel();
    scheduleRecompute();
  });
  document.getElementById('btn-svg').addEventListener('click', downloadSVG);
  document.getElementById('btn-png').addEventListener('click', downloadPNG);
  document.getElementById('btn-pdf').addEventListener('click', downloadPDF);
  document.getElementById('btn-cancel').addEventListener('click', cancelCompute);

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox') return;
    if (tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') setSeed(randomSeed());
    if (e.key === 's' || e.key === 'S') downloadSVG();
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
  $('stat-lines').textContent = t.polylines.toLocaleString('nb-NO');
  $('stat-lifts').textContent = t.penLifts.toLocaleString('nb-NO');
  $('stat-draw').textContent = (t.drawMm / 1000).toFixed(1);
  $('stat-travel').textContent = (t.travelMm / 1000).toFixed(1);
  $('stat-time').textContent = formatDuration(t.seconds);
  $('stat-ms').textContent = `${Math.round(result.timing.generateMs + result.timing.postMs)} ms`;
}

function formatDuration(sec) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} t ${m % 60} min`;
}

function layerColor(idx) {
  const bg = state.globals.paperBackground;
  const dark = bg === 'navy' || bg === 'black';
  const layer = result?.layers.find((l) => l.layerIndex === idx);
  const c = layer?.color || DEFAULT_LAYER_COLORS[idx % DEFAULT_LAYER_COLORS.length];
  if (dark && (c === '#111111' || c === '#000000')) return '#f1f1f1';
  return c;
}

function updateLegend() {
  const el = document.getElementById('layer-legend');
  el.innerHTML = '';
  if (!result || result.layers.length < 2) return;
  for (const layer of result.layers) {
    const s = document.createElement('span');
    s.innerHTML = `<i class="swatch" style="background:${layerColor(layer.layerIndex)}"></i>${layer.layerIndex + 1} ${
      layer.name || 'Lag ' + (layer.layerIndex + 1)
    } · ${layer.polylines.length}`;
    el.append(s);
  }
}

// ---------------------------------------------------------------- eksport
function exportMeta() {
  const g = state.globals;
  return {
    title: `${state.generatorId} ${g.paperFormat} seed ${g.seed}`,
    generator: state.generatorId,
    seed: g.seed,
    params: currentParams(),
    globals: g,
    created: new Date().toISOString(),
    app: 'penplotter-generator',
  };
}

function filename(ext) {
  return buildFilename({
    generatorId: state.generatorId,
    format: state.globals.paperFormat,
    orientation: state.globals.orientation,
    seed: state.globals.seed,
    ext,
  });
}

function downloadSVG() {
  if (!result) return;
  const svg = exportSVG({
    layers: result.layers,
    paper: result.paper,
    penWidthMm: state.globals.penWidthMm,
    meta: exportMeta(),
  });
  saveFile(filename('svg'), new Blob([svg], { type: 'image/svg+xml' }), 'image/svg+xml');
}

function formatParam(def, value) {
  if (def.type === 'checkbox') return value ? 'Ja' : 'Nei';
  if (def.type === 'select') return String(def.labels?.[value] ?? value);
  if (typeof value === 'number') return formatValue(value, def.step);
  return String(value ?? '');
}

function paramRows(defs, values) {
  return defs.filter((d) => d.key && !d.previewOnly).map((d) => [d.label, formatParam(d, values[d.key])]);
}

function downloadPDF() {
  if (!result) return;
  const gen = currentGenerator();
  const g = state.globals;
  const t = result.stats.total;
  const sections = [];
  sections.push({
    title: 'Plott',
    rows: [
      ['Generator', gen.meta.name],
      ['Seed', String(g.seed)],
      ['Papir', `${g.paperFormat} ${g.orientation === 'landscape' ? 'liggende' : 'stående'} (${result.paper.widthMm} × ${result.paper.heightMm} mm)`],
      ['Tegneområde', `${result.paper.boundsMm.w.toFixed(1)} × ${result.paper.boundsMm.h.toFixed(1)} mm`],
      ['Linjer / penneløft', `${t.polylines.toLocaleString('nb-NO')} / ${t.penLifts.toLocaleString('nb-NO')}`],
      ['Tegnelengde', `${(t.drawMm / 1000).toFixed(1)} m (luft ${(t.travelMm / 1000).toFixed(1)} m)`],
      ['Estimert plottetid', `${formatDuration(t.seconds)} ved ${g.plotSpeedMmPerSec} mm/s`],
      ...result.layers.map((l) => [`Lag ${l.layerIndex + 1}`, `${l.name || 'Lag ' + (l.layerIndex + 1)} · ${l.polylines.length} linjer`]),
      ['SVG-fil', filename('svg')],
    ],
  });
  let image = null;
  if (gen.meta.usesImage && currentImage) {
    const d = describeImage(currentImage);
    image = { jpeg: dataUrlToBytes(currentImage.thumbnail), width: currentImage.width, height: currentImage.height };
    sections.push({
      title: 'Originalbilde',
      image: true,
      text: d.summary,
      rows: [
        ['Fil', currentImage.name === 'demo' ? 'Demobilde' : currentImage.name],
        ['Gj.snitt lysstyrke', `${Math.round(d.meanBrightness * 100)} %`],
        ['Kontrast (std.avvik)', d.contrast.toFixed(2)],
        ['Mørke partier', `${Math.round(d.darkShare * 100)} % av bildet`],
        ['Lyse partier', `${Math.round(d.lightShare * 100)} % av bildet`],
      ],
    });
    sections.push({ title: 'Bilde & forbehandling', rows: paramRows(IMAGE_SECTION.params, g) });
  }
  sections.push({ title: `Parametere: ${gen.meta.name}`, rows: paramRows(gen.meta.params, currentParams()) });
  for (const sec of GLOBAL_SECTIONS) sections.push({ title: sec.title, rows: paramRows(sec.params, g) });

  const bytes = exportPDF({
    layers: result.layers,
    paper: result.paper,
    penWidthMm: g.penWidthMm,
    title: `${gen.meta.name} – seed ${g.seed}`,
    subtitle: `Laget ${new Date().toLocaleString('nb-NO')} med Penplotter SVG-generator. Side 1 er vektortegningen.`,
    sections,
    image,
  });
  saveFile(filename('pdf'), new Blob([bytes], { type: 'application/pdf' }), 'application/pdf');
}

// ---------------------------------------------------------------- lagrede oppsett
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
    sel.append(o);
  }
  sel.value = selected;
}

function currentPreset() {
  return makePreset({ generatorId: state.generatorId, params: currentParams(), globals: state.globals });
}

function applyPreset(preset) {
  const gen = getGenerator(preset.generatorId);
  if (gen.meta.id !== preset.generatorId) {
    presetStatus(`Ukjent generator: ${preset.generatorId}`);
    return;
  }
  const keepSeed = document.getElementById('preset-keep-seed').checked;
  const seed = state.globals.seed;
  state.generatorId = gen.meta.id;
  state.paramsByGenerator[gen.meta.id] = { ...defaultParams(gen), ...preset.params };
  state.globals = { ...state.globals, ...(preset.globals || {}) };
  if (keepSeed || !preset.globals?.seed) state.globals.seed = seed;
  // Oppdater hele panelet
  document.getElementById('generator-select').value = gen.meta.id;
  document.getElementById('seed-input').value = state.globals.seed;
  buildGeneratorPanel();
  for (const [key, ctrl] of globalControls) ctrl._set?.(state.globals[key]);
  updateImagePanelVisibility();
  scheduleRecompute();
}

function bindPresetControls() {
  refreshPresetList();
  const sel = document.getElementById('preset-select');
  const nameInput = document.getElementById('preset-name');
  document.getElementById('btn-preset-save').addEventListener('click', () => {
    const name = nameInput.value.trim() || sel.value;
    if (!name) {
      presetStatus('Skriv inn et navn først.');
      nameInput.focus();
      return;
    }
    if (savePreset(name, currentPreset())) {
      refreshPresetList(name);
      nameInput.value = '';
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

function downloadPNG() {
  if (!p5inst) return;
  const canvas = p5inst.canvas || document.querySelector('#canvas-holder canvas');
  canvas.toBlob((blob) => blob && saveFile(filename('png'), blob, 'image/png'), 'image/png');
}

// Gjør nyttige funksjoner tilgjengelige for testing i konsollen
window.penplotter = {
  get result() {
    return result;
  },
  state,
  buildSVG: () =>
    result && exportSVG({ layers: result.layers, paper: result.paper, penWidthMm: state.globals.penWidthMm, meta: exportMeta() }),
  setSeed,
  client,
  cancel: cancelCompute,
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
      const pad = 28;
      const s = Math.min((p.width - pad * 2) / paper.widthMm, (p.height - pad * 2) / paper.heightMm);
      const ox = (p.width - paper.widthMm * s) / 2;
      const oy = (p.height - paper.heightMm * s) / 2;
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
      if (g.showImageUnderlay && imageCanvas && currentGenerator().meta.usesImage) {
        const b = paper.boundsMm;
        const cr = cropRect(imageCanvas.width, imageCanvas.height, g);
        const pl = computePlacement(cr.w, cr.h, b, g);
        ctx.save();
        ctx.beginPath();
        ctx.rect(b.x, b.y, b.w, b.h);
        ctx.clip();
        ctx.globalAlpha = 0.3;
        if (pl.flip) {
          ctx.translate(pl.x + pl.w, pl.y);
          ctx.scale(-1, 1);
          ctx.drawImage(imageCanvas, cr.x, cr.y, cr.w, cr.h, 0, 0, pl.w, pl.h);
        } else {
          ctx.drawImage(imageCanvas, cr.x, cr.y, cr.w, cr.h, pl.x, pl.y, pl.w, pl.h);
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

      // Avspilling: tegn bare de første X % av total tegnelengde
      const totalDraw = result.stats.total.drawMm;
      let budget = g.playbackProgress >= 100 ? Infinity : (totalDraw * g.playbackProgress) / 100;

      p.noFill();
      p.strokeCap(p.ROUND);
      p.strokeJoin(p.ROUND);
      p.strokeWeight(g.penWidthMm);

      for (const layer of layers) {
        if (budget <= 0) break;
        const c = p.color(layerColor(layer.layerIndex));
        c.setAlpha(225);
        p.stroke(c);
        for (const pl of layer.polylines) {
          if (budget <= 0) break;
          p.beginShape();
          p.vertex(pl[0][0], pl[0][1]);
          for (let i = 1; i < pl.length; i++) {
            const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
            if (d > budget) {
              const f = budget / d;
              p.vertex(pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * f, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * f);
              budget = 0;
              break;
            }
            budget -= d;
            p.vertex(pl[i][0], pl[i][1]);
          }
          p.endShape();
        }
      }

      // Luftbevegelser (pen-up): røde stiplede linjer, hvert lag starter i origo
      if (g.showPenUpTravel) {
        p.stroke(230, 40, 40, 170);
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
      p.pop();
    };
  }, holder);
}

// ---------------------------------------------------------------- oppstart
function init() {
  if (typeof window.p5 !== 'function') {
    document.getElementById('canvas-holder').innerHTML =
      '<p style="padding:2rem;color:#f88">Klarte ikke å laste p5.js fra CDN. Sjekk nettforbindelsen.</p>';
  }
  buildGeneratorSelect();
  buildGeneratorPanel();
  buildGlobalPanel();
  buildImagePanel();
  updateImagePanelVisibility();
  bindTopControls();
  bindPresetControls();
  if (typeof window.p5 === 'function') p5inst = createSketch(document.getElementById('canvas-holder'));
  recompute();
}

init();
