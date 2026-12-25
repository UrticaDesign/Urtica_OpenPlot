// core/tube.js
// Bånd og rør med over og under: forskjøvne kantlinjer, fjerning av løkker i trange svinger,
// avrunding av knekker og geometrisk klipping der et bånd går under et annet.
// Brukes av keltiske knuter og matematiske knuter.

const rot = ([x, y]) => [-y, x];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];

/** Punktet mellom a (ute) og b (inne) der grensen går, funnet ved halvering. */
export function bisect(a, b, isInside) {
  let lo = 0, hi = 1;
  for (let k = 0; k < 14; k++) {
    const m = (lo + hi) / 2;
    if (isInside([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m])) hi = m;
    else lo = m;
  }
  return [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo];
}

/**
 * Fjerner små løkker (svalehaler) som oppstår når kanten av et bredt bånd forskyves inn i en
 * trang sving. Returnerer [{ q, i }] der i er punktnummeret på senterlinjen.
 */
export function removeLoops(pl, win = 40) {
  const out = pl.map((q, i) => ({ q, i }));
  const segX = (a, b, c, d) => {
    const r = sub(b, a), s2 = sub(d, c);
    const den = cross(r, s2);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s2) / den;
    const u = cross(sub(c, a), r) / den;
    return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9 ? add(a, mul(r, t)) : null;
  };
  // To biter kan bare krysse når de ligger nærmere hverandre enn den lengste biten er lang
  let reach = 0;
  for (let i = 0; i + 1 < pl.length; i++) reach = Math.max(reach, len(sub(pl[i + 1], pl[i])));
  reach = reach * 2 + 1e-9;
  for (let i = 0; i + 1 < out.length; i++) {
    for (let j = Math.min(out.length - 2, i + win); j >= i + 2; j--) {
      if (Math.abs(out[i].q[0] - out[j].q[0]) > reach || Math.abs(out[i].q[1] - out[j].q[1]) > reach) continue;
      const x = segX(out[i].q, out[i + 1].q, out[j].q, out[j + 1].q);
      if (x) {
        out.splice(i + 1, j - i, { q: x, i: out[i + 1].i });
        break;
      }
    }
  }
  // Små pigger der kanten snur nesten helt (rester av en løkke som ikke krysset seg selv)
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 1; i + 1 < out.length; i++) {
      const u = unit(sub(out[i].q, out[i - 1].q));
      const w = unit(sub(out[i + 1].q, out[i].q));
      if (dot(u, w) < -0.3) {
        out.splice(i, 1);
        changed = true;
        i--;
      }
    }
    if (!changed) break;
  }
  return out;
}

/**
 * Runder av skarpe knekker (der en løkke ble fjernet i en trang vending), så det indre hullet i
 * en sving blir en liten bue i stedet for en spiss. Virker på [{ q, i }].
 */
export function roundKinks(ring, d, minDeg = 30) {
  const cosMax = Math.cos((minDeg * Math.PI) / 180);
  const out = [];
  let k = 0;
  const n = ring.length;
  const at = (from, dist, dir) => {
    // Punkt en buelengde dist fra ring[from] i retning dir (±1)
    let j = from, rest = dist;
    while (true) {
      const nj = j + dir;
      if (nj < 0 || nj >= n) return { q: ring[j].q, j };
      const seg = len(sub(ring[nj].q, ring[j].q));
      if (seg >= rest) return { q: add(ring[j].q, mul(sub(ring[nj].q, ring[j].q), rest / (seg || 1))), j: nj };
      rest -= seg;
      j = nj;
    }
  };
  while (k < n) {
    if (k > 0 && k < n - 1) {
      const u = unit(sub(ring[k].q, ring[k - 1].q)), w = unit(sub(ring[k + 1].q, ring[k].q));
      if (dot(u, w) < cosMax) {
        const A = at(k, d, -1), B = at(k, d, 1);
        // Fjern punktene etter A som allerede er lagt ut
        while (out.length && out[out.length - 1].k > A.j) out.pop();
        const P = ring[k].q;
        for (let t = 0; t <= 8; t++) {
          const s = t / 8, r = 1 - s;
          out.push({ q: [r * r * A.q[0] + 2 * r * s * P[0] + s * s * B.q[0], r * r * A.q[1] + 2 * r * s * P[1] + s * s * B.q[1]], i: ring[k].i, k });
        }
        k = B.j;
        continue;
      }
    }
    out.push({ ...ring[k], k });
    k++;
  }
  return out;
}

/** Antall steder der to streker krysser hverandre (skal være 0 i en riktig tegnet knute). `at` får punktene. */
export function countCrossings(pls, { ends = false, at = null } = {}) {
  const segs = [];
  // Endestykkene hoppes over (med mindre ends er satt): der møter under-båndet over-båndets kant
  const e0 = ends ? 0 : 1, e1 = ends ? 1 : 2;
  pls.forEach((pl, pi) => { for (let i = e0; i + e1 < pl.length; i++) segs.push([pl[i], pl[i + 1], pi, i]); });
  const C = 2;
  const grid = new Map();
  const cells = (a, b) => {
    const out = [];
    for (let x = Math.floor(Math.min(a[0], b[0]) / C); x <= Math.floor(Math.max(a[0], b[0]) / C); x++)
      for (let y = Math.floor(Math.min(a[1], b[1]) / C); y <= Math.floor(Math.max(a[1], b[1]) / C); y++) out.push(x * 100003 + y);
    return out;
  };
  segs.forEach((sg, k) => { for (const c of cells(sg[0], sg[1])) { let l = grid.get(c); if (!l) grid.set(c, (l = [])); l.push(k); } });
  let n = 0;
  const done = new Set();
  for (const l of grid.values())
    for (let i = 0; i < l.length; i++)
      for (let j = i + 1; j < l.length; j++) {
        const A = segs[l[i]], B = segs[l[j]];
        if (A[2] === B[2] && Math.abs(A[3] - B[3]) <= 1) continue;
        const r = sub(A[1], A[0]), q = sub(B[1], B[0]);
        const den = cross(r, q);
        if (Math.abs(den) < 1e-12) continue;
        const ca = sub(B[0], A[0]);
        const t = cross(ca, q) / den, u = cross(ca, r) / den;
        if (t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6) {
          const key = Math.min(l[i], l[j]) * 1e7 + Math.max(l[i], l[j]);
          if (!done.has(key)) { done.add(key); n++; if (at) at.push(add(A[0], mul(r, t))); }
        }
      }
  return n;
}


/**
 * Tegner lukkede 3D-kurver ([x, y, z], z opp mot betrakteren) sett ovenfra som linjer eller rør
 * med over og under. Kryssene finnes geometrisk; der en kurve går under, klippes strekene mot
 * kanten av den som går over.
 * @param {Array<Array<[number,number,number]>>} paths lukkede kurver (første punkt gjentas ikke)
 * @param {{ width: number, lines: number, gap: number, step?: number }} o
 *   width = rørbredde i mm (0 = én linje), lines = streker i røret, gap = luft rundt kryss i mm
 */
export function tubeStrands(paths, o) {
  const lines = Math.max(1, Math.round(o.lines || 1));
  const step = o.step || Math.max(0.15, Math.min(0.6, (o.width || 2) / 6));
  // 1) Jevn punktavstand
  const P = paths.map((src) => {
    const ring = src.concat([src[0]]);
    const pts = [ring[0]];
    let carry = 0;
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let d = step - carry;
      while (d <= L) {
        const t = d / L;
        pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
        d += step;
      }
      carry = L - (d - step);
    }
    pts.push(ring[0]);
    const s = [0];
    for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const n = pts.length;
    const nrm = pts.map((_, i) => {
      const a = pts[i === 0 ? n - 2 : i - 1], c = pts[i === n - 1 ? 1 : i + 1];
      return rot(unit([c[0] - a[0], c[1] - a[1]]));
    });
    return { pts, s, total: s[n - 1], nrm, cross: [] };
  });
  // 2) Kryss mellom alle segmenter
  const C = Math.max(2, step * 6);
  const grid = new Map();
  P.forEach((Q, pi) => {
    for (let i = 0; i + 1 < Q.pts.length; i++) {
      const a = Q.pts[i], b = Q.pts[i + 1];
      for (let x = Math.floor(Math.min(a[0], b[0]) / C); x <= Math.floor(Math.max(a[0], b[0]) / C); x++)
        for (let y = Math.floor(Math.min(a[1], b[1]) / C); y <= Math.floor(Math.max(a[1], b[1]) / C); y++) {
          const k = x * 100003 + y;
          let l = grid.get(k);
          if (!l) grid.set(k, (l = []));
          l.push([pi, i]);
        }
    }
  });
  const seen = new Set();
  for (const l of grid.values())
    for (let u = 0; u < l.length; u++)
      for (let v = u + 1; v < l.length; v++) {
        const [pa, i] = l[u], [pb, j] = l[v];
        const A = P[pa], B = P[pb];
        if (pa === pb) {
          const m = A.pts.length - 1;
          const dd = Math.abs(i - j);
          if (dd <= 1 || dd >= m - 1) continue;
        }
        const key = pa < pb || (pa === pb && i < j) ? `${pa},${i},${pb},${j}` : `${pb},${j},${pa},${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const a0 = A.pts[i], a1 = A.pts[i + 1], b0 = B.pts[j], b1 = B.pts[j + 1];
        const r = [a1[0] - a0[0], a1[1] - a0[1]], q = [b1[0] - b0[0], b1[1] - b0[1]];
        const den = cross(r, q);
        if (Math.abs(den) < 1e-12) continue;
        const ca = [b0[0] - a0[0], b0[1] - a0[1]];
        const t = cross(ca, q) / den, w = cross(ca, r) / den;
        if (t < 0 || t >= 1 || w < 0 || w >= 1) continue;
        const za = a0[2] + (a1[2] - a0[2]) * t, zb = b0[2] + (b1[2] - b0[2]) * w;
        const sa = A.s[i] + (A.s[i + 1] - A.s[i]) * t, sb = B.s[j] + (B.s[j + 1] - B.s[j]) * w;
        // Sinus til kryssvinkelen: ved små vinkler er krysset langt og åpningen må nå lenger
        const sin = Math.max(0.12, Math.abs(den) / ((Math.hypot(r[0], r[1]) * Math.hypot(q[0], q[1])) || 1));
        A.cross.push({ s: sa, over: za >= zb, other: pb, os: sb, sin });
        B.cross.push({ s: sb, over: zb > za, other: pa, os: sa, sin });
      }
  // Halve avstanden til nabokryssene langs kurven (et kryss virker bare så langt)
  for (const Q of P) {
    Q.cross.sort((m, n) => m.s - n.s);
    const n = Q.cross.length;
    Q.cross.forEach((c, k) => {
      const prev = Q.cross[(k - 1 + n) % n].s, next = Q.cross[(k + 1) % n].s;
      c.halfPrev = n > 1 ? (((c.s - prev) % Q.total) + Q.total) % Q.total / 2 || Q.total / 2 : Q.total / 2;
      c.halfNext = n > 1 ? (((next - c.s) % Q.total) + Q.total) % Q.total / 2 || Q.total / 2 : Q.total / 2;
    });
  }
  const halfAt = (Q, s0) => {
    let best = null, bd = Infinity;
    for (const c of Q.cross) {
      const d = Math.min(Math.abs(c.s - s0), Q.total - Math.abs(c.s - s0));
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  };
  const piece = (Q, s0, back, fwd) => {
    const out = [];
    const m = Q.pts.length - 1;
    // Finn punktet nærmest s0
    let idx = 0;
    while (idx < m && Q.s[idx + 1] <= s0) idx++;
    for (let k = 0; k <= m; k++) {
      const j = (((idx - k) % m) + m) % m;
      const ds = (((s0 - Q.s[j]) % Q.total) + Q.total) % Q.total;
      if (ds > back) break;
      out.unshift(Q.pts[j]);
    }
    for (let k = 1; k <= m; k++) {
      const j = (idx + k) % m;
      const ds = (((Q.s[j] - s0) % Q.total) + Q.total) % Q.total;
      if (ds > fwd) break;
      out.push(Q.pts[j]);
    }
    return out;
  };
  const distToPl = (q, pl) => {
    let best = Infinity;
    for (let i = 0; i + 1 < pl.length; i++) {
      const a = pl[i], b = pl[i + 1];
      const ab = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1]) / (ab[0] * ab[0] + ab[1] * ab[1] || 1)));
      best = Math.min(best, Math.hypot(q[0] - a[0] - ab[0] * t, q[1] - a[1] - ab[1] * t));
    }
    return best;
  };

  const draw = (width) => {
    const half = lines === 1 ? 0 : width / 2;
    const air = lines === 1 ? Math.max(0.1, o.gap) / 2 : Math.max(0.08, o.gap);
    const cutR = half + air;
    const reachOf = (c) => (cutR + width / 2) * (1 + 1 / c.sin) + 1;
    const fracs = lines === 1 ? [0] : Array.from({ length: lines }, (_, i) => -0.5 + i / (lines - 1));
    const out = [];
    for (const Q of P) {
      const pieces = Q.cross.filter((c) => !c.over).map((c) => {
        const reach = reachOf(c);
        const O = P[c.other];
        const oc = halfAt(O, c.os);
        return {
          s: c.s,
          back: Math.min(reach, c.halfPrev),
          fwd: Math.min(reach, c.halfNext),
          pl: piece(O, c.os, Math.min(reach, oc ? oc.halfPrev : reach), Math.min(reach, oc ? oc.halfNext : reach)),
        };
      });
      for (const fr of fracs) {
        const raw = Q.pts.map((q, i) => [q[0] + Q.nrm[i][0] * fr * width, q[1] + Q.nrm[i][1] * fr * width]);
        let ring = fr === 0 ? raw.map((q, i) => ({ q, i })) : removeLoops(raw, 80);
        if (fr !== 0) ring = roundKinks(ring, Math.max(0.15, width * 0.18));
        const sOf = ring.map((r) => Q.s[Math.min(Q.s.length - 1, r.i)]);
        const near = (sv) => pieces.filter(({ s, back, fwd }) => {
          const ahead = (((sv - s) % Q.total) + Q.total) % Q.total;
          return ahead <= fwd || Q.total - ahead <= back;
        });
        const inside = (q, sv) => near(sv).some(({ pl }) => pl.length >= 2 && distToPl(q, pl) < cutR);
        const flags = ring.map((r, i) => inside(r.q, sOf[i]));
        const runs = [];
        let cur = [];
        for (let i = 0; i < ring.length; i++) {
          if (flags[i]) {
            if (cur.length) {
              cur.push(bisect(ring[i - 1].q, ring[i].q, (q) => inside(q, sOf[i])));
              if (cur.length >= 2) runs.push(cur);
              cur = [];
            }
            continue;
          }
          if (!cur.length && i > 0 && flags[i - 1]) cur.push(bisect(ring[i].q, ring[i - 1].q, (q) => inside(q, sOf[i])));
          cur.push(ring[i].q);
        }
        if (cur.length >= 2) runs.push(cur);
        if (runs.length > 1 && !flags[0] && !flags[ring.length - 1]) {
          const first = runs.shift();
          runs[runs.length - 1] = runs[runs.length - 1].concat(first.slice(1));
        }
        for (const pl of runs) if (pl.length >= 2 && !(pl.length < 4 && len(sub(pl[pl.length - 1], pl[0])) < 0.15)) out.push(pl);
      }
    }
    return out;
  };
  if (lines === 1) return draw(0);
  let width = o.width;
  let best = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = draw(width);
    const n = countCrossings(res);
    if (!best || n < best.n) best = { res, n };
    if (n === 0) break;
    width *= 0.88;
  }
  return best.res;
}
