// core/presetManager.js
// Lagrede oppsett («oppskrifter»): generator, alle parametere og globale innstillinger.
// Lagres i nettleserens localStorage og kan eksporteres/importeres som JSON.
// Import godtar også SVG-filer laget av appen (innstillingene ligger i <metadata>).

const KEY = 'penplotter-generator:presets:v1';
export const PRESET_VERSION = 1;

function readAll() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function writeAll(all) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

export function listPresets() {
  return Object.keys(readAll()).sort((a, b) => a.localeCompare(b, 'nb'));
}

export function getPreset(name) {
  return readAll()[name] || null;
}

export function savePreset(name, preset) {
  const all = readAll();
  all[name] = { ...preset, name, version: PRESET_VERSION, saved: new Date().toISOString() };
  return writeAll(all);
}

export function deletePreset(name) {
  const all = readAll();
  delete all[name];
  return writeAll(all);
}

/** Lager et oppsett fra gjeldende tilstand. */
export function makePreset({ generatorId, params, globals, stack = null }) {
  const out = { app: 'penplotter-generator', version: PRESET_VERSION, generatorId, params: { ...params }, globals: { ...globals } };
  // Lagstabel (flere generatorer oppå hverandre) tas med når den har mer enn ett lag
  if (stack && stack.length > 1) out.stack = stack.map((e) => ({ generatorId: e.generatorId, params: { ...e.params }, enabled: e.enabled !== false, shapeArea: e.shapeArea, color: e.color }));
  return out;
}

/** Tolker tekst fra en .json-fil eller en .svg-fil laget av appen. Returnerer oppsett eller kaster feil. */
export function parsePresetText(text) {
  const t = text.trim();
  let obj;
  if (t.startsWith('<')) {
    const m = /<metadata><!\[CDATA\[([\s\S]*?)\]\]><\/metadata>/.exec(t);
    if (!m) throw new Error('Fant ingen innstillinger i SVG-filen');
    const meta = JSON.parse(m[1]);
    obj = { generatorId: meta.generator, params: meta.params, globals: meta.globals, stack: meta.stack };
  } else {
    obj = JSON.parse(t);
  }
  if (!obj || !obj.generatorId || typeof obj.params !== 'object') throw new Error('Filen er ikke et gyldig oppsett');
  const out = { app: 'penplotter-generator', version: PRESET_VERSION, generatorId: obj.generatorId, params: obj.params, globals: obj.globals || {}, name: obj.name };
  if (Array.isArray(obj.stack) && obj.stack.length > 1) out.stack = obj.stack;
  return out;
}
