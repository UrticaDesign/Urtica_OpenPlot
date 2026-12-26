// core/cobbles.js
// Brostein: hver stein er et konvekst felt. Buer mellom striper, rette og skrå rader i forband, fiskebein, vifter,
// ringer og kuppelstein. Mål og form er anslag der kilden ikke sier noe. DOM-fri.

import { area, centroid, clipHalfPlane } from './convex.js';
import { frame, pointCells } from './crackNet.js';

const TAU = Math.PI * 2;

export const LAYINGS = ['arches', 'rows', 'diagonal', 'herringbone', 'fans', 'rings', 'boulders'];

/** Klipper et felt til arket. */
export const toSheet = (poly, b) => [[[b.x, b.y], [-1, 0]], [[b.x, b.y], [0, -1]], [[b.x + b.w, b.y + b.h], [1, 0]], [[b.x + b.w, b.y + b.h], [0, 1]]].reduce((q, [a, n]) => (q.length > 2 ? clipHalfPlane(q, a, n) : []), poly);

/**
 * @param {object} o  laying, size (steinens bredde, mm), long (lengde delt på bredde for rader), band (bredden på en stripe
 *   med buer eller en vifte, i antall steiner), uneven 0–1, rng
 * @returns {Array<{poly, row, at}>}  row: nummeret på raden, til fyll i annenhver rad
 */
export function layStones(b, { laying, size, long = 1.4, band = 12, uneven = 0.3, rng }) {
  const out = [];
  const add = (poly, row, still = false) => {
    // Hjørnene flyttes litt, så ingen stein er helt lik
    const j = uneven * size * 0.09;
    const p = j > 0 && !still ? poly.map(([x, y]) => [x + rng.range(-j, j), y + rng.range(-j, j)]) : poly;
    const [x, y] = centroid(p);
    if (x > b.x - size * 2 && y > b.y - size * 2 && x < b.x + b.w + size * 2 && y < b.y + b.h + size * 2) out.push({ poly: p, row, at: [x, y] });
  };
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  const far = Math.hypot(b.w, b.h) / 2 + size * 2;

  if (laying === 'rows' || laying === 'diagonal') {
    const a = laying === 'diagonal' ? Math.PI / 4 : 0;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const put = ([u, v]) => [cx + u * c - v * s, cy + u * s + v * c];
    const rows = Math.ceil(far / size);
    for (let r = -rows; r <= rows; r++) {
      let u = -far - size * long * ((r & 1) * 0.5 + rng.range(0, 0.18) * uneven);
      while (u < far) {
        const l = size * long * (1 + rng.range(-0.3, 0.3) * uneven);
        add([[u, r * size], [u + l, r * size], [u + l, (r + 1) * size], [u, (r + 1) * size]].map(put), r + rows);
        u += l;
      }
    }
  } else if (laying === 'herringbone') {
    // Stein som er dobbelt så lang som den er bred, vekselvis i hver retning
    const n = Math.ceil(far / size) + 2;
    const put = ([u, v]) => [cx + (u - v) * size * Math.SQRT1_2, cy + (u + v) * size * Math.SQRT1_2];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const k = (((i - j) % 4) + 4) % 4;
      if (k === 0) add([[i, j], [i + 2, j], [i + 2, j + 1], [i, j + 1]].map(put), 0);
      else if (k === 3) add([[i, j], [i + 1, j], [i + 1, j + 2], [i, j + 2]].map(put), 1);
    }
  } else if (laying === 'arches') {
    // Kvarte sirkler over hverandre i hver stripe: buene fra to striper møtes i rett vinkel
    const lanes = Math.max(1, Math.round(b.w / (band * size)));
    const W = b.w / lanes;
    const R = W / Math.SQRT2;
    const pitch = size * 1.12;
    const per = Math.max(3, Math.round((R * Math.PI) / 2 / size));
    const rise = R * (1 - Math.SQRT1_2);
    for (let l = 0; l < lanes; l++) {
      const mid = b.x + (l + 0.5) * W;
      const rows = Math.ceil((b.h + rise) / pitch) + 1;
      for (let r = -1; r <= rows; r++) {
        const y0 = b.y + r * pitch;
        const point = (t) => [mid + Math.sin(t) * R, y0 + R - Math.cos(t) * R - rise];
        const shift = r & 1 ? 0.5 : 0;
        let cuts = [0];
        for (let i = 0; i < per + (shift ? 1 : 0); i++) cuts.push((i + 1 - shift + (i + 1 < per + (shift ? 1 : 0) ? rng.range(-0.12, 0.12) * uneven : 0)) / per);
        cuts = cuts.filter((v) => v >= 0 && v <= 1.0001);
        for (let i = 1; i < cuts.length; i++) {
          const [t0, t1] = [cuts[i - 1], cuts[i]].map((v) => (Math.min(1, v) - 0.5) * (Math.PI / 2));
          const [p, q] = [point(t0), point(t1)];
          if (Math.hypot(q[0] - p[0], q[1] - p[1]) > size * 0.2) add([p, q, [q[0], q[1] + pitch], [p[0], p[1] + pitch]], r + 1);
        }
      }
    }
  } else if (laying === 'fans' || laying === 'rings') {
    const ringStones = (c, R, row, keep) => {
      const rings = Math.max(1, Math.round(R / size));
      const w = R / rings;
      for (let k = 0; k < rings; k++) {
        const n = k === 0 ? 1 : Math.max(4, Math.round((TAU * (k + 0.5) * w) / size));
        const turn = rng.range(0, TAU / n);
        if (k === 0) {
          keep(Array.from({ length: 8 }, (_, i) => [c[0] + Math.cos((i / 8) * TAU) * w * 0.98, c[1] + Math.sin((i / 8) * TAU) * w * 0.98]), row);
          continue;
        }
        for (let i = 0; i < n; i++) {
          const [a0, a1] = [turn + (i / n) * TAU, turn + ((i + 1) / n) * TAU];
          keep([[k * w, a0], [k * w, a1], [(k + 1) * w, a1], [(k + 1) * w, a0]].map(([r, a]) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]), row + k);
        }
      }
    };
    if (laying === 'rings') ringStones([cx, cy], far, 0, add);
    else {
      const cols = Math.max(1, Math.round(b.w / (band * size)));
      const R = b.w / cols / 2;
      for (let j = -1; j <= Math.ceil(b.h / R) + 1; j++) for (let i = -1; i <= cols; i++) {
        const c = [b.x + (i * 2 + 1 + (j & 1 ? 1 : 0)) * R, b.y + j * R];
        // Viftene i raden under ligger foran
        const over = [[c[0] - R, c[1] + R], [c[0] + R, c[1] + R]];
        ringStones(c, R, 0, (poly, row) => {
          let q = poly;
          for (const o of over) {
            const m = centroid(q);
            const d = Math.hypot(m[0] - o[0], m[1] - o[1]);
            
            const n = [(o[0] - m[0]) / d, (o[1] - m[1]) / d];
            q = clipHalfPlane(q, [o[0] - n[0] * R, o[1] - n[1] * R], n);
            if (q.length < 3 || Math.abs(area(q)) < size * size * 0.1) return;
          }
          add(q, row, q.length !== poly.length || q !== poly);
        });
      }
    }
  } else {
    // Kuppelstein: runde naturstein i ulik størrelse
    const wide = { x: b.x - size, y: b.y - size, w: b.w + size * 2, h: b.h + size * 2 };
    const pts = [];
    const rows = Math.ceil(wide.h / (size * 0.87));
    for (let r = 0; r < rows; r++) for (let x = wide.x + (r & 1 ? size / 2 : 0); x < wide.x + wide.w; x += size) pts.push([x + rng.range(-0.45, 0.45) * size * (0.4 + uneven), wide.y + (r + 0.5) * size * 0.87 + rng.range(-0.45, 0.45) * size * (0.4 + uneven)]);
    pointCells(frame(wide), pts, 1).forEach((poly, i) => add(poly, i, true));
  }
  return out;
}
