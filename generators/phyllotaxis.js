// generators/phyllotaxis.js
// Fyllotaksis (solsikkemønster) etter Helmut Vogels modell (1979): frø nummer n ligger i
// avstand c·√n fra midten og er dreid n · 137,508° (det gylne vinkelen). Da oppstår spiralene
// som finnes i solsikker, kongler og kaktus; antallet spiraler er Fibonacci-tall (13, 21, 34, 55 …).
// Hvert frø kan tegnes som sirkel, dråpe, kronblad, spiral, mangekant eller strek, og
// spiralene (parastikiene) kan tegnes for seg på et eget lag.

const GOLDEN = 137.50776405003785;
const FIB = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377];

const PRESETS = {
  sunflower: { count: 900, element: 'circle', sizeMode: 'grow', exponent: 0.5, angleDeg: GOLDEN, spirals: 'none' },
  daisy: { count: 600, element: 'petal', sizeMode: 'grow', exponent: 0.5, angleDeg: GOLDEN, spirals: 'none' },
  cone: { count: 400, element: 'scale', sizeMode: 'grow', exponent: 0.62, angleDeg: GOLDEN, spirals: 'none' },
  spirals: { count: 1200, element: 'none', sizeMode: 'grow', exponent: 0.5, angleDeg: GOLDEN, spirals: 'both' },
  galaxy: { count: 700, element: 'spiral', sizeMode: 'grow', exponent: 0.5, angleDeg: GOLDEN, spirals: 'none' },
  offGolden: { count: 800, element: 'circle', sizeMode: 'equal', exponent: 0.5, angleDeg: 137.3, spirals: 'none' },
};
const PRESET_LABELS = {
  sunflower: 'Solsikke (sirkler)',
  daisy: 'Prestekrage (kronblader)',
  cone: 'Kongle (skjell)',
  spirals: 'Bare spiralene',
  galaxy: 'Små spiraler',
  offGolden: 'Litt feil vinkel (armer)',
};

export const meta = {
  id: 'phyllotaxis',
  name: 'Fyllotaksis (solsikkemønster)',
  category: 'Organisk vekst',
  // Ren matematikk; seed virker bare når frøene har tilfeldig størrelse
  seedless: (p) => !(p.sizeJitter > 0),
  presets: PRESETS,
  params: [
    { key: 'style', label: 'Stil', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'sunflower', preset: true },
    { key: 'count', label: 'Antall frø', type: 'range', min: 20, max: 5000, step: 10, default: 900 },
    { key: 'angleDeg', label: 'Vinkel mellom frø (°; gyllen = 137,508)', type: 'range', min: 130, max: 145, step: 0.001, default: GOLDEN, help: 'Den gylne vinkelen gir jevn fordeling. Små avvik gir tydelige armer.' },
    { key: 'exponent', label: 'Spredning (0,5 = jevn skive)', type: 'range', min: 0.3, max: 1, step: 0.01, default: 0.5, help: 'Over 0,5 blir frøene glissere utover, som i en kongle sett ovenfra.' },
    { key: 'fillPaper', label: 'Fyll arket', type: 'select', options: ['fit', 'cover'], labels: { fit: 'Hele skiven på arket', cover: 'Fyll hele arket (kuttes ved kanten)' }, default: 'fit' },
    { key: 'sizePct', label: 'Størrelse (% av arket)', type: 'range', min: 10, max: 100, step: 1, default: 92 },
    { key: 'holeFrac', label: 'Hull i midten', type: 'range', min: 0, max: 0.8, step: 0.01, default: 0 },
    { type: 'heading', label: 'Frøene' },
    { key: 'element', label: 'Form på hvert frø', type: 'select', options: ['circle', 'drop', 'petal', 'scale', 'spiral', 'polygon', 'line', 'cross', 'none'], labels: { circle: 'Sirkel', drop: 'Dråpe', petal: 'Kronblad', scale: 'Skjell (kongle)', spiral: 'Liten spiral', polygon: 'Mangekant', line: 'Strek mot midten', cross: 'Kryss', none: 'Ingen (bare spiraler)' }, default: 'circle' },
    { key: 'elementSize', label: 'Frøstørrelse (andel av avstanden)', type: 'range', min: 0.1, max: 1.5, step: 0.01, default: 0.8, showIf: (p) => p.element !== 'none' },
    { key: 'sizeMode', label: 'Størrelse utover', type: 'select', options: ['equal', 'grow', 'shrink'], labels: { equal: 'Like store', grow: 'Større utover', shrink: 'Mindre utover' }, default: 'grow', showIf: (p) => p.element !== 'none' },
    { key: 'polygonSides', label: 'Antall hjørner', type: 'range', min: 3, max: 10, step: 1, default: 6, showIf: { element: 'polygon' } },
    { key: 'spiralTurns', label: 'Spiralens omdreininger', type: 'range', min: 0.5, max: 6, step: 0.1, default: 2, showIf: { element: 'spiral' } },
    { key: 'rings', label: 'Ringer i hvert frø', type: 'range', min: 1, max: 6, step: 1, default: 1, showIf: (p) => ['circle', 'polygon', 'drop', 'petal', 'scale'].includes(p.element), help: 'Flere ringer inni hverandre gjør frøene mørkere.' },
    { key: 'sizeJitter', label: 'Tilfeldig størrelse', type: 'range', min: 0, max: 0.6, step: 0.01, default: 0 },
    { type: 'heading', label: 'Spiraler (parastikier)' },
    { key: 'spirals', label: 'Tegn spiralene', type: 'select', options: ['none', 'left', 'right', 'both'], labels: { none: 'Nei', left: 'Den ene retningen', right: 'Den andre retningen', both: 'Begge (rutenett)' }, default: 'none' },
    { key: 'spiralFamily', label: 'Hvilke spiraler (Fibonacci-tall)', type: 'select', options: ['auto', '8', '13', '21', '34', '55', '89'], labels: { auto: 'Automatisk (tydeligste)' }, default: 'auto', showIf: (p) => p.spirals !== 'none' },
  ],
};

export function generate({ boundsMm: b, params: p, rng }) {
  const N = Math.round(p.count);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const half = p.fillPaper === 'cover' ? Math.hypot(b.w, b.h) / 2 : Math.min(b.w, b.h) / 2;
  const R = half * (p.sizePct / 100);
  const e = p.exponent;
  const hole = p.holeFrac;
  const a0 = (p.angleDeg * Math.PI) / 180;
  // Frø n = 1..N; radius normalisert slik at ytterste frø ligger på R (minus frøstørrelsen)
  const rn = (n) => hole + (1 - hole) * Math.pow(n / N, e);
  const pts = [];
  for (let n = 1; n <= N; n++) {
    const r = rn(n) * R;
    const th = n * a0;
    pts.push({ n, r, th, x: cx + r * Math.cos(th), y: cy + r * Math.sin(th) });
  }
  // Avstand til nabofrø (lokal tetthet): areal per frø
  const spacingAt = (n) => {
    const r1 = rn(Math.min(N, n + 0.5)) * R;
    const r0 = rn(Math.max(0, n - 0.5)) * R;
    return Math.sqrt(Math.PI * Math.max(1e-6, r1 * r1 - r0 * r0));
  };
  const layers = [];
  if (p.element !== 'none') {
    const out = [];
    const base = spacingAt(N * 0.7);
    for (const q of pts) {
      let s;
      if (p.sizeMode === 'equal') s = base;
      else if (p.sizeMode === 'grow') s = spacingAt(q.n);
      else s = base * (1.6 - (0.9 * q.n) / N);
      s *= p.elementSize * (1 + p.sizeJitter * (rng.random() * 2 - 1)) * 0.5;
      if (s < 0.15) continue;
      const rings = Math.round(p.rings);
      for (let k = 0; k < (['circle', 'polygon', 'drop', 'petal', 'scale'].includes(p.element) ? rings : 1); k++) {
        const sk = s * (1 - k / Math.max(1, rings));
        if (sk < 0.12) break;
        const shape = element(p, q, sk, cx, cy);
        if (shape) out.push(...shape);
      }
    }
    layers.push({ layerIndex: 0, name: 'Frø', polylines: out });
  }
  if (p.spirals !== 'none') {
    // Finn de to Fibonacci-tallene som gir naboer nærmest hverandre rundt de ytterste frøene
    let fam;
    if (p.spiralFamily === 'auto') {
      const probe = Math.floor(N * 0.8);
      const dist = (f) => (probe + f <= N ? Math.hypot(pts[probe - 1].x - pts[probe + f - 1].x, pts[probe - 1].y - pts[probe + f - 1].y) : Infinity);
      const cand = FIB.filter((f) => f < N / 3).sort((a, c) => dist(a) - dist(c));
      fam = cand.slice(0, 2).sort((a, c) => a - c);
      if (fam.length < 2) fam = [8, 13];
    } else {
      const f = Number(p.spiralFamily);
      const i = FIB.indexOf(f);
      fam = [f, FIB[Math.min(FIB.length - 1, i + 1)]];
    }
    const use = p.spirals === 'both' ? fam : p.spirals === 'left' ? [fam[0]] : [fam[1]];
    const lines = [];
    for (const f of use)
      for (let s = 1; s <= f; s++) {
        const pl = [];
        for (let n = s; n <= N; n += f) pl.push([pts[n - 1].x, pts[n - 1].y]);
        if (pl.length >= 2) lines.push(smoothCurve(pl));
      }
    layers.push({ layerIndex: layers.length, name: 'Spiraler', polylines: lines });
  }
  return layers;
}

function element(p, q, s, cx, cy) {
  const { x, y, th } = q;
  const ang = Math.atan2(y - cy, x - cx) || th;
  const circ = (rx, ry, rot, k = 24, f = null) => {
    const pl = [];
    for (let i = 0; i <= k; i++) {
      const t = (i / k) * Math.PI * 2;
      const [u, v] = f ? f(t) : [Math.cos(t) * rx, Math.sin(t) * ry];
      pl.push([x + u * Math.cos(rot) - v * Math.sin(rot), y + u * Math.sin(rot) + v * Math.cos(rot)]);
    }
    return pl;
  };
  const k = Math.max(10, Math.min(40, Math.round(s * 8)));
  switch (p.element) {
    case 'circle':
      return [circ(s, s, 0, k)];
    case 'polygon': {
      const n = Math.round(p.polygonSides);
      return [circ(s, s, ang, n)];
    }
    case 'drop':
      // Dråpe med spissen mot midten
      return [circ(s, s, ang, k, (t) => [-Math.cos(t) * s * 1.3, Math.sin(t) * Math.sin(t / 2) * s])];
    case 'petal':
      return [circ(s, s, ang, k, (t) => [Math.cos(t) * s * 1.7, Math.sin(t) * s * 0.55])];
    case 'scale': {
      // Skjell: en halv ellipse som buer seg utover, åpen mot midten
      const pl = [];
      for (let i = 0; i <= k; i++) {
        const t = -Math.PI / 2 + (i / k) * Math.PI;
        const u = Math.cos(t) * s * 1.1 - s * 0.35;
        const v = Math.sin(t) * s;
        pl.push([x + u * Math.cos(ang) - v * Math.sin(ang), y + u * Math.sin(ang) + v * Math.cos(ang)]);
      }
      return [pl];
    }
    case 'spiral': {
      const turns = p.spiralTurns;
      const pl = [];
      const m = Math.max(12, Math.round(turns * 18));
      for (let i = 0; i <= m; i++) {
        const t = i / m;
        const a = ang + t * turns * Math.PI * 2;
        pl.push([x + s * t * Math.cos(a), y + s * t * Math.sin(a)]);
      }
      return [pl];
    }
    case 'line':
      return [[[x - Math.cos(ang) * s, y - Math.sin(ang) * s], [x + Math.cos(ang) * s, y + Math.sin(ang) * s]]];
    case 'cross': {
      const c = Math.cos(ang) * s;
      const d = Math.sin(ang) * s;
      return [[[x - c, y - d], [x + c, y + d]], [[x + d, y - c], [x - d, y + c]]];
    }
    default:
      return null;
  }
}

// Catmull–Rom gjennom punktene, så spiralene blir myke buer
function smoothCurve(pts, sub = 6) {
  if (pts.length < 3) return pts;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
