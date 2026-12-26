// tools/build-wiki.mjs
// Lager sidene til wikien på GitHub fra brukerveiledningen, så teksten bare vedlikeholdes ett sted.
//   node tools/build-wiki.mjs DIR     skriver sidene i DIR (en klone av Urtica_OpenPlot.wiki.git)
//
// Hvert kapittel i docs/guide/<språk>.md blir en side. Startsidene ligger i docs/wiki/<språk>.md og bruker
// de samme [[navnene]] og {{…}} som veiledningen, {{pages}} for listen over sidene,
// {{open}} for knappen som åpner programmet og {{download}} for
// knappen som laster ned zip-filen til bruk uten nett (docs/wiki/open-<språk>.png og download-<språk>.png).
// Lenker til #id virker fra alle sidene. Bildene hentes fra docs/guide på main og kopieres ikke.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GUIDES, resolveGuide } from './build-guide.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'https://github.com/UrticaDesign/Urtica_OpenPlot';
const RAW = 'https://raw.githubusercontent.com/UrticaDesign/Urtica_OpenPlot/main';
const APP = 'https://urticadesign.github.io/Urtica_OpenPlot/';
const ZIP = `${REPO}/raw/main/offline/urtica-openplot-offline.zip`;

/** Språkets navn og startside. Home er siden GitHub åpner først. Språkene vises i denne rekkefølgen. */
export const WIKI = {
  nb: { name: 'Norsk', start: 'Home', open: 'Åpne programmet', download: 'Last ned programmet', first: 'Startside', onPage: 'På denne siden' },
  da: { name: 'Dansk', start: 'Dansk', open: 'Åbn programmet', download: 'Download programmet', first: 'Startside', onPage: 'På denne side' },
  sv: { name: 'Svenska', start: 'Svenska', open: 'Öppna programmet', download: 'Ladda ner programmet', first: 'Startsida', onPage: 'På den här sidan' },
  en: { name: 'English', start: 'English', open: 'Open the program', download: 'Download the program', first: 'Start page', onPage: 'On this page' },
  de: { name: 'Deutsch', start: 'Deutsch', open: 'Programm öffnen', download: 'Programm herunterladen', first: 'Startseite', onPage: 'Auf dieser Seite' },
};

const encode = (s) => encodeURIComponent(s).replace(/\(/g, '%28').replace(/\)/g, '%29');
const fileName = (title) => title.replace(/[\\/:*?"<>|]/g, '').replace(/ /g, '-');
const url = (file, slug) => `${REPO}/wiki/${encode(file)}${slug ? '#' + encode(slug) : ''}`;
/** Ankeret GitHub lager av en overskrift. */
const slugOf = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').trim().replace(/\s/g, '-');

/** Deler veiledningen i kapitler: [{ id, title, body, heads: [{ id, text }] }] */
function chapters(lang) {
  const out = [];
  let code = false;
  for (const l of resolveGuide(lang).split('\n')) {
    if (l.startsWith('```')) code = !code;
    const h = !code && l.match(/^(##|###) (.*?)(?: \{#([\w-]+)\})?$/);
    if (h?.[1] === '##') out.push({ id: h[3], title: h[2], body: [], heads: [] });
    else if (out.length) {
      if (h) out.at(-1).heads.push({ id: h[3], text: h[2] });
      out.at(-1).body.push(h ? `### ${h[2]}` : l);
    }
  }
  return out;
}

/** Alle filene i wikien: { filnavn: innhold } */
export function buildWiki() {
  const langs = Object.keys(WIKI);
  const book = Object.fromEntries(langs.map((l) => [l, chapters(l)]));

  // Alle sidene ligger i samme mappe. Har to språk samme overskrift, får det siste språket navnet sitt bak.
  const used = new Set(langs.map((l) => WIKI[l].start.toLowerCase()));
  for (const lang of langs) {
    for (const c of book[lang]) {
      c.file = fileName(c.title);
      if (used.has(c.file.toLowerCase())) c.file = fileName(`${c.title} (${WIKI[lang].name})`);
      if (used.has(c.file.toLowerCase())) throw new Error(`To wikisider heter ${c.file}`);
      used.add(c.file.toLowerCase());
    }
  }

  const convert = (md, lang) => {
    const targets = new Map(book[lang].flatMap((c) => [[c.id, url(c.file)], ...c.heads.filter((h) => h.id).map((h) => [h.id, url(c.file, slugOf(h.text))])]));
    const thumb = (id) => (fs.existsSync(path.join(root, 'docs/guide/thumbs', id + '.jpg')) ? `<img src="${RAW}/docs/guide/thumbs/${id}.jpg" width="130" alt="">` : `*${GUIDES[lang].nodata}*`);
    return md
      .replace(/\{\{thumb\}\} /g, '')
      .replace(/\{\{thumb:(\w+)\}\} /g, (m, id) => `${thumb(id)}<br>`)
      .replace(/\{\{shot:(\w+)\}\}/g, (m, name) => `<img src="${RAW}/docs/guide/shots/${name}-${lang}.jpg" width="760" alt="Urtica OpenPlot">`)
      .replace(/\{\{(open|download)\}\}/g, (m, k) => `<a href="${k === 'open' ? APP : ZIP}"><img src="${RAW}/docs/wiki/${k}-${lang}.png" width="320" alt="${WIKI[lang][k]}"></a>`)
      .replace(/\{\{pages\}\}/g, () => book[lang].map((c) => `- [${c.title}](${url(c.file)})`).join('\n'))
      .replace(/\]\(#([\w-]+)\)/g, (m, id) => {
        if (!targets.has(id)) throw new Error(`Ukjent lenke i wikien (${lang}): #${id}`);
        return `](${targets.get(id)})`;
      });
  };
  const languages = (now, target) => `🌐 ${langs.map((l) => (l === now ? `**${WIKI[l].name}**` : `[${WIKI[l].name}](${url(target(l))})`)).join(' · ')}`;
  const open = (lang) => `**[▶ ${WIKI[lang].open}](${APP})**`;

  const files = {};
  for (const lang of langs) {
    const w = WIKI[lang];
    const start = fs.readFileSync(path.join(root, 'docs/wiki', `${lang}.md`), 'utf8').trim();
    files[w.start] = `${languages(lang, (l) => WIKI[l].start)}\n\n${convert(resolveGuide(lang, start), lang)}\n`;
    book[lang].forEach((c, i) => {
      const toc = c.heads.length ? `**${w.onPage}**\n\n${c.heads.map((h) => `- [${h.text}](${url(c.file, slugOf(h.text))})`).join('\n')}\n\n` : '';
      const link = (x, text) => `[${text}](${url(x.file)})`;
      const prev = i ? link(book[lang][i - 1], `← ${book[lang][i - 1].title}`) : `[← ${w.first}](${url(w.start)})`;
      const next = book[lang][i + 1] ? ` · ${link(book[lang][i + 1], `${book[lang][i + 1].title} →`)}` : '';
      files[c.file] = `${languages(lang, (l) => book[l][i].file)}\n\n${open(lang)}\n\n${toc}${convert(c.body.join('\n').trim(), lang)}\n\n---\n\n${prev}${next}\n`;
    });
  }
  files._Sidebar = `[**Urtica OpenPlot**](${APP})\n\n` + langs.map((lang) => `<details${lang === 'nb' ? ' open' : ''}><summary><b>${WIKI[lang].name}</b></summary>\n\n- ${open(lang)}\n- [${WIKI[lang].first}](${url(WIKI[lang].start)})\n${book[lang].map((c) => `- [${c.title}](${url(c.file)})`).join('\n')}\n\n</details>`).join('\n\n') + '\n';
  files._Footer = `<img src="${RAW}/assets/urtica-design-logo.png" width="90" alt="Urtica design">\n\n© 2026 Urtica design · [GPL-3.0](${REPO}/blob/main/LICENSE) · [Urtica OpenPlot](${APP}) · [GitHub](${REPO}) · [urticaopenplot@gmail.com](mailto:urticaopenplot@gmail.com)\n`;
  return Object.fromEntries(Object.entries(files).map(([k, v]) => [`${k}.md`, v]));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) throw new Error('Bruk: node tools/build-wiki.mjs DIR');
  const files = buildWiki();
  // Alt i wikien lages her, så sider som har fått nytt navn, ikke blir liggende
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.md') && !files[f]) fs.rmSync(path.join(dir, f));
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  console.log(`${Object.keys(files).length} filer i ${dir}`);
}
