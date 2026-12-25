// generators/truchet.js
// Truchet-fliser (Kategori 3 #4): kvadratiske fliser med kvartsirkelbuer (Smith), diagonaler, konsentriske
// buer, flerskala-fliser, trekanter med skravering, buer blandet med kryss (med vev-effekt), sekskantede
// Truchet-fliser og doble diagonaler. Orienteringen er tilfeldig eller styrt av støy.
// Variabelt fyll: tofarge-fyll som følger mønsteret (Smith-fliser kan alltid fargelegges med to farger),
// tilfeldig fyll av felt, og fyllets tetthet/vinkel kan variere over arket.

import { clipPolyline } from '../core/clipper.js';
import { patternFill, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';

const STYLE_LABELS = {
  'quarter-arcs': 'Kvartsirkler (Smith)',
  'concentric-arcs': 'Konsentriske buer',
  diagonals: 'Diagonaler',
  'multi-scale': 'Flerskala',
  triangular: 'Trekanter med skravering',
  'arcs-crosses': 'Buer og kryss (vev)',
  'hex-arcs': 'Sekskantede fliser med buer',
  'double-diagonals': 'Doble diagonaler',
  mixed: 'Blandet (buer, diagonaler og kryss)',
};
const ARC_STYLES = ['quarter-arcs', 'concentric-arcs', 'multi-scale', 'arcs-crosses', 'hex-arcs', 'mixed'];

export const meta = {
  id: 'truchet',
  name: 'Truchet-fliser',
  category: 'Geometri og matte',
  params: [
    { key: 'tileSizeMm', label: 'Flisstørrelse (mm)', type: 'range', min: 3, max: 40, step: 0.5, default: 10 },
    { key: 'style', label: 'Stil', type: 'select', options: Object.keys(STYLE_LABELS), labels: STYLE_LABELS, default: 'concentric-arcs' },
    { key: 'concentricCount', label: 'Antall buer per hjørne', type: 'range', min: 1, max: 8, step: 1, default: 3, showIf: { style: ['concentric-arcs', 'multi-scale'] } },
    { key: 'arcSegments', label: 'Punkter per bue', type: 'range', min: 6, max: 32, step: 1, default: 12, showIf: { style: ARC_STYLES } },
    { key: 'multiScaleLevels', label: 'Flerskala: nivåer', type: 'range', min: 1, max: 3, step: 1, default: 2, showIf: { style: 'multi-scale' } },
    { key: 'crossShare', label: 'Andel kryss-fliser', type: 'range', min: 0, max: 1, step: 0.01, default: 0.3, showIf: { style: ['arcs-crosses', 'hex-arcs', 'mixed'] } },
    { key: 'weaveGapMm', label: 'Vev: luke der linjer krysser (mm, 0 = ingen)', type: 'range', min: 0, max: 4, step: 0.1, default: 1.2, showIf: { style: ['arcs-crosses', 'hex-arcs', 'mixed'] } },
    { key: 'doubleGapPct', label: 'Doble diagonaler: avstand (% av flisen)', type: 'range', min: 5, max: 45, step: 1, default: 20, showIf: { style: 'double-diagonals' } },
    { key: 'orientationBias', label: 'Skjevhet i orienteringen', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'noiseControlled', label: 'Styr orienteringen med støy', type: 'checkbox', default: false },
    { key: 'noiseScale', label: 'Støyskala', type: 'range', min: 0.005, max: 0.2, step: 0.005, default: 0.04, showIf: { noiseControlled: true } },
    { key: 'hatchSpacingMm', label: 'Skravering: avstand (mm)', type: 'range', min: 0.5, max: 3, step: 0.05, default: 1, showIf: { style: 'triangular' } },
    { type: 'heading', label: 'Fyll' },
    { key: 'fillMode', label: 'Fyll', type: 'select', options: ['none', 'two-color', 'random'], labels: { none: 'Ingen fyll', 'two-color': 'Tofarge (følger mønsteret)', random: 'Tilfeldige felt' }, default: 'none' },
    { key: 'fillInvert', label: 'Bytt hvilken farge som fylles', type: 'checkbox', default: false, showIf: { fillMode: 'two-color' } },
    { key: 'fillShare', label: 'Andel felt som fylles', type: 'range', min: 0.05, max: 1, step: 0.01, default: 0.4, showIf: { fillMode: 'random' } },
    { key: 'fillPattern', label: 'Fyllmønster', type: 'select', options: [...FILL_PATTERNS, 'mixed'], labels: { ...FILL_LABELS, mixed: 'Blandet' }, default: 'parallel', showIf: { fillMode: '!none' } },
    { key: 'fillSpacingMm', label: 'Fyll: avstand (mm)', type: 'range', min: 0.3, max: 5, step: 0.05, default: 0.8, showIf: { fillMode: '!none' } },
    { key: 'fillVariation', label: 'Fyll: tetthet varierer over arket', type: 'select', options: ['none', 'noise', 'left-right', 'top-bottom', 'radial', 'random'], labels: { none: 'Lik overalt', noise: 'Støy (skyer)', 'left-right': 'Fra venstre mot høyre', 'top-bottom': 'Fra topp mot bunn', radial: 'Fra midten og ut', random: 'Tilfeldig per felt' }, default: 'none', showIf: { fillMode: '!none' } },
    { key: 'fillVariationAmount', label: 'Fyll: hvor mye tettheten varierer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6, showIf: { fillMode: '!none', fillVariation: '!none' } },
    { key: 'fillAngleDeg', label: 'Fyll: vinkel (grader)', type: 'range', min: 0, max: 180, step: 1, default: 45, showIf: { fillMode: '!none' } },
    { key: 'fillAngleFollows', label: 'Fyll: vinkelen følger flisens retning', type: 'checkbox', default: false, showIf: { fillMode: '!none' } },
    { key: 'fillAngleJitterDeg', label: 'Fyll: tilfeldig vinkelvariasjon (grader)', type: 'range', min: 0, max: 90, step: 1, default: 0, showIf: { fillMode: '!none' } },
    { key: 'fillOutline', label: 'Tegn linjene i tillegg til fyllet', type: 'checkbox', default: true, showIf: { fillMode: '!none' } },
    { type: 'heading', label: 'Lag' },
    { key: 'showTileGrid', label: 'Vis flisrutenett', type: 'checkbox', default: false },
    { key: 'separateLayers', label: 'Rutenett, skravering og fyll på egne lag', type: 'checkbox', default: true },
  ],
};

const H = Math.PI / 2;

export function generate(ctx) {
  const { boundsMm: b, params: p, rng, noise } = ctx;
  const own = ownFiller(ctx);
  const s = p.tileSizeMm;
  const main = [];
  const hatch = [];
  const grid = [];
  const regions = []; // { poly, color, cx, cy, angle }
  const flip = (x, y) => (p.noiseControlled ? noise.noise01(x * p.noiseScale, y * p.noiseScale) : rng.random()) < p.orientationBias;
  const segN = (r) => Math.max(3, Math.round(p.arcSegments * Math.min(1.5, r / (s / 2))));
  const arc = (cx, cy, r, a0, a1, n = segN(r)) =>
    Array.from({ length: n + 1 }, (_, k) => {
      const a = a0 + ((a1 - a0) * k) / n;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    });
  const gap = p.weaveGapMm || 0;
  // Linje med luke på midten (den som går «under» i vev-effekten)
  const gapped = (pts) => {
    if (gap <= 0) return [pts];
    const [a, c] = [pts[0], pts[pts.length - 1]];
    const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const t = Math.min(0.45, gap / 2 / L);
    return [[a, [mx - (c[0] - a[0]) * t, my - (c[1] - a[1]) * t]], [[mx + (c[0] - a[0]) * t, my + (c[1] - a[1]) * t], c]];
  };

  // --- Kvadratiske fliser ---
  const square = (x, y, size, i, j, depth) => {
    if (p.style === 'multi-scale' && depth < p.multiScaleLevels - 1 && rng.random() < 0.35) {
      const h = size / 2;
      for (const [dx, dy] of [[0, 0], [h, 0], [0, h], [h, h]]) square(x + dx, y + dy, h, i * 2 + dx / h, j * 2 + dy / h, depth + 1);
      return;
    }
    const f = flip(x + size / 2, y + size / 2);
    const par = (i + j) % 2;
    if (p.showTileGrid) grid.push([[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]]);
    let kind = p.style;
    if (p.style === 'arcs-crosses') kind = rng.random() < p.crossShare ? 'cross' : 'quarter-arcs';
    if (p.style === 'mixed') {
      const u = rng.random();
      kind = u < p.crossShare ? 'cross' : u < p.crossShare + (1 - p.crossShare) * 0.3 ? 'diagonals' : 'quarter-arcs';
    }
    const sq = [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
    if (kind === 'diagonals') {
      main.push(f ? [[x, y], [x + size, y + size]] : [[x + size, y], [x, y + size]]);
      // To trekanter; fargen sjakkrutes etter flis og retning
      const t1 = f ? [sq[0], sq[1], sq[2]] : [sq[1], sq[2], sq[3]];
      const t2 = f ? [sq[0], sq[2], sq[3]] : [sq[1], sq[3], sq[0]];
      regions.push({ poly: t1, color: par, angle: f ? Math.PI / 4 : -Math.PI / 4 }, { poly: t2, color: 1 - par, angle: f ? Math.PI / 4 : -Math.PI / 4 });
    } else if (kind === 'double-diagonals') {
      const g = size * (p.doubleGapPct / 100);
      if (f) main.push([[x + g, y], [x + size, y + size - g]], [[x, y + g], [x + size - g, y + size]]);
      else main.push([[x + size - g, y], [x, y + size - g]], [[x + size, y + g], [x + g, y + size]]);
      if (f) regions.push({ poly: [[x, y], [x + g, y], [x + size, y + size - g], [x + size, y + size], [x + size - g, y + size], [x, y + g]], color: par, angle: Math.PI / 4 },
        { poly: [[x + g, y], [x + size, y], [x + size, y + size - g]], color: 1 - par, angle: Math.PI / 4 },
        { poly: [[x, y + g], [x + size - g, y + size], [x, y + size]], color: 1 - par, angle: Math.PI / 4 });
      else regions.push({ poly: [[x + size - g, y], [x + size, y], [x + size, y + g], [x + g, y + size], [x, y + size], [x, y + size - g]], color: par, angle: -Math.PI / 4 },
        { poly: [[x, y], [x + size - g, y], [x, y + size - g]], color: 1 - par, angle: -Math.PI / 4 },
        { poly: [[x + size, y + g], [x + size, y + size], [x + g, y + size]], color: 1 - par, angle: -Math.PI / 4 });
    } else if (kind === 'triangular') {
      main.push(f ? [[x, y], [x + size, y + size]] : [[x + size, y], [x, y + size]]);
      const sp = p.hatchSpacingMm;
      for (let t = sp; t < size; t += sp) {
        if (f) hatch.push([[x + t, y], [x + size, y + size - t]]);
        else hatch.push([[x, y + t], [x + size - t, y + size]]);
      }
      const t2 = f ? [sq[0], sq[2], sq[3]] : [sq[0], sq[1], sq[3]];
      regions.push({ poly: t2, color: par, angle: f ? Math.PI / 4 : -Math.PI / 4 });
    } else if (kind === 'cross') {
      const h = size / 2;
      const over = [[x + h, y], [x + h, y + size]];
      const under = [[x, y + h], [x + size, y + h]];
      const swap = rng.random() < 0.5;
      main.push(swap ? under : over, ...gapped(swap ? over : under));
      // Fire kvadranter i sjakkmønster (passer med fargene i buefliser)
      regions.push(
        { poly: [[x, y], [x + h, y], [x + h, y + h], [x, y + h]], color: par, angle: 0 },
        { poly: [[x + h, y], [x + size, y], [x + size, y + h], [x + h, y + h]], color: 1 - par, angle: 0 },
        { poly: [[x + h, y + h], [x + size, y + h], [x + size, y + size], [x + h, y + size]], color: par, angle: 0 },
        { poly: [[x, y + h], [x + h, y + h], [x + h, y + size], [x, y + size]], color: 1 - par, angle: 0 });
    } else {
      // Buer om to motstående hjørner; f bytter hvilket par
      const count = kind === 'quarter-arcs' || kind === 'mixed' ? 1 : Math.round(p.concentricCount);
      const corners = f ? [[x, y, 0], [x + size, y + size, 2]] : [[x + size, y, 1], [x, y + size, 3]];
      for (const [cx, cy, q] of corners) for (let c = 1; c <= count; c++) main.push(arc(cx, cy, (size * c) / (count + 1), q * H, (q + 1) * H));
      // Fyllfelter: midtbåndet og kvartskivene (r = flis/2). Tofarge: midtbånd = (i+j+f) % 2.
      const c0 = (par + (f ? 1 : 0)) % 2;
      const half = size / 2;
      const n = segN(half);
      const discs = corners.map(([cx, cy, q]) => [[cx, cy], ...arc(cx, cy, half, q * H, (q + 1) * H, n)]);
      if (count === 1 || count % 2 === 1) {
        for (const d of discs) regions.push({ poly: d, color: 1 - c0, angle: (corners[0][2] * H) + Math.PI / 4 });
        const [A, B] = corners;
        const arcA = arc(A[0], A[1], half, A[2] * H, (A[2] + 1) * H, n);
        const arcB = arc(B[0], B[1], half, B[2] * H, (B[2] + 1) * H, n);
        // Midtbåndet: bue A, hjørnet uten bue, bue B, det andre hjørnet uten bue
        const other = f ? [[x, y + size], [x + size, y]] : [[x, y], [x + size, y + size]];
        regions.push({ poly: [...arcA, other[0], ...arcB, other[1]], color: c0, angle: f ? -Math.PI / 4 : Math.PI / 4 });
      } else {
        // Like mange buer: fyll annenhver ring innenfor halv flis
        for (const [cx, cy, q] of corners) {
          const radii = [0];
          for (let c = 1; c <= count; c++) { const r = (size * c) / (count + 1); if (r <= half + 1e-6) radii.push(r); }
          for (let k = 0; k + 1 < radii.length; k++) {
            const outer = arc(cx, cy, radii[k + 1], q * H, (q + 1) * H);
            const inner = radii[k] > 0 ? arc(cx, cy, radii[k], q * H, (q + 1) * H).reverse() : [[cx, cy]];
            regions.push({ poly: [...outer, ...inner], color: k % 2, angle: q * H + Math.PI / 4 });
          }
        }
      }
    }
  };

  // --- Sekskantede fliser (spiss opp). Hver flis har tre 120°-buer om annethvert hjørne. ---
  const hexTile = (cx, cy, a, row, col) => {
    const V = Array.from({ length: 6 }, (_, k) => {
      const ang = -Math.PI / 2 + (k * Math.PI) / 3;
      return [cx + a * Math.cos(ang), cy + a * Math.sin(ang)];
    });
    if (p.showTileGrid) grid.push([...V, V[0]]);
    const M = V.map((v, k) => [(v[0] + V[(k + 1) % 6][0]) / 2, (v[1] + V[(k + 1) % 6][1]) / 2]);
    if (p.style === 'hex-arcs' && rng.random() < p.crossShare) {
      // Tre rette linjer gjennom midten; to av dem får luke (vev)
      const order = [0, 1, 2].sort(() => rng.random() - 0.5);
      order.forEach((k, idx) => {
        const seg = [M[k], M[k + 3]];
        if (idx === 0) main.push(seg); else main.push(...gapped(seg));
      });
      for (let k = 0; k < 6; k++) regions.push({ poly: [[cx, cy], M[(k + 5) % 6], V[k], M[k]], color: k % 2, angle: (k * Math.PI) / 3 });
      return;
    }
    const f = flip(cx, cy) ? 1 : 0;
    const r = a / 2;
    const used = [];
    for (let t = 0; t < 3; t++) {
      const vi = (2 * t + 1 + f) % 6; // hjørnet mellom kant vi-1 og vi
      const v = V[vi];
      const m1 = M[(vi + 5) % 6], m2 = M[vi];
      const a1 = Math.atan2(m1[1] - v[1], m1[0] - v[0]);
      let a2 = Math.atan2(m2[1] - v[1], m2[0] - v[0]);
      while (a2 < a1) a2 += Math.PI * 2;
      if (a2 - a1 > Math.PI) a2 -= Math.PI * 2;
      const pts = arc(v[0], v[1], r, a1, a2);
      main.push(pts);
      regions.push({ poly: [v, ...pts], color: 1, angle: a1 + (a2 - a1) / 2 });
      used.push(pts);
    }
    const mid = [];
    for (const pts of used) mid.push(...pts);
    regions.push({ poly: mid, color: 0, angle: 0 });
  };

  if (p.style === 'hex-arcs') {
    const a = s / Math.sqrt(3); // flat-til-flat = s
    const dy = 1.5 * a;
    const rows = Math.ceil(b.h / dy) + 2;
    const cols = Math.ceil(b.w / s) + 2;
    for (let j = -1; j < rows; j++) for (let i = -1; i < cols; i++) {
      const cx = b.x + i * s + (j % 2 ? s / 2 : 0);
      const cy = b.y + j * dy;
      hexTile(cx, cy, a, j, i);
    }
  } else {
    const cols = Math.max(1, Math.floor(b.w / s));
    const rows = Math.max(1, Math.floor(b.h / s));
    const ox = b.x + (b.w - cols * s) / 2;
    const oy = b.y + (b.h - rows * s) / 2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) square(ox + i * s, oy + j * s, s, i, j, 0);
  }

  // --- Fyll ---
  const fill = [];
  if (p.fillMode && p.fillMode !== 'none') {
    const want = p.fillInvert ? 0 : 1;
    const amt = p.fillVariationAmount ?? 0.6;
    const vary = (x, y) => {
      const u = (x - b.x) / b.w, v = (y - b.y) / b.h;
      switch (p.fillVariation) {
        case 'noise': return noise.noise01(x * 0.02 + 7, y * 0.02 + 3);
        case 'left-right': return u;
        case 'top-bottom': return v;
        case 'radial': return Math.min(1, Math.hypot(u - 0.5, v - 0.5) * 2);
        case 'random': return rng.random();
        default: return 0.5;
      }
    };
    for (const r of regions) {
      if (p.fillMode === 'two-color' ? r.color !== want : rng.random() > p.fillShare) continue;
      let mx = 0, my = 0;
      for (const [x, y] of r.poly) { mx += x; my += y; }
      mx /= r.poly.length; my /= r.poly.length;
      const t = p.fillVariation === 'none' ? 0.5 : vary(mx, my);
      const sp = Math.max(0.25, p.fillSpacingMm * (1 + amt * (t - 0.5) * 2.4));
      let ang = (p.fillAngleDeg * Math.PI) / 180;
      if (p.fillAngleFollows) ang += r.angle;
      if (p.fillAngleJitterDeg) ang += rng.range(-1, 1) * (p.fillAngleJitterDeg * Math.PI) / 180;
      const pat = p.fillPattern === 'mixed' ? rng.pick(FILL_PATTERNS) : p.fillPattern;
      own.fill({ to: fill, layer: p.separateLayers ? 3 : 0, name: p.separateLayers ? 'Fyll' : 'Truchet', rings: [r.poly], pattern: pat, spacing: sp, angle: ang, extra: { insetMm: 0.25 }, draw: () => patternFill(r.poly, pat, sp, ang, rng, noise, { insetMm: 0.25 }) });
    }
  }

  const clip = (arr) => arr.flatMap((pl) => clipPolyline(pl, b));
  const drawMain = p.fillMode === 'none' || p.fillOutline !== false;
  const lines = drawMain ? main : [];
  if (!p.separateLayers) return [{ layerIndex: 0, name: 'Truchet', polylines: clip([...lines, ...hatch, ...fill, ...grid]) }, ...own.guides];
  return [
    { layerIndex: 0, name: 'Fliser', polylines: clip(lines) },
    { layerIndex: 1, name: 'Skravering', polylines: clip(hatch) },
    { layerIndex: 2, name: 'Rutenett', polylines: clip(grid) },
    { layerIndex: 3, name: 'Fyll', polylines: clip(fill) },
  ].filter((l) => l.polylines.length).concat(own.guides);
}
