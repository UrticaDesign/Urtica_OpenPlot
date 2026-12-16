// core/elevation.js
// Høydemodell (DEM) fra Terrarium-kodede bilder: høyde = (R·256 + G + B/256) − 32768 meter.
// Dataene er en mosaikk i Web Mercator-piksler: { zoom, x0, y0, w, h, data: Float32Array (meter) }.
// DOM-fri: dekodingen tar ferdige RGBA-piksler.

import { lonLatToPixel } from './geoProjection.js';

export function decodeTerrarium(rgba, w, h) {
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = rgba[i * 4] * 256 + rgba[i * 4 + 1] + rgba[i * 4 + 2] / 256 - 32768;
  return out;
}

/** Høyde i meter ved (lat, lon), bilineært. Utenfor mosaikken: NaN. */
export function demSampler(dem) {
  const { zoom, x0, y0, w, h, data } = dem;
  return (lat, lon) => {
    const [px, py] = lonLatToPixel(lon, lat, zoom);
    const x = px - x0 - 0.5;
    const y = py - y0 - 0.5;
    if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return NaN;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const i = iy * w + ix;
    const a = data[i];
    const b = data[Math.min(i + 1, iy * w + w - 1)];
    const c = data[Math.min(i + w, data.length - 1)];
    const d = data[Math.min(i + w + 1, data.length - 1)];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  };
}

/** Hvilke fliser som trengs for å dekke (lat, lon) ± radius, og en zoom som gir ~targetPx piksler over. */
export function tilesFor(lat, lon, radiusKm, targetPx = 600) {
  const dlat = radiusKm / 110.54;
  const dlon = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  let z = 8;
  let x0;
  let y0;
  let x1;
  let y1;
  for (; z <= 13; z++) {
    [x0, y0] = lonLatToPixel(lon - dlon, lat + dlat, z);
    [x1, y1] = lonLatToPixel(lon + dlon, lat - dlat, z);
    if (x1 - x0 >= targetPx) break;
  }
  z = Math.min(13, z);
  x0 = Math.floor(x0);
  y0 = Math.floor(y0);
  x1 = Math.ceil(x1);
  y1 = Math.ceil(y1);
  const tiles = [];
  for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y1 - 1) / 256); ty++)
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x1 - 1) / 256); tx++) tiles.push({ z, x: tx, y: ty });
  return { zoom: z, x0, y0, w: x1 - x0, h: y1 - y0, tiles };
}
