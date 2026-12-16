// core/convex.js
// Små verktøy for konvekse polygoner: klipping mot halvplan, innrykk, tyngdepunkt, areal og
// skravering. Polygoner er lister av [x, y] uten gjentatt startpunkt. DOM-fri.

/** Beholder delen av polygonet der (p - a)·n <= 0 (n peker ut av det som beholdes). */
export function clipHalfPlane(poly, a, n) {
  const out = [];
  const side = (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % poly.length];
    const sp = side(P);
    const sq = side(Q);
    if (sp <= 0) out.push(P);
    if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) {
      const t = sp / (sp - sq);
      out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
    }
  }
  return out;
}

export function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
}

export function centroid(poly) {
  let cx = 0;
  let cy = 0;
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const f = x0 * y1 - x1 * y0;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
    a += f;
  }
  if (Math.abs(a) < 1e-12) {
    const n = poly.length || 1;
    return [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

/** Rykker et konvekst polygon d mm inn (tomt hvis det forsvinner). */
export function inset(poly, d) {
  if (d <= 0) return poly;
  const sgn = area(poly) > 0 ? 1 : -1;
  let out = poly;
  for (let i = 0; i < poly.length && out.length >= 3; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % poly.length];
    const ex = Q[0] - P[0];
    const ey = Q[1] - P[1];
    const l = Math.hypot(ex, ey) || 1;
    // Utoverrettet normal
    const n = [(sgn * ey) / l, (-sgn * ex) / l];
    out = clipHalfPlane(out, [P[0] - n[0] * d, P[1] - n[1] * d], n);
  }
  return out.length >= 3 ? out : [];
}

/** Parallelle linjer i vinkel angle med avstand spacing, klippet til et konvekst polygon. */
export function hatchConvex(poly, angle, spacing, phase = 0) {
  if (poly.length < 3) return [];
  const u = [Math.cos(angle), Math.sin(angle)];
  const v = [-u[1], u[0]];
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of poly) {
    const o = p[0] * v[0] + p[1] * v[1];
    if (o < lo) lo = o;
    if (o > hi) hi = o;
  }
  const out = [];
  for (let o = Math.ceil((lo - phase) / spacing) * spacing + phase; o <= hi; o += spacing) {
    // Skjæringer mellom linja {x·v = o} og kantene
    const hits = [];
    for (let i = 0; i < poly.length; i++) {
      const P = poly[i];
      const Q = poly[(i + 1) % poly.length];
      const a = P[0] * v[0] + P[1] * v[1] - o;
      const c = Q[0] * v[0] + Q[1] * v[1] - o;
      if ((a <= 0 && c > 0) || (a > 0 && c <= 0)) {
        const t = a / (a - c);
        hits.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
      }
    }
    if (hits.length >= 2) {
      hits.sort((A, B) => A[0] * u[0] + A[1] * u[1] - (B[0] * u[0] + B[1] * u[1]));
      out.push([hits[0], hits[hits.length - 1]]);
    }
  }
  return out;
}

export const closed = (poly) => (poly.length ? [...poly, poly[0]] : []);
