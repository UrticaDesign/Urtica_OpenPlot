// core/combs.js
// Kammer, pinner og snirkler som trekkes gjennom farge på vann. Hver tann skyver fargen med seg i retningen den går, mest
// helt inntil tannen og mindre utover. Alle flyttingene er skjær, så linjer aldri krysser hverandre. DOM-fri.
//
// Avstanden en tann flytter fargen, avtar som en eksponentialfunksjon (Aubrey Jaffer, se generators/credits.js). Koden er
// skrevet for dette programmet.

const TAU = Math.PI * 2;

/**
 * En kam som trekkes rett eller i bølger. Punktene endres ikke; det nye punktet kommer tilbake.
 * @param {object} o  deg: retningen tennene går (0 = mot høyre, 90 = nedover). gap: avstand mellom tennene (mm).
 *   shift: hvor langt fargen følger med ved tannen (mm). soft: hvor langt ut fra tannen fargen følger med (mm). start: hvor
 *   første tann står (del av gap). back: annenhver tann går motsatt vei. sway og wave: hvor langt og hvor ofte kammen svinger
 *   til siden (mm). phase: hvor i svingen den begynner (0–1). about: midten av arket
 */
export function comb({ deg, gap, shift, soft, start = 0, back = false, sway = 0, wave = 100, phase = 0, about = [0, 0] }) {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const far = Math.max(1, Math.ceil((soft * 7) / gap));
  // Uten gjennomsnittet blir mønsteret liggende midt på arket
  const mean = back ? 0 : (2 * soft) / gap;
  return ([x, y]) => {
    const [px, py] = [x - about[0], y - about[1]];
    const along = px * c + py * s;
    const side = -px * s + py * c;
    // Veien til tannen svinger: punktet måles fra den svingende linjen, og kommer tilbake til den etterpå
    const road = (a) => (sway ? sway * Math.sin((a / wave + phase) * TAU) : 0);
    const off = side - road(along);
    const near = Math.round(off / gap - start);
    let pull = -mean;
    for (let i = near - far; i <= near + far; i++) {
      const d = Math.abs(off - (i + start) * gap);
      pull += Math.exp(-d / soft) * (back && i & 1 ? -1 : 1);
    }
    const a = along + shift * pull;
    const q = off + road(a);
    return [about[0] + a * c - q * s, about[1] + a * s + q * c];
  };
}

/** Snirkler: en pinne dreies rundt i spiral i hvert punkt. Fargen snurrer med, mest innerst. */
export function curls(spots) {
  return ([x, y]) => {
    for (const s of spots) {
      const [u, v] = [x - s.x, y - s.y];
      const r = Math.hypot(u, v) / s.size;
      if (r > 1) continue;
      const a = s.turn * (1 - r * r) ** 2;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      x = s.x + u * c - v * d;
      y = s.y + u * d + v * c;
    }
    return [x, y];
  };
}

/** Navngitte mønstre. deep: hvor langt kammene trekker, i forhold til avstanden mellom tennene. */
export const MARBLE_PATTERNS = ['stone', 'gelgit', 'arches', 'nonpareil', 'double', 'bouquet', 'peacock', 'serpentine', 'curl', 'hatip'];

/**
 * Trekkene som lager mønsteret, i rekkefølge, som flytt(punkt) → punkt.
 * @param {object} o  gap: avstanden mellom tennene i den siste kammen (mm). deep: 0–1.5. rng, natural 0–1 (ujevn hånd)
 */
export function marbleMoves(pattern, b, { gap, deep, rng, natural = 0.3 }) {
  const about = [b.x + b.w / 2, b.y + b.h / 2];
  const hand = (v) => v * (1 + 0.12 * natural * rng.range(-1, 1));
  const start = () => rng.range(0, 1) * natural;
  // Først trekkes en grov kam fram og tilbake. Andre gang går den midt mellom sporene fra første gang.
  const rake = (deg, space, amount = 1) => comb({ about, deg, gap: space / 2, shift: hand(space * 1.15 * deep * amount), soft: space * 0.3, start: start(), back: true });
  const pull = (deg, space, amount = 1, o = {}) => comb({ about, deg, gap: space, shift: hand(space * 1.5 * deep * amount), soft: space * 0.34, start: start(), ...o });
  const wide = Math.max(gap * 3.4, 22);
  const nonpareil = () => [rake(0, wide), pull(90, gap)];
  const both = () => [rake(90, wide), rake(0, wide)];
  switch (pattern) {
    case 'gelgit': return [rake(90, gap * 4), rake(0, gap * 4)];
    case 'arches': return [rake(0, gap * 1.6), pull(90, gap * 3, 0.8)];
    case 'nonpareil': return nonpareil();
    case 'double': return [...nonpareil(), pull(-90, gap * 4, 0.62)];
    // Kammen har to rader tenner som står forskjøvet, så sporene svinger mot hverandre og fra hverandre
    case 'bouquet': return [...nonpareil(), ...waves(gap * 4, 0.42, 1.9)];
    case 'peacock': return [...both(), pull(90, gap, 0.8), ...waves(gap * 5, 0.5, 1.5)];
    case 'serpentine': return [...both(), pull(90, gap * 1.7, 0.9, { sway: gap * 1.3, wave: gap * 9 })];
    case 'curl': return [...nonpareil(), curls(grid(gap * 6.5))];
    default: return [];
  }
  function waves(space, sway, long) {
    const phase = rng.range(0, 1);
    return [0, 0.5].map((k) => comb({ about, deg: 90, gap: space, shift: hand(space * 0.85 * deep), soft: space * 0.17, start: k, sway: space * sway * 0.5, wave: space * long, phase: phase + k }));
  }
  function grid(space) {
    const out = [];
    const [cols, rows] = [Math.max(1, Math.round(b.w / space)), Math.max(1, Math.round(b.h / (space * 0.9)))];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols - (j % 2 && cols > 1 ? 1 : 0); i++) {
      const loose = () => rng.range(-0.08, 0.08) * natural * space;
      out.push({ x: b.x + ((i + 0.5 + (j % 2 && cols > 1 ? 0.5 : 0)) * b.w) / cols + loose(), y: b.y + ((j + 0.5) * b.h) / rows + loose(), size: Math.min(b.w / cols, b.h / rows) * 0.56, turn: 7.2 * deep * (j % 2 ? -1 : 1) });
    }
    return out;
  }
}

/** Dråper strødd over hele badet, farge for farge. De første fargene klemmes sammen til tynne årer av de siste. */
export function sprinkle(b, { size, colors, cover = 1.5, vary = 0.5, rng, most = 260 }) {
  const edge = size * 1.2;
  const field = { x: b.x - edge, y: b.y - edge, w: b.w + 2 * edge, h: b.h + 2 * edge };
  const mean = size / 2;
  const n = Math.max(3, Math.min(most, Math.round((cover * field.w * field.h) / (Math.PI * mean * mean))));
  const out = [];
  for (let i = 0; i < n; i++) {
    // Beste av noen få forsøk gir jevn fordeling uten rutenett
    let best = null;
    for (let t = 0; t < 5; t++) {
      const q = { x: rng.range(field.x, field.x + field.w), y: rng.range(field.y, field.y + field.h) };
      q.free = out.slice(-40).reduce((m, o) => Math.min(m, Math.hypot(o.x - q.x, o.y - q.y)), Infinity);
      if (!best || q.free > best.free) best = q;
    }
    out.push({ x: best.x, y: best.y, r: mean * Math.exp(rng.range(-1, 1) * 0.75 * vary), petals: 0, ink: true, color: Math.min(colors - 1, Math.floor((i / n) * colors)) });
  }
  return out;
}
