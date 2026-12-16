// core/clipper.js
// Ekte geometrisk linjeklipping med Cohen-Sutherland mot et rektangel (boundsMm).
// Brukes i stedet for <clipPath>, som de fleste plotter-verktøy ignorerer.

const INSIDE = 0;
const LEFT = 1;
const RIGHT = 2;
const BOTTOM = 4;
const TOP = 8;

function outCode(x, y, r) {
  let code = INSIDE;
  if (x < r.x) code |= LEFT;
  else if (x > r.x2) code |= RIGHT;
  if (y < r.y) code |= TOP;
  else if (y > r.y2) code |= BOTTOM;
  return code;
}

/**
 * Klipper ett linjestykke. Returnerer [x0, y0, x1, y1] eller null hvis helt utenfor.
 * r = { x, y, x2, y2 } (y peker nedover som i SVG).
 */
export function clipSegment(x0, y0, x1, y1, r) {
  let c0 = outCode(x0, y0, r);
  let c1 = outCode(x1, y1, r);
  for (let guard = 0; guard < 8; guard++) {
    if (!(c0 | c1)) return [x0, y0, x1, y1];
    if (c0 & c1) return null;
    const c = c0 || c1;
    let x = 0;
    let y = 0;
    if (c & BOTTOM) {
      x = x0 + ((x1 - x0) * (r.y2 - y0)) / (y1 - y0);
      y = r.y2;
    } else if (c & TOP) {
      x = x0 + ((x1 - x0) * (r.y - y0)) / (y1 - y0);
      y = r.y;
    } else if (c & RIGHT) {
      y = y0 + ((y1 - y0) * (r.x2 - x0)) / (x1 - x0);
      x = r.x2;
    } else {
      y = y0 + ((y1 - y0) * (r.x - x0)) / (x1 - x0);
      x = r.x;
    }
    if (c === c0) {
      x0 = x;
      y0 = y;
      c0 = outCode(x0, y0, r);
    } else {
      x1 = x;
      y1 = y;
      c1 = outCode(x1, y1, r);
    }
  }
  return null;
}

const EPS = 1e-9;
const samePoint = (a, b) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;

/**
 * Klipper en polylinje mot bounds. Returnerer en liste med polylinjer,
 * fordi en linje som går ut og inn igjen blir delt i flere biter.
 */
export function clipPolyline(points, bounds) {
  const r = { x: bounds.x, y: bounds.y, x2: bounds.x + bounds.w, y2: bounds.y + bounds.h };
  const out = [];
  let current = null;

  if (points.length === 1) {
    const [x, y] = points[0];
    return outCode(x, y, r) === INSIDE ? [[points[0]]] : [];
  }

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const seg = clipSegment(a[0], a[1], b[0], b[1], r);
    if (!seg) {
      if (current) {
        out.push(current);
        current = null;
      }
      continue;
    }
    const p0 = [seg[0], seg[1]];
    const p1 = [seg[2], seg[3]];
    if (current && samePoint(current[current.length - 1], p0)) {
      current.push(p1);
    } else {
      if (current) out.push(current);
      current = [p0, p1];
    }
    // Hvis segmentet ble kuttet i slutten, avsluttes polylinjen her
    if (!samePoint(p1, b)) {
      out.push(current);
      current = null;
    }
  }
  if (current) out.push(current);
  return out.filter((pl) => pl.length >= 2);
}

/** Klipper alle lag. layers: Array<{ layerIndex, color, polylines }> */
export function clipLayers(layers, bounds) {
  return layers.map((layer) => {
    const polylines = [];
    for (const pl of layer.polylines) {
      for (const piece of clipPolyline(pl, bounds)) polylines.push(piece);
    }
    return { ...layer, polylines };
  });
}
