// core/proportions.js
// Harmoniske proporsjoner: gyldne snitt, sølvsnitt, plastisk tall, rot-rektangler, tredjedeler,
// musikalske forhold, Modulor og dynamisk symmetri. Brukes til å forme og plassere tegneområdet,
// til hjelpelinjer på skjermen og til å gjøre terningen harmonisk (Fibonacci-tall, gylden vinkel).

const PHI = (1 + Math.sqrt(5)) / 2;
const SILVER = 1 + Math.SQRT2;
// Plastisk tall: den reelle roten av x³ = x + 1
const PLASTIC = 1.324717957244746;

/** Reglene. ratio = langside/kortside, cut = andel fra kanten der delingslinjen ligger. */
export const PROPORTION_RULES = {
  golden: { label: 'Det gylne snitt (1 : 1,618)', ratio: PHI, cut: 1 / (PHI * PHI) },
  fibonacci: { label: 'Fibonacci-tall (1, 2, 3, 5, 8, 13 …)', ratio: PHI, cut: 1 / (PHI * PHI) },
  silver: { label: 'Sølvsnittet (1 : 2,414)', ratio: SILVER, cut: 1 / SILVER },
  plastic: { label: 'Det plastiske tallet (1 : 1,325, Van der Laan)', ratio: PLASTIC, cut: 1 - 1 / PLASTIC },
  root2: { label: '√2-rektangel (som A4, 1 : 1,414)', ratio: Math.SQRT2, cut: 1 - 1 / Math.SQRT2 },
  root3: { label: '√3-rektangel (1 : 1,732)', ratio: Math.sqrt(3), cut: 1 / 3 },
  root5: { label: '√5-rektangel (1 : 2,236)', ratio: Math.sqrt(5), cut: 1 / (PHI * PHI) },
  thirds: { label: 'Tredjedelsregelen', ratio: 1.5, cut: 1 / 3 },
  octave: { label: 'Musikk: oktav (1 : 2)', ratio: 2, cut: 1 / 3 },
  fifth: { label: 'Musikk: kvint (2 : 3)', ratio: 1.5, cut: 2 / 5 },
  fourth: { label: 'Musikk: kvart (3 : 4)', ratio: 4 / 3, cut: 3 / 7 },
  modulor: { label: 'Le Corbusiers Modulor (gylne trinn)', ratio: PHI, cut: 1 / (PHI * PHI) },
  dynamic: { label: 'Dynamisk symmetri (Hambidge, diagonaler)', ratio: Math.sqrt(5), cut: 1 / (PHI * PHI) },
};
export const PROPORTION_IDS = ['none', ...Object.keys(PROPORTION_RULES)];
export const PROPORTION_LABELS = { none: 'Ingen', ...Object.fromEntries(Object.entries(PROPORTION_RULES).map(([k, v]) => [k, v.label])) };

/** Tall i rekken for regelen (til antall: armer, løkker, kopier, ruter …). */
export function seriesFor(rule, max = 400) {
  const out = [];
  if (rule === 'thirds') for (let v = 3; v <= max; v *= 2) out.push(v);
  else if (rule === 'octave') for (let v = 1; v <= max; v *= 2) out.push(v);
  else if (rule === 'fifth' || rule === 'fourth') {
    const [a, b] = rule === 'fifth' ? [2, 3] : [3, 4];
    for (let v = 1; v <= max; v++) if (v % a === 0 || v % b === 0) out.push(v);
  } else if (rule === 'silver') {
    // Pell-tallene: 1, 2, 5, 12, 29, 70 …
    let a = 1, b = 2;
    out.push(1);
    while (b <= max) { out.push(b); [a, b] = [b, 2 * b + a]; }
  } else if (rule === 'plastic') {
    // Padovan-tallene: 1, 2, 3, 4, 5, 7, 9, 12, 16, 21 …
    const p = [1, 1, 1];
    while (p[p.length - 1] <= max) p.push(p[p.length - 2] + p[p.length - 3]);
    for (const v of p) if (v <= max && !out.includes(v)) out.push(v);
  } else {
    // Fibonacci (gyldne snitt, Modulor og resten)
    let a = 1, b = 2;
    out.push(1);
    while (b <= max) { out.push(b); [a, b] = [b, a + b]; }
  }
  return out;
}

const COUNT_KEY = /count|copies|arms|rings|petals|lobes|sectors|cols|rows|turns|loops|spokes|points|sides|cusps|motifN|chainN|^n$|^p$|^q$|repeats|symmetry|folds|strands|waves|freq/i;
const ANGLE_KEY = /deg$|angle/i;

/** Gjør en terningverdi harmonisk etter regelen. Returnerer ny verdi (eller samme). */
export function snapToRule(def, v, rule) {
  if (!rule || rule === 'none' || !PROPORTION_RULES[rule] || def.type !== 'range') return v;
  const { min, max } = def;
  const step = def.step || 0;
  if (step >= 1 && COUNT_KEY.test(def.key) && max - min >= 4) {
    const series = seriesFor(rule, max).filter((x) => x >= min && x <= max);
    if (series.length) return series.reduce((best, x) => (Math.abs(x - v) < Math.abs(best - v) ? x : best), series[0]);
  }
  if (/ratio/i.test(def.key)) {
    const r = PROPORTION_RULES[rule].ratio;
    const cands = [1, r, r * r, 1 / r, 2 * r, r / 2].filter((x) => x >= min && x <= max);
    if (cands.length) {
      const best = cands.reduce((b, x) => (Math.abs(x - v) < Math.abs(b - v) ? x : b), cands[0]);
      const dec = step && step < 1 ? Math.min(6, String(step).split('.')[1]?.length || 0) : 3;
      return Number(best.toFixed(dec));
    }
  }
  if (ANGLE_KEY.test(def.key) && max - min >= 60) {
    // Gylden vinkel og delinger av sirkelen etter rekken
    const cands = [137.508, 222.492, -137.508, ...seriesFor(rule, 24).filter((n) => n >= 2).map((n) => 360 / n), ...seriesFor(rule, 24).filter((n) => n >= 2).map((n) => -360 / n), 0];
    const ok = cands.filter((x) => x >= min && x <= max);
    if (ok.length) return ok.reduce((best, x) => (Math.abs(x - v) < Math.abs(best - v) ? x : best), ok[0]);
  }
  return v;
}

/**
 * Tegneområdet formet etter regelen: et rektangel med regelens sideforhold, plassert på delingslinjen
 * (gyldne snitt, tredjedel …) eller i optisk midte. Returnerer nye grenser, eller b uendret.
 */
export function proportionBounds(paper, b, g) {
  const rule = PROPORTION_RULES[g.propRule];
  if (!rule || !g.propShapeArea) return b;
  const r = rule.ratio;
  const size = Math.max(0.2, Math.min(1, (g.propSizePct ?? 100) / 100));
  // Samme retning som tegneområdet (stående eller liggende)
  const portrait = b.h >= b.w;
  let w, h;
  if (portrait) {
    h = Math.min(b.h, b.w * r);
    w = h / r;
  } else {
    w = Math.min(b.w, b.h * r);
    h = w / r;
  }
  const place = g.propPlace || 'center';
  const cross = ['tl', 'tr', 'bl', 'br'].includes(place);
  // På et krysningspunkt må motivet være mindre enn hele området for at plasseringen skal synes
  const sz = cross && size >= 0.999 ? 0.5 : size;
  w *= sz;
  h *= sz;
  let x = b.x + (b.w - w) / 2;
  let y = b.y + (b.h - h) / 2;
  if (place === 'cut') {
    // Midten av motivet på delingslinjen ovenfra (og fra venstre når arket er liggende)
    const cy = b.y + b.h * rule.cut;
    y = Math.max(b.y, Math.min(b.y + b.h - h, cy - h / 2));
    if (!portrait) {
      const cx = b.x + b.w * rule.cut;
      x = Math.max(b.x, Math.min(b.x + b.w - w, cx - w / 2));
    }
  } else if (cross) {
    // Midten av motivet på et krysningspunkt mellom delingslinjene (som hjelpelinjene viser)
    const c = g.propRule === 'thirds' ? 1 / 3 : rule.cut;
    const fx = place === 'tl' || place === 'bl' ? Math.min(c, 1 - c) : Math.max(c, 1 - c);
    const fy = place === 'tl' || place === 'tr' ? Math.min(c, 1 - c) : Math.max(c, 1 - c);
    x = Math.max(b.x, Math.min(b.x + b.w - w, b.x + b.w * fx - w / 2));
    y = Math.max(b.y, Math.min(b.y + b.h - h, b.y + b.h * fy - h / 2));
  } else if (place === 'optical') {
    // Visuell balanse: større marg under enn over, i regelens forhold
    const free = b.h - h;
    y = b.y + free / (1 + Math.min(r, 2));
  }
  return { x, y, w, h };
}

/** Hjelpelinjer (bare på skjermen) for regelen, innenfor rektangelet b. */
export function proportionGuides(b, g) {
  const id = g.propRule;
  const rule = PROPORTION_RULES[id];
  if (!rule || !g.propGuides) return [];
  const kind = g.propGuideKind || 'lines';
  const L = [];
  const { x, y, w, h } = b;
  const line = (x0, y0, x1, y1) => L.push([[x0, y0], [x1, y1]]);
  const rect = () => L.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]);
  if (kind === 'lines') {
    rect();
    const c = id === 'thirds' ? [1 / 3, 2 / 3] : [rule.cut, 1 - rule.cut];
    for (const t of c) {
      line(x + w * t, y, x + w * t, y + h);
      line(x, y + h * t, x + w, y + h * t);
    }
  } else if (kind === 'diagonals') {
    // Dynamisk symmetri (Hambidge): diagonaler og de vinkelrette resiproke linjene fra hjørnene
    rect();
    line(x, y, x + w, y + h);
    line(x + w, y, x, y + h);
    const recip = (ax, ay, bx, by, cx, cy) => {
      // Fra hjørnet (cx, cy) vinkelrett på diagonalen a–b, til den treffer kanten
      const dx = bx - ax, dy = by - ay;
      const nx = -dy, ny = dx;
      let best = null;
      for (const t0 of [(x - cx) / nx, (x + w - cx) / nx, (y - cy) / ny, (y + h - cy) / ny]) {
        // Begge retninger: linjen går inn i rektangelet fra hjørnet
        const t = Math.abs(t0);
        if (!Number.isFinite(t) || t <= 1e-9) continue;
        const sg = Math.sign(t0);
        const px = cx + nx * t * sg, py = cy + ny * t * sg;
        if (px < x - 1e-6 || px > x + w + 1e-6 || py < y - 1e-6 || py > y + h + 1e-6) continue;
        if (!best || t < best.t) best = { t, px, py };
      }
      if (best) line(cx, cy, best.px, best.py);
    };
    recip(x, y, x + w, y + h, x + w, y);
    recip(x, y, x + w, y + h, x, y + h);
    recip(x + w, y, x, y + h, x, y);
    recip(x + w, y, x, y + h, x + w, y + h);
  } else if (kind === 'spiral') {
    // Rektangler som deles inn i kvadrater, med en kvartsirkel i hvert kvadrat (logaritmisk spiral)
    let rx = x, ry = y, rw = w, rh = h;
    const first = w >= h ? 0 : 1;
    const arc = (cx, cy, r, px0, py0, px1, py1) => {
      let a0 = Math.atan2(py0 - cy, px0 - cx);
      let a1 = Math.atan2(py1 - cy, px1 - cx);
      let d = a1 - a0;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const pts = [];
      for (let i = 0; i <= 24; i++) pts.push([cx + r * Math.cos(a0 + (d * i) / 24), cy + r * Math.sin(a0 + (d * i) / 24)]);
      return pts;
    };
    const spiral = [];
    L.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]);
    for (let k = 0; k < 10; k++) {
      const side = (first + k) % 4;
      const s = Math.min(rw, rh);
      if (s < 0.5) break;
      let sx, sy, pts;
      if (side === 0) { sx = rx; sy = ry; rx += s; rw -= s; pts = arc(sx + s, sy + s, s, sx, sy + s, sx + s, sy); }
      else if (side === 1) { sx = rx; sy = ry; ry += s; rh -= s; pts = arc(sx, sy + s, s, sx, sy, sx + s, sy + s); }
      else if (side === 2) { sx = rx + rw - s; sy = ry; rw -= s; pts = arc(sx, sy, s, sx + s, sy, sx, sy + s); }
      else { sx = rx; sy = ry + rh - s; rh -= s; pts = arc(sx + s, sy, s, sx + s, sy + s, sx, sy); }
      // Delingslinjen mellom kvadratet og resten
      if (side === 0) line(sx + s, sy, sx + s, sy + s);
      else if (side === 1) line(sx, sy + s, sx + s, sy + s);
      else if (side === 2) line(sx, sy, sx, sy + s);
      else line(sx, sy, sx + s, sy);
      if (spiral.length) pts.shift();
      spiral.push(...pts);
    }
    if (spiral.length > 1) L.push(spiral);
  } else if (kind === 'islamic') {
    // Åttedelt sirkelkonstruksjon (islamsk geometri): sirkel, to kvadrater og diagonaler
    const cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) / 2;
    const circ = [];
    for (let i = 0; i <= 96; i++) circ.push([cx + R * Math.cos((i / 96) * Math.PI * 2), cy + R * Math.sin((i / 96) * Math.PI * 2)]);
    L.push(circ);
    for (const off of [0, Math.PI / 4]) {
      const sq = [];
      for (let i = 0; i <= 4; i++) sq.push([cx + R * Math.cos(off + (i * Math.PI) / 2), cy + R * Math.sin(off + (i * Math.PI) / 2)]);
      L.push(sq);
    }
    for (let i = 0; i < 4; i++) line(cx + R * Math.cos((i * Math.PI) / 4), cy + R * Math.sin((i * Math.PI) / 4), cx - R * Math.cos((i * Math.PI) / 4), cy - R * Math.sin((i * Math.PI) / 4));
  } else if (kind === 'vesica') {
    // Gotisk konstruksjon: to sirkler gjennom hverandres sentrum (vesica piscis) og to likesidede trekanter.
    // Stående ark: sirklene over hverandre, som en spissbue.
    const cx = x + w / 2, cy = y + h / 2;
    const vert = h > w;
    const R = Math.min((vert ? h : w) / 3, (vert ? w : h) / 2) * 0.98;
    const P = (u, v) => (vert ? [cx + v, cy + u] : [cx + u, cy + v]);
    for (const ou of [-R / 2, R / 2]) {
      const c = [];
      for (let i = 0; i <= 96; i++) c.push(P(ou + R * Math.cos((i / 96) * Math.PI * 2), R * Math.sin((i / 96) * Math.PI * 2)));
      L.push(c);
    }
    const hgt = (R * Math.sqrt(3)) / 2;
    L.push([P(-R / 2, 0), P(R / 2, 0), P(0, -hgt), P(-R / 2, 0)]);
    L.push([P(-R / 2, 0), P(R / 2, 0), P(0, hgt), P(-R / 2, 0)]);
    L.push([P(0, -hgt), P(0, hgt)]);
  }
  return L;
}
