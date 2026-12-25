import { patternFill, EXTRA_FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';
// generators/circlePacking.js
// Sirkelpakking (Kategori 4 #4): sirkler med størst mulig radius som ikke overlapper hverandre eller
// kanten, i et rektangel, en sirkel eller en trekant. Innmat: ringer, spiral, eiker eller skravering.

const INNER_PATTERNS = ['wavy', 'zigzag', 'grain', 'dots', 'circles', 'truchet', 'stipple', 'cross', 'herringbone', 'fishscale', 'seigaiha', 'basketweave'];

export const meta = {
  id: 'circlePacking',
  name: 'Sirkelpakking',
  category: 'Organisk og fraktal',
  params: [
    { key: 'minRadiusMm', label: 'Minste radius (mm)', type: 'range', min: 0.5, max: 8, step: 0.1, default: 1.2 },
    { key: 'maxRadiusMm', label: 'Største radius (mm)', type: 'range', min: 4, max: 80, step: 0.5, default: 28 },
    { key: 'paddingMm', label: 'Luft mellom sirkler (mm)', type: 'range', min: 0.1, max: 6, step: 0.1, default: 0.8 },
    { key: 'maxCircles', label: 'Maks antall sirkler', type: 'range', min: 20, max: 3000, step: 10, default: 700 },
    { key: 'maxAttempts', label: 'Forsøk', type: 'range', min: 500, max: 60000, step: 500, default: 20000 },
    { key: 'boundaryShape', label: 'Form', type: 'select', options: ['rectangle', 'circle', 'triangle', 'hexagon'], labels: { rectangle: 'Rektangel', circle: 'Sirkel', triangle: 'Trekant', hexagon: 'Sekskant' }, default: 'rectangle' },
    { key: 'sizeGradientMode', label: 'Størrelse', type: 'select', options: ['uniform', 'radial-center', 'radial-edge', 'noise', 'top-to-bottom', 'bottom-to-top', 'left-to-right', 'bimodal'], labels: { uniform: 'Fritt', 'radial-center': 'Store i midten', 'radial-edge': 'Store langs kanten', noise: 'Styrt av støy', 'top-to-bottom': 'Store øverst', 'bottom-to-top': 'Store nederst', 'left-to-right': 'Store til venstre', bimodal: 'Bare store og små (to størrelser)' }, default: 'uniform' },
    { key: 'sizeContrast', label: 'Hvor sterk størrelsesforskjellen er', type: 'range', min: 0, max: 1, step: 0.01, default: 0.85, showIf: { sizeGradientMode: ['radial-center', 'radial-edge', 'top-to-bottom', 'bottom-to-top', 'left-to-right', 'noise', 'bimodal'] } },
    { key: 'innerStyle', label: 'Innmat', type: 'select', options: ['empty', 'concentric-rings', 'eccentric-rings', 'arcs', 'spiral', 'petals', 'polygon-rings', 'radial-spokes', 'parallel-hatch', 'wavy', 'zigzag', 'grain', 'dots', 'circles', 'truchet', 'stipple', 'cross', 'herringbone', 'fishscale', 'seigaiha', 'basketweave', 'mixed'], labels: { empty: 'Tom', 'concentric-rings': 'Konsentriske ringer', 'eccentric-rings': 'Ringer mot et punkt (eksentriske)', arcs: 'Brutte buer', spiral: 'Spiral', petals: 'Rosett (rosekurve)', 'polygon-rings': 'Nøstede mangekanter', 'radial-spokes': 'Eiker', 'parallel-hatch': 'Skravering', ...EXTRA_FILL_LABELS, cross: 'Kryss-skravering', mixed: 'Blandet' }, default: 'concentric-rings' },
    { key: 'ringSpacingMm', label: 'Avstand i innmaten (mm)', type: 'range', min: 0.4, max: 4, step: 0.05, default: 1.2, showIf: { innerStyle: '!empty' } },
    { key: 'innerTurnDeg', label: 'Vinkel i fyllet (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, noRandom: true, showIf: { innerStyle: ['parallel-hatch', ...INNER_PATTERNS] } },
    { key: 'innerInsetMm', label: 'Luft mellom sirkelen og innmaten (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 0.6, showIf: { innerStyle: '!empty' } },
    { key: 'spiralCenterMm', label: 'Hull i midten av spiralen (mm)', type: 'range', min: 0, max: 20, step: 0.1, default: 0.6, showIf: { innerStyle: ['spiral', 'mixed'] } },
    { key: 'petalCount', label: 'Antall blader i rosetten', type: 'range', min: 2, max: 12, step: 1, default: 5, showIf: { innerStyle: ['petals', 'mixed'] } },
    { key: 'polygonSides', label: 'Antall hjørner', type: 'range', min: 3, max: 10, step: 1, default: 6, showIf: { innerStyle: 'polygon-rings' } },
    { key: 'spokeHolePct', label: 'Hull i midten av eikene (% av radius)', type: 'range', min: 0, max: 90, step: 1, default: 25, showIf: { innerStyle: ['radial-spokes', 'mixed'] } },
    { key: 'concentricRings', label: 'Maks antall ringer', type: 'range', min: 1, max: 30, step: 1, default: 8, showIf: { innerStyle: 'concentric-rings' } },
    { key: 'drawOutline', label: 'Tegn omrisset av sirklene', type: 'checkbox', default: true },
    { key: 'layerBySize', label: 'Store og små sirkler på hvert sitt lag', type: 'checkbox', default: true },
  ],
};

export function generate(ctx) {
  const { boundsMm: b, params: p, rng, noise } = ctx;
  const own = ownFiller(ctx);
  const turn = ((p.innerTurnDeg ?? 0) * Math.PI) / 180;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R0 = Math.min(b.w, b.h) / 2;
  const tri = [[cx, cy - R0], [cx + R0 * 0.866, cy + R0 * 0.5], [cx - R0 * 0.866, cy + R0 * 0.5]];
  // Avstand fra punktet til kanten av formen (positiv = innenfor)
  const edgeDist = (x, y) => {
    if (p.boundaryShape === 'circle') return R0 - Math.hypot(x - cx, y - cy);
    if (p.boundaryShape === 'triangle') {
      let m = Infinity;
      for (let i = 0; i < 3; i++) {
        const [ax, ay] = tri[i];
        const [bx, by] = tri[(i + 1) % 3];
        const l = Math.hypot(bx - ax, by - ay);
        // Normal innover (trekanten er med klokka i skjermkoordinater)
        m = Math.min(m, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l);
      }
      return m;
    }
    if (p.boundaryShape === 'hexagon') {
      let m = Infinity;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 2 * Math.PI;
        m = Math.min(m, R0 * 0.866 - ((x - cx) * Math.cos(a) + (y - cy) * Math.sin(a)));
      }
      return m;
    }
    return Math.min(x - b.x, b.x + b.w - x, y - b.y, b.y + b.h - y);
  };
  const k = p.sizeContrast ?? 0.85;
  const maxAt = (x, y) => {
    let f = 1;
    const m = p.sizeGradientMode;
    if (m === 'radial-center') f = 1 - k * Math.min(1, Math.hypot(x - cx, y - cy) / R0);
    else if (m === 'radial-edge') f = 1 - k * (1 - Math.min(1, Math.hypot(x - cx, y - cy) / R0));
    else if (m === 'noise') f = 1 - k + k * noise.noise01(x * 0.015, y * 0.015, { octaves: 2 }) ** 2;
    else if (m === 'top-to-bottom') f = 1 - k * ((y - b.y) / b.h);
    else if (m === 'bottom-to-top') f = 1 - k * (1 - (y - b.y) / b.h);
    else if (m === 'left-to-right') f = 1 - k * ((x - b.x) / b.w);
    else if (m === 'bimodal') f = rng.random() < 0.25 ? 1 : Math.max(0.02, 1 - k);
    return Math.max(p.minRadiusMm, p.maxRadiusMm * f);
  };
  const circles = [];
  const CELL = Math.max(4, p.maxRadiusMm);
  const grid = new Map();
  const key = (i, j) => `${i},${j}`;
  for (let t = 0; t < p.maxAttempts && circles.length < p.maxCircles; t++) {
    const x = b.x + rng.random() * b.w;
    const y = b.y + rng.random() * b.h;
    let r = Math.min(edgeDist(x, y), maxAt(x, y));
    if (r < p.minRadiusMm) continue;
    const gi = Math.floor(x / CELL);
    const gj = Math.floor(y / CELL);
    const reach = Math.ceil((r + p.maxRadiusMm + p.paddingMm) / CELL);
    let ok = true;
    for (let i = gi - reach; i <= gi + reach && ok; i++)
      for (let j = gj - reach; j <= gj + reach && ok; j++)
        for (const c of grid.get(key(i, j)) || []) {
          const d = Math.hypot(c[0] - x, c[1] - y) - c[2] - p.paddingMm;
          if (d < p.minRadiusMm) {
            ok = false;
            break;
          }
          if (d < r) r = d;
        }
    if (!ok || r < p.minRadiusMm) continue;
    const c = [x, y, r];
    circles.push(c);
    const k = key(gi, gj);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(c);
  }
  const ring = (x, y, r) => {
    const n = Math.max(12, Math.ceil(r * 4));
    return Array.from({ length: n + 1 }, (_, k) => [x + r * Math.cos((k / n) * 2 * Math.PI), y + r * Math.sin((k / n) * 2 * Math.PI)]);
  };
  const big = [];
  const small = [];
  const split = (p.minRadiusMm + p.maxRadiusMm) / 4;
  const ins = p.innerInsetMm ?? 0.6;
  const STYLES = ['concentric-rings', 'eccentric-rings', 'arcs', 'spiral', 'petals', 'radial-spokes', 'parallel-hatch', 'wavy', 'dots', 'grain', 'truchet'];
  for (const [x, y, r] of circles) {
    const out = p.layerBySize && r < split ? small : big;
    if (p.drawOutline !== false) out.push(ring(x, y, r));
    const sp = p.ringSpacingMm;
    const ri = r - ins; // innmaten holder seg innenfor denne radiusen
    if (ri < sp * 0.6) continue;
    const style = p.innerStyle === 'mixed' ? rng.pick(STYLES) : p.innerStyle;
    // Mønstre som fyllmotoren kan, sendes videre til «Fyll og skravering» når noe der er endret
    const base = { to: out, layer: out === small ? 1 : 0, name: out === small ? 'Små sirkler' : p.layerBySize ? 'Store sirkler' : 'Sirkler', rings: [ring(x, y, ri)], spacing: sp };
    if (INNER_PATTERNS.includes(style)) {
      const angle = rng.range(0, Math.PI) + turn;
      own.fill({ ...base, pattern: style, angle, extra: { insetMm: 0 }, draw: () => patternFill(ring(x, y, ri), style, sp, angle, rng, noise, { insetMm: 0 }) });
      continue;
    }
    const engine = { 'parallel-hatch': 'parallel', 'concentric-rings': 'concentric', spiral: 'spiral' }[style];
    const angle = style === 'parallel-hatch' ? rng.range(0, Math.PI) + turn : undefined;
    const draw = () => {
      const lines = [];
      if (style === 'concentric-rings') {
        for (let j = 0; j < p.concentricRings && ri - j * sp > sp * 0.5; j++) lines.push(ring(x, y, ri - j * sp));
      } else if (style === 'eccentric-rings') {
        // Ringene krymper mot et punkt nær kanten, så de ligger tett på den ene siden
        const a = rng.range(0, 2 * Math.PI);
        const n = Math.max(1, Math.min(60, Math.floor(ri / sp)));
        for (let j = 0; j < n; j++) {
          const t = j / n;
          const rr = ri * (1 - t);
          const off = (ri - rr) * 0.85;
          if (rr > sp * 0.4) lines.push(ring(x + Math.cos(a) * off, y + Math.sin(a) * off, rr));
        }
      } else if (style === 'arcs') {
        for (let rr = ri; rr > sp * 0.6; rr -= sp) {
          const a0 = rng.range(0, 2 * Math.PI);
          const len = rng.range(0.6, 1.7) * Math.PI;
          const n = Math.max(6, Math.ceil(rr * len));
          lines.push(Array.from({ length: n + 1 }, (_, q) => [x + rr * Math.cos(a0 + (len * q) / n), y + rr * Math.sin(a0 + (len * q) / n)]));
        }
      } else if (style === 'spiral' && ri > sp * 1.2) {
        const hole = Math.max(0, Math.min(ri * 0.9, p.spiralCenterMm ?? 0.6));
        const turns = (ri - hole) / sp;
        const n = Math.ceil(turns * 48);
        const a0 = rng.range(0, 2 * Math.PI);
        lines.push(Array.from({ length: n + 1 }, (_, q) => {
          const t = q / n;
          const rr = ri - (ri - hole) * t;
          return [x + rr * Math.cos(a0 + t * turns * 2 * Math.PI), y + rr * Math.sin(a0 + t * turns * 2 * Math.PI)];
        }));
      } else if (style === 'petals') {
        const kk = Math.max(2, Math.round(p.petalCount ?? 5));
        const a0 = rng.range(0, 2 * Math.PI);
        for (let rr = ri; rr > sp * 1.2; rr -= sp * 1.5) {
          const n = Math.max(60, Math.ceil(rr * 12));
          lines.push(Array.from({ length: n + 1 }, (_, q) => {
            const th = (q / n) * 2 * Math.PI;
            const rad = rr * (0.25 + 0.75 * Math.abs(Math.cos((kk * th) / 2)));
            return [x + rad * Math.cos(th + a0), y + rad * Math.sin(th + a0)];
          }));
        }
      } else if (style === 'polygon-rings') {
        const ns = Math.max(3, Math.round(p.polygonSides ?? 6));
        const a0 = rng.range(0, 2 * Math.PI);
        for (let rr = ri; rr > sp * 0.6; rr -= sp) lines.push(Array.from({ length: ns + 1 }, (_, q) => [x + rr * Math.cos(a0 + (q / ns) * 2 * Math.PI), y + rr * Math.sin(a0 + (q / ns) * 2 * Math.PI)]));
      } else if (style === 'radial-spokes') {
        const n = Math.max(4, Math.round((2 * Math.PI * ri) / (sp * 2.5)));
        const h = Math.max(0, Math.min(0.9, (p.spokeHolePct ?? 25) / 100));
        // Uten hull samles alle eikene i ett punkt; minst 0,3 mm gjør at pennen ikke borer i papiret
        const r0 = Math.max(0.3, ri * h);
        for (let q = 0; q < n; q++) {
          const a = (q / n) * 2 * Math.PI;
          if (r0 < ri - 0.5) lines.push([[x + r0 * Math.cos(a), y + r0 * Math.sin(a)], [x + ri * Math.cos(a), y + ri * Math.sin(a)]]);
        }
      } else if (style === 'parallel-hatch') {
        const a = angle ?? rng.range(0, Math.PI) + turn;
        const ux = Math.cos(a);
        const uy = Math.sin(a);
        for (let o = -ri + sp; o < ri; o += sp) {
          const h = Math.sqrt(ri * ri - o * o);
          if (h <= 0.3) continue;
          lines.push([[x - uy * o - ux * h, y + ux * o - uy * h], [x - uy * o + ux * h, y + ux * o + uy * h]]);
        }
      }
      return lines;
    };
    own.fill({ ...base, pattern: engine, angle: angle ?? 0, extra: style === 'concentric-rings' ? { contourMax: p.concentricRings } : {}, draw, special: !engine });
  }
  return [
    { layerIndex: 0, name: p.layerBySize ? 'Store sirkler' : 'Sirkler', polylines: big },
    { layerIndex: 1, name: 'Små sirkler', polylines: small },
  ].filter((l) => l.polylines.length).concat(own.guides);
}
