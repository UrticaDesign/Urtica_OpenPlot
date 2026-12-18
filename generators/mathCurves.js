// generators/mathCurves.js
// Matematiske kurver: superformelen (Gielis), sommerfuglkurven (Fay), limaçon og kardioide,
// superellipse (Lamé) og spiraler. Kan gjentas innover med skalering og rotasjon.

export const meta = {
  id: 'mathCurves',
  name: 'Matematiske kurver',
  category: 'Matematikk',
  seedless: (p) => !p.randomize,
  params: [
    { key: 'curve', label: 'Kurve', type: 'select', options: ['superformula', 'butterfly', 'limacon', 'superellipse', 'rose', 'lemniscate', 'astroid', 'archimedes', 'fermat', 'logarithmic', 'lituus', 'cochleoid'], labels: { rose: 'Rosekurve (Grandi)', lemniscate: 'Lemniskate (Bernoulli, uendelighetstegn)', lituus: 'Lituus-spiral (Cotes)', superformula: 'Superformelen (Gielis 2003)', butterfly: 'Sommerfuglkurven (Fay 1989)', limacon: 'Limaçon og kardioide (Pascal)', superellipse: 'Superellipse (Lamé 1818)', archimedes: 'Arkimedes-spiral', fermat: 'Fermats spiral', logarithmic: 'Logaritmisk spiral (Bernoulli)', cochleoid: 'Kokleoide (sneglehuskurve)', astroid: 'Astroide og hyposykloider' }, default: 'superformula', onPick: { superellipse: { copies: 1, superN: 4, rotateStepDeg: 0, morph: 0 } } },
    { key: 'm', label: 'Symmetri (m)', type: 'range', min: 0, max: 24, step: 0.5, default: 6, showIf: { curve: 'superformula' } },
    { key: 'n1', label: 'n1 (rundhet)', type: 'range', min: 0.1, max: 20, step: 0.05, default: 1, showIf: { curve: 'superformula' } },
    { key: 'n2', label: 'n2', type: 'range', min: 0.1, max: 20, step: 0.05, default: 7, showIf: { curve: 'superformula' } },
    { key: 'n3', label: 'n3', type: 'range', min: 0.1, max: 20, step: 0.05, default: 8, showIf: { curve: 'superformula' } },
    { key: 'limaconA', label: 'Form (0 = sirkel, 1 = kardioide, over 1 = løkke)', type: 'range', min: 0, max: 3, step: 0.01, default: 1, showIf: { curve: 'limacon' } },
    { key: 'superN', label: 'Eksponent (2 = ellipse, høy = firkant, under 1 = stjerne)', type: 'range', min: 0.2, max: 12, step: 0.05, default: 4, showIf: { curve: 'superellipse' } },
    { key: 'roseN', label: 'Kronblad (teller)', type: 'range', min: 1, max: 15, step: 1, default: 5, showIf: { curve: 'rose' } },
    { key: 'roseD', label: 'Kronblad (nevner, gir overlapp)', type: 'range', min: 1, max: 9, step: 1, default: 1, showIf: { curve: 'rose' } },
    { key: 'cusps', label: 'Antall spisser', type: 'range', min: 3, max: 12, step: 1, default: 4, showIf: { curve: 'astroid' } },
    { key: 'turns', label: 'Antall omdreininger', type: 'range', min: 1, max: 40, step: 0.5, default: 8, showIf: { curve: ['archimedes', 'fermat', 'logarithmic', 'lituus', 'cochleoid', 'butterfly'] } },
    { key: 'logGrowth', label: 'Vekst per omdreining', type: 'range', min: 1.05, max: 3, step: 0.01, default: 1.3, showIf: { curve: 'logarithmic' } },
    { key: 'spiralHole', label: 'Åpning i midten (andel av radius)', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0, showIf: (p) => SPIRALS.includes(p.curve), help: 'Spiralen starter et stykke ut fra midten, så midten blir et åpent hull.' },
    { key: 'centerX', label: 'Midtpunkt, vannrett (0 = venstre, 1 = høyre)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'centerY', label: 'Midtpunkt, loddrett (0 = øverst, 1 = nederst)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { type: 'heading', label: 'Gjentakelse' },
    { key: 'copies', label: 'Antall kopier', type: 'range', min: 1, max: 120, step: 1, default: 24, showIf: (p) => !SPIRALS.includes(p.curve) },
    { key: 'spiralCopies', label: 'Antall kopier', type: 'range', min: 1, max: 60, step: 1, default: 1, showIf: (p) => SPIRALS.includes(p.curve), help: 'Spiraler tegnes som én kurve. Flere kopier lagt oppå hverandre blir fort så tette at det ser ut som fyll.' },
    { key: 'scaleStep', label: 'Skalering per kopi', type: 'range', min: 0.8, max: 1, step: 0.001, default: 0.96, showIf: (p) => copiesOf(p) > 1 },
    { key: 'rotateStepDeg', label: 'Rotasjon per kopi (°)', type: 'range', min: -30, max: 30, step: 0.1, default: 3, showIf: (p) => copiesOf(p) > 1 },
    { key: 'morph', label: 'Formen endres gjennom kopiene', type: 'range', min: -1, max: 1, step: 0.01, default: 0.3, showIf: (p) => copiesOf(p) > 1 && (p.curve === 'superformula' || p.curve === 'superellipse' || p.curve === 'limacon') },
    { type: 'heading', label: 'Når linjene blir for tette' },
    { key: 'autoThin', label: 'Tynn ut automatisk', type: 'checkbox', default: true, help: 'Kopier og spiralrunder som ville ligge tettere enn minsteavstanden, tegnes ikke. Da blir det ikke svarte «fylte» felt.' },
    { key: 'minGapMm', label: 'Minste avstand mellom linjene (mm)', type: 'range', min: 0.2, max: 10, step: 0.1, default: 1, showIf: { autoThin: true } },
    { key: 'minSizePct', label: 'Stopp kopiene innerst ved (% av størrelsen)', type: 'range', min: 0, max: 90, step: 1, default: 0, showIf: (p) => copiesOf(p) > 1 },
    { key: 'randomize', label: 'Tilfeldig variasjon (bruker seed)', type: 'checkbox', default: false },
    { key: 'sizePct', label: 'Størrelse (%)', type: 'range', min: 10, max: 100, step: 1, default: 92 },
  ],
};

const TAU = Math.PI * 2;
const SPIRALS = ['archimedes', 'fermat', 'logarithmic', 'lituus', 'cochleoid'];
function copiesOf(p) {
  return Math.max(1, Math.round(SPIRALS.includes(p.curve) ? p.spiralCopies ?? 1 : p.copies ?? 24));
}

export function generate({ boundsMm: b, params: p, rng }) {
  const cx = b.x + b.w * (p.centerX ?? 0.5), cy = b.y + b.h * (p.centerY ?? 0.5);
  const R = (Math.min(b.w, b.h) / 2) * ((p.sizePct ?? 92) / 100);
  const copies = copiesOf(p);
  const hole = SPIRALS.includes(p.curve) ? Math.max(0, Math.min(0.95, p.spiralHole ?? 0)) : 0;
  const out = [];
  const minGap = p.autoThin === false ? 0 : Math.max(0, p.minGapMm ?? 1);
  let lastR = Infinity;
  for (let k = 0; k < copies; k++) {
    const t = copies > 1 ? k / (copies - 1) : 0;
    // Utdynning: hopp over kopier som ligger tettere enn minsteavstanden til forrige tegnede kopi
    const Rk = R * Math.pow(p.scaleStep ?? 0.96, k);
    if (copies > 1 && Rk < (R * (p.minSizePct ?? 0)) / 100) break;
    if (k > 0 && minGap > 0 && lastR - Rk < minGap) continue;
    lastR = Rk;
    const q = { ...p };
    const mo = (p.morph ?? 0.3) * t;
    if (p.curve === 'superformula') {
      q.n1 = Math.max(0.1, p.n1 * (1 + mo));
      q.n2 = Math.max(0.1, p.n2 * (1 - mo * 0.5));
    } else if (p.curve === 'superellipse') q.superN = Math.max(0.2, p.superN * (1 + mo * 1.5));
    else if (p.curve === 'limacon') q.limaconA = Math.max(0, p.limaconA + mo * 1.5);
    if (p.randomize) {
      q.n1 *= 1 + rng.gaussian(0, 0.08);
      q.n2 *= 1 + rng.gaussian(0, 0.08);
    }
    if (minGap > 0 && SPIRALS.includes(p.curve) && p.curve !== 'logarithmic' && p.curve !== 'lituus') {
      // Avstand mellom rundene ≈ radius / runder (Fermat: to armer, tettest ytterst)
      const span = Rk * (1 - hole);
      const per = p.curve === 'fermat' ? 4 : 1;
      q.turns = Math.max(1, Math.min(q.turns ?? 8, span / (per * minGap)));
    }
    let raw = curvePoints(q);
    // Normaliser til radius 1
    let m = 1e-9;
    for (const [x, y] of raw) m = Math.max(m, Math.hypot(x, y));
    let parts = [raw];
    if (hole > 0) {
      // Åpning i midten: radien flyttes utover, r' = hull + (1 - hull)·r
      const push = (pl) => pl.map(([x, y]) => {
        const r = Math.hypot(x, y);
        if (r < 1e-12) return [hole * m, 0];
        const k2 = (hole * m + (1 - hole) * r) / r;
        return [x * k2, y * k2];
      });
      // Fermats spiral har to armer som møtes i midten: tegnes hver for seg rundt hullet
      parts = raw.split ? [raw.slice(0, raw.split), raw.slice(raw.split)].map(push) : [push(raw)];
    }
    const s = (R * Math.pow(p.scaleStep ?? 0.96, k)) / m;
    const a = (((p.rotateStepDeg ?? 3) * k) * Math.PI) / 180 + (p.randomize ? rng.gaussian(0, 0.02) : 0);
    const c = Math.cos(a), sn = Math.sin(a);
    if (minGap > 0 && (p.curve === 'logarithmic' || p.curve === 'lituus')) {
      // Tettest innerst: start der avstanden mellom rundene er minst minsteavstanden
      const sc = Rk / m;
      const g = p.curve === 'logarithmic' ? Math.max(1.0001, p.logGrowth ?? 1.3) : null;
      parts = parts.map((pl) => pl.filter(([x, y]) => {
        const r = Math.hypot(x, y) * sc;
        if (g) return r * (g - 1) >= minGap || r * (1 - 1 / g) >= minGap;
        // Lituus: r = c/√θ gir avstand mellom rundene ≈ 2π·r³/c² (c = største radius)
        return (TAU * r ** 3) / (Rk * Rk) >= minGap;
      })).filter((pl) => pl.length > 1);
    }
    for (const part of parts) out.push(part.map(([x, y]) => [cx + (x * c - y * sn) * s, cy + (x * sn + y * c) * s]));
  }
  return [{ layerIndex: 0, name: 'Kurver', polylines: out }];
}

function curvePoints(p) {
  const pts = [];
  const N = 1400;
  switch (p.curve) {
    case 'butterfly': {
      const T = TAU * Math.max(1, (p.turns ?? 8) / 2);
      for (let i = 0; i <= N * 4; i++) {
        const t = (i / (N * 4)) * T;
        const r = Math.exp(Math.sin(t)) - 2 * Math.cos(4 * t) - Math.pow(Math.sin((2 * t - Math.PI) / 24), 5);
        pts.push([Math.sin(t) * r, -Math.cos(t) * r]);
      }
      return pts;
    }
    case 'limacon':
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * TAU;
        const r = 1 + (p.limaconA ?? 1) * Math.cos(t);
        pts.push([Math.cos(t) * r, Math.sin(t) * r]);
      }
      return pts;
    case 'superellipse': {
      const n = p.superN ?? 4;
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * TAU;
        const c = Math.cos(t), s = Math.sin(t);
        pts.push([Math.sign(c) * Math.pow(Math.abs(c), 2 / n), Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]);
      }
      return pts;
    }
    case 'rose': {
      // r = cos(n/d · θ); lukker seg etter d (eller 2d) runder
      const n = Math.max(1, Math.round(p.roseN ?? 5)), d = Math.max(1, Math.round(p.roseD ?? 1));
      const rounds = (n * d) % 2 === 1 ? d : 2 * d;
      const M = N * rounds;
      for (let i = 0; i <= M; i++) {
        const t = (i / M) * Math.PI * rounds;
        const r = Math.cos((n / d) * t);
        pts.push([Math.cos(t) * r, Math.sin(t) * r]);
      }
      return pts;
    }
    case 'lemniscate':
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * TAU;
        const den = 1 + Math.sin(t) ** 2;
        pts.push([Math.cos(t) / den, (Math.sin(t) * Math.cos(t)) / den]);
      }
      return pts;
    case 'astroid': {
      const k = Math.max(3, Math.round(p.cusps ?? 4));
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * TAU;
        pts.push([(k - 1) * Math.cos(t) + Math.cos((k - 1) * t), (k - 1) * Math.sin(t) - Math.sin((k - 1) * t)]);
      }
      return pts;
    }
    case 'archimedes':
    case 'fermat':
    case 'logarithmic':
    case 'lituus':
    case 'cochleoid': {
      const T = TAU * (p.turns ?? 8);
      const M = Math.round(N * Math.max(1, (p.turns ?? 8) / 2));
      if (p.curve === 'fermat') {
        // To armer (pluss og minus)
        const arm = (sg) => {
          const a = [];
          for (let i = 0; i <= M; i++) {
            const t = (i / M) * T;
            const r = sg * Math.sqrt(t);
            a.push([Math.cos(t) * r, Math.sin(t) * r]);
          }
          return a;
        };
        const neg = arm(-1).reverse();
        const both = neg.concat(arm(1).slice(1));
        both.split = neg.length;
        return both;
      }
      for (let i = 1; i <= M; i++) {
        const t = (i / M) * T;
        let r;
        if (p.curve === 'archimedes') r = t;
        else if (p.curve === 'lituus') r = 1 / Math.sqrt(t / TAU + 0.23);
        else if (p.curve === 'logarithmic') r = Math.pow(p.logGrowth ?? 1.3, t / TAU);
        else r = Math.sin(t) / t;
        pts.push([Math.cos(t) * r, Math.sin(t) * r]);
      }
      return pts;
    }
    default: {
      // Superformelen: r(φ) = (|cos(mφ/4)|^n2 + |sin(mφ/4)|^n3)^(-1/n1)
      const m = p.m ?? 6;
      // Hele m lukker seg etter én runde; desimaltall trenger flere (halve: to runder osv.)
      const frac = Math.abs(m % 1);
      const rounds = frac < 1e-6 ? 1 : Math.min(8, Math.round(1 / Math.min(frac, 1 - frac)) * (frac === 0.5 ? 1 : 1));
      const M = N * rounds;
      for (let i = 0; i <= M; i++) {
        const t = (i / M) * TAU * rounds * (frac < 1e-6 ? 1 : 2);
        const v = Math.pow(Math.abs(Math.cos((m * t) / 4)), p.n2 ?? 7) + Math.pow(Math.abs(Math.sin((m * t) / 4)), p.n3 ?? 8);
        const r = Math.pow(Math.max(1e-9, v), -1 / (p.n1 ?? 1));
        pts.push([Math.cos(t) * r, Math.sin(t) * r]);
      }
      return pts;
    }
  }
}
