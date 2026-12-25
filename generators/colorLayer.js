// generators/colorLayer.js
// Fargelag (Urtica 25. des.): én av fargene i bildet, lagt på løst og upresist som med tusj eller
// fargeblyant. Flere fargelag legges under en presis strektegning (preciseLines). Hvert lag er et
// eget lag i lagstabelen, så strøk, vinkel, tetthet og farge kan endres for ett lag om gangen.

import { sampleGrid } from '../core/edgeTrace.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { hatchRegion } from '../core/hatching.js';
import { isolines } from '../core/marchingSquares.js';
import { distanceInside } from '../core/paintSegment.js';
import { length, resample, simplify } from '../core/polyline.js';
import { backgroundMask, findBackground, findPalette, paletteIndex, toLab } from '../core/imagePalette.js';

export const meta = {
  id: 'colorLayer',
  name: 'Fargelag',
  category: 'Bilde: farge og strek i lag',
  usesImage: true,
  params: [
    { key: 'colorCount', label: 'Hvor mange farger bildet deles i', type: 'range', min: 1, max: 8, step: 1, default: 4, noRandom: true, stackShared: true, help: 'Gjelder alle fargelagene i stabelen, så de deler bildet mellom seg.' },
    { key: 'colorIndex', label: 'Fargen i dette laget (1 = lysest)', type: 'range', min: 1, max: 8, step: 1, default: 1, noRandom: true },
    { key: 'skipBackground', label: 'La jevn bakgrunn stå tom', type: 'checkbox', default: true, noRandom: true, stackShared: true },

    { type: 'heading', label: 'Fargeleggingen' },
    { key: 'strokeStyle', label: 'Strøkene', type: 'select', options: ['zigzag', 'hatch', 'cross', 'follow'], labels: { zigzag: 'Frem og tilbake uten løft (tusj)', hatch: 'Parallelle strøk', cross: 'Kryssede strøk', follow: 'Følger formen (konturer innover)' }, default: 'zigzag' },
    { key: 'spacingMm', label: 'Avstand mellom strøkene (mm)', type: 'range', min: 0.3, max: 8, step: 0.05, default: 1.1 },
    { key: 'angleDeg', label: 'Vinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: -52, showIf: { strokeStyle: '!follow' } },
    { key: 'looseness', label: 'Hvor løst det fargelegges (presist ← → løst)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, help: 'Løst: kantene forenkles, og strøkene bommer litt, går over kanten eller slutter før den.' },
    { key: 'spillMm', label: 'Over kanten (+) eller innenfor (−) (mm)', type: 'range', min: -4, max: 6, step: 0.1, default: 0.4 },
    { key: 'shiftXMm', label: 'Forskyv fargen sidelengs (mm)', type: 'range', min: -10, max: 10, step: 0.1, default: 0, help: 'Som et trykk der fargen ikke treffer streken helt.' },
    { key: 'shiftYMm', label: 'Forskyv fargen opp/ned (mm)', type: 'range', min: -10, max: 10, step: 0.1, default: 0 },

    { type: 'heading', label: 'Lys og skygge' },
    { key: 'highlights', label: 'La gjenskinn stå åpne', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'shade', label: 'Ekstra strøk i skyggene', type: 'range', min: 0, max: 1, step: 0.01, default: 0.4 },
    { key: 'minPatchMm2', label: 'Minste fargeklatt (mm²)', type: 'range', min: 0, max: 200, step: 1, default: 6 },
  ],
};

export function generate({ boundsMm, params: p, imageSampler: img, rng, noise, progress }) {
  const loose = Math.max(0, Math.min(1, p.looseness));
  const res = 0.5;
  const ch = (c) => sampleGrid(boundsMm, res, (x, y) => img.sampleChannel(x, y, c));
  const g0 = ch('r');
  const { cols: W, rows: H, x0, y0 } = g0;
  const rgb = [g0.data, ch('g').data, ch('b').data].map((d) => gaussianBlur(d, W, H, 0.8));
  const lab = toLab(...rgb);
  progress?.(0.3);
  const n = W * H;
  const bg = p.skipBackground ? findBackground(lab, W, H) : null;
  const skip = backgroundMask(lab, W, H, bg);
  // Hvitt er papiret
  for (let i = 0; i < n; i++) if (lab[i * 3] > 95 && Math.hypot(lab[i * 3 + 1], lab[i * 3 + 2]) < 6) skip[i] = 1;
  const palette = findPalette(rgb, lab, skip, p.colorCount);
  const mine = Math.round(p.colorIndex) - 1;
  if (!palette[mine]) return [{ layerIndex: 0, name: `Farge ${mine + 1}`, polylines: [] }];

  // Masken for fargen, og lyset inne i den
  const mask = new Float32Array(n);
  const light = [];
  for (let i = 0; i < n; i++) {
    if (skip[i] || paletteIndex(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2], palette) !== mine) continue;
    mask[i] = 1;
    light.push(lab[i * 3]);
  }
  light.sort((a, b) => a - b);
  const q = (f) => light[Math.min(light.length - 1, Math.floor(light.length * f))] ?? 0;
  const mid = q(0.5);
  progress?.(0.5);

  // Løse kanter: masken glattes, og grensen flyttes ut eller inn
  const soft = gaussianBlur(mask, W, H, 0.7 + (loose * 1.6) / res);
  const solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) solid[i] = soft[i] > 0.5 - 0.12 * loose ? 1 : 0;
  dropSmall(solid, W, H, p.minPatchMm2 / (res * res));
  // Avstand til kanten i mm: positiv inne, negativ ute
  // (kanten av bildet regnes som utenfor i distanceInside, så feltet utenfor får luft rundt seg)
  const pad = Math.ceil(7 / res), PW = W + 2 * pad, PH = H + 2 * pad;
  const inv = new Uint8Array(PW * PH).fill(1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (solid[j * W + i]) inv[(j + pad) * PW + i + pad] = 0;
  const dIn = distanceInside(solid, W, H), outPad = distanceInside(inv, PW, PH);
  const dOut = (i) => outPad[(((i / W) | 0) + pad) * PW + (i % W) + pad];
  const dist = new Float32Array(n);
  for (let i = 0; i < n; i++) dist[i] = (solid[i] ? dIn[i] - 0.5 : 0.5 - dOut(i)) * res;
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = lab[i * 3];
  const softL = gaussianBlur(L, W, H, 1 + loose * 2);
  const at = (buf, x, y) => {
    const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res);
    return i < 0 || j < 0 || i >= W || j >= H ? null : buf[j * W + i];
  };

  const dx = p.shiftXMm, dy = p.shiftYMm;
  const hiLimit = p.highlights > 0 ? Math.max(mid + 6, mid + 45 * (1 - p.highlights)) : Infinity;
  const inside = (x, y) => {
    const d = at(dist, x - dx, y - dy);
    if (d === null) return false;
    const wave = loose * 0.9 * noise.simplex2(x * 0.09 + mine * 13, y * 0.09);
    return d > -p.spillMm + wave && at(softL, x - dx, y - dy) < hiLimit;
  };
  const rad = (p.angleDeg * Math.PI) / 180;
  const sp = Math.max(0.2, p.spacingMm);
  let out;
  if (p.strokeStyle === 'follow') out = followRings({ cols: W, rows: H, cellMm: res, x0: x0 + dx, y0: y0 + dy, data: dist }, sp, -p.spillMm, inside);
  else {
    out = hatch(boundsMm, rad, sp, inside, loose, rng, noise, p.strokeStyle === 'zigzag');
    if (p.strokeStyle === 'cross') out = out.concat(hatch(boundsMm, rad + 1.2, sp, inside, loose, rng, noise, false));
  }
  progress?.(0.8);
  if (p.shade > 0) {
    const limit = q(0.55 * p.shade);
    const dark = (x, y) => inside(x, y) && at(softL, x - dx, y - dy) < limit;
    out = out.concat(hatch(boundsMm, rad + (p.strokeStyle === 'cross' ? 0.6 : 0.45), sp * 1.1, dark, loose, rng, noise, p.strokeStyle === 'zigzag'));
  }
  progress?.(1);
  // Helt svart betyr «standardfarge» i lagstabelen, derfor nesten svart
  const color = palette[mine].hex === '#000000' ? '#010101' : palette[mine].hex;
  return [{ layerIndex: 0, name: `Farge ${mine + 1}`, color, polylines: out }];
}

/** Skravering med håndpreg; zigzag kobler nabostrøk til én strek uten løft. */
function hatch(bounds, angle, sp, test, loose, rng, noise, zigzag) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const jitter = () => (rng.random() - 0.35) * loose * sp * 1.6;
  const cx = bounds.x + bounds.w / 2, cy = bounds.y + bounds.h / 2, half = Math.hypot(bounds.w, bounds.h) / 2 + sp;
  const runs = hatchRegion(bounds, angle, sp, test, { sampleMm: 0.35, minRunMm: Math.max(0.5, sp * 0.5) })
    .map((run) => {
      let a = run[0], b = run[run.length - 1];
      const row = Math.round(((a[1] - cy) * c - (a[0] - cx) * s + half) / sp);
      if ((b[0] - a[0]) * c + (b[1] - a[1]) * s < 0) [a, b] = [b, a];
      // Endene bommer litt, og strøket ligger ikke helt på linje
      const e0 = jitter(), e1 = jitter(), o0 = (rng.random() - 0.5) * loose * sp * 0.5, o1 = (rng.random() - 0.5) * loose * sp * 0.5;
      a = [a[0] - c * e0 - s * o0, a[1] - s * e0 + c * o0];
      b = [b[0] + c * e1 - s * o1, b[1] + s * e1 + c * o1];
      return { a, b, row };
    })
    .filter((r) => (r.b[0] - r.a[0]) * c + (r.b[1] - r.a[1]) * s > 0.4);
  const wobble = (a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (loose < 0.02 || len < 4) return [a, b];
    const amp = loose * Math.min(0.5, len * 0.012), k = Math.max(2, Math.ceil(len / 3));
    const seed = rng.random() * 500;
    return Array.from({ length: k + 1 }, (_, i) => {
      const t = i / k, w = amp * noise.simplex2(seed, t * len * 0.05) * Math.sin(Math.PI * t) * 2;
      return [a[0] + (b[0] - a[0]) * t - s * w, a[1] + (b[1] - a[1]) * t + c * w];
    });
  };
  if (!zigzag) return runs.map((r) => wobble(r.a, r.b));

  const rows = new Map();
  for (const r of runs) {
    if (!rows.has(r.row)) rows.set(r.row, []);
    rows.get(r.row).push(r);
  }
  const out = [];
  for (const key of [...rows.keys()].sort((p, q) => p - q))
    for (const start of rows.get(key)) {
      if (start.used) continue;
      let r = start, row = key, forward = true;
      const pts = [];
      while (r) {
        r.used = true;
        pts.push(...wobble(forward ? r.a : r.b, forward ? r.b : r.a));
        const end = pts[pts.length - 1];
        forward = !forward;
        // Neste strøk må begynne like ved der dette sluttet, ellers løftes pennen
        let next = null, bd = sp * (2 + 1.5 * loose);
        for (const d of [1, 2]) {
          for (const cand of rows.get(row + d) || []) {
            const from = forward ? cand.a : cand.b;
            const dd = Math.hypot(from[0] - end[0], from[1] - end[1]);
            if (!cand.used && dd < bd) {
              bd = dd;
              next = cand;
            }
          }
          if (next) {
            row += d;
            break;
          }
        }
        r = next;
      }
      out.push(pts);
    }
  return out;
}

/** Konturlinjer innover fra kanten, klippet der laget skal stå åpent. */
function followRings(grid, sp, start, inside) {
  let max = 0;
  for (const v of grid.data) if (v > max) max = v;
  const out = [];
  for (let lv = start + sp * 0.4; lv < max; lv += sp)
    for (const ring of isolines(grid, lv, { padValue: -99 })) {
      let cur = [];
      const flush = () => {
        if (cur.length > 1 && length(cur) > sp) out.push(simplify(cur, 0.08));
        cur = [];
      };
      for (const q of resample(ring, 0.6)) inside(q[0], q[1]) ? cur.push(q) : flush();
      flush();
    }
  return out;
}

function dropSmall(mask, W, H, minCells) {
  const seen = new Uint8Array(mask.length);
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    const cells = [s];
    seen[s] = 1;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k], x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
        if (j >= 0 && j < mask.length && mask[j] && !seen[j]) {
          seen[j] = 1;
          cells.push(j);
        }
    }
    if (cells.length < minCells) for (const i of cells) mask[i] = 0;
  }
}
