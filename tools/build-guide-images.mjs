// tools/build-guide-images.mjs
// Bildene i brukerveiledningen: et eksempel av hver algoritme (docs/guide/thumbs) og skjermbilder på hvert
// språk med nummererte merker (docs/guide/shots). Kjøres når utseendet eller algoritmene endres.
//   node tools/build-guide-images.mjs [thumbs] [shots] [språk …]
// Krever playwright, og python3 med Pillow for å gjøre eksempelbildene små.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GROUPS } from '../generators/catalog.js';
import { LANGS } from '../core/i18n.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2);
const all = !args.includes('thumbs') && !args.includes('shots');
const langs = args.filter((a) => LANGS.includes(a));
const types = { js: 'text/javascript', mjs: 'text/javascript', html: 'text/html', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', json: 'application/json' };
const server = http.createServer((q, r) => {
  const p = path.join(root, decodeURI(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': types[p.split('.').pop()] || 'application/octet-stream' }).end(fs.readFileSync(p));
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();

async function open(lang, scale) {
  const ctx = await browser.newContext({ viewport: { width: 1480, height: 900 }, deviceScaleFactor: scale, serviceWorkers: 'block', acceptDownloads: true });
  const page = await ctx.newPage();
  // Startsiden vises første gang og ville dekket skjermbildene
  await page.addInitScript(() => localStorage.setItem('penplotter-generator:start-shown:v1', '1'));
  await page.goto(base);
  await page.waitForFunction(() => document.querySelector('#generator-select option'));
  await page.selectOption('#lang-select', lang);
  return page;
}
/** Venter til tegningen er regnet ut og statistikken står stille. */
async function settled(page) {
  await page.waitForTimeout(400);
  let last = '';
  for (let same = 0; same < 4; ) {
    await page.waitForTimeout(150);
    const v = await page.evaluate(() => [document.querySelector('#busy').hidden, document.querySelector('#stat-lines').textContent, document.querySelector('#stat-ms').textContent].join());
    same = v === last && v.startsWith('true') ? same + 1 : 0;
    last = v;
  }
}

// Disse viser ingenting riktig uten egne kartdata, og får en merknad i stedet for et bilde
const NEEDS_FILE = new Set(['streetMap', 'figureGround', 'gpxTrack']);

async function thumbs() {
  const dir = path.join(root, 'docs/guide/thumbs');
  fs.mkdirSync(dir, { recursive: true });
  const ids = GROUPS.flatMap((g) => g[1]).filter((id) => !NEEDS_FILE.has(id));
  const work = async () => {
    const page = await open('nb', 1);
    const view = await browser.newPage({ viewport: { width: 252, height: 324 } });
    while (ids.length) {
      const id = ids.shift();
      await page.selectOption('#generator-select', id, { force: true });
      await settled(page);
      const [d] = await Promise.all([page.waitForEvent('download'), page.click('#btn-svg')]);
      const svg = fs.readFileSync(await d.path(), 'utf8').replace(/viewBox="[^"]*"/, 'viewBox="18 18 174 261"');
      await view.setContent(`<style>body{margin:0;background:#fff}svg{display:block;width:252px;height:324px}</style>${svg.slice(svg.indexOf('<svg'))}`);
      await view.screenshot({ path: path.join(dir, id + '.png') });
    }
  };
  await Promise.all([work(), work(), work()]);
  const r = spawnSync('python3', ['-c', 'import sys,glob,os\nfrom PIL import Image\nfor f in glob.glob(sys.argv[1]+"/*.png"):\n  Image.open(f).convert("RGB").resize((189,243),Image.LANCZOS).save(f[:-4]+".jpg",quality=58,optimize=True); os.remove(f)', dir], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
}

/** Setter nummererte merker ved elementene [velger, x-andel, y-andel]. */
const mark = (page, list) =>
  page.evaluate((items) => {
    document.querySelectorAll('.guide-mark').forEach((e) => e.remove());
    items.forEach(([sel, fx, fy], i) => {
      const b = document.querySelector(sel).getBoundingClientRect();
      const m = document.createElement('div');
      m.className = 'guide-mark';
      m.textContent = i + 1;
      m.style.cssText = `position:fixed;z-index:9999;left:${b.left + b.width * fx - 15}px;top:${b.top + b.height * fy - 15}px;width:30px;height:30px;border-radius:50%;background:#c2185b;color:#fff;font:700 17px/30px Inter,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff,0 1px 5px #0006`;
      document.body.append(m);
    });
  }, list);

async function shots(lang) {
  const page = await open(lang, 1.5);
  const shot = (name, sel) => (sel ? page.locator(sel) : page).screenshot({ path: path.join(root, 'docs/guide/shots', `${name}-${lang}.jpg`), type: 'jpeg', quality: 62 });
  await settled(page);
  await mark(page, [['.algo-box', 1, 0.08], ['#theme-algo .theme-head', 0.97, 0.5], ['#canvas-holder', 0.7, 0.3], ['#stage-tools .tool-row', 1, 0], ['#stats', 0.97, 0.5], ['#btn-svg', 0.5, 1.5]]);
  await shot('overview');
  await mark(page, []);
  // Terningen og menyer skal ikke ha fokus på bildene
  await page.selectOption('#generator-select', 'crossHatching', { force: true });
  await settled(page);
  await page.evaluate(() => { document.activeElement?.blur(); document.querySelector('#image-section').scrollIntoView(); });
  await page.waitForTimeout(500);
  await shot('image');
  await page.evaluate(() => document.querySelector('#panel').scrollTo(0, 0));
  await page.selectOption('#generator-select', 'flowField', { force: true });
  await settled(page);
  await page.click('#btn-stage-sim');
  await page.waitForTimeout(4000);
  await shot('sim', '#stage');
  await page.close();
}

if (all || args.includes('thumbs')) await thumbs();
if (all || args.includes('shots')) {
  fs.mkdirSync(path.join(root, 'docs/guide/shots'), { recursive: true });
  for (const l of langs.length ? langs : LANGS) await shots(l);
}
await browser.close();
server.close();
