import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { t, setLang, formatDate, LANGS } from '../core/i18n.js';
import { KEYS } from '../i18n/keys.js';
import { DA } from '../i18n/da.js';
import { EN } from '../i18n/en.js';
import { SV } from '../i18n/sv.js';
import { DE } from '../i18n/de.js';
import { GENERATORS, PLACEMENT_PARAMS } from '../generators/index.js';
import * as catalog from '../generators/catalog.js';
import * as credits from '../generators/credits.js';
import * as about from '../generators/about.js';
import * as settings from '../core/settings.js';

const LISTS = { dansk: DA, engelsk: EN, svensk: SV, tysk: DE };
const FOREIGN = ['da', 'en', 'sv', 'de'];
const NUM = /\d+(?:[\u00a0\u202f]\d{3})*(?:[.,]\d+)?/g;
const hashes = (s) => (s.match(/#/g) || []).length;
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const known = new Set(KEYS);
/** Har teksten en egen oppføring, eller settes den sammen av kjente deler? */
const translated = (s) => {
  const core = s.trim();
  if (!/\p{L}{2}/u.test(core) || known.has(core.replace(NUM, '#'))) return true;
  if (core.includes(' · ')) return core.split(' · ').every(translated);
  return FOREIGN.some((l) => t(core, l) !== core);
};

test('alle fem språk har like mange tekster, uten hull og med like mange tall', () => {
  assert.deepEqual(LANGS, ['nb', 'da', 'en', 'sv', 'de']);
  assert.equal(known.size, KEYS.length, 'samme norske tekst står to ganger i keys.js');
  for (const [name, list] of Object.entries(LISTS)) {
    assert.equal(list.length, KEYS.length, `${name}: feil antall tekster`);
    const bad = [];
    KEYS.forEach((k, i) => {
      if (!list[i]?.trim()) bad.push(`mangler: ${k}`);
      else if (hashes(list[i]) !== hashes(k)) bad.push(`feil antall #: ${k} → ${list[i]}`);
      else if ((k.match(/\n/g) || []).length !== (list[i].match(/\n/g) || []).length) bad.push(`feil antall linjer: ${k}`);
    });
    assert.deepEqual(bad, [], name);
  }
});

test('algoritmer, innstillinger, grupper, beskrivelser og kilder er oversatt', () => {
  const missing = new Set();
  const see = (s, where) => {
    if (typeof s === 'string' && !translated(s)) missing.add(`${where}: ${s}`);
  };
  const params = (list, where) => {
    for (const p of list || []) {
      for (const k of ['label', 'help', 'placeholder', 'title']) see(p[k], `${where}.${p.key}`);
      for (const h of Object.values(p.helpByValue || {})) see(h, `${where}.${p.key}`);
      for (const o of p.options || []) {
        const v = p.labels?.[o] ?? o;
        see(String(typeof v === 'object' ? v.label : v), `${where}.${p.key}`);
      }
    }
  };
  for (const g of GENERATORS) {
    see(g.meta.name, g.meta.id);
    params(g.meta.params, g.meta.id);
    for (const s of g.meta.starts || []) see(s.name, `${g.meta.id}.starts`);
  }
  params(PLACEMENT_PARAMS, 'plassering');
  for (const s of [...settings.GLOBAL_SECTIONS, settings.EXPORT_SECTION, settings.MAKER_SECTION]) {
    see(s.title, 'seksjon');
    see(s.help, 'seksjon');
    params(s.params, s.title);
  }
  params(settings.KNOT_FILL_CONTROLS, 'fyll i knuter');
  const deep = (o, where) => {
    if (typeof o === 'string') {
      if (!/^https?:|^#[0-9a-f]{3,8}$|^[\w.:/-]+$/i.test(o)) see(o, where);
    } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) deep(v, `${where}.${k}`);
  };
  deep({ ...catalog }, 'catalog');
  deep({ ...credits }, 'credits');
  deep({ ...about }, 'about');
  assert.deepEqual([...missing], [], 'legg tekstene sist i alle fem filene i i18n/');
});

test('tekstene i index.html, sketch.js og core/ er oversatt', () => {
  const missing = new Set();
  const see = (s) => {
    if (/\p{L}{3}/u.test(s) && !translated(s)) missing.add(s.trim());
  };
  const decode = (s) => s.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const html = read('index.html')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|svg|textarea)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<(\w+)[^>]*class="[^"]*\bno-i18n\b[^"]*"[^>]*>[\s\S]*?<\/\1>/g, '');
  for (const m of html.matchAll(/>([^<]+)</g)) see(decode(m[1]));
  for (const m of html.matchAll(/ (?:title|placeholder|aria-label|label)="([^"]+)"/g)) see(decode(m[1]));
  // Faste tekster som settes fra koden: tr('…') og x.textContent = '…'
  const core = readdirSync(new URL('../core/', import.meta.url)).filter((f) => f.endsWith('.js'));
  const js = ['sketch.js', ...core.map((f) => 'core/' + f)].map(read).join('\n');
  for (const m of js.matchAll(/(?:\btr\(|\.(?:textContent|title|placeholder) = )'((?:[^'\\\n]|\\.)+)'/g)) see(m[1].replace(/\\'/g, "'"));
  const own = new Set(['Urtica', 'OpenPlot', 'Urtica design', 'urticadesign.github.io/Urtica_OpenPlot']);
  assert.deepEqual([...missing].filter((s) => !own.has(s)), [], 'legg tekstene sist i alle fem filene i i18n/');
});

test('navnene på lagene er oversatt', () => {
  // Egennavn og ord som er like på alle språk
  const own = new Set(['Chladni', 'Ensō', 'Julia', 'Mandelbrot', 'Lissajous', 'Moiré', 'Morse', 'Truchet', 'Voronoi', '10 PRINT', 'Penplotter']);
  const missing = new Set();
  for (const f of readdirSync(new URL('../generators/', import.meta.url))) {
    if (!f.endsWith('.js') || ['catalog.js', 'credits.js', 'about.js', 'index.js'].includes(f)) continue;
    const src = read('generators/' + f);
    const names = [...src.matchAll(/layerIndex\b[^{}\n]*?\bname: '([^'\n]+)'/g)].map((m) => m[1]);
    for (const n of names) if (!translated(n) && !own.has(n)) missing.add(`${f}: ${n}`);
  }
  assert.deepEqual([...missing], []);
});

test('tall settes inn igjen, og sammensatte etiketter oversettes del for del', () => {
  setLang('en');
  assert.equal(t('Antall lag'), 'Number of layers');
  assert.equal(t('Penn 3 · Lag 2'), 'Pen 3 · Layer 2');
  assert.equal(t('ukjent'), 'ukjent');
  setLang('nb');
  assert.equal(t('Antall lag'), 'Antall lag');
});

test('meldinger med navn og flere setninger oversettes på alle språk', () => {
  assert.equal(t('Lagret «Min penn 2».', 'da'), 'Gemte «Min penn 2».');
  assert.equal(t('Lagret «Min penn 2».', 'en'), 'Saved "Min penn 2".');
  assert.equal(t('Lagret «Min penn 2».', 'sv'), 'Sparade ”Min penn 2”.');
  assert.equal(t('Lagret «Min penn 2».', 'de'), '„Min penn 2“ gespeichert.');
  assert.equal(t('Fyll 2', 'de'), 'Füllung 2');
  assert.equal(t('Nye innstillinger. 3 innstillinger du har låst eller endret, ble beholdt.', 'en'), 'New settings. 3 settings you locked or changed were kept.');
  const image = 'Gråtonebilde, mørkt i helhet, høy kontrast. Stående format, 300 × 400 piksler (etter nedskalering for behandling).';
  assert.equal(t(image, 'en'), 'Greyscale image, dark overall, high contrast. Portrait format, 300 × 400 pixels (after downscaling for processing).');
});

test('dato i signaturen følger språket', () => {
  const d = new Date(2026, 11, 17);
  assert.equal(formatDate(d, 'auto', 'nb'), '17.12.2026');
  assert.equal(formatDate(d, 'auto', 'en'), '17 December 2026');
  assert.equal(formatDate(d, 'auto', 'sv'), '2026-12-17');
  assert.equal(formatDate(d, 'auto', 'de'), '17.12.2026');
  assert.equal(formatDate(d, 'long', 'da'), '17. december 2026');
  assert.equal(formatDate(d, 'long', 'sv'), '17 december 2026');
  assert.equal(formatDate(d, 'long', 'de'), '17. Dezember 2026');
  assert.equal(formatDate(d, 'iso', 'nb'), '2026-12-17');
});
