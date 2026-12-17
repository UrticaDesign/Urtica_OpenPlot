// generators/opArt.js
// Op-art (Kategori 9 #1): enkle linjemønstre (vannrette, loddrette, rutenett, diagonale,
// konsentriske eller sjakkbrett med vekslende retning) som vris gjennom en forvrengning –
// linse/bule, virvel, bølger, ringbølger eller stjerneringer – slik at flaten ser ut til å bevege seg.

import { clipPolyline } from '../core/clipper.js';
import { simplify } from '../core/polyline.js';
import { TAU } from '../core/machine.js';

export const meta = {
  id: 'opArt',
  name: 'Op-art',
  category: 'Mønster og ornament',
  seedless: (p) => p.style !== 'multi' && p.style !== 'noise',
  usesImage: (p) => p.style === 'image',
  params: [
    { key: 'style', label: 'Forvrengning', type: 'select', options: ['bulge', 'swirl', 'waves', 'directional', 'ripple', 'fisheye', 'tunnel', 'folds', 'noise', 'multi', 'image', 'star-rings', 'none'], labels: { bulge: 'Bule og grop (negativ styrke = grop)', swirl: 'Virvel', waves: 'Bølger (Riley)', directional: 'Bølger i én retning (vannrett, loddrett, skrå)', ripple: 'Ringbølger', fisheye: 'Linse og fiskeøye', tunnel: 'Tunnel (perspektiv innover)', folds: 'Folder og knekk', noise: 'Støy (organisk)', multi: 'Flere punkter (buler og virvler)', image: 'Styrt av et bilde', 'star-rings': 'Stjerneringer', none: 'Ingen' }, default: 'bulge' },
    { key: 'pattern', label: 'Mønster', type: 'select', options: ['horizontal', 'vertical', 'grid', 'diagonal', 'concentric', 'checker', 'diamond', 'triangles', 'hexagons', 'squares', 'radial', 'spiral', 'zigzag'], labels: { horizontal: 'Vannrette linjer', vertical: 'Loddrette linjer', grid: 'Rutenett', diagonal: 'Diagonale linjer', concentric: 'Konsentriske sirkler', checker: 'Sjakkbrett (vekslende retning)', diamond: 'Ruter på skrå (vekslende retning)', triangles: 'Trekanter (tre retninger)', hexagons: 'Sekskanter (tre retninger)', squares: 'Konsentriske kvadrater', radial: 'Stråler fra midten', spiral: 'Spiral', zigzag: 'Sikksakk' }, default: 'checker' },
    { key: 'lineSpacingMm', label: 'Linjeavstand (mm)', type: 'range', min: 0.1, max: 20, step: 0.05, default: 2, help: 'Avstand fra midten av én linje til den neste. Sett den lik pennetykkelsen for at linjene skal røre hverandre.' },
    { key: 'cellSizeMm', label: 'Rutestørrelse (mm)', type: 'range', min: 2, max: 80, step: 0.5, default: 16, showIf: { pattern: ['checker', 'diamond', 'triangles', 'hexagons'] } },
    { key: 'cellFit', label: 'Linjene i rutene', type: 'select', options: ['center', 'edge'], labels: { center: 'Sentrert (luft mot naboruten)', edge: 'Helt ut til kanten (møter naboruten)' }, default: 'edge', showIf: { pattern: ['checker', 'diamond'] } },
    { key: 'cellOverlapMm', label: 'Linjene går forbi rutekanten (mm, negativ = luft)', type: 'range', min: -10, max: 10, step: 0.1, default: 0, showIf: { pattern: ['checker', 'diamond', 'triangles', 'hexagons'] } },
    { key: 'zigzagMm', label: 'Sikksakk: bredde på takkene (mm)', type: 'range', min: 1, max: 60, step: 0.5, default: 8, showIf: { pattern: 'zigzag' } },
    { key: 'rays', label: 'Antall stråler', type: 'range', min: 8, max: 720, step: 1, default: 180, showIf: { pattern: 'radial' } },
    { key: 'spiralHoleMm', label: 'Åpning i midten (mm)', type: 'range', min: 0, max: 100, step: 0.5, default: 0, showIf: { pattern: ['spiral', 'radial', 'concentric', 'squares'] } },
    { key: 'strength', label: 'Styrke (negativ = klyp)', type: 'range', min: -0.95, max: 2.5, step: 0.01, default: 0.9, showIf: { style: '!none' } },
    { key: 'radius', label: 'Radius (andel av arket)', type: 'range', min: 0.1, max: 1.5, step: 0.01, default: 0.45, showIf: { style: ['bulge', 'swirl', 'ripple', 'star-rings'] } },
    { key: 'centerX', label: 'Senter x', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'centerY', label: 'Senter y', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'wavelengthMm', label: 'Bølgelengde (mm)', type: 'range', min: 4, max: 200, step: 1, default: 40, showIf: { style: ['waves', 'ripple', 'star-rings'] } },
    { key: 'amplitudeMm', label: 'Bølgehøyde (mm)', type: 'range', min: 0, max: 30, step: 0.1, default: 6, showIf: { style: ['waves', 'ripple', 'star-rings'] } },
    { key: 'lobes', label: 'Tagger (stjerneringer)', type: 'range', min: 2, max: 24, step: 1, default: 8, showIf: { style: 'star-rings' } },
    { key: 'waveAngleDeg', label: 'Retning (°, 0 = vannrett, 90 = loddrett)', type: 'range', min: 0, max: 180, step: 1, default: 0, showIf: { style: ['directional', 'folds', 'image'] } },
    { key: 'points', label: 'Antall punkter', type: 'range', min: 2, max: 12, step: 1, default: 4, showIf: { style: 'multi' } },
    { key: 'multiKind', label: 'Punktene er', type: 'select', options: ['bulge', 'swirl', 'mixed'], labels: { bulge: 'Buler og groper', swirl: 'Virvler (annenhver vei)', mixed: 'Blandet' }, default: 'mixed', showIf: { style: 'multi' } },
    { key: 'noiseScaleMm', label: 'Størrelse på støyen (mm)', type: 'range', min: 5, max: 300, step: 1, default: 60, showIf: { style: 'noise' } },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'by-direction'], labels: { single: 'Ett lag', 'by-direction': 'Retningene på hvert sitt lag' }, default: 'single' },
  ],
};

function warpFn(b, p, rng, noise, img) {
  const cx = b.x + b.w * p.centerX;
  const cy = b.y + b.h * p.centerY;
  const R = Math.max(1, Math.min(b.w, b.h) * p.radius);
  const s = p.strength;
  const A = p.amplitudeMm;
  const lam = p.wavelengthMm;
  switch (p.style) {
    case 'bulge':
      return (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) / R;
        if (r >= 1) return [x, y];
        const k = 1 + s * (1 - r * r) ** 2;
        return [cx + dx * k, cy + dy * k];
      };
    case 'swirl':
      return (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) / R;
        if (r >= 1) return [x, y];
        const a = s * Math.PI * (1 - r) ** 2;
        return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
      };
    case 'waves':
      return (x, y) => {
        // Bølgehøyden varierer over arket, og fasen glir – Riley-aktig
        const amp = A * (0.55 + 0.45 * Math.sin((TAU * (x - b.x)) / (lam * 4.3)));
        const ph = (s * TAU * (x - b.x)) / Math.max(1, b.w);
        return [x + amp * Math.sin((TAU * (y - b.y)) / lam + ph), y + amp * 0.6 * Math.sin((TAU * (x - b.x)) / lam + ph)];
      };
    case 'ripple':
      return (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) || 1e-9;
        const fall = Math.exp(-r / (R * (1 + s)));
        const d = A * Math.sin((TAU * r) / lam) * fall;
        return [x + (dx / r) * d, y + (dy / r) * d];
      };
    case 'star-rings':
      return (x, y) => {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) || 1e-9;
        const th = Math.atan2(dy, dx);
        const d = A * Math.sin(p.lobes * th + (s * TAU * r) / Math.max(1, R)) * Math.min(1, r / (lam * 0.5));
        return [x + (dx / r) * d, y + (dy / r) * d];
      };
    case 'directional': {
      // Sinusbølger på tvers av en valgt retning
      const th = ((p.waveAngleDeg ?? 0) * Math.PI) / 180;
      const ux = Math.cos(th), uy = Math.sin(th);
      return (x, y) => {
        const u = (x - b.x) * ux + (y - b.y) * uy;
        const d = A * Math.sin((TAU * u) / lam + s * 2);
        return [x - uy * d, y + ux * d];
      };
    }
    case 'fisheye':
      // Forstørrer midten som gjennom en linse (negativ styrke = forminsker)
      return (x, y) => {
        const dx = x - cx, dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r >= R || r < 1e-9) return [x, y];
        const g = Math.pow(r / R, 1 / (1 + Math.max(-0.9, s)));
        const k = (g * R) / r;
        return [cx + dx * k, cy + dy * k];
      };
    case 'tunnel': {
      // Alt trekkes innover mot punktet som i en tunnel, med litt vridning
      const Rm = Math.hypot(b.w, b.h);
      return (x, y) => {
        const dx = x - cx, dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r < 1e-9) return [x, y];
        const rn = Rm * Math.pow(r / Rm, 1 + Math.max(0, s) * 0.8);
        const a = 0.25 * s * (1 - r / Rm);
        const k = rn / r;
        return [cx + (dx * Math.cos(a) - dy * Math.sin(a)) * k, cy + (dx * Math.sin(a) + dy * Math.cos(a)) * k];
      };
    }
    case 'folds': {
      // Skarpe bretter (trekantbølge) som i brettet papir
      const th = ((p.waveAngleDeg ?? 0) * Math.PI) / 180;
      const ux = Math.cos(th), uy = Math.sin(th);
      return (x, y) => {
        const u = ((x - b.x) * ux + (y - b.y) * uy) / lam;
        const tri = 2 * Math.abs(2 * (u - Math.floor(u + 0.5))) - 1;
        const d = A * tri * (1 + 0.5 * s);
        return [x - uy * d, y + ux * d];
      };
    }
    case 'noise': {
      const sc = Math.max(1, p.noiseScaleMm ?? 60);
      return (x, y) => [x + A * (1 + s) * noise.fbm2(x / sc, y / sc, { octaves: 3 }), y + A * (1 + s) * noise.fbm2(x / sc + 71.3, y / sc - 19.7, { octaves: 3 })];
    }
    case 'multi': {
      // Flere punkter som virker sammen; plasseringen følger seed
      const n = Math.max(2, Math.round(p.points ?? 4));
      const kind = p.multiKind || 'mixed';
      const pts = Array.from({ length: n }, (_, i) => ({
        x: b.x + b.w * (0.15 + 0.7 * rng.random()),
        y: b.y + b.h * (0.15 + 0.7 * rng.random()),
        r: R * (0.45 + 0.5 * rng.random()),
        sw: kind === 'swirl' || (kind === 'mixed' && i % 2 === 1),
        sg: i % 3 === 2 ? -0.6 : 1,
      }));
      return (x, y) => {
        let X = x, Y = y;
        for (const q of pts) {
          const dx = X - q.x, dy = Y - q.y;
          const r = Math.hypot(dx, dy) / q.r;
          if (r >= 1) continue;
          if (q.sw) {
            const a = (q.sg > 0 ? 1 : -1) * s * Math.PI * (1 - r) ** 2;
            X = q.x + dx * Math.cos(a) - dy * Math.sin(a);
            Y = q.y + dx * Math.sin(a) + dy * Math.cos(a);
          } else {
            const k = 1 + q.sg * s * (1 - r * r) ** 2 * 0.8;
            X = q.x + dx * k;
            Y = q.y + dy * k;
          }
        }
        return [X, Y];
      };
    }
    case 'image': {
      // Mørke partier i bildet skyver linjene til siden (som et linjeportrett)
      // Forskyvningen går på tvers av valgt retning; mørket måles som et snitt over ca. 3 mm
      const th = (((p.waveAngleDeg ?? 0) + 90) * Math.PI) / 180;
      const ux = Math.cos(th), uy = Math.sin(th);
      const k = 1.5;
      const dark = (x, y) => (img ? (img.sampleDarkness(x, y) * 2 + img.sampleDarkness(x + k, y) + img.sampleDarkness(x - k, y) + img.sampleDarkness(x, y + k) + img.sampleDarkness(x, y - k)) / 6 : 0);
      return (x, y) => {
        const d = (A * Math.max(0.1, 1 + s) * dark(x, y)) / 2;
        return [x + ux * d, y + uy * d];
      };
    }
    default:
      return (x, y) => [x, y];
  }
}

export function generate({ boundsMm: b, params: p, rng, noise, imageSampler }) {
  const W = warpFn(b, p, rng, noise, imageSampler);
  const sp = p.lineSpacingMm;
  // Mønsteret lages litt større enn arket, så forvrengningen ikke drar inn tomme kanter
  const m = Math.max(b.w, b.h) * 0.25 + p.amplitudeMm;
  const E = { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m };
  const step = 0.6;
  const groups = [[], []];
  const seg = (x0, y0, x1, y1, g) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    const pl = [];
    for (let i = 0; i <= n; i++) pl.push(W(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n));
    groups[g].push(pl);
  };
  const cx = b.x + b.w * p.centerX;
  const cy = b.y + b.h * p.centerY;
  const pat = p.pattern;
  if (pat === 'horizontal' || pat === 'grid') for (let y = cy - Math.ceil((cy - E.y) / sp) * sp; y <= E.y + E.h; y += sp) seg(E.x, y, E.x + E.w, y, 0);
  if (pat === 'vertical' || pat === 'grid') for (let x = cx - Math.ceil((cx - E.x) / sp) * sp; x <= E.x + E.w; x += sp) seg(x, E.y, x, E.y + E.h, 1);
  if (pat === 'diagonal') {
    const d = sp * Math.SQRT2;
    for (let o = -E.h; o <= E.w; o += d) seg(E.x + o, E.y, E.x + o + E.h, E.y + E.h, 0);
  }
  if (pat === 'concentric') {
    const Rmax = Math.hypot(Math.max(cx - E.x, E.x + E.w - cx), Math.max(cy - E.y, E.y + E.h - cy));
    for (let r = Math.max(sp, p.spiralHoleMm ?? 0); r <= Rmax; r += sp) {
      const n = Math.max(24, Math.ceil((TAU * r) / step));
      const pl = [];
      for (let i = 0; i <= n; i++) pl.push(W(cx + r * Math.cos((i / n) * TAU), cy + r * Math.sin((i / n) * TAU)));
      groups[0].push(pl);
    }
  }
  if (pat === 'checker') {
    const c = p.cellSizeMm;
    const i0 = Math.floor((E.x - cx) / c);
    const j0 = Math.floor((E.y - cy) / c);
    const i1 = Math.ceil((E.x + E.w - cx) / c);
    const j1 = Math.ceil((E.y + E.h - cy) / c);
    // Like mange linjer i hver rute: sentrert, eller helt ut til kanten så nabolinjene møtes
    const edge = (p.cellFit || 'edge') === 'edge';
    const n = edge ? Math.max(1, Math.round(c / sp)) : Math.max(1, Math.floor(c / sp));
    const spc = edge ? c / n : sp;
    const off = edge ? spc / 2 : (c - (n - 1) * sp) / 2;
    const ov = p.cellOverlapMm ?? 0;
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const x = cx + i * c;
        const y = cy + j * c;
        const horiz = ((i + j) & 1) === 0;
        for (let k = 0; k < n; k++) {
          const t = off + k * spc;
          if (horiz) seg(x - ov, y + t, x + c + ov, y + t, 0);
          else seg(x + t, y - ov, x + t, y + c + ov, 1);
        }
      }
  }
  if (pat === 'diamond') {
    // Sjakkbrett dreid 45°: linjene går skrått og bytter retning fra rute til rute
    const c = p.cellSizeMm;
    const edge = (p.cellFit || 'edge') === 'edge';
    const n = edge ? Math.max(1, Math.round(c / sp)) : Math.max(1, Math.floor(c / sp));
    const spc = edge ? c / n : sp;
    const off = edge ? spc / 2 : (c - (n - 1) * sp) / 2;
    const ov = p.cellOverlapMm ?? 0;
    const r2 = Math.SQRT1_2;
    const toXY = (u, v) => [cx + (u - v) * r2, cy + (u + v) * r2];
    const ext = Math.hypot(E.w, E.h);
    const N = Math.ceil(ext / c);
    for (let j = -N; j < N; j++)
      for (let i = -N; i < N; i++) {
        const u0 = i * c, v0 = j * c;
        const mid = toXY(u0 + c / 2, v0 + c / 2);
        if (mid[0] < E.x - c || mid[0] > E.x + E.w + c || mid[1] < E.y - c || mid[1] > E.y + E.h + c) continue;
        const a = ((i + j) & 1) === 0;
        for (let k = 0; k < n; k++) {
          const t = off + k * spc;
          const [p0, p1] = a ? [toXY(u0 - ov, v0 + t), toXY(u0 + c + ov, v0 + t)] : [toXY(u0 + t, v0 - ov), toXY(u0 + t, v0 + c + ov)];
          seg(p0[0], p0[1], p1[0], p1[1], a ? 0 : 1);
        }
      }
  }
  if (pat === 'triangles' || pat === 'hexagons') polyCells(pat, E, cx, cy, p.cellSizeMm, sp, p.cellOverlapMm ?? 0, seg);
  const hole = Math.max(0, p.spiralHoleMm ?? 0);
  const Rfar = Math.hypot(Math.max(cx - E.x, E.x + E.w - cx), Math.max(cy - E.y, E.y + E.h - cy));
  if (pat === 'squares') {
    for (let r = Math.max(sp, hole); r <= Rfar; r += sp) {
      const q = [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r], [cx - r, cy - r]];
      const pl = [];
      for (let k = 0; k < 4; k++) {
        const [x0, y0] = q[k], [x1, y1] = q[k + 1];
        const nn = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
        for (let i = 0; i < nn; i++) pl.push(W(x0 + ((x1 - x0) * i) / nn, y0 + ((y1 - y0) * i) / nn));
      }
      pl.push(pl[0]);
      groups[0].push(pl);
    }
  }
  if (pat === 'radial') {
    const nr = Math.max(8, Math.round(p.rays ?? 180));
    for (let k = 0; k < nr; k++) {
      const a = (k / nr) * TAU;
      seg(cx + hole * Math.cos(a), cy + hole * Math.sin(a), cx + Rfar * Math.cos(a), cy + Rfar * Math.sin(a), k & 1);
    }
  }
  if (pat === 'spiral') {
    // Arkimedes-spiral med fast linjeavstand, fra åpningen i midten og utover
    const pl = [];
    const turns = (Rfar - hole) / sp;
    let th = 0;
    while (th <= turns * TAU) {
      const r = hole + (sp * th) / TAU;
      pl.push(W(cx + r * Math.cos(th), cy + r * Math.sin(th)));
      th += Math.min(0.2, step / Math.max(0.5, r));
    }
    groups[0].push(pl);
  }
  if (pat === 'zigzag') {
    const zw = Math.max(0.5, p.zigzagMm ?? 8);
    for (let y = cy - Math.ceil((cy - E.y) / sp) * sp; y <= E.y + E.h; y += sp) {
      const pl = [];
      for (let x = E.x - zw; x <= E.x + E.w + zw; x += zw / 2) {
        const yy = y + ((Math.round((x - E.x) / (zw / 2)) & 1) ? zw / 2 : 0);
        const nx = x + zw / 2, ny = y + ((Math.round((nx - E.x) / (zw / 2)) & 1) ? zw / 2 : 0);
        const nn = Math.max(1, Math.ceil(Math.hypot(zw / 2, zw / 2) / step));
        for (let i = 0; i < nn; i++) pl.push(W(x + ((nx - x) * i) / nn, yy + ((ny - yy) * i) / nn));
      }
      groups[0].push(pl);
    }
  }
  const finish = (pls) => pls.flatMap((pl) => clipPolyline(pl, b)).filter((pl) => pl.length > 1).map((pl) => simplify(pl, 0.03));
  if (p.layerMode === 'by-direction')
    return [
      { layerIndex: 0, name: 'Retning 1', polylines: finish(groups[0]) },
      { layerIndex: 1, name: 'Retning 2', polylines: finish(groups[1]) },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Op-art', polylines: finish([...groups[0], ...groups[1]]) }];
}

/**
 * Trekant- eller sekskantceller der linjene i hver celle går i én av tre retninger (0°, 60°, 120°).
 * Linjene klippes til cellen (konveks mangekant), og kan forlenges forbi kanten.
 */
function polyCells(kind, E, cx, cy, c, sp, ov, seg) {
  const cells = [];
  if (kind === 'hexagons') {
    // Spisse sekskanter: bredde √3·r, høyde 2r, med r = c / 2
    const r = c / 2, w = Math.sqrt(3) * r, h = 1.5 * r;
    const j0 = Math.floor((E.y - cy) / h) - 1, j1 = Math.ceil((E.y + E.h - cy) / h) + 1;
    const i0 = Math.floor((E.x - cx) / w) - 1, i1 = Math.ceil((E.x + E.w - cx) / w) + 1;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = cx + i * w + (j & 1 ? w / 2 : 0), y = cy + j * h;
        const poly = Array.from({ length: 6 }, (_, k) => [x + r * Math.cos(((60 * k + 30) * Math.PI) / 180), y + r * Math.sin(((60 * k + 30) * Math.PI) / 180)]);
        cells.push({ poly, dir: (((i + 2 * j) % 3) + 3) % 3 });
      }
  } else {
    const h = (c * Math.sqrt(3)) / 2;
    const j0 = Math.floor((E.y - cy) / h) - 1, j1 = Math.ceil((E.y + E.h - cy) / h) + 1;
    const i0 = Math.floor((E.x - cx) / (c / 2)) - 2, i1 = Math.ceil((E.x + E.w - cx) / (c / 2)) + 2;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = cx + (i * c) / 2, y = cy + j * h;
        const up = ((i + j) & 1) === 0;
        const poly = up ? [[x, y], [x + c / 2, y + h], [x - c / 2, y + h]] : [[x - c / 2, y], [x + c / 2, y], [x, y + h]];
        cells.push({ poly, dir: (((i + j * 2) % 3) + 3) % 3 });
      }
  }
  for (const { poly, dir } of cells) {
    const a = (dir * 60 * Math.PI) / 180;
    const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    const mx = poly.reduce((s2, q) => s2 + q[0], 0) / poly.length, my = poly.reduce((s2, q) => s2 + q[1], 0) / poly.length;
    if (mx < E.x - c || mx > E.x + E.w + c || my < E.y - c || my > E.y + E.h + c) continue;
    let lo = Infinity, hi = -Infinity;
    for (const q of poly) {
      const d = (q[0] - mx) * nx + (q[1] - my) * ny;
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    const n = Math.max(1, Math.round((hi - lo) / sp));
    const spc = (hi - lo) / n;
    for (let k = 0; k < n; k++) {
      const d = lo + spc * (k + 0.5);
      // Skjær linjen med mangekanten (konveks): finn t-intervallet innenfor alle kanter
      let t0 = -Infinity, t1 = Infinity;
      const px = mx + nx * d, py = my + ny * d;
      for (let e = 0; e < poly.length; e++) {
        const A = poly[e], B = poly[(e + 1) % poly.length];
        const ex = B[0] - A[0], ey = B[1] - A[1];
        // Innsiden: kryssprodukt med samme fortegn som midtpunktet
        const sideM = ex * (my - A[1]) - ey * (mx - A[0]);
        const f0 = ex * (py - A[1]) - ey * (px - A[0]);
        const fd = ex * uy - ey * ux;
        if (Math.abs(fd) < 1e-12) {
          if (f0 * sideM < 0) { t0 = 1; t1 = 0; }
          continue;
        }
        const tc = -f0 / fd;
        if ((fd > 0) === (sideM > 0)) t0 = Math.max(t0, tc);
        else t1 = Math.min(t1, tc);
      }
      if (t1 <= t0) continue;
      seg(px + ux * (t0 - ov), py + uy * (t0 - ov), px + ux * (t1 + ov), py + uy * (t1 + ov), dir === 0 ? 0 : 1);
    }
  }
}
