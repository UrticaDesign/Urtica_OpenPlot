// core/knotFill.js
// Fyllet i keltiske knuter og den felles seksjonen «Fyll og skravering» er ett og samme fyll
// (Urtica 25. des.). Innstillingene ligger bare ett sted, i de felles innstillingene (fillShow,
// fillSource, fillPattern …). Panelet for knuten viser de grunnleggende valgene, og seksjonen
// lenger ned har de samme pluss resten. DOM-fri.

/** Verdier av «Hva fylles» som gjelder rommene i en keltisk knute. */
export const KNOT_SOURCES = ['band', 'holes', 'bandholes'];
export const isKnotSource = (s) => KNOT_SOURCES.includes(s);

/** Innstillingene som finnes både i knutens panel og i «Fyll og skravering». */
export const SHARED_FILL_KEYS = ['fillShow', 'fillSource', 'fillPattern', 'fillSpacingMm', 'fillAngleDeg'];

const KNOT_SPACING_MM = 0.8; // båndene er smale: tettere enn standarden for hele flater

/** Hva valget «Fyll» i knutens panel skal vise nå. */
export function knotAreaOf(g) {
  if (!g.fillShow || g.fillShow === 'design') return 'none';
  return isKnotSource(g.fillSource) ? g.fillSource : 'other';
}

/** Endringene i de felles innstillingene når «Fyll» velges i knutens panel. */
export function knotAreaChange(area, g, defaults = {}) {
  if (area === 'none') return { fillShow: 'design' };
  const off = !g.fillShow || g.fillShow === 'design';
  const out = { fillShow: off ? 'both' : g.fillShow };
  if (area !== 'other') out.fillSource = area;
  else if (isKnotSource(g.fillSource)) out.fillSource = 'faces';
  if (off && area !== 'other' && g.fillSpacingMm === defaults.fillSpacingMm) out.fillSpacingMm = KNOT_SPACING_MM;
  return out;
}

const OLD_KEYS = ['knotFill', 'knotFillPattern', 'knotFillSpacingMm', 'knotFillAngleDeg'];

/**
 * Oppsett lagret mens knuten hadde sitt eget fyll: fyllet flyttes til de felles innstillingene, så
 * tegningen blir som før. paramsList er innstillingene til knutene i oppsettet, og de gamle nøklene
 * fjernes fra dem. Er det felles fyllet allerede i bruk, beholdes det. Returnerer endringene, eller null.
 */
export function moveKnotFill(paramsList, g) {
  let old = null;
  for (const p of paramsList) {
    if (!p) continue;
    if (!old && p.knotFill && p.knotFill !== 'none') old = { ...p };
    for (const k of OLD_KEYS) delete p[k];
  }
  if (!old || (g.fillShow && g.fillShow !== 'design')) return null;
  const sp = Math.max(0.2, old.knotFillSpacingMm ?? KNOT_SPACING_MM);
  return {
    fillShow: 'both',
    fillSource: old.knotFill === 'both' ? 'bandholes' : old.knotFill,
    fillPattern: old.knotFillPattern || 'parallel',
    fillSpacingMm: sp,
    fillAngleDeg: old.knotFillAngleDeg ?? 45,
    fillDotSizeMm: Math.min(0.6, sp * 0.5),
    fillWaveAmpMm: sp * 0.4,
    fillWaveLenMm: sp * 3,
    fillLayer: 'own',
  };
}
