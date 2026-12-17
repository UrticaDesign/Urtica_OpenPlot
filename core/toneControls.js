// core/toneControls.js
// Felles tonekurve for bildealgoritmer: svartpunkt, hvitpunkt, midttoner og S-kontrast, i tillegg til
// algoritmens egen «tonekurve». Alle glidebrytere går fra lite (venstre) til mye (høyre). DOM-fri.

export const TONE_PARAMS = [
  { type: 'heading', label: 'Tonekurve (finjuster lys og mørkt)' },
  { key: 'toneBlackPoint', label: 'Svartpunkt: så mye av det mørkeste blir helt mørkt', type: 'range', min: 0, max: 0.6, step: 0.01, default: 0 },
  { key: 'toneWhitePoint', label: 'Hvitpunkt: så mye av det lyseste blir helt hvitt', type: 'range', min: 0, max: 0.6, step: 0.01, default: 0 },
  { key: 'toneMidtones', label: 'Midttoner (mindre blekk ← → mer blekk)', type: 'range', min: -1, max: 1, step: 0.01, default: 0 },
  { key: 'toneContrast', label: 'S-kontrast (flatere ← → kraftigere)', type: 'range', min: -1, max: 1, step: 0.01, default: 0 },
];

/** Lager en funksjon som tar mørkhet 0..1 og gir justert mørkhet 0..1. */
export function makeTone(p) {
  const bp = p.toneBlackPoint || 0;
  const wp = p.toneWhitePoint || 0;
  const mid = p.toneMidtones || 0;
  const con = p.toneContrast || 0;
  const g = Math.pow(2, -1.6 * mid); // mid > 0 → eksponent < 1 → mørkere midttoner
  const hi = Math.max(wp + 0.05, 1 - bp);
  const plain = !bp && !wp && !mid && !con;
  return (d) => {
    let v = Math.max(0, Math.min(1, d));
    if (plain) return v;
    v = Math.max(0, Math.min(1, (v - wp) / (hi - wp)));
    if (mid) v = Math.pow(v, g);
    if (con) {
      // S-kurve rundt 0,5 (positiv = mer kontrast, negativ = flatere)
      const k = 1 + 4 * Math.abs(con);
      const s = (x) => 1 / (1 + Math.exp(-k * (x - 0.5) * 2));
      const sc = (s(v) - s(0)) / (s(1) - s(0));
      v = con > 0 ? sc : 2 * v - sc;
      v = Math.max(0, Math.min(1, v));
    }
    return v;
  };
}
