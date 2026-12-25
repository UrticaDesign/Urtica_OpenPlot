// Lager sw.js (tjenestearbeider for den installerbare nett-appen) med liste over alle filene appen trenger.
// Kjør etter endringer i koden: node tools/build-sw.mjs
// Versjonen er en hash av filinnholdet, så en ny versjon av appen gir ny hurtigbuffer og gammel slettes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GUIDES } from './build-guide.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const P5_URL = 'https://cdn.jsdelivr.net/npm/p5@1.11.13/lib/p5.min.js';
const include = ['index.html', 'style.css', 'sketch.js', 'feedback.config.js', 'manifest.webmanifest', 'LICENSE'];
const dirs = ['core', 'generators', 'i18n', 'vendor', 'assets/icon'];
const extra = ['assets/urtica-design-logo.png', 'assets/demo-ammonite.jpg'];
// Veiledningen har sitt eget lager: PDF-ene er store og hentes bare på nytt når de er endret
const guides = Object.values(GUIDES).map((g) => `assets/guide/${g.file}`).filter((f) => fs.existsSync(path.join(root, f)));
const guideHash = crypto.createHash('sha256');
for (const f of guides) guideHash.update(f).update(fs.readFileSync(path.join(root, f)));
const files = [...include];
const walk = (d) => {
  for (const name of fs.readdirSync(path.join(root, d)).sort()) {
    const rel = `${d}/${name}`;
    const st = fs.statSync(path.join(root, rel));
    if (st.isDirectory()) walk(rel);
    else if (/\.(js|mjs|json|png|ico|txt)$/.test(name)) files.push(rel);
  }
};
for (const d of dirs) walk(d);
for (const f of extra) if (fs.existsSync(path.join(root, f))) files.push(f);
const guideVersion = guideHash.digest('hex').slice(0, 12);
// core/version.js og version.json lages her og holdes utenfor hashen (de inneholder den)
const VERSION_JS = 'core/version.js';
const hash = crypto.createHash('sha256');
for (const f of files) if (f !== VERSION_JS) hash.update(f).update(fs.readFileSync(path.join(root, f)));
hash.update(guideVersion);
const version = hash.digest('hex').slice(0, 12);
// Datoen for utgaven beholdes så lenge innholdet er det samme, ellers settes den til nå
let built = new Date().toISOString().slice(0, 16) + 'Z';
try {
  const old = fs.readFileSync(path.join(root, VERSION_JS), 'utf8');
  const v = /APP_VERSION = '([0-9a-f]+)'/.exec(old)?.[1];
  const d = /APP_BUILT = '([^']+)'/.exec(old)?.[1];
  if (v === version && d) built = d;
} catch {}
const versionJs = `// Laget av tools/build-sw.mjs. Ikke rediger for hånd.
// Utgaven av Urtica OpenPlot: vises i panelet og brukes til å se etter nye utgaver.
export const APP_VERSION = '${version}';
export const APP_BUILT = '${built}';
`;
const versionJson = JSON.stringify({ version, built }) + '\n';
if (!files.includes(VERSION_JS)) files.push(VERSION_JS);

const sw = `// Laget av tools/build-sw.mjs. Ikke rediger for hånd.
// Tjenestearbeider for Urtica OpenPlot som installert nett-app: lagrer programfilene i nettleseren,
// så appen starter og virker uten nett. Ingenting sendes noe sted; filene hentes bare fra der appen ligger.
const VERSION = '${version}';
const CACHE = 'urtica-openplot-' + VERSION;
const RUNTIME = 'urtica-openplot-data';
// Veiledningen (PDF) ligger i et eget lager og hentes bare på nytt når den er endret
const GUIDE = 'urtica-openplot-guide-${guideVersion}';
const GUIDES = ${JSON.stringify(guides, null, 0).replace(/","/g, '",\n  "')};
const P5_URL = '${P5_URL}';
const FILES = ${JSON.stringify(['./', ...files], null, 0).replace(/","/g, '",\n  "')};

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      // Hver fil hentes med ?v=versjon og cache: 'reload', så verken nettleseren eller GitHub Pages sitt
      // mellomlager kan gi en eldre fil. Da er alle filene garantert fra samme utgave.
      await Promise.all(
        FILES.map(async (f) => {
          const res = await fetch(new Request(f + (f.includes('?') ? '&' : '?') + 'v=' + VERSION, { cache: 'reload' }));
          if (!res.ok) throw new Error(f + ': ' + res.status);
          await c.put(f, res);
        })
      );
      try {
        const r = await fetch(P5_URL, { mode: 'no-cors' });
        await c.put(P5_URL, r);
      } catch {
        /* p5 lagres neste gang appen er på nett */
      }
      // Mangler en PDF, installeres appen likevel. Den hentes da fra nettet når den trengs
      const g = await caches.open(GUIDE);
      await Promise.all(
        GUIDES.map(async (f) => {
          try {
            if (await g.match(f)) return;
            const res = await fetch(new Request(f + '?v=${guideVersion}', { cache: 'reload' }));
            if (res.ok) await g.put(f, res);
          } catch {
            /* hentes neste gang */
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('urtica-openplot-') && k !== CACHE && k !== RUNTIME && k !== GUIDE) await caches.delete(k);
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'version') e.source?.postMessage({ type: 'version', version: VERSION });
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && req.url !== P5_URL) return;
  // version.json brukes til å se etter nye utgaver og skal alltid hentes fra nettet
  if (same && url.pathname.endsWith('/version.json')) return;
  e.respondWith(
    (async () => {
      // Programfilene fra denne utgavens lager først, så eventuelle data hentet underveis
      const opts = { ignoreSearch: same && (req.mode === 'navigate' || url.searchParams.has('v')) };
      const hit = (await (await caches.open(CACHE)).match(req, opts)) || (await (await caches.open(GUIDE)).match(req)) || (await (await caches.open(RUNTIME)).match(req));
      if (hit) return hit;
      try {
        const res = await fetch(req);
        // Kartdata og andre filer som hentes ved bruk, lagres også, så de virker uten nett neste gang
        if (res.ok && same) (await caches.open(url.pathname.includes('/assets/guide/') ? GUIDE : RUNTIME)).put(req, res.clone());
        return res;
      } catch (err) {
        if (req.mode === 'navigate') return (await caches.match('./')) || Response.error();
        throw err;
      }
    })()
  );
});
`;
if (process.argv.includes('--check')) {
  // Brukes av testene: feiler hvis sw.js ikke er laget på nytt etter en endring i koden
  const cur = fs.existsSync(path.join(root, 'sw.js')) ? fs.readFileSync(path.join(root, 'sw.js'), 'utf8') : '';
  const curV = fs.existsSync(path.join(root, VERSION_JS)) ? fs.readFileSync(path.join(root, VERSION_JS), 'utf8') : '';
  if (cur !== sw || !curV.includes(`APP_VERSION = '${version}'`)) {
    console.error('sw.js er utdatert. Kjør: node tools/build-sw.mjs');
    process.exit(1);
  }
  console.log('sw.js er oppdatert (' + version + ')');
  process.exit(0);
}
fs.writeFileSync(path.join(root, 'sw.js'), sw);
fs.writeFileSync(path.join(root, VERSION_JS), versionJs);
fs.writeFileSync(path.join(root, 'version.json'), versionJson);
console.log(`sw.js: ${files.length + 1} filer og ${guides.length} veiledninger, versjon ${version}`);
