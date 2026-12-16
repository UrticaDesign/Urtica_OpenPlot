// core/tsp.js
// Rute gjennom punkter for TSP-kunst: nærmeste nabo + 2-opt med nabolister og «don't look bits».
// Gir en sammenhengende linje uten (nesten) kryssinger. DOM-fri.

/** Nærmeste-nabo-rute med rutenettoppslag. Returnerer rekkefølge (indekser). */
export function nearestNeighborTour(pts) {
  const n = pts.length;
  if (n < 3) return pts.map((_, i) => i);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const cs = Math.max(1e-6, Math.sqrt(((maxX - minX) * (maxY - minY)) / n) * 1.5);
  const gw = Math.max(1, Math.ceil((maxX - minX) / cs) + 1);
  const gh = Math.max(1, Math.ceil((maxY - minY) / cs) + 1);
  const buckets = Array.from({ length: gw * gh }, () => new Set());
  const cellOf = (i) => Math.floor((pts[i][1] - minY) / cs) * gw + Math.floor((pts[i][0] - minX) / cs);
  for (let i = 1; i < n; i++) buckets[cellOf(i)].add(i);
  const tour = [0];
  let cur = 0;
  for (let step = 1; step < n; step++) {
    const cx = Math.floor((pts[cur][0] - minX) / cs);
    const cy = Math.floor((pts[cur][1] - minY) / cs);
    let best = -1;
    let bd = Infinity;
    for (let r = 0; r < Math.max(gw, gh) + 1; r++) {
      for (let y = cy - r; y <= cy + r; y++) {
        if (y < 0 || y >= gh) continue;
        for (let x = cx - r; x <= cx + r; x++) {
          if (x < 0 || x >= gw) continue;
          if (r > 0 && y !== cy - r && y !== cy + r && x !== cx - r && x !== cx + r) continue;
          for (const k of buckets[y * gw + x]) {
            const d = (pts[k][0] - pts[cur][0]) ** 2 + (pts[k][1] - pts[cur][1]) ** 2;
            if (d < bd) {
              bd = d;
              best = k;
            }
          }
        }
      }
      if (best >= 0 && (r * cs) ** 2 >= bd) break;
    }
    buckets[cellOf(best)].delete(best);
    tour.push(best);
    cur = best;
  }
  return tour;
}

/** K nærmeste naboer for hvert punkt (grovt, med rutenett). */
function neighborLists(pts, k) {
  const n = pts.length;
  const order = pts.map((_, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
  const pos = new Int32Array(n);
  order.forEach((p, i) => (pos[p] = i));
  const lists = new Array(n);
  for (let i = 0; i < n; i++) {
    const cand = [];
    const pi = pos[i];
    // Sveip i x-retning til vi har nok og avstanden i x overstiger den k-te beste
    let worst = Infinity;
    for (let dir = -1; dir <= 1; dir += 2) {
      for (let j = pi + dir; j >= 0 && j < n; j += dir) {
        const q = order[j];
        const dx = pts[q][0] - pts[i][0];
        if (cand.length >= k && dx * dx > worst) break;
        const d = dx * dx + (pts[q][1] - pts[i][1]) ** 2;
        cand.push([d, q]);
        if (cand.length > k * 3) {
          cand.sort((a, b) => a[0] - b[0]);
          cand.length = k;
          worst = cand[k - 1][0];
        }
      }
    }
    cand.sort((a, b) => a[0] - b[0]);
    lists[i] = cand.slice(0, k).map((c) => c[1]);
  }
  return lists;
}

/**
 * 2-opt-forbedring av en rute (lukket eller åpen). Endrer `tour` på stedet og returnerer den.
 * maxPasses begrenser antall runder over alle punktene.
 */
export function twoOpt(pts, tour, maxPasses = 50, closed = false, onProgress) {
  const n = tour.length;
  if (n < 4) return tour;
  const pos = new Int32Array(n);
  const reindex = () => tour.forEach((p, i) => (pos[p] = i));
  reindex();
  const nb = neighborLists(pts, 8);
  const d = (a, b) => Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
  const next = (i) => (i + 1 < n ? i + 1 : closed ? 0 : -1);
  const reverse = (i, j) => {
    // Snu tour[i..j] (i < j)
    while (i < j) {
      const t = tour[i];
      tour[i] = tour[j];
      tour[j] = t;
      pos[tour[i]] = i;
      pos[tour[j]] = j;
      i++;
      j--;
    }
  };
  for (let pass = 0; pass < maxPasses; pass++) {
    let improved = false;
    for (let i = 0; i < n; i++) {
      const i1 = next(i);
      if (i1 < 0) continue;
      const a = tour[i];
      const b = tour[i1];
      const dab = d(a, b);
      for (const c of nb[a]) {
        const j = pos[c];
        const j1 = next(j);
        if (j1 < 0 || j === i || j1 === i || j === i1) continue;
        const e = tour[j1];
        const delta = d(a, c) + d(b, e) - dab - d(c, e);
        if (delta < -1e-9) {
          if (i < j) reverse(i1, j);
          else reverse(j1, i);
          improved = true;
          break;
        }
      }
    }
    onProgress?.((pass + 1) / maxPasses);
    if (!improved) break;
  }
  return tour;
}
