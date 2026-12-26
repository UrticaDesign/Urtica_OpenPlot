// core/tiles.js
// Fliser som passer sammen: tegningen lages i én flis og legges side om side uten synlige skjøter. DOM-fri.

import { clipPolyline } from './clipper.js';

/**
 * Regner ut flisene for et tegneområde.
 * @param {object} b  tegneområdet (mm)
 * @param {object} g  tileMode (none/auto/mirror), tileAcross (fliser i bredden), tileShape (area/square)
 * @param {boolean} wraps  kan algoritmen selv lage et mønster som fortsetter på motsatt side?
 * @returns {null|{mode: 'wrap'|'mirror', cols, rows, tile: {w,h}, area, base}}  base: feltet som tegnes. area: der flisene ligger
 */
export function tilePlan(b, g, wraps = false) {
  if (!g.tileMode || g.tileMode === 'none') return null;
  const cols = Math.max(1, Math.round(g.tileAcross ?? 1));
  let w = b.w / cols;
  let h = w;
  let rows = 1;
  if (g.tileShape === 'square') {
    // Kvadratiske fliser: så mange hele rader som det er plass til
    if (h > b.h) h = w = b.h;
    rows = Math.max(1, Math.floor(b.h / h + 1e-6));
  } else {
    rows = cols;
    h = b.h / rows;
  }
  const across = Math.max(1, Math.min(cols, Math.floor(b.w / w + 1e-6)));
  const area = { x: b.x + (b.w - across * w) / 2, y: b.y + (b.h - rows * h) / 2, w: across * w, h: rows * h };
  const mode = g.tileMode === 'auto' && wraps ? 'wrap' : 'mirror';
  const base = mode === 'wrap' ? { x: area.x, y: area.y, w, h } : { x: area.x, y: area.y, w: w / 2, h: h / 2 };
  return { mode, cols: across, rows, tile: { w, h }, area, base };
}

/** Legger flisene ut. Med wrap kommer det som stikker ut på den ene siden, inn igjen på den motsatte. */
export function layTiles(layers, plan) {
  const { mode, cols, rows, tile, area, base } = plan;
  const shifted = (pl, dx, dy) => pl.map(([x, y]) => [x + dx, y + dy]);
  return layers.map((l) => {
    const out = [];
    if (mode === 'wrap') {
      for (const pl of l.polylines) {
        const [x0, y0, x1, y1] = pl.reduce((q, [x, y]) => [Math.min(q[0], x), Math.min(q[1], y), Math.max(q[2], x), Math.max(q[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
        // Bare det ytre arket klipper. Midt i mønsteret blir streken hel, så pennen slipper å løfte i skjøten.
        for (let i = -1; i <= cols; i++) for (let j = -1; j <= rows; j++) {
          const [dx, dy] = [i * tile.w, j * tile.h];
          if (x1 + dx < area.x || y1 + dy < area.y || x0 + dx > area.x + area.w || y0 + dy > area.y + area.h) continue;
          const moved = shifted(pl, dx, dy);
          const free = x0 + dx >= area.x && y0 + dy >= area.y && x1 + dx <= area.x + area.w && y1 + dy <= area.y + area.h;
          if (free) out.push(moved);
          else for (const part of clipPolyline(moved, area)) out.push(part);
        }
      }
    } else {
      const [right, low] = [2 * (base.x + base.w), 2 * (base.y + base.h)];
      for (const pl of l.polylines) {
        const four = [pl, pl.map(([x, y]) => [right - x, y]), pl.map(([x, y]) => [x, low - y]), pl.map(([x, y]) => [right - x, low - y])];
        // En strek som ligger i selve speillinjen, tegnes bare én gang
        const onX = pl.every(([x]) => Math.abs(x - base.x - base.w) < 1e-6);
        const onY = pl.every(([, y]) => Math.abs(y - base.y - base.h) < 1e-6);
        const keep = four.filter((_, k) => !(onX && k % 2) && !(onY && k > 1));
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) for (const q of keep) out.push(i || j ? shifted(q, i * tile.w, j * tile.h) : q);
      }
    }
    return { ...l, polylines: out };
  });
}

/** Kantene mellom flisene, til hjelpelinjene på skjermen. */
export function tileEdges({ cols, rows, tile, area }) {
  const out = [];
  for (let i = 0; i <= cols; i++) out.push([[area.x + i * tile.w, area.y], [area.x + i * tile.w, area.y + area.h]]);
  for (let j = 0; j <= rows; j++) out.push([[area.x, area.y + j * tile.h], [area.x + area.w, area.y + j * tile.h]]);
  return out;
}

/** Punktene i en flis og de samme punktene i alle nabofliser. */
export function aroundTile(points, b) {
  const out = [];
  for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) for (const [x, y] of points) out.push([x + i * b.w, y + j * b.h]);
  return out;
}

/** Støy som er lik på motsatte sider av flisen, så ujevne kanter passer sammen over skjøten. */
export function tileNoise(noise, b) {
  const wrap = (v, a, w) => (((v - a) % w) + w) % w;
  return {
    ...noise,
    /** scale: størrelsen på ujevnhetene (mm), k: forskyver til et annet mønster */
    at: (x, y, scale, k = 0) => {
      const [u, v] = [wrap(x, b.x, b.w), wrap(y, b.y, b.h)];
      const n = (p, q) => noise.simplex2(p / scale + k, q / scale - k);
      const ease = (t) => t * t * (3 - 2 * t);
      const [s, t] = [ease(u / b.w), ease(v / b.h)];
      // Fire forskjøvne utgaver tones over i hverandre. Delt på styrken, så midten blir like ujevn som kantene.
      const parts = [[u, v, (1 - s) * (1 - t)], [u - b.w, v, s * (1 - t)], [u, v - b.h, (1 - s) * t], [u - b.w, v - b.h, s * t]];
      const power = Math.sqrt(parts.reduce((m, q) => m + q[2] * q[2], 0));
      return parts.reduce((m, [p, q, f]) => m + n(p, q) * f, 0) / power;
    },
  };
}
