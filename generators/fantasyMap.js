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

  // Fjell: poisson-aktig spredning i høylandet, tegnet som små topper med skygge til høyre
  const mountains = [];
  const peaks = [];
  const high = sea + (1 - sea) * 0.35;
  const tries = Math.round(b.w * b.h * 0.02 * p.mountainDensity);
  for (let t = 0; t < tries; t++) {
    const x = rng.range(b.x + 4, b.x + b.w - 4);
    const y = rng.range(b.y + 6, b.y + b.h - 2);
    const h = H(x, y);
    if (h < high + rng.range(0, 0.15)) continue;
    const size = 2.5 + Math.min(4, (h - high) * 14) * rng.range(0.7, 1.2);
    if (peaks.some(([px, py, ps]) => Math.abs(px - x) < (ps + size) * 0.55 && Math.abs(py - y) < (ps + size) * 0.45)) continue;
    peaks.push([x, y, size]);
  }
  peaks.sort((a, c) => a[1] - c[1]);
  for (const [x, y, size] of peaks) {
    const w = size * 0.75;
    const top = [x + rng.range(-0.15, 0.15) * w, y - size];
    mountains.push([[x - w, y], [x - w * 0.45, y - size * 0.55], top, [x + w * 0.4, y - size * 0.5], [x + w, y]]);
    // Skygge: korte streker parallelt med høyre flanke
    for (let k = 1; k <= 3; k++) {
      const f = k / 4.2;
      mountains.push([[top[0] + (x + w - top[0]) * f * 0.35, top[1] + (y - top[1]) * f * 0.9], [top[0] + (x + w - top[0]) * (0.25 + f * 0.6), y - 0.2]]);
    }
  }

  // Elver: fra høye punkter, bratteste vei ned til havet
  const rivers = [];
  const starts = peaks.slice().sort(() => rng.random() - 0.5).slice(0, Math.round(p.riverCount) * 2);
  for (const [sx, sy] of starts) {
    if (rivers.length >= Math.round(p.riverCount)) break;
    let x = sx + rng.range(-1, 1);
    let y = sy + 1;
    const path = [[x, y]];
    for (let step = 0; step < 900; step++) {
      const e = 0.8;
      const gx = H(x + e, y) - H(x - e, y);
      const gy = H(x, y + e) - H(x, y - e);
      const gl = Math.hypot(gx, gy);
      if (gl < 1e-4) break; // flatt platå: elva gir opp (forkastes under)
      const wob = noise.simplex2(x * 0.08, y * 0.08) * 0.6;
      const dx = -gx / gl;
      const dy = -gy / gl;
      x += (dx * Math.cos(wob) - dy * Math.sin(wob)) * 0.7;
      y += (dx * Math.sin(wob) + dy * Math.cos(wob)) * 0.7;
      path.push([x, y]);
      if (H(x, y) < sea || x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) break;
    }
    if (H(x, y) < sea && path.length > 25) rivers.push(...clipPolyline(chaikin(simplify(path, 0.3), 2), b));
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
