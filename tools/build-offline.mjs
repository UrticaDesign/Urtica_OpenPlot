// tools/build-offline.mjs
// Lager offline-versjonen: én HTML-fil (offline/urtica-openplot.html) som kan lagres på egen
// datamaskin og åpnes med et dobbeltklikk, uten internett og uten server.
// Alt er lagt inn i filen: p5.js (LGPL-2.1), stilene, logoen, appen og Web Workeren.
// Kart og demobildet hentes fra GitHub når maskinen er på nett.
//
// Bruk:  npm install esbuild  (et sted utenfor prosjektet)
//        ESBUILD_MODULE=/sti/til/node_modules/esbuild/lib/main.js node tools/build-offline.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES } from './build-guide.mjs';
import { withCsp } from './csp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esbuild = await import(process.env.ESBUILD_MODULE || 'esbuild');
const p5src = fs.readFileSync(path.join(root, 'vendor/p5.min.js'), 'utf8');
if (!p5src.startsWith('/*! p5.js v1.11.13')) throw new Error('Feil p5-versjon: ' + p5src.slice(0, 40));

// Filer som appen henter med relative stier (kart, demobilde), hentes fra GitHub
const BASE = 'https://raw.githubusercontent.com/UrticaDesign/Urtica_OpenPlot/main/core/offline.js';
const common = { bundle: true, format: 'iife', write: false, charset: 'utf8', define: { 'import.meta.url': JSON.stringify(BASE) }, logLevel: 'warning', legalComments: 'inline', minifyWhitespace: true, minifySyntax: true };
const app = (await esbuild.build({ ...common, entryPoints: [path.join(root, 'sketch.js')] })).outputFiles[0].text;
const worker = (await esbuild.build({ ...common, entryPoints: [path.join(root, 'core/worker.js')] })).outputFiles[0].text;

const safe = (js) => js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'assets/urtica-design-logo.png')).toString('base64');
// Eksempelbildene i velgeren for algoritmer (core/algoPicker.js)
const thumbDir = path.join(root, 'docs/guide/thumbs');
const thumbs = Object.fromEntries(fs.readdirSync(thumbDir).sort().map((f) => [f.replace(/\.jpg$/, ''), 'data:image/jpeg;base64,' + fs.readFileSync(path.join(thumbDir, f)).toString('base64')]));
const version = new Date().toISOString().slice(0, 10);

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('Fant ikke: ' + from);
  html = html.split(from).join(to);
};
swap('<link rel="stylesheet" href="style.css" />', `<style>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`);
swap('<script src="vendor/p5.min.js"></script>', `<script>\n/* p5.js 1.11.13, LGPL-2.1, https://p5js.org */\n${safe(p5src)}\n</script>`);
swap('src="assets/urtica-design-logo.png"', `src="${logo}"`);
swap(
  '<script type="module" src="sketch.js"></script>',
  `<script>\n// Web Workeren lagt inn som tekst, så den virker fra file://\nglobalThis.__PP_OFFLINE__ = ${JSON.stringify(version)};\nglobalThis.__PP_THUMBS__ = ${JSON.stringify(thumbs)};\nglobalThis.__PP_WORKER_URL__ = URL.createObjectURL(new Blob([${safe(JSON.stringify(worker))}], { type: 'text/javascript' }));\n</script>\n<script>\n${safe(app)}\n</script>`
);
// Manifestet hører til nett-appen; offline-filen installeres med zip-filen i stedet
swap('    <link rel="manifest" href="manifest.webmanifest" />\n', '');
swap('<title>Urtica OpenPlot</title>', `<title>Urtica OpenPlot (offline ${version})</title>`);
const icon = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'assets/icon', f)).toString('base64');
swap('href="assets/icon/urtica-openplot-32.png"', `href="${icon('urtica-openplot-32.png')}"`);
swap('href="assets/icon/urtica-openplot-180.png"', `href="${icon('urtica-openplot-180.png')}"`);
// Innholdsregelen må ha hashene til skriptene slik de står i den ferdige filen
html = withCsp(html.replace(/\r\n?/g, '\n'), { offline: true });
fs.mkdirSync(path.join(root, 'offline'), { recursive: true });
const out = path.join(root, 'offline/urtica-openplot.html');
fs.writeFileSync(out, html);
console.log('Skrev', out, (html.length / 1e6).toFixed(2), 'MB');

// Zip med skrivebordsikon: programmet, ikonene og en installasjonsfil for Windows, macOS og Linux
const { buildZip } = await import(path.join(root, 'core/zip.js'));
const inst = path.join(root, 'tools/offline-install');
const dir = 'Urtica OpenPlot/';
const read = (p) => new Uint8Array(fs.readFileSync(p));
const files = [
  { name: dir + 'urtica-openplot.html', data: new TextEncoder().encode(html) },
  { name: dir + 'LES-MEG.txt', data: read(path.join(inst, 'LES-MEG.txt')) },
  { name: dir + 'installer-windows.bat', data: fs.readFileSync(path.join(inst, 'installer-windows.bat'), 'utf8').replace(/\r?\n/g, '\r\n') },
  { name: dir + 'installer-mac.command', data: read(path.join(inst, 'installer-mac.command')), mode: 0o755 },
  { name: dir + 'installer-linux.sh', data: read(path.join(inst, 'installer-linux.sh')), mode: 0o755 },
  // Brukerveiledningen som PDF, én fil per språk
  ...Object.values(GUIDES).map((g) => g.file).filter((f) => fs.existsSync(path.join(root, 'assets/guide', f))).map((f) => ({ name: dir + 'veiledning/' + f, data: read(path.join(root, 'assets/guide', f)) })),
  ...['urtica-openplot.ico', 'urtica-openplot.icns', 'urtica-openplot-256.png', 'urtica-openplot-512.png'].map((f) => ({ name: dir + f, data: read(path.join(root, 'assets/icon', f)) })),
];
const zip = buildZip(files, new Date());
const zipOut = path.join(root, 'offline/urtica-openplot-offline.zip');
fs.writeFileSync(zipOut, zip);
console.log('Skrev', zipOut, (zip.length / 1e6).toFixed(2), 'MB');
