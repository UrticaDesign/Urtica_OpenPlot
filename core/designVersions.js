// core/designVersions.js
// Designnavn og automatiske versjoner (Urtica 25. des.): hver nedlasting av et endret design får neste
// nummer (v01, v02 …). SVG, PDF og PNG av samme design får samme nummer. Innstillingene for hver versjon
// lagres, så en eldre versjon kan hentes fram igjen. Alt ligger bare i nettleseren på denne enheten.

export const VERSIONS_KEY = 'urtica-openplot:versions:v1';
const MAX_PER_DESIGN = 60;

/** Filnavnvennlig designnavn som beholder store bokstaver: «Fugl i skog» → «Fugl-i-skog». */
export function designFileName(name, max = 48) {
  const s = String(name ?? '')
    .replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/å/g, 'a').replace(/Å/g, 'A')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s.slice(0, max).replace(/-+$/, '');
}

/** Nøkkelen et design lagres under: samme navn med ulik skrivemåte (store/små bokstaver) er samme design. */
export const designKey = (name) => designFileName(name).toLowerCase();

/** «v01», «v12», «v105» */
export const versionLabel = (v) => (v > 0 ? `v${String(v).padStart(2, '0')}` : '');

/** Kort, stabil kontrollsum av en tekst (FNV-1a, 32 bit). */
export function hashText(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

// Innstillinger som bare gjelder filnavnet eller visningen (panelet, noder, avspilling), endrer ikke designet.
// Eksportvalg, pennbredde og papirfarge synes i filene, så de gir fortsatt en ny versjon.
export const VIEW_ONLY_GLOBALS = [
  'markStartColor', 'markEndColor', 'markNodeColor', 'markTravelColor', 'showMarginGuide', 'showPenUpTravel', 'showNodes',
  'playbackProgress', 'simMode', 'simSpeed', 'simLayer', 'simGhost', 'showImageUnderlay', 'monochromePreview',
];
const IGNORED_GLOBALS = ['designName', 'designVersions', 'fileTitle', 'fileNamePreset', 'fileNameTemplate', 'exportMetadata', 'uiLang', ...VIEW_ONLY_GLOBALS];

/** Kontrollsum for designet: oppsettet uten filnavn-innstillinger, pluss bildet som brukes (navn, størrelse, maling). */
export function designHash(setup, imageId = '') {
  const globals = { ...(setup.globals || {}) };
  for (const k of IGNORED_GLOBALS) delete globals[k];
  const norm = { g: setup.generatorId, p: setup.params, s: setup.stack || null, gl: globals, i: imageId };
  return hashText(stableJson(norm));
}

/** JSON med nøklene sortert, så rekkefølgen i objektet ikke gir ulik kontrollsum. */
function stableJson(v) {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stableJson(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}

function readAll(storage) {
  try {
    const all = JSON.parse(storage?.getItem(VERSIONS_KEY) || '{}');
    return all && typeof all === 'object' ? all : {};
  } catch {
    return {};
  }
}
function writeAll(storage, all) {
  try {
    storage?.setItem(VERSIONS_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

/** Versjonene til et design, eldste først: [{ v, hash, created, setup, thumb }]. */
export function listVersions(name, storage = globalThis.localStorage) {
  const key = designKey(name);
  if (!key) return [];
  return readAll(storage)[key]?.versions || [];
}

/** Hvilket nummer neste nedlasting får, uten å lagre noe: { v, isNew }. Et design som er likt en tidligere versjon, får den versjonens nummer. */
export function peekVersion(name, hash, storage = globalThis.localStorage) {
  const list = listVersions(name, storage);
  // Samme design som en tidligere versjon (for eksempel hentet fram igjen): samme nummer
  const same = list.findLast((x) => x.hash === hash);
  if (same) return { v: same.v, isNew: false };
  return { v: (list[list.length - 1]?.v || 0) + 1, isNew: true };
}

/**
 * Nummeret til en nedlasting nå. Er designet endret siden forrige versjon, lagres en ny versjon med
 * innstillingene (og et lite bilde). Ellers får filen samme nummer som forrige.
 */
export function registerVersion(name, hash, { setup, thumb = '', now = new Date() } = {}, storage = globalThis.localStorage) {
  const key = designKey(name);
  if (!key) return 0;
  const all = readAll(storage);
  const entry = all[key] || { name, versions: [] };
  const same = entry.versions.findLast((x) => x.hash === hash);
  if (same) return same.v;
  const last = entry.versions[entry.versions.length - 1];
  const v = (last?.v || 0) + 1;
  entry.name = name;
  entry.versions.push({ v, hash, created: now.toISOString(), setup, thumb });
  if (entry.versions.length > MAX_PER_DESIGN) entry.versions.splice(0, entry.versions.length - MAX_PER_DESIGN);
  all[key] = entry;
  // Er nettleserens lager fullt, tas de små bildene ut av de eldste versjonene først
  if (!writeAll(storage, all)) {
    for (const e of Object.values(all)) for (const x of e.versions.slice(0, -3)) x.thumb = '';
    writeAll(storage, all);
  }
  return v;
}

/** Sletter én versjon (eller alle når v mangler). */
export function removeVersion(name, v = null, storage = globalThis.localStorage) {
  const key = designKey(name);
  const all = readAll(storage);
  if (!all[key]) return;
  if (v == null) delete all[key];
  else {
    all[key].versions = all[key].versions.filter((x) => x.v !== v);
    if (!all[key].versions.length) delete all[key];
  }
  writeAll(storage, all);
}

/** Navnene på alle design som har versjoner, sist brukte først. */
export function listDesigns(storage = globalThis.localStorage) {
  return Object.values(readAll(storage))
    .filter((e) => e.versions?.length)
    .sort((a, b) => String(b.versions.at(-1).created).localeCompare(String(a.versions.at(-1).created)))
    .map((e) => ({ name: e.name, count: e.versions.length, last: e.versions.at(-1).v }));
}
