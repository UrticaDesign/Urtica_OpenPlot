// tests/mapData.test.js — steg 6 (25. des.): faste områder, verneområder og punkter fra GeoJSON.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseMapFile, classifyTags } from '../core/osmData.js';
import { MAP_PRESETS } from '../core/mapPresets.js';
import { knownPlaces } from '../core/safePreset.js';
import { MAP_SECTION, buildMapContext } from '../core/mapContext.js';
import { GENERATORS, defaultParams } from '../generators/index.js';
import { pointMarker } from '../generators/streetMap.js';

const geo = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { navn: 'Testreservat', verneform: 'Naturreservat' }, geometry: { type: 'Polygon', coordinates: [[[5.80, 58.84], [5.84, 58.84], [5.84, 58.86], [5.80, 58.86], [5.80, 58.84]]] } },
    { type: 'Feature', properties: { name: 'Sti' }, geometry: { type: 'LineString', coordinates: [[5.78, 58.83], [5.82, 58.85]] } },
    { type: 'Feature', properties: { art: 'Hubro' }, geometry: { type: 'Point', coordinates: [5.81, 58.85] } },
    { type: 'Feature', properties: {}, geometry: { type: 'MultiPoint', coordinates: [[5.82, 58.845], [5.83, 58.846]] } },
  ],
};

test('faste områder: bare storbyer og natur i Norge og Danmark, hver med sin høydefil', () => {
  const ids = MAP_PRESETS.map((p) => p.id).sort();
  assert.deepEqual(ids, ['bergen', 'jotunheimen', 'kobenhavn', 'livo', 'lofoten', 'lysefjorden', 'oslo']);
  const files = fs.readdirSync(new URL('../assets/maps/', import.meta.url)).filter((f) => f.endsWith('.dem.png')).map((f) => f.replace('.dem.png', '')).sort();
  assert.deepEqual(files, ids);
  const place = GENERATORS.find((g) => g.meta.id === 'starMap').meta.params.find((p) => p.key === 'place');
  assert.deepEqual([...place.options].sort(), ['aarhus', 'bergen', 'custom', 'kobenhavn', 'kristiansand', 'livo', 'oslo', 'tromso', 'trondheim']);
});

test('oppsett med et sted som er tatt ut av listen, beholder koordinatene som eget sted', () => {
  const g = knownPlaces({ mapPreset: 'ukjent', mapLat: 60, mapLon: 9, radiusKm: 7 }, MAP_SECTION.params);
  assert.deepEqual(g, { mapPreset: 'custom', mapLat: 60, mapLon: 9, radiusKm: 7 });
  const star = GENERATORS.find((x) => x.meta.id === 'starMap').meta.params;
  assert.deepEqual(knownPlaces({ place: 'ukjent', lat: 60, lon: 9 }, star), { place: 'custom', lat: 60, lon: 9 });
  assert.equal(knownPlaces({ place: 'livo' }, star).place, 'livo');
  assert.deepEqual(knownPlaces({ lat: 60 }, star), { lat: 60 });
});

test('GeoJSON: verneområder, andre linjer og punkter leses', () => {
  const f = parseMapFile(JSON.stringify(geo), 'data.geojson');
  assert.equal(f.ways.length, 2);
  assert.equal(f.ways[0].kind, 'protected');
  assert.equal(f.ways[1].kind, 'other');
  assert.equal(f.points.length, 3);
  assert.equal(f.points[0][2], 'Hubro');
  assert.equal(classifyTags({ boundary: 'protected_area' }), 'protected');
});

test('Gatekart tegner verneområder, data og punktmerker på egne lag', () => {
  const f = parseMapFile(JSON.stringify(geo), 'data.geojson');
  const b = { x: 10, y: 10, w: 190, h: 277 };
  const map = buildMapContext({ ways: f.ways, points: f.points }, { mapLat: 58.845, mapLon: 5.81, radiusKm: 3, scaleMode: 'radius' }, b);
  const g = GENERATORS.find((x) => x.meta.id === 'streetMap');
  const L = g.generate({ params: defaultParams(g), mapData: map, boundsMm: b });
  const names = L.map((l) => l.name);
  assert.ok(names.includes('Verneområder og data'), names.join());
  const pts = L.find((l) => l.name === 'Punkter');
  assert.equal(pts.polylines.length, 3);
  for (const kind of ['circle', 'cross', 'dot', 'square']) assert.ok(pointMarker(kind, 0, 0, 1).length >= 1);
});
