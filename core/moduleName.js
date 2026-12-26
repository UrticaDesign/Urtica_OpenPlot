// core/moduleName.js
// Delmodulen i filnavnet (Urtica 26. des.): «Man må kunne finne delmodulet ut fra filnavnet».
// Hver algoritme får et helt navn og en kortform. Begge er lesbare og unike innenfor hvert språk, og søket
// over algoritmelisten kjenner dem igjen på alle språk. Alt regnes ut av navnene, så nye algoritmer er med av seg selv.
// DOM-fritt, så det kan brukes både i appen og i tester.

import { isRelevant } from './relevance.js';

export const FULL_MAX = 42;
export const SHORT_MAX = 22;
export const VARIANT_MAX = 24;

/** Gjør en tekst trygg som filnavn: små bokstaver, æøå → ae/o/a, bindestrek mellom ord. */
export function slugify(t, max = 40) {
  const s = String(t ?? '')
    .toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s.slice(0, max).replace(/-+$/, '');
}

// Småord som ikke gir mening sist i et forkortet navn («kart-fra» → «kart»), på alle fem språk
const FILLERS = new Set('og i fra med til av etter som en ett et eller den det de pa for der and in from with to of the a an or by as on for och fran till av efter som pa und aus mit von zu nach der die das ein eine im am oder als fur auf vom zum zur bei uber ved over under'.split(' '));

/** Forkorter ved ordgrensen. Bare et første ord som alene er for langt, kuttes inni. */
export function shortenSlug(slug, max) {
  if (slug.length <= max) return slug;
  const words = slug.split('-');
  let out = words[0].slice(0, max);
  let n = 1;
  while (n < words.length && `${out}-${words[n]}`.length <= max && words[0].length <= max) out += `-${words[n++]}`;
  const kept = out.split('-');
  while (kept.length > 1 && FILLERS.has(kept[kept.length - 1])) kept.pop();
  return kept.join('-');
}

/** Unike navn: kolliderer to, får begge flere tegn, og til slutt id-en. */
function uniqueSlugs(items, max) {
  const out = new Map(items.map((it) => [it.id, shortenSlug(it.slug, max)]));
  for (let extra = 4; extra <= 40; extra += 4) {
    const count = new Map();
    for (const s of out.values()) count.set(s, (count.get(s) || 0) + 1);
    const clash = items.filter((it) => count.get(out.get(it.id)) > 1);
    if (!clash.length) return out;
    for (const it of clash) out.set(it.id, shortenSlug(it.slug, max + extra));
  }
  const seen = new Set();
  for (const it of items) {
    if (seen.has(out.get(it.id))) out.set(it.id, `${out.get(it.id)}-${it.id.toLowerCase()}`);
    seen.add(out.get(it.id));
  }
  return out;
}

/**
 * Navn på alle delmodulene, på ett språk.
 * @param {{id: string, name: string}[]} list
 * @returns {Map<string, {full: string, short: string}>}
 */
export function moduleNames(list) {
  const items = list.map(({ id, name }) => ({ id, slug: slugify(name, 200) || id.toLowerCase() }));
  const full = uniqueSlugs(items, FULL_MAX);
  const short = uniqueSlugs(items, SHORT_MAX);
  return new Map(items.map(({ id }) => [id, { full: full.get(id), short: short.get(id) }]));
}

/**
 * Finner delmodulene et filnavn (eller en forkortelse) peker på.
 * @param {string} query filnavnet, med eller uten endelse
 * @param {Map<string, {full: string, short: string}>[]} languages moduleNames for hvert språk
 * @returns {Set<string>} id-er
 */
export function findModules(query, languages) {
  // Felt i filnavnet skilles med «_», og flere delmoduler med «+»
  const parts = String(query ?? '').split(/[_+]+/).map((p) => slugify(p.replace(/\.[a-z0-9]{1,5}(\s*\(\d+\))?\s*$/i, ''), 300)).filter((p) => p.length > 2);
  const found = new Set();
  for (const names of languages) {
    for (const [id, { full, short }] of names) if (parts.some((p) => p === full || p === short || p === id.toLowerCase())) found.add(id);
  }
  if (found.size) return found;
  // Egne maler kan ha andre skilletegn: se etter navnet som hele ord, og la det lengste treffet vinne
  const text = `-${parts.join('-')}-`;
  let best = 0;
  for (const names of languages) {
    for (const [id, { full, short }] of names) {
      for (const n of [full, short]) {
        if (n.length < 5 || n.length < best || !text.includes(`-${n}-`)) continue;
        if (n.length > best) found.clear();
        best = n.length;
        found.add(id);
      }
    }
  }
  return found;
}

// Hvilken innstilling som sier hva slags motiv delmodulen tegner, der det ikke er stilvalget (`preset`).
// Nye algoritmer kan i stedet sette meta.fileVariant til en nøkkel, en liste (første som gjelder, brukes) eller false.
const VARIANT_KEYS = {
  mathCurves: 'curve', schotter: 'shapeType', moire: 'patternType', spirograph: 'mode', truchet: 'style', voronoi: 'mode',
  spaceFilling: 'curveType', wireframe3d: 'shape', meshModel: ['model', 'source'], isometric: 'mode', attractors: 'type', chladni: 'plate',
  fieldLines: 'layout', opArt: 'style', tessellation: 'type', textFrame: 'template', morseCode: 'layout', vectorize: 'mode',
  spiralPortrait: 'spiralType', concentricRings: 'mode', halftone: 'shape', worldMap: 'region', reliefMap: 'style', audioWave: 'audioMode',
  penTest: 'testType', calendar: 'layout', epicycles: 'mode', landscape: 'landStyle', fantasyMap: 'islandShape', skyline: 'style',
  cityMap: 'cityStyle', brushStrokes: 'arrangement', enso: 'layout', brushDabs: 'pattern', modularCircle: 'mode', fractals: 'kind',
  torusKnot: 'knot', maze: 'shape', cellularAutomaton: 'kind', rhythm: 'rule',
  // Stedet for et stjernekart kan være privat og skal ikke havne i filnavnet av seg selv
  starMap: false,
};
const NO_VARIANT = new Set(['', 'custom', 'none', 'auto', 'random']);

/** Arten eller typen som er valgt i delmodulen (norsk tekst), eller ''. `species` brukes av seg selv når den finnes. */
export function variantLabel(meta, params = {}) {
  const chosen = meta.fileVariant ?? VARIANT_KEYS[meta.id] ?? ['species', meta.params.find((d) => d.preset)?.key, 'source'];
  if (!chosen) return '';
  const isSpecies = meta.params.some((d) => d.key === 'species');
  for (const key of [].concat(chosen)) {
    // «source» alene sier bare noe når den står i stedet for arten eller modellen
    if (!key || (key === 'source' && !isSpecies && !meta.fileVariant && !VARIANT_KEYS[meta.id])) continue;
    const def = meta.params.find((d) => d.key === key);
    if (!def || !isRelevant(def, params)) continue;
    const v = params[key] ?? def.default;
    if (NO_VARIANT.has(String(v))) return '';
    return String(def.labels?.[v] ?? v);
  }
  return '';
}

/**
 * Arten eller typen, kort og på valgt språk: «Korsedderkopp, tett spiral» → «korsedderkopp». Tillegget etter komma og
 * i parentes tas bare med når to valg ellers ville fått samme navn.
 */
export function variantSlug(meta, params = {}, translate = (s) => s) {
  const label = variantLabel(meta, params);
  if (!label) return '';
  const def = meta.params.find((d) => Object.values(d.labels || {}).includes(label));
  const others = Object.values(def?.labels || {}).filter((l) => l !== label).map((l) => translate(l));
  const own = translate(label);
  const forms = [(l) => l.replace(/\(.*?\)/g, ' ').split(/[,:]/)[0], (l) => l, (l) => l.replace(/[()]/g, ' ')];
  const slug = ([form, max], l) => shortenSlug(slugify(form(l), 200), max);
  const tries = [...forms.map((f) => [f, VARIANT_MAX]), [forms[2], 60]];
  const pick = tries.find((f) => slug(f, own) && !others.some((o) => slug(f, o) === slug(f, own))) || tries[3];
  return slug(pick, own);
}
