// core/photoPlace.js
// Hvor et avlest foto ligger på arket. Med en fiktiv del er fotoet mindre enn arket, så det blir plass rundt.

export function photoPlace(img, b, share = null) {
  if (share === null) return { ...img.placement, toMm: img.pxToMm, perPx: img.mmPerPx };
  const s = img.settings;
  const k = Math.min(b.w / img.width, b.h / img.height) * share * (s.zoom ?? 1);
  const [w, h] = [img.width * k, img.height * k];
  const x = b.x + (b.w - w) / 2 + (s.offsetXMm ?? 0);
  const y = b.y + (b.h - h) / 2 + (s.offsetYMm ?? 0);
  const flip = !!s.flipHorizontal;
  return { x, y, w, h, flip, perPx: k, toMm: (px, py) => [x + (flip ? img.width - px : px) * k, y + py * k] };
}

/** Pikselen under et punkt på arket, eller -1 utenfor fotoet. */
export function cellAt(place, W, H, x, y) {
  const px = place.flip ? W - (x - place.x) / place.perPx : (x - place.x) / place.perPx;
  const py = (y - place.y) / place.perPx;
  return px < 0 || py < 0 || px >= W || py >= H ? -1 : Math.floor(py) * W + Math.floor(px);
}
