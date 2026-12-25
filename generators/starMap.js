// generators/starMap.js
// Stjernekart (Kategori 11 #1): den ekte stjernehimmelen over et sted i Skandinavia på en valgt
// dato og et klokkeslett, som en rund skive sett nedenfra (nord opp, øst til venstre).
// Innebygd katalog (8 874 stjerner til størrelsesklasse 6,5), stjernebilder og Melkeveien.

import { makeSky, eachStar, localToUtc, formatSkyDate, CONSTELLATION_LINES, CONSTELLATION_NAMES, MILKY_WAY } from '../core/starCatalog.js';
import { maskPolygon, clipToConvex } from '../core/mapGeometry.js';
import { textPolylines, textWidth } from '../core/strokeFont.js';
import { formatLatLon, COMPASS } from '../core/geoProjection.js';

const PLACES = {
  oslo: ['Oslo', 59.9139, 10.7522],
  bergen: ['Bergen', 60.3913, 5.3221],
  trondheim: ['Trondheim', 63.4305, 10.3951],
  stavanger: ['Stavanger', 58.97, 5.7331],
  bryne: ['Bryne (Time)', 58.7354, 5.6477],
  kristiansand: ['Kristiansand', 58.1467, 7.9956],
  bodo: ['Bodø', 67.2804, 14.4049],
  tromso: ['Tromsø', 69.6492, 18.9553],
  stockholm: ['Stockholm', 59.3293, 18.0686],
  goteborg: ['Göteborg', 57.7089, 11.9746],
  malmo: ['Malmö', 55.605, 13.0038],
  kiruna: ['Kiruna', 67.8558, 20.2253],
  kobenhavn: ['København', 55.6761, 12.5683],
  aarhus: ['Aarhus', 56.1629, 10.2039],
  hjorring: ['Hjørring', 57.4642, 9.9823],
  mosbjerg: ['Mosbjerg', 57.503, 10.2789],
  frederikshavn: ['Frederikshavn', 57.4407, 10.5366],
  livo: ['Livø', 56.8933, 9.0861],
};
const presets = Object.fromEntries(Object.entries(PLACES).map(([id, [, lat, lon]]) => [id, { lat, lon }]));

export const meta = {
  id: 'starMap',
  name: 'Stjernekart',
  category: 'Astronomi, lyd og verktøy',
  seedless: true, // samme tegning uansett seed
  presets,
  params: [
    { type: 'heading', label: 'Sted og tid' },
    { key: 'place', label: 'Sted', type: 'select', options: [...Object.keys(PLACES), 'custom'], labels: { ...Object.fromEntries(Object.entries(PLACES).map(([id, [n]]) => [id, n])), custom: 'Eget sted (koordinater)' }, default: 'oslo', preset: true },
    { key: 'lat', label: 'Breddegrad (° N)', type: 'range', min: 54.5, max: 71.5, step: 0.0001, default: 59.9139 },
    { key: 'lon', label: 'Lengdegrad (° Ø)', type: 'range', min: 4, max: 31.5, step: 0.0001, default: 10.7522 },
    { key: 'year', label: 'År', type: 'range', min: 1900, max: 2100, step: 1, default: 2026 },
    { key: 'month', label: 'Måned', type: 'range', min: 1, max: 12, step: 1, default: 12 },
    { key: 'day', label: 'Dag', type: 'range', min: 1, max: 31, step: 1, default: 24 },
    { key: 'hour', label: 'Time', type: 'range', min: 0, max: 23, step: 1, default: 22 },
    { key: 'minute', label: 'Minutt', type: 'range', min: 0, max: 59, step: 1, default: 0 },
    { key: 'timeZone', label: 'Tidssone', type: 'select', options: ['cet-auto', 'cet', 'cest', 'utc'], labels: { 'cet-auto': 'Norsk/svensk/dansk tid (sommertid automatisk)', cet: 'Vintertid (UTC+1)', cest: 'Sommertid (UTC+2)', utc: 'UTC' }, default: 'cet-auto' },
    { type: 'heading', label: 'Stjerner' },
    { key: 'maxMagnitude', label: 'Svakeste stjerner (størrelsesklasse)', type: 'range', min: 3, max: 6.5, step: 0.1, default: 5 },
    { key: 'starStyle', label: 'Stjerneform', type: 'select', options: ['circle', 'cross', 'concentric', 'sparkle'], labels: { circle: 'Sirkel', cross: 'Kryss', concentric: 'Fylte ringer', sparkle: 'Stråler' }, default: 'concentric' },
    { key: 'minStarRadiusMm', label: 'Minste stjerne (radius mm)', type: 'range', min: 0.15, max: 0.5, step: 0.01, default: 0.2 },
    { key: 'maxStarRadiusMm', label: 'Største stjerne (radius mm)', type: 'range', min: 0.8, max: 3, step: 0.05, default: 1.6 },
    { key: 'fillSpacingMm', label: 'Avstand i fylte ringer (mm)', type: 'range', min: 0.15, max: 0.8, step: 0.05, default: 0.3, showIf: { starStyle: 'concentric' } },
    { type: 'heading', label: 'Kartet' },
    { key: 'projection', label: 'Projeksjon', type: 'select', options: ['stereographic', 'azimuthal'], labels: { stereographic: 'Stereografisk (riktige former)', azimuthal: 'Asimutal ekvidistant (riktige avstander)' }, default: 'stereographic' },
    { key: 'showConstellations', label: 'Stjernebilder', type: 'checkbox', default: true },
    { key: 'constellationGapMm', label: 'Luft rundt stjernene i stjernebildene (mm)', type: 'range', min: 0, max: 2, step: 0.1, default: 0.7, showIf: { showConstellations: true } },
    { key: 'showConstellationNames', label: 'Navn på stjernebilder', type: 'checkbox', default: false },
    { key: 'showGrid', label: 'Himmelrutenett', type: 'checkbox', default: false },
    { key: 'showMilkyWayOutline', label: 'Melkeveiens omriss', type: 'checkbox', default: false },
    { key: 'showHorizonRing', label: 'Horisontsirkel', type: 'checkbox', default: true },
    { key: 'showCompass', label: 'Himmelretninger (N, Ø, S, V)', type: 'checkbox', default: true },
    { key: 'showLabel', label: 'Sted, dato og koordinater under kartet', type: 'checkbox', default: true },
  ],
};

function circle(cx, cy, r, step = 0.3) {
  const n = Math.max(8, Math.ceil((2 * Math.PI * r) / step));
  return Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
}

function starShape(x, y, r, style, fill) {
  if (style === 'cross') {
    const out = [[[x - r, y], [x + r, y]], [[x, y - r], [x, y + r]]];
    if (r > 0.9) {
      const d = r * 0.45;
      out.push([[x - d, y - d], [x + d, y + d]], [[x - d, y + d], [x + d, y - d]]);
    }
    return out;
  }
  if (style === 'sparkle') {
    const out = [circle(x, y, Math.max(0.15, r * 0.35))];
    const rays = r > 1 ? 8 : 4;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const len = i % 2 && rays === 8 ? r * 0.7 : r;
      out.push([[x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45], [x + Math.cos(a) * len, y + Math.sin(a) * len]]);
    }
    return out;
  }
  if (style === 'concentric') {
    const out = [];
    for (let rr = r; rr > 0.08; rr -= fill) out.push(circle(x, y, rr));
    return out.length ? out : [circle(x, y, r)];
  }
  return [circle(x, y, r)];
}

export function generate({ boundsMm: b, params: p, uiLang = 'nb' }) {
  const place = PLACES[p.place];
  const lat = p.lat;
  const lon = p.lon;
  const ms = localToUtc(p.year, p.month, Math.min(p.day, new Date(Date.UTC(p.year, p.month, 0)).getUTCDate()), p.hour, p.minute, p.timeZone);
  const sky = makeSky(lat, lon, ms);

  // Plass: skiven øverst, tekst under; himmelretningene trenger litt luft rundt
  const labelH = p.showLabel ? Math.min(26, b.h * 0.14) : 0;
  const pad = p.showCompass ? 7 : 0;
  const R = Math.max(10, Math.min(b.w / 2 - pad, (b.h - labelH) / 2 - pad));
  const cx = b.x + b.w / 2;
  const cy = b.y + pad + R + Math.max(0, (b.h - labelH - 2 * (R + pad)) / 2);
  const disk = maskPolygon('circle', { x: cx - R, y: cy - R, w: 2 * R, h: 2 * R });

  // (høyde, asimut) → mm. Sett nedenfra: nord opp, øst til venstre.
  const radius = (alt) => {
    const z = (90 - alt) * (Math.PI / 180);
    return p.projection === 'azimuthal' ? (R * z) / (Math.PI / 2) : R * Math.tan(z / 2);
  };
  const toXY = (alt, az) => {
    const r = radius(alt);
    const a = az * (Math.PI / 180);
    return [cx - r * Math.sin(a), cy - r * Math.cos(a)];
  };
  const project = (ra, dec) => {
    const [alt, az] = sky.horizon(ra, dec);
    return alt < 0 ? null : toXY(alt, az);
  };

  /** Linje over himmelen (ra/dec-punkter), tettere samplet og delt der den går under horisonten. */
  const skyPath = (pts, stepDeg = 1) => {
    const out = [];
    let cur = [];
    const push = (xy) => {
      if (xy) cur.push(xy);
      else if (cur.length) {
        if (cur.length > 1) out.push(cur);
        cur = [];
      }
    };
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) {
        push(project(...pts[0]));
        continue;
      }
      const [ra0, de0] = pts[i - 1];
      let [ra1, de1] = pts[i];
      let dra = ra1 - ra0;
      if (dra > 180) dra -= 360;
      if (dra < -180) dra += 360;
      const n = Math.max(1, Math.ceil(Math.hypot(dra * Math.cos((de0 * Math.PI) / 180), de1 - de0) / stepDeg));
      for (let k = 1; k <= n; k++) push(project(ra0 + (dra * k) / n, de0 + ((de1 - de0) * k) / n));
    }
    push(null);
    return out;
  };

  const stars = [];
  const lines = [];
  const grid = [];
  const frame = [];

  // Stjernene, lyseste først; størrelsen følger størrelsesklassen
  const brightest = -1.5;
  eachStar(p.maxMagnitude, (ra, dec, mag) => {
    const xy = project(ra, dec);
    if (!xy) return;
    const t = Math.max(0, Math.min(1, (p.maxMagnitude - mag) / (p.maxMagnitude - brightest)));
    const r = p.minStarRadiusMm + (p.maxStarRadiusMm - p.minStarRadiusMm) * t ** 1.6;
    if (Math.hypot(xy[0] - cx, xy[1] - cy) > R - r) return;
    for (const s of starShape(xy[0], xy[1], r, p.starStyle, p.fillSpacingMm)) stars.push(s);
  });

  if (p.showConstellations) {
    const gap = p.constellationGapMm;
    for (const segs of Object.values(CONSTELLATION_LINES)) {
      for (const flat of segs) {
        const pts = [];
        for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
        // Hvert stykke mellom to stjerner tegnes for seg, med litt luft ved stjernene
        for (let i = 1; i < pts.length; i++) {
          for (const pl of skyPath([pts[i - 1], pts[i]], 0.5)) {
            const trimmed = trimEnds(pl, gap);
            if (trimmed) lines.push(trimmed);
          }
        }
      }
    }
  }
  if (p.showConstellationNames) {
    for (const [name, ra, dec, rank] of Object.values(CONSTELLATION_NAMES)) {
      if (rank > 2) continue;
      const xy = project(ra, dec);
      if (!xy || Math.hypot(xy[0] - cx, xy[1] - cy) > R * 0.93) continue;
      const size = rank === 1 ? 2.2 : 1.8;
      for (const pl of textPolylines(name, xy[0], xy[1] + size / 2, size, { align: 'center', letterSpacing: 0.15 })) lines.push(pl);
    }
  }

  if (p.showGrid) {
    for (let dec = -60; dec <= 60; dec += 30) grid.push(...skyPath(Array.from({ length: 73 }, (_, i) => [i * 5, dec]), 1));
    grid.push(...skyPath(Array.from({ length: 73 }, (_, i) => [i * 5, 75]), 1));
    for (let ra = 0; ra < 360; ra += 30) grid.push(...skyPath([[ra, -80], [ra, 80]], 1));
  }
  if (p.showMilkyWayOutline) {
    for (const flat of MILKY_WAY) {
      const pts = [];
      for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
      pts.push(pts[0]);
      grid.push(...skyPath(pts, 1));
    }
  }

  if (p.showHorizonRing) {
    frame.push(circle(cx, cy, R));
    if (p.showCompass) {
      for (let az = 0; az < 360; az += 10) {
        const len = az % 90 === 0 ? 3 : az % 30 === 0 ? 2 : 1.2;
        const [x0, y0] = toXY(0, az);
        const ux = (x0 - cx) / R;
        const uy = (y0 - cy) / R;
        frame.push([[x0, y0], [x0 + ux * len, y0 + uy * len]]);
      }
    }
  }
  if (p.showCompass) {
    const size = 3;
    for (const [az, ch] of (COMPASS[uiLang] || COMPASS.nb).map((ch, i) => [i * 90, ch])) {
      const [x0, y0] = toXY(0, az);
      const ux = (x0 - cx) / R;
      const uy = (y0 - cy) / R;
      const off = (p.showHorizonRing ? 3 : 0) + 3.2;
      for (const pl of textPolylines(ch, x0 + ux * off, y0 + uy * off + size / 2, size, { align: 'center' })) frame.push(pl);
    }
  }
  if (p.showLabel) {
    const name = place && Math.abs(place[1] - lat) < 0.02 && Math.abs(place[2] - lon) < 0.02 ? place[0] : '';
    const hh = String(p.hour).padStart(2, '0');
    const mm = String(p.minute).padStart(2, '0');
    const line2 = formatSkyDate(p.year, p.month, p.day, `${hh}:${mm}`, uiLang);
    const line3 = formatLatLon(lat, lon, 4, uiLang);
    const top = cy + R + pad + 4;
    let y = top;
    const fit = (txt, size) => Math.min(size, (b.w * 0.9) / Math.max(1, textWidth(txt, 1)));
    if (name) {
      const s = fit(name.toUpperCase(), Math.min(7, labelH * 0.3));
      y += s;
      frame.push(...textPolylines(name.toUpperCase(), cx, y, s, { align: 'center', letterSpacing: s * 0.35 }));
      y += s * 0.8;
    }
    for (const txt of [line2, line3]) {
      const s = fit(txt, Math.min(3, labelH * 0.14));
      y += s;
      frame.push(...textPolylines(txt, cx, y, s, { align: 'center', letterSpacing: s * 0.15 }));
      y += s * 0.9;
    }
  }

  const inDisk = (pls) => clipToConvex(pls, disk);
  return [
    { layerIndex: 0, name: 'Stjerner', polylines: stars },
    { layerIndex: 1, name: 'Stjernebilder', polylines: inDisk(lines) },
    { layerIndex: 2, name: 'Rutenett og Melkevei', polylines: inDisk(grid) },
    { layerIndex: 3, name: 'Ramme og tekst', polylines: frame },
  ].filter((l) => l.polylines.length);
}

/** Korter inn en polylinje med d mm i hver ende (for luft rundt stjernene). */
function trimEnds(pl, d) {
  if (d <= 0) return pl;
  const lens = [0];
  for (let i = 1; i < pl.length; i++) lens.push(lens[i - 1] + Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]));
  const L = lens[lens.length - 1];
  if (L <= 2 * d + 0.2) return null;
  const at = (s) => {
    let i = 1;
    while (i < lens.length - 1 && lens[i] < s) i++;
    const t = (s - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
    return [pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * t, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * t];
  };
  const out = [at(d)];
  for (let i = 1; i < pl.length - 1; i++) if (lens[i] > d && lens[i] < L - d) out.push(pl[i]);
  out.push(at(L - d));
  return out;
}
