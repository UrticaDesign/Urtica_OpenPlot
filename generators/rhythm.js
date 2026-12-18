// generators/rhythm.js
// Rytme og gjentakelse: rekker av motiver som vokser etter en regel (gyldne snitt 1 : 1,618,
// Fibonacci, sølvsnittet, √2, jevn økning eller eget forhold). Rad, søyle, rutenett, nøstet,
// spiral eller speilet rad. Ren matematikk, så seed endrer ingenting.

const PHI = (1 + Math.sqrt(5)) / 2;
const TAU = Math.PI * 2;

export const RHYTHM_RULES = {
  golden: { label: 'Det gylne snitt (× 1,618)', ratio: PHI },
  fibonacci: { label: 'Fibonacci (1, 1, 2, 3, 5, 8 …)' },
  silver: { label: 'Sølvsnittet (× 2,414)', ratio: 1 + Math.SQRT2 },
  root2: { label: '√2 (× 1,414, som A-formatene)', ratio: Math.SQRT2 },
  plastic: { label: 'Det plastiske tallet (× 1,325)', ratio: 1.324718 },
  arithmetic: { label: 'Jevn økning (1, 2, 3, 4 …)' },
  custom: { label: 'Eget forhold' },
};

export const meta = {
  id: 'rhythm',
  name: 'Rytme og gjentakelse',
  seedless: true,
  params: [
    { key: 'rule', label: 'Regel for veksten', type: 'select', options: Object.keys(RHYTHM_RULES), labels: Object.fromEntries(Object.entries(RHYTHM_RULES).map(([k, v]) => [k, v.label])), default: 'golden' },
    { key: 'ratio', label: 'Eget forhold (× per steg)', type: 'range', min: 1.02, max: 3, step: 0.01, default: 1.25, showIf: { rule: 'custom' } },
    { key: 'count', label: 'Antall motiver', type: 'range', min: 2, max: 40, step: 1, default: 7 },
    { key: 'motif', label: 'Motiv', type: 'select', options: ['circle', 'square', 'diamond', 'triangle', 'hexagon', 'arc', 'line'], labels: { circle: 'Sirkel', square: 'Kvadrat', diamond: 'Rombe', triangle: 'Trekant', hexagon: 'Sekskant', arc: 'Halvsirkel (bue)', line: 'Loddrett strek' }, default: 'circle' },
    { key: 'layout', label: 'Oppstilling', type: 'select', options: ['row', 'column', 'mirror', 'grid', 'nested', 'spiral'], labels: { row: 'Rad (vokser mot høyre)', column: 'Søyle (vokser nedover)', mirror: 'Speilet rad (vokser mot midten)', grid: 'Rutenett (kolonner og rader følger regelen)', nested: 'Nøstet (inni hverandre)', spiral: 'Spiral (gyldne vinkel)' }, default: 'row' },
    { key: 'align', label: 'Motivene står', type: 'select', options: ['center', 'base', 'top'], labels: { center: 'På midtlinjen', base: 'På en grunnlinje', top: 'Henger fra en linje' }, default: 'center', showIf: { layout: ['row', 'column', 'mirror'] } },
    { key: 'gapRatio', label: 'Luft mellom motivene (andel av motivet)', type: 'range', min: 0, max: 1.5, step: 0.01, default: 0.25, showIf: { layout: ['row', 'column', 'mirror', 'grid'] } },
    { key: 'gapFollows', label: 'Luften vokser med motivet', type: 'checkbox', default: true, showIf: { layout: ['row', 'column', 'mirror'] } },
    { key: 'repeatRows', label: 'Antall rekker', type: 'range', min: 1, max: 12, step: 1, default: 1, showIf: { layout: ['row', 'column', 'mirror'] } },
    { key: 'alternate', label: 'Annenhver rekke snur', type: 'checkbox', default: true, showIf: (p) => ['row', 'column', 'mirror'].includes(p.layout) && p.repeatRows > 1 },
    { key: 'echo', label: 'Ekko: linjer inni hvert motiv', type: 'range', min: 1, max: 12, step: 1, default: 1 },
    { key: 'echoGrows', label: 'Ekkoet følger rytmen (flere linjer i store motiver)', type: 'checkbox', default: false, showIf: (p) => p.echo > 1 },
    { key: 'rotateStepDeg', label: 'Drei hvert motiv (°)', type: 'range', min: -90, max: 90, step: 0.5, default: 0, showIf: { motif: '!circle' } },
    { key: 'colorBy', label: 'Farger', type: 'select', options: ['one', 'alternate', 'size'], labels: { one: 'Én penn', alternate: 'Annethvert motiv på neste penn', size: 'Etter størrelse (små og store hver for seg)' }, default: 'one' },
  ],
};

/** Størrelsene i rekken, relative (første = 1). */
export function rhythmSizes(rule, n, ratio = 1.25) {
  const out = [];
  if (rule === 'fibonacci') {
    let a = 1, b = 1;
    for (let i = 0; i < n; i++) {
      out.push(a);
      [a, b] = [b, a + b];
    }
  } else if (rule === 'arithmetic') for (let i = 0; i < n; i++) out.push(i + 1);
  else {
    const r = rule === 'custom' ? ratio : RHYTHM_RULES[rule]?.ratio ?? PHI;
    for (let i = 0; i < n; i++) out.push(r ** i);
  }
  return out;
}

function motifPts(kind, cx, cy, s, rot) {
  const r = s / 2;
  const poly = (k, a0) => {
    const pts = [];
    for (let i = 0; i <= k; i++) {
      const a = a0 + rot + (i / k) * TAU;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return pts;
  };
  switch (kind) {
    case 'square': {
      // Kvadrat med side s (hjørnene på en sirkel med radius s/√2)
      const q = r * Math.SQRT2;
      const pts = [];
      for (let i = 0; i <= 4; i++) {
        const a = Math.PI / 4 + rot + (i / 4) * TAU;
        pts.push([cx + q * Math.cos(a), cy + q * Math.sin(a)]);
      }
      return [pts];
    }
    case 'diamond':
      return [poly(4, 0)];
    case 'triangle':
      return [poly(3, -Math.PI / 2)];
    case 'hexagon':
      return [poly(6, 0)];
    case 'arc': {
      const pts = [];
      for (let i = 0; i <= 48; i++) {
        const a = Math.PI + rot + (i / 48) * Math.PI;
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a) + r / 2]);
      }
      return [pts];
    }
    case 'line': {
      const dx = Math.sin(rot) * r, dy = Math.cos(rot) * r;
      return [[[cx - dx, cy - dy], [cx + dx, cy + dy]]];
    }
    default: {
      const n = Math.max(24, Math.min(240, Math.ceil(s * 3)));
      const pts = [];
      for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos((i / n) * TAU), cy + r * Math.sin((i / n) * TAU)]);
      return [pts];
    }
  }
}

export function generate({ boundsMm: b, params: p }) {
  const n = Math.max(2, Math.round(p.count ?? 7));
  const sizes = rhythmSizes(p.rule, n, p.ratio);
  const items = []; // { cx, cy, s, i } i relative enheter
  const gapR = Math.max(0, p.gapRatio ?? 0.25);
  const layout = p.layout || 'row';
  const rowsN = Math.max(1, Math.round(p.repeatRows ?? 1));
  const linear = (seq) => {
    // Motivene etter hverandre langs x, med luft; y etter justering
    const max = Math.max(...seq);
    const g0 = gapR * (p.gapFollows === false ? max * 0.3 : 1);
    let x = 0;
    const out = [];
    seq.forEach((s, k) => {
      const gap = p.gapFollows === false ? g0 : s * gapR;
      if (k > 0) x += gap / 2;
      const cy = p.align === 'base' ? -s / 2 : p.align === 'top' ? s / 2 : 0;
      out.push({ cx: x + s / 2, cy, s, i: k });
      x += s + gap / 2;
    });
    return { out, len: x, thick: max };
  };
  if (layout === 'grid') {
    // Kolonnebredder og radhøyder følger regelen; motivet fyller cellen
    const xs = [0], ys = [0];
    for (const s of sizes) xs.push(xs[xs.length - 1] + s * (1 + gapR));
    for (const s of sizes) ys.push(ys[ys.length - 1] + s * (1 + gapR));
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const s = Math.min(sizes[i], sizes[j]);
        items.push({ cx: xs[i] + (sizes[i] * (1 + gapR)) / 2, cy: ys[j] + (sizes[j] * (1 + gapR)) / 2, s, i: Math.max(i, j) });
      }
  } else if (layout === 'nested') {
    for (let i = 0; i < n; i++) items.push({ cx: 0, cy: 0, s: sizes[i], i });
  } else if (layout === 'spiral') {
    // Motivene på en spiral med den gyldne vinkelen; avstanden fra midten vokser med motivet
    const ga = Math.PI * (3 - Math.sqrt(5));
    let rad = 0;
    for (let i = 0; i < n; i++) {
      const s = sizes[i];
      rad += i === 0 ? 0 : (s + sizes[i - 1]) * 0.5;
      items.push({ cx: rad * Math.cos(i * ga), cy: rad * Math.sin(i * ga), s, i });
    }
  } else {
    const seq = layout === 'mirror' ? [...sizes, ...sizes.slice(0, -1).reverse()] : sizes;
    const { out, thick } = linear(seq);
    const step = thick * (1 + gapR);
    for (let r = 0; r < rowsN; r++) {
      const flip = p.alternate !== false && r % 2 === 1;
      const total = out.length ? out[out.length - 1].cx + out[out.length - 1].s / 2 : 0;
      for (const it of out) {
        const along = flip ? total - it.cx : it.cx;
        const across = it.cy + r * step;
        const idx = layout === 'mirror' ? Math.min(it.i, seq.length - 1 - it.i) : it.i;
        if (layout === 'column') items.push({ cx: across, cy: along, s: it.s, i: idx });
        else items.push({ cx: along, cy: across, s: it.s, i: idx });
      }
    }
  }
  if (!items.length) return [];
  // Tilpass til tegneområdet
  // Kvadrater som dreies, rekker lenger ut enn halve siden
  const ext = p.motif === 'square' && p.rotateStepDeg ? Math.SQRT2 : 1;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const it of items) {
    const h = (it.s / 2) * ext;
    x0 = Math.min(x0, it.cx - h); x1 = Math.max(x1, it.cx + h);
    y0 = Math.min(y0, it.cy - h); y1 = Math.max(y1, it.cy + h);
  }
  const k = Math.min(b.w / Math.max(1e-6, x1 - x0), b.h / Math.max(1e-6, y1 - y0));
  const ox = b.x + (b.w - (x1 - x0) * k) / 2 - x0 * k;
  const oy = b.y + (b.h - (y1 - y0) * k) / 2 - y0 * k;
  const layerN = Math.max(1, Math.min(6, p.layerCount || 1));
  const layers = new Map();
  const add = (li, pls) => {
    if (!layers.has(li)) layers.set(li, []);
    layers.get(li).push(...pls);
  };
  const echo = Math.max(1, Math.round(p.echo ?? 1));
  const rotStep = ((p.rotateStepDeg ?? 0) * Math.PI) / 180;
  const median = [...sizes].sort((a, c) => a - c)[Math.floor(sizes.length / 2)];
  items.forEach((it, idx) => {
    const cx = ox + it.cx * k, cy = oy + it.cy * k, s = it.s * k;
    const li = p.colorBy === 'alternate' ? idx % layerN : p.colorBy === 'size' ? (it.s >= median ? Math.min(1, layerN - 1) : 0) : 0;
    const copies = p.echoGrows ? Math.max(1, Math.round((echo * it.s) / Math.max(...sizes))) : echo;
    for (let e = 0; e < copies; e++) {
      const f = 1 - e / copies;
      if (s * f < 0.3) break;
      add(li, motifPts(p.motif || 'circle', cx, cy, s * f, it.i * rotStep));
    }
  });
  return [...layers.entries()].sort((a, c) => a[0] - c[0]).map(([li, polylines]) => ({ layerIndex: li, polylines }));
}
