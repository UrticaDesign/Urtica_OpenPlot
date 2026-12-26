// generators/vectorImport.js
// Fase 11 «Eksperimentelt»: tegner en opplastet fil fra en annen maskin eller et annet program
// som streker for penplotteren: SVG, DXF (CAD og laser), G-code (fres, laser, 3D-printer),
// HPGL (vinylkutter og eldre plottere) og broderifiler (DST, EXP, JEF, PES). Selve lesingen skjer i core/vectorImport.js
// i hovedtråden; generatoren får ferdige polylinjer i mm (ctx.vectorData).

import { parseSVG } from '../core/vectorImport.js';
import { simplify } from '../core/polyline.js';

export const meta = {
  id: 'vectorImport',
  name: 'Fra andre maskiner (SVG, DXF, G-code, HPGL, broderi)',
  category: 'Eksperimentelt',
  seedless: true,
  usesVector: true,
  params: [
    { key: 'fit', label: 'Størrelse', type: 'select', options: ['contain', 'actual'], labels: { contain: 'Tilpass til tegneområdet', actual: 'Ekte størrelse fra filen (mm)' }, default: 'contain', help: 'Last opp filen i seksjonen «Fil fra en annen maskin» i panelet. Ekte størrelse beholder millimeterne fra filen; det som havner utenfor margen, klippes bort.' },
    { key: 'sizePct', label: 'Størrelse på arket (%)', type: 'range', min: 10, max: 100, step: 1, default: 100, showIf: { fit: 'contain' } },
    { key: 'scalePct', label: 'Skala (%)', type: 'range', min: 10, max: 400, step: 1, default: 100, showIf: { fit: 'actual' } },
    { key: 'offsetXMm', label: 'Flytt sideveis (mm)', type: 'range', min: -150, max: 150, step: 0.5, default: 0 },
    { key: 'offsetYMm', label: 'Flytt opp/ned (mm)', type: 'range', min: -150, max: 150, step: 0.5, default: 0 },
    { key: 'rotateDeg', label: 'Rotasjon (°)', type: 'range', min: -180, max: 180, step: 1, default: 0 },
    { key: 'mirror', label: 'Speiling', type: 'select', options: ['none', 'h', 'v'], labels: { none: 'Ingen', h: 'Speil sideveis', v: 'Speil opp/ned' }, default: 'none' },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['file', 'single'], labels: { file: 'Lag og farger fra filen (opptil 6)', single: 'Alt på ett lag' }, default: 'file' },
    { key: 'minLenMm', label: 'Fjern biter kortere enn (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 0, help: 'Små biter fra broderi- og CAD-filer kan gi mange unødvendige pennløft.' },
    { key: 'simplifyMm', advanced: true, label: 'Forenkle linjene (mm)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.02 },
    { type: 'heading', label: 'G-code: lag og dybder' },
    { key: 'zMode', label: 'Hvilke lag (Z-høyder)', type: 'select', options: ['all', 'one', 'every'], labels: { all: 'Alle', one: 'Bare ett lag', every: 'Hvert n-te lag' }, default: 'all', help: 'For 3D-printer er et lag én høyde. For fres er det én dybde. Gjelder bare G-code.' },
    { key: 'zIndex', label: 'Lag nummer', type: 'range', min: 1, max: 500, step: 1, default: 1, showIf: { zMode: 'one' } },
    { key: 'zEvery', label: 'Hvert n-te lag', type: 'range', min: 1, max: 50, step: 1, default: 5, showIf: { zMode: 'every' } },
    { key: 'zLayers', label: 'Fordel høydene på penner', type: 'checkbox', default: false, help: 'Hver Z-høyde (eller dybde) får sitt eget pennelag, opptil 6.' },
    { key: 'showTravel', label: 'Vis flytting uten tegning som eget lag', type: 'checkbox', default: false },
  ],
};

// Eksempel når ingen fil er lastet opp: et tannhjul med hull og et blad, som en liten laserfil
const DEMO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="120mm" height="80mm" viewBox="0 0 120 80">
<g inkscape:groupmode="layer" inkscape:label="Kutt"><path d="M40 8 L44 8 L45 14 A26 26 0 0 1 51 16.5 L55.5 12.5 L58.5 15.5 L54.5 20 A26 26 0 0 1 57 26 L63 27 L63 31 L57 32 A26 26 0 0 1 54.5 38 L58.5 42.5 L55.5 45.5 L51 41.5 A26 26 0 0 1 45 44 L44 50 L40 50 L39 44 A26 26 0 0 1 33 41.5 L28.5 45.5 L25.5 42.5 L29.5 38 A26 26 0 0 1 27 32 L21 31 L21 27 L27 26 A26 26 0 0 1 29.5 20 L25.5 15.5 L28.5 12.5 L33 16.5 A26 26 0 0 1 39 14 Z" stroke="#ff0000" fill="none"/>
<circle cx="42" cy="29" r="7" stroke="#ff0000" fill="none"/>
<path d="M78 70 C 70 50 80 25 108 12 C 112 40 100 62 78 70 Z" stroke="#ff0000" fill="none"/></g>
<g inkscape:groupmode="layer" inkscape:label="Rill"><path d="M78 70 Q 92 42 108 12 M86 55 L 96 52 M91 44 L 102 40 M84 50 L 82 40 M90 38 L 89 28" stroke="#0000ff" fill="none"/>
<path d="M30 62 h 24 M 30 66 h 18 M 30 70 h 21" stroke="#0000ff" fill="none"/></g></svg>`;
let demo = null;

const plLen = (pl) => {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
};

export function generate({ boundsMm: b, params: p, vectorData }) {
  let data = vectorData && vectorData.layers?.length ? vectorData : null;
  if (!data) data = demo || (demo = { ...parseSVG(DEMO_SVG), kind: 'svg', name: 'Eksempel' });
  // Velg linjer (Z-filter for G-code, flytting)
  const zLevels = data.gcode?.zLevels || null;
  const zKey = (z) => Math.round(z * 1000) / 1000;
  let allowZ = null;
  if (zLevels && zLevels.length > 1) {
    if (p.zMode === 'one') allowZ = new Set([zLevels[Math.min(zLevels.length, Math.max(1, p.zIndex)) - 1]]);
    else if (p.zMode === 'every') allowZ = new Set(zLevels.filter((_, i) => i % Math.max(1, p.zEvery) === 0));
  }
  const groups = []; // { name, color, pls, z? }
  for (const l of data.layers) {
    if (l.travel && !p.showTravel) continue;
    const pls = [];
    const zs = [];
    l.polylines.forEach((pl, i) => {
      const z = l.z ? zKey(l.z[i]) : null;
      if (allowZ && z !== null && !l.travel && !allowZ.has(z)) return;
      if (allowZ && l.travel && z !== null && !allowZ.has(z)) return;
      if (p.minLenMm > 0 && plLen(pl) < p.minLenMm) return;
      pls.push(pl);
      zs.push(z);
    });
    if (pls.length) groups.push({ name: l.name, color: l.color, pls, zs, travel: !!l.travel });
  }
  // Transformasjon: speil, roter, så tilpass
  const rot = (p.rotateDeg * Math.PI) / 180;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const mx = p.mirror === 'h' ? -1 : 1;
  const my = p.mirror === 'v' ? -1 : 1;
  const tf = ([x, y]) => {
    const X = x * mx;
    const Y = y * my;
    return [X * c - Y * s, X * s + Y * c];
  };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const g of groups) {
    g.pls = g.pls.map((pl) => pl.map(tf));
    for (const pl of g.pls)
      for (const [x, y] of pl) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
  }
  if (!Number.isFinite(x0)) return [];
  const w = Math.max(1e-6, x1 - x0);
  const h = Math.max(1e-6, y1 - y0);
  const k = p.fit === 'actual' ? p.scalePct / 100 : Math.min(b.w / w, b.h / h) * (p.sizePct / 100);
  const cx = b.x + b.w / 2 + p.offsetXMm;
  const cy = b.y + b.h / 2 + p.offsetYMm;
  const ox = (x0 + x1) / 2;
  const oy = (y0 + y1) / 2;
  const place = ([x, y]) => [cx + (x - ox) * k, cy + (y - oy) * k];
  const tol = p.simplifyMm;
  // Lag: fra filen (opptil 6), alt på ett, eller etter Z-høyde
  const out = new Map();
  const put = (idx, name, color, pl) => {
    let L = out.get(idx);
    if (!L) out.set(idx, (L = { layerIndex: idx, name, polylines: [] }));
    if (color && !L.color && color !== '#111111' && color !== '#000000') L.color = color;
    L.polylines.push(pl);
  };
  let fileIdx = 0;
  const cap = groups.some((g) => g.travel) ? 4 : 5;
  const zOrder = zLevels ? new Map(zLevels.map((z, i) => [z, i])) : null;
  for (const g of groups) {
    const idxFile = Math.min(cap, fileIdx);
    for (let i = 0; i < g.pls.length; i++) {
      let pl = g.pls[i].map(place);
      if (tol > 0 && pl.length > 2) pl = simplify(pl, tol);
      if (pl.length < 2) continue;
      if (g.travel) put(5, g.name, g.color, pl);
      else if (p.zLayers && zOrder && g.zs[i] !== null) {
        const zi = Math.min(cap, zOrder.get(g.zs[i]) ?? 0);
        put(zi, `Z ${g.zs[i]} mm`, null, pl);
      } else if (p.layerMode === 'single') put(0, data.name || 'Fil', null, pl);
      else put(idxFile, g.name, g.color, pl);
    }
    if (!g.travel) fileIdx++;
  }
  return [...out.values()].sort((a, b2) => a.layerIndex - b2.layerIndex);
}
