// core/polyline.js
// Hjelpefunksjoner for polylinjer i mm: lengde, utjevning, forenkling, resampling. DOM-fri.

export function length(pl) {
  let len = 0;
  for (let i = 1; i < pl.length; i++) len += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return len;
}

export function isClosed(pl, tol = 1e-6) {
  if (pl.length < 3) return false;
  const a = pl[0];
  const b = pl[pl.length - 1];
  return Math.abs(a[0] - b[0]) < tol && Math.abs(a[1] - b[1]) < tol;
}

/** Chaikin hjørne-avskjæring. Bevarer endepunkter på åpne linjer. */
export function chaikin(pl, iterations = 1) {
  let pts = pl;
  for (let it = 0; it < iterations; it++) {
    if (pts.length < 3) return pts;
    const closed = isClosed(pts);
    const out = closed ? [] : [pts[0]];
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[i + 1];
      out.push([0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]]);
      out.push([0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]]);
    }
    if (closed) out.push(out[0].slice());
    else out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

/** Ramer-Douglas-Peucker forenkling. */
export function simplify(pl, tolerance) {
  if (pl.length < 3 || !(tolerance > 0)) return pl;
  const keep = new Uint8Array(pl.length);
  keep[0] = 1;
  keep[pl.length - 1] = 1;
  const stack = [[0, pl.length - 1]];
  const tol2 = tolerance * tolerance;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pl[a];
    const [bx, by] = pl[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let maxD = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pl[i];
      let d2;
      if (len2 === 0) d2 = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d2 = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      }
      if (d2 > maxD) {
        maxD = d2;
        idx = i;
      }
    }
    if (maxD > tol2) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return pl.filter((_, i) => keep[i]);
}

/** Resampler med jevn avstand (mm). */
export function resample(pl, spacing) {
  if (pl.length < 2 || !(spacing > 0)) return pl;
  const out = [pl[0]];
  let carry = 0;
  for (let i = 1; i < pl.length; i++) {
    const [ax, ay] = pl[i - 1];
    const [bx, by] = pl[i];
    const seg = Math.hypot(bx - ax, by - ay);
    let t = spacing - carry;
    while (t <= seg) {
      const f = t / seg;
      out.push([ax + (bx - ax) * f, ay + (by - ay) * f]);
      t += spacing;
    }
    carry = seg - (t - spacing);
  }
  const last = pl[pl.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) > spacing * 0.25) out.push(last);
  else out[out.length - 1] = last;
  return out;
}

/** Retningsvektor (normalisert) ved start eller slutt, målt over `reach` mm. */
export function endTangent(pl, atEnd, reach = 2) {
  const pts = atEnd ? pl.slice().reverse() : pl;
  const p0 = pts[0];
  let q = pts[pts.length - 1];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc >= reach) {
      q = pts[i];
      break;
    }
  }
  const dx = p0[0] - q[0];
  const dy = p0[1] - q[1];
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l]; // peker utover fra endepunktet
}

/** Legger alle elementene i `items` til i `list`. push(...items) stopper med «call stack» ved titusenvis av linjer. */
export function append(list, items) {
  for (const x of items) list.push(x);
  return list;
}
