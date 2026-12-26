// core/surface3d.js
// Tegner krumme flater i rommet som linjer: flatene legges i et dybdebilde, så linjer bak noe annet skjules, og
// hver piksel vet hvilken vei flaten vender, så den kan skyggelegges (core/light.js). DOM-fri.
//
// x går mot høyre, y nedover og z mot den som ser. En flate er en funksjon point(u, v) → [x, y, z] for u og v fra 0 til 1.

import { isolines } from './marchingSquares.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Dreier om x-, y- og z-aksen (radianer), i den rekkefølgen. */
export function turner(ax = 0, ay = 0, az = 0) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  return ([x, y, z]) => {
    const [y1, z1] = [y * cx - z * sx, y * sx + z * cx];
    const [x2, z2] = [x * cy + z1 * sy, -x * sy + z1 * cy];
    return [x2 * cz - y1 * sz, x2 * sz + y1 * cz, z2];
  };
}

/**
 * @param {Array<{point, nu, nv, id?: (u, v) => number, inside?: boolean, wrap?: boolean, wrapU?: boolean, flip?: boolean}>} surfaces
 *   inside: flaten har en bakside som kan vises. wrap og wrapU: flaten går rundt i v og u. flip: nettet vender motsatt vei
 * @param {object} o  px: høyden på dybdebildet i piksler
 */
export function makeScene(surfaces, { px = 600 } = {}) {
  let [x0, y0, x1, y1, z0, z1] = [Infinity, Infinity, -Infinity, -Infinity, Infinity, -Infinity];
  const nets = surfaces.map((s) => {
    const { nu, nv } = s;
    const P = new Float64Array((nu + 1) * (nv + 1) * 3);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const [x, y, z] = s.point(i / nu, j / nv);
      const k = (i * (nv + 1) + j) * 3;
      P[k] = x;
      P[k + 1] = y;
      P[k + 2] = z;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    // Retningen flaten vender, i hvert punkt i nettet
    const N = new Float32Array(P.length);
    const at = (i, j) => (i * (nv + 1) + j) * 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const [a, b] = [at(s.wrapU && i === nu ? 1 : Math.min(nu, i + 1), j), at(s.wrapU && i === 0 ? nu - 1 : Math.max(0, i - 1), j)];
      const [c, d] = [at(i, s.wrap && j === nv ? 1 : Math.min(nv, j + 1)), at(i, s.wrap && j === 0 ? nv - 1 : Math.max(0, j - 1))];
      const [ux, uy, uz, vx, vy, vz] = [P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2], P[c] - P[d], P[c + 1] - P[d + 1], P[c + 2] - P[d + 2]];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const l = (Math.hypot(...n) || 1) * (s.flip ? -1 : 1);
      N.set([n[0] / l, n[1] / l, n[2] / l], at(i, j));
    }
    return { s, P, N, nu, nv, at };
  });
  const size = Math.max(y1 - y0, x1 - x0) || 1;
  const k = px / size;
  const [W, H] = [Math.ceil((x1 - x0) * k) + 4, Math.ceil((y1 - y0) * k) + 4];
  const depth = new Float32Array(W * H).fill(-Infinity);
  const normal = new Float32Array(W * H * 3);
  const owner = new Int32Array(W * H).fill(-1); // id fra flaten, −1 = ingenting
  const back = new Uint8Array(W * H);
  const sx = (x) => (x - x0) * k + 2;
  const sy = (y) => (y - y0) * k + 2;

  for (const { s, P, N, nu, nv, at } of nets) {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const id = s.id ? s.id((i + 0.5) / nu, (j + 0.5) / nv) : 0;
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      for (const [a, b, c] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
        const [ax, ay, bx, by, cx, cy] = [sx(P[a]), sy(P[a + 1]), sx(P[b]), sy(P[b + 1]), sx(P[c]), sy(P[c + 1])];
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(area) < 1e-9) continue;
        const [lx, hx] = [Math.max(0, Math.floor(Math.min(ax, bx, cx))), Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)))];
        const [ly, hy] = [Math.max(0, Math.floor(Math.min(ay, by, cy))), Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)))];
        for (let y = ly; y <= hy; y++) for (let x = lx; x <= hx; x++) {
          const [X, Y] = [x + 0.5, y + 0.5];
          const w1 = ((X - ax) * (cy - ay) - (Y - ay) * (cx - ax)) / area;
          const w2 = ((bx - ax) * (Y - ay) - (by - ay) * (X - ax)) / area;
          if (w1 < -1e-4 || w2 < -1e-4 || w1 + w2 > 1.0001) continue;
          const w0 = 1 - w1 - w2;
          const z = w0 * P[a + 2] + w1 * P[b + 2] + w2 * P[c + 2];
          const o = y * W + x;
          if (z <= depth[o]) continue;
          depth[o] = z;
          owner[o] = id;
          const nz = w0 * N[a + 2] + w1 * N[b + 2] + w2 * N[c + 2];
          back[o] = nz < 0 && s.inside ? 1 : 0;
          const turn = back[o] ? -1 : 1;
          normal[o * 3] = turn * (w0 * N[a] + w1 * N[b] + w2 * N[c]);
          normal[o * 3 + 1] = turn * (w0 * N[a + 1] + w1 * N[b + 1] + w2 * N[c + 1]);
          normal[o * 3 + 2] = turn * nz;
        }
      }
    }
  }

  const slack = (z1 - z0 || size) * 0.012 + size * 0.004;
  /** Synes punktet, eller er det noe foran? */
  const visible = ([x, y, z], more = 1) => {
    const [i, j] = [Math.floor(sx(x)), Math.floor(sy(y))];
    if (i < 0 || j < 0 || i >= W || j >= H) return true;
    // Ved en kant kan nabopikselen være den riktige
    let low = depth[j * W + i];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [p, q] = [i + a, j + b];
      if (p >= 0 && q >= 0 && p < W && q < H) low = Math.min(low, depth[q * W + p]);
    }
    return z >= low - slack * more;
  };

  /** Deler en linje i rommet der `ok` ikke gjelder eller noe annet ligger foran. Gir linjer på arket. */
  const show = (pts, { ok = null, more = 1, least = 2 } = {}) => {
    const out = [];
    let run = [];
    pts.forEach((q, i) => {
      if ((!ok || ok(i, q)) && visible(q, more)) run.push([q[0], q[1]]);
      else {
        if (run.length >= least) out.push(run);
        run = [];
      }
    });
    if (run.length >= least) out.push(run);
    return out;
  };

  /** Konturen av flaten: der den bøyer av og vender bort. Linjene følger flaten, så de er jevne. Kortere biter enn `least` hoppes over. */
  const silhouette = (index, { ok = null, least = 0.03 } = {}) => {
    const { s, N, nu, nv, at } = nets[index];
    // Rutenettet er v langs x og u langs y, med én rute ekstra rundt, så flater som går rundt, henger sammen
    const [cols, rows] = [nv + 3, nu + 3];
    const lap = (i, n, wrap) => (wrap ? ((i % n) + n) % n : clamp(i, 0, n));
    const data = Float32Array.from({ length: cols * rows }, (_, o) => N[at(lap(Math.floor(o / cols) - 1, nu, s.wrapU), lap((o % cols) - 1, nv, s.wrap)) + 2]);
    const out = [];
    for (const pl of isolines({ cols, rows, data, cellMm: 1, x0: -1, y0: -1 }, 0)) {
      const uv = pl.map(([a, b]) => [b / nu, a / nv]);
      const inside = ([u, v]) => u > (s.wrapU ? -1e-9 : 0.002) && u < (s.wrapU ? 1 + 1e-9 : 0.998) && v > (s.wrap ? -1e-9 : 0.002) && v < (s.wrap ? 1 + 1e-9 : 0.998);
      out.push(...show(uv.map(([u, v]) => s.point(clamp(u, 0, 1), clamp(v, 0, 1))), { ok: (i) => inside(uv[i]) && (!ok || ok(...uv[i])), more: 2.2 }));
    }
    return out.filter((pl) => pl.reduce((m, q, i) => (i ? m + Math.hypot(q[0] - pl[i - 1][0], q[1] - pl[i - 1][1]) : 0), 0) > least * size);
  };

  /** Omrisset av det der match(id, hollow) gjelder (eller alt), som lukkede ringer. */
  const region = (match = (v) => v >= 0) => {
    const data = new Float32Array(W * H);
    for (let i = 0; i < data.length; i++) data[i] = match(owner[i], back[i] === 1) ? 1 : 0;
    const soft = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let [s, n] = [0, 0];
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const w = (a ? 1 : 2) * (b ? 1 : 2);
        if (i + a >= 0 && j + b >= 0 && i + a < W && j + b < H) s += w * data[(j + b) * W + i + a];
        n += w;
      }
      soft[j * W + i] = s / n;
    }
    return isolines({ cols: W, rows: H, data: soft, cellMm: 1 / k, x0: x0 - 2 / k, y0: y0 - 2 / k }, 0.5, { padValue: 0 });
  };

  /** Retningen flaten vender (n) og høyden (z) i et punkt på arket, eller null utenfor. `hollow`: innsiden av noe hult. */
  const facing = (x, y) => {
    const [i, j] = [Math.floor(sx(x)), Math.floor(sy(y))];
    if (i < 0 || j < 0 || i >= W || j >= H) return null;
    const o = j * W + i;
    return owner[o] < 0 ? null : { n: [normal[o * 3], normal[o * 3 + 1], normal[o * 3 + 2]], hollow: back[o] === 1, id: owner[o], z: depth[o] };
  };
  return { box: { x0, y0, x1, y1 }, size, visible, show, silhouette, region, facing };
}
