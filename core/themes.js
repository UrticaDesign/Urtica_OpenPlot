// core/themes.js
// Utseende for selve programmet (ikke tegningen): ferdige temaer og egne farger.

export const THEMES = {
  light: { label: 'Lys (standard)', scheme: 'light', bg: '#f4f4f1', panel: '#ffffff', text: '#1d1d1f', accent: '#d9730d' },
  dark: { label: 'Mørk', scheme: 'dark', bg: '#16171a', panel: '#1e1f24', text: '#e6e6e6', accent: '#ffb347' },
  paper: { label: 'Papir (krem)', scheme: 'light', bg: '#efe8da', panel: '#f8f3e8', text: '#2b2620', accent: '#b5542b' },
  lavender: { label: 'Lavendel', scheme: 'light', bg: '#f1eef7', panel: '#fbf9ff', text: '#26213a', accent: '#7a52c7' },
  forest: { label: 'Skog', scheme: 'dark', bg: '#141b17', panel: '#1b241f', text: '#e4ece6', accent: '#8fd18a' },
  ocean: { label: 'Hav', scheme: 'dark', bg: '#0f1824', panel: '#152133', text: '#e3ebf5', accent: '#5cc8ff' },
  contrast: { label: 'Høy kontrast', scheme: 'dark', bg: '#000000', panel: '#000000', text: '#ffffff', accent: '#ffe600' },
};

const hex = (c) => {
  const m = String(c).replace('#', '');
  const v = m.length === 3 ? m.split('').map((ch) => ch + ch).join('') : m;
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0);
};
const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
const lum = (c) => {
  const [r, g, b] = hex(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Alle CSS-variabler ut fra fire grunnfarger. */
export function themeVars({ bg, panel, text, accent }) {
  const dark = lum(bg) < 0.4;
  const [pr, pg, pb] = hex(panel);
  return {
    '--bg': bg,
    '--panel': panel,
    '--panel-2': mix(panel, text, dark ? 0.06 : 0.05),
    '--line': mix(panel, text, dark ? 0.14 : 0.16),
    '--text': text,
    '--text-2': mix(text, panel, 0.15),
    '--muted': mix(text, panel, 0.45),
    '--accent': accent,
    '--accent-2': mix(accent, dark ? '#000000' : '#000000', 0.12),
    '--on-accent': lum(accent) > 0.45 ? '#111111' : '#ffffff',
    '--stage-glow': mix(bg, text, 0.04),
    '--overlay': `rgba(${pr}, ${pg}, ${pb}, 0.88)`,
    '--track': mix(panel, text, 0.4),
    'color-scheme': dark ? 'dark' : 'light',
  };
}

export function themeColors(id, custom) {
  if (id === 'custom' && custom) return custom;
  return THEMES[id] || THEMES.light;
}
