// tests/mapData.test.js — steg 6 (25. des.): Sandnes og Stavanger, verneområder og punkter fra GeoJSON.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseMapFile, classifyTags } from '../core/osmData.js';
import { MAP_PRESETS } from '../core/mapPresets.js';
import { buildMapContext } from '../core/mapContext.js';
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

test('Sandnes og Stavanger finnes som faste områder med høydefil', () => {
  for (const id of ['sandnes', 'stavanger']) {
    const p = MAP_PRESETS.find((m) => m.id === id);
    assert.ok(p, id);
    assert.ok(fs.existsSync(new URL(`../assets/maps/${id}.dem.png`, import.meta.url)), `${id}.dem.png`);
  }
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
