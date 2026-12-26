// core/ownFill.js
// Mønstre med sitt eget fyll (fliser, ruter, figurer, celler, bokstaver …) og «Fyll og skravering»
// er ett og samme fyll (Urtica 25. des.: «den nede må kunne utvide mulighetene, begge må inneholde det
// grunnleggende»). DOM-fri.
//
// Mønsterets egne innstillinger bestemmer av/på, mønster, avstand og vinkel. «Hva fylles: Mønsterets
// egne felt» viser de samme verdiene, og en endring ett sted skrives begge steder. Resten av valgene i
// «Fyll og skravering» (bølger, luft, hvilke felt, tetthet …) legges oppå. Så lenge ingen av dem er
// rørt, tegner mønsteret fyllet selv, akkurat som før.

const DEG = 180 / Math.PI;

const plain = (onKey, spacing, angle, { off = 'none', special = {}, map = {}, on = 'parallel', avail = null, max = null } = {}) => {
  // Fyllet velges med én nøkkel som både er av/på og mønster
  const back = Object.fromEntries(Object.entries(map).map(([a, b]) => [b, a]));
  return {
    avail,
    on: (p) => !!p[onKey] && p[onKey] !== off,
    turnOn: () => ({ [onKey]: on }),
    turnOff: () => ({ [onKey]: off }),
    pattern: (p) => (special[p[onKey]] ? 'own' : map[p[onKey]] || p[onKey]),
    setPattern: (v) => ({ [onKey]: back[v] || v }),
    spacing,
    spacingMax: max,
    angle: (p) => p[angle],
    setAngle: (v) => ({ [angle]: v }),
  };
};
const set = (...keys) => Object.fromEntries(keys.map((k) => [k, true]));
const checkbox = (onKey, patKey, spacing, angle, setAngle) => ({
  on: (p) => !!p[onKey],
  turnOn: () => ({ [onKey]: true }),
  turnOff: () => ({ [onKey]: false }),
  pattern: (p) => (p[patKey] === 'mixed' ? 'own' : p[patKey] || 'parallel'),
  setPattern: (v) => ({ [patKey]: v }),
  spacing,
  angle: (p) => p[angle],
  setAngle,
});

/** Hvilke innstillinger som er fyllet i hvert mønster. */
export const OWN_FILLS = {
  truchet: {
    on: (p) => !!p.fillMode && p.fillMode !== 'none',
    turnOn: () => ({ fillMode: 'two-color' }),
    turnOff: () => ({ fillMode: 'none' }),
    pattern: (p) => (p.fillPattern === 'mixed' ? 'own' : p.fillPattern),
    setPattern: (v) => ({ fillPattern: v }),
    spacing: 'fillSpacingMm',
    angle: (p) => p.fillAngleDeg,
    setAngle: (v) => ({ fillAngleDeg: v }),
  },
  schotter: plain('fillStyle', 'fillSpacingMm', 'fillAngleDeg', { special: set('mixed') }),
  mondrian: plain('fillMode', 'hatchSpacingMinMm', 'fillTurnDeg', { on: 'hatch', map: { hatch: 'parallel', 'cross-hatch': 'cross', 'concentric-rects': 'concentric' }, special: set('mixed', 'mixed-all', 'diagonals'), max: 'hatchSpacingMaxMm' }),
  voronoi: checkbox('cellHatching', 'cellFillPattern', 'hatchSpacingMm', 'hatchAngleDeg', (v) => ({ hatchAngleDeg: v, hatchAngleMode: 'fixed' })),
  circlePacking: plain('innerStyle', 'ringSpacingMm', 'innerTurnDeg', { off: 'empty', on: 'parallel-hatch', map: { 'parallel-hatch': 'parallel', 'concentric-rings': 'concentric' }, special: set('eccentric-rings', 'arcs', 'petals', 'polygon-rings', 'radial-spokes', 'mixed') }),
  lowPoly: { ...plain('fillStyle', 'spacingMinMm', 'fixedAngleDeg', { on: 'hatch', map: { hatch: 'parallel', 'cross-hatch': 'cross' }, special: set('shrink'), max: 'spacingMaxMm' }), setAngle: (v) => ({ fixedAngleDeg: v, hatchAngle: 'fixed' }) },
  figureGround: checkbox('fillBuildingsWithHatch', 'buildingFillPattern', 'hatchSpacingMm', 'hatchAngleDeg', (v) => ({ hatchAngleDeg: v, hatchAngleMode: 'fixed' })),
  spaceColonization: plain('crownFill', 'crownFillSpacingMm', 'crownFillAngleDeg'),
  textFrame: plain('fontFill', 'fontFillSpacingMm', 'fontFillAngleDeg', { avail: (p) => p.fontStyle === 'uploaded' }),
  vectorize: {
    avail: (p) => p.mode !== 'edges',
    on: (p) => !!p.fillMode && p.fillMode !== 'none',
    turnOn: () => ({ fillMode: 'hatch' }),
    turnOff: () => ({ fillMode: 'none' }),
    pattern: (p) => (p.fillMode === 'pattern' ? p.fillPattern : p.fillMode === 'cross-hatch' ? 'cross' : 'parallel'),
    setPattern: (v) => (v === 'parallel' ? { fillMode: 'hatch' } : v === 'cross' ? { fillMode: 'cross-hatch' } : { fillMode: 'pattern', fillPattern: v }),
    spacing: 'hatchSpacingMm',
    angle: (p) => p.hatchAngleDeg,
    setAngle: (v) => ({ hatchAngleDeg: v }),
  },
  treeCrown: plain('treeFill', 'treeFillSpacingMm', 'treeFillAngleDeg'),
  leafVeins: plain('leafFill', 'leafFillSpacingMm', 'leafFillAngleDeg'),
  bulbCut: plain('cutFill', 'cutFillSpacingMm', 'cutFillAngleDeg'),
  cracks: plain('flakeFill', 'flakeFillSpacingMm', 'flakeFillAngleDeg'),
  cobbles: plain('stoneFill', 'stoneFillSpacingMm', 'stoneFillAngleDeg'),
  stone: plain('rockFill', 'rockFillSpacingMm', 'rockFillAngleDeg'),
  water: plain('waterFill', 'waterFillSpacingMm', 'waterFillAngleDeg'),
  beetleTracks: plain('trackFill', 'trackFillSpacingMm', 'trackFillAngleDeg'),
  lichen: plain('lichenFill', 'lichenFillSpacingMm', 'lichenFillAngleDeg'),
  shells: plain('shellFill', 'shellFillSpacingMm', 'shellFillAngleDeg'),
  suminagashi: plain('inkFill', 'inkFillSpacingMm', 'inkFillAngleDeg', { avail: (p) => p.source !== 'motif' }),
  marbling: plain('marbleFill', 'marbleFillSpacingMm', 'marbleFillAngleDeg', { avail: (p) => p.source !== 'motif' }),
  feathers: plain('featherFill', 'featherFillSpacingMm', 'featherFillAngleDeg'),
  seaUrchins: plain('seaFill', 'seaFillSpacingMm', 'seaFillAngleDeg'),
  skeletons: plain('boneFill', 'boneFillSpacingMm', 'boneFillAngleDeg'),
  cones: plain('coneFill', 'coneFillSpacingMm', 'coneFillAngleDeg'),
  seedHeads: plain('seedFill', 'seedFillSpacingMm', 'seedFillAngleDeg'),
  wood: {
    avail: (p) => p.source !== 'photo',
    on: (p) => p.interpretation === 'creative',
    turnOn: () => ({ interpretation: 'creative' }),
    turnOff: () => ({ interpretation: 'natural' }),
    pattern: (p) => p.woodFill,
    setPattern: (v) => ({ woodFill: v }),
    spacing: 'woodFillSpacingMm',
    angle: (p) => p.woodFillAngleDeg,
    setAngle: (v) => ({ woodFillAngleDeg: v }),
  },
  mapFromImage: plain('fillDefault', 'fillSpacingMm', 'fillAngleDeg', { special: set('auto') }),
};

export const ownFillOf = (id, p) => {
  const s = OWN_FILLS[id];
  return s && (!s.avail || s.avail(p || {})) ? s : null;
};
export const ownFillOn = (id, p) => !!ownFillOf(id, p)?.on(p);

/** Valgene i «Fyll og skravering» som legges oppå mønsterets eget fyll. */
const EXTRA_DEFAULTS = { fillWhich: 'all', fillSharePct: 50, fillAngleCount: 1, fillCrossAngleDeg: 90, fillAngleMode: 'fixed', fillAngleStepDeg: 90, fillSpacingJitter: 0, fillContourMax: 0, fillInsetMm: 0, fillDensityVariation: 'none', fillToneSteps: 4, fillDensityRange: 0.6 };
const EXTRA_KEYS = Object.keys(EXTRA_DEFAULTS);
/** Mål som følger avstanden så lenge de ikke er endret. Nøklene til høyre er navnene i fyllmotoren. */
const AUTO_KEYS = { fillWaveAmpMm: 'waveAmpMm', fillWaveLenMm: 'waveLenMm', fillDotSizeMm: 'dotSizeMm', fillTileMm: 'tileMm' };
const round = (v) => Math.round(v * 100) / 100;
const autoSizes = (sp, pattern) => ({ fillWaveAmpMm: round(sp * 0.45), fillWaveLenMm: round(sp * 4), fillDotSizeMm: round(pattern === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35)), fillTileMm: round(sp * 5) });
const near = (a, b) => Math.abs(a - b) < 1e-6;

const active = (g) => !!g.fillShow && g.fillShow !== 'design';
export const ownFillLinked = (g) => active(g) && g.fillSource === 'own';

/** Er noe i «Fyll og skravering» endret, så fyllet må lages der og ikke i mønsteret? */
export function ownFillExtended(g) {
  if (!ownFillLinked(g)) return false;
  if (g.fillShow === 'fill' || EXTRA_KEYS.some((k) => g[k] !== undefined && g[k] !== EXTRA_DEFAULTS[k])) return true;
  const auto = autoSizes(g.fillSpacingMm, g.fillPattern);
  return Object.entries(auto).some(([k, v]) => g[k] !== undefined && !near(g[k], v));
}

/** De endrede valgene som fyllmotoren skal bruke for ett felt. k = feltets avstand / valgt avstand. */
function ownFillOverrides(g, region) {
  const o = {};
  const k = g.fillSpacingMm > 0 ? region.spacingMm / g.fillSpacingMm : 1;
  const auto = autoSizes(g.fillSpacingMm, g.fillPattern);
  for (const [key, name] of Object.entries(AUTO_KEYS)) if (g[key] !== undefined && !near(g[key], auto[key])) o[name] = g[key] * k;
  if ((g.fillAngleCount ?? 1) !== 1) o.angleCount = g.fillAngleCount;
  if ((g.fillCrossAngleDeg ?? 90) !== 90) o.crossAngleDeg = g.fillCrossAngleDeg;
  if (g.fillSpacingJitter) o.spacingJitter = g.fillSpacingJitter;
  if (g.fillContourMax) o.contourMax = g.fillContourMax;
  if (g.fillInsetMm) o.insetMm = (region.extra.insetMm || 0) + g.fillInsetMm;
  return o;
}

/** Standardverdiene i «Fyll og skravering» (testen passer på at de er like dem i settings.js). */
export const FILL_DEFAULTS = { fillShow: 'design', fillSource: 'faces', fillPattern: 'parallel', fillSpacingMm: 1.5, fillAngleDeg: 45, ...EXTRA_DEFAULTS, fillWaveAmpMm: 0.8, fillWaveLenMm: 5, fillDotSizeMm: 0.4, fillTileMm: 6 };

/**
 * Endringene som får «Fyll og skravering» til å vise fyllet i mønsteret (eller i et av lagene i stabelen).
 * entries: [{ generatorId, params }], active: det mønsteret panelet viser. Tegningen endres ikke av dette.
 * force: mønsterets fyll ble nettopp slått på, og går foran et annet valg i «Hva fylles». 'keep': det ble
 * slått på i «Fyll og skravering», så resten av valgene der får stå.
 */
export function linkOwnFill(entries, current, g, force = false) {
  const linked = ownFillLinked(g);
  const orphan = ['band', 'holes', 'bandholes'].includes(g.fillSource) && !entries.some((e) => e.generatorId === 'celticKnot');
  if (active(g) && !linked && !orphan && !force) return {};
  const on = entries.filter((e) => e.enabled !== false && ownFillOn(e.generatorId, e.params));
  const want = {};
  if (!on.length) {
    if (!linked) return {};
    Object.assign(want, FILL_DEFAULTS);
  } else {
    const src = ownFillOn(current.generatorId, current.params) ? current : on[0];
    const s = ownFillOf(src.generatorId, src.params);
    want.fillPattern = s.pattern(src.params);
    want.fillSpacingMm = src.params[s.spacing];
    want.fillAngleDeg = s.angle(src.params) ?? 0;
    const auto = autoSizes(want.fillSpacingMm, want.fillPattern);
    if (!linked) {
      Object.assign(want, force === 'keep' ? {} : EXTRA_DEFAULTS, { fillShow: active(g) ? g.fillShow : 'both', fillSource: 'own' }, auto);
    } else {
      // Mål som ikke er endret, følger den nye avstanden
      const was = autoSizes(g.fillSpacingMm, g.fillPattern);
      for (const k of Object.keys(auto)) if (near(g[k], was[k])) want[k] = auto[k];
    }
  }
  return Object.fromEntries(Object.entries(want).filter(([k, v]) => g[k] !== v));
}

/**
 * Et valg i «Fyll og skravering» er endret (g har den nye verdien, was den gamle). Returnerer
 * { globals, params }: params er en funksjon som gir endringene for ett mønster, eller null.
 */
export function ownFillFromShared(key, value, was, g, entries, current) {
  const spec = ownFillOf(current.generatorId, current.params);
  const none = { globals: {}, params: () => null };
  // «Mønsterets eget» finnes bare for mønsterets egne felt
  const plainPattern = g.fillPattern === 'own' ? { fillPattern: 'parallel' } : {};
  const turnOff = (e) => (ownFillOn(e.generatorId, e.params) ? ownFillOf(e.generatorId, e.params).turnOff() : null);
  const turnOn = (e) => (e === current && spec && !spec.on(e.params) ? spec.turnOn() : null);
  if (key === 'fillShow') {
    if (value === 'design') return was === 'design' || g.fillSource !== 'own' ? none : { globals: { fillSource: 'faces', ...plainPattern }, params: turnOff };
    if ((was === 'design' || !was) && spec) return { globals: { fillSource: 'own' }, params: turnOn };
    return none;
  }
  if (!active(g)) return none;
  if (key === 'fillSource') return value === 'own' ? { globals: {}, params: turnOn } : { globals: plainPattern, params: turnOff };
  if (g.fillSource !== 'own') return none;
  const only = spec?.on(current.params) ? current : null; // ellers alle lagene i stabelen med eget fyll
  const each = (fn) => ({ globals: {}, params: (e) => {
    const s = ownFillOf(e.generatorId, e.params);
    return s?.on(e.params) && (!only || e === only) ? fn(s, e.params) : null;
  } });
  if (key === 'fillPattern') return value === 'own' ? none : each((s) => s.setPattern(value));
  if (key === 'fillSpacingMm') return each((s, p) => ({ [s.spacing]: value, ...(s.spacingMax && p[s.spacingMax] < value ? { [s.spacingMax]: value } : {}) }));
  if (key === 'fillAngleDeg') return each((s) => s.setAngle(value));
  return none;
}

/**
 * Brukes av mønstrene: tegner fyllet i ett felt, eller sender feltet videre til «Fyll og skravering»
 * når noe der er endret. ctx.collectOwnFill settes av pipeline.
 */
export function ownFiller(ctx) {
  const guides = [];
  const collecting = !!ctx.collectOwnFill;
  return {
    collecting,
    guides,
    /**
     * to: listen strekene skal i. layer/name/color: laget den hører til.
     * rings: ringene feltet består av. pattern, spacing (mm), angle (radianer), extra: som i fillRings.
     * draw: tegner strekene slik mønsteret selv gjør det. special: mønsteret har ingen motsvarighet i
     * fyllmotoren, så strekene brukes som de er. follow: valg av felt følger feltet foran.
     * fixed: tegnes alltid som det er. post: etterbehandling av strekene.
     */
    fill({ to, layer = 0, name, color, rings, pattern = 'parallel', spacing = 1, angle = 0, extra = {}, draw, special = false, follow = false, fixed = false, post = null }) {
      // Tegnes også når feltet sendes videre, så resten av tegningen får de samme tilfeldige tallene
      const drawn = draw();
      if (!collecting) {
        for (const pl of drawn) to.push(pl);
        return null;
      }
      const copy = (r) => r.map(([x, y]) => [x, y]);
      const closed = rings.filter((r) => r.length >= 3).map((r) => (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1] ? [...copy(r), [r[0][0], r[0][1]]] : copy(r)));
      const lines = special ? drawn.map(copy) : [];
      const guide = {
        layerIndex: layer, guide: 'own', name, color,
        // Ringene, så ferdige streker, så figurer foran som dekker feltet: alt flyttes likt med designet
        polylines: [...closed, ...lines],
        own: { rings: closed.length, lines: lines.length, size: ringsSize(closed), special, follow, fixed, post, angleDeg: angle * DEG, spacingMm: spacing, pattern, extra: { ...sizesOf(spacing, pattern), ...extra } },
      };
      guides.push(guide);
      return guide;
    },
  };
}

const sizesOf = (sp, pattern) => ({ waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: pattern === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 });

/** En figur foran dekker feltet: fyllet klippes bort der. */
export function coverFill(guide, outline) {
  guide.polylines.push(outline.map(([x, y]) => [x, y]));
}

/** Omkretsen til ringene: forholdet før og etter plassering sier hvor mye designet er skalert. */
export function ringsSize(rings) {
  let n = 0;
  for (const r of rings) for (let i = 1; i < r.length; i++) n += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
  return n;
}

/** Feltet slik det ligger etter at designet er plassert og dreid: ringer, streker, dekkfigurer og valg. */
export function ownRegion(guide, g) {
  const o = guide.own;
  const rings = guide.polylines.slice(0, o.rings);
  const k = o.size > 0 ? ringsSize(rings) / o.size : 1;
  const extra = Object.fromEntries(Object.entries(o.extra).map(([key, v]) => [key, key.endsWith('Mm') && typeof v === 'number' ? v * k : v]));
  const region = { ...o, spacingMm: o.spacingMm * k, extra };
  return {
    rings,
    lines: guide.polylines.slice(o.rings, o.rings + o.lines),
    covers: guide.polylines.slice(o.rings + o.lines),
    special: o.special, follow: o.follow, fixed: o.fixed, post: o.post,
    options: { ...extra, pattern: o.pattern, spacingMm: region.spacingMm, angleDeg: o.angleDeg + (guide.turnDeg || 0), ...ownFillOverrides(g, region) },
    target: guide.target,
  };
}
