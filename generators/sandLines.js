// generators/sandLines.js
// Sandlinjer i to varianter:
// • Zen-hage (karesansui): rakede, parallelle linjer i sand med steiner; rundt hver stein ligger
//   ringer, og de rette linjene stopper mot den ytterste ringen. Linjene kan bølge.
// • Sandspline (etter Anders Hoff / inconvergent): en myk kurve gjennom noen få punkter som
//   driver litt for hver runde. Alle rundene tegnes oppå hverandre og blir et silkeaktig bånd.

import { chaikin } from '../core/polyline.js';

const PRESETS = {
  zen: { mode: 'zen', stoneCount: 3, ringCount: 7, waveAmpMm: 0, lineSpacingMm: 2.5 },
  zenWaves: { mode: 'zen', stoneCount: 4, ringCount: 6, waveAmpMm: 2.5, lineSpacingMm: 2.5 },
  zenOne: { mode: 'zen', stoneCount: 1, ringCount: 14, waveAmpMm: 0, lineSpacingMm: 2 },
  silk: { mode: 'spline', bands: 1, passes: 70, drift: 3, controlPoints: 9 },
  bands: { mode: 'spline', bands: 6, passes: 40, drift: 1.6, controlPoints: 7 },
  ring: { mode: 'spline', bands: 1, passes: 70, drift: 2.4, controlPoints: 12, splineShape: 'circle' },
};
const PRESET_LABELS = {
  zen: 'Zen-hage',
  zenWaves: 'Zen-hage med bølger',
  zenOne: 'Én stein, mange ringer',
  silk: 'Silkebånd (sandspline)',
  bands: 'Flere bånd',
  ring: 'Silkering',
};

export const meta = {
  id: 'sandLines',
  name: 'Sandlinjer (zen-hage og sandspline)',
  category: 'Støy og flyt',
  presets: PRESETS,
  params: [
    { key: 'style', label: 'Stil', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'zen', preset: true },
    { key: 'mode', label: 'Variant', type: 'select', options: ['zen', 'spline'], labels: { zen: 'Zen-hage (rakede linjer og steiner)', spline: 'Sandspline (drivende kurve)' }, default: 'zen' },
    // Zen-hage
    { type: 'heading', label: 'Zen-hage', showIf: { mode: 'zen' } },
    { key: 'lineSpacingMm', label: 'Avstand mellom linjene (mm)', type: 'range', min: 0.8, max: 10, step: 0.1, default: 2.5, showIf: { mode: 'zen' } },
    { key: 'lineAngleDeg', label: 'Linjenes retning (°)', type: 'range', min: 0, max: 180, step: 1, default: 0, showIf: { mode: 'zen' } },
    { key: 'waveAmpMm', label: 'Bølgehøyde (mm)', type: 'range', min: 0, max: 15, step: 0.1, default: 0, showIf: { mode: 'zen' } },
    { key: 'waveLengthMm', label: 'Bølgelengde (mm)', type: 'range', min: 5, max: 120, step: 1, default: 30, showIf: (p) => p.mode === 'zen' && p.waveAmpMm > 0 },
    { key: 'stoneCount', label: 'Antall steiner', type: 'range', min: 0, max: 12, step: 1, default: 3, showIf: { mode: 'zen' } },
    { key: 'stoneSizeMm', label: 'Steinstørrelse (mm)', type: 'range', min: 3, max: 60, step: 0.5, default: 14, showIf: (p) => p.mode === 'zen' && p.stoneCount > 0 },
    { key: 'stoneSizeVar', label: 'Ulik størrelse', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0.5, showIf: (p) => p.mode === 'zen' && p.stoneCount > 0 },
    { key: 'stoneRough', label: 'Ujevne steiner', type: 'range', min: 0, max: 0.6, step: 0.01, default: 0.2, showIf: (p) => p.mode === 'zen' && p.stoneCount > 0 },
    { key: 'ringCount', label: 'Ringer rundt hver stein', type: 'range', min: 0, max: 30, step: 1, default: 7, showIf: (p) => p.mode === 'zen' && p.stoneCount > 0 },
    { key: 'stoneFill', label: 'Skravering på steinene', type: 'select', options: ['none', 'contour', 'hatch'], labels: { none: 'Ingen', contour: 'Konturlinjer', hatch: 'Skrå streker' }, default: 'contour', showIf: (p) => p.mode === 'zen' && p.stoneCount > 0 },
    // Sandspline
    { type: 'heading', label: 'Sandspline', showIf: { mode: 'spline' } },
    { key: 'splineShape', label: 'Form', type: 'select', options: ['line', 'circle'], labels: { line: 'Linje', circle: 'Ring' }, default: 'line', showIf: { mode: 'spline' } },
    { key: 'bands', label: 'Antall bånd', type: 'range', min: 1, max: 20, step: 1, default: 1, showIf: (p) => p.mode === 'spline' && p.splineShape !== 'circle' },
    { key: 'controlPoints', label: 'Kontrollpunkter', type: 'range', min: 3, max: 30, step: 1, default: 9, showIf: { mode: 'spline' } },
    { key: 'passes', label: 'Runder (streker oppå hverandre)', type: 'range', min: 5, max: 400, step: 1, default: 70, showIf: { mode: 'spline' } },
    { key: 'drift', label: 'Drift per runde (mm)', type: 'range', min: 0.02, max: 8, step: 0.01, default: 3, showIf: { mode: 'spline' } },
    { key: 'driftOutward', label: 'Driver mest midt på', type: 'checkbox', default: true, showIf: { mode: 'spline' }, help: 'Endene står nesten stille, midten driver mest.' },
  ],
};

export function generate(ctx) {
  return ctx.params.mode === 'spline' ? spline(ctx) : zen(ctx);
}

function zen({ boundsMm: b, params: p, rng, noise }) {
  // Steiner som ikke overlapper (med ringene)
  const stones = [];
  const sp = p.lineSpacingMm;
  const rings = Math.round(p.ringCount);
  for (let k = 0; k < p.stoneCount; k++) {
    for (let t = 0; t < 80; t++) {
      const r = p.stoneSizeMm * 0.5 * (1 - p.stoneSizeVar * rng.random());
      const zone = r + (rings + 0.5) * sp;
      const x = b.x + rng.range(0.12, 0.88) * b.w;
      const y = b.y + rng.range(0.12, 0.88) * b.h;
      if (stones.some((s) => Math.hypot(s.x - x, s.y - y) < s.zone + zone + sp * 0.5)) continue;
      stones.push({ x, y, r, zone, seed: rng.range(0, 100) });
      break;
    }
  }
  // Ujevn steinradius rundt omkretsen
  const radius = (s, a, grow = 0) => (s.r + grow) * (1 + p.stoneRough * 0.5 * noise.fbm2(Math.cos(a) * 1.3 + s.seed, Math.sin(a) * 1.3 + s.seed, { octaves: 2 }) * (s.r / (s.r + grow)));
  const outline = (s, grow) => {
    const n = Math.max(24, Math.round(((s.r + grow) * Math.PI * 2) / 0.6));
    const pl = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = radius(s, a, grow);
      pl.push([s.x + r * Math.cos(a), s.y + r * Math.sin(a)]);
    }
    return pl;
  };
  const insideZone = (x, y) => stones.some((s) => {
    const a = Math.atan2(y - s.y, x - s.x);
    return Math.hypot(x - s.x, y - s.y) < radius(s, a, (rings + 0.5) * sp);
  });

  // Rakede linjer, dreid
  const th = (p.lineAngleDeg * Math.PI) / 180;
  const c = Math.cos(th);
  const sn = Math.sin(th);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const half = Math.hypot(b.w, b.h) / 2;
  const lines = [];
  const step = 0.5;
  for (let v = -half; v <= half; v += sp) {
    let cur = [];
    for (let u = -half; u <= half; u += step) {
      const wv = p.waveAmpMm > 0 ? p.waveAmpMm * Math.sin((u / p.waveLengthMm) * Math.PI * 2 + v * 0.02) : 0;
      const x = cx + u * c - (v + wv) * sn;
      const y = cy + u * sn + (v + wv) * c;
      const ok = x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h && !insideZone(x, y);
      if (ok) cur.push([x, y]);
      else if (cur.length) {
        if (cur.length > 1) lines.push(cur);
        cur = [];
      }
    }
    if (cur.length > 1) lines.push(cur);
  }
  const ringLines = [];
  const stoneLines = [];
  for (const s of stones) {
    for (let k = 1; k <= rings; k++) ringLines.push(outline(s, k * sp));
    stoneLines.push(outline(s, 0));
    if (p.stoneFill === 'contour') for (let g = -sp * 0.6; s.r + g > sp * 0.4; g -= sp * 0.6) stoneLines.push(outline(s, g));
    else if (p.stoneFill === 'hatch') {
      for (let d = -s.r; d <= s.r; d += sp * 0.5) {
        const seg = [];
        for (let t = -s.r; t <= s.r; t += 0.4) {
          const x = s.x + (t + d) * Math.SQRT1_2;
          const y = s.y + (t - d) * Math.SQRT1_2;
          const a = Math.atan2(y - s.y, x - s.x);
          if (Math.hypot(x - s.x, y - s.y) < radius(s, a, -0.4)) seg.push([x, y]);
          else if (seg.length > 1) break;
        }
        if (seg.length > 1) stoneLines.push(seg);
      }
    }
  }
  const out = [{ layerIndex: 0, name: 'Rakede linjer', polylines: lines }];
  if (ringLines.length) out.push({ layerIndex: 0, name: 'Rakede linjer', polylines: ringLines });
  if (stoneLines.length) out.push({ layerIndex: 1, name: 'Steiner', polylines: stoneLines });
  // Slå sammen lag med samme indeks
  const merged = [];
  for (const l of out) {
    const m = merged.find((q) => q.layerIndex === l.layerIndex);
    if (m) m.polylines.push(...l.polylines);
    else merged.push({ ...l, polylines: [...l.polylines] });
  }
  return merged;
}

function spline({ boundsMm: b, params: p, rng }) {
  const out = [];
  const n = Math.round(p.controlPoints);
  const passes = Math.round(p.passes);
  const circle = p.splineShape === 'circle';
  const bands = circle ? 1 : Math.round(p.bands);
  for (let k = 0; k < bands; k++) {
    let pts;
    if (circle) {
      const R = Math.min(b.w, b.h) * 0.32;
      pts = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return [b.x + b.w / 2 + R * Math.cos(a), b.y + b.h / 2 + R * Math.sin(a)];
      });
    } else {
      const y0 = b.y + (b.h * (k + 0.5)) / bands;
      pts = Array.from({ length: n }, (_, i) => [b.x + b.w * (0.06 + (0.88 * i) / (n - 1)), y0]);
    }
    const band = [];
    for (let q = 0; q < passes; q++) {
      const curve = chaikin(circle ? [...pts, pts[0]] : pts, 4);
      band.push(curve);
      pts = pts.map(([x, y], i) => {
        const w = circle || !p.driftOutward ? 1 : Math.sin((Math.PI * i) / (n - 1));
        const nx = x + rng.gaussian(0, p.drift) * w;
        const ny = y + rng.gaussian(0, p.drift) * w;
        return [Math.min(b.x + b.w, Math.max(b.x, nx)), Math.min(b.y + b.h, Math.max(b.y, ny))];
      });
    }
    out.push(...band);
  }
  return [{ layerIndex: 0, name: 'Sandspline', polylines: out }];
}
