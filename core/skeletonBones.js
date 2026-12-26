// core/skeletonBones.js
// Byggeklossene til skjelettene: rørknokler, virvler, ribbein, skjellplater, tenner og klør som lukkede omriss.
// Alt regnes i artens egne mål med y oppover og hodet til venstre. core/skeletons.js setter dem sammen. DOM-fri.

const mix = (a, b, t) => a + (b - a) * t;
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const len = (v) => Math.hypot(v[0], v[1]);

/** Myk kurve gjennom punktene (Catmull-Rom). closed: ring der siste punkt er lik det første. */
export function curve(pts, { closed = false, steps = 6 } = {}) {
  const n = pts.length;
  if (n < 3) return pts.map((p) => [...p]);
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  out.push([...(closed ? out[0] : pts[n - 1])]);
  return out;
}

/** Et sted på en linje: punktet, retningen og en funksjon for avstand. u går fra 0 til 1 etter lengde. */
export function walker(line) {
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + len(sub(line[i], line[i - 1])));
  const total = at.at(-1);
  const go = (u) => {
    const s = Math.max(0, Math.min(1, u)) * total;
    let i = 1;
    while (i < line.length - 1 && at[i] < s) i++;
    const t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
    const d = sub(line[i], line[i - 1]);
    const l = len(d) || 1;
    return { p: [mix(line[i - 1][0], line[i][0], t), mix(line[i - 1][1], line[i][1], t)], d: [d[0] / l, d[1] / l] };
  };
  go.total = total;
  return go;
}

/** Verdi i en liste med jevnt fordelte tall. */
export const profile = (list, t) => {
  if (!Array.isArray(list)) return list;
  const f = Math.max(0, Math.min(1, t)) * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(f));
  return list.length === 1 ? list[0] : mix(list[i], list[i + 1], f - i);
};

/** Omriss rundt en vei med halv bredde w(u). Runde ender. */
export function sleeve(path, w, { n = 16, cap = true } = {}) {
  const go = walker(path);
  const [left, right] = [[], []];
  for (let i = 0; i <= n; i++) {
    const { p, d } = go(i / n);
    const h = w(i / n);
    left.push([p[0] - d[1] * h, p[1] + d[0] * h]);
    right.push([p[0] + d[1] * h, p[1] - d[0] * h]);
  }
  const round = (u, sign) => {
    if (!cap) return [];
    const { p, d } = go(u);
    const h = w(u);
    // Leddflaten: to knoker med en liten grop mellom
    return [0.25, 0.5, 0.75].map((k) => {
      const a = Math.PI * (k - 0.5);
      const out = h * (k === 0.5 ? 0.42 : 0.62);
      return add(add(p, [-d[1], d[0]], -Math.sin(a) * h * sign), d, sign * out);
    });
  };
  const ring = [...left, ...round(1, 1), ...right.reverse(), ...round(0, -1)];
  return [...ring, [...ring[0]]];
}

/** Rørknokkel fra p til q: smal på midten, bred i endene. bend: bøyen som andel av lengden. */
export function longBone(p, q, { w, ends = 1.7, top = ends, bend = 0 }) {
  const d = sub(q, p);
  const side = [-d[1], d[0]];
  const path = curve([p, add(add(p, d, 0.33), side, bend), add(add(p, d, 0.67), side, bend), q], { steps: 5 });
  const h = w / 2;
  return sleeve(path, (u) => h * (1 + (top - 1) * Math.exp(-((u / 0.13) ** 2)) + (ends - 1) * Math.exp(-(((1 - u) / 0.13) ** 2))));
}

/** Smal, buet knokkel (ribbein, finnestråler, torner). */
export const thinBone = (pts, w0, w1 = w0 * 0.4, steps = 5) => sleeve(curve(pts, { steps }), (u) => mix(w0, w1, u) / 2, { n: Math.max(6, pts.length * 3), cap: false });

/** Tann eller klo: spiss, buet mot bend. */
export function spike(p, dir, length, w, bend = 0) {
  const l = len(dir) || 1;
  const d = [dir[0] / l, dir[1] / l];
  const s = [-d[1], d[0]];
  const at = (u, k) => add(add(p, d, length * u), s, length * bend * u * u + (k * w * (1 - u) ** 0.8) / 2);
  const ring = [...[0, 0.3, 0.6, 0.85].map((u) => at(u, 1)), at(1, 0), ...[0.85, 0.6, 0.3, 0].map((u) => at(u, -1))];
  return [...ring, [...ring[0]]];
}

/** Virvellegeme: en spole med innsvingte sider, midt i p langs retningen d. */
export function spool(p, d, l, h) {
  const s = [-d[1], d[0]];
  const ring = [[-0.5, 0.42], [-0.44, 0.5], [-0.3, 0.44], [0, 0.36], [0.3, 0.44], [0.44, 0.5], [0.5, 0.42], [0.5, 0], [0.5, -0.42], [0.44, -0.5], [0.3, -0.43], [0, -0.34], [-0.3, -0.43], [-0.44, -0.5], [-0.5, -0.42], [-0.5, 0]].map(([a, b]) => add(add(p, d, a * l), s, b * h));
  return [...ring, [...ring[0]]];
}

/** Tagg opp eller ned fra en virvel: smal ved roten og litt bredere øverst. lean: hvor mye den heller bakover. */
export function blade(p, d, up, { h, l, lean = 0.3, flare = 1 }) {
  const s = [-d[1] * up, d[0] * up];
  const at = (a, b) => add(add(p, d, a * l + lean * b * h), s, b * h);
  const ring = [at(-0.32, 0), at(-0.24, 0.3), at(-0.26 * flare, 0.8), at(-0.24 * flare, 0.96), at(0, 1.02), at(0.24 * flare, 0.96), at(0.26 * flare, 0.8), at(0.26, 0.3), at(0.42, 0.06), at(0.32, 0)];
  return [...ring, [...ring[0]]];
}

/** En rekke ledd (fingre og tær) gjennom punktene, med klo ytterst. */
export function digit(pts, w, { claw = 1.5, clawBend = 0.25 } = {}) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const k = 1 - (0.35 * i) / pts.length;
    if (i === pts.length - 2 && claw) out.push({ ring: spike(pts[i], sub(pts[i + 1], pts[i]), len(sub(pts[i + 1], pts[i])) * claw, w * 1.15 * k, clawBend), sharp: true });
    else out.push({ ring: longBone(pts[i], pts[i + 1], { w: w * 0.72 * k, ends: 1.5 }) });
  }
  return out;
}

/** Tenner langs en linje. size(u): lengden. side: 1 eller −1, hvilken vei de peker. */
export function teeth(line, n, size, side, { w = 0.5, bend = 0.12 } = {}) {
  const go = walker(line);
  return Array.from({ length: n }, (_, i) => {
    const u = (i + 0.5) / n;
    const { p, d } = go(u);
    const l = size(u);
    return { ring: spike(add(p, [-d[1], d[0]], -side * l * 0.12), [-d[1] * side, d[0] * side], l, Math.min((go.total / n) * 0.95, l * w), bend * side), sharp: true };
  });
}

/**
 * Avrunder et lukket omriss. k: 0 er uendret, 1 er helt mykt. Avrundingen følger tykkelsen, så lange knokler blir ikke kortere.
 */
export function roundOff(ring, k) {
  if (!(k > 0) || ring.length < 5) return ring;
  let [area, around] = [0, 0];
  for (let i = 1; i < ring.length; i++) {
    area += (ring[i - 1][0] * ring[i][1] - ring[i - 1][1] * ring[i][0]) / 2;
    around += len(sub(ring[i], ring[i - 1]));
  }
  const thick = (2 * Math.abs(area)) / around;
  if (!(thick > 0)) return ring;
  const n = Math.round(Math.max(20, Math.min(150, around / (thick * 0.22))));
  const go = walker(ring);
  let pts = Array.from({ length: n }, (_, i) => go(i / n).p);
  // Gjentatt gjennomsnitt av naboene virker som en myk pensel med bredde i forhold til tykkelsen
  const wide = (k * 0.62 * thick) / (around / n);
  const times = Math.max(1, Math.round(wide * wide * 2));
  for (let t = 0; t < times; t++) pts = pts.map((q, i) => [0, 1].map((c) => q[c] / 2 + (pts[(i + n - 1) % n][c] + pts[(i + 1) % n][c]) / 4));
  let now = 0;
  for (let i = 0; i < n; i++) now += (pts[i][0] * pts[(i + 1) % n][1] - pts[i][1] * pts[(i + 1) % n][0]) / 2;
  // Det som forsvant i hjørnene, legges tilbake som en jevn kant, så knokkelen beholder størrelsen
  const grow = (area - now) / around;
  pts = pts.map((q, i) => {
    const d = sub(pts[(i + 1) % n], pts[(i + n - 1) % n]);
    const l = len(d) || 1;
    return [q[0] + (d[1] / l) * grow, q[1] - (d[0] / l) * grow];
  });
  return [...pts, [...pts[0]]];
}

/** Bøyer en vei uten å endre lengden. extra(u): hvor mye retningen dreies (radianer). Det første punktet står fast. */
export function flex(pts, extra, n = 40) {
  const go = walker(curve(pts, { steps: 12 }));
  const step = go.total / n;
  const out = [[...pts[0]]];
  for (let i = 0; i < n; i++) {
    const { d } = go((i + 0.5) / n);
    const a = Math.atan2(d[1], d[0]) + extra((i + 0.5) / n);
    out.push(add(out[i], [Math.cos(a), Math.sin(a)], step));
  }
  return out;
}

/** Flytter det som ligger inntil den ene veien, til samme sted langs den andre. */
export function follow(from, to) {
  const [a, b] = [walker(curve(from, { steps: 12 })), walker(to)];
  return (p) => {
    let best = [0, Infinity];
    for (let i = 0; i <= 80; i++) {
      const l = len(sub(p, a(i / 80).p));
      if (l < best[1]) best = [i / 80, l];
    }
    const [f, t] = [a(best[0]), b(best[0])];
    const v = sub(p, f.p);
    const [along, side] = [v[0] * f.d[0] + v[1] * f.d[1], v[1] * f.d[0] - v[0] * f.d[1]];
    return add(add(t.p, t.d, along), [-t.d[1], t.d[0]], side);
  };
}
export { add, len, mix, sub };
