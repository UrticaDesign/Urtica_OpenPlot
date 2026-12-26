// core/shareCode.js
// Kort innstillingskode: bare det som er endret fra standard, pakket (deflate) og skrevet som
// base64url. Brukes i PDF-en, i delingslenker og i QR-koder, og kan limes inn igjen i generatoren.

const PREFIX = 'PPG1-';
// Store tekstverdier (bilder, opplastede former, håndskrevne signaturer) tas ikke med i koden
const MAX_TEXT = 400;
// En kode er vanligvis noen få kB. En liten, ondsinnet kode kan pakkes ut til mange GB, så det stoppes her
const MAX_CODE_CHARS = 300_000;
export const MAX_UNPACKED_BYTES = 2_000_000;

function diff(values, defaults) {
  const out = {};
  for (const [k, v] of Object.entries(values || {})) {
    if (v === undefined || typeof v === 'function') continue;
    if (typeof v === 'string' && v.length > MAX_TEXT) continue;
    const d = defaults ? defaults[k] : undefined;
    if (JSON.stringify(v) === JSON.stringify(d)) continue;
    if (v && typeof v === 'object' && JSON.stringify(v).length > MAX_TEXT * 4) continue;
    out[k] = v;
  }
  return out;
}

/**
 * Lager det korte oppsettet som kodes. getDefaults(generatorId) gir standardverdiene for en
 * generator, globalDefaults standardverdiene for de felles innstillingene.
 */
export function compactPreset(preset, getDefaults, globalDefaults) {
  const out = { g: preset.generatorId, p: diff(preset.params, getDefaults(preset.generatorId)), G: diff(preset.globals, globalDefaults) };
  if (preset.stack && preset.stack.length > 1) {
    out.s = preset.stack.map((e) => {
      const o = { g: e.generatorId, p: diff(e.params, getDefaults(e.generatorId)) };
      if (e.enabled === false) o.off = 1;
      if (e.shapeArea && e.shapeArea !== 'global') o.a = e.shapeArea;
      if (e.color) o.c = e.color;
      return o;
    });
  }
  return out;
}

/** Tilbake til et vanlig oppsett (samme form som presetManager.makePreset). */
export function expandPreset(c, getDefaults, globalDefaults) {
  const preset = {
    app: 'penplotter-generator',
    generatorId: c.g,
    params: { ...getDefaults(c.g), ...(c.p || {}) },
    globals: { ...globalDefaults, ...(c.G || {}) },
  };
  if (Array.isArray(c.s) && c.s.length > 1) {
    preset.stack = c.s.map((e) => ({ generatorId: e.g, params: { ...getDefaults(e.g), ...(e.p || {}) }, enabled: !e.off, shapeArea: e.a || 'global', color: e.c }));
  }
  return preset;
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes, stream, maxBytes = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error('Koden er for stor.');
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Koder et kompakt oppsett til tekst som «PPG1-…». */
export async function encodeCode(compact) {
  const json = new TextEncoder().encode(JSON.stringify(compact));
  let packed = json;
  let tag = 'j';
  if (typeof CompressionStream === 'function') {
    try {
      packed = await pipe(json, new CompressionStream('deflate-raw'));
      tag = 'z';
    } catch {
      packed = json;
    }
  }
  return PREFIX + tag + toBase64Url(packed);
}

/** Leser en kode (mellomrom og linjeskift i koden er lov, f.eks. når den er kopiert fra PDF). */
export async function decodeCode(text) {
  let s = String(text || '').replace(/\s+/g, '');
  // En hel lenke kan også limes inn
  const m = /[#&?]k=([A-Za-z0-9_-]+)/.exec(s);
  if (m) s = m[1];
  if (s.startsWith(PREFIX)) s = s.slice(PREFIX.length);
  else if (s.startsWith('PPG1')) s = s.slice(4);
  if (s.length > MAX_CODE_CHARS) throw new Error('Koden er for stor.');
  const tag = s[0];
  if (tag !== 'z' && tag !== 'j') throw new Error('Dette ser ikke ut som en innstillingskode.');
  let bytes = fromBase64Url(s.slice(1));
  if (tag === 'z') {
    if (typeof DecompressionStream !== 'function') throw new Error('Nettleseren kan ikke pakke ut koden.');
    bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_UNPACKED_BYTES);
  }
  const obj = JSON.parse(new TextDecoder().decode(bytes));
  if (!obj || typeof obj.g !== 'string') throw new Error('Koden mangler algoritme.');
  return obj;
}

/** Deler en lang kode i biter med mellomrom, så den kan brytes over flere linjer i PDF-en. */
export function chunkCode(code, n = 56) {
  const out = [];
  for (let i = 0; i < code.length; i += n) out.push(code.slice(i, i + n));
  return out;
}
