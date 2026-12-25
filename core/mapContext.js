// core/mapContext.js
// Felles kartinnstillinger (globale, for alle kartgeneratorene) og kartkonteksten som
// generatorene får: projeksjon til mm, høydemodell og OSM-veier ferdig projisert. DOM-fri.

import { makeMapView, SCANDINAVIA } from './geoProjection.js';
import { demSampler } from './elevation.js';
import { mergeWays } from './osmData.js';
import { simplify } from './polyline.js';
import { MAP_PRESETS } from './mapPresets.js';

export const MAP_SECTION = {
  title: 'Kartområde',
  params: [
    { key: 'mapPreset', label: 'Område', type: 'select', options: [...MAP_PRESETS.map((p) => p.id), 'custom'], labels: { ...Object.fromEntries(MAP_PRESETS.map((p) => [p.id, p.name])), custom: 'Eget område (koordinater, søk eller fil)' }, default: 'lysefjorden' },
    { key: 'mapLat', label: 'Breddegrad (° N)', type: 'range', min: SCANDINAVIA.south, max: SCANDINAVIA.north, step: 0.0001, default: 59.005 },
    { key: 'mapLon', label: 'Lengdegrad (° Ø)', type: 'range', min: SCANDINAVIA.west, max: SCANDINAVIA.east, step: 0.0001, default: 6.22 },
    { key: 'scaleMode', label: 'Størrelse', type: 'select', options: ['radius', 'scale'], labels: { radius: 'Radius (km)', scale: 'Målestokk (1:…)' }, default: 'radius' },
    { key: 'radiusKm', label: 'Radius (km)', type: 'range', min: 0.5, max: 30, step: 0.1, default: 12 },
    { key: 'scaleDenominator', label: 'Målestokk 1:', type: 'select', options: [5000, 10000, 25000, 50000, 100000, 250000], default: 50000 },
    { key: 'rotationDeg', label: 'Rotasjon (°)', type: 'range', min: 0, max: 360, step: 1, default: 0 },
    { type: 'heading', label: 'Maske og pynt' },
    { key: 'maskShape', label: 'Form', type: 'select', options: ['rectangle', 'circle', 'hexagon'], labels: { rectangle: 'Rektangel', circle: 'Sirkel', hexagon: 'Sekskant' }, default: 'rectangle' },
    { key: 'maskOutline', label: 'Tegn kanten av formen', type: 'checkbox', default: false },
    { key: 'simplifyToleranceMm', label: 'Forenkling av kartlinjer (mm)', type: 'range', min: 0.02, max: 1, step: 0.01, default: 0.1 },
    { key: 'mergeConnectedWays', label: 'Slå sammen sammenhengende veier', type: 'checkbox', default: true },
    { key: 'showTitle', label: 'Stedsnavn', type: 'checkbox', default: true },
    { key: 'showCoordinates', label: 'Koordinater', type: 'checkbox', default: true },
    { key: 'showScaleBar', label: 'Målestokklinje', type: 'checkbox', default: true },
    { key: 'showNorthArrow', label: 'Nordpil', type: 'checkbox', default: false },
    { key: 'mapTextScale', label: 'Tekststørrelse (følger kartets størrelse; 1 = automatisk)', type: 'range', min: 0.3, max: 3, step: 0.05, default: 1, help: 'Teksten skaleres automatisk med kartet: større på A3, mindre på A5. Juster her for å gjøre den større eller mindre i tillegg.' },
    { key: 'showMapCredit', label: 'Kildehenvisning for kartdata (kreves av lisensene)', type: 'checkbox', default: true },
  ],
};

const mergedCache = new WeakMap();

/**
 * mapData: { id, name, dem?: { zoom, x0, y0, w, h, data }, ways?: [...], tracks?: [...] }
 */
export function buildMapContext(mapData, g, boundsMm) {
  const view = makeMapView({
    lat: g.mapLat,
    lon: g.mapLon,
    radiusKm: g.radiusKm,
    scaleMode: g.scaleMode,
    scaleDenominator: Number(g.scaleDenominator),
    rotationDeg: g.rotationDeg,
    boundsMm,
  });
  let ways = mapData?.ways || [];
  if (ways.length && g.mergeConnectedWays !== false) {
    if (!mergedCache.has(mapData)) mergedCache.set(mapData, mergeWays(ways));
    ways = mergedCache.get(mapData);
  }
  const tol = g.simplifyToleranceMm ?? 0.1;
  const b = boundsMm;
  const pad = Math.hypot(b.w, b.h) * 0.1;
  const visible = (pl) => pl.some(([x, y]) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad);
  return {
    view,
    name: mapData?.name || '',
    dem: mapData?.dem || null,
    elevation: mapData?.dem ? demSampler(mapData.dem) : null,
    ways,
    tracks: mapData?.tracks || [],
    points: mapData?.points || [],
    simplifyMm: tol,
    /** Punkter (artsfunn o.l.) projisert til mm, bare de synlige. */
    projectPoints() {
      const out = [];
      for (const [lat, lon, name] of mapData?.points || []) {
        const [x, y] = view.project(lat, lon);
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) out.push([x, y, name]);
      }
      return out;
    },
    /** Veier av gitte typer, projisert til mm, forenklet og grovt utvalgt til det synlige. */
    project(kinds, filter = null) {
      const set = new Set(kinds);
      const out = [];
      for (const w of ways) {
        if (!set.has(w.kind) || (filter && !filter(w))) continue;
        const pl = w.coords.map(([lat, lon]) => view.project(lat, lon));
        if (!visible(pl)) continue;
        const s = tol > 0 ? simplify(pl, tol) : pl;
        if (s.length >= 2) out.push(Object.assign(s, { kind: w.kind, closed: w.closed }));
      }
      return out;
    },
    projectTrack(t) {
      const pl = t.map(([lat, lon]) => view.project(lat, lon));
      return tol > 0 ? simplify(pl, tol * 0.5) : pl;
    },
  };
}
