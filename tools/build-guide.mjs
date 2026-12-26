// tools/build-guide.mjs
// Lager brukerveiledningen på alle språk fra docs/guide/<språk>.md.
//   node tools/build-guide.mjs            PDF-ene i assets/guide (krever playwright og python3 med pypdf og pikepdf)
//   node tools/build-guide.mjs --md DIR   ferdig Markdown per språk (til det delte dokumentet)
//   node tools/build-guide.mjs --check    bare kontroll av kildene (brukes også av tests/guide.test.js)
//
// Navn på knapper og innstillinger skrives som [[norsk tekst]] og algoritmer som [[gen:id]] på alle språk.
// De hentes fra i18n, så veiledningen alltid bruker de samme navnene som programmet.
// [[tekst|short]] tar bort parenteser og forklaringer etter kolon. Algoritmelisten og kildene lages
// av generators/catalog.js og generators/credits.js.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { KEYS } from '../i18n/keys.js';
import { t } from '../core/i18n.js';
import { GROUPS, NAMES, DESCRIPTIONS } from '../generators/catalog.js';
import { getGenerator } from '../generators/index.js';
import { ALGO_CREDITS, DATA_CREDITS } from '../generators/credits.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'docs/guide');

export const GUIDES = {
  nb: { file: 'veiledning-nb.pdf', html: 'nb', toc: 'Innhold', page: 'Side', algo: 'Algoritme', what: 'Hva den gjør', nodata: 'Trenger egne kartdata' },
  da: { file: 'vejledning-da.pdf', html: 'da', toc: 'Indhold', page: 'Side', algo: 'Algoritme', what: 'Hvad den gør', nodata: 'Kræver egne kortdata' },
  en: { file: 'guide-en.pdf', html: 'en', toc: 'Contents', page: 'Page', algo: 'Algorithm', what: 'What it does', nodata: 'Needs your own map data' },
  sv: { file: 'vagledning-sv.pdf', html: 'sv', toc: 'Innehåll', page: 'Sida', algo: 'Algoritm', what: 'Vad den gör', nodata: 'Kräver egna kartdata' },
  de: { file: 'anleitung-de.pdf', html: 'de', toc: 'Inhalt', page: 'Seite', algo: 'Algorithmus', what: 'Was er macht', nodata: 'Benötigt eigene Kartendaten' },
};

const algoName = (id) => NAMES[id] || getGenerator(id)?.meta.name;
const NUM = /\d+(?:[.,]\d+)?/g;
const keySet = new Set(KEYS);
const known = (s) => keySet.has(s) || keySet.has(s.replace(NUM, '#'));
const short = (s) => s.replace(/\s*\([^)]*\)/g, '').replace(/:\s.*$/, '').trim();

/** Navn på knapp, innstilling eller algoritme på språket. Ukjente navn stopper byggingen. */
function label(raw, lang) {
  const [text, mod] = raw.split('|');
  const src = text.startsWith('gen:') ? algoName(text.slice(4)) : text;
  if (!src || !known(src)) throw new Error(`Ukjent navn i veiledningen (${lang}): [[${raw}]]`);
  const out = t(src, lang);
  return mod === 'short' ? short(out) : out;
}

export function readGuide(lang) {
  return fs.readFileSync(path.join(SRC, `${lang}.md`), 'utf8');
}

/** Oppbygningen av en kilde: brukes til å kontrollere at alle språkene har det samme innholdet. */
export function outline(src) {
  const code = src.match(/```[\s\S]*?```/g) || [];
  const s = src.replace(/```[\s\S]*?```/g, '```');
  return {
    blocks: s.split('\n').filter((l) => l.trim()).map((l) => {
      const h = l.match(/^(#+) .*?(\{#[\w-]+\})?$/);
      if (h) return h[1] + (h[2] || '');
      if (l.startsWith('|')) return 'rad' + (l.match(/(?<!\\)\|/g).length - (l.match(/\|short\]\]/g) || []).length);
      if (/^\d+\. /.test(l)) return l.match(/^\d+/)[0];
      if (l.startsWith('- ')) return '-';
      if (l.startsWith('> ')) return '>';
      return l.startsWith('{{') || l.startsWith('```') ? l : 'avsnitt';
    }),
    labels: [...s.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]).sort(),
    links: [...s.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).sort(),
    code,
  };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Setter inn navn, antall, algoritmeliste og kilder. Resultatet er vanlig Markdown. */
export function resolveGuide(lang, src = readGuide(lang)) {
  const g = GUIDES[lang];
  const credit = ([text, url]) => (url ? `[${t(text, lang).replace(/[[\]]/g, '')}](${url.replace(/\(/g, '%28').replace(/\)/g, '%29')})` : t(text, lang));
  const macros = {
    count: () => String(GROUPS.flatMap((x) => x[1]).length),
    groups: () => String(GROUPS.length),
    algorithms: () =>
      GROUPS.map(([name, ids]) => `### ${t(name, lang)}\n\n| {{thumb}} ${g.algo} | ${g.what} |\n|---|---|\n` + ids.map((id) => `| {{thumb:${id}}} **${t(algoName(id), lang)}** | ${t(DESCRIPTIONS[id], lang)} |`).join('\n')).join('\n\n'),
    datacredits: () => DATA_CREDITS.map((c) => `- ${credit(c)}`).join('\n'),
    credits: () => GROUPS.flatMap((x) => x[1]).filter((id) => ALGO_CREDITS[id]?.length).map((id) => `- **${t(algoName(id), lang)}:** ${ALGO_CREDITS[id].map(credit).join(' · ')}`).join('\n'),
    literature: () => fs.readFileSync(path.join(SRC, 'literature.md'), 'utf8').trim(),
  };
  return src
    .replace(/\[\[([^\]]+)\]\]/g, (m, raw, at, all) => {
      const name = label(raw, lang);
      // Står navnet alt i uthevet skrift, legges det ikke stjerner rundt en gang til
      const line = all.slice(all.lastIndexOf('\n', at) + 1, at);
      return (line.match(/\*\*/g) || []).length % 2 ? name : `**${name}**`;
    })
    .replace(/\{\{(count|groups|algorithms|datacredits|credits|literature)\}\}/g, (m, k) => macros[k]());
}

const dataUri = (file, type) => `data:image/${type};base64,` + fs.readFileSync(file).toString('base64');
const shotFile = (name, lang) => path.join(SRC, 'shots', `${name}-${lang}.jpg`);

function inline(s, lang) {
  const g = GUIDES[lang];
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\{\{thumb\}\} /g, '')
    .replace(/\{\{thumb:(\w+)\}\} /g, (m, id) => {
      const f = path.join(SRC, 'thumbs', id + '.jpg');
      return fs.existsSync(f) ? `<img class="thumb" src="${dataUri(f, 'jpeg')}" alt="">` : `<span class="thumb none">${g.nodata}</span>`;
    })
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\*([^*\s][^*]*)\*/g, '<i>$1</i>');
}

export function guideHtml(lang, pages = null) {
  const g = GUIDES[lang];
  const lines = resolveGuide(lang).split('\n');
  const out = [];
  const toc = [];
  let title = '';
  let chapter = 0;
  let part = 0;
  let n = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const h = l.match(/^(#{1,3}) (.*?)(?: \{#([\w-]+)\})?$/);
    if (h) {
      if (h[1] === '#') title = h[2];
      else {
        const top = h[1] === '##';
        if (top) (chapter++, (part = 0));
        else part++;
        const id = h[3] || `h${++n}`;
        const no = top ? `${chapter}` : `${chapter}.${part}`;
        toc.push({ id, no, text: h[2], top });
        out.push(`<${top ? 'h2' : 'h3'} id="${id}"><span class="no">${no}</span> ${inline(h[2], lang)}</${top ? 'h2' : 'h3'}>`);
      }
    } else if (l.startsWith('```')) {
      const code = [];
      while (!lines[++i].startsWith('```')) code.push(lines[i]);
      out.push(`<pre>${esc(code.join('\n'))}</pre>`);
    } else if (l.startsWith('|')) {
      const rows = [];
      for (; lines[i]?.startsWith('|'); i++) rows.push(lines[i].slice(1, -1).split('|').map((c) => c.trim()));
      i--;
      const thumbs = rows[0][0].startsWith('{{thumb}}');
      out.push(`<table class="${thumbs ? 'algos' : ''} c${rows[0].length}"><thead><tr>${rows[0].map((c) => `<th>${inline(c, lang)}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map((r) => `<tr>${r.map((c) => `<td>${inline(c, lang)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    } else if (/^(- |\d+\. )/.test(l)) {
      const ol = /^\d/.test(l);
      const items = [];
      for (; /^(- |\d+\. )/.test(lines[i] || ''); i++) items.push(`<li>${inline(lines[i].replace(/^(- |\d+\. )/, ''), lang)}</li>`);
      i--;
      out.push(ol ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
    } else if (l.startsWith('> ')) out.push(`<p class="tip">${inline(l.slice(2), lang)}</p>`);
    else if (l.startsWith('{{shot:')) out.push(`<img class="shot ${l.match(/shot:(\w+)/)[1]}" src="${dataUri(shotFile(l.match(/shot:(\w+)/)[1], lang), 'jpeg')}" alt="">`);
    else if (l.trim()) out.push(`<p>${inline(l, lang)}</p>`);
  }
  const firstH2 = out.findIndex((x) => x.startsWith('<h2'));
  const row = (e) => `<li class="${e.top ? 'top' : ''}"><a href="#${e.id}"><span class="no">${e.no}</span><span class="tx">${inline(e.text, lang)}</span><span class="dots"></span><span class="pg">${pages?.[e.id] ?? '00'}</span></a></li>`;
  return `<!doctype html><html lang="${g.html}"><head><meta charset="utf-8"><title>Urtica OpenPlot: ${title}</title><style>${CSS}</style></head><body>
<section class="cover"><img class="icon" src="${dataUri(path.join(root, 'assets/icon/urtica-openplot-256.png'), 'png')}" alt=""><h1>Urtica OpenPlot<small>${title}</small></h1><div class="intro">${out.slice(0, firstH2).join('\n')}</div></section>
<nav class="toc"><p class="toc-h">${g.toc}</p><ol>${toc.map(row).join('')}</ol></nav>
<main>${out.slice(firstH2).join('\n')}</main></body></html>`;
}

const CSS = `
@page { size: A4; margin: 27mm 18mm 19mm; }
* { box-sizing: border-box; }
body { font: 10.5pt/1.5 "Inter", "Noto Sans", "DejaVu Sans", "Noto Color Emoji", sans-serif; color: #1d1d1f; margin: 0; }
a { color: #1f5fa8; text-decoration: none; }
h1 { font-size: 30pt; line-height: 1.15; margin: 6mm 0 8mm; }
h1 small { display: block; font-size: 17pt; font-weight: 500; color: #b85510; margin-top: 2mm; }
h2 { font-size: 18pt; line-height: 1.25; margin: 0 0 4mm; padding-bottom: 2mm; border-bottom: 2px solid #e8792b; break-before: page; break-after: avoid; }
main > h2:first-child { break-before: page; }
h3 { font-size: 12.5pt; margin: 7mm 0 2mm; break-after: avoid; }
h2 .no, h3 .no { color: #b85510; margin-right: 1.5mm; }
p { margin: 0 0 3mm; orphans: 3; widows: 3; }
/* Tysk og engelsk: litt tettere, så kapitlene ikke får en nesten tom side til slutt */
:lang(de) main { font-size: 95%; line-height: 1.44; }
:lang(de) h3 { margin-top: 5mm; }
:lang(de) td { padding-block: 1.3mm; }
:lang(en) main { font-size: 97%; line-height: 1.46; }
ul, ol { margin: 0 0 3.5mm; padding-left: 6mm; }
li { margin-bottom: 1.2mm; }
.cover { min-height: 215mm; }
.cover .icon { width: 34mm; display: block; margin-top: 28mm; }
.intro { max-width: 135mm; font-size: 11.5pt; }
.toc { break-before: page; }
.toc-h { font-size: 18pt; font-weight: 700; margin: 0 0 4mm; padding-bottom: 2mm; border-bottom: 2px solid #e8792b; }
.toc ol { list-style: none; padding: 0; margin: 0; columns: 2; column-gap: 9mm; font-size: 8.6pt; line-height: 1.3; }
.toc li { margin: 0 0 .6mm; break-inside: avoid; }
.toc li.top { font-weight: 700; margin-top: 1.9mm; break-after: avoid; }
.toc a { display: flex; color: inherit; align-items: baseline; }
.toc .no { flex: 0 0 8.5mm; color: #b85510; }
.toc .tx { flex: 0 1 auto; }
.toc .dots { flex: 1 0 3mm; border-bottom: 1px dotted #aaa; margin: 0 1mm; }
table { border-collapse: collapse; width: 100%; margin: 1mm 0 5mm; font-size: 9.5pt; line-height: 1.42; }
th { text-align: left; background: #d3dfef; padding: 1.6mm 2.4mm; }
td { vertical-align: top; padding: 1.6mm 2.4mm; border-bottom: 1px solid #d9dce1; }
tr { break-inside: avoid; }
thead { display: table-header-group; }
.algos td:first-child { width: 47%; }
.algos td { vertical-align: middle; }
.algos td:first-child b { display: inline-block; width: 46mm; vertical-align: middle; }
.thumb { width: 21mm; height: 27mm; object-fit: contain; vertical-align: middle; margin-right: 3mm; border: 1px solid #d9dce1; background: #fff; }
.thumb.none { display: inline-flex; align-items: center; text-align: center; font-size: 7pt; color: #666; padding: 1mm; }
#datakilder ~ ul { font-size: 8.8pt; line-height: 1.42; }
:lang(de) #datakilder ~ ul { font-size: 8.6pt; line-height: 1.4; }
.tip { background: #e9f5ec; border-left: 3px solid #2e9d58; padding: 2.4mm 3.5mm; margin: 3mm 0 5mm; break-inside: avoid; }
.shot.sim { width: 112mm; }
.shot.overview { width: 150mm; }
.shot { max-width: 100%; border: 1px solid #cfd3d8; border-radius: 2mm; margin: 1mm 0 4mm; break-inside: avoid; }
code { font: 9pt "DejaVu Sans Mono", monospace; background: #f1f2f4; padding: 0 .8mm; border-radius: .6mm; }
pre { font: 8.5pt/1.45 "DejaVu Sans Mono", monospace; background: #f1f2f4; padding: 3mm 4mm; border-radius: 1.5mm; break-inside: avoid; }
`;

const PAGES_PY = `
import sys, json, pypdf
r = pypdf.PdfReader(sys.argv[1])
print(json.dumps({k.lstrip('/'): r.get_destination_page_number(d) + 1 for k, d in r.named_destinations.items()}))
`;

// Logoen ligger på hver side; like objekter lagres bare én gang og pakkes sammen, så filen blir mindre
const PACK_PY = `
import sys, io, pypdf, pikepdf
w = pypdf.PdfWriter(clone_from=sys.argv[1])
w.compress_identical_objects(remove_duplicates=True, remove_unreferenced=True)
b = io.BytesIO()
w.write(b)
pikepdf.open(b).save(sys.argv[1], object_stream_mode=pikepdf.ObjectStreamMode.generate, compress_streams=True)
`;

async function buildPdfs(langs) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const logo = dataUri(path.join(root, 'assets/urtica-design-logo.png'), 'png');
  const browser = await chromium.launch();
  fs.mkdirSync(path.join(root, 'assets/guide'), { recursive: true });
  await Promise.all(langs.map(async (lang) => {
    const g = GUIDES[lang];
    const out = path.join(root, 'assets/guide', g.file);
    const page = await browser.newPage();
    const title = readGuide(lang).match(/^# (.*)$/m)[1];
    const bar = 'width:100%;margin:0 18mm;font:8pt Inter,sans-serif;color:#555;display:flex;justify-content:space-between;align-items:center';
    const opts = {
      path: out, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, outline: true, tagged: true,
      headerTemplate: `<div style="${bar}"><span>Urtica OpenPlot · ${title}</span><img src="${logo}" style="height:13mm"></div>`,
      footerTemplate: `<div style="${bar}"><span>urticadesign.github.io/Urtica_OpenPlot</span><span>${g.page} <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    };
    // To runder: først finnes sidetallene, så skrives de inn i innholdsfortegnelsen
    let pages = null;
    for (let i = 0; i < 2; i++) {
      await page.setContent(guideHtml(lang, pages), { waitUntil: 'load' });
      await page.pdf(opts);
      const r = spawnSync('python3', ['-c', PAGES_PY, out], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error(r.stderr);
      const next = JSON.parse(r.stdout);
      if (pages && JSON.stringify(pages) !== JSON.stringify(next)) throw new Error('Sidetallene flyttet seg i ' + lang);
      pages = next;
    }
    const packed = spawnSync('python3', ['-c', PACK_PY, out], { encoding: 'utf8' });
    if (packed.status !== 0) throw new Error(packed.stderr);
    await page.close();
    console.log(`${g.file}: ${(fs.statSync(out).size / 1e6).toFixed(2)} MB`);
  }));
  await browser.close();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const langs = Object.keys(GUIDES).filter((l) => fs.existsSync(path.join(SRC, `${l}.md`)));
  if (args[0] === '--check') langs.forEach(resolveGuide);
  else if (args[0] === '--md') langs.forEach((l) => fs.writeFileSync(path.join(args[1], `${l}.md`), resolveGuide(l)));
  else await buildPdfs(args.length ? args : langs);
}
