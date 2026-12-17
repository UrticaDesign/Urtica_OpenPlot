// generators/fantasyMap.js
// Fiktive fantasikart og øyriker (Kategori 12 #2): fBm-støy med fall mot havet, kystlinjer med
// marching squares, sjøkartbølger langs kysten, håndtegnede fjell med skygge på én side, elver
// fra fjellene til havet, skogklynger, kompassrose, kurslinjer og oppdiktede stedsnavn.

import { sampleGrid } from '../core/edgeTrace.js';
import { isolines, polygonArea } from '../core/marchingSquares.js';
import { chaikin, simplify } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { textPolylines, textWidth } from '../core/strokeFont.js';

export const meta = {
  id: 'fantasyMap',
  name: 'Fantasikart og øyriker',
  category: 'Prosedyrelle verdener',
  params: [
    { key: 'islandShape', label: 'Land', type: 'select', options: ['single-island', 'archipelago', 'continent', 'fjord-coast'], labels: { 'single-island': 'Én øy', archipelago: 'Øygruppe', continent: 'Kontinent', 'fjord-coast': 'Fjordkyst' }, default: 'single-island' },
    { key: 'noiseScale', label: 'Formstørrelse (små ← → store)', reverse: true, type: 'range', min: 0.005, max: 0.04, step: 0.001, default: 0.014 },
    { key: 'seaLevel', label: 'Havnivå', type: 'range', min: 0.25, max: 0.65, step: 0.01, default: 0.45 },
    { key: 'waterRipples', label: 'Bølgelinjer langs kysten', type: 'range', min: 0, max: 8, step: 1, default: 4 },
    { key: 'rippleSpacingMm', label: 'Avstand mellom bølgelinjer (mm)', type: 'range', min: 0.6, max: 4, step: 0.1, default: 1.4, showIf: (p) => p.waterRipples > 0 },
    { key: 'mountainDensity', label: 'Fjell', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6 },
    { key: 'riverCount', label: 'Elver', type: 'range', min: 0, max: 15, step: 1, default: 6 },
    { key: 'forestDensity', label: 'Skog', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'showCompassRose', label: 'Kompassrose', type: 'checkbox', default: true },
    { key: 'showRhumbLines', label: 'Kurslinjer (som gamle sjøkart)', type: 'checkbox', default: true },
    { key: 'showFictionalLabels', label: 'Oppdiktede stedsnavn', type: 'checkbox', default: true },
    { key: 'showFrame', label: 'Ramme med gradmerker', type: 'checkbox', default: true },
  ],
};

const SYL_A = ['VAL', 'DOR', 'ASK', 'TOR', 'MAR', 'EL', 'SKAR', 'BRE', 'HAV', 'LYS', 'NOR', 'ULV', 'RAV', 'SOL', 'MYR', 'KVI', 'GAR', 'FRØ', 'TIND', 'ISA'];
const SYL_B = ['HEIM', 'STAD', 'VIK', 'NES', 'BORG', 'LUND', 'DAL', 'FJORD', 'ØY', 'HOLM', 'SUND', 'BU', 'MO', 'BERG', 'VOLL', 'ÅS', 'RUD', 'ODDEN'];
const name = (rng) => rng.pick(SYL_A) + (rng.bool(0.3) ? rng.pick(['A', 'E', 'I', 'O']) : '') + rng.pick(SYL_B);

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = Math.min(b.w, b.h) / 2;
  const s = p.noiseScale;
  const centers = p.islandShape === 'archipelago' ? Array.from({ length: rng.int(4, 7) }, () => [cx + rng.range(-0.6, 0.6) * b.w / 2, cy + rng.range(-0.6, 0.6) * b.h / 2, rng.range(0.25, 0.5) * R]) : null;
  const height = (x, y) => {
    const n = 0.5 + 0.5 * noise.fbm2(x * s, y * s, { octaves: 5, persistence: 0.5 }) * 1.6;
    const dx = (x - cx) / (b.w / 2);
    const dy = (y - cy) / (b.h / 2);
    if (p.islandShape === 'single-island') return n * 0.75 + 0.55 - 0.85 * (dx * dx + dy * dy);
    if (p.islandShape === 'continent') return n * 0.8 + 0.45 - 0.35 * (dx * dx + dy * dy) ** 1.5;
    if (p.islandShape === 'fjord-coast') {
      // Land til venstre, fjorder skåret inn med rygget støy
      const ridged = Math.abs(noise.simplex2(x * s * 0.6, y * s * 2.4));
      return n * 0.6 + 0.7 - (dx + 1) * 0.55 - (ridged < 0.18 ? (0.18 - ridged) * 2.2 : 0);
    }
    let best = 0;
    for (const [px, py, pr] of centers) {
      const d = Math.hypot(x - px, y - py) / pr;
      best = Math.max(best, 1 - d * d);
    }
    return n * 0.7 + best * 0.6 - 0.2;
  };
  const res = Math.max(0.6, Math.min(b.w, b.h) / 220);
  const pad = res * 2;
  const grid = sampleGrid({ x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad }, res, height);
  const sea = p.seaLevel;
  const H = (x, y) => {
    const i = Math.max(0, Math.min(grid.cols - 1, Math.round((x - grid.x0) / res - 0.5)));
    const j = Math.max(0, Math.min(grid.rows - 1, Math.round((y - grid.y0) / res - 0.5)));
    return grid.data[j * grid.cols + i];
  };
  // Klipp først (rutenettet går litt utenfor arket), så forenkle og glatt hver bit
  const smooth = (pl) => clipPolyline(pl, b).map((q) => (q.length > 3 ? chaikin(simplify(q, res * 0.3), 2) : q));
  const contour = (level, minArea = 4) => {
    const out = [];
    for (const pl of isolines(grid, level)) if (pl.length > 3 && Math.abs(polygonArea(pl)) >= minArea) out.push(...smooth(pl));
    return out;
  };

  const coast = contour(sea, 6);
  const ripples = [];
  if (p.waterRipples > 0) {
    // Avstand fra land (to-pass chamfer-avstand i mm), så kotelinjer av avstanden = bølger som følger kysten
    const { cols, rows } = grid;
    const dist = new Float32Array(cols * rows);
    for (let i = 0; i < dist.length; i++) dist[i] = grid.data[i] >= sea ? 0 : 1e9;
    const d1 = res;
    const d2 = res * Math.SQRT2;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        let v = dist[k];
        if (i > 0) v = Math.min(v, dist[k - 1] + d1);
        if (j > 0) {
          v = Math.min(v, dist[k - cols] + d1);
          if (i > 0) v = Math.min(v, dist[k - cols - 1] + d2);
          if (i < cols - 1) v = Math.min(v, dist[k - cols + 1] + d2);
        }
        dist[k] = v;
      }
    for (let j = rows - 1; j >= 0; j--)
      for (let i = cols - 1; i >= 0; i--) {
        const k = j * cols + i;
        let v = dist[k];
        if (i < cols - 1) v = Math.min(v, dist[k + 1] + d1);
        if (j < rows - 1) {
          v = Math.min(v, dist[k + cols] + d1);
          if (i < cols - 1) v = Math.min(v, dist[k + cols + 1] + d2);
          if (i > 0) v = Math.min(v, dist[k + cols - 1] + d2);
        }
        dist[k] = v;
      }
    // Negativ avstand slik at «innsiden» (nær land) er høyest, som for vanlige koter
    const dgrid = { ...grid, data: dist.map((v) => -v) };
    const gap = p.rippleSpacingMm ?? 1.4;
    for (let k = 1; k <= Math.round(p.waterRipples); k++) {
      for (const pl of isolines(dgrid, -k * gap * (1 + k * 0.08), { padValue: -1e9 })) {
        if (pl.length > 3 && Math.abs(polygonArea(pl)) >= 4 + k * 3) ripples.push(...smooth(pl));
      }
    }
  }

  // Fjell: tette fjellkjeder i høylandet, tegnet bakfra og fram slik at fjellene foran dekker
  // dem bak. Lyssiden til venstre er åpen, skyggesiden til høyre skraveres, de høyeste får snø.
  const mountains = [];
  const peaks = [];
  const high = sea + (1 - sea) * 0.38;
  const tries = Math.round(b.w * b.h * 0.035 * p.mountainDensity);
  for (let t = 0; t < tries; t++) {
    const x = rng.range(b.x + 4, b.x + b.w - 4);
    const y = rng.range(b.y + 6, b.y + b.h - 2);
    const h = H(x, y);
    if (h < high + rng.range(0, 0.1)) continue;
    const size = 2.6 + Math.min(6, (h - high) * 18) * rng.range(0.75, 1.2);
    if (peaks.some(([px, py, ps]) => Math.abs(px - x) < (ps + size) * 0.33 && Math.abs(py - y) < (ps + size) * 0.22)) continue;
    peaks.push([x, y, size, h]);
  }
  // Åser i overgangen mellom lavland og fjell
  const hills = [];
  for (let t = 0; t < tries * 0.6; t++) {
    const x = rng.range(b.x + 4, b.x + b.w - 4);
    const y = rng.range(b.y + 6, b.y + b.h - 2);
    const h = H(x, y);
    if (h < high - 0.08 || h >= high + 0.02) continue;
    const size = rng.range(1.6, 2.6);
    if (peaks.some(([px, py, ps]) => Math.hypot(px - x, py - y) < ps * 0.9) || hills.some(([px, py]) => Math.hypot(px - x, py - y) < 4)) continue;
    hills.push([x, y, size]);
  }
  const occluders = [];
  const pip = (x, y, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const hidden = (x, y) => occluders.some((o) => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1 && pip(x, y, o.poly));
  // Tegner en linje, men bare bitene som ikke ligger bak et fjell foran
  const drawVisible = (pl, target) => {
    const pts = [];
    for (let i = 0; i + 1 < pl.length; i++) {
      const [ax, ay] = pl[i], [bx, by] = pl[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.3));
      for (let k = i ? 1 : 0; k <= n; k++) pts.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
    }
    let cur = [];
    for (const q of pts) {
      if (!hidden(q[0], q[1])) cur.push(q);
      else { if (cur.length > 1) target.push(simplify(cur, 0.05)); cur = []; }
    }
    if (cur.length > 1) target.push(simplify(cur, 0.05));
  };
  const addOccluder = (poly) => {
    const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]);
    occluders.push({ poly, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
  };
  const symbols = [
    ...peaks.map(([x, y, size, h]) => ({ kind: 'm', x, y, size, h })),
    ...hills.map(([x, y, size]) => ({ kind: 'h', x, y, size })),
  ].sort((a, c) => c.y - a.y); // forfra (nederst på kartet) og bakover
  for (const m of symbols) {
    const { x, y, size } = m;
    if (m.kind === 'h') {
      // Ås: en lav bue med et par skyggestreker
      const w = size * 1.3;
      const arc = [];
      for (let k = 0; k <= 10; k++) {
        const a = Math.PI + (k / 10) * Math.PI;
        arc.push([x + w * Math.cos(a), y + size * 0.55 * Math.sin(a)]);
      }
      drawVisible(arc, mountains);
      for (let k = 1; k <= 2; k++) drawVisible([[x + w * (0.2 + k * 0.22), y - size * 0.4 * (1 - k * 0.3)], [x + w * (0.1 + k * 0.22), y - 0.1]], mountains);
      addOccluder([...arc, [x + w, y + 0.2], [x - w, y + 0.2]]);
      continue;
    }
    const w = size * rng.range(0.7, 0.95);
    const tx = x + rng.range(-0.18, 0.18) * w;
    const top = [tx, y - size];
    const twin = rng.random() < 0.3;
    // Omriss: venstre flanke med en skulder, toppen (eventuelt to topper), høyre flanke
    const left = [[x - w, y], [x - w * 0.55, y - size * rng.range(0.4, 0.55)], [tx - w * 0.2, y - size * 0.82]];
    const right = twin
      ? [[tx + w * 0.22, y - size * 0.72], [tx + w * 0.42, y - size * 0.86], [x + w * 0.62, y - size * 0.45], [x + w, y]]
      : [[x + w * 0.45, y - size * rng.range(0.45, 0.6)], [x + w, y]];
    const outline = [...left, top, ...right];
    drawVisible(outline, mountains);
    // Midtrygg fra toppen ned mot foten
    const ridgeEnd = [tx + w * 0.12, y - size * 0.05];
    drawVisible([top, [tx + w * 0.05, y - size * 0.55], ridgeEnd], mountains);
    // Skravering på skyggesiden: streker fra ryggen ut mot høyre flanke
    const strokes = Math.max(3, Math.round(size * 0.9));
    const along = (pl, f) => {
      const L = [];
      let tot = 0;
      for (let i = 1; i < pl.length; i++) { const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); L.push(d); tot += d; }
      let r = f * tot;
      for (let i = 1; i < pl.length; i++) {
        if (r <= L[i - 1]) { const t = r / (L[i - 1] || 1); return [pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * t, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * t]; }
        r -= L[i - 1];
      }
      return pl[pl.length - 1];
    };
    const ridge = [top, [tx + w * 0.05, y - size * 0.55], ridgeEnd];
    const flank = [top, ...right];
    for (let k = 1; k <= strokes; k++) {
      const f = k / (strokes + 1);
      const a = along(ridge, f * 0.95), c = along(flank, Math.min(0.98, f * 1.05));
      drawVisible([[a[0] + 0.25, a[1] + 0.15], [c[0] - 0.2, c[1] + 0.05]], mountains);
    }
    // Snø på de høyeste: en takket snøgrense
    if (m.h > high + (1 - high) * 0.45) {
      const sy = y - size * 0.68;
      const lx = tx - (w * 0.2 + (x - w * 0.55 - (tx - w * 0.2)) * 0) - w * 0.28, rx = tx + w * 0.3;
      const zig = [];
      const n = 5;
      for (let k = 0; k <= n; k++) zig.push([lx + ((rx - lx) * k) / n, sy + (k % 2 ? 0.9 : 0) + rng.range(-0.2, 0.2)]);
      drawVisible(zig, mountains);
    }
    addOccluder([...outline, [x + w, y + 0.3], [x - w, y + 0.3]]);
  }

  // Elver: fra fjellene ned til havet langs avstanden til kysten (ingen groper å bli fanget i).
  // Elver som møter en annen elv, renner sammen med den.
  const rivers = [];
  {
    const { cols, rows } = grid;
    const land = new Float32Array(cols * rows);
    for (let i = 0; i < land.length; i++) land[i] = grid.data[i] >= sea ? 1e9 : 0;
    const d1 = res, d2 = res * Math.SQRT2;
    for (let pass = 0; pass < 2; pass++) {
      const fwd = pass === 0;
      for (let jj = 0; jj < rows; jj++)
        for (let ii = 0; ii < cols; ii++) {
          const j = fwd ? jj : rows - 1 - jj, i = fwd ? ii : cols - 1 - ii;
          const k = j * cols + i;
          let v = land[k];
          const sgn = fwd ? -1 : 1;
          const i2 = i + sgn, j2 = j + sgn;
          if (i2 >= 0 && i2 < cols) v = Math.min(v, land[k + sgn] + d1);
          if (j2 >= 0 && j2 < rows) {
            v = Math.min(v, land[k + sgn * cols] + d1);
            if (i2 >= 0 && i2 < cols) v = Math.min(v, land[k + sgn * cols + sgn] + d2);
            if (i - sgn >= 0 && i - sgn < cols) v = Math.min(v, land[k + sgn * cols - sgn] + d2);
          }
          land[k] = v;
        }
    }
    const used = new Uint8Array(cols * rows);
    const want = Math.round(p.riverCount);
    // Kilder: i foten av fjellene (der elvene kommer til syne), langt fra kysten
    const srcs = [];
    for (let t = 0; t < 3000 && srcs.length < want * 6; t++) {
      const x = rng.range(b.x + 5, b.x + b.w - 5), y = rng.range(b.y + 5, b.y + b.h - 5);
      const h = H(x, y);
      if (h < high - 0.06 || h > high + 0.03) continue;
      srcs.push([x, y]);
    }
    let made = 0;
    for (const [sx, sy] of srcs) {
      if (made >= want) break;
      let i = Math.round((sx - grid.x0) / res - 0.5), j = Math.round((sy - grid.y0) / res - 0.5);
      if (i < 1 || j < 1 || i >= cols - 1 || j >= rows - 1) continue;
      if (land[j * cols + i] < 15) continue; // for nær kysten
      if (used[j * cols + i]) continue;
      const path = [];
      let joined = false;
      for (let step = 0; step < 4000; step++) {
        const k = j * cols + i;
        path.push([grid.x0 + (i + 0.5) * res, grid.y0 + (j + 0.5) * res]);
        if (land[k] <= 0) break;
        if (used[k] && step > 3) { joined = true; break; }
        let best = null, bv = Infinity;
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) {
            if (!di && !dj) continue;
            const ni = i + di, nj = j + dj;
            if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
            const nv = land[nj * cols + ni];
            if (nv >= land[k]) continue;
            const wob = nv + res * 1.6 * noise.simplex2(ni * res * 0.05 + 7, nj * res * 0.05 - 3);
            if (wob < bv) { bv = wob; best = [ni, nj]; }
          }
        if (!best) break;
        [i, j] = best;
      }
      if (path.length < 20) continue;
      made++;
      for (const [px, py] of path) {
        const ii = Math.round((px - grid.x0) / res - 0.5), jj = Math.round((py - grid.y0) / res - 0.5);
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = (jj + dj) * cols + ii + di; if (q >= 0 && q < used.length) used[q] = 1; }
      }
      void joined;
      const smoothPath = chaikin(simplify(path, res * 0.8), 3);
      // Elver skjules bak fjellsymbolene
      const vis = [];
      drawVisible(smoothPath, vis);
      for (const pl of vis) rivers.push(...clipPolyline(pl, b));
    }
  }

  // Skog: klynger av små trekroner i lavlandet, styrt av en egen støy
  const forest = [];
  if (p.forestDensity > 0) {
    const step = 2.6;
    for (let y = b.y + 3; y < b.y + b.h - 1; y += step * 0.8) {
      for (let x = b.x + 2 + ((y / step) % 2) * step * 0.5; x < b.x + b.w - 2; x += step) {
        const h = H(x, y);
        if (h < sea + 0.04 || h > high) continue;
        if (noise.noise01(x * 0.03 + 50, y * 0.03, { octaves: 2 }) > 0.22 + p.forestDensity * 0.32) continue;
        if (peaks.some(([px, py, ps]) => Math.hypot(px - x, py - y) < ps)) continue;
        const jx = x + rng.range(-0.6, 0.6);
        const jy = y + rng.range(-0.5, 0.5);
        const r = rng.range(0.75, 1.05);
        // Trekrone som en halvsirkel med stamme
        const crown = [];
        for (let k = 0; k <= 8; k++) {
          const a = Math.PI + (k / 8) * Math.PI;
          crown.push([jx + r * Math.cos(a), jy + r * Math.sin(a) * 1.2]);
        }
        crown.push([jx - r, jy]);
        forest.push(crown, [[jx, jy], [jx, jy + 0.7]]);
      }
    }
  }

  // Kompass, kurslinjer, navn og ramme
  const deco = [];
  const isSea = (x, y) => H(x, y) < sea - 0.02;
  let rose = null;
  if (p.showCompassRose || p.showRhumbLines) {
    const rr = Math.min(16, R * 0.18);
    const cand = [[b.x + rr + 6, b.y + b.h - rr - 6], [b.x + b.w - rr - 6, b.y + b.h - rr - 6], [b.x + rr + 6, b.y + rr + 8], [b.x + b.w - rr - 6, b.y + rr + 8]];
    rose = cand.map((c) => [c, [0, 0.5, 1].reduce((n, f) => n + (isSea(c[0] + (f - 0.5) * rr, c[1]) ? 1 : 0) + (isSea(c[0], c[1] + (f - 0.5) * rr) ? 1 : 0), 0)]).sort((a, c) => c[1] - a[1])[0][0];
    rose.push(rr);
  }
  if (p.showRhumbLines && rose) {
    const [rx, ry] = rose;
    const L = Math.hypot(b.w, b.h);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const pts = [];
      for (let t = rose[2] * 1.1; t < L; t += 0.8) pts.push([rx + Math.cos(a) * t, ry + Math.sin(a) * t]);
      let cur = [];
      for (const q of pts) {
        if (isSea(q[0], q[1]) && q[0] > b.x && q[0] < b.x + b.w && q[1] > b.y && q[1] < b.y + b.h) cur.push(q);
        else {
          if (cur.length > 1) deco.push([cur[0], cur[cur.length - 1]]);
          cur = [];
        }
      }
      if (cur.length > 1) deco.push([cur[0], cur[cur.length - 1]]);
    }
  }
  if (p.showCompassRose && rose) {
    const [rx, ry, rr] = rose;
    const circ = (r) => Array.from({ length: 73 }, (_, k) => [rx + r * Math.cos((k / 72) * Math.PI * 2), ry + r * Math.sin((k / 72) * Math.PI * 2)]);
    deco.push(circ(rr * 0.55), circ(rr * 0.6));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
      const len = k % 2 ? rr * 0.7 : rr;
      const side = rr * (k % 2 ? 0.1 : 0.15);
      const tip = [rx + Math.cos(a) * len, ry + Math.sin(a) * len];
      const l = [rx + Math.cos(a - Math.PI / 2) * side, ry + Math.sin(a - Math.PI / 2) * side];
      const r2 = [rx + Math.cos(a + Math.PI / 2) * side, ry + Math.sin(a + Math.PI / 2) * side];
      deco.push([l, tip, r2]);
      if (k % 2 === 0) deco.push([[rx, ry], tip]);
    }
    deco.push(...textPolylines('N', rx, ry - rr - 1.2, Math.max(2.5, rr * 0.22), { align: 'center' }));
  }
  if (p.showFictionalLabels) {
    // Navnet på landet i den største landmassen, noen byer ved kysten og et hav
    const taken = [];
    const free = (x0, y0, x1, y1) => !taken.some((r) => x0 < r[2] && x1 > r[0] && y0 < r[3] && y1 > r[1]) && x0 > b.x && x1 < b.x + b.w && y0 > b.y && y1 < b.y + b.h;
    const put = (txt, x, y, size, spacing = 0.2) => {
      const w = textWidth(txt, size) + spacing * size * (txt.length - 1);
      if (!free(x - w / 2, y - size, x + w / 2, y + 0.5)) return false;
      deco.push(...textPolylines(txt, x, y, size, { align: 'center', letterSpacing: spacing * size }));
      taken.push([x - w / 2 - 1, y - size - 1, x + w / 2 + 1, y + 1]);
      return true;
    };
    let best = null;
    for (let t = 0; t < 300; t++) {
      const x = rng.range(b.x + 10, b.x + b.w - 10);
      const y = rng.range(b.y + 10, b.y + b.h - 10);
      const h = H(x, y);
      if (h > sea + 0.05 && h < high && (!best || h + rng.range(0, 0.05) > best[2] - 0.02) && !peaks.some(([px, py]) => Math.hypot(px - x, py - y) < 6)) best = [x, y, h];
    }
    if (best) put(name(rng), best[0], best[1], Math.max(3.5, R * 0.05), 0.6);
    let towns = 0;
    for (let t = 0; t < 400 && towns < 7; t++) {
      const x = rng.range(b.x + 8, b.x + b.w - 8);
      const y = rng.range(b.y + 8, b.y + b.h - 8);
      const h = H(x, y);
      if (h < sea + 0.005 || h > sea + 0.06) continue;
      const nm = name(rng);
      if (!put(nm, x, y - 1.6, 2.2, 0.15)) continue;
      deco.push(Array.from({ length: 13 }, (_, k) => [x + 0.7 * Math.cos((k / 12) * Math.PI * 2), y + 0.7 * Math.sin((k / 12) * Math.PI * 2)]));
      towns++;
    }
    for (let t = 0; t < 200; t++) {
      const x = rng.range(b.x + 20, b.x + b.w - 20);
      const y = rng.range(b.y + 15, b.y + b.h - 10);
      if (!isSea(x, y) || !isSea(x - 15, y) || !isSea(x + 15, y)) continue;
      if (put(`${rng.pick(['DET', 'NORDRE', 'SØNDRE', 'STILLE', 'KALDE', 'GRÅ'])} HAV`, x, y, 3, 0.5)) break;
    }
  }
  if (p.showFrame) {
    deco.push([[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y]]);
    const tick = Math.max(8, Math.round(Math.min(b.w, b.h) / 12));
    for (let x = b.x + tick; x < b.x + b.w - 1; x += tick) deco.push([[x, b.y], [x, b.y + 1.5]], [[x, b.y + b.h], [x, b.y + b.h - 1.5]]);
    for (let y = b.y + tick; y < b.y + b.h - 1; y += tick) deco.push([[b.x, y], [b.x + 1.5, y]], [[b.x + b.w, y], [b.x + b.w - 1.5, y]]);
  }

  return [
    { layerIndex: 0, name: 'Kyst', polylines: coast },
    { layerIndex: 1, name: 'Bølger og elver', polylines: [...ripples, ...rivers] },
    { layerIndex: 2, name: 'Fjell og skog', polylines: [...mountains, ...forest] },
    { layerIndex: 3, name: 'Tekst, kompass og ramme', polylines: deco },
  ].filter((l) => l.polylines.length);
}
