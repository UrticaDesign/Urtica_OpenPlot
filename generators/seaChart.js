// generators/seaChart.js
// Sjøkart: dybdekurver i havet (2, 5, 10, 20 … m), strandlinje, grunt vann skravert, dybdetall
// spredt utover sjøen og en kompassrose. Dybdene kommer fra de samme høydedataene som høydekotene
// (havbunnen er med der dataene har den, for eksempel Livø, Hjørring og Frederikshavn).
// IKKE til navigasjon.

import { elevationGrid } from './topoContours.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { sampleAt, hatchArea, niceStep } from '../core/demTools.js';
import { textPolylines, textWidth } from '../core/strokeFont.js';

const CHART_DEPTHS = [2, 5, 10, 20, 30, 50, 100, 200, 500, 1000, 2000];

export const meta = {
  id: 'seaChart',
  name: 'Sjøkart med dybdekurver',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['dem'],
  params: [
    { key: 'depthSet', label: 'Dybdekurver', type: 'select', options: ['chart', 'even'], labels: { chart: 'Som på sjøkart (2, 5, 10, 20, 50 … m)', even: 'Jevne steg' }, default: 'chart', help: 'Havdybder finnes i høydedataene for blant annet Livø, Hjørring, Frederikshavn og Bryne. Der dataene ikke har havbunnen (for eksempel i fjordene), vises bare strandlinjen.' },
    { key: 'depthStepM', label: 'Steg (m)', type: 'range', min: 1, max: 100, step: 1, default: 5, showIf: { depthSet: 'even' } },
    { key: 'shallowM', label: 'Grunt vann skravert ned til (m, 0 = av)', type: 'range', min: 0, max: 50, step: 1, default: 5 },
    { key: 'shallowSpacingMm', label: 'Skravering i grunt vann (mm mellom)', type: 'range', min: 0.5, max: 4, step: 0.1, default: 1.2, showIf: (p) => p.shallowM > 0 },
    { key: 'soundings', label: 'Dybdetall (omtrent antall)', type: 'range', min: 0, max: 200, step: 5, default: 40 },
    { key: 'soundingSizeMm', label: 'Størrelse på dybdetall (mm)', type: 'range', min: 1, max: 5, step: 0.1, default: 1.8, showIf: (p) => p.soundings > 0 },
    { key: 'labelContours', label: 'Tall på dybdekurvene', type: 'checkbox', default: true },
    { key: 'land', label: 'Land', type: 'select', options: ['blank', 'hatch', 'contours'], labels: { blank: 'Tomt (bare strandlinje)', hatch: 'Skravert', contours: 'Høydekoter' }, default: 'hatch' },
    { key: 'compass', label: 'Kompassrose', type: 'select', options: ['none', 'simple', 'full'], labels: { none: 'Ingen', simple: 'Enkel (nordpil og ring)', full: 'Full (360°-skala)' }, default: 'full' },
    { key: 'compassMm', label: 'Kompassrose: diameter (mm)', type: 'range', min: 20, max: 120, step: 1, default: 50, showIf: (p) => p.compass !== 'none' },
    { key: 'gridResolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.3, max: 2, step: 0.05, default: 0.6 },
    { key: 'smoothing', label: 'Utjevning', type: 'range', min: 0, max: 3, step: 1, default: 2 },
  ],
};

const lengthOf = (pl) => pl.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - pl[i - 1][0], q[1] - pl[i - 1][1]) : 0), 0);
const circle = (cx, cy, r, n = 72) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);

/** Kompassrose med nordpil, ring og (full) gradskala, sentrert i (cx, cy). */
export function compassRose(cx, cy, d, full = true) {
  const r = d / 2;
  const out = [circle(cx, cy, r), circle(cx, cy, r * 0.82)];
  if (full) {
    for (let a = 0; a < 360; a += 5) {
      const t = ((a - 90) * Math.PI) / 180;
      const len = a % 30 === 0 ? 0.12 : a % 10 === 0 ? 0.08 : 0.05;
      out.push([[cx + Math.cos(t) * r * 0.82, cy + Math.sin(t) * r * 0.82], [cx + Math.cos(t) * r * (0.82 + len), cy + Math.sin(t) * r * (0.82 + len)]]);
    }
  }
  // Stjerne med fire lange og fire korte spisser
  for (let k = 0; k < 8; k++) {
    const t = ((k * 45 - 90) * Math.PI) / 180;
    const L = (k % 2 ? 0.45 : 0.78) * r, w = (k % 2 ? 0.06 : 0.1) * r;
    const tip = [cx + Math.cos(t) * L, cy + Math.sin(t) * L];
    const s1 = [cx + Math.cos(t + Math.PI / 2) * w, cy + Math.sin(t + Math.PI / 2) * w];
    const s2 = [cx + Math.cos(t - Math.PI / 2) * w, cy + Math.sin(t - Math.PI / 2) * w];
    out.push([s1, tip, s2], [[cx, cy], tip]);
  }
  const ns = r * 0.16;
  out.push(...textPolylines('N', cx, cy - r * 0.86 - ns * 0.25, ns, { align: 'center' }));
  return out;
}

export function generate({ boundsMm: b, params: p, mapData: map, rng, progress }) {
  if (!map?.elevation) return [];
  const R = typeof rng === 'function' ? rng : () => rng.random();
  const grid = elevationGrid(map, b, p.gridResolutionMm ?? 0.6, p.smoothing ?? 2);
  progress?.(0.2);
  let lo = 0, hi = 0;
  for (const v of grid.data) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const maxDepth = -lo;
  const tidy = (pl) => clipPolyline(pl, b).map((q) => { const s = simplify(q, 0.08); return s.length > 3 ? chaikin(s, 1) : s; }).filter((q) => lengthOf(q) > 1);

  const coast = isolines(grid, 0.2, { padValue: 1e9 }).flatMap(tidy);
  const depths = p.depthSet === 'even' ? Array.from({ length: Math.floor(maxDepth / p.depthStepM) }, (_, i) => (i + 1) * p.depthStepM) : CHART_DEPTHS.filter((d) => d < maxDepth);
  const depthLines = [], labels = [];
  for (const d of depths) {
    for (const pl of isolines(grid, -d, { padValue: 1e9 }).flatMap(tidy)) {
      // Tall midt på lange kurver; kurven får et lite opphold der tallet står
      const L = lengthOf(pl);
      if (p.labelContours !== false && L > 40) {
        const size = Math.max(1.2, (p.soundingSizeMm ?? 1.8) * 0.9);
        const txt = String(d);
        const gap = textWidth(txt, size) + size;
        let acc = 0, cut = -1;
        for (let i = 1; i < pl.length; i++) { acc += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); if (acc > L / 2) { cut = i; break; } }
        if (cut > 0) {
          const c = pl[cut];
          const before = [], after = [];
          for (let i = 0; i < pl.length; i++) {
            const dd = Math.hypot(pl[i][0] - c[0], pl[i][1] - c[1]);
            if (dd < gap / 2) continue;
            (i < cut ? before : after).push(pl[i]);
          }
          if (before.length > 1) depthLines.push(before);
          if (after.length > 1) depthLines.push(after);
          labels.push(...textPolylines(txt, c[0], c[1] + size / 2, size, { align: 'center' }));
          continue;
        }
      }
      depthLines.push(pl);
    }
  }
  progress?.(0.5);

  const sea = (x, y) => sampleAt(grid, x, y) < 0.2;
  const shallow = [];
  if (p.shallowM > 0) shallow.push(...hatchArea(b, 0, p.shallowSpacingMm ?? 1.2, (x, y) => { const v = sampleAt(grid, x, y); return v < 0 && v > -p.shallowM; }));

  // Dybdetall på et rutenett med litt tilfeldighet, bare i sjøen og ikke oppå tallene på kurvene
  const sound = [];
  if (p.soundings > 0 && maxDepth > 0.5) {
    const cell = Math.sqrt((b.w * b.h) / p.soundings);
    const size = p.soundingSizeMm ?? 1.8;
    for (let y = b.y + cell / 2; y < b.y + b.h; y += cell)
      for (let x = b.x + cell / 2; x < b.x + b.w; x += cell) {
        const px = x + (R() - 0.5) * cell * 0.6, py = y + (R() - 0.5) * cell * 0.6;
        const v = sampleAt(grid, px, py);
        if (v >= -0.3 || px < b.x + 3 || px > b.x + b.w - 3 || py < b.y + 3 || py > b.y + b.h - 2) continue;
        const dep = -v;
        const txt = dep < 10 ? dep.toFixed(1).replace('.', ',') : String(Math.round(dep));
        // Desimalen skrives mindre og litt lavere, slik det er vanlig på sjøkart
        if (dep < 10) {
          const [whole, dec] = txt.split(',');
          sound.push(...textPolylines(whole, px, py + size / 2, size, { align: 'right' }));
          sound.push(...textPolylines(dec, px + size * 0.12, py + size * 0.8, size * 0.65, { align: 'left' }));
        } else sound.push(...textPolylines(txt, px, py + size / 2, size, { align: 'center' }));
      }
  }

  // Land
  const land = [];
  if (p.land === 'hatch') land.push(...hatchArea(b, 45, 1.6, (x, y) => !sea(x, y)));
  else if (p.land === 'contours') {
    const step = niceStep(hi / 10);
    for (let lev = step; lev < hi; lev += step) land.push(...isolines(grid, lev, { padValue: -1e9 }).flatMap(tidy));
  }

  // Kompassrose i det største åpne havområdet (eller nede til høyre)
  const rose = [];
  if (p.compass && p.compass !== 'none') {
    const d = Math.min(p.compassMm ?? 50, b.w * 0.45, b.h * 0.45);
    let best = null, bestScore = -1;
    for (let y = b.y + d / 2 + 2; y <= b.y + b.h - d / 2 - 2; y += d / 4)
      for (let x = b.x + d / 2 + 2; x <= b.x + b.w - d / 2 - 2; x += d / 4) {
        let s = 0;
        for (let k = 0; k < 16; k++) {
          const t = (k / 16) * 2 * Math.PI;
          for (const f of [0, 0.5, 1]) if (sea(x + Math.cos(t) * (d / 2) * f, y + Math.sin(t) * (d / 2) * f)) s++;
        }
        if (s > bestScore) { bestScore = s; best = [x, y]; }
      }
    if (best) rose.push(...compassRose(best[0], best[1], d, p.compass === 'full'));
  }

  const layers = [];
  const add = (i, name, color, pls) => pls.length && layers.push({ layerIndex: i, name, color, polylines: pls });
  add(0, 'Strandlinje', '#1a1a1a', coast);
  add(1, 'Dybdekurver', '#1d6fb8', [...depthLines, ...labels]);
  add(2, 'Grunt vann', '#7fb7e6', shallow);
  add(3, 'Dybdetall', '#333333', sound);
  add(4, 'Land', '#b08a4a', land);
  add(5, 'Kompassrose', '#b0328f', rose);
  return layers;
}
