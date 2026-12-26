// core/charcoal.js
// Støttet kulltegning (Urtica 26. des.): deler et bilde i brede kullstreker, og fordeler strekene på
// grupper der strekene i samme gruppe ligger langt fra hverandre. DOM-fri.

import { gaussianBlur } from './imageFilters.js';
import { distanceToBoundary } from './paintSegment.js';
import { SpatialHash } from './spatialHash.js';
import { chaikin, length, resample, simplify } from './polyline.js';

/**
 * Retningen strekene følger: langs formene der bildet har en tydelig retning, ellers grunnvinkelen.
 * follow 0 = bare grunnvinkelen, 1 = formene så langt det går. Gir vinkelen (rad) for hver rute.
 */
export function strokeDirections(lum, W, H, { angleDeg = 45, follow = 0.7, smoothCells = 5 } = {}) {
  const L = gaussianBlur(lum, W, H, 1.2);
  const xx = new Float32Array(W * H), xy = new Float32Array(W * H), yy = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const gx = L[i + 1] - L[i - 1], gy = L[i + W] - L[i - W];
      xx[i] = gx * gx;
      xy[i] = gx * gy;
      yy[i] = gy * gy;
    }
  const [a, b, c] = [xx, xy, yy].map((q) => gaussianBlur(q, W, H, smoothCells));
  const base = (angleDeg * Math.PI) / 180, bx = Math.cos(2 * base), by = Math.sin(2 * base);
  const out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) {
    const ex = a[i] - c[i], ey = 2 * b[i];
    const m = Math.hypot(ex, ey), sum = a[i] + c[i];
    // Hvor tydelig retningen er, ganget med hvor sterke kantene er
    const k = follow * (sum > 1e-9 ? m / sum : 0) * Math.min(1, Math.sqrt(sum) * 40);
    // Langs formen er 90° på gradienten: snu fortegnet i dobbel vinkel
    const vx = bx * (1 - k) - (m > 1e-12 ? ex / m : 0) * k, vy = by * (1 - k) - (m > 1e-12 ? ey / m : 0) * k;
    out[i] = 0.5 * Math.atan2(vy, vx);
  }
  return out;
}

/**
 * Legger brede streker i hver tone, de bredeste først, og smalere der de brede ikke får plass.
 * seg: { W, H, res, x0, y0, labels } der 0 er papiret. widths i mm. strict 0..1: hold strekene bedre
 * innenfor tonen, når små detaljstreker skal ta resten etterpå.
 * miss: hvor feil tonen er i hver rute (kvadrert), og missMax det meste en strek får dekke i snitt.
 * @returns {{ pts:number[][], widthMm:number, level:number }[]}
 */
export function layCharcoal(seg, dirs, { widths, maxLenMm, minLenMm, overlap = 0.2, strict = 0, miss = null, missMax = 1, rng, progress }) {
  const { W, H, res, x0, y0, labels } = seg;
  const covered = new Uint8Array(W * H);
  const edge = distanceToBoundary(labels, W, H);
  const at = (x, y) => {
    const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res);
    return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
  };
  const stamp = (pts, r) => {
    for (const [x, y] of resample(pts, res)) disc(x, y, r, (i) => (covered[i] = 1));
  };
  const disc = (x, y, r, fn) => {
    const cx = (x - x0) / res, cy = (y - y0) / res, R = r / res;
    for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(H - 1, Math.ceil(cy + R)); j++)
      for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(W - 1, Math.ceil(cx + R)); i++) if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= R * R) fn(j * W + i);
  };
  /** Er det nok ledig plass i samme tone til at streken er verdt å tegne? */
  const free = (x, y, w, level) => {
    let n = 0, ok = 0;
    disc(x, y, w * 0.35, (i) => {
      n++;
      if (!covered[i] && labels[i] === level) ok++;
    });
    return n > 0 && ok / n >= 0.6 + 0.2 * strict;
  };
  const sorted = widths.slice().sort((a, b) => b - a);
  const out = [];
  sorted.forEach((w, wi) => {
    const last = wi === sorted.length - 1;
    // Midten av streken må ligge så langt inne i tonen at det meste av bredden er innenfor
    const need = ((last ? 0.2 + 0.2 * strict : 0.4 + 0.1 * strict) * w) / res;
    const sp = w * (1 - overlap);
    const step = Math.max(res, w * 0.12);
    // Der bildet skifter mye innenfor streken (øyne, mønster), er en bred strek for grov
    const busy = miss ? gaussianBlur(miss, W, H, Math.max(0.5, (w * 0.35) / res)) : null;
    const usable = (x, y, level) => {
      const i = at(x, y);
      return i >= 0 && labels[i] === level && !covered[i] && edge[i] >= need && !(busy && busy[i] > missMax);
    };
    const trace = (sx, sy, level, sign) => {
      const pts = [];
      let x = sx, y = sy, a = dirs[at(x, y)] + (sign < 0 ? Math.PI : 0), len = 0;
      while (len < maxLenMm / 2) {
        const i = at(x, y);
        let b = dirs[i];
        if (Math.cos(b - a) < 0) b += Math.PI;
        let turn = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        // En bred kullbit svinger ikke krappere enn omtrent sin egen bredde
        const maxTurn = step / (w * 0.9);
        if (Math.abs(turn) > 1.1) break;
        turn = Math.max(-maxTurn, Math.min(maxTurn, turn));
        a += turn;
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        if (!usable(x, y, level)) break;
        pts.push([x, y]);
        len += step;
      }
      return pts;
    };
    const queue = [];
    const tryAt = (x, y) => {
      const i = at(x, y);
      if (i < 0) return;
      const level = labels[i];
      if (!level || !usable(x, y, level) || !free(x, y, w, level)) return;
      const pts = trace(x, y, level, -1).reverse().concat([[x, y]], trace(x, y, level, 1));
      if (pts.length < 2 || length(pts) < Math.max(minLenMm, last ? w * 0.6 : w * 1.2)) return;
      stamp(pts, sp * 0.5);
      out.push({ pts, widthMm: w, level });
      // Naboene ligger en strekbredde til hver side, så flaten fylles jevnt
      for (let k = 0; k < pts.length; k += Math.max(1, Math.round((w * 0.8) / step))) {
        const p = pts[k], q = pts[Math.min(pts.length - 1, k + 1)], o = pts[Math.max(0, k - 1)];
        const l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
        const nx = -(q[1] - o[1]) / l, ny = (q[0] - o[0]) / l;
        queue.push([p[0] + nx * sp, p[1] + ny * sp], [p[0] - nx * sp, p[1] - ny * sp]);
      }
    };
    const seeds = [];
    const g = Math.max(res, w * 0.5);
    for (let y = y0 + g / 2; y < y0 + H * res; y += g) for (let x = x0 + g / 2; x < x0 + W * res; x += g) seeds.push([x, y]);
    for (const s of rng.shuffle(seeds)) {
      queue.push(s);
      for (let k = 0; k < queue.length; k++) tryAt(...queue[k]);
      queue.length = 0;
    }
    progress?.((wi + 1) / sorted.length);
  });
  for (const s of out) s.pts = simplify(chaikin(simplify(s.pts, 0.15), 2), 0.05);
  return out;
}

/**
 * Detaljene de brede strekene ikke fikk med: små, smale streker der bildet er mørkere enn kullet som
 * alt ligger der. value[nivå] er hvor mørkt hvert nivå blir (0 er papiret), target er bildet i samme skala.
 * De tydeligste stedene tas først. levelAt(i, x, y) kan velge nivået (farger), ellers brukes det som passer best.
 */
export function layDetails(seg, dirs, strokes, { target, value, widthMm: w, maxLenMm, minLenMm, threshold, levelAt }) {
  const { W, H, res, x0, y0 } = seg;
  const now = new Float32Array(W * H).fill(value[0]);
  const stamp = (pts, r, v) => {
    const R = r / res;
    for (const [x, y] of resample(pts, Math.max(res, r * 0.5))) {
      const cx = (x - x0) / res, cy = (y - y0) / res;
      for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(H - 1, Math.ceil(cy + R)); j++)
        for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(W - 1, Math.ceil(cx + R)); i++) if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= R * R) now[j * W + i] = Math.max(now[j * W + i], v);
    }
  };
  for (const s of strokes) stamp(s.pts, s.widthMm / 2, value[s.level]);
  // Det som mangler, jevnet ut over omtrent en halv strekbredde, så enkeltpunkter ikke teller
  const miss = gaussianBlur(target.map((v, i) => Math.max(0, v - now[i])), W, H, Math.max(0.5, (w * 0.3) / res));
  const seeds = [];
  for (let i = 0; i < miss.length; i++) if (miss[i] > threshold) seeds.push(i);
  seeds.sort((a, b) => miss[b] - miss[a] || a - b);
  const taken = new Uint8Array(W * H);
  const at = (x, y) => {
    const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res);
    return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
  };
  const take = (pts) => {
    const R = (w * 0.75) / res;
    for (const [x, y] of resample(pts, res)) {
      const cx = (x - x0) / res, cy = (y - y0) / res;
      for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(H - 1, Math.ceil(cy + R)); j++)
        for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(W - 1, Math.ceil(cx + R)); i++) if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= R * R) taken[j * W + i] = 1;
    }
  };
  const step = Math.max(res, w * 0.25);
  const trace = (sx, sy, sign) => {
    const pts = [];
    let x = sx, y = sy, a = dirs[at(x, y)] + (sign < 0 ? Math.PI : 0);
    for (let len = 0; len < maxLenMm / 2; len += step) {
      let b = dirs[at(x, y)];
      if (Math.cos(b - a) < 0) b += Math.PI;
      const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a));
      if (Math.abs(turn) > 1.2) break;
      a += Math.max(-0.5, Math.min(0.5, turn));
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      const i = at(x, y);
      if (i < 0 || taken[i] || miss[i] < threshold * 0.6) break;
      pts.push([x, y]);
    }
    return pts;
  };
  const out = [];
  for (const i of seeds) {
    if (taken[i]) continue;
    const x = x0 + ((i % W) + 0.5) * res, y = y0 + (Math.floor(i / W) + 0.5) * res;
    const pts = trace(x, y, -1).reverse().concat([[x, y]], trace(x, y, 1));
    if (pts.length < 2 || length(pts) < minLenMm) continue;
    take(pts);
    let level = levelAt?.(i, x, y);
    if (level == null) {
      let sum = 0;
      for (const q of pts) sum += target[at(...q)];
      const mean = sum / pts.length;
      level = 1;
      for (let k = 2; k < value.length; k++) if (Math.abs(value[k] - mean) < Math.abs(value[level] - mean)) level = k;
    }
    if (level > 0) out.push({ pts: simplify(chaikin(simplify(pts, 0.12), 2), 0.05), widthMm: w, level, detail: true });
  }
  return out;
}

/** Størrelsen strekene sorteres etter: hvor stor flate kullet dekker (mm²). */
export const strokeArea = (s) => length(s.pts) * s.widthMm;

/** Naboer nærmere enn maxGap: near[i] = [[j, luft i mm mellom kantene], …]. */
function neighbours(strokes, maxGap) {
  const wMax = Math.max(1, ...strokes.map((s) => s.widthMm));
  const step = Math.max(1.5, maxGap / 6);
  const hash = new SpatialHash(maxGap + wMax);
  const points = strokes.map((s) => {
    const p = resample(s.pts, step);
    return p.length ? p : s.pts;
  });
  points.forEach((pts, i) => pts.forEach(([x, y]) => hash.insert(x, y, i)));
  return points.map((pts, i) => {
    const best = new Map();
    for (const [x, y] of pts)
      hash.forEachNear(x, y, maxGap + (wMax + strokes[i].widthMm) / 2, (e) => {
        const j = e.item;
        if (j === i) return;
        const gap = Math.max(0, Math.hypot(e.x - x, e.y - y) - (strokes[i].widthMm + strokes[j].widthMm) / 2);
        if (gap < maxGap && gap < (best.get(j) ?? Infinity)) best.set(j, gap);
      });
    return [...best];
  });
}

/**
 * Fordeler strekene på n grupper: små streker i de første, store i de siste, og god avstand mellom
 * strekene i samme gruppe. sizeWeight 0 = bare avstand, 1 = nesten bare størrelse.
 * @returns {{ group:Int16Array, info:{count,minArea,maxArea,minWidth,maxWidth,gapMin,gapTypical}[] }}
 */
export function groupStrokes(strokes, { groups, gapMm, sizeWeight = 0.35, order = 'small' }) {
  const n = strokes.length;
  const N = Math.max(1, Math.round(groups));
  const group = new Int16Array(n);
  const want = Math.max(1, gapMm);
  const near = n ? neighbours(strokes, want) : [];
  const areas = strokes.map(strokeArea);
  if (N > 1) {
    const bySize = areas.map((_, i) => i).sort((a, b) => areas[a] - areas[b] || a - b);
    const target = new Float32Array(n);
    bySize.forEach((i, r) => (target[i] = (r / Math.max(1, n - 1)) * (N - 1)));
    const count = new Int32Array(N);
    const even = n / N;
    // Én gruppe fra ønsket plass koster lite, flere koster mye: en stor strek havner ikke blant de små
    const pick = (i) => {
      const crowd = new Float64Array(N);
      for (const [j, gap] of near[i]) if (group[j] >= 0) crowd[group[j]] += (1 - gap / want) ** 2 + (gap < 1.5 ? 2.5 : 0);
      let best = 0, bv = Infinity;
      for (let g = 0; g < N; g++) {
        const v = crowd[g] * (1 - sizeWeight * 0.9) + (sizeWeight * 4 * (g - target[i]) ** 2) / Math.sqrt(N) + 0.6 * Math.max(0, count[g] / even - 1);
        if (v < bv - 1e-9) {
          bv = v;
          best = g;
        }
      }
      return best;
    };
    group.fill(-1);
    for (const i of bySize) count[(group[i] = pick(i))]++;
    // Noen runder til: hver strek får bytte gruppe når den får bedre plass i en annen
    for (let pass = 0; pass < 12; pass++) {
      let moved = 0;
      for (const i of bySize) {
        const old = group[i];
        count[old]--;
        const g = pick(i);
        count[g]++;
        group[i] = g;
        if (g !== old) moved++;
      }
      if (!moved) break;
    }
  }
  // Gruppene i rekkefølge etter størrelsen strekene i dem faktisk fikk
  const mean = Array.from({ length: N }, () => [0, 0]);
  for (let i = 0; i < n; i++) {
    mean[group[i]][0] += areas[i];
    mean[group[i]][1]++;
  }
  const rank = mean.map((m, g) => g).sort((a, b) => {
    if (!mean[a][1] || !mean[b][1]) return (mean[a][1] ? 0 : 1) - (mean[b][1] ? 0 : 1);
    const d = mean[a][0] / mean[a][1] - mean[b][0] / mean[b][1];
    return order === 'large' ? -d : d;
  });
  const place = new Int16Array(N);
  rank.forEach((g, k) => (place[g] = k));
  for (let i = 0; i < n; i++) group[i] = place[group[i]];

  const info = Array.from({ length: N }, () => ({ count: 0, minArea: Infinity, maxArea: 0, minWidth: Infinity, maxWidth: 0, sum: 0, gaps: [] }));
  for (let i = 0; i < n; i++) {
    const q = info[group[i]];
    q.count++;
    q.sum += areas[i];
    q.minArea = Math.min(q.minArea, areas[i]);
    q.maxArea = Math.max(q.maxArea, areas[i]);
    q.minWidth = Math.min(q.minWidth, strokes[i].widthMm);
    q.maxWidth = Math.max(q.maxWidth, strokes[i].widthMm);
    let g = want;
    for (const [j, gap] of near[i]) if (group[j] === group[i] && gap < g) g = gap;
    q.gaps.push(g);
  }
  return {
    group,
    info: info.map(({ gaps, sum, ...q }) => ({ ...q, meanArea: q.count ? sum / q.count : 0, touching: gaps.filter((g) => g < 1.5).length, crowded: gaps.filter((g) => g < want).length, gapTypical: gaps.sort((a, b) => a - b)[gaps.length >> 1] ?? want })),
  };
}
