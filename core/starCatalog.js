// core/starCatalog.js
// Stjernehimmelen over et sted: innebygd katalog (core/starData.js), presesjon fra J2000 til
// valgt dato, lokal siderisk tid og omregning til horisontkoordinater. DOM-fri, ingen API.

import { longDate } from './i18n.js';
import { STARS, RA_OFFSET, CONSTELLATION_LINES, CONSTELLATION_NAMES, MILKY_WAY } from './starData.js';

const D = Math.PI / 180;
const mod = (a, m) => ((a % m) + m) % m;

export const julianDate = (ms) => ms / 86400000 + 2440587.5;

/** Greenwich middel siderisk tid i grader. */
export function gmstDeg(jd) {
  const d = jd - 2451545;
  const T = d / 36525;
  return mod(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - (T * T * T) / 38710000, 360);
}

export const lstDeg = (jd, lonDeg) => mod(gmstDeg(jd) + lonDeg, 360);

/** Presesjon (IAU 1976) fra J2000 til datoen: lager en funksjon (ra, dec) → [ra, dec] i grader. */
export function precessor(jd) {
  const T = (jd - 2451545) / 36525;
  const zeta = ((2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) / 3600) * D;
  const z = ((2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) / 3600) * D;
  const th = ((2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) / 3600) * D;
  const ct = Math.cos(th);
  const st = Math.sin(th);
  return (ra, dec) => {
    const r = ra * D + zeta;
    const d = dec * D;
    const A = Math.cos(d) * Math.sin(r);
    const B = ct * Math.cos(d) * Math.cos(r) - st * Math.sin(d);
    const C = st * Math.cos(d) * Math.cos(r) + ct * Math.sin(d);
    return [mod((Math.atan2(A, B) + z) / D, 360), Math.asin(Math.max(-1, Math.min(1, C))) / D];
  };
}

/**
 * Himmelen sett fra (lat, lon) ved tidspunktet ms (UTC):
 * returnerer horizon(ra, dec) → [høyde over horisonten, asimut fra nord mot øst], i grader.
 */
export function makeSky(latDeg, lonDeg, ms) {
  const jd = julianDate(ms);
  const lst = lstDeg(jd, lonDeg);
  const prec = precessor(jd);
  const sl = Math.sin(latDeg * D);
  const cl = Math.cos(latDeg * D);
  const horizon = (ra0, dec0) => {
    const [ra, dec] = prec(ra0, dec0);
    const H = (lst - ra) * D;
    const d = dec * D;
    const sinAlt = Math.sin(d) * sl + Math.cos(d) * cl * Math.cos(H);
    const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
    const az = Math.atan2(-Math.sin(H) * Math.cos(d), cl * Math.sin(d) - sl * Math.cos(d) * Math.cos(H));
    return [alt / D, mod(az / D, 360)];
  };
  return { jd, lst, horizon };
}

/** Går gjennom stjernene (lyseste først) til og med størrelsesklasse maxMag: fn(ra, dec, mag). */
export function eachStar(maxMag, fn) {
  for (let i = 0; i < STARS.length; i += 3) {
    const mag = STARS[i + 2] / 100;
    if (mag > maxMag) break;
    fn((STARS[i] + RA_OFFSET) / 100, STARS[i + 1] / 100, mag);
  }
}

export const starCount = (maxMag) => {
  let n = 0;
  eachStar(maxMag, () => n++);
  return n;
};

export { CONSTELLATION_LINES, CONSTELLATION_NAMES, MILKY_WAY };

/**
 * Lokal tid til UTC (ms). tz: 'cet-auto' (norsk/svensk/dansk tid med sommertid), 'cet', 'cest', 'utc'.
 * Sommertid: siste søndag i mars til siste søndag i oktober (september før 1996), fra 1980.
 */
export function localToUtc(year, month, day, hour, minute, tz = 'cet-auto') {
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  if (tz === 'utc') return naive;
  if (tz === 'cest') return naive - 2 * 3600e3;
  const cet = naive - 3600e3;
  if (tz === 'cet' || year < 1980) return cet;
  const lastSunday = (m) => {
    const d = new Date(Date.UTC(year, m + 1, 0));
    return Date.UTC(year, m, d.getUTCDate() - d.getUTCDay(), 1);
  };
  const start = lastSunday(2);
  const end = lastSunday(year >= 1996 ? 9 : 8);
  return cet >= start && cet < end ? naive - 2 * 3600e3 : cet;
}

/** Dato og klokkeslett under stjernekartet, med store bokstaver på valgt språk. */
export function formatSkyDate(y, m, d, hhmm, lang = 'nb') {
  const clock = { en: hhmm, de: `${hhmm} UHR` }[lang] || `KL. ${hhmm}`;
  return `${longDate(y, m, d, lang).toUpperCase()} · ${clock}`;
}
