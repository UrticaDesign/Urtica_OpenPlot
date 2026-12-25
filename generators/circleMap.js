// generators/circleMap.js
// «By i sirkel»: et rundt kartutsnitt med stedsnavnet og koordinatene skrevet rundt kanten, som et
// segl eller en plakat. Innholdet er gater og vann fra kartdata når de finnes, ellers høydekoter og
// strandlinje fra høydedataene. Valgfrie avstandsringer (for eksempel hver kilometer) og
// himmelretninger.

import { elevationGrid } from './topoContours.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';
import { clipToShape } from '../core/shapes.js';
import { niceStep, hatchArea, sampleAt } from '../core/demTools.js';
import { textOnArc } from '../core/strokeFont.js';
import { formatLatLon } from '../core/geoProjection.js';

export const meta = {
  id: 'circleMap',
  name: 'By i sirkel',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['dem'],
  params: [
    { key: 'title', label: 'Tekst øverst (tom = stedsnavnet)', type: 'text', default: '' },
    { key: 'subtitle', label: 'Tekst nederst', type: 'select', options: ['coords', 'custom', 'none'], labels: { coords: 'Koordinatene', custom: 'Egen tekst', none: 'Ingen' }, default: 'coords' },
    { key: 'subtitleText', label: 'Egen tekst nederst', type: 'text', default: '', showIf: { subtitle: 'custom' } },
    { key: 'textSizeMm', label: 'Tekststørrelse (mm)', type: 'range', min: 3, max: 20, step: 0.5, default: 7 },
    { key: 'content', label: 'Innhold', type: 'select', options: ['auto', 'streets', 'contours', 'both'], labels: { auto: 'Gater hvis kartdata finnes, ellers høydekoter', streets: 'Gater og vann', contours: 'Høydekoter og strand', both: 'Begge' }, default: 'auto' },
    { key: 'contourCount', label: 'Høydekoter: omtrent antall', type: 'range', min: 4, max: 60, step: 1, default: 20 },
    { key: 'seaHatchMm', label: 'Hav skravert (mm mellom, 0 = av)', type: 'range', min: 0, max: 5, step: 0.1, default: 1.5 },
    { key: 'rings', label: 'Avstandsringer (km mellom, 0 = av)', type: 'range', min: 0, max: 10, step: 0.25, default: 0 },
    { key: 'compassTicks', label: 'Himmelretninger (N, Ø, S, V)', type: 'checkbox', default: true },
    { key: 'doubleRing', label: 'Dobbel ring rundt kartet', type: 'checkbox', default: true },
  ],
};

const circle = (cx, cy, r, n = 180) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);

export function generate({ boundsMm: b, params: p, mapData: map, progress, uiLang = 'nb' }) {
  if (!map?.view) return [];
  const ts = p.textSizeMm ?? 7;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const R = Math.min(b.w, b.h) / 2 - ts * 1.6;
  const disc = circle(cx, cy, R);
  const hasOsm = map.ways && map.ways.length;
  const content = p.content === 'auto' || !p.content ? (hasOsm ? 'streets' : 'contours') : p.content;
  const inner = { x: cx - R, y: cy - R, w: 2 * R, h: 2 * R };
  const cut = (pls) => clipToShape(pls, [disc], 'inside');
  const map0 = [], water = [], frame = [], text = [];

  if ((content === 'contours' || content === 'both') && map.elevation) {
    const grid = elevationGrid(map, inner, 0.6, 1);
    let hi = 0;
    for (const v of grid.data) if (v > hi) hi = v;
    const step = niceStep(hi / Math.max(3, p.contourCount ?? 20));
    const tidy = (pl) => { const s = simplify(pl, 0.08); return s.length > 3 ? chaikin(s, 1) : s; };
    for (let lev = step; lev < hi; lev += step) map0.push(...isolines(grid, lev, { padValue: -1e9 }).map(tidy));
    water.push(...isolines(grid, 0.2, { padValue: -1e9 }).map(tidy));
    if (p.seaHatchMm > 0) water.push(...hatchArea(inner, 0, p.seaHatchMm, (x, y) => sampleAt(grid, x, y) < 0.2));
  }
  progress?.(0.4);
  if ((content === 'streets' || content === 'both') && hasOsm) {
    map0.push(...map.project(['motorway', 'primary', 'residential', 'path', 'railway']));
    water.push(...map.project(['water', 'waterway', 'coastline']));
  }

  // Avstandsringer rundt midten
  if (p.rings > 0 && map.view.mmPerMeter) {
    const stepMm = p.rings * 1000 * map.view.mmPerMeter;
    for (let r = stepMm; r < R - 0.5; r += stepMm) frame.push(circle(cx, cy, r, 120));
  }
  frame.push(circle(cx, cy, R));
  if (p.doubleRing !== false) frame.push(circle(cx, cy, R + 1.2));
  if (p.compassTicks !== false) {
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      frame.push([[cx + Math.sin(a) * (R - 3), cy - Math.cos(a) * (R - 3)], [cx + Math.sin(a) * R, cy - Math.cos(a) * R]]);
    }
  }

  const title = (p.title || map.name || '').trim();
  const rText = R + (p.doubleRing !== false ? 1.2 : 0) + ts * 0.45;
  if (title) text.push(...textOnArc(title.toUpperCase(), cx, cy, rText, 0, ts, { letterSpacing: ts * 0.25 }));
  const [lat, lon] = map.view.center || [0, 0];
  const sub = p.subtitle === 'custom' ? (p.subtitleText || '') : p.subtitle === 'none' ? '' : formatLatLon(lat, lon, 3, uiLang);
  if (sub) text.push(...textOnArc(sub.toUpperCase(), cx, cy, rText, 180, ts * 0.6, { bottom: true, letterSpacing: ts * 0.12 }));

  const layers = [];
  const add = (i, name, pls) => pls.length && layers.push({ layerIndex: i, name, polylines: pls.filter((q) => q.length > 1) });
  add(0, 'Kart', cut(map0));
  add(1, 'Vann', cut(water));
  add(2, 'Ring og tekst', [...frame, ...text]);
  return layers;
}
