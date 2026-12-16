// core/delaunay.js
// Delaunay-triangulering (Bowyer–Watson). Rask nok for noen tusen punkter. DOM-fri.

/**
 * @param pts [[x, y]]
 * @returns [[i, j, k]] trekanter som indekser i pts
 */
export function delaunay(pts) {
  const n = pts.length;
  if (n < 3) return [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const d = Math.max(maxX - minX, maxY - minY) * 20 + 1;
  const mx = (minX + maxX) / 2;
  const my = (minY + maxY) / 2;
  const P = pts.concat([[mx - d, my - d], [mx + d, my - d], [mx, my + d]]);
  const circ = (a, b, c) => {
    const [ax, ay] = P[a];
    const [bx, by] = P[b];
    const [cx, cy] = P[c];
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)) || 1e-12;
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / D;
    const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / D;
    return [ux, uy, (ax - ux) ** 2 + (ay - uy) ** 2];
  };
  let tris = [[n, n + 1, n + 2, ...circ(n, n + 1, n + 2)]];
  // Sorter innsettingen langs x for bedre lokalitet
  const order = pts.map((_, i) => i).sort((a, b) => pts[a][0] - pts[b][0]);
  for (const i of order) {
    const [x, y] = P[i];
    const bad = [];
    const keep = [];
    for (const t of tris) {
      if ((x - t[3]) ** 2 + (y - t[4]) ** 2 < t[5] - 1e-9) bad.push(t);
      else keep.push(t);
    }
    // Kanten av hullet: kanter som bare finnes i én dårlig trekant
    const edges = new Map();
    for (const t of bad)
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const k = a < b ? a * 1e6 + b : b * 1e6 + a;
        if (edges.has(k)) edges.set(k, null);
        else edges.set(k, [a, b]);
      }
    for (const e of edges.values()) if (e) keep.push([e[0], e[1], i, ...circ(e[0], e[1], i)]);
    tris = keep;
  }
  return tris.filter((t) => t[0] < n && t[1] < n && t[2] < n).map((t) => [t[0], t[1], t[2]]);
}
