// core/lineInk.js
// Forbehandling for midtlinje-vektorisering av strektegninger: gjør et mørkhetskart om til et
// rent «blekkart» der bare strekene er igjen. Ren JS, ingen DOM.
//
//  - papirutjevning: fjerner papirtone, skygger og ujevn belysning (foto av bok, gulnet papir)
//  - fargedemping: fargede flater (mettede farger) teller mindre enn sort/grå blekk
//  - flatehåndtering: store mørke flater kan fjernes (bare tynne streker blir igjen) eller
//    erstattes av omrisset sitt
//  - terskling med hysterese: svake strekbiter beholdes når de henger sammen med tydelige

/** Glidende min/maks over et vindu på 2r+1 i én retning (monoton kø, O(n)). */
function slide1D(src, dst, n, stride, offset, r, isMax) {
  const q = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const better = isMax ? (a, b) => a >= b : (a, b) => a <= b;
  let next = 0; // neste indeks som skal legges i køen
  for (let i = 0; i < n; i++) {
    const hi = Math.min(n - 1, i + r);
    while (next <= hi) {
      const v = src[offset + next * stride];
      while (tail > head && better(v, src[offset + q[tail - 1] * stride])) tail--;
      q[tail++] = next++;
    }
    while (q[head] < i - r) head++;
    dst[offset + i * stride] = src[offset + q[head] * stride];
  }
}

/** Kvadratisk min- eller maksfilter med radius r (celler). */
export function rankFilter(data, W, H, r, isMax) {
  if (r < 1) return Float32Array.from(data);
  const tmp = new Float32Array(W * H);
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) slide1D(data, tmp, W, 1, y * W, r, isMax);
  for (let x = 0; x < W; x++) slide1D(tmp, out, H, W, x, r, isMax);
  return out;
}

/** Morfologisk åpning: fjerner lyse (her: mørke-i-bildet) strukturer smalere enn 2r+1. */
export function opening(data, W, H, r) {
  return rankFilter(rankFilter(data, W, H, r, false), W, H, r, true);
}

function boxBlur(data, W, H, r) {
  const tmp = new Float32Array(W * H);
  const out = new Float32Array(W * H);
  const n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += data[y * W + Math.min(W - 1, Math.max(0, k))];
    for (let x = 0; x < W; x++) {
      tmp[y * W + x] = acc / n;
      acc += data[y * W + Math.min(W - 1, x + r + 1)] - data[y * W + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += tmp[Math.min(H - 1, Math.max(0, k)) * W + x];
    for (let y = 0; y < H; y++) {
      out[y * W + x] = acc / n;
      acc += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
    }
  }
  return out;
}

/**
 * Fjerner papirtone: bakgrunnen anslås som det lyseste i et stort vindu (minste mørkhet),
 * glattes, og trekkes fra. Resultatet skaleres så papiret blir 0 og sort blekk 1.
 */
export function flattenPaper(dark, W, H, radiusCells) {
  const r = Math.max(2, Math.round(radiusCells));
  const bg = boxBlur(rankFilter(dark, W, H, r, false), W, H, r);
  const out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) {
    const d = dark[i] - bg[i];
    out[i] = d <= 0 ? 0 : Math.min(1, d / Math.max(0.15, 1 - bg[i]));
  }
  return out;
}

/** Metning 0..1 fra tre kanaler (lysstyrke 0..1). */
export function saturationOf(r, g, b) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  return mx <= 1e-4 ? 0 : (mx - mn) / mx;
}

/**
 * Terskling med hysterese. Celler over `high` er sikre streker; celler over `low` beholdes
 * bare når de henger sammen (8-nabo) med en sikker strek.
 */
export function hysteresisThreshold(data, W, H, high, low) {
  const bin = new Uint8Array(W * H);
  const stack = [];
  for (let i = 0; i < data.length; i++) {
    if (data[i] > high) {
      bin[i] = 1;
      stack.push(i);
    }
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % W;
    const y = (i - x) / W;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= H) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= W) continue;
        const k = yy * W + xx;
        if (!bin[k] && data[k] > low) {
          bin[k] = 1;
          stack.push(k);
        }
      }
    }
  }
  return bin;
}

/**
 * Lager blekkartet.
 * @param dark   Float32Array mørkhet 0..1
 * @param sat    Float32Array metning 0..1 eller null
 * @param o      { cellMm, flattenPaper, paperRadiusMm, colorSuppression, fillHandling: 'keep'|'ignore'|'outline', maxLineWidthMm }
 * @returns { ink: Float32Array, fillMask: Uint8Array|null }
 */
export function buildLineInk(dark, W, H, sat, o) {
  let ink = Float32Array.from(dark);
  if (o.flattenPaper) ink = flattenPaper(ink, W, H, (o.paperRadiusMm ?? 6) / o.cellMm);
  if (sat && o.colorSuppression > 0) {
    for (let i = 0; i < ink.length; i++) {
      // Mørke, umettede piksler er blekk; mettede farger dempes. Sort tåler litt metning.
      const s = Math.max(0, sat[i] - 0.08) / 0.92;
      ink[i] *= Math.max(0, 1 - o.colorSuppression * Math.min(1, s * 1.6));
    }
  }
  let fillMask = null;
  if (o.fillHandling && o.fillHandling !== 'keep') {
    // Alt som er bredere enn maks strekbredde, regnes som flate
    const r = Math.max(1, Math.ceil(o.maxLineWidthMm / o.cellMm / 2));
    const open = opening(ink, W, H, r);
    for (let i = 0; i < ink.length; i++) ink[i] = Math.max(0, ink[i] - open[i]);
    if (o.fillHandling === 'outline') {
      fillMask = new Uint8Array(W * H);
      const t = o.fillThreshold ?? 0.35;
      for (let i = 0; i < open.length; i++) fillMask[i] = open[i] > t ? 1 : 0;
    }
  }
  return { ink, fillMask };
}
