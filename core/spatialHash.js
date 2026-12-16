// core/spatialHash.js
// Enkelt romlig hash-rutenett for raske nabosøk (minimumsavstand, endepunkt-søk).

export class SpatialHash {
  constructor(cellSize) {
    this.cellSize = Math.max(1e-6, cellSize);
    this.cells = new Map();
    this.minCx = Infinity;
    this.minCy = Infinity;
    this.maxCx = -Infinity;
    this.maxCy = -Infinity;
  }

  key(cx, cy) {
    // Pakker to heltall til én tallnøkkel (rask og uten strenger)
    return (cx + 32768) * 65536 + (cy + 32768);
  }

  insert(x, y, item) {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    if (cx < this.minCx) this.minCx = cx;
    if (cy < this.minCy) this.minCy = cy;
    if (cx > this.maxCx) this.maxCx = cx;
    if (cy > this.maxCy) this.maxCy = cy;
    const k = this.key(cx, cy);
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    const entry = { x, y, item };
    bucket.push(entry);
    return entry;
  }

  remove(entry) {
    const cx = Math.floor(entry.x / this.cellSize);
    const cy = Math.floor(entry.y / this.cellSize);
    const bucket = this.cells.get(this.key(cx, cy));
    if (!bucket) return;
    const i = bucket.indexOf(entry);
    if (i >= 0) bucket.splice(i, 1);
  }

  /** Kaller fn(entry) for alle punkter innenfor radius. Avbryt ved å returnere true. */
  forEachNear(x, y, radius, fn) {
    const cs = this.cellSize;
    const r2 = radius * radius;
    const x0 = Math.floor((x - radius) / cs);
    const x1 = Math.floor((x + radius) / cs);
    const y0 = Math.floor((y - radius) / cs);
    const y1 = Math.floor((y + radius) / cs);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (!bucket) continue;
        for (const e of bucket) {
          const dx = e.x - x;
          const dy = e.y - y;
          if (dx * dx + dy * dy <= r2 && fn(e)) return true;
        }
      }
    }
    return false;
  }

  hasNear(x, y, radius, predicate = null) {
    return this.forEachNear(x, y, radius, (e) => (predicate ? predicate(e) : true));
  }

  /** Finner nærmeste punkt ved å lete i voksende ringer av celler. */
  nearest(x, y, maxRadius = Infinity, predicate = null) {
    const cs = this.cellSize;
    const cx = Math.floor(x / cs);
    const cy = Math.floor(y / cs);
    let best = null;
    let bestD2 = Infinity;
    if (this.cells.size === 0) return null;
    // Trenger aldri lete lenger ut enn til ytterkanten av innsatte celler
    const span = Math.max(cx - this.minCx, this.maxCx - cx, cy - this.minCy, this.maxCy - cy, 0);
    const maxRing = Math.min(span, Number.isFinite(maxRadius) ? Math.ceil(maxRadius / cs) + 1 : span);
    for (let ring = 0; ring <= maxRing; ring++) {
      for (let ix = cx - ring; ix <= cx + ring; ix++) {
        for (let iy = cy - ring; iy <= cy + ring; iy++) {
          if (Math.max(Math.abs(ix - cx), Math.abs(iy - cy)) !== ring) continue;
          const bucket = this.cells.get(this.key(ix, iy));
          if (!bucket) continue;
          for (const e of bucket) {
            if (predicate && !predicate(e)) continue;
            const dx = e.x - x;
            const dy = e.y - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = e;
            }
          }
        }
      }
      // Når vi har en kandidat og ringen dekker avstanden, er vi ferdige
      if (best && ring * cs >= Math.sqrt(bestD2)) break;
    }
    if (best && bestD2 > maxRadius * maxRadius) return null;
    return best;
  }
}
