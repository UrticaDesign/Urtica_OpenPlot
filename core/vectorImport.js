// core/vectorImport.js
// Fase 11 «Eksperimentelt»: leser filer fra andre maskiner og program som streker.
// SVG (fra Inkscape, laserprogram, kutterprogram), DXF (CAD og laser), G-code (fres, laser,
// 3D-printer, plotter), HPGL (vinylkutter og eldre plottere) og broderifiler (DST, EXP, JEF, PES).
// DOM-fri, så den kan testes i Node. Resultatet er alltid i mm med y nedover:
//   { kind, name, layers: [{ name, color, polylines: [[[x,y],...], ...], z?: number[] }], notes: [] }
// Broderiformatene følger beskrivelsen i pyembroidery (MIT, https://github.com/EmbroidePy/pyembroidery).

import { JEF_COLORS } from './makerspace.js';

const DEFAULT_COLORS = ['#111111', '#d0312d', '#1f5fbf', '#2e8b57', '#c77d00', '#7b3fa0', '#008b8b', '#8b4513'];

/** Finner filtypen fra navn og innhold. */
export function detectKind(name, bytes) {
  const n = String(name || '').toLowerCase();
  const ext = n.split('.').pop();
  if (ext === 'svg') return 'svg';
  if (ext === 'dxf') return 'dxf';
  if (['gcode', 'nc', 'ngc', 'gco', 'g', 'tap', 'cnc', 'txt'].includes(ext)) return 'gcode';
  if (['plt', 'hpgl', 'hpg'].includes(ext)) return 'hpgl';
  if (ext === 'dst') return 'dst';
  if (ext === 'exp') return 'exp';
  if (ext === 'pes') return 'pes';
  if (ext === 'jef') return 'jef';
  if (bytes && bytes.length > 8) {
    const head = String.fromCharCode(...bytes.slice(0, 8));
    if (head.startsWith('#PES')) return 'pes';
    if (head.startsWith('LA:')) return 'dst';
    if (head.includes('<svg') || head.startsWith('<?xml')) return 'svg';
  }
  return null;
}

export const BINARY_KINDS = new Set(['dst', 'exp', 'jef', 'pes']);

/** Leser en fil. text for tekstformater, bytes (Uint8Array) for broderi. */
export function parseVectorFile(name, { text = null, bytes = null } = {}) {
  const kind = detectKind(name, bytes || (text ? new TextEncoder().encode(text.slice(0, 64)) : null));
  if (!kind) throw new Error('Ukjent filtype. Bruk SVG, DXF, G-code, HPGL, DST, EXP, JEF eller PES.');
  let r;
  if (kind === 'svg') r = parseSVG(text);
  else if (kind === 'dxf') r = parseDXF(text);
  else if (kind === 'gcode') r = parseGcode(text);
  else if (kind === 'hpgl') r = parseHPGL(text);
  else if (kind === 'dst') r = embroideryToLayers(readDST(bytes), 'dst');
  else if (kind === 'exp') r = embroideryToLayers(readEXP(bytes), 'exp');
  else if (kind === 'jef') r = embroideryToLayers(readJEF(bytes), 'jef');
  else r = embroideryToLayers(readPES(bytes), 'pes');
  r.kind = kind;
  r.name = name;
  r.layers = r.layers.filter((l) => l.polylines.length);
  if (!r.layers.length) throw new Error('Fant ingen streker i filen.');
  return r;
}

// ---------------------------------------------------------------- felles

function addPl(layer, pl, z) {
  if (pl.length < 2) return;
  layer.polylines.push(pl);
  if (z !== undefined) (layer.z || (layer.z = [])).push(z);
}

function arcPoints(cx, cy, r, a0, a1, ccw, tolMm = 0.1) {
  let sweep = a1 - a0;
  if (ccw && sweep <= 0) sweep += Math.PI * 2;
  if (!ccw && sweep >= 0) sweep -= Math.PI * 2;
  const step = 2 * Math.acos(Math.max(-1, Math.min(1, 1 - tolMm / Math.max(r, 1e-6))));
  const n = Math.max(2, Math.min(720, Math.ceil(Math.abs(sweep) / Math.max(step, 0.01))));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (sweep * i) / n;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

// ---------------------------------------------------------------- SVG

const UNIT_MM = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6, px: 25.4 / 96, '': 25.4 / 96 };
function lengthMm(v) {
  const m = /^\s*([-+]?[\d.]+(?:e[-+]?\d+)?)\s*(mm|cm|in|pt|pc|px)?\s*$/i.exec(String(v ?? ''));
  if (!m) return null;
  return parseFloat(m[1]) * UNIT_MM[(m[2] || '').toLowerCase()];
}

const I = [1, 0, 0, 1, 0, 0];
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export function parseTransform(s) {
  let m = I;
  if (!s) return m;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let t;
  while ((t = re.exec(s))) {
    const v = t[2].split(/[\s,]+/).filter(Boolean).map(Number);
    let k = I;
    if (t[1] === 'matrix' && v.length >= 6) k = v.slice(0, 6);
    else if (t[1] === 'translate') k = [1, 0, 0, 1, v[0] || 0, v[1] || 0];
    else if (t[1] === 'scale') k = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
    else if (t[1] === 'rotate') {
      const a = ((v[0] || 0) * Math.PI) / 180;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      k = [c, sn, -sn, c, 0, 0];
      if (v.length >= 3) k = mul(mul([1, 0, 0, 1, v[1], v[2]], k), [1, 0, 0, 1, -v[1], -v[2]]);
    } else if (t[1] === 'skewX') k = [1, 0, Math.tan(((v[0] || 0) * Math.PI) / 180), 1, 0, 0];
    else if (t[1] === 'skewY') k = [1, Math.tan(((v[0] || 0) * Math.PI) / 180), 0, 1, 0, 0];
    m = mul(m, k);
  }
  return m;
}

function attrs(s) {
  const out = {};
  const re = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(s))) out[m[1]] = m[2] ?? m[3];
  if (out.style)
    for (const part of out.style.split(';')) {
      const i = part.indexOf(':');
      if (i > 0) {
        const k = part.slice(0, i).trim();
        if (!(k in out) || k === 'display' || k === 'stroke' || k === 'fill') out[k] = part.slice(i + 1).trim();
      }
    }
  return out;
}

const NAMED = { black: '#000000', white: '#ffffff', red: '#ff0000', blue: '#0000ff', green: '#008000', lime: '#00ff00', yellow: '#ffff00', orange: '#ffa500', purple: '#800080', gray: '#808080', grey: '#808080', magenta: '#ff00ff', cyan: '#00ffff', brown: '#a52a2a', navy: '#000080' };
function normColor(c) {
  if (!c || c === 'none' || c === 'transparent' || c.startsWith('url(')) return null;
  c = c.trim().toLowerCase();
  if (NAMED[c]) return NAMED[c];
  let m = /^#([0-9a-f]{3})$/.exec(c);
  if (m) return '#' + m[1].split('').map((h) => h + h).join('');
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  m = /^rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(c);
  if (m) return '#' + [m[1], m[2], m[3]].map((v) => Math.min(255, +v).toString(16).padStart(2, '0')).join('');
  return '#000000';
}

/** Gjør en SVG-path (d) om til polylinjer i brukerenheter. tol = toleranse i samme enheter. */
export function pathToPolylines(d, tol = 0.1) {
  const toks = String(d).match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) || [];
  const out = [];
  let pl = null;
  let i = 0;
  let cmd = '';
  let x = 0, y = 0, sx = 0, sy = 0;
  let lcx = null, lcy = null, lqx = null, lqy = null; // siste kontrollpunkt for S og T
  const num = () => parseFloat(toks[i++]);
  const isNum = () => i < toks.length && !/^[a-zA-Z]$/.test(toks[i]);
  const start = (px, py) => {
    if (pl && pl.length > 1) out.push(pl);
    pl = [[px, py]];
  };
  const line = (px, py) => {
    if (!pl) pl = [[x, y]];
    pl.push([px, py]);
  };
  const bez = (p0, p1, p2, p3) => {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
    const n = Math.max(2, Math.min(200, Math.ceil(Math.sqrt(len / tol) * 1.5)));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const u = 1 - t;
      line(u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]);
    }
  };
  while (i < toks.length) {
    if (/^[a-zA-Z]$/.test(toks[i])) cmd = toks[i++];
    else if (!cmd) {
      i++;
      continue;
    }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    if (C === 'Z') {
      if (pl) {
        pl.push([sx, sy]);
        out.push(pl);
        pl = null;
      }
      x = sx;
      y = sy;
      lcx = lcy = lqx = lqy = null;
      cmd = '';
      continue;
    }
    if (!isNum()) {
      cmd = '';
      continue;
    }
    if (C === 'M') {
      x = ox + num();
      y = oy + num();
      sx = x;
      sy = y;
      start(x, y);
      cmd = rel ? 'l' : 'L';
      lcx = lcy = lqx = lqy = null;
      continue;
    }
    if (C === 'L') {
      x = ox + num();
      y = oy + num();
      line(x, y);
      lcx = lcy = lqx = lqy = null;
    } else if (C === 'H') {
      x = ox + num();
      line(x, y);
      lcx = lcy = lqx = lqy = null;
    } else if (C === 'V') {
      y = oy + num();
      line(x, y);
      lcx = lcy = lqx = lqy = null;
    } else if (C === 'C' || C === 'S') {
      let c1x, c1y;
      if (C === 'C') {
        c1x = ox + num();
        c1y = oy + num();
      } else {
        c1x = lcx === null ? x : 2 * x - lcx;
        c1y = lcy === null ? y : 2 * y - lcy;
      }
      const c2x = ox + num();
      const c2y = oy + num();
      const ex = ox + num();
      const ey = oy + num();
      bez([x, y], [c1x, c1y], [c2x, c2y], [ex, ey]);
      lcx = c2x;
      lcy = c2y;
      lqx = lqy = null;
      x = ex;
      y = ey;
    } else if (C === 'Q' || C === 'T') {
      let qx, qy;
      if (C === 'Q') {
        qx = ox + num();
        qy = oy + num();
      } else {
        qx = lqx === null ? x : 2 * x - lqx;
        qy = lqy === null ? y : 2 * y - lqy;
      }
      const ex = ox + num();
      const ey = oy + num();
      bez([x, y], [x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y)], [ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey)], [ex, ey]);
      lqx = qx;
      lqy = qy;
      lcx = lcy = null;
      x = ex;
      y = ey;
    } else if (C === 'A') {
      let rx = Math.abs(num());
      let ry = Math.abs(num());
      const phi = (num() * Math.PI) / 180;
      const fa = num() ? 1 : 0;
      const fs = num() ? 1 : 0;
      const ex = ox + num();
      const ey = oy + num();
      if (!rx || !ry) line(ex, ey);
      else {
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        const dx = (x - ex) / 2;
        const dy = (y - ey) / 2;
        const x1 = cp * dx + sp * dy;
        const y1 = -sp * dx + cp * dy;
        const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
        if (lam > 1) {
          rx *= Math.sqrt(lam);
          ry *= Math.sqrt(lam);
        }
        const sign = fa === fs ? -1 : 1;
        const num2 = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
        const co = sign * Math.sqrt(Math.max(0, num2 / (rx * rx * y1 * y1 + ry * ry * x1 * x1)));
        const cxp = (co * rx * y1) / ry;
        const cyp = (-co * ry * x1) / rx;
        const cx = cp * cxp - sp * cyp + (x + ex) / 2;
        const cy = sp * cxp + cp * cyp + (y + ey) / 2;
        const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
        const t1 = ang(1, 0, (x1 - cxp) / rx, (y1 - cyp) / ry);
        let dt = ang((x1 - cxp) / rx, (y1 - cyp) / ry, (-x1 - cxp) / rx, (-y1 - cyp) / ry);
        if (!fs && dt > 0) dt -= Math.PI * 2;
        if (fs && dt < 0) dt += Math.PI * 2;
        const n = Math.max(2, Math.min(360, Math.ceil((Math.abs(dt) * Math.max(rx, ry)) / Math.max(tol * 4, 1e-3))));
        for (let k = 1; k <= n; k++) {
          const t = t1 + (dt * k) / n;
          line(cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp, cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp);
        }
      }
      x = ex;
      y = ey;
      lcx = lcy = lqx = lqy = null;
    } else {
      i++;
    }
  }
  if (pl && pl.length > 1) out.push(pl);
  return out;
}

const SKIP_TAGS = new Set(['defs', 'clippath', 'mask', 'symbol', 'pattern', 'marker', 'metadata', 'title', 'desc', 'style', 'script', 'lineargradient', 'radialgradient', 'filter', 'sodipodi:namedview', 'text', 'foreignobject']);

export function parseSVG(text) {
  const src = String(text || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '').replace(/<![^>]*>/g, '').replace(/<\?[\s\S]*?\?>/g, '');
  const notes = [];
  const layers = new Map(); // navn -> lag
  const layerOf = (name, color) => {
    let l = layers.get(name);
    if (!l) layers.set(name, (l = { name, color: color || DEFAULT_COLORS[layers.size % DEFAULT_COLORS.length], polylines: [] }));
    return l;
  };
  const stack = [];
  let skip = 0;
  let root = null;
  let hasInkLayers = false;
  let uses = 0;
  let texts = 0;
  const re = /<(\/?)([a-zA-Z][\w:.-]*)([^>]*?)(\/?)>/g;
  let m;
  while ((m = re.exec(src))) {
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const selfClose = m[4] === '/' || /\/\s*$/.test(m[3]);
    if (closing) {
      if (skip) {
        if (SKIP_TAGS.has(tag)) skip--;
        continue;
      }
      if (tag === 'g' || tag === 'svg' || tag === 'a') stack.pop();
      continue;
    }
    if (skip) {
      if (SKIP_TAGS.has(tag) && !selfClose) skip++;
      continue;
    }
    if (SKIP_TAGS.has(tag)) {
      if (tag === 'text') texts++;
      if (!selfClose) skip++;
      continue;
    }
    const a = attrs(m[3]);
    const parent = stack[stack.length - 1] || { m: I, layer: null, stroke: null, fill: null, hidden: false };
    let mtx = mul(parent.m, parseTransform(a.transform));
    const hidden = parent.hidden || a.display === 'none' || a.visibility === 'hidden';
    const stroke = a.stroke !== undefined ? normColor(a.stroke) : parent.stroke;
    const fill = a.fill !== undefined ? normColor(a.fill) : parent.fill;
    if (tag === 'svg') {
      if (!root) {
        // Rotelementet: brukerenheter -> mm
        const vb = (a.viewBox || a.viewbox || '').split(/[\s,]+/).map(Number);
        const wMm = lengthMm(a.width);
        const hMm = lengthMm(a.height);
        let sx = 25.4 / 96;
        let sy = sx;
        let tx = 0;
        let ty = 0;
        if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
          sx = wMm ? wMm / vb[2] : hMm ? hMm / vb[3] : 25.4 / 96;
          sy = hMm ? hMm / vb[3] : sx;
          tx = -vb[0] * sx;
          ty = -vb[1] * sy;
        }
        root = [sx, 0, 0, sy, tx, ty];
        mtx = mul(root, parseTransform(a.transform));
      }
      if (!selfClose) stack.push({ m: mtx, layer: parent.layer, stroke, fill, hidden });
      continue;
    }
    if (tag === 'g' || tag === 'a') {
      let layer = parent.layer;
      if (a['inkscape:groupmode'] === 'layer') {
        hasInkLayers = true;
        layer = a['inkscape:label'] || a.id || `Lag ${layers.size + 1}`;
      }
      if (!selfClose) stack.push({ m: mtx, layer, stroke, fill, hidden });
      continue;
    }
    if (tag === 'use') {
      uses++;
      continue;
    }
    if (hidden) continue;
    let pls = [];
    const n = (k, d = 0) => (a[k] === undefined ? d : parseFloat(a[k]) || 0);
    if (tag === 'path') pls = pathToPolylines(a.d || '', 0.05 / Math.max(1e-6, Math.abs(mtx[0]) + Math.abs(mtx[1])));
    else if (tag === 'line') pls = [[[n('x1'), n('y1')], [n('x2'), n('y2')]]];
    else if (tag === 'polyline' || tag === 'polygon') {
      const v = (a.points || '').split(/[\s,]+/).filter(Boolean).map(Number);
      const pts = [];
      for (let k = 0; k + 1 < v.length; k += 2) pts.push([v[k], v[k + 1]]);
      if (tag === 'polygon' && pts.length > 2) pts.push(pts[0]);
      pls = [pts];
    } else if (tag === 'rect') {
      const x = n('x');
      const y = n('y');
      const w = n('width');
      const h = n('height');
      if (w > 0 && h > 0) pls = [[[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]];
    } else if (tag === 'circle' || tag === 'ellipse') {
      const cx = n('cx');
      const cy = n('cy');
      const rx = tag === 'circle' ? n('r') : n('rx');
      const ry = tag === 'circle' ? n('r') : n('ry');
      if (rx > 0 && ry > 0) {
        const k = Math.max(24, Math.min(360, Math.ceil(Math.max(rx, ry) * Math.abs(mtx[0]) * 4)));
        const pts = [];
        for (let j = 0; j <= k; j++) pts.push([cx + rx * Math.cos((j / k) * Math.PI * 2), cy + ry * Math.sin((j / k) * Math.PI * 2)]);
        pls = [pts];
      }
    } else continue;
    const color = stroke || fill || '#000000';
    const lname = hasInkLayers && parent.layer ? parent.layer : parent.layer || `Farge ${color}`;
    const layer = layerOf(lname, color);
    for (const pl of pls) addPl(layer, pl.map(([x, y]) => apply(mtx, x, y)));
  }
  if (uses) notes.push(`${uses} kloner (<use>) ble hoppet over. Gjør dem om til vanlige objekter i Inkscape (Rediger → Klone → Løsne klone).`);
  if (texts) notes.push(`${texts} tekster ble hoppet over. Gjør tekst om til baner i Inkscape (Bane → Objekt til bane).`);
  return { layers: [...layers.values()], notes };
}

// ---------------------------------------------------------------- DXF

const ACI = { 1: '#ff0000', 2: '#c8a800', 3: '#00a000', 4: '#00a0a0', 5: '#0000ff', 6: '#c000c0', 7: '#111111', 8: '#808080', 9: '#c0c0c0' };

function bspline(ctrl, knots, degree, samples) {
  const n = ctrl.length - 1;
  const p = degree;
  if (knots.length !== n + p + 2) {
    // Uniform, klemt knutevektor
    knots = [];
    for (let i = 0; i <= n + p + 1; i++) knots.push(i <= p ? 0 : i > n ? n - p + 1 : i - p);
  }
  const lo = knots[p];
  const hi = knots[n + 1];
  const out = [];
  for (let s = 0; s <= samples; s++) {
    const t = Math.min(hi - 1e-9, lo + ((hi - lo) * s) / samples);
    let k = p;
    while (k < n && !(t >= knots[k] && t < knots[k + 1])) k++;
    const d = [];
    for (let j = 0; j <= p; j++) d.push(ctrl[Math.max(0, Math.min(n, j + k - p))].slice());
    for (let r = 1; r <= p; r++)
      for (let j = p; j >= r; j--) {
        const i = j + k - p;
        const den = knots[i + p - r + 1] - knots[i];
        const al = den ? (t - knots[i]) / den : 0;
        d[j] = [(1 - al) * d[j - 1][0] + al * d[j][0], (1 - al) * d[j - 1][1] + al * d[j][1]];
      }
    out.push(d[p]);
  }
  return out;
}

function bulgeSegment(a, b, bulge) {
  if (!bulge) return [b];
  const th = 4 * Math.atan(bulge);
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (d < 1e-9) return [b];
  const r = d / (2 * Math.sin(th / 2));
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const h = r * Math.cos(th / 2);
  const ux = -(b[1] - a[1]) / d;
  const uy = (b[0] - a[0]) / d;
  const cx = mx + ux * h;
  const cy = my + uy * h;
  const a0 = Math.atan2(a[1] - cy, a[0] - cx);
  const a1 = Math.atan2(b[1] - cy, b[0] - cx);
  return arcPoints(cx, cy, Math.abs(r), a0, a1, bulge > 0).slice(1);
}

export function parseDXF(text) {
  const lines = String(text || '').split(/\r?\n/);
  const pairs = [];
  for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([parseInt(lines[i].trim(), 10), lines[i + 1].trim()]);
  let unit = 1;
  for (let i = 0; i < pairs.length - 1; i++)
    if (pairs[i][0] === 9 && pairs[i][1] === '$INSUNITS') {
      unit = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 }[parseInt(pairs[i + 1][1], 10)] ?? 1;
      break;
    }
  // Lagfarger fra LAYER-tabellen
  const tableColor = new Map();
  for (let k = 0; k < pairs.length; k++)
    if (pairs[k][0] === 0 && pairs[k][1] === 'LAYER') {
      let nm = null;
      let col = null;
      for (let j = k + 1; j < pairs.length && pairs[j][0] !== 0; j++) {
        if (pairs[j][0] === 2) nm = pairs[j][1];
        else if (pairs[j][0] === 62) col = Math.abs(parseInt(pairs[j][1], 10));
      }
      if (nm && col) tableColor.set(nm, col);
    }
  // Finn ENTITIES-seksjonen
  let i = pairs.findIndex((p, k) => p[0] === 2 && p[1] === 'ENTITIES' && pairs[k - 1]?.[1] === 'SECTION');
  if (i < 0) throw new Error('DXF-filen mangler ENTITIES.');
  i++;
  const layers = new Map();
  const notes = [];
  let inserts = 0;
  let texts = 0;
  const layerOf = (name, aci) => {
    const key = name || '0';
    let l = layers.get(key);
    if (!l) layers.set(key, (l = { name: key, color: ACI[aci] || ACI[tableColor.get(key)] || DEFAULT_COLORS[layers.size % DEFAULT_COLORS.length], polylines: [] }));
    return l;
  };
  // Grupper entitetene
  const ents = [];
  let cur = null;
  for (; i < pairs.length; i++) {
    const [c, v] = pairs[i];
    if (c === 0) {
      if (v === 'ENDSEC') break;
      cur = { type: v, g: [] };
      ents.push(cur);
    } else if (cur) cur.g.push([c, v]);
  }
  const val = (e, code, d = 0) => {
    const p = e.g.find((q) => q[0] === code);
    return p ? parseFloat(p[1]) : d;
  };
  const str = (e, code) => e.g.find((q) => q[0] === code)?.[1];
  for (let k = 0; k < ents.length; k++) {
    const e = ents[k];
    const L = () => layerOf(str(e, 8), val(e, 62, 0));
    if (e.type === 'LINE') addPl(L(), [[val(e, 10), val(e, 20)], [val(e, 11), val(e, 21)]]);
    else if (e.type === 'LWPOLYLINE') {
      const closed = (val(e, 70) & 1) === 1;
      const v = [];
      for (const [c, s] of e.g) {
        if (c === 10) v.push({ x: parseFloat(s), y: 0, b: 0 });
        else if (c === 20 && v.length) v[v.length - 1].y = parseFloat(s);
        else if (c === 42 && v.length) v[v.length - 1].b = parseFloat(s);
      }
      if (v.length < 2) continue;
      const pts = [[v[0].x, v[0].y]];
      const n = closed ? v.length : v.length - 1;
      for (let j = 0; j < n; j++) {
        const a = v[j];
        const b = v[(j + 1) % v.length];
        pts.push(...bulgeSegment([a.x, a.y], [b.x, b.y], a.b));
      }
      addPl(L(), pts);
    } else if (e.type === 'POLYLINE') {
      const closed = (val(e, 70) & 1) === 1;
      const layer = L();
      const v = [];
      while (ents[k + 1] && ents[k + 1].type === 'VERTEX') {
        k++;
        v.push({ x: val(ents[k], 10), y: val(ents[k], 20), b: val(ents[k], 42) });
      }
      if (ents[k + 1]?.type === 'SEQEND') k++;
      if (v.length < 2) continue;
      const pts = [[v[0].x, v[0].y]];
      const n = closed ? v.length : v.length - 1;
      for (let j = 0; j < n; j++) pts.push(...bulgeSegment([v[j].x, v[j].y], [v[(j + 1) % v.length].x, v[(j + 1) % v.length].y], v[j].b));
      addPl(layer, pts);
    } else if (e.type === 'CIRCLE') {
      addPl(L(), arcPoints(val(e, 10), val(e, 20), val(e, 40), 0, Math.PI * 2 - 1e-9, true));
      const pl = L().polylines[L().polylines.length - 1];
      if (pl) pl.push(pl[0]);
    } else if (e.type === 'ARC') {
      addPl(L(), arcPoints(val(e, 10), val(e, 20), val(e, 40), (val(e, 50) * Math.PI) / 180, (val(e, 51) * Math.PI) / 180, true));
    } else if (e.type === 'ELLIPSE') {
      const cx = val(e, 10);
      const cy = val(e, 20);
      const mx = val(e, 11);
      const my = val(e, 21);
      const ratio = val(e, 40, 1);
      const t0 = val(e, 41, 0);
      let t1 = val(e, 42, Math.PI * 2);
      if (t1 <= t0) t1 += Math.PI * 2;
      const a = Math.hypot(mx, my);
      const rot = Math.atan2(my, mx);
      const n = 96;
      const pts = [];
      for (let j = 0; j <= n; j++) {
        const t = t0 + ((t1 - t0) * j) / n;
        const x = a * Math.cos(t);
        const y = a * ratio * Math.sin(t);
        pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
      }
      addPl(L(), pts);
    } else if (e.type === 'SPLINE') {
      const deg = val(e, 71, 3);
      const knots = e.g.filter((q) => q[0] === 40).map((q) => parseFloat(q[1]));
      const ctrl = [];
      const fit = [];
      for (const [c, s] of e.g) {
        if (c === 10) ctrl.push([parseFloat(s), 0]);
        else if (c === 20 && ctrl.length) ctrl[ctrl.length - 1][1] = parseFloat(s);
        else if (c === 11) fit.push([parseFloat(s), 0]);
        else if (c === 21 && fit.length) fit[fit.length - 1][1] = parseFloat(s);
      }
      if (ctrl.length > deg) addPl(L(), bspline(ctrl, knots, deg, Math.min(400, ctrl.length * 12)));
      else if (fit.length > 1) addPl(L(), fit);
    } else if (e.type === 'INSERT') inserts++;
    else if (e.type === 'TEXT' || e.type === 'MTEXT') texts++;
  }
  if (inserts) notes.push(`${inserts} blokker (INSERT) ble hoppet over. Løs dem opp («explode») i CAD-programmet først.`);
  if (texts) notes.push(`${texts} tekster ble hoppet over. Gjør tekst om til linjer i CAD-programmet først.`);
  // y opp i DXF -> y ned; enhet -> mm
  const out = [...layers.values()];
  for (const l of out) l.polylines = l.polylines.map((pl) => pl.map(([x, y]) => [x * unit, -y * unit]));
  return { layers: out, notes };
}

// ---------------------------------------------------------------- G-code

export function parseGcode(text) {
  const src = String(text || '');
  const hasE = /^[^;(\n]*\bG[01]\b[^;(\n]*\bE[-+]?[\d.]/im.test(src);
  const lines = src.split(/\r?\n/);
  let x = 0, y = 0, z = 0, e = 0;
  let abs = true;
  let absE = true;
  let unit = 1;
  let motion = 0;
  let laserOn = false;
  const zVals = new Set();
  const moves = []; // {x0,y0,x1,y1,z,mode,on,eUp,pts}
  for (let raw of lines) {
    const ln = raw.replace(/\(.*?\)/g, '').replace(/;.*$/, '').trim().toUpperCase();
    if (!ln) continue;
    const words = ln.match(/[A-Z][-+]?[\d.]+/g) || [];
    const w = {};
    const gs = [];
    const ms = [];
    for (const t of words) {
      const k = t[0];
      const v = parseFloat(t.slice(1));
      if (k === 'G') gs.push(v);
      else if (k === 'M') ms.push(v);
      else w[k] = v;
    }
    for (const g of gs) {
      if (g === 90) abs = true;
      else if (g === 91) abs = false;
      else if (g === 20) unit = 25.4;
      else if (g === 21) unit = 1;
      else if (g === 0 || g === 1 || g === 2 || g === 3) motion = g;
      else if (g === 92) {
        if (w.E !== undefined) e = w.E;
      }
    }
    for (const mm of ms) {
      if (mm === 3 || mm === 4) laserOn = w.S === undefined ? true : w.S > 0;
      else if (mm === 5) laserOn = false;
      else if (mm === 82) absE = true;
      else if (mm === 83) absE = false;
    }
    if (gs.includes(92)) continue;
    if (w.X === undefined && w.Y === undefined && w.Z === undefined) {
      if (w.E !== undefined) e = absE ? w.E : e + w.E;
      continue;
    }
    const nx = w.X === undefined ? x : abs ? w.X * unit : x + w.X * unit;
    const ny = w.Y === undefined ? y : abs ? w.Y * unit : y + w.Y * unit;
    const nz = w.Z === undefined ? z : abs ? w.Z * unit : z + w.Z * unit;
    let eUp = false;
    if (w.E !== undefined) {
      const ne = absE ? w.E : e + w.E;
      eUp = ne > e + 1e-9;
      e = ne;
    }
    let pts = [[nx, ny]];
    if ((motion === 2 || motion === 3) && (nx !== x || ny !== y || w.I !== undefined || w.J !== undefined)) {
      let cx, cy;
      if (w.R !== undefined) {
        const r = w.R * unit;
        const dx = nx - x;
        const dy = ny - y;
        const d = Math.hypot(dx, dy);
        const h = Math.sqrt(Math.max(0, r * r - (d * d) / 4));
        const s = (motion === 2) === r > 0 ? 1 : -1;
        cx = (x + nx) / 2 - (s * h * dy) / d;
        cy = (y + ny) / 2 + (s * h * dx) / d;
      } else {
        cx = x + (w.I || 0) * unit;
        cy = y + (w.J || 0) * unit;
      }
      const r = Math.hypot(x - cx, y - cy);
      let a0 = Math.atan2(y - cy, x - cx);
      let a1 = Math.atan2(ny - cy, nx - cx);
      if (Math.abs(nx - x) < 1e-9 && Math.abs(ny - y) < 1e-9) a1 = a0 + (motion === 3 ? 1 : -1) * (Math.PI * 2 - 1e-9);
      pts = arcPoints(cx, cy, r, a0, a1, motion === 3).slice(1);
    }
    if (nx !== x || ny !== y) zVals.add(Math.round(nz * 1000) / 1000);
    moves.push({ x0: x, y0: y, z: nz, zFrom: z, mode: motion, on: laserOn, eUp, pts });
    x = nx;
    y = ny;
    z = nz;
  }
  const zs = [...zVals].sort((a, b) => a - b);
  const zUsed = zs.length > 1 || moves.some((m) => m.z !== 0);
  const anyLaser = moves.some((m) => m.on);
  const zMin = zs[0] ?? 0;
  const zMax = zs[zs.length - 1] ?? 0;
  const zCut = zMin < 0 ? 0 : (zMin + zMax) / 2;
  let how;
  const isCut = (m) => {
    if (m.mode === 0) return false;
    if (hasE) return m.eUp;
    if (zUsed && zMax - zMin > 0.05) return m.z < zCut - 1e-6 || (zMin < 0 && m.z <= 0 && m.z < zMax);
    if (anyLaser) return m.on;
    return true;
  };
  how = hasE ? '3D-printer (strekene der plasten legges)' : zUsed && zMax - zMin > 0.05 ? (zMin < 0 ? 'fres (bevegelser under overflaten)' : 'plotter med Z-løft') : anyLaser ? 'laser eller plotter med M3/M5' : 'alle G1/G2/G3-bevegelser';
  const cuts = { name: 'Bane', color: '#111111', polylines: [], z: [] };
  const travel = { name: 'Flytting (uten å tegne)', color: '#9aa4b2', polylines: [], z: [], travel: true };
  let pl = null;
  let plZ = 0;
  let last = null;
  const flush = () => {
    if (pl && pl.length > 1) addPl(cuts, pl, plZ);
    pl = null;
  };
  for (const m of moves) {
    if (isCut(m)) {
      if (!pl || !last || Math.abs(last[0] - m.x0) > 1e-6 || Math.abs(last[1] - m.y0) > 1e-6 || Math.abs(plZ - m.z) > 1e-6) {
        flush();
        pl = [[m.x0, m.y0]];
        plZ = m.z;
      }
      pl.push(...m.pts);
      last = m.pts[m.pts.length - 1];
    } else {
      flush();
      if (m.pts.length && (m.pts[m.pts.length - 1][0] !== m.x0 || m.pts[m.pts.length - 1][1] !== m.y0)) addPl(travel, [[m.x0, m.y0], ...m.pts], m.z);
      last = m.pts[m.pts.length - 1];
    }
  }
  flush();
  // y opp i G-code
  for (const l of [cuts, travel]) l.polylines = l.polylines.map((p) => p.map(([px, py]) => [px, -py]));
  const zLevels = [...new Set(cuts.z.map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => (hasE ? a - b : b - a));
  return { layers: [cuts, travel], notes: [`Tolket som ${how}.`], gcode: { printer: hasE, zLevels } };
}

// ---------------------------------------------------------------- HPGL

export function parseHPGL(text) {
  const cmds = String(text || '').replace(/\r?\n/g, ';').split(';').map((s) => s.trim()).filter(Boolean);
  const layers = new Map();
  let pen = 1;
  let down = false;
  let abs = true;
  let x = 0, y = 0;
  let pl = null;
  const layer = () => {
    let l = layers.get(pen);
    if (!l) layers.set(pen, (l = { name: `Penn ${pen}`, color: DEFAULT_COLORS[(pen - 1 + DEFAULT_COLORS.length) % DEFAULT_COLORS.length], polylines: [] }));
    return l;
  };
  const flush = () => {
    if (pl && pl.length > 1) addPl(layer(), pl);
    pl = null;
  };
  for (const c of cmds) {
    const op = c.slice(0, 2).toUpperCase();
    const nums = (c.slice(2).match(/[-+]?[\d.]+/g) || []).map(Number);
    if (op === 'SP') {
      flush();
      pen = nums[0] || 1;
      continue;
    }
    if (op === 'PA') abs = true;
    if (op === 'PR') abs = false;
    if (op === 'PU') {
      flush();
      down = false;
    }
    if (op === 'PD') down = true;
    if (['PU', 'PD', 'PA', 'PR'].includes(op))
      for (let k = 0; k + 1 < nums.length; k += 2) {
        const nx = abs ? nums[k] : x + nums[k];
        const ny = abs ? nums[k + 1] : y + nums[k + 1];
        if (down) {
          if (!pl) pl = [[x, y]];
          pl.push([nx, ny]);
        }
        x = nx;
        y = ny;
      }
    if (op === 'CI' && nums[0] > 0) {
      flush();
      const pts = arcPoints(x, y, nums[0], 0, Math.PI * 2 - 1e-9, true, 2);
      pts.push(pts[0]);
      addPl(layer(), pts);
    }
  }
  flush();
  const out = [...layers.values()];
  for (const l of out) l.polylines = l.polylines.map((p) => p.map(([px, py]) => [px / 40, -py / 40]));
  return { layers: out, notes: [] };
}

// ---------------------------------------------------------------- broderi

const bit = (b, p) => (b >> p) & 1;

/** Leser DST til en liste av {x,y,cmd} i 0,1 mm (y ned). */
export function readDST(bytes) {
  const out = [];
  let x = 0;
  let y = 0;
  for (let i = 512; i + 2 < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const dx = 81 * (bit(b2, 2) - bit(b2, 3)) + 27 * (bit(b1, 2) - bit(b1, 3)) + 9 * (bit(b0, 2) - bit(b0, 3)) + 3 * (bit(b1, 0) - bit(b1, 1)) + (bit(b0, 0) - bit(b0, 1));
    const dy = 81 * (bit(b2, 5) - bit(b2, 4)) + 27 * (bit(b1, 5) - bit(b1, 4)) + 9 * (bit(b0, 5) - bit(b0, 4)) + 3 * (bit(b1, 7) - bit(b1, 6)) + (bit(b0, 7) - bit(b0, 6));
    if ((b2 & 0xf3) === 0xf3) break;
    x += dx;
    y -= dy;
    if ((b2 & 0xc3) === 0xc3) out.push({ x, y, cmd: 'color' });
    else if ((b2 & 0x83) === 0x83) out.push({ x, y, cmd: 'jump' });
    else out.push({ x, y, cmd: 'stitch' });
  }
  return { stitches: out, colors: [] };
}

const s8 = (b) => (b > 127 ? b - 256 : b);

export function readEXP(bytes) {
  const out = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < bytes.length; ) {
    if (bytes[i] !== 0x80) {
      x += s8(bytes[i]);
      y -= s8(bytes[i + 1]);
      out.push({ x, y, cmd: 'stitch' });
      i += 2;
      continue;
    }
    const ctrl = bytes[i + 1];
    if (i + 3 >= bytes.length) break;
    const dx = s8(bytes[i + 2]);
    const dy = s8(bytes[i + 3]);
    i += 4;
    if (ctrl === 0x80) out.push({ x, y, cmd: 'trim' });
    else if (ctrl === 0x01) {
      out.push({ x, y, cmd: 'color' });
      if (dx || dy) {
        x += dx;
        y -= dy;
        out.push({ x, y, cmd: 'jump' });
      }
    } else if (ctrl === 0x04 || ctrl === 0x02) {
      x += dx;
      y -= dy;
      out.push({ x, y, cmd: ctrl === 0x04 ? 'jump' : 'stitch' });
    } else break;
  }
  return { stitches: out, colors: [] };
}

const PEC_RGB = [
  null, '#0e1f7c', '#0a55a3', '#008777', '#4b6baf', '#ed171f', '#d15c00', '#913697', '#e49acb', '#915fac', '#9ed67d', '#e8a900', '#feba35', '#ffff00', '#70bc1f', '#ba9800',
  '#a8a8a8', '#7d6f00', '#ffffb3', '#4f5556', '#000000', '#0b3d91', '#770176', '#293133', '#2a1301', '#f64a8a', '#b27624', '#fcbbc5', '#fe370f', '#f0f0f0', '#6a1c8a', '#a8ddc4',
  '#2584bb', '#feb343', '#fff36b', '#d0a660', '#d15400', '#66ba49', '#134a46', '#878787', '#d8ccc6', '#435607', '#fdd9de', '#f993bc', '#003822', '#b2afd4', '#686ab0', '#efe3b9',
  '#f73866', '#b54b64', '#132b1a', '#c70156', '#fe9e32', '#a8deeb', '#00673e', '#4e2990', '#2f7e20', '#ffcccc', '#ffd911', '#095ba6', '#f0f970', '#e3f35b', '#ff9900', '#fff08d', '#ffc8c8',
];

export function readPES(bytes) {
  const head = String.fromCharCode(...bytes.slice(0, 8));
  let p = 0;
  if (head.startsWith('#PES')) p = bytes[8] | (bytes[9] << 8) | (bytes[10] << 16) | (bytes[11] << 24);
  else if (head.startsWith('#PEC')) p = 8;
  else throw new Error('Ikke en PES-fil.');
  p += 3 + 16 + 15; // LA: + navn + mellomrom og FF 00
  p += 2; // bredde og høyde på ikonet
  p += 12;
  const changes = bytes[p++];
  const colors = [];
  for (let k = 0; k <= changes; k++) colors.push(PEC_RGB[bytes[p + k] % PEC_RGB.length] || '#000000');
  p += changes + 1;
  p += 0x1d0 - changes;
  p += 3 + 0x0b - 0; // lengde (3) + 31 ff f0 + 4 shorts
  const out = [];
  let x = 0;
  let y = 0;
  const s12 = (v) => {
    v &= 0xfff;
    return v > 0x7ff ? v - 0x1000 : v;
  };
  const s7 = (v) => (v > 63 ? v - 128 : v);
  while (p + 1 < bytes.length) {
    let v1 = bytes[p++];
    let v2 = bytes[p++];
    if (v1 === 0xff && v2 === 0x00) break;
    if (v1 === 0xff) break;
    if (v1 === 0xfe && v2 === 0xb0) {
      p++;
      out.push({ x, y, cmd: 'color' });
      continue;
    }
    let jump = false;
    let trim = false;
    let dx;
    let dy;
    if (v1 & 0x80) {
      if (v1 & 0x20) trim = true;
      if (v1 & 0x10) jump = true;
      dx = s12((v1 << 8) | v2);
      v2 = bytes[p++];
    } else dx = s7(v1);
    if (v2 & 0x80) {
      if (v2 & 0x20) trim = true;
      if (v2 & 0x10) jump = true;
      dy = s12((v2 << 8) | bytes[p++]);
    } else dy = s7(v2);
    x += dx;
    y += dy;
    if (trim) out.push({ x: x - dx, y: y - dy, cmd: 'trim' });
    out.push({ x, y, cmd: jump || trim ? 'jump' : 'stitch' });
  }
  return { stitches: out, colors };
}

/** Leser JEF (Janome). Fargenummer 0 betyr bare stopp, ikke ny tråd. */
export function readJEF(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = bytes.length > 0x74 ? view.getInt32(0, true) : 0;
  const count = start ? view.getInt32(0x18, true) : 0;
  if (count < 1 || start < 0x74 + count * 4 || start >= bytes.length) throw new Error('Ikke en JEF-fil.');
  const threads = Array.from({ length: count }, (_, k) => Math.abs(view.getInt32(0x74 + k * 4, true)));
  const rgb = (n) => JEF_COLORS[(n - 1) % JEF_COLORS.length];
  const colors = [rgb(threads[0] || 1)];
  const out = [];
  let x = 0;
  let y = 0;
  let k = 0;
  for (let i = start; i + 1 < bytes.length; ) {
    let cmd = 'stitch';
    if (bytes[i] === 0x80) {
      const ctrl = bytes[i + 1];
      if ((ctrl !== 0x01 && ctrl !== 0x02) || i + 3 >= bytes.length) break;
      cmd = ctrl === 0x01 ? 'color' : 'jump';
      i += 2;
    }
    const dx = s8(bytes[i]);
    const dy = s8(bytes[i + 1]);
    i += 2;
    x += dx;
    y -= dy;
    if (cmd === 'color') {
      k++;
      if (threads[k] === 0) cmd = 'trim';
      else if (threads[k]) colors.push(rgb(threads[k]));
    } else if (cmd === 'jump' && !dx && !dy) cmd = 'trim';
    out.push({ x, y, cmd });
  }
  return { stitches: out, colors };
}

/** Sting -> lag med polylinjer (mm). Hopp og kutt bryter linjen, fargebytte gir nytt lag. */
export function embroideryToLayers(pattern) {
  const layers = [];
  let k = 0;
  const newLayer = () => {
    const l = { name: `Tråd ${k + 1}`, color: pattern.colors[k] || DEFAULT_COLORS[k % DEFAULT_COLORS.length], polylines: [] };
    layers.push(l);
    k++;
    return l;
  };
  let layer = newLayer();
  let pl = null;
  let last = [0, 0];
  let stitches = 0;
  const flush = () => {
    if (pl && pl.length > 1) layer.polylines.push(pl);
    pl = null;
  };
  for (const s of pattern.stitches) {
    const p = [s.x / 10, s.y / 10];
    if (s.cmd === 'stitch') {
      if (!pl) pl = [last];
      pl.push(p);
      stitches++;
    } else if (s.cmd === 'color') {
      flush();
      layer = newLayer();
    } else flush();
    last = p;
  }
  flush();
  return { layers, notes: [`${stitches.toLocaleString('nb-NO')} sting og ${layers.length} trådfarger.`] };
}
