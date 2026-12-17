// core/i18n.js
// Språk: norsk (bokmål, kildespråket), dansk og engelsk. Oversettelsene ligger i i18n/ som lister i samme
// rekkefølge som i18n/keys.js. Nøklene er den norske teksten der alle tall er byttet med «#», så
// «Penn 2 · Lag 3» og «Penn 1 · Lag 1» deler oversettelse; tallene settes inn igjen i samme rekkefølge.
// DOM-fritt, så det kan brukes både i appen og i tester.

import { KEYS } from '../i18n/keys.js';
import { DA } from '../i18n/da.js';
import { EN } from '../i18n/en.js';

export const LANGS = ['nb', 'da', 'en'];
export const LANG_NAMES = { nb: 'Norsk', da: 'Dansk', en: 'English' };

const LISTS = { da: DA, en: EN };
const maps = {};
let lang = 'nb';

const NUM = /\d+(?:[.,]\d+)?/g;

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

export function setLang(l) {
  lang = LANGS.includes(l) ? l : 'nb';
}
export const getLang = () => lang;

/** Oversetter én tekst til gjeldende (eller oppgitt) språk. Ukjent tekst returneres uendret. */
export function t(s, l = lang) {
  if (l === 'nb' || typeof s !== 'string') return s;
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
  if (tr == null) return s;
  let i = 0;
  tr = tr.replace(/#/g, () => (i < nums.length ? nums[i++] : '#'));
  return lead + tr + trail;
}

/** Datoformat for signaturen. `fmt`: auto (følger språket), iso, dmy eller long. */
const MONTHS = {
  nb: ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'],
  da: ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
export function formatDate(date, fmt = 'auto', l = lang) {
  const y = date.getFullYear();
  const mo = date.getMonth();
  const d = date.getDate();
  const p2 = (n) => String(n).padStart(2, '0');
  const ln = MONTHS[l] ? l : 'nb';
  if (fmt === 'iso') return `${y}-${p2(mo + 1)}-${p2(d)}`;
  if (fmt === 'dmy') return `${p2(d)}.${p2(mo + 1)}.${y}`;
  if (fmt === 'long') return ln === 'en' ? `${d} ${MONTHS.en[mo]} ${y}` : `${d}. ${MONTHS[ln][mo]} ${y}`;
  // auto: slik det er vanlig å skrive på språket
  return ln === 'en' ? `${d} ${MONTHS.en[mo]} ${y}` : `${d}.${mo + 1}.${y}`;
}
