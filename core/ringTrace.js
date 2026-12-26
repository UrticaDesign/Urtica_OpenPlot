// core/ringTrace.js
// Leser årringene i et foto av endeved. Egen kode etter en kjent framgangsmåte:
//   1. margen er punktet som årringenes normaler peker mot (minste kvadraters metode)
//   2. bildet brettes ut rundt margen: vinkel bortover, avstand fra margen nedover
//   3. hver sektor forskyves til den passer med naboene, så ringene ligger vannrett
//   4. mørke topper i den samlede profilen er sommerveden, og hver topp følges rundt som én lukket linje
// Fordi alle retninger teller sammen, hopper linjene over sprekker og sagspor.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Løper langs en ring: glatter verdiene med gaussisk vekt (periodisk). */
export function smoothRing(v, sigma) {
  const n = v.length;
  if (!(sigma > 0.05)) return Float32Array.from(v);
  const r = Math.min(Math.floor(n / 2) - 1, Math.ceil(sigma * 3));
  const w = [];
  let sum = 0;
  for (let k = -r; k <= r; k++) {
    const g = Math.exp((-k * k) / (2 * sigma * sigma));
    w.push(g);
    sum += g;
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = -r; k <= r; k++) s += w[k + r] * v[(i + k + n) % n];
    out[i] = s / sum;
  }
  return out;
}

/** Glatter en vanlig rekke; i endene brukes bare det som finnes. */
function smoothLine(v, sigma) {
  const n = v.length;
  if (!(sigma > 0.05)) return Float32Array.from(v);
  const r = Math.ceil(sigma * 3);
  const w = new Float32Array(r + 1);
  for (let k = 0; k <= r; k++) w[k] = Math.exp((-k * k) / (2 * sigma * sigma));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    let q = 0;
    for (let k = Math.max(-r, -i); k <= r && i + k < n; k++) {
      const g = w[k < 0 ? -k : k];
      s += g * v[i + k];
      q += g;
    }
    out[i] = s / q;
  }
  return out;
}

function shrink(src, W, H, max) {
  const f = Math.max(1, Math.ceil(Math.max(W, H) / max));
  const w = Math.floor(W / f);
  const h = Math.floor(H / f);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += src[(y * f + j) * W + x * f + i];
      out[y * w + x] = s / (f * f);
    }
  return { data: out, w, h, f };
}

const median = (list) => {
  const s = Float32Array.from(list).sort();
  return s.length ? s[s.length >> 1] : 0;
};

/**
 * Skiller stokken fra bakgrunnen med fargen langs bildets kant. Returnerer { mask, w, h, f } eller null når
 * stokken fyller bildet eller bakgrunnen er for urolig.
 */
export function woodMask(channels, W, H) {
  const small = channels.map((c) => shrink(c, W, H, 260));
  const { w, h, f } = small[0];
  const border = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  const mid = small.map((c) => median(border.map((i) => c.data[i])));
  const dist = new Float32Array(w * h);
  for (let i = 0; i < dist.length; i++) dist[i] = Math.hypot(...small.map((c, k) => c.data[i] - mid[k]));
  const noise = median(border.map((i) => dist[i]));
  const limit = Math.max(0.07, noise * 3);
  if (border.filter((i) => dist[i] < limit).length < border.length * 0.6) return null;
  // Bakgrunnen er det som henger sammen med kanten
  const bg = new Uint8Array(w * h);
  const stack = border.filter((i) => dist[i] < limit);
  for (const i of stack) bg[i] = 1;
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= bg.length || bg[j] || dist[j] >= limit) continue;
      bg[j] = 1;
      stack.push(j);
    }
  }
  let n = 0;
  for (let i = 0; i < bg.length; i++) n += bg[i] ? 0 : 1;
  if (n < bg.length * 0.08 || n > bg.length * 0.985) return null;
  return { bg, w, h, f };
}

/** Retningen i små ruter (strukturtensor): hver rute gir normalen til årringene der. */
function normals(img, use) {
  const { data, w, h } = img;
  const B = 6;
  const cells = [];
  for (let y0 = 1; y0 + B < h - 1; y0 += B)
    for (let x0 = 1; x0 + B < w - 1; x0 += B) {
      if (!use(x0, y0) || !use(x0 + B, y0 + B) || !use(x0 + B, y0) || !use(x0, y0 + B)) continue;
      let a = 0;
      let b = 0;
      let c = 0;
      for (let y = y0; y < y0 + B; y++)
        for (let x = x0; x < x0 + B; x++) {
          const gx = data[y * w + x + 1] - data[y * w + x - 1];
          const gy = data[(y + 1) * w + x] - data[(y - 1) * w + x];
          a += gx * gx;
          b += gx * gy;
          c += gy * gy;
        }
      const e = a + c;
      if (e < 1e-6) continue;
      const coh = Math.hypot(a - c, 2 * b) / e;
      const ang = 0.5 * Math.atan2(2 * b, a - c);
      cells.push({ x: x0 + B / 2, y: y0 + B / 2, nx: Math.cos(ang), ny: Math.sin(ang), w: coh * coh });
    }
  return cells;
}

/** Punktet som ligger nærmest alle normalene. Linjer som peker feil, får gradvis mindre å si. */
function meet(cells, start, loose, rounds) {
  let c = start;
  for (let it = 0; it < rounds; it++) {
    const scale = Math.max(0.06, loose * 0.85 ** it);
    let a = 1e-9;
    let b = 0;
    let d = 1e-9;
    let p = 0;
    let q = 0;
    for (const k of cells) {
      const dx = c[0] - k.x;
      const dy = c[1] - k.y;
      const r = Math.hypot(dx, dy) + 4;
      const off = (dy * k.nx - dx * k.ny) / r; // sinus til vinkelen mellom normalen og retningen mot margen
      const g = k.w / (1 + (off / scale) ** 2) / (r * r);
      const tx = -k.ny;
      const ty = k.nx;
      const t = tx * k.x + ty * k.y;
      a += g * tx * tx;
      b += g * tx * ty;
      d += g * ty * ty;
      p += g * tx * t;
      q += g * ty * t;
    }
    const det = a * d - b * b;
    if (Math.abs(det) < 1e-14) break;
    c = [(p * d - b * q) / det, (a * q - b * p) / det];
  }
  return c;
}

/** Finner margen: først grovt i hele bildet, så i et stadig mindre utsnitt (skjeve stokker har skjeve ringer ytterst). */
export function findPith(lum, W, H, mask = null) {
  const small = shrink(lum, W, H, 320);
  const { w, h, f } = small;
  let start = [w / 2, h / 2];
  const inWood = (x, y) => {
    if (!mask) return Math.hypot((x - w / 2) / w, (y - h / 2) / h) < 0.46;
    const i = clamp(Math.floor((x * f) / mask.f), 0, mask.w - 1);
    const j = clamp(Math.floor((y * f) / mask.f), 0, mask.h - 1);
    return !mask.bg[j * mask.w + i];
  };
  const cells = normals(small, inWood);
  if (cells.length) start = [cells.reduce((s, k) => s + k.x, 0) / cells.length, cells.reduce((s, k) => s + k.y, 0) / cells.length];
  let c = meet(cells, start, 0.5, 40);
  if (!(c[0] > w * 0.03 && c[1] > h * 0.03 && c[0] < w * 0.97 && c[1] < h * 0.97)) c = start;
  let best = [c[0] * f, c[1] * f];
  for (const part of [0.2, 0.1]) {
    const half = Math.round(Math.min(W, H) * part);
    const x0 = clamp(Math.round(best[0]) - half, 0, W - 8);
    const y0 = clamp(Math.round(best[1]) - half, 0, H - 8);
    const cw = Math.min(W - x0, half * 2);
    const ch = Math.min(H - y0, half * 2);
    const cut = new Float32Array(cw * ch);
    for (let y = 0; y < ch; y++) cut.set(lum.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + cw), y * cw);
    const img = shrink(cut, cw, ch, 160);
    const near = [(best[0] - x0) / img.f, (best[1] - y0) / img.f];
    const m = meet(normals(img, () => true), near, 0.4, 20);
    const next = [m[0] * img.f + x0, m[1] * img.f + y0];
    // Et utsnitt uten tydelige ringer skal ikke få flytte margen langt
    if (Math.hypot(next[0] - best[0], next[1] - best[1]) < half * 0.6) best = next;
  }
  return best;
}

/** Avstanden fra margen til ytterkanten av stokken i n retninger (piksler). */
export function findOuter(pith, W, H, mask, n) {
  const out = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const dx = Math.cos((k / n) * TAU);
    const dy = Math.sin((k / n) * TAU);
    const lim = Math.min(dx > 0 ? (W - 1 - pith[0]) / dx : dx < 0 ? -pith[0] / dx : 1e9, dy > 0 ? (H - 1 - pith[1]) / dy : dy < 0 ? -pith[1] / dy : 1e9);
    out[k] = Math.max(4, lim);
    if (!mask) continue;
    const step = mask.f / 2;
    let run = 0;
    for (let r = 0; r < lim; r += step) {
      const i = clamp(Math.floor((pith[0] + dx * r) / mask.f), 0, mask.w - 1);
      const j = clamp(Math.floor((pith[1] + dy * r) / mask.f), 0, mask.h - 1);
      run = mask.bg[j * mask.w + i] ? run + step : 0;
      if (run > lim * 0.03) {
        out[k] = Math.max(4, r - run);
        break;
      }
    }
  }
  if (!mask) return out;
  // Enkelthull i masken (sprekker, kvister) tas bort med en median over naboretningene
  const half = Math.max(2, Math.round(n / 60));
  const med = out.map((_, k) => median(Array.from({ length: half * 2 + 1 }, (_, i) => out[(k + i - half + n) % n])));
  return smoothRing(med, n / 240);
}

/**
 * En stokk som er kuttet av bildekanten: ytterkanten fullføres der den mangler, ut fra retningene på hver side.
 * Bare når bakgrunnen ble funnet, for ellers vet vi ikke om det er stokken eller bildet som slutter.
 */
export function completeOuter(outer, pith, W, H, mask) {
  if (!mask) return outer;
  const n = outer.length;
  const cut = Array.from(outer, (r, k) => {
    const x = pith[0] + Math.cos((k / n) * TAU) * r;
    const y = pith[1] + Math.sin((k / n) * TAU) * r;
    return Math.min(x, y, W - 1 - x, H - 1 - y) < mask.f * 1.5;
  });
  const missing = cut.filter(Boolean).length;
  if (missing < n * 0.02 || missing > n * 0.7) return outer;
  // Et par grader på hver side av bruddet er også upålitelige
  const edge = Math.round(n / 90);
  const bad = cut.map((_, k) => Array.from({ length: edge * 2 + 1 }, (_, i) => cut[(k + i - edge + n) % n]).some(Boolean));
  const out = Float32Array.from(outer);
  for (let k = 0; k < n; k++) {
    if (!bad[k]) continue;
    let a = 1;
    while (bad[(k - a + n) % n]) a++;
    let b = 1;
    while (bad[(k + b) % n]) b++;
    const t = a / (a + b);
    const e = t * t * (3 - 2 * t);
    out[k] = Math.max(outer[k], outer[(k - a + n) % n] * (1 - e) + outer[(k + b) % n] * e);
  }
  return smoothRing(out, n / 180);
}

/** Ytterkanten trukket gjennom brukerens punkter (piksler). Mellom punktene beholdes formen som ble funnet. */
export function outerThrough(outer, pith, points) {
  if (!points.length) return outer;
  const n = outer.length;
  const pts = points
    .map(([x, y]) => {
      const a = (Math.atan2(y - pith[1], x - pith[0]) + TAU) % TAU;
      const k = (a / TAU) * n;
      return { k, q: Math.max(0.05, Math.hypot(x - pith[0], y - pith[1]) / outer[Math.floor(k) % n]) };
    })
    .sort((a, b) => a.k - b.k);
  return outer.map((v, i) => {
    let j = pts.findIndex((p) => p.k > i);
    if (j < 0) j = pts.length;
    const b = pts[j % pts.length];
    const a = pts[(j - 1 + pts.length) % pts.length];
    const span = (b.k - a.k + n) % n || n;
    const t = ((i - a.k + n) % n) / span;
    const e = t * t * (3 - 2 * t);
    return v * (a.q * (1 - e) + b.q * e);
  });
}

/** Forskyvningen som får profilen p til å passe best med ref: dynamisk programmering langs radien. */
function alignTo(ref, p, K, stiff) {
  const n = ref.length;
  const S = K * 2 + 1;
  const back = new Int8Array(n * S);
  let prev = new Float32Array(S);
  let cur = new Float32Array(S);
  for (let i = 0; i < n; i++) {
    for (let s = 0; s < S; s++) {
      const j = i + s - K;
      const d = j >= 0 && j < n ? ref[i] - p[j] : ref[i];
      let best = prev[s];
      let from = 0;
      if (s > 0 && prev[s - 1] + stiff < best) (best = prev[s - 1] + stiff), (from = -1);
      if (s < S - 1 && prev[s + 1] + stiff < best) (best = prev[s + 1] + stiff), (from = 1);
      // I midten finnes det nesten ingen data, og alle retninger må møtes der
      const near = i < 6 ? Math.abs(s - K) * (6 - i) * 0.05 : 0;
      cur[s] = (i ? best : 0) + d * d + near;
      back[i * S + s] = from;
    }
    [prev, cur] = [cur, prev];
  }
  let s = 0;
  for (let k = 1; k < S; k++) if (prev[k] < prev[s]) s = k;
  const out = new Float32Array(n);
  for (let i = n - 1; i >= 0; i--) {
    out[i] = s - K;
    s += back[i * S + s];
  }
  return out;
}

const at = (v, x) => {
  const i = clamp(Math.floor(x), 0, v.length - 2);
  const t = clamp(x - i, 0, 1);
  return v[i] * (1 - t) + v[i + 1] * t;
};

/**
 * Leser årringene.
 * lum: lysstyrke 0–1 (Float32Array W×H), pith: [px, py], outer: Float32Array med radius i piksler per retning.
 * Returnerer { rings: [{ r: Float32Array(A) piksler, strength 0–1, dark: Float32Array(A) }], angles, clarity 0–1, crack }
 */
export function traceRings(lum, W, H, pith, outer, o = {}) {
  const { evenLight = 1, smoothDeg = 2, sensitivity = 0.5, minGapPx = 3, wavy = 0.5, progress = () => {} } = o;
  const A = outer.length;
  let far = 0;
  for (const v of outer) far = Math.max(far, v);
  const R = clamp(Math.round(far), 60, 900);

  // Utbretting: rad = retning, kolonne = andel av veien fra marg til bark
  const polar = new Float32Array(A * R);
  for (let k = 0; k < A; k++) {
    const dx = Math.cos((k / A) * TAU);
    const dy = Math.sin((k / A) * TAU);
    for (let i = 0; i < R; i++) {
      const r = ((i + 0.5) / R) * outer[k];
      // Det som ligger utenfor bildet, er ukjent (en halv stokk)
      if (pith[0] + dx * r < -1 || pith[1] + dy * r < -1 || pith[0] + dx * r > W + 1 || pith[1] + dy * r > H + 1) {
        polar[k * R + i] = NaN;
        continue;
      }
      const x = clamp(pith[0] + dx * r - 0.5, 0, W - 1.001);
      const y = clamp(pith[1] + dy * r - 0.5, 0, H - 1.001);
      const x0 = x | 0;
      const y0 = y | 0;
      const tx = x - x0;
      const ty = y - y0;
      const p = y0 * W + x0;
      polar[k * R + i] = (lum[p] * (1 - tx) + lum[p + 1] * tx) * (1 - ty) + (lum[p + W] * (1 - tx) + lum[p + W + 1] * tx) * ty;
    }
  }
  progress(0.15);

  // Sprekker: mye mørkere enn det som ligger på samme avstand i retningene omkring
  const crack = new Uint8Array(A * R);
  const wide = Math.max(4, Math.round(A / 24));
  {
    const col = new Float32Array(wide * 2 + 1);
    const lowCol = new Float32Array(A * R);
    for (let i = 0; i < R; i += 4)
      for (let k = 0; k < A; k += 3) {
        for (let j = -wide; j <= wide; j++) col[j + wide] = polar[((k + j + A) % A) * R + i];
        const m = Float32Array.from(col).filter((v) => v === v).sort();
        const lo = m.length ? m[Math.floor(m.length * 0.25)] : 0;
        for (let a = 0; a < 3; a++) for (let b = 0; b < 4 && i + b < R; b++) lowCol[((k + a) % A) * R + i + b] = lo;
      }
    for (let i = 0; i < crack.length; i++) crack[i] = polar[i] < lowCol[i] * 0.62 - 0.02 ? 1 : 0;
    // En sprekk er lang langs radien; flekker og mørke årringer er det ikke
    const need = Math.round(R * 0.06);
    for (let k = 0; k < A; k++) {
      let hole = 0;
      let start = -1;
      for (let i = 0; i <= R; i++) {
        const on = i < R && crack[k * R + i];
        if (on) {
          if (start < 0) start = i;
          hole = 0;
        } else if (start >= 0 && (++hole > 3 || i === R)) {
          const end = i - hole + 1;
          for (let j = start; j < end; j++) crack[k * R + j] = end - start >= need ? 1 : 0;
          start = -1;
          hole = 0;
        }
      }
    }
    // Sprekkpikslene erstattes av nivået omkring, så de ikke forstyrrer avlesningen
    for (let i = 0; i < polar.length; i++) if (crack[i]) polar[i] = NaN;
  }

  // Jevning langs ringen (demper sagspor og korn), og lyset jevnes ut langs radien
  const sg = Math.max(0.6, (smoothDeg / 360) * A);
  const sr = Math.min(A / 4, Math.ceil(sg * 2.5));
  const rows = new Float32Array(A * R);
  const gw = Array.from({ length: sr * 2 + 1 }, (_, j) => Math.exp(-((j - sr) ** 2) / (2 * sg * sg)));
  for (let k = 0; k < A; k++) {
    const acc = new Float32Array(R);
    const wt = new Float32Array(R);
    for (let j = -sr; j <= sr; j++) {
      const g = gw[j + sr];
      const b = ((k + j + A) % A) * R;
      for (let i = 0; i < R; i++) {
        const v = polar[b + i];
        if (v === v) {
          acc[i] += g * v;
          wt[i] += g;
        }
      }
    }
    let last = 0.5;
    for (let i = 0; i < R; i++) {
      if (wt[i] > 0) last = acc[i] / wt[i];
      acc[i] = last;
    }
    const base = smoothLine(acc, R / 28);
    const res = acc.map((v, i) => v - base[i]);
    const dev = smoothLine(res.map((v) => v * v), R / 14);
    let all = 0;
    for (const v of res) all += v * v;
    all = Math.sqrt(all / R) + 1e-4;
    for (let i = 0; i < R; i++) {
      const local = Math.sqrt(dev[i]) + all * 0.25;
      rows[k * R + i] = clamp(-res[i] / (local * evenLight + all * (1 - evenLight)), -2.5, 2.5); // mørkt = høyt
    }
  }
  progress(0.35);

  // Sektorer legges etter hverandre, først begge veier rundt, så alle mot den felles profilen
  const S = 96;
  const sector = [];
  for (let s = 0; s < S; s++) {
    const v = new Float32Array(R);
    const from = Math.round((s * A) / S);
    const to = Math.round(((s + 1) * A) / S);
    for (let k = from; k < to; k++) for (let i = 0; i < R; i++) v[i] += rows[(k % A) * R + i] / (to - from);
    sector.push(smoothLine(v, 1));
  }
  const K = clamp(Math.round(R * (0.02 + 0.16 * wavy)), 6, 140);
  const shift = Array.from({ length: S }, () => new Float32Array(R));
  const shifted = (s) => shift[s].map((d, i) => at(sector[s], i + d));
  const step = clamp(Math.round(R * 0.012), 3, 10);
  const run = (dir) => {
    let ref = Float32Array.from(sector[0]);
    for (let q = 1; q <= S / 2; q++) {
      const s = (dir * q + S) % S;
      const before = shift[(s - dir + S) % S];
      const moved = before.map((d, i) => at(sector[s], i + d));
      const d = smoothLine(alignTo(ref, moved, step, 0.35), 3);
      shift[s] = before.map((b, i) => clamp(b + d[i], -K, K));
      const now = shifted(s);
      ref = ref.map((v, i) => v * 0.8 + now[i] * 0.2);
    }
  };
  run(1);
  const opposite = Float32Array.from(shift[S / 2]);
  run(-1);
  shift[S / 2] = shift[S / 2].map((v, i) => (v + opposite[i]) / 2);
  let ref = new Float32Array(R);
  for (let it = 0; it < 5; it++) {
    ref = new Float32Array(R);
    for (let s = 0; s < S; s++) shifted(s).forEach((v, i) => (ref[i] += v / S));
    // Middelforskyvningen skal være null, ellers driver ringene innover eller utover
    let pow = 0;
    for (const v of ref) pow += v * v;
    const gain = Math.min(2, 0.8 / (Math.sqrt(pow / R) + 0.05));
    const target = ref.map((v) => v * gain);
    for (let s = 0; s < S; s++) {
      const d = smoothLine(alignTo(target, shifted(s), Math.max(3, step - it), 0.35), 2.5);
      shift[s] = shift[s].map((b, i) => clamp(b + d[i], -K, K));
    }
    // Naboretninger skal ligne
    const copy = shift.map((v) => v);
    for (let s = 0; s < S; s++) shift[s] = copy[s].map((v, i) => 0.5 * v + 0.25 * (copy[(s + 1) % S][i] + copy[(s + S - 1) % S][i]));
    for (let i = 0; i < R; i++) {
      let m = 0;
      for (let s = 0; s < S; s++) m += shift[s][i] / S;
      for (let s = 0; s < S; s++) shift[s][i] -= m;
    }
    progress(0.4 + it * 0.08);
  }
  ref = new Float32Array(R);
  const moved = shift.map((_, s) => shifted(s));
  for (const v of moved) v.forEach((x, i) => (ref[i] += x / S));

  // Toppene i den felles profilen. Styrken er hvor høyt toppen står over dalene ved siden av.
  const prof = smoothLine(ref, 0.8);
  const minGap = Math.max(2, (minGapPx / far) * R);
  const peaks = [];
  for (let i = 2; i < R - 1; i++) {
    if (!(prof[i] >= prof[i - 1] && prof[i] > prof[i + 1])) continue;
    let lo1 = prof[i];
    let lo2 = prof[i];
    for (let j = i - 1; j >= 0 && prof[j] <= prof[i]; j--) lo1 = Math.min(lo1, prof[j]);
    for (let j = i + 1; j < R && prof[j] <= prof[i]; j++) lo2 = Math.min(lo2, prof[j]);
    peaks.push({ i, s: prof[i] - Math.max(lo1, lo2) });
  }
  const strong = peaks.map((p) => p.s).sort((a, b) => b - a);
  const top = strong[Math.floor(Math.min(strong.length, 12) / 2)] || 1;
  const limit = top * (0.75 - 0.72 * clamp(sensitivity, 0, 1));
  const chosen = [];
  for (const p of peaks.filter((q) => q.s >= limit && q.s > 0.04).sort((a, b) => b.s - a.s)) if (chosen.every((q) => Math.abs(q.i - p.i) >= minGap)) chosen.push(p);
  chosen.sort((a, b) => a.i - b.i);

  // Hvor godt sektorene er enige: 1 = helt tydelig
  let agree = 0;
  for (const v of moved) {
    let ab = 0;
    let aa = 1e-6;
    let bb = 1e-6;
    for (let i = 0; i < R; i++) {
      ab += v[i] * ref[i];
      aa += v[i] * v[i];
      bb += ref[i] * ref[i];
    }
    agree += ab / Math.sqrt(aa * bb) / S;
  }

  // Hver ring følges rundt med en lukket, glatt vei gjennom de mørkeste pikslene nær den ventede radien
  const paths = chosen.map((p, n) => {
    const guess = new Float32Array(A);
    for (let k = 0; k < A; k++) {
      const q = ((k + 0.5) / A) * S - 0.5;
      const s0 = (Math.floor(q) + S) % S;
      const t = q - Math.floor(q);
      guess[k] = p.i + shift[s0][p.i] * (1 - t) + shift[(s0 + 1) % S][p.i] * t;
    }
    const inner = n ? p.i - chosen[n - 1].i : p.i;
    const outerGap = n < chosen.length - 1 ? chosen[n + 1].i - p.i : R - p.i;
    const lim = clamp(Math.floor(Math.min(inner, outerGap) * 0.42), 1, 14);
    const off = closedPath(A, lim, (k, d) => -at(rows.subarray(k * R, k * R + R), guess[k] + d), 0.5);
    return { peak: p, r: guess.map((g, k) => g + off[k]) };
  });
  progress(0.95);

  // Ingen ringer krysser hverandre
  const gap = minGap * 0.6;
  for (let n = 1; n < paths.length; n++) for (let k = 0; k < A; k++) if (paths[n].r[k] < paths[n - 1].r[k] + gap) paths[n].r[k] = paths[n - 1].r[k] + gap;
  const rings = paths.map(({ peak, r }) => ({
    strength: clamp(peak.s / top, 0, 1),
    r: r.map((v, k) => (clamp(v + 0.5, 0.5, R) / R) * outer[k]),
    dark: r.map((v, k) => at(rows.subarray(k * R, k * R + R), v)),
  }));
  return { rings, angles: A, clarity: clamp(agree, 0, 1), crack, R, rows };
}

/** Billigste lukkede vei: velger et avvik i [-lim, lim] for hver retning, med lite hopp fra den ene til den neste. */
function closedPath(A, lim, cost, bend) {
  const n = lim * 2 + 1;
  const C = new Float32Array(A * n);
  for (let k = 0; k < A; k++) for (let s = 0; s < n; s++) C[k * n + s] = cost(k, s - lim) + 0.02 * Math.abs(s - lim);
  const back = new Int16Array(A * 2 * n);
  let prev = new Float32Array(n);
  // To runder: i den andre runden er starten bestemt av slutten, så veien lukker seg
  for (let q = 0; q < A * 2; q++) {
    const cur = new Float32Array(n);
    for (let s = 0; s < n; s++) {
      let best = prev[s];
      let from = s;
      if (s && prev[s - 1] + bend < best) (best = prev[s - 1] + bend), (from = s - 1);
      if (s < n - 1 && prev[s + 1] + bend < best) (best = prev[s + 1] + bend), (from = s + 1);
      cur[s] = best + C[(q % A) * n + s];
      back[q * n + s] = from;
    }
    prev = cur;
  }
  let s = 0;
  for (let k = 1; k < n; k++) if (prev[k] < prev[s]) s = k;
  const out = new Float32Array(A);
  for (let q = A * 2 - 1; q >= A / 2; q--) {
    if (q < A * 1.5) out[q % A] = s - lim;
    s = back[q * n + s];
  }
  return out;
}
