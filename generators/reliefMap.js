// generators/reliefMap.js
// Skrånings- og relieffkart fra høydedata, tre klassiske måter å vise terreng uten koter:
// – bakkestreker (hachures, Lehmann 1799): korte streker nedover bakken, tettere og lengre der det er bratt
// – skyggeskravering: lys fra nordvest, skyggesidene skraveres i flere lag (som et kobberstikk)
// – helningslinjer: linjer på tvers av bakken med avstand etter helningen
// Strandlinjen kan legges til. Virker uten kartdata, bare med høydedata.

import { elevationGrid } from './topoContours.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { gradients, hillshade, hatchArea, sampleAt } from '../core/demTools.js';

export const meta = {
  id: 'reliefMap',
  name: 'Skrånings- og relieffkart',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['dem'],
  params: [
    { key: 'style', label: 'Stil', type: 'select', options: ['hachures', 'shade', 'both', 'flowLines'], labels: { hachures: 'Bakkestreker (Lehmann)', shade: 'Skyggeskravering', both: 'Bakkestreker og skygge', flowLines: 'Fall-linjer (der vannet renner)' }, default: 'both' },
    { key: 'spacingMm', label: 'Avstand mellom strekene (mm)', type: 'range', min: 0.4, max: 4, step: 0.05, default: 1.4 },
    { key: 'minSlopeDeg', label: 'Bare der helningen er over (grader)', type: 'range', min: 0, max: 30, step: 0.5, default: 3 },
    { key: 'exaggeration', label: 'Overdriv høydene (0 = automatisk)', type: 'range', min: 0, max: 10, step: 0.1, default: 0, help: 'Flatt land (som Danmark) trenger mer overdrivelse for å vise terrenget. Automatisk velger ut fra hvor kupert området er.' },
    { key: 'lightDeg', label: 'Lys fra (grader, 315 = nordvest)', type: 'range', min: 0, max: 359, step: 1, default: 315, showIf: (p) => p.style === 'shade' || p.style === 'both' },
    { key: 'shadeLevels', label: 'Skyggelag', type: 'range', min: 1, max: 4, step: 1, default: 3, showIf: (p) => p.style === 'shade' || p.style === 'both' },
    { key: 'hachureLengthMm', label: 'Lengste bakkestrek (mm)', type: 'range', min: 0.5, max: 8, step: 0.1, default: 2.5, showIf: (p) => p.style === 'hachures' || p.style === 'both' },
    { key: 'showCoast', label: 'Strandlinje', type: 'checkbox', default: true },
    { key: 'gridResolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.3, max: 2, step: 0.05, default: 0.6 },
    { key: 'smoothing', label: 'Utjevning', type: 'range', min: 0, max: 3, step: 1, default: 2 },
  ],
};

export function generate({ boundsMm: b, params: p, mapData: map, rng, progress }) {
  if (!map?.elevation) return [];
  const R = typeof rng === 'function' ? rng : () => rng.random();
  const grid = elevationGrid(map, b, p.gridResolutionMm ?? 0.6, p.smoothing ?? 2);
  // Havet regnes som flatt (0 m), ellers blir strandkanten en bratt skrent mot havbunnen
  const landGrid = { ...grid, data: grid.data.map((v) => Math.max(0, v)) };
  let hi = 0;
  for (const v of landGrid.data) if (v > hi) hi = v;
  const exa = p.exaggeration > 0 ? p.exaggeration : hi > 600 ? 0.8 : hi > 250 ? 1.5 : 4;
  const mpm = (map.view?.metersPerMm ?? 10) / exa;
  const grad = gradients(landGrid, mpm);
  const cellAt = (x, y) => {
    const i = Math.max(0, Math.min(grid.cols - 1, Math.floor((x - grid.x0) / grid.cellMm)));
    const j = Math.max(0, Math.min(grid.rows - 1, Math.floor((y - grid.y0) / grid.cellMm)));
    return j * grid.cols + i;
  };
  const land = (x, y) => sampleAt(grid, x, y) > 0.2;
  const sp = p.spacingMm ?? 1;
  const minSlope = p.minSlopeDeg ?? 3;
  const style = p.style || 'both';
  progress?.(0.25);

  const hach = [];
  if (style === 'hachures' || style === 'both') {
    // Startpunkter på et rystet rutenett; hver strek følger fallet nedover, lengde etter helningen
    const maxL = p.hachureLengthMm ?? 2.5;
    for (let y = b.y + sp / 2; y < b.y + b.h; y += sp)
      for (let x = b.x + sp / 2 + ((Math.round((y - b.y) / sp) % 2) * sp) / 2; x < b.x + b.w; x += sp) {
        const px = x + (R() - 0.5) * sp * 0.3, py = y + (R() - 0.5) * sp * 0.3;
        if (!land(px, py)) continue;
        const k = cellAt(px, py);
        const s = grad.slope[k];
        if (s < minSlope || R() > Math.min(1, 0.25 + s / 30)) continue;
        const L = Math.min(maxL, maxL * (0.25 + s / 35));
        const line = [[px, py]];
        let cx = px, cy = py;
        for (let t = 0; t < L; t += 0.3) {
          const kk = cellAt(cx, cy);
          const gl = Math.hypot(grad.gx[kk], grad.gy[kk]);
          if (gl < 1e-6) break;
          cx -= (grad.gx[kk] / gl) * 0.3;
          cy -= (grad.gy[kk] / gl) * 0.3;
          if (cx < b.x || cx > b.x + b.w || cy < b.y || cy > b.y + b.h) break;
          line.push([cx, cy]);
        }
        if (line.length > 1) hach.push(line);
      }
  }

  const shade = [];
  if (style === 'shade' || style === 'both') {
    const hs = hillshade(grad, p.lightDeg ?? 315, 40, 1);
    const levels = Math.max(1, Math.round(p.shadeLevels ?? 3));
    for (let lv = 0; lv < levels; lv++) {
      const thr = 0.62 - lv * (0.45 / levels);
      shade.push(...hatchArea(b, 35 + lv * 50, sp * (1.4 + lv * 0.2), (x, y) => land(x, y) && hs[cellAt(x, y)] < thr, lv * 0.37));
    }
  }

  const flow = [];
  if (style === 'flowLines') {
    // Fall-linjer: lange linjer fra toppene og nedover, som vann ville rent
    const seen = new Uint8Array(grid.cols * grid.rows);
    for (let y = b.y + sp; y < b.y + b.h; y += sp * 2.2)
      for (let x = b.x + sp; x < b.x + b.w; x += sp * 2.2) {
        if (!land(x, y) || grad.slope[cellAt(x, y)] < minSlope) continue;
        const line = [[x, y]];
        let cx = x, cy = y;
        for (let t = 0; t < 400; t++) {
          const kk = cellAt(cx, cy);
          if (seen[kk] > 1) break;
          seen[kk]++;
          const gl = Math.hypot(grad.gx[kk], grad.gy[kk]);
          if (gl < 1e-5 || grad.slope[kk] < minSlope * 0.5 || !land(cx, cy)) break;
          cx -= (grad.gx[kk] / gl) * 0.35;
          cy -= (grad.gy[kk] / gl) * 0.35;
          if (cx < b.x || cx > b.x + b.w || cy < b.y || cy > b.y + b.h) break;
          line.push([cx, cy]);
        }
        if (line.length > 6) flow.push(chaikin(simplify(line, 0.05), 1));
      }
  }
  progress?.(0.8);

  const coast = [];
  if (p.showCoast !== false)
    for (const pl of isolines(grid, 0.2, { padValue: -1e9 })) for (const q of clipPolyline(pl, b)) { const s = simplify(q, 0.08); if (s.length > 2) coast.push(s.length > 3 ? chaikin(s, 1) : s); }

  const layers = [];
  const add = (i, name, color, pls) => pls.length && layers.push({ layerIndex: i, name, color, polylines: pls });
  add(0, 'Bakkestreker', '#5a3a1e', [...hach, ...flow]);
  add(1, 'Skygge', '#555555', shade);
  add(2, 'Strandlinje', '#1d6fb8', coast);
  return layers;
}
