// generators/figureGround.js
// Arkitektonisk figure-ground (Kategori 10 #5): alle bygningsomriss fra OSM, med valgfri
// skravering inni hvert bygg og gatenes midtlinjer på eget lag.

import { polygonArea } from '../core/marchingSquares.js';
import { patternFill, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';

export const meta = {
  id: 'figureGround',
  name: 'Bygningskart (figure-ground)',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['osm'],
  params: [
    { key: 'fillBuildingsWithHatch', label: 'Skraver byggene', type: 'checkbox', default: true },
    { key: 'hatchSpacingMm', label: 'Skraveringsavstand (mm)', type: 'range', min: 0.3, max: 2.5, step: 0.05, default: 0.7, showIf: { fillBuildingsWithHatch: true } },
    { key: 'buildingFillPattern', label: 'Mønster i byggene', type: 'select', options: FILL_PATTERNS, labels: FILL_LABELS, default: 'parallel', showIf: { fillBuildingsWithHatch: true } },
    { key: 'hatchAngleMode', label: 'Skraveringsvinkel', type: 'select', options: ['fixed', 'align-to-building', 'random'], labels: { fixed: 'Fast', 'align-to-building': 'Langs byggets lengste vegg', random: 'Tilfeldig per bygg' }, default: 'align-to-building', showIf: { fillBuildingsWithHatch: true } },
    { key: 'hatchAngleDeg', label: 'Fast vinkel (°)', type: 'range', min: 0, max: 180, step: 1, default: 45, showIf: { fillBuildingsWithHatch: true, hatchAngleMode: 'fixed' } },
    { key: 'includeStreetCenterlines', label: 'Gatenes midtlinjer (eget lag)', type: 'checkbox', default: false },
    { key: 'minBuildingSizeMm', label: 'Fjern bygg mindre enn (mm)', type: 'range', min: 0, max: 5, step: 0.1, default: 0.8 },
  ],
};

/** Skraverer et (mulig konkavt) polygon med parallelle linjer: kryssinger par for par. */
export function hatchPolygon(poly, angle, spacing) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const nx = -dy;
  const ny = dx;
  const proj = poly.map(([x, y]) => x * nx + y * ny);
  const lo = Math.min(...proj);
  const hi = Math.max(...proj);
  const out = [];
  let flip = false;
  for (let o = lo + spacing / 2; o < hi; o += spacing) {
    const hits = [];
    for (let i = 0; i < poly.length - 1; i++) {
      const pa = proj[i] - o;
      const pb = proj[i + 1] - o;
      if ((pa < 0) === (pb < 0)) continue;
      const t = pa / (pa - pb);
      const x = poly[i][0] + (poly[i + 1][0] - poly[i][0]) * t;
      const y = poly[i][1] + (poly[i + 1][1] - poly[i][1]) * t;
      hits.push([x * dx + y * dy, x, y]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    const segs = [];
    for (let k = 0; k + 1 < hits.length; k += 2) segs.push([[hits[k][1], hits[k][2]], [hits[k + 1][1], hits[k + 1][2]]]);
    if (flip) segs.reverse().forEach((s) => s.reverse());
    out.push(...segs);
    flip = !flip;
  }
  return out;
}

export function generate(ctx) {
  const { params: p, mapData: map, rng } = ctx;
  const own = ownFiller(ctx);
  if (!map?.ways?.length) return [];
  const outlines = [];
  const hatch = [];
  for (const pl of map.project(['building'])) {
    if (!pl.closed && Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) > 0.05) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of pl) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    if (Math.max(maxX - minX, maxY - minY) < p.minBuildingSizeMm) continue;
    outlines.push(pl);
    if (!p.fillBuildingsWithHatch || Math.abs(polygonArea(pl)) < p.hatchSpacingMm ** 2) continue;
    let angle = (p.hatchAngleDeg * Math.PI) / 180;
    if (p.hatchAngleMode === 'random') angle = rng.range(0, Math.PI);
    else if (p.hatchAngleMode === 'align-to-building') {
      let best = 0;
      for (let i = 1; i < pl.length; i++) {
        const L = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
        if (L > best) {
          best = L;
          angle = Math.atan2(pl[i][1] - pl[i - 1][1], pl[i][0] - pl[i - 1][0]);
        }
      }
    }
    const pattern = p.buildingFillPattern || 'parallel';
    own.fill({
      to: hatch, layer: 1, name: 'Skravur', rings: [pl], pattern, spacing: p.hatchSpacingMm, angle,
      draw: () => (pattern !== 'parallel' ? patternFill(pl, pattern, p.hatchSpacingMm, angle, rng, null) : hatchPolygon(pl, angle, p.hatchSpacingMm)),
    });
  }
  const layers = [{ layerIndex: 0, color: '#000000', name: 'Bygninger', polylines: outlines }];
  if (hatch.length) layers.push({ layerIndex: 1, color: '#000000', name: 'Skravur', polylines: hatch });
  if (p.includeStreetCenterlines) layers.push({ layerIndex: 2, color: '#868e96', name: 'Gater', polylines: map.project(['motorway', 'primary', 'residential']) });
  return layers.concat(own.guides);
}
