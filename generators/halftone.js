// generators/halftone.js
// Vektor-halvtone / raster (Kategori 5C #11): rutenett (kvadratisk, heksagonalt eller linjeraster)
// med symboler der størrelsen følger mørkheten. Symbolene tegnes som linjer pennen kan følge:
// konsentriske sirkler, spiral, rombe, kvadrat eller parallelle streker.
// Farge: CMYK eller CMY med klassiske rastervinkler (C 15°, M 75°, Y 0°, K 45°) og én penn per farge,
// hver på sitt eget lag, så rastrene ikke danner moaré.

import { TONE_PARAMS, makeTone } from '../core/toneControls.js';

export const meta = {
  id: 'halftone',
  name: 'Vektor-halvtone',
  category: 'Bilde til plotter',
  usesImage: true,
  seedless: true,
  params: [
    { key: 'colorMode', label: 'Farger', type: 'select', options: ['mono', 'cmyk', 'cmy', 'k-plus-one'], labels: { mono: 'Én penn (gråtoner)', cmyk: 'CMYK: fire penner (cyan, magenta, gul, sort)', cmy: 'CMY: tre penner (uten sort)', 'k-plus-one': 'Sort + én farge' }, default: 'mono' },
    { key: 'spotChannel', label: 'Fargen ved siden av sort', type: 'select', options: ['c', 'm', 'y'], labels: { c: 'Cyan (blå)', m: 'Magenta (rød)', y: 'Gul' }, default: 'm', showIf: { colorMode: 'k-plus-one' } },
    { key: 'screenAngles', label: 'Rastervinkler', type: 'select', options: ['classic', 'spread', 'same'], labels: { classic: 'Klassiske trykkvinkler (C 15°, M 75°, Y 0°, K 45°)', spread: 'Jevnt spredt fra rutenettets vinkel', same: 'Samme vinkel (gir moaré med vilje)' }, default: 'classic', showIf: { colorMode: '!mono' } },
    { key: 'blackStrength', label: 'Sort: styrke', type: 'range', min: 0, max: 1.5, step: 0.01, default: 1, showIf: { colorMode: ['cmyk', 'k-plus-one'] } },
    { key: 'colorStrength', label: 'Farger: styrke', type: 'range', min: 0, max: 1.5, step: 0.01, default: 1, showIf: { colorMode: '!mono' } },
    { key: 'channelOffsetMm', label: 'Forskyv fargene litt (mm, «feilregistrering»)', type: 'range', min: 0, max: 3, step: 0.05, default: 0, showIf: { colorMode: '!mono' } },
    { key: 'cellSizeMm', label: 'Cellestørrelse (mm)', type: 'range', min: 0.8, max: 20, step: 0.1, default: 3.5 },
    { key: 'gridType', label: 'Rutenett', type: 'select', options: ['square', 'hex', 'line-raster'], labels: { square: 'Kvadratisk', hex: 'Heksagonalt', 'line-raster': 'Linjeraster (tykke/tynne linjer)' }, default: 'hex' },
    { key: 'gridAngleDeg', label: 'Rutenettets vinkel (°)', type: 'range', min: 0, max: 90, step: 1, default: 15 },
    { key: 'shape', label: 'Symbol', type: 'select', options: ['concentric-circles', 'spiral', 'spiral-circle', 'diamond', 'square', 'parallel-bars'], labels: { 'concentric-circles': 'Konsentriske sirkler', spiral: 'Spiral', 'spiral-circle': 'Spiral med sirkel rundt, i ett strøk', diamond: 'Rombe', square: 'Kvadrat', 'parallel-bars': 'Parallelle streker' }, default: 'concentric-circles', showIf: { gridType: '!line-raster' } },
    { key: 'minSizeRatio', label: 'Minste størrelse (andel av cellen)', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0.04 },
    { key: 'maxSizeRatio', label: 'Største størrelse (andel av cellen)', type: 'range', min: 0.3, max: 1.5, step: 0.01, default: 0.95 },
    { key: 'ringSpacingMm', label: 'Linjeavstand inne i symbolet (mm)', type: 'range', min: 0.15, max: 2, step: 0.05, default: 0.4, showIf: (p) => p.gridType === 'line-raster' || ['concentric-circles', 'spiral', 'spiral-circle'].includes(p.shape) },
    { key: 'toneCurve', label: 'Midttoner (lysere ← → mørkere)', reverse: true, type: 'range', min: 0.1, max: 5, step: 0.01, default: 1 },
    { key: 'whiteThreshold', label: 'Hopp over lyse celler (mørkhet under)', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.04 },
    { key: 'staggerRows', label: 'Forskyv annenhver rad (kvadratisk)', type: 'checkbox', default: false, showIf: { gridType: 'square' } },
    ...TONE_PARAMS,
  ],
};

function circle(cx, cy, r, seg = null) {
  const n = seg || Math.max(10, Math.ceil(r * 8));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function rotPoly(pts, cx, cy, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
}

/** Ett symbol med «radius» r (halv størrelse) i cellen. */
function symbol(shape, cx, cy, r, spacing, angle) {
  const out = [];
  if (r <= 0.02) return out;
  if (shape === 'concentric-circles') {
    for (let rr = r; rr > spacing * 0.3; rr -= spacing) out.push(circle(cx, cy, rr));
    if (!out.length) out.push(circle(cx, cy, Math.max(r, 0.05)));
  } else if (shape === 'spiral' || shape === 'spiral-circle') {
    const pts = [];
    const turns = Math.max(1, r / spacing);
    const n = Math.ceil(turns * 24);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = t * turns * Math.PI * 2;
      pts.push([cx + r * t * Math.cos(a), cy + r * t * Math.sin(a)]);
    }
    // Spiral som fortsetter i en hel sirkel ytterst: én strek uten løft
    if (shape === 'spiral-circle') {
      const a0 = turns * Math.PI * 2;
      for (let i = 1; i <= 32; i++) pts.push([cx + r * Math.cos(a0 + (i / 32) * Math.PI * 2), cy + r * Math.sin(a0 + (i / 32) * Math.PI * 2)]);
    }
    out.push(pts);
  } else if (shape === 'diamond' || shape === 'square') {
    const rot = shape === 'diamond' ? angle + Math.PI / 4 : angle;
    for (let rr = r; rr > spacing * 0.3; rr -= spacing) {
      const sq = [[cx - rr, cy - rr], [cx + rr, cy - rr], [cx + rr, cy + rr], [cx - rr, cy + rr], [cx - rr, cy - rr]];
      out.push(rotPoly(sq, cx, cy, rot));
    }
    if (!out.length) out.push(rotPoly([[cx - r, cy], [cx + r, cy]], cx, cy, rot));
  } else {
    // Parallelle streker i en sirkel: antall/lengde følger størrelsen
    const lines = [];
    for (let o = -r + spacing / 2; o <= r; o += spacing) {
      const h = Math.sqrt(Math.max(0, r * r - o * o));
      if (h < 0.05) continue;
      lines.push([[cx - h, cy + o], [cx + h, cy + o]]);
    }
    for (let i = 0; i < lines.length; i++) {
      const l = rotPoly(lines[i], cx, cy, angle);
      out.push(i % 2 ? l.reverse() : l);
    }
  }
  return out;
}

const INK = { c: '#00a3e0', m: '#e6007e', y: '#f2c500', k: '#000000' };
const NAMES = { c: 'Cyan', m: 'Magenta', y: 'Gul', k: 'Sort' };
const CLASSIC = { c: 15, m: 75, y: 0, k: 45 };

export function generate({ boundsMm: b, params: p, imageSampler: img, progress }) {
  const mode = p.colorMode || 'mono';
  if (mode === 'mono') {
    return [{ layerIndex: 0, color: '#000000', name: p.gridType === 'line-raster' ? 'Raster' : 'Halvtone', polylines: screen(b, p, (x, y) => img.sampleDarkness(x, y), p.gridAngleDeg, progress) }];
  }
  const chans = mode === 'cmyk' ? ['c', 'm', 'y', 'k'] : mode === 'cmy' ? ['c', 'm', 'y'] : [p.spotChannel || 'm', 'k'];
  const layers = [];
  chans.forEach((ch, i) => {
    const ang = p.screenAngles === 'same' ? p.gridAngleDeg : p.screenAngles === 'spread' ? p.gridAngleDeg + (i * 90) / chans.length : CLASSIC[ch] + (p.gridAngleDeg - 15);
    const str = ch === 'k' ? p.blackStrength ?? 1 : p.colorStrength ?? 1;
    const off = (p.channelOffsetMm || 0) * i;
    const ox = off * Math.cos(i * 2.1), oy = off * Math.sin(i * 2.1);
    let inkFn;
    if (mode === 'cmy') {
      // Uten sort: hver kanal tar også med sin del av det mørke
      const rgb = { c: 'r', m: 'g', y: 'b' }[ch];
      inkFn = (x, y) => 1 - img.sampleChannel(x, y, rgb);
    } else inkFn = (x, y) => 1 - img.sampleChannel(x, y, ch);
    const dark = (x, y) => Math.min(1, inkFn(x - ox, y - oy) * str);
    const pl = screen(b, p, dark, ang, (t) => progress?.((i + t) / chans.length));
    layers.push({ layerIndex: i, color: INK[ch], name: `${NAMES[ch]} (${Math.round(((ang % 180) + 180) % 180)}°)`, polylines: pl });
  });
  return layers.filter((l) => l.polylines.length);
}

/** Ett raster med gitt vinkel; darkness(x, y) gir blekkmengde 0..1 før tonekurven. */
function screen(b, p, darkness, angleDeg, progress) {
  const cell = p.cellSizeMm;
  const ang = (angleDeg * Math.PI) / 180;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const cx0 = b.x + b.w / 2;
  const cy0 = b.y + b.h / 2;
  const R = Math.hypot(b.w, b.h) / 2 + cell;
  const inside = (x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const tone = makeTone(p);
  const dark = (x, y) => Math.pow(tone(darkness(x, y)), p.toneCurve);
  // Gjennomsnitt over cellen (3 × 3 prøver), så fine detaljer i bildet ikke gir tilfeldige utslag
  const cellDark = (x, y) => {
    let s = 0;
    const o = cell / 3;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) s += darkness(x + a * o, y + c * o);
    return Math.pow(tone(s / 9), p.toneCurve);
  };
  const out = [];

  if (p.gridType === 'line-raster') {
    // Linjeraster: parallelle linjer som deles opp i flere tette strøk der det er mørkt
    const rows = Math.ceil((2 * R) / cell);
    for (let j = 0; j < rows; j++) {
      const v = -R + (j + 0.5) * cell;
      const maxK = Math.max(1, Math.floor((cell * p.maxSizeRatio) / p.ringSpacingMm));
      for (let k = 0; k < maxK; k++) {
        const off = v + (k - (maxK - 1) / 2) * p.ringSpacingMm;
        let cur = null;
        const need = (k + 0.5) / maxK;
        for (let u = -R; u <= R; u += 0.4) {
          const x = cx0 + u * ca - off * sa;
          const y = cy0 + u * sa + off * ca;
          const xc = cx0 + u * ca - v * sa;
          const yc = cy0 + u * sa + v * ca;
          const on = inside(x, y) && inside(xc, yc) && dark(xc, yc) >= Math.max(p.whiteThreshold, need * (1 - p.minSizeRatio));
          if (on) {
            if (!cur) cur = [];
            cur.push([x, y]);
          } else if (cur) {
            if (cur.length > 1) out.push(j % 2 ? cur.reverse() : cur);
            cur = null;
          }
        }
        if (cur && cur.length > 1) out.push(cur);
      }
      progress?.((j + 1) / rows);
    }
    return out;
  }

  const hex = p.gridType === 'hex';
  const dy = hex ? (cell * Math.sqrt(3)) / 2 : cell;
  const rows = Math.ceil((2 * R) / dy);
  const cols = Math.ceil((2 * R) / cell);
  for (let j = 0; j < rows; j++) {
    const v = -R + (j + 0.5) * dy;
    const shift = (hex || p.staggerRows) && j % 2 ? cell / 2 : 0;
    const row = [];
    for (let i = 0; i < cols; i++) {
      const u = -R + (i + 0.5) * cell + shift;
      const x = cx0 + u * ca - v * sa;
      const y = cy0 + u * sa + v * ca;
      if (!inside(x, y)) continue;
      const d = cellDark(x, y);
      if (d < p.whiteThreshold) continue;
      const size = p.minSizeRatio + (p.maxSizeRatio - p.minSizeRatio) * d;
      const r = (size * cell) / 2;
      row.push(...symbol(p.shape, x, y, r, p.ringSpacingMm, ang));
    }
    // Annenhver rad baklengs: kortere luftveier
    out.push(...(j % 2 ? row.reverse() : row));
    if ((j & 3) === 0) progress?.((j + 1) / rows);
  }
  return out;
}
