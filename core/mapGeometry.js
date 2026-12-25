// core/mapGeometry.js
// Maske (rektangel, sirkel, sekskant) og klipping av polylinjer mot konvekse polygoner,
// pluss kartpynt: målestokk, nordpil, tittel og koordinater. DOM-fri.

import { textPolylines } from './strokeFont.js';
import { formatLatLon } from './geoProjection.js';
import { t } from './i18n.js';

/** Maskepolygon (med klokka, lukket) innenfor tegneområdet, eller null for rektangel/ingen. */
export function maskPolygon(shape, b) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const r = Math.min(b.w, b.h) / 2;
  if (shape === 'circle') {
    const n = 180;
    return Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)]);
  }
  if (shape === 'hexagon') return Array.from({ length: 6 }, (_, i) => [cx + r * Math.cos((i / 6) * Math.PI * 2 + Math.PI / 6), cy + r * Math.sin((i / 6) * Math.PI * 2 + Math.PI / 6)]);
  return null;
}

/** Klipper polylinjer mot et konvekst polygon (Cyrus–Beck per segment, deler linjen der den går ut). */
export function clipToConvex(polylines, poly) {
  const n = poly.length;
  // Innovervendte normaler (polygonet kan gå begge veier)
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % n];
    area += x0 * y1 - x1 * y0;
  }
  const sgn = area > 0 ? 1 : -1;
  const edges = poly.map(([x0, y0], i) => {
    const [x1, y1] = poly[(i + 1) % n];
    return { px: x0, py: y0, nx: -(y1 - y0) * sgn, ny: (x1 - x0) * sgn };
  });
  const clipSeg = (a, b) => {
    let t0 = 0;
    let t1 = 1;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    for (const e of edges) {
      const num = (a[0] - e.px) * e.nx + (a[1] - e.py) * e.ny;
      const den = dx * e.nx + dy * e.ny;
      if (Math.abs(den) < 1e-12) {
        if (num < 0) return null;
        continue;
      }
      const t = -num / den;
      if (den > 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return null;
    }
    return [t0, t1];
  };
  const out = [];
  for (const pl of polylines) {
    let cur = null;
    for (let i = 1; i < pl.length; i++) {
      const a = pl[i - 1];
      const b = pl[i];
      const r = clipSeg(a, b);
      if (!r) {
        if (cur) out.push(cur), (cur = null);
        continue;
      }
      const pa = [a[0] + (b[0] - a[0]) * r[0], a[1] + (b[1] - a[1]) * r[0]];
      const pb = [a[0] + (b[0] - a[0]) * r[1], a[1] + (b[1] - a[1]) * r[1]];
      if (!cur) cur = [pa];
      cur.push(pb);
      if (r[1] < 1) out.push(cur), (cur = null);
    }
    if (cur && cur.length >= 2) out.push(cur);
  }
  return out.filter((pl) => pl.length >= 2);
}

/** Pen avrunding av målestokklengde: 1, 2 eller 5 · 10^n meter. */
function niceLength(m) {
  const p = 10 ** Math.floor(Math.log10(m));
  for (const k of [5, 2, 1]) if (k * p <= m) return k * p;
  return p;
}

/**
 * Kartpynt under og ved tegneområdet. Returnerer polylinjer.
 * o: { showTitle, title, showCoordinates, showScaleBar, showNorthArrow }
 */
/** Kort kildetekst for kartdata som faktisk er brukt ('osm', 'dem'). */
export function mapCreditText(sources) {
  const parts = [];
  if (sources?.has?.('osm')) parts.push('KARTDATA (C) OPENSTREETMAP-BIDRAGSYTERE, ODBL');
  if (sources?.has?.('dem')) parts.push('HØYDEDATA: KARTVERKET, COPERNICUS EU-DEM, USGS');
  return parts.join(' · ');
}

export function mapDecorations(view, paper, b, o) {
  const out = [];
  const below = paper.heightMm - (b.y + b.h);
  // Teksten følger størrelsen på kartet: A4-tegneområde = 1, A3 ≈ 1,4, A5 ≈ 0,7 (pluss brukerens egen skala)
  const k = Math.max(0.45, Math.min(4, Math.sqrt((b.w * b.h) / (170 * 257)))) * Math.max(0.3, o.mapTextScale ?? 1);
  // Teksten legges i margen under kartet; er margen for smal, legges den nederst i kartet
  const room = below >= 9 * Math.min(1.5, k);
  let y = room ? b.y + b.h + Math.min(8, below * 0.55) : b.y + b.h - 3;
  const size = Math.max(2.2 * k, Math.min(5 * k, (room ? below : 12 * k) * 0.3));
  // Kildehenvisning: OSM (ODbL) og høydedata (Kartverket CC BY 4.0, Copernicus EU-DEM, USGS) krever kreditering
  const credit = o.showMapCredit !== false ? t(mapCreditText(o.sources), o.uiLang || 'nb') : '';
  if (credit) {
    out.push(...textPolylines(credit, b.x + b.w, b.y + b.h + (room ? 2.6 * Math.min(1.6, k) : -1.2), Math.max(1.2, 1.5 * Math.min(1.6, k)), { align: 'right' }));
    if (room) y += 2;
  }
  if (o.showTitle && o.title) {
    out.push(...textPolylines(o.title.toUpperCase(), b.x + b.w / 2, y, size, { align: 'center', letterSpacing: size * 0.25 }));
    y += size * 0.9 + 2;
  }
  if (o.showCoordinates) {
    out.push(...textPolylines(formatLatLon(view.center[0], view.center[1], 4, o.uiLang), b.x + b.w / 2, y, size * 0.55, { align: 'center' }));
  }
  if (o.showScaleBar) {
    // Under kartet til venstre på koordinatlinjen når det er plass, ellers nederst i kartet
    const maxMm = Math.max(8, Math.min(40 * k, room ? b.w / 2 - 32 * k : b.w * 0.3));
    const meters = niceLength(maxMm * view.metersPerMm);
    const len = meters * view.mmPerMeter;
    const x0 = room ? b.x : b.x + 4;
    const y0 = room ? y : b.y + b.h - 5;
    out.push([[x0, y0 - 1.2 * k], [x0, y0], [x0 + len, y0], [x0 + len, y0 - 1.2 * k]]);
    out.push([[x0 + len / 2, y0], [x0 + len / 2, y0 - 0.8 * k]]);
    const label = meters >= 1000 ? `${meters / 1000} KM` : `${meters} M`;
    out.push(...textPolylines(label, x0 + len + 1.5 * k, y0 + 0.2 * k, 2.2 * k));
  }
  if (o.showNorthArrow) {
    const s = 7 * k;
    const cx = b.x + b.w - 7 * k;
    const cy = b.y + 9 * k;
    // Pilen dreies like mye som kartet, så den alltid peker mot nord
    const rotDeg = (view.rotationDeg * Math.PI) / 180;
    const R = ([x, y]) => [cx + x * Math.cos(rotDeg) - y * Math.sin(rotDeg), cy + x * Math.sin(rotDeg) + y * Math.cos(rotDeg)];
    out.push([R([0, -s / 2]), R([s * 0.28, s / 2]), R([0, s * 0.25]), R([-s * 0.28, s / 2]), R([0, -s / 2])]);
    out.push([R([0, -s / 2]), R([0, s * 0.25])]);
    out.push(...textPolylines('N', 0, 0, 2.6 * k, { align: 'center' }).map((pl) => pl.map(([x, y]) => R([x, y - s / 2 - 1.2 * k]))));
  }
  return out;
}
