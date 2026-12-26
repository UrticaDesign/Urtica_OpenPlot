// core/customShape.js
// Egen form fra en opplastet fil: SVG (omrisset av alle figurene i filen) eller bilde
// (silhuetten av det mørke, eller av det som ikke er gjennomsiktig).
// Resultatet er { name, source, rings } der ringene er normalisert til omtrent [-1, 1],
// og brukes av core/shapes.js som formen «custom». Hull følger partallsregelen.

import { safeSvgElement } from './safeSvg.js';
import { isolines, polygonArea } from './marchingSquares.js';
import { simplify, chaikin } from './polyline.js';

const MAX_POINTS = 5000;

/** Normaliserer ringene til [-1, 1] (beholder proporsjonene), forenkler og runder av. */
export function normalizeRings(rings, { minAreaFrac = 0.0005 } = {}) {
  rings = rings.filter((r) => r && r.length >= 3);
  if (!rings.length) return [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings)
    for (const [x, y] of r) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  const s = 2 / Math.max(x1 - x0, y1 - y0, 1e-9);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let out = rings.map((r) => r.map(([x, y]) => [(x - cx) * s, (y - cy) * s]));
  const boxArea = (x1 - x0) * (y1 - y0) * s * s;
  out = out.filter((r) => Math.abs(polygonArea(r)) >= boxArea * minAreaFrac);
  // Forenkle til et rimelig antall punkter
  let tol = 0.0015;
  let res = out;
  for (let k = 0; k < 8; k++) {
    res = out.map((r) => {
      const closed = [...r, r[0]];
      const sm = simplify(closed, tol);
      return sm.slice(0, -1);
    }).filter((r) => r.length >= 3);
    if (res.reduce((n, r) => n + r.length, 0) <= MAX_POINTS) break;
    tol *= 1.8;
  }
  return res.map((r) => r.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]));
}

/**
 * Silhuett fra et bilde ({ data: RGBA, width, height }).
 * threshold 0..1: hvor mørkt noe må være for å høre til formen. invert: lyse partier blir formen.
 * Gjennomsiktige piksler regnes alltid som bakgrunn.
 */
export function ringsFromImage(image, { threshold = 0.5, invert = false, smooth = 1 } = {}) {
  const { width: W, height: H, data } = image;
  const target = 260;
  const k = Math.max(1, Math.max(W, H) / target);
  const cols = Math.max(2, Math.round(W / k)), rows = Math.max(2, Math.round(H / k));
  const grid = new Float32Array(cols * rows);
  let hasAlpha = false;
  for (let i = 3; i < data.length; i += 4 * 97) if (data[i] < 250) { hasAlpha = true; break; }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      // Gjennomsnitt over cellen (enkel boks-nedskalering)
      let sum = 0, n = 0;
      const xa = Math.floor(i * k), xb = Math.min(W, Math.floor((i + 1) * k) || xa + 1);
      const ya = Math.floor(j * k), yb = Math.min(H, Math.floor((j + 1) * k) || ya + 1);
      for (let y = ya; y < Math.max(yb, ya + 1); y++)
        for (let x = xa; x < Math.max(xb, xa + 1); x++) {
          const o = (y * W + x) * 4;
          const a = data[o + 3] / 255;
          const lum = (0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]) / 255;
          let v = invert ? lum : 1 - lum;
          if (hasAlpha) v = a < 0.5 ? 0 : invert ? v : Math.max(v, threshold + 0.01); // ugjennomsiktig = form
          sum += v;
          n++;
        }
      grid[j * cols + i] = sum / n;
    }
  const lines = isolines({ cols, rows, data: grid, cellMm: 1, x0: 0, y0: 0 }, threshold, { padValue: 0 });
  let rings = lines.filter((l) => l.length >= 4).map((l) => {
    const r = l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1] ? l.slice(0, -1) : l;
    return smooth ? chaikin([...r, r[0]], smooth).slice(0, -1) : r;
  });
  return normalizeRings(rings, { minAreaFrac: 0.002 });
}

/**
 * Omrisset av alle figurene i en SVG-fil. Krever nettleseren (bruker SVG-geometri og
 * transformasjoner direkte), så den kalles fra hovedtråden.
 */
export function ringsFromSvgText(text, doc = globalThis.document, { raw = false } = {}) {
  const host = doc.createElement('div');
  host.style.cssText = 'position:absolute;left:-10000px;top:0;width:1000px;height:1000px;overflow:hidden;visibility:hidden';
  // Filen kan komme fra andre: bare geometrien tas med (core/safeSvg.js)
  const clean = safeSvgElement(text, doc);
  if (clean) host.append(clean);
  doc.body.append(host);
  try {
    const svg = host.querySelector('svg');
    if (!svg) throw new Error('Fant ingen <svg> i filen');
    const rootInv = svg.getScreenCTM()?.inverse();
    const rings = [];
    const els = svg.querySelectorAll('path, polygon, polyline, rect, circle, ellipse');
    for (const el of els) {
      if (el.closest('defs, clipPath, mask, symbol, marker, pattern')) continue;
      if (typeof el.getTotalLength !== 'function') continue;
      const len = el.getTotalLength();
      if (!(len > 0)) continue;
      const m = el.getScreenCTM();
      const tm = rootInv && m ? rootInv.multiply(m) : null;
      const n = Math.max(40, Math.min(4000, Math.round(len / 0.5)));
      const step = len / n;
      let cur = [];
      let prev = null;
      for (let i = 0; i <= n; i++) {
        let p = el.getPointAtLength(Math.min(len, i * step));
        if (tm) p = p.matrixTransform(tm);
        const pt = [p.x, p.y];
        // Et hopp betyr en ny delbane (M-kommando) i samme sti
        if (prev && Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > step * 3) {
          if (cur.length >= (raw ? 2 : 3)) rings.push(cur);
          cur = [];
        }
        cur.push(pt);
        prev = pt;
      }
      if (cur.length >= (raw ? 2 : 3)) rings.push(cur);
    }
    if (!rings.length) throw new Error('Fant ingen figurer i SVG-filen');
    // Rå streker (signatur): åpne linjer beholdes, uten skalering
    if (raw) return rings;
    return normalizeRings(rings, { minAreaFrac: 0.0002 });
  } finally {
    host.remove();
  }
}
