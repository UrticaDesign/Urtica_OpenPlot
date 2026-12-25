// core/stipple.js
// Vektet Voronoi-stippling (Secord 2002): punkter fordeles etter mørkhet og flyttes med
// Lloyd-iterasjoner mot tyngdepunktet av sin Voronoi-celle (vektet med mørkhet).
// Voronoi-cellene regnes ut på et pikselrutenett med et rutenettoppslag for nærmeste punkt.
// DOM-fri.

/**
 * @param density  { cols, rows, data: Float32Array 0..1, cellMm, x0, y0 }
 * @param n        antall punkter
 * @param iters    Lloyd-iterasjoner
 * @param rng      { random() }
 * @returns [[x, y, vekt]] i mm (vekt = mørkhet rundt punktet, til punktstørrelse)
 */
export function weightedStipple(density, n, iters, rng, onProgress) {
  const { cols: W, rows: H, data } = density;
  // Startpunkter: avvisningssampling etter mørkhet
  let maxD = 1e-6;
  for (let i = 0; i < data.length; i++) if (data[i] > maxD) maxD = data[i];
  const pts = [];
  let guard = 0;
  while (pts.length < n && guard++ < n * 200) {
    const x = rng.random() * W;
    const y = rng.random() * H;
    const d = data[Math.min(H - 1, y | 0) * W + Math.min(W - 1, x | 0)];
    if (rng.random() * maxD < d) pts.push([x, y]);
  }
  return relaxPoints(density, pts, iters, onProgress);
}

/**
 * Startpunkter med fast tetthet: `data` er mørkheten, og en helt mørk flate får ett punkt per spacingMm².
 * Området deles i små fliser som fylles hver for seg, langs en kurve som holder nabopunkter jevnt fordelt.
 * Når bare en del av bildet endres (penselen i designvinduet), blir punktene i resten de samme.
 */
export function densityPoints(density, spacingMm, seed) {
  const { cols: W, rows: H, data, cellMm } = density;
  const k = (cellMm * cellMm) / (spacingMm * spacingMm);
  const T = 16;
  const pts = [];
  const rnd = (a) => {
    let h = Math.imul(a ^ seed, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  for (let ty = 0; ty < H; ty += T) {
    for (let tx = 0; tx < W; tx += T) {
      let acc = rnd((ty / T) * 4099 + tx / T);
      for (let s = 0; s < T * T; s++) {
        const [hx, hy] = HILBERT16[s];
        const x = tx + hx, y = ty + hy;
        if (x >= W || y >= H) continue;
        const i = y * W + x;
        acc += data[i] * k;
        while (acc >= 1) {
          acc -= 1;
          pts.push([x + rnd(i * 2 + 7919), y + rnd(i * 2 + 7920)]);
        }
      }
    }
  }
  return pts;
}

/** Hilbertkurve gjennom 16×16 ruter. */
const HILBERT16 = Array.from({ length: 256 }, (_, d) => {
  let x = 0, y = 0;
  for (let s = 1, t = d; s < 16; s *= 2) {
    const rx = 1 & (t >> 1);
    const ry = 1 & (t ^ rx);
    if (ry === 0) {
      if (rx === 1) { x = s - 1 - x; y = s - 1 - y; }
      [x, y] = [y, x];
    }
    x += s * rx;
    y += s * ry;
    t >>= 2;
  }
  return [x, y];
});

/** Lloyd-utjevning av punkter (i rutenettets enheter). Returnerer [[x, y, vekt]] i mm. */
export function relaxPoints(density, pts, iters, onProgress) {
  const { cols: W, rows: H, data, cellMm, x0, y0 } = density;
  if (!pts.length) return [];
  const owner = new Int32Array(W * H);
  for (let it = 0; it < iters; it++) {
    assignNearest(pts, W, H, owner, data);
    const sx = new Float64Array(pts.length);
    const sy = new Float64Array(pts.length);
    const sw = new Float64Array(pts.length);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const w = data[i];
        if (w <= 0) continue;
        const k = owner[i];
        sx[k] += (x + 0.5) * w;
        sy[k] += (y + 0.5) * w;
        sw[k] += w;
      }
    }
    for (let k = 0; k < pts.length; k++) {
      if (sw[k] > 0) {
        pts[k][0] = sx[k] / sw[k];
        pts[k][1] = sy[k] / sw[k];
      }
    }
    onProgress?.((it + 1) / Math.max(1, iters));
  }
  return pts.map(([x, y]) => {
    const d = data[Math.min(H - 1, Math.max(0, y | 0)) * W + Math.min(W - 1, Math.max(0, x | 0))];
    return [x0 + x * cellMm, y0 + y * cellMm, d];
  });
}

/**
 * Tilordner hver piksel til nærmeste punkt (rutenettoppslag med voksende søkeradius).
 * Hvite piksler (vekt 0) teller ikke i tyngdepunktet og hoppes over; ellers blir bilder med store
 * hvite flater svært trege, fordi søket der må lete langt etter nærmeste punkt.
 */
function assignNearest(pts, W, H, owner, weight = null) {
  const cs = Math.max(2, Math.sqrt((W * H) / pts.length));
  const gw = Math.ceil(W / cs);
  const gh = Math.ceil(H / cs);
  // Punktene sortert på rute i flate tabeller (mye raskere enn lister når det er titusenvis av punkter)
  const n = pts.length;
  const start = new Int32Array(gw * gh + 1);
  const cellOf = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    const gx = Math.min(gw - 1, Math.max(0, Math.floor(pts[k][0] / cs)));
    const gy = Math.min(gh - 1, Math.max(0, Math.floor(pts[k][1] / cs)));
    cellOf[k] = gy * gw + gx;
    start[cellOf[k] + 1]++;
  }
  for (let c = 0; c < gw * gh; c++) start[c + 1] += start[c];
  const fill = start.slice(0, gw * gh);
  const ids = new Int32Array(n);
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const at = fill[cellOf[k]]++;
    ids[at] = k;
    px[at] = pts[k][0];
    py[at] = pts[k][1];
  }
  const maxR = Math.max(gw, gh);
  for (let y = 0; y < H; y++) {
    const cy = y + 0.5;
    const gy = Math.min(gh - 1, Math.floor(cy / cs));
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (weight && !(weight[i] > 0)) {
        owner[i] = -1;
        continue;
      }
      const cx = x + 0.5;
      const gx = Math.min(gw - 1, Math.floor(cx / cs));
      // Avstanden til nærmeste rutekant: alt utenfor de søkte rutene ligger minst så langt unna
      const edge = Math.min(cx - gx * cs, (gx + 1) * cs - cx, cy - gy * cs, (gy + 1) * cs - cy);
      let best = -1;
      let bd = Infinity;
      for (let r = 0; r < maxR; r++) {
        const y0 = Math.max(0, gy - r), y1 = Math.min(gh - 1, gy + r);
        for (let by = y0; by <= y1; by++) {
          const full = by === gy - r || by === gy + r;
          const step = full || r === 0 ? 1 : 2 * r;
          for (let bx = gx - r; bx <= gx + r; bx += step) {
            if (bx < 0 || bx >= gw) continue;
            const c = by * gw + bx;
            for (let q = start[c]; q < start[c + 1]; q++) {
              const dx = px[q] - cx;
              const dy = py[q] - cy;
              const d = dx * dx + dy * dy;
              if (d < bd) {
                bd = d;
                best = ids[q];
              }
            }
          }
        }
        // Ferdig når ingen rute lenger ut kan ha noe nærmere
        const reach = r * cs + edge;
        if (best >= 0 && reach * reach >= bd) break;
      }
      owner[i] = best;
    }
  }
}
