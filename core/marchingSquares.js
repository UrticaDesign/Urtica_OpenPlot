// core/marchingSquares.js
// Delt isokontur-motor: Marching Squares med lineær interpolasjon og sammenkobling av
// segmenter til lange polylinjer (lukkede konturer der det er mulig). DOM-fri.
//
// grid: { cols, rows, data: Float32Array, cellMm, x0, y0 } – verdier i cellesentre.
// Rutenettet polstres med `padValue`, slik at konturer mot kanten lukkes.

/**
 * @returns Array<Array<[x, y]>> polylinjer i mm
 */
export function isolines(grid, threshold, { padValue = -Infinity } = {}) {
  const { cols, rows, data, cellMm, x0, y0 } = grid;
  const W = cols + 2;
  const H = rows + 2;
  const pad = Number.isFinite(padValue) ? padValue : threshold - 1;
  const v = (i, j) => (i <= 0 || j <= 0 || i > cols || j > rows ? pad : data[(j - 1) * cols + (i - 1)]);
  // Posisjon i mm for et (polstret) rutenettpunkt
  const px = (i) => x0 + (i - 0.5) * cellMm;
  const py = (j) => y0 + (j - 0.5) * cellMm;

  const segs = [];
  const lerp = (a, b) => {
    const d = b - a;
    return Math.abs(d) < 1e-12 ? 0.5 : (threshold - a) / d;
  };
  for (let j = 0; j < H - 1; j++) {
    // Høyre side av en rute er venstre side av den neste, så hver verdi leses bare én gang per rad
    let nextTop = v(0, j);
    let nextBottom = v(0, j + 1);
    for (let i = 0; i < W - 1; i++) {
      const a = nextTop; // øverst venstre
      const d = nextBottom; // nederst venstre
      const b = v(i + 1, j); // øverst høyre
      const c = v(i + 1, j + 1); // nederst høyre
      nextTop = b;
      nextBottom = c;
      const idx = (a >= threshold ? 8 : 0) | (b >= threshold ? 4 : 0) | (c >= threshold ? 2 : 0) | (d >= threshold ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      const top = () => [px(i) + lerp(a, b) * cellMm, py(j)];
      const right = () => [px(i + 1), py(j) + lerp(b, c) * cellMm];
      const bottom = () => [px(i) + lerp(d, c) * cellMm, py(j + 1)];
      const left = () => [px(i), py(j) + lerp(a, d) * cellMm];
      switch (idx) {
        case 1: case 14: segs.push([left(), bottom()]); break;
        case 2: case 13: segs.push([bottom(), right()]); break;
        case 3: case 12: segs.push([left(), right()]); break;
        case 4: case 11: segs.push([top(), right()]); break;
        case 6: case 9: segs.push([top(), bottom()]); break;
        case 7: case 8: segs.push([left(), top()]); break;
        case 5: case 10: {
          // Sadelpunkt: bruk gjennomsnittet for å velge kobling
          const center = (a + b + c + d) / 4;
          if ((center >= threshold) === (idx === 5)) {
            segs.push([left(), top()]);
            segs.push([bottom(), right()]);
          } else {
            segs.push([left(), bottom()]);
            segs.push([top(), right()]);
          }
          break;
        }
        default:
      }
    }
  }
  // Nullange biter (der en hjørneverdi ligger nøyaktig på terskelen) gir ellers løse prikker
  const eps = cellMm * 1e-4;
  const real = segs.filter((sg) => Math.abs(sg[0][0] - sg[1][0]) > eps || Math.abs(sg[0][1] - sg[1][1]) > eps);
  return stitch(real, cellMm * 1e-3);
}

/** Kobler segmenter med felles endepunkter sammen til polylinjer. */
export function stitch(segs, tol = 1e-6) {
  const q = (p) => `${Math.round(p[0] / tol)},${Math.round(p[1] / tol)}`;
  const ends = new Map(); // nøkkel -> liste av [segIndex, endIndex]
  const add = (k, entry) => {
    let l = ends.get(k);
    if (!l) ends.set(k, (l = []));
    l.push(entry);
  };
  segs.forEach((s, i) => {
    add(q(s[0]), [i, 0]);
    add(q(s[1]), [i, 1]);
  });
  const used = new Uint8Array(segs.length);
  const take = (k) => {
    const l = ends.get(k);
    if (!l) return null;
    for (const e of l) if (!used[e[0]]) return e;
    return null;
  };
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line = [segs[i][0], segs[i][1]];
    // Forleng forover
    for (;;) {
      const e = take(q(line[line.length - 1]));
      if (!e) break;
      used[e[0]] = 1;
      line.push(segs[e[0]][1 - e[1]]);
    }
    // Forleng bakover
    for (;;) {
      const e = take(q(line[0]));
      if (!e) break;
      used[e[0]] = 1;
      line.unshift(segs[e[0]][1 - e[1]]);
    }
    out.push(line);
  }
  return out;
}

/** Arealet til en lukket polylinje (absoluttverdi, mm²). */
export function polygonArea(pl) {
  let a = 0;
  for (let i = 0, n = pl.length; i < n; i++) {
    const p = pl[i];
    const q = pl[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}
