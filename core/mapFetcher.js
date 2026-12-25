// core/mapFetcher.js
// Hovedtråden: henter kartdata. Ferdige områder leses fra assets/maps/ (virker overalt, også
// på testsiden). Fri henting av høydedata (Terrarium-fliser), OpenStreetMap (Overpass) og
// stedssøk (Nominatim) virker bare når siden kjøres fra en vanlig nettserver / lokalt.

import { decodeTerrarium, tilesFor } from './elevation.js';
import { overpassQuery, parseOverpassJson, parseMapFile } from './osmData.js';
import { SCANDINAVIA, inScandinavia } from './geoProjection.js';

const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';

const cache = new Map();
const cached = (key, fn) => {
  if (!cache.has(key)) cache.set(key, fn().catch((err) => (cache.delete(key), Promise.reject(err))));
  return cache.get(key);
};

async function decodePng(blob) {
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const ctx = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
  ctx.drawImage(bmp, 0, 0);
  bmp.close?.();
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** Høydemodell for et ferdig område (PNG i assets/maps). */
export function loadPresetDem(preset) {
  return cached(`dem:${preset.id}`, async () => {
    const res = await fetch(new URL(`../assets/maps/${preset.id}.dem.png`, import.meta.url));
    if (!res.ok) throw new Error(`Fant ikke høydedata for ${preset.name}`);
    const img = await decodePng(await res.blob());
    return { ...preset.dem, w: img.width, h: img.height, data: decodeTerrarium(img.data, img.width, img.height) };
  });
}

/** Gatedata for et ferdig område, hvis de er lagt ved (assets/maps/<id>.osm.json). */
export function loadPresetOsm(preset) {
  if (!preset.osm) return Promise.resolve([]);
  return cached(`osm:${preset.id}`, async () => {
    try {
      const res = await fetch(new URL(`../assets/maps/${preset.id}.osm.json`, import.meta.url));
      if (!res.ok) return [];
      return parseOverpassJson(await res.json()).ways;
    } catch {
      return [];
    }
  });
}

/** Henter Terrarium-fliser og syr dem sammen til en høydemodell rundt (lat, lon). */
export function fetchDem(lat, lon, radiusKm) {
  const r = radiusKm * 1.9;
  const t = tilesFor(lat, lon, r, 760);
  return cached(`demlive:${t.zoom}:${t.x0}:${t.y0}:${t.w}:${t.h}`, async () => {
    const out = new Float32Array(t.w * t.h);
    await Promise.all(
      t.tiles.map(async ({ z, x, y }) => {
        const res = await fetch(`${TERRARIUM}/${z}/${x}/${y}.png`);
        if (!res.ok) throw new Error(`Høydeflis ${z}/${x}/${y} feilet (${res.status})`);
        const img = await decodePng(await res.blob());
        const tile = decodeTerrarium(img.data, img.width, img.height);
        for (let py = 0; py < 256; py++) {
          const gy = y * 256 + py - t.y0;
          if (gy < 0 || gy >= t.h) continue;
          for (let px = 0; px < 256; px++) {
            const gx = x * 256 + px - t.x0;
            if (gx < 0 || gx >= t.w) continue;
            out[gy * t.w + gx] = Math.round(tile[py * 256 + px]);
          }
        }
      }),
    );
    return { zoom: t.zoom, x0: t.x0, y0: t.y0, w: t.w, h: t.h, data: out };
  });
}

/** Henter gater, vann, jernbane, parker og (valgfritt) bygninger fra OpenStreetMap. */
export function fetchOsm(lat, lon, radiusKm, { buildings = radiusKm <= 4 } = {}) {
  const radiusM = Math.min(radiusKm, 15) * 1000 * 1.45;
  return cached(`osmlive:${lat.toFixed(4)}:${lon.toFixed(4)}:${Math.round(radiusM)}:${buildings}`, async () => {
    const res = await fetch(OVERPASS, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(overpassQuery(lat, lon, radiusM, { buildings }))}`,
    });
    if (!res.ok) throw new Error(`OpenStreetMap svarte ${res.status}`);
    return parseOverpassJson(await res.json()).ways;
  });
}

/** Stedssøk i Norge, Sverige og Danmark. */
export async function searchPlace(query) {
  const url = `${NOMINATIM}?format=json&limit=5&countrycodes=no,se,dk&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Søket svarte ${res.status}`);
  const list = await res.json();
  return list
    .map((r) => ({ name: r.display_name.split(',').slice(0, 2).join(','), lat: +r.lat, lon: +r.lon, bbox: r.boundingbox?.map(Number) }))
    .filter((r) => inScandinavia(r.lat, r.lon));
}

/** Leser en opplastet kartfil og finner midtpunkt og radius fra innholdet. */
export async function readMapFile(file) {
  const text = await file.text();
  const parsed = parseMapFile(text, file.name);
  const pts = [];
  for (const w of parsed.ways || []) for (const c of w.coords) pts.push(c);
  for (const t of parsed.tracks || []) for (const c of t) pts.push(c);
  for (const c of parsed.points || []) pts.push(c);
  if (!pts.length) throw new Error('Fant ingen linjer, punkter eller spor i filen');
  // UTM og andre meterbaserte koordinater (vanlig fra Kartverket og danske kilder) må gjøres om først
  if (pts.some(([a, b]) => Math.abs(a) > 90 || Math.abs(b) > 180)) {
    throw new Error('Koordinatene ser ut til å være i meter (for eksempel UTM). Lagre filen som GeoJSON i WGS84 (EPSG:4326), for eksempel med «Eksporter» i QGIS.');
  }
  let s = 90;
  let n = -90;
  let w = 180;
  let e = -180;
  for (const [lat, lon] of pts) {
    if (lat < s) s = lat;
    if (lat > n) n = lat;
    if (lon < w) w = lon;
    if (lon > e) e = lon;
  }
  const lat = (s + n) / 2;
  const lon = (w + e) / 2;
  if (!inScandinavia(lat, lon)) {
    throw new Error(`Området ligger utenfor Skandinavia (${SCANDINAVIA.south}–${SCANDINAVIA.north}° N, ${SCANDINAVIA.west}–${SCANDINAVIA.east}° Ø)`);
  }
  const hKm = ((n - s) * 110.54) / 2;
  const wKm = ((e - w) * 111.32 * Math.cos((lat * Math.PI) / 180)) / 2;
  const radiusKm = Math.max(0.5, Math.min(30, Math.max(hKm, wKm) * 1.15));
  return { ...parsed, name: parsed.name || file.name.replace(/\.[^.]+$/, ''), lat, lon, radiusKm };
}
