// core/charcoalView.js
// Kullet på skjermen (Støttet kulltegning): viser hvordan de brede kullstrekene vil se ut når de er
// tegnet over blyantlinjene, én gruppe om gangen. Bare til visning; filene får bare blyantlinjene.

let grain = null;
/** Papirkorn: små prikker der kullet ikke fester seg. */
function grainTile() {
  if (grain) return grain;
  const n = 256;
  grain = document.createElement('canvas');
  grain.width = grain.height = n;
  const ctx = grain.getContext('2d');
  const im = ctx.createImageData(n, n);
  let s = 12345;
  for (let i = 0; i < n * n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const v = (s >>> 16) / 65536;
    im.data[i * 4 + 3] = v > 0.55 ? (v - 0.55) * 230 : 0;
  }
  ctx.putImageData(im, 0, 0);
  return grain;
}

/** Hvor mange ganger det byttes på: plotteren og du, for hver gruppe. */
export const turnCount = (coal) => 2 * coal.reduce((m, c) => Math.max(m, c.group), 0);
/** Tur t: 1, 3, 5 … er plotteren, 2, 4, 6 … er deg. */
export const turnOf = (t) => ({ group: Math.ceil(t / 2), plotter: t % 2 === 1 });
/** Største gruppe med kull og med blyantlinjer etter tur t (null = alt). */
export const shownAt = (t) => (t == null ? { coal: Infinity, lines: Infinity } : { coal: Math.floor(t / 2), lines: Math.ceil(t / 2) });

let cache = { coal: null, upTo: -1, canvas: null };
/** Tegner kullet til og med gruppe upTo på et eget lerret (beholdes til noe endres). */
export function charcoalCanvas(coal, paper, upTo) {
  if (cache.coal === coal && cache.upTo === upTo) return cache.canvas;
  const k = Math.min(5, 2200 / Math.max(paper.widthMm, paper.heightMm));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(paper.widthMm * k));
  c.height = Math.max(1, Math.round(paper.heightMm * k));
  const ctx = c.getContext('2d');
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  for (const s of coal.filter((q) => q.group <= upTo).sort((a, b) => a.group - b.group)) {
    ctx.strokeStyle = s.color;
    ctx.lineCap = s.flat ? 'butt' : 'round';
    // Litt lysere mot kantene, som en avrundet kullbit
    for (const [w, a] of s.flat ? [[1, 1]] : [[1, 0.45], [0.86, 0.5], [0.66, 0.6]]) {
      ctx.globalAlpha = s.alpha * a;
      ctx.lineWidth = s.widthMm * w;
      for (const pl of s.polylines) {
        ctx.beginPath();
        pl.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = ctx.createPattern(grainTile(), 'repeat');
  ctx.fillRect(0, 0, c.width, c.height);
  cache = { coal, upTo, canvas: c };
  return c;
}
