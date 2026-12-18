// generators/torusKnot.js
// Matematiske knuter: torusknuter (p, q) og noen kjente knuter (kløverblad, åttetallsknute,
// Lissajous-knute), tegnet ovenfra med luke der tråden går under, eller som et rør.

import { tubeStrands } from '../core/tube.js';

export const meta = {
  id: 'torusKnot',
  name: 'Matematiske knuter',
  category: 'Matematikk',
  seedless: true,
  params: [
    { key: 'knot', label: 'Knute', type: 'select', options: ['torus', 'trefoil', 'figure8', 'cinquefoil', 'lissajous', 'solomon', 'chain', 'borromean'], labels: { torus: 'Torusknute eller torus-lenke (p, q)', trefoil: 'Kløverbladknute (trefoil)', figure8: 'Åttetallsknute', cinquefoil: 'Femkløver (cinquefoil, Salomos segl)', lissajous: 'Lissajous-knute', chain: 'Kjede av ringer (Hopf-lenke med 2)', solomon: 'Salomos knute (to lenkede løkker)', borromean: 'Borromeiske ringer' }, default: 'torus',
      helpByValue: { torus: 'Når p og q har en felles faktor (for eksempel 2 og 4), blir det flere løkker som henger i hverandre: en torus-lenke. 2 og 4 gir Salomos knute.', borromean: 'Tre ringer som henger sammen, men ingen to av dem er lenket: tar man bort én, faller de to andre fra hverandre.', chain: 'Ringene ligger på rad, og hver ring går gjennom naboen.' } },
    { key: 'p', label: 'p (runder rundt hullet)', type: 'range', min: 1, max: 15, step: 1, default: 3, showIf: { knot: 'torus' } },
    { key: 'q', label: 'q (runder gjennom hullet)', type: 'range', min: 1, max: 15, step: 1, default: 7, showIf: { knot: 'torus' } },
    { key: 'innerRatio', label: 'Hullets størrelse', type: 'range', min: 0.1, max: 0.9, step: 0.01, default: 0.45, showIf: { knot: ['torus', 'cinquefoil', 'solomon'] } },
    { key: 'lx', label: 'Frekvens x', type: 'range', min: 1, max: 9, step: 1, default: 3, showIf: { knot: 'lissajous' } },
    { key: 'ly', label: 'Frekvens y', type: 'range', min: 1, max: 9, step: 1, default: 2, showIf: { knot: 'lissajous' } },
    { key: 'lz', label: 'Frekvens z', type: 'range', min: 1, max: 9, step: 1, default: 7, showIf: { knot: 'lissajous' } },
    { key: 'chainN', label: 'Antall ringer', type: 'range', min: 2, max: 9, step: 1, default: 3, showIf: { knot: 'chain' } },
    { key: 'chainRing', label: 'Ringene i en sirkel (lukket kjede)', type: 'checkbox', default: false, showIf: { knot: 'chain' } },
    { key: 'tiltDeg', label: 'Vipp knuten (°)', type: 'range', min: -80, max: 80, step: 1, default: 0, help: 'Ser knuten litt fra siden, som en romlig figur. 0 = rett ovenfra.' },
    { key: 'turnDeg', label: 'Snu knuten rundt (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: (p) => Math.abs(p.tiltDeg || 0) > 0 },
    { key: 'style', label: 'Tegnes som', type: 'select', options: ['gaps', 'tube', 'line'], labels: { gaps: 'Linje med luke under kryss', tube: 'Rør (to kanter) med over og under', line: 'Bare linjen' }, default: 'gaps' },
    { key: 'gapMm', label: 'Luke / rørbredde (mm)', type: 'range', min: 0.5, max: 30, step: 0.1, default: 3, showIf: { style: ['gaps', 'tube'] } },
    { key: 'airMm', label: 'Luft rundt kryssene (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.6, showIf: { style: 'tube' } },
    { key: 'tubeLines', label: 'Linjer i røret', type: 'range', min: 2, max: 9, step: 1, default: 2, showIf: { style: 'tube' } },
    { key: 'sizePct', label: 'Størrelse (%)', type: 'range', min: 10, max: 100, step: 1, default: 88 },
  ],
};

const TAU = Math.PI * 2;

export function generate({ boundsMm: b, params: p }) {
  const strands3 = knotStrands(p);
  // Vipp og snu: sett knuten litt fra siden
  const tilt = ((p.tiltDeg || 0) * Math.PI) / 180, turn = ((p.turnDeg || 0) * Math.PI) / 180;
  const ct = Math.cos(tilt), st = Math.sin(tilt), cu = Math.cos(turn), su = Math.sin(turn);
  const view = ([x, y, z]) => {
    const x1 = x * cu - y * su, y1 = x * su + y * cu;
    return [x1, y1 * ct - z * st, y1 * st + z * ct];
  };
  const S = strands3.map((pts) => pts.map(view));
  // Skaler til tegneområdet (projeksjon ovenfra: x, y; z avgjør over/under)
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const pts of S) for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const span = Math.max(x1 - x0, y1 - y0, 1e-9);
  const k = ((Math.min(b.w, b.h) * ((p.sizePct ?? 88) / 100)) / span) * (Math.max(x1 - x0, y1 - y0) > 0 ? 1 : 0);
  const kx = Math.min(k, (b.w * ((p.sizePct ?? 88) / 100)) / Math.max(1e-9, x1 - x0));
  const ky = Math.min(k, (b.h * ((p.sizePct ?? 88) / 100)) / Math.max(1e-9, y1 - y0));
  const sc = Math.min(kx, ky);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const P = S.map((pts) => pts.map(([x, y, z]) => [cx + (x - mx) * sc, cy + (y - my) * sc, z]));
  const style = p.style || 'gaps';
  if (style === 'line') return [{ layerIndex: 0, name: 'Knute', polylines: P.map((pts) => pts.concat([pts[0]]).map(([x, y]) => [x, y])) }];
  // Over og under: kryssene finnes geometrisk, og strekene klippes mot kanten av den som går over
  if (style === 'gaps') return [{ layerIndex: 0, name: 'Knute', polylines: tubeStrands(P, { width: 0, lines: 1, gap: p.gapMm ?? 3 }) }];
  const polylines = tubeStrands(P, { width: p.gapMm ?? 3, lines: Math.max(2, Math.round(p.tubeLines ?? 2)), gap: p.airMm ?? 0.6 });
  return [{ layerIndex: 0, name: 'Knute', polylines }];
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const curve = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU));

/** Knuten som en eller flere lukkede 3D-kurver (flere ved lenker). */
export function knotStrands(p) {
  const N = 2400;
  const knot = p.knot || 'torus';
  if (knot === 'trefoil') return [curve(N, (t) => [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -Math.sin(3 * t)])];
  if (knot === 'figure8') return [curve(N, (t) => [(2 + Math.cos(2 * t)) * Math.cos(3 * t), (2 + Math.cos(2 * t)) * Math.sin(3 * t), Math.sin(4 * t)])];
  if (knot === 'lissajous') return [curve(N, (t) => [Math.cos((p.lx ?? 3) * t + 0.7), Math.cos((p.ly ?? 2) * t + 0.2), Math.cos((p.lz ?? 7) * t)])];
  if (knot === 'chain') {
    const n = Math.max(2, Math.round(p.chainN ?? 3));
    const out = [];
    if (p.chainRing && n >= 3) {
      // Lukket kjede: ringene står rundt en sirkel, hver ring lenket med begge naboene
      const Rc = 1 / (2 * Math.sin(Math.PI / n)) * 1.45;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const s = n % 2 && k === n - 1 ? 0 : k % 2 ? -1 : 1;
        out.push(curve(N / 2, (t) => {
          const lx = Math.cos(t), ly = Math.sin(t);
          // z: opp mot den ene naboen og ned mot den andre (vekslende), så hver ring går gjennom naboene
          const z = s ? s * Math.sin(t - a) * 0.4 : 0.4 * Math.sin(2 * (t - a));
          return [Rc * ca + lx, Rc * sa + ly, z];
        }));
      }
      return out;
    }
    for (let k = 0; k < n; k++) out.push(curve(N / 2, (t) => [k * 1.45 + Math.cos(t), Math.sin(t), (k % 2 ? -1 : 1) * 0.4 * Math.sin(t)]));
    return out;
  }
  if (knot === 'borromean') {
    // Tre ringer i et triangel: hver ring er over den neste og under den forrige
    const out = [];
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k / 3) * TAU;
      const c = [0.62 * Math.cos(a), 0.62 * Math.sin(a)];
      const dirTo = (j) => { const b2 = -Math.PI / 2 + ((j % 3) / 3) * TAU; return Math.atan2(0.62 * Math.sin(b2) - c[1], 0.62 * Math.cos(b2) - c[0]); };
      const dn = dirTo(k + 1), dp = dirTo(k + 2);
      out.push(curve(N / 2, (t) => [c[0] + Math.cos(t), c[1] + Math.sin(t), Math.cos(t - dn) - Math.cos(t - dp)]));
    }
    return out;
  }
  // Torusknute, eller torus-lenke når p og q har felles faktor (flere komponenter)
  let P = Math.max(1, Math.round(p.p ?? 3)), Q = Math.max(1, Math.round(p.q ?? 7));
  if (knot === 'cinquefoil') { P = 2; Q = 5; }
  if (knot === 'solomon') { P = 2; Q = 4; }
  const r = p.innerRatio ?? 0.45;
  const d = gcd(P, Q);
  const P1 = P / d, Q1 = Q / d;
  const out = [];
  for (let k = 0; k < d; k++) {
    // Hver løkke i lenken er forskjøvet rundt røret, så de ligger side om side
    const off = (TAU * k) / (d * P1);
    out.push(curve(Math.round(N / Math.min(d, 3)), (t) => {
      const ph = Q1 * t + off;
      const rr = 1 + r * Math.cos(ph);
      return [rr * Math.cos(P1 * t), rr * Math.sin(P1 * t), r * Math.sin(ph)];
    }));
  }
  return out;
}
