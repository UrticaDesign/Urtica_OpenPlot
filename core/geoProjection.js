// core/geoProjection.js
// Geografi for kartgeneratorene: Skandinavia-lås, lokal cosinus-korrigert projeksjon til
// millimeter, målestokk, Web Mercator-piksler (for høydefliser) og avstander. DOM-fri.

export const SCANDINAVIA = { south: 54.5, north: 71.5, west: 4.0, east: 31.5 };

export const clampLat = (lat) => Math.max(SCANDINAVIA.south, Math.min(SCANDINAVIA.north, lat));
export const clampLon = (lon) => Math.max(SCANDINAVIA.west, Math.min(SCANDINAVIA.east, lon));
export const inScandinavia = (lat, lon) => lat >= SCANDINAVIA.south && lat <= SCANDINAVIA.north && lon >= SCANDINAVIA.west && lon <= SCANDINAVIA.east;

const M_PER_DEG_LAT = 110540;
const M_PER_DEG_LON = 111320;

/** Lokal projeksjon rundt sentrum: meter øst/nord. Cosinus-korreksjonen hindrer at kartet strekkes. */
export function localMeters(centerLat, centerLon) {
  const k = Math.cos((centerLat * Math.PI) / 180) * M_PER_DEG_LON;
  return {
    toMeters: (lat, lon) => [(lon - centerLon) * k, (lat - centerLat) * M_PER_DEG_LAT],
    toLatLon: (e, n) => [centerLat + n / M_PER_DEG_LAT, centerLon + e / k],
  };
}

/**
 * Kartvisning: fra (lat, lon) til mm på arket, med rotasjon og målestokk.
 * o: { lat, lon, radiusKm, scaleMode: 'radius'|'scale', scaleDenominator, rotationDeg, boundsMm }
 * radius: radiusKm fyller halve den korteste siden av tegneområdet.
 * scale:  1 : scaleDenominator (1 mm på arket = scaleDenominator mm i terrenget).
 */
export function makeMapView(o) {
  const b = o.boundsMm;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const geo = localMeters(o.lat, o.lon);
  const mmPerMeter = o.scaleMode === 'scale' ? 1000 / Math.max(100, o.scaleDenominator) : (Math.min(b.w, b.h) / 2) / (Math.max(0.05, o.radiusKm) * 1000);
  const a = ((o.rotationDeg || 0) * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const project = (lat, lon) => {
    const [e, n] = geo.toMeters(lat, lon);
    const x = e * mmPerMeter;
    const y = -n * mmPerMeter;
    return [cx + x * ca - y * sa, cy + x * sa + y * ca];
  };
  const unproject = (xm, ym) => {
    const dx = xm - cx;
    const dy = ym - cy;
    const x = dx * ca + dy * sa;
    const y = -dx * sa + dy * ca;
    return geo.toLatLon(x / mmPerMeter, -y / mmPerMeter);
  };
  // Halv diagonal av tegneområdet i meter: alt utenfor er usynlig
  const reachM = Math.hypot(b.w, b.h) / 2 / mmPerMeter;
  return { project, unproject, mmPerMeter, metersPerMm: 1 / mmPerMeter, center: [o.lat, o.lon], rotationDeg: o.rotationDeg || 0, reachM, boundsMm: b, scaleDenominator: 1000 / mmPerMeter };
}

/** Web Mercator: (lon, lat) til globale piksler ved zoom z (256-piksels fliser). */
export function lonLatToPixel(lon, lat, z) {
  const n = 256 * 2 ** z;
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return [((lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
}

export function haversineM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Himmelretninger (nord, øst, sør, vest) slik de forkortes på hvert språk. */
export const COMPASS = { nb: ['N', 'Ø', 'S', 'V'], da: ['N', 'Ø', 'S', 'V'], en: ['N', 'E', 'S', 'W'], sv: ['N', 'Ö', 'S', 'V'], de: ['N', 'O', 'S', 'W'] };

/** «58.9700° N, 5.7331° Ø», med himmelretningene på valgt språk */
export function formatLatLon(lat, lon, decimals = 4, lang = 'nb') {
  const c = COMPASS[lang] || COMPASS.nb;
  return `${Math.abs(lat).toFixed(decimals)}° ${lat >= 0 ? c[0] : c[2]}, ${Math.abs(lon).toFixed(decimals)}° ${lon >= 0 ? c[1] : c[3]}`;
}
