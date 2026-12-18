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
  const { cols: W, rows: H, data, cellMm, x0, y0 } = density;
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
  const buckets = Array.from({ length: gw * gh }, () => []);
  pts.forEach((p, k) => {
    const gx = Math.min(gw - 1, Math.max(0, Math.floor(p[0] / cs)));
    const gy = Math.min(gh - 1, Math.max(0, Math.floor(p[1] / cs)));
    buckets[gy * gw + gx].push(k);
  });
  for (let y = 0; y < H; y++) {
    const gy = Math.min(gh - 1, Math.floor((y + 0.5) / cs));
    for (let x = 0; x < W; x++) {
      if (weight && !(weight[y * W + x] > 0)) {
        owner[y * W + x] = -1;
        continue;
      }
      const gx = Math.min(gw - 1, Math.floor((x + 0.5) / cs));
      let best = -1;
      let bd = Infinity;
      for (let r = 0; r < Math.max(gw, gh); r++) {
        for (let by = gy - r; by <= gy + r; by++) {
          if (by < 0 || by >= gh) continue;
          for (let bx = gx - r; bx <= gx + r; bx++) {
            if (bx < 0 || bx >= gw) continue;
            if (r > 0 && by !== gy - r && by !== gy + r && bx !== gx - r && bx !== gx + r) continue;
            for (const k of buckets[by * gw + bx]) {
              const dx = pts[k][0] - x - 0.5;
              const dy = pts[k][1] - y - 0.5;
              const d = dx * dx + dy * dy;
              if (d < bd) {
                bd = d;
                best = k;
              }
            }
          }
        }
        // Ferdig når ingen celle lenger ut kan ha noe nærmere
        if (best >= 0 && (r * cs) ** 2 >= bd) break;
      }
      owner[y * W + x] = best;
    }
  }
}
