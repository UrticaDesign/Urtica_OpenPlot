// core/i18n.js
// Språk: norsk (bokmål, kildespråket), dansk, engelsk, svensk og tysk. Oversettelsene ligger i i18n/ som lister i samme
// rekkefølge som i18n/keys.js. Nøklene er den norske teksten der alle tall er byttet med «#», så
// «Penn 2 · Lag 3» og «Penn 1 · Lag 1» deler oversettelse; tallene settes inn igjen i samme rekkefølge.
// Ny tekst må inn i alle fem språkene samtidig; tests/i18n.test.js stopper det som mangler.
// DOM-fritt, så det kan brukes både i appen og i tester.

import { KEYS } from '../i18n/keys.js';
import { DA } from '../i18n/da.js';
import { EN } from '../i18n/en.js';
import { SV } from '../i18n/sv.js';
import { DE } from '../i18n/de.js';
import { NB } from '../i18n/nb.js';

export const LANGS = ['nb', 'da', 'en', 'sv', 'de'];
export const LANG_NAMES = { nb: 'Norsk', da: 'Dansk', en: 'English', sv: 'Svenska', de: 'Deutsch' };
/** Språkkoder for tale og tallformat i nettleseren. */
export const LANG_LOCALES = { nb: 'nb-NO', da: 'da-DK', en: 'en-GB', sv: 'sv-SE', de: 'de-DE' };

const LISTS = { da: DA, en: EN, sv: SV, de: DE };
const maps = {};
let lang = 'nb';

// Tall, også med hardt mellomrom som tusenskille («12 345»)
const NUM = /\d+(?:[\u00a0\u202f]\d{3})*(?:[.,]\d+)?/g;

function mapFor(l) {
  if (!maps[l]) {
    const list = LISTS[l] || [];
    const m = new Map();
    KEYS.forEach((k, i) => {
      if (list[i]) m.set(k, list[i]);
    });
    maps[l] = m;
  }
  return maps[l];
}

// Maler for tekster der «#» også kan stå for et navn eller en melding: «Bruker «Min penn».»,
// «Kunne ikke lese filen: …». Lengste mal først, så den mest presise vinner.
const patterns = {};
function patternsFor(l) {
  if (!patterns[l]) {
    patterns[l] = [];
    for (const [k, v] of mapFor(l)) {
      if (!k.includes('#')) continue;
      const parts = k.split('#');
      const letters = parts.join('').replace(/[^\p{L}]/gu, '').length;
      if (letters < 6) continue;
      const longest = parts.reduce((a, b) => (b.length > a.length ? b : a), '');
      const re = new RegExp('^' + parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$', 's');
      patterns[l].push({ re, v, letters, longest });
    }
    patterns[l].sort((a, b) => b.letters - a.letters);
  }
  return patterns[l];
}
const compositeCache = new Map();
/** Tekst satt sammen av kjente deler: «Etikett: verdi», flere setninger, eller en mal med navn i. */
function composite(s, l) {
  if (s.length > 1200 || !/\p{L}{3}/u.test(s)) return null;
  const id = l + '\n' + s;
  if (compositeCache.has(id)) return compositeCache.get(id);
  let out = null;
  const m = mapFor(l);
  const colon = s.indexOf(': ');
  if (colon > 0) {
    const head = s.slice(0, colon + 1).replace(NUM, '#');
    if (m.has(head)) out = `${t(s.slice(0, colon + 1), l)} ${t(s.slice(colon + 2), l)}`;
  }
  // Navn med løpenummer: «Fyll 2», «Rygglinjer (joy plot) 1»
  const numbered = out == null && /^(.*\p{L}.*\S) (\d+)$/su.exec(s);
  if (numbered) {
    const head = t(numbered[1], l);
    if (head !== numbered[1]) out = `${head} ${numbered[2]}`;
  }
  if (out == null) {
    const hit = patternsFor(l).find((p) => s.includes(p.longest) && p.re.test(s));
    if (hit) {
      const g = hit.re.exec(s).slice(1);
      let i = 0;
      out = hit.v.replace(/#/g, () => t(g[i++] ?? '#', l));
    }
  }
  if (out == null) {
    const sentences = s.split(/(?<=[.!?]) (?=[\p{Lu}«\d])/u);
    if (sentences.length > 1) {
      const done = sentences.map((x) => t(x, l));
      if (done.some((d, i) => d !== sentences[i])) out = done.join(' ');
    }
  }
  if (out == null && s.includes(', ')) {
    // Opplisting av kjente ord: «gråtonebilde, lav kontrast, mange detaljer.»
    const dot = /[.]$/.test(s) ? '.' : '';
    const items = s.slice(0, s.length - dot.length).split(', ');
    if (items.every((x) => m.has(x.replace(NUM, '#')))) out = items.map((x) => t(x, l)).join(', ') + dot;
  }
  if (out == null && s.includes(' – ')) {
    // Lagnavn fra lagstabelen: «Foto til skisse – Kontur»
    const parts = s.split(' – ');
    if (parts.every((x) => m.has(x.replace(NUM, '#')))) out = parts.map((x) => t(x, l)).join(' – ');
  }
  if (compositeCache.size > 3000) compositeCache.clear();
  compositeCache.set(id, out);
  return out;
}

export function setLang(l) {
  lang = LANGS.includes(l) ? l : 'nb';
}
export const getLang = () => lang;

/** Oversetter én tekst til gjeldende (eller oppgitt) språk. Ukjent tekst returneres uendret. */
export function t(s, l = lang) {
  if (typeof s !== 'string') return s;
  if (l === 'nb') {
    const w = s.trim();
    return Object.hasOwn(NB, w) ? s.replace(w, NB[w]) : s;
  }
  const m = mapFor(l);
  const lead = s.match(/^\s*/)[0];
  const trail = s.match(/\s*$/)[0];
  const core = s.trim();
  if (!core) return s;
  const nums = core.match(NUM) || [];
  const key = core.replace(NUM, '#');
  let tr = m.get(key);
  if (tr == null && core.includes(' · ')) {
    // Sammensatte etiketter («Penn 1 · Lag 1»): oversett hver del
    const parts = core.split(' · ');
    const done = parts.map((p) => t(p, l));
    if (done.some((d, i) => d !== parts[i])) return lead + done.join(' · ') + trail;
  }
  if (tr == null) {
    const f = composite(core, l);
    return f == null ? s : lead + f + trail;
  }
  let i = 0;
  tr = tr.replace(/#/g, () => (i < nums.length ? nums[i++] : '#'));
  return lead + tr + trail;
}

/** Datoformat for signaturen. `fmt`: auto (følger språket), iso, dmy eller long. */
const MONTHS = {
  nb: ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'],
  da: ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  sv: ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
};
/** Dato med månedsnavn, slik det skrives på språket. `m` er 1–12. */
export function longDate(y, m, d, l = lang) {
  const ln = MONTHS[l] ? l : 'nb';
  return `${d}${ln === 'en' || ln === 'sv' ? '' : '.'} ${MONTHS[ln][m - 1]} ${y}`;
}
export function formatDate(date, fmt = 'auto', l = lang) {
  const y = date.getFullYear();
  const mo = date.getMonth();
  const d = date.getDate();
  const p2 = (n) => String(n).padStart(2, '0');
  const ln = MONTHS[l] ? l : 'nb';
  if (fmt === 'iso') return `${y}-${p2(mo + 1)}-${p2(d)}`;
  if (fmt === 'dmy') return `${p2(d)}.${p2(mo + 1)}.${y}`;
  if (fmt === 'long') return longDate(y, mo + 1, d, ln);
  // auto: slik det er vanlig å skrive på språket
  if (ln === 'en') return longDate(y, mo + 1, d, ln);
  if (ln === 'sv') return `${y}-${p2(mo + 1)}-${p2(d)}`;
  return `${d}.${mo + 1}.${y}`;
}
