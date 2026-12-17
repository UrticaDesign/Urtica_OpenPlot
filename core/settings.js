import { IMAGE_SECTION } from './imageSampler.js';
import { MAP_SECTION } from './mapContext.js';
import { WIDER_RANGES, widen } from './ranges.js';
import { FONT_STYLES, FONT_STYLE_LABELS } from './strokeFont.js';
import { DISTRIBUTIONS, DISTRIBUTION_LABELS } from './layerDistribution.js';
import { SHAPES, SHAPE_LABELS } from './shapes.js';
import { PAPER_FORMAT_IDS, PAPER_FORMAT_LABELS, PAPER_TYPE_IDS, PAPER_TYPE_LABELS, PAPER_TYPE_HELP, PAPER_COLOR_IDS, PAPER_COLOR_LABELS } from './paper.js';
import { FRAME_STYLES, FRAME_STYLE_LABELS, REG_STYLES, REG_STYLE_LABELS } from './frame.js';
import { DEFAULT_FILENAME_TEMPLATE } from './svgExporter.js';
import { FILL_PATTERNS, FILL_LABELS } from './fillEngine.js';
import { PEN_TYPE_IDS, PEN_TYPE_LABELS, PEN_TYPE_HELP } from './penTypes.js';
import { DISTURBANCES, DISTURBANCE_LABELS, NODE_TYPES, NODE_LABELS } from './strokeEffects.js';

// core/settings.js
// Skjema for globale innstillinger (felles for alle generatorer). DOM-fritt.
// Samme format som generatorenes params, så UI-et kan bygges automatisk.

export const GLOBAL_SECTIONS = [
  {
    title: 'Form (avgrens mønsteret)',
    params: [
      { key: 'shapeType', label: 'Form', type: 'select', options: SHAPES, labels: SHAPE_LABELS, default: 'none' },
      { key: 'shapeImagePart', label: 'Egen form: hva er formen (sjablong)', type: 'select', options: ['dark', 'light'], labels: { dark: 'Det svarte (mørke) er formen', light: 'Det hvite (lyse) er formen' }, default: 'dark', showIf: { shapeType: 'custom' } },
      { key: 'shapeImageThreshold', label: 'Egen form fra bilde: grense mellom svart og hvitt', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: 0.5, showIf: { shapeType: 'custom' } },
      { key: 'shapeMode', label: 'Mønsteret tegnes', type: 'select', options: ['inside', 'outside', 'both'], labels: { inside: 'Inne i formen', outside: 'Utenfor formen (formen blir tom)', both: 'Begge steder, på hvert sitt lag' }, default: 'inside', showIf: { shapeType: '!none' } },
      { key: 'shapeSizePct', label: 'Størrelse (% av tegneområdet)', type: 'range', min: 10, max: 100, step: 1, default: 90, showIf: { shapeType: '!none' } },
      { key: 'shapeStretch', label: 'Strekk formen til hele området', type: 'checkbox', default: false, showIf: { shapeType: (v) => v !== 'none' && v !== 'ellipse' } },
      { key: 'shapeRotationDeg', label: 'Rotasjon (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: { shapeType: '!none' } },
      { key: 'shapeOffsetXPct', label: 'Flytt sideveis (%)', type: 'range', min: -50, max: 50, step: 0.5, default: 0, showIf: { shapeType: '!none', shapeLayout: 'one' } },
      { key: 'shapeOffsetYPct', label: 'Flytt opp/ned (%)', type: 'range', min: -50, max: 50, step: 0.5, default: 0, showIf: { shapeType: '!none', shapeLayout: 'one' } },
      { key: 'shapePoints', label: 'Antall tagger, blader eller hjørner', type: 'range', min: 3, max: 24, step: 1, default: 5, showIf: { shapeType: ['polygon', 'star', 'flower', 'clover', 'gear'] } },
      { key: 'shapeInnerRatio', label: 'Form-detalj (innerradius, hull, avrunding)', type: 'range', min: 0.05, max: 0.95, step: 0.01, default: 0.45, showIf: { shapeType: ['roundedRect', 'squircle', 'star', 'drop', 'flower', 'clover', 'leaf', 'arrow', 'gear', 'crescent', 'ring', 'cross', 'blob'] } },
      { key: 'shapeCornerRadiusMm', label: 'Avrund alle hjørner (mm)', type: 'range', min: 0, max: 30, step: 0.5, default: 0, showIf: { shapeType: '!none' } },
      { key: 'shapeFx', label: 'Strekeffektene virker også på formen (forstyrrelser, hjørner, noder og doble streker)', type: 'checkbox', default: false, showIf: { shapeType: '!none' }, help: 'Velg effektene i «Streker: forstyrrelser, hjørner og noder». Både kanten og avgrensningen av mønsteret følger den forstyrrede formen.' },
      { key: 'shapeCornerJitter', label: 'Variasjon i avrundingen', type: 'range', min: 0, max: 1, step: 0.05, default: 0, showIf: (g) => g.shapeType !== 'none' && g.shapeCornerRadiusMm > 0 },
      { type: 'heading', label: 'Mange former på arket', showIf: { shapeType: '!none' } },
      { key: 'shapeLayout', label: 'Antall former', type: 'select', options: ['one', 'grid', 'scatter'], labels: { one: 'Én form', grid: 'Rutenett av former', scatter: 'Spredt tilfeldig (uten overlapp)' }, default: 'one', showIf: { shapeType: '!none' } },
      { key: 'shapeMix', label: 'Like eller ulike former', type: 'select', options: ['same', 'cycle', 'random'], labels: { same: 'Like (formen over)', cycle: 'Ulike, etter tur', random: 'Ulike, tilfeldig' }, default: 'same', showIf: (g) => g.shapeType !== 'none' && g.shapeType !== 'custom' && g.shapeLayout && g.shapeLayout !== 'one' },
      { key: 'shapeCols', label: 'Kolonner', type: 'range', min: 1, max: 20, step: 1, default: 3, showIf: { shapeType: '!none', shapeLayout: 'grid' } },
      { key: 'shapeRows', label: 'Rader', type: 'range', min: 1, max: 20, step: 1, default: 4, showIf: { shapeType: '!none', shapeLayout: 'grid' } },
      { key: 'shapeCount', label: 'Antall former', type: 'range', min: 2, max: 200, step: 1, default: 12, showIf: { shapeType: '!none', shapeLayout: 'scatter' } },
      { key: 'shapeCellGapMm', label: 'Minste avstand mellom formene (mm)', type: 'range', min: 0, max: 30, step: 0.5, default: 4, showIf: (g) => g.shapeType !== 'none' && g.shapeLayout && g.shapeLayout !== 'one' },
      { key: 'shapeSizeJitter', label: 'Variasjon i størrelse', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0, showIf: (g) => g.shapeType !== 'none' && g.shapeLayout && g.shapeLayout !== 'one' },
      { key: 'shapeRotationJitterDeg', label: 'Variasjon i rotasjon (°)', type: 'range', min: 0, max: 180, step: 1, default: 0, showIf: (g) => g.shapeType !== 'none' && g.shapeLayout && g.shapeLayout !== 'one' },
      { type: 'heading', label: 'Kant og luft', showIf: { shapeType: '!none' } },
      { key: 'shapeGapMm', label: 'Luft mellom mønster og kant (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 0, showIf: { shapeType: '!none' } },
      { key: 'shapeOutline', label: 'Kant rundt formen', type: 'select', options: ['none', 'single', 'double'], labels: { none: 'Ingen', single: 'Enkel strek', double: 'Dobbel strek' }, default: 'single', showIf: { shapeType: '!none' } },
      { key: 'shapeOutlineGapMm', label: 'Avstand dobbel kant (mm)', type: 'range', min: 0.3, max: 8, step: 0.1, default: 1.2, showIf: { shapeType: '!none', shapeOutline: 'double' } },
      { key: 'shapeOutlineLayer', label: 'Kantens lag', type: 'select', options: ['first', 'own'], labels: { first: 'Samme som lag 1', own: 'Eget lag (egen penn)' }, default: 'first', showIf: { shapeType: '!none', shapeOutline: '!none' } },
    ],
  },
  {
    title: 'Streker: forstyrrelser, hjørner og noder',
    params: [
      { key: 'fxLayers', label: 'Gjelder for', type: 'select', options: ['all', '1', '2', '3', '4', '5', '6'], labels: { all: 'Alle lag', 1: 'Bare lag 1', 2: 'Bare lag 2', 3: 'Bare lag 3', 4: 'Bare lag 4', 5: 'Bare lag 5', 6: 'Bare lag 6' }, default: 'all' },
      { type: 'heading', label: 'Forstyrrelse 1' },
      { key: 'fx1Type', label: 'Type', type: 'select', options: DISTURBANCES, labels: DISTURBANCE_LABELS, default: 'none' },
      { key: 'fx1Strength', label: 'Styrke (mm)', type: 'range', min: -10, max: 10, step: 0.05, default: 2, showIf: { fx1Type: '!none' } },
      { key: 'fx1ScaleMm', label: 'Skala / bølgelengde (mm)', type: 'range', min: 0.5, max: 200, step: 0.5, default: 30, showIf: { fx1Type: '!none' } },
      { key: 'fx1AngleDeg', label: 'Retning (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: { fx1Type: 'waves' } },
      { type: 'heading', label: 'Forstyrrelse 2', showIf: { fx1Type: '!none' } },
      { key: 'fx2Type', label: 'Type', type: 'select', options: DISTURBANCES, labels: DISTURBANCE_LABELS, default: 'none', showIf: (g) => g.fx1Type !== 'none' || g.fx2Type !== 'none' },
      { key: 'fx2Strength', label: 'Styrke (mm)', type: 'range', min: -10, max: 10, step: 0.05, default: 1, showIf: { fx2Type: '!none' } },
      { key: 'fx2ScaleMm', label: 'Skala / bølgelengde (mm)', type: 'range', min: 0.5, max: 200, step: 0.5, default: 8, showIf: { fx2Type: '!none' } },
      { key: 'fx2AngleDeg', label: 'Retning (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: { fx2Type: 'waves' } },
      { type: 'heading', label: 'Forstyrrelse 3', showIf: { fx2Type: '!none' } },
      { key: 'fx3Type', label: 'Type', type: 'select', options: DISTURBANCES, labels: DISTURBANCE_LABELS, default: 'none', showIf: (g) => g.fx2Type !== 'none' || g.fx3Type !== 'none' },
      { key: 'fx3Strength', label: 'Styrke (mm)', type: 'range', min: -10, max: 10, step: 0.05, default: 1, showIf: { fx3Type: '!none' } },
      { key: 'fx3ScaleMm', label: 'Skala / bølgelengde (mm)', type: 'range', min: 0.5, max: 200, step: 0.5, default: 15, showIf: { fx3Type: '!none' } },
      { key: 'fx3AngleDeg', label: 'Retning (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: { fx3Type: 'waves' } },
      { key: 'fxArea', label: 'Hvor forstyrrelsene virker', type: 'select', options: ['all', 'shape-inside', 'shape-outside', 'center', 'edges', 'top', 'bottom', 'patches'], labels: { all: 'Overalt', 'shape-inside': 'Bare inne i formen', 'shape-outside': 'Bare utenfor formen', center: 'Mest i midten', edges: 'Mest mot kantene', top: 'Mest øverst', bottom: 'Mest nederst', patches: 'I tilfeldige flekker' }, default: 'all', showIf: (g) => [1, 2, 3].some((k) => g[`fx${k}Type`] && g[`fx${k}Type`] !== 'none') },
      { key: 'fxCenterXPct', label: 'Midtpunkt sideveis (%)', type: 'range', min: 0, max: 100, step: 1, default: 50, showIf: (g) => [1, 2, 3].some((k) => ['swirl', 'lens', 'ripples'].includes(g[`fx${k}Type`])) || ['center', 'edges'].includes(g.fxArea) },
      { key: 'fxCenterYPct', label: 'Midtpunkt opp/ned (%)', type: 'range', min: 0, max: 100, step: 1, default: 50, showIf: (g) => [1, 2, 3].some((k) => ['swirl', 'lens', 'ripples'].includes(g[`fx${k}Type`])) || ['center', 'edges'].includes(g.fxArea) },
      { type: 'heading', label: 'Avrunding av hjørner' },
      { key: 'fxCornerMode', label: 'Avrunding', type: 'select', options: ['none', 'fixed', 'random'], labels: { none: 'Av', fixed: 'Fast radius', random: 'Tilfeldig radius innen et intervall' }, default: 'none' },
      { key: 'fxCornerStyle', label: 'Hjørneform', type: 'select', options: ['arc', 'chamfer', 'scallop'], labels: { arc: 'Rund bue', chamfer: 'Avfaset (skrå kant)', scallop: 'Innbuet' }, default: 'arc', showIf: { fxCornerMode: '!none' } },
      { key: 'fxCornerRadiusMm', label: 'Radius (mm), minste ved tilfeldig', type: 'range', min: 0.1, max: 30, step: 0.1, default: 2, showIf: { fxCornerMode: '!none' } },
      { key: 'fxCornerRadiusMaxMm', label: 'Største radius (mm)', type: 'range', min: 0.1, max: 60, step: 0.1, default: 6, showIf: { fxCornerMode: 'random' } },
      { key: 'fxCornerMinAngleDeg', label: 'Bare hjørner som svinger mer enn (°)', type: 'range', min: 1, max: 170, step: 1, default: 25, showIf: { fxCornerMode: '!none' } },
      { key: 'fxCornerSharePct', label: 'Andel av hjørnene som rundes (%)', type: 'range', min: 0, max: 100, step: 1, default: 100, showIf: { fxCornerMode: '!none' } },
      { key: 'fxCornerReach', label: 'Hvor langt buen kan gå inn i sidene', type: 'range', min: 0.1, max: 1, step: 0.01, default: 1, showIf: { fxCornerMode: '!none' } },
      { type: 'heading', label: 'Noder i streken' },
      { key: 'fxNodeType', label: 'Nodetype', type: 'select', options: NODE_TYPES, labels: NODE_LABELS, default: 'none' },
      { key: 'fxNodeWhere', label: 'Hvor', type: 'select', options: ['corners', 'ends', 'corners-ends', 'all'], labels: { corners: 'I hjørnene', ends: 'I endene av strekene', 'corners-ends': 'I hjørner og ender', all: 'I alle knekkpunkter' }, default: 'corners', showIf: { fxNodeType: '!none' } },
      { key: 'fxNodeSizeMm', label: 'Størrelse (mm)', type: 'range', min: 0.2, max: 10, step: 0.1, default: 1.2, showIf: { fxNodeType: '!none' } },
      { key: 'fxNodeMinAngleDeg', label: 'Bare hjørner som svinger mer enn (°)', type: 'range', min: 1, max: 170, step: 1, default: 30, showIf: { fxNodeType: '!none', fxNodeWhere: ['corners', 'corners-ends'] } },
      { key: 'fxNodeSharePct', label: 'Andel som får node (%)', type: 'range', min: 0, max: 100, step: 1, default: 100, showIf: { fxNodeType: '!none' } },
      { key: 'fxNodeLayer', label: 'Nodenes lag', type: 'select', options: ['same', 'own'], labels: { same: 'Samme som streken', own: 'Eget lag (egen penn)' }, default: 'same', showIf: { fxNodeType: ['dots', 'circles', 'ticks', 'cross', 'squares'] } },
      { type: 'heading', label: 'Doble og flere streker' },
      { key: 'fxMultiCount', label: 'Antall streker (1 = vanlig)', type: 'range', min: 1, max: 8, step: 1, default: 1 },
      { key: 'fxMultiSpacingMm', label: 'Avstand mellom strekene (mm)', type: 'range', min: 0.1, max: 10, step: 0.05, default: 0.8, showIf: (g) => g.fxMultiCount > 1 },
      { key: 'fxMultiSide', label: 'Plassering', type: 'select', options: ['center', 'left', 'right'], labels: { center: 'Rundt den opprinnelige streken', left: 'På den ene siden', right: 'På den andre siden' }, default: 'center', showIf: (g) => g.fxMultiCount > 1 },
      { key: 'fxMultiJitterMm', label: 'Skjelving i hver strek (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0, showIf: (g) => g.fxMultiCount > 1 },
      { key: 'fxMultiTrimMm', label: 'Kortere ender for hver ekstra strek (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 0, showIf: (g) => g.fxMultiCount > 1 },
      { key: 'fxMultiEnds', label: 'Endene', type: 'select', options: ['open', 'closed', 'continuous'], labels: { open: 'Åpne', closed: 'Lukket (strekene bindes sammen til en kontur)', continuous: 'Én sammenhengende strek fram og tilbake' }, default: 'open', showIf: (g) => g.fxMultiCount > 1 },
      { key: 'fxMultiCrossings', label: 'Der strekene krysser hverandre', type: 'select', options: ['overlap', 'gap'], labels: { overlap: 'Tegn over hverandre', gap: 'Luke i den siste (vevd)' }, default: 'overlap', showIf: (g) => g.fxMultiCount > 1 },
      { key: 'fxMultiCrossGapMm', label: 'Ekstra luft ved kryssing (mm)', type: 'range', min: 0, max: 5, step: 0.1, default: 0.6, showIf: (g) => g.fxMultiCount > 1 && g.fxMultiCrossings === 'gap' },
    ],
  },
  {
    title: 'Fyll og skravering',
    params: [
      { key: 'fillShow', label: 'Vis', type: 'select', options: ['design', 'both', 'fill'], labels: { design: 'Bare design (ingen fyll)', both: 'Design og fyll', fill: 'Bare fyll' }, default: 'design' },
      { key: 'fillSource', label: 'Hva fylles', type: 'select', options: ['faces', 'closed', 'shape', 'area'], labels: { faces: 'Rommene mellom strekene', closed: 'Lukkede former i tegningen', shape: 'Formen fra Form-seksjonen', area: 'Hele tegneområdet' }, default: 'faces', showIf: { fillShow: '!design' } },
      { key: 'fillLayers', label: 'Fra lag', type: 'select', options: ['all', '1', '2', '3', '4', '5', '6'], labels: { all: 'Alle lag', 1: 'Lag 1', 2: 'Lag 2', 3: 'Lag 3', 4: 'Lag 4', 5: 'Lag 5', 6: 'Lag 6' }, default: 'all', showIf: { fillShow: '!design' } },
      { key: 'fillWhich', label: 'Hvilke former', type: 'select', options: ['all', 'alternate', 'random', 'largest', 'smallest'], labels: { all: 'Alle', alternate: 'Annenhver', random: 'Tilfeldig andel', largest: 'De største', smallest: 'De minste' }, default: 'all', showIf: { fillShow: '!design', fillSource: 'closed' } },
      { key: 'fillSharePct', label: 'Andel (%)', type: 'range', min: 1, max: 100, step: 1, default: 50, showIf: { fillShow: '!design', fillSource: ['faces', 'closed'], fillWhich: ['random', 'largest', 'smallest'] } },
      { key: 'fillHoles', label: 'Former inni former', type: 'select', options: ['each', 'evenodd'], labels: { each: 'Hver form fylles for seg', evenodd: 'Hull blir tomme (annenhver ring)' }, default: 'each', showIf: { fillShow: '!design', fillSource: 'closed' } },
      { key: 'fillMinAreaMm2', label: 'Minste form som fylles (mm²)', type: 'range', min: 0, max: 400, step: 1, default: 4, showIf: { fillShow: '!design', fillSource: ['faces', 'closed'] } },
      { key: 'fillBackground', label: 'Fyll også rommet rundt alt (bakgrunnen)', type: 'checkbox', default: false, showIf: { fillShow: '!design', fillSource: 'faces' } },
      { key: 'fillFaceResolutionMm', label: 'Nøyaktighet for rommene (grov ← → fin)', reverse: true, type: 'range', min: 0.2, max: 1.5, step: 0.05, default: 0.35, showIf: { fillShow: '!design', fillSource: 'faces' } },
      { type: 'heading', label: 'Mønster', showIf: { fillShow: '!design' } },
      { key: 'fillPattern', label: 'Fyllmønster', type: 'select', options: FILL_PATTERNS, labels: FILL_LABELS, default: 'parallel', showIf: { fillShow: '!design' } },
      { key: 'fillSpacingMm', label: 'Avstand (mm)', type: 'range', min: 0.2, max: 15, step: 0.05, default: 1.5, showIf: { fillShow: '!design' } },
      { key: 'fillAngleDeg', label: 'Vinkel (°)', type: 'range', min: -180, max: 180, step: 1, default: 45, showIf: { fillShow: '!design', fillPattern: ['parallel', 'cross', 'wavy', 'zigzag', 'grain', 'dots', 'circles'] } },
      { key: 'fillAngleCount', label: 'Antall retninger', type: 'range', min: 1, max: 4, step: 1, default: 1, showIf: { fillShow: '!design', fillPattern: ['cross', 'parallel', 'wavy', 'zigzag'] } },
      { key: 'fillCrossAngleDeg', label: 'Vinkel mellom retningene (°)', type: 'range', min: 5, max: 175, step: 1, default: 90, showIf: (g) => g.fillShow !== 'design' && (g.fillPattern === 'cross' || (['parallel', 'wavy', 'zigzag'].includes(g.fillPattern) && g.fillAngleCount > 1)) },
      { key: 'fillAngleMode', label: 'Vinkel per form', type: 'select', options: ['fixed', 'alternate', 'jitter', 'random'], labels: { fixed: 'Lik for alle', alternate: 'Annenhver dreid', jitter: 'Litt variasjon', random: 'Helt tilfeldig' }, default: 'fixed', showIf: { fillShow: '!design', fillPattern: '!concentric' } },
      { key: 'fillAngleStepDeg', label: 'Dreiing / variasjon (°)', type: 'range', min: 1, max: 180, step: 1, default: 90, showIf: { fillShow: '!design', fillAngleMode: ['alternate', 'jitter'] } },
      { key: 'fillSpacingJitter', label: 'Ujevn avstand', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0, showIf: { fillShow: '!design', fillPattern: ['parallel', 'cross', 'wavy', 'zigzag', 'dots', 'circles'] } },
      { key: 'fillWaveAmpMm', label: 'Bølgehøyde (mm)', type: 'range', min: 0, max: 10, step: 0.05, default: 0.8, showIf: { fillShow: '!design', fillPattern: ['wavy', 'zigzag', 'grain'] } },
      { key: 'fillWaveLenMm', label: 'Bølgelengde (mm)', type: 'range', min: 0.5, max: 60, step: 0.1, default: 5, showIf: { fillShow: '!design', fillPattern: ['wavy', 'zigzag', 'grain'] } },
      { key: 'fillDotSizeMm', label: 'Prikk- eller sirkelstørrelse (mm)', type: 'range', min: 0.1, max: 10, step: 0.05, default: 0.4, showIf: { fillShow: '!design', fillPattern: ['dots', 'circles', 'stipple'] } },
      { key: 'fillInsetMm', label: 'Luft mot kanten (mm)', type: 'range', min: 0, max: 10, step: 0.1, default: 0, showIf: { fillShow: '!design' } },
      { type: 'heading', label: 'Tetthet', showIf: { fillShow: '!design' } },
      { key: 'fillDensityVariation', label: 'Tettheten varierer', type: 'select', options: ['none', 'random', 'steps', 'size', 'position', 'center'], labels: { none: 'Lik overalt', random: 'Tilfeldig per form', steps: 'I trinn (tonetrapp)', size: 'Etter størrelse (små tettest)', position: 'Fra topp til bunn', center: 'Tettest i midten' }, default: 'none', showIf: { fillShow: '!design' } },
      { key: 'fillToneSteps', label: 'Antall trinn', type: 'range', min: 2, max: 8, step: 1, default: 4, showIf: { fillShow: '!design', fillDensityVariation: 'steps' } },
      { key: 'fillDensityRange', label: 'Hvor mye tettheten varierer', type: 'range', min: 0, max: 0.95, step: 0.01, default: 0.6, showIf: { fillShow: '!design', fillDensityVariation: '!none' } },
      { key: 'fillLayer', advanced: true, label: 'Fyllets lag', type: 'select', options: ['same', 'own'], labels: { same: 'Samme som designet', own: 'Eget lag (egen penn)' }, default: 'own', showIf: { fillShow: '!design' } },
    ],
  },
  {
    title: 'Papir & layout',
    params: [
      { key: 'paperFormat', label: 'Format', type: 'select', options: PAPER_FORMAT_IDS, labels: PAPER_FORMAT_LABELS, default: 'A4' },
      { key: 'paperCustomWidthMm', label: 'Eget format: bredde (mm)', type: 'range', min: 30, max: 1000, step: 1, default: 210, showIf: { paperFormat: 'custom' } },
      { key: 'paperCustomHeightMm', label: 'Eget format: høyde (mm)', type: 'range', min: 30, max: 1000, step: 1, default: 297, showIf: { paperFormat: 'custom' } },
      { key: 'orientation', label: 'Orientering', type: 'select', options: ['portrait', 'landscape'], labels: { portrait: 'Stående', landscape: 'Liggende' }, default: 'portrait' },
      { key: 'linkMargins', label: 'Koble marger', type: 'checkbox', default: true },
      { key: 'marginTopMm', label: 'Marg topp (mm)', type: 'range', min: 0, max: 120, step: 0.5, default: 20 },
      { key: 'marginRightMm', label: 'Marg høyre (mm)', type: 'range', min: 0, max: 120, step: 0.5, default: 20, showIf: { linkMargins: false } },
      { key: 'marginBottomMm', label: 'Marg bunn (mm)', type: 'range', min: 0, max: 120, step: 0.5, default: 20, showIf: { linkMargins: false } },
      { key: 'marginLeftMm', label: 'Marg venstre (mm)', type: 'range', min: 0, max: 120, step: 0.5, default: 20, showIf: { linkMargins: false } },
      { type: 'heading', label: 'Papirtype og farge' },
      { key: 'paperType', label: 'Papirtype', type: 'select', options: PAPER_TYPE_IDS, labels: PAPER_TYPE_LABELS, helpByValue: PAPER_TYPE_HELP, default: 'copy' },
      { key: 'paperBackground', label: 'Papirfarge (vises på skjermen)', type: 'select', options: PAPER_COLOR_IDS, labels: PAPER_COLOR_LABELS, default: 'white', help: 'Fargen brukes bare i visningen. Mørkt papir lagres også som bakgrunn i SVG-filen.' },
    ],
  },
  {
    title: 'Penntype, pensel og maling',
    params: [
      { key: 'penType', label: 'Penntype', type: 'select', options: PEN_TYPE_IDS, labels: PEN_TYPE_LABELS, helpByValue: PEN_TYPE_HELP, default: 'none' },
      { key: 'penTypeAffects', label: 'La pennens egenskaper påvirke designet', type: 'checkbox', default: true, showIf: { penType: '!none' }, help: 'Slå av for å bare få rådene, uten at tegningen endres.' },
      { key: 'penMinStrokeMm', label: 'Fjern strøk kortere enn (mm)', type: 'range', min: 0, max: 5, step: 0.05, default: 0.3, showIf: { penType: '!none', penTypeAffects: true } },
      { key: 'penPasses', label: 'Antall ganger hver linje tegnes', type: 'range', min: 1, max: 5, step: 1, default: 1, showIf: { penType: '!none', penTypeAffects: true }, help: 'To eller tre ganger gir mørkere blyant og sterkere akvarell.' },
      { key: 'penStrokeDirection', label: 'Retning på strøkene', type: 'select', options: ['any', 'down', 'right', 'down-right', 'up'], labels: { any: 'Valgfri (kortest vei)', down: 'Ovenfra og ned', right: 'Fra venstre mot høyre', 'down-right': 'Skrått ned mot høyre', up: 'Nedenfra og opp' }, default: 'any', showIf: { penType: '!none', penTypeAffects: true }, help: 'Pensel og dyppepenn bør trekkes mot deg. Med plotteren foran deg betyr det ofte ovenfra og ned.' },
      { key: 'penStartFlourishMm', label: 'Startsløyfe for kulepenn (mm, 0 = av)', type: 'range', min: 0, max: 3, step: 0.1, default: 0, showIf: { penType: 'ballpoint', penTypeAffects: true }, help: 'En bitte liten sirkel der streken starter, så blekket flyter før streken begynner.' },
      { type: 'heading', label: 'Dypping i vann og maling' },
      { key: 'dipEnabled', label: 'Dypp pennen i kar med maling eller blekk', type: 'checkbox', default: false, help: 'Plotteren kjører til karene ved start av hvert lag og hver gang strekklengden under er brukt opp. Karene står på arket, utenfor tegneområdet.' },
      { key: 'dipEveryMm', label: 'Dypp etter så mye strek (mm)', type: 'range', min: 10, max: 1000, step: 5, default: 120, showIf: { dipEnabled: true }, help: 'Dyppepenn: 40–80 mm. Pensel med akvarell: 100–250 mm. Prøv med et testark først.' },
      { key: 'dipSequence', label: 'Rekkefølge', type: 'select', options: ['paint', 'water-paint', 'rinse-on-layer'], labels: { paint: 'Bare maling eller blekk', 'water-paint': 'Vann, så maling hver gang', 'rinse-on-layer': 'Skyll i vann ved nytt lag, ellers maling' }, default: 'paint', showIf: { dipEnabled: true } },
      { key: 'dipWater', label: 'Eget vannkar', type: 'checkbox', default: false, showIf: { dipEnabled: true } },
      { key: 'dipPaintPerLayer', label: 'Eget malingskar for hvert lag (hver farge)', type: 'checkbox', default: true, showIf: { dipEnabled: true } },
      { key: 'dipMotion', label: 'Bevegelse i karet', type: 'select', options: ['dip', 'circle', 'zigzag'], labels: { dip: 'Bare ned og opp', circle: 'Rør i små sirkler', zigzag: 'Frem og tilbake' }, default: 'circle', showIf: { dipEnabled: true } },
      { key: 'dipRepeats', label: 'Antall runder i karet', type: 'range', min: 1, max: 6, step: 1, default: 2, showIf: { dipEnabled: true, dipMotion: '!dip' } },
      { key: 'dipWipe', label: 'Stryk av mot kanten etter maling', type: 'checkbox', default: true, showIf: { dipEnabled: true } },
      { key: 'dipWellPlacement', label: 'Hvor karene står', type: 'select', options: ['top', 'bottom', 'left', 'right', 'custom'], labels: { top: 'I margen øverst', bottom: 'I margen nederst', left: 'I margen til venstre', right: 'I margen til høyre', custom: 'Egen plassering' }, default: 'top', showIf: { dipEnabled: true }, help: 'Plasseringen kontrolleres: du får beskjed hvis karene ligger utenfor arket eller oppå tegningen.' },
      { key: 'dipWellXmm', label: 'Første kar: fra venstre kant (mm)', type: 'range', min: 0, max: 600, step: 1, default: 25, showIf: { dipEnabled: true, dipWellPlacement: 'custom' } },
      { key: 'dipWellYmm', label: 'Første kar: fra øvre kant (mm)', type: 'range', min: 0, max: 900, step: 1, default: 25, showIf: { dipEnabled: true, dipWellPlacement: 'custom' } },
      { key: 'dipWellRow', label: 'Karene står', type: 'select', options: ['horizontal', 'vertical'], labels: { horizontal: 'På rad bortover', vertical: 'Under hverandre' }, default: 'horizontal', showIf: { dipEnabled: true, dipWellPlacement: 'custom' } },
      { key: 'dipWellSizeMm', label: 'Karets diameter (mm)', type: 'range', min: 8, max: 80, step: 1, default: 30, showIf: { dipEnabled: true } },
      { key: 'dipWellGapMm', label: 'Avstand mellom karene (mm)', type: 'range', min: 0, max: 40, step: 1, default: 6, showIf: { dipEnabled: true } },
      { key: 'dipGuideLayer', label: 'Tegn plasseringen av karene på eget lag', type: 'checkbox', default: false, showIf: { dipEnabled: true }, help: 'Plott dette laget først med blyant, og sett karene på merkene.' },
    ],
  },
  {
    title: 'Penn, lag & forhåndsvisning',
    params: [
      { key: 'penWidthMm', label: 'Pennetykkelse (mm)', type: 'select', options: [0.1, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.8, 1.0, 1.5, 2, 3, 5], default: 0.4 },
      { key: 'layerCount', label: 'Antall lag', type: 'range', min: 1, max: 6, step: 1, default: 1 },
      { key: 'layerDistribution', advanced: true, label: 'Lagfordeling (hvilken penn tegner hva)', type: 'select', options: DISTRIBUTIONS, labels: DISTRIBUTION_LABELS, default: 'generator', showIf: (g) => g.layerCount > 1 },
      { key: 'monochromePreview', label: 'Vis alle lag i én farge', type: 'checkbox', default: false, previewOnly: true },
      { key: 'showMarginGuide', label: 'Vis marg-guide', type: 'checkbox', default: true },
      { key: 'showPenUpTravel', label: 'Vis luftbevegelser (pen-up)', type: 'checkbox', default: false },
      { key: 'showNodes', label: 'Vis noder (punktene linjene består av)', type: 'checkbox', default: false, previewOnly: true, help: 'Grønn = der pennen settes ned, rød = der den løftes, blå = punkter underveis. Vises bare på skjermen.' },
      { key: 'playbackProgress', label: 'Spill av plott (%)', type: 'range', min: 0, max: 100, step: 0.5, default: 100, previewOnly: true },
    ],
  },
  {
    title: 'Ramme & merker',
    params: [
      { key: 'showFrame', label: 'Vis ramme', type: 'checkbox', default: false },
      { key: 'frameStyle', label: 'Rammestil', type: 'select', options: FRAME_STYLES, labels: FRAME_STYLE_LABELS, default: 'single', showIf: { showFrame: true } },
      { key: 'frameTarget', label: 'Rammen ligger', type: 'select', options: ['motif', 'paper'], labels: { motif: 'Rundt tegneområdet (margen)', paper: 'Langs arkkanten' }, default: 'motif', showIf: { showFrame: true } },
      { key: 'frameOffsetMm', label: 'Avstand (mm): utover fra margen, eller inn fra arkkanten', type: 'range', min: 0, max: 40, step: 0.5, default: 3, showIf: { showFrame: true } },
      { key: 'frameLineCount', label: 'Antall linjer innover', type: 'range', min: 1, max: 6, step: 1, default: 1, showIf: { showFrame: true, frameStyle: ['single', 'rounded', 'chamfer', 'inner-round', 'deco', 'dashed', 'dotted', 'wavy', 'zigzag', 'scalloped', 'stamp', 'rope', 'corner-ticks', 'corner-brackets'] } },
      { key: 'frameDoubleGapMm', label: 'Avstand mellom linjene (mm)', type: 'range', min: 0.3, max: 12, step: 0.1, default: 1.5, showIf: (g) => g.showFrame && (g.frameStyle === 'double' || (g.frameLineCount > 1 && g.frameStyle !== 'band')) },
      { key: 'frameCornerMm', label: 'Hjørnestørrelse (mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 6, showIf: { showFrame: true, frameStyle: ['rounded', 'chamfer', 'inner-round', 'deco'] } },
      { key: 'frameDashMm', label: 'Strekens lengde / prikkens størrelse (mm)', type: 'range', min: 0.2, max: 20, step: 0.1, default: 3, showIf: { showFrame: true, frameStyle: ['dashed', 'dotted'] } },
      { key: 'frameDashGapMm', label: 'Mellomrom / avstand (mm)', type: 'range', min: 0.3, max: 20, step: 0.1, default: 2, showIf: { showFrame: true, frameStyle: ['dashed', 'dotted'] } },
      { key: 'frameWaveAmpMm', label: 'Utslag (mm)', type: 'range', min: 0.2, max: 10, step: 0.1, default: 1.5, showIf: { showFrame: true, frameStyle: ['wavy', 'zigzag', 'scalloped', 'stamp', 'rope'] } },
      { key: 'frameWaveLenMm', label: 'Bølgelengde / bue (mm)', type: 'range', min: 1, max: 40, step: 0.5, default: 8, showIf: { showFrame: true, frameStyle: ['wavy', 'zigzag', 'scalloped', 'stamp', 'rope'] } },
      { key: 'frameBandMm', label: 'Båndets bredde (mm)', type: 'range', min: 1, max: 30, step: 0.5, default: 4, showIf: { showFrame: true, frameStyle: 'band' } },
      { key: 'frameHatchMm', label: 'Skravering i båndet (mm)', type: 'range', min: 0.3, max: 6, step: 0.1, default: 1.2, showIf: { showFrame: true, frameStyle: 'band' } },
      { key: 'cornerTickMm', label: 'Lengde hjørnemerker (mm)', type: 'range', min: 3, max: 40, step: 0.5, default: 10, showIf: { showFrame: true, frameStyle: ['corner-ticks', 'corner-brackets'] } },
      { type: 'heading', label: 'Registreringsmerker', advanced: true },
      { key: 'registrationMarks', label: 'Registreringsmerker (på hvert lag)', type: 'checkbox', default: false },
      { key: 'regMarkStyle', label: 'Type', type: 'select', options: REG_STYLES, labels: REG_STYLE_LABELS, default: 'crosshair', showIf: { registrationMarks: true } },
      { key: 'regMarkPositions', advanced: true, label: 'Plassering', type: 'select', options: ['corners', 'corners-sides', 'diagonal'], labels: { corners: 'I de fire hjørnene', 'corners-sides': 'Hjørner og midt på sidene', diagonal: 'To diagonale hjørner' }, default: 'corners', showIf: { registrationMarks: true } },
      { key: 'regMarkPlace', advanced: true, label: 'Avstand fra kanten', type: 'select', options: ['margin', 'edge'], labels: { margin: 'Midt i margen', edge: 'Fast avstand fra arkkanten' }, default: 'margin', showIf: { registrationMarks: true } },
      { key: 'regMarkEdgeMm', advanced: true, label: 'Avstand fra arkkanten (mm)', type: 'range', min: 2, max: 40, step: 0.5, default: 8, showIf: { registrationMarks: true, regMarkPlace: 'edge' } },
      { key: 'regMarkSizeMm', label: 'Størrelse (mm)', type: 'range', min: 3, max: 20, step: 0.5, default: 6, showIf: { registrationMarks: true } },
      { key: 'frameLayer', advanced: true, label: 'Rammens lag', type: 'select', options: ['own', 'first'], labels: { own: 'Eget lag (egen penn)', first: 'Samme som lag 1' }, default: 'own', showIf: (g) => g.showFrame || g.registrationMarks },
    ],
  },
  {
    title: 'Signatur',
    params: [
      { key: 'showSignature', label: 'Skriv signatur i margen', type: 'checkbox', default: false },
      { key: 'signatureText', label: 'Tekst ({dato}, {år} og {seed} fylles inn)', type: 'text', default: 'Urtica {år}', showIf: { showSignature: true } },
      { key: 'includeSeedInSignature', label: 'Ta med seed-nummeret', type: 'checkbox', default: false, showIf: { showSignature: true } },
      { key: 'signatureFont', label: 'Skrift', type: 'select', options: FONT_STYLES, labels: FONT_STYLE_LABELS, default: 'script', showIf: { showSignature: true } },
      { key: 'signatureSizeMm', label: 'Størrelse (mm)', type: 'range', min: 2, max: 12, step: 0.5, default: 4, showIf: { showSignature: true } },
      { key: 'signaturePosition', label: 'Plassering', type: 'select', options: ['bottomRight', 'bottomCenter', 'bottomLeft'], labels: { bottomRight: 'Nederst til høyre', bottomCenter: 'Nederst i midten', bottomLeft: 'Nederst til venstre' }, default: 'bottomRight', showIf: { showSignature: true } },
      { key: 'signatureGapMm', label: 'Avstand under motivet (mm)', type: 'range', min: 0, max: 30, step: 0.5, default: 4, showIf: { showSignature: true } },
      { key: 'signatureLayer', advanced: true, label: 'Signaturens lag', type: 'select', options: ['first', 'own'], labels: { first: 'Samme som lag 1', own: 'Eget lag (egen penn)' }, default: 'first', showIf: { showSignature: true } },
    ],
  },
  {
    title: 'Flere kopier på arket',
    params: [
      { key: 'multiUpCols', label: 'Kolonner', type: 'range', min: 1, max: 8, step: 1, default: 1 },
      { key: 'multiUpRows', label: 'Rader', type: 'range', min: 1, max: 8, step: 1, default: 1 },
      { key: 'multiUpGapMm', label: 'Mellomrom (mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 6, showIf: (g) => g.multiUpCols > 1 || g.multiUpRows > 1 },
      { key: 'multiUpVariants', label: 'Ny variant i hver kopi (ny seed)', type: 'checkbox', default: false, showIf: (g) => g.multiUpCols > 1 || g.multiUpRows > 1 },
      { key: 'cutMarks', label: 'Skjæremerker (eget lag)', type: 'checkbox', default: true, showIf: (g) => g.multiUpCols > 1 || g.multiUpRows > 1 },
    ],
  },
  {
    title: 'Plotter-optimalisering',
    params: [
      { key: 'enableClipping', advanced: true, label: 'Klipp mot marg', type: 'checkbox', default: true },
      { key: 'enableDeduplication', advanced: true, label: 'Fjern duplikater', type: 'checkbox', default: true },
      { key: 'dedupeToleranceMm', advanced: true, label: 'Duplikat-toleranse (mm)', type: 'range', min: 0.01, max: 0.5, step: 0.01, default: 0.05, showIf: { enableDeduplication: true } },
      { key: 'enableLineJoining', label: 'Slå sammen linjer', type: 'checkbox', default: true },
      { key: 'joinToleranceMm', advanced: true, label: 'Sammenslåing-toleranse (mm)', type: 'range', min: 0.05, max: 1.0, step: 0.01, default: 0.15, showIf: { enableLineJoining: true } },
      { key: 'penLiftMode', label: 'Linjer som henger sammen', type: 'select', options: ['ends', 'network', 'network-cross'], labels: { ends: 'Slå sammen der endene møtes', network: 'Tegn i ett strøk gjennom knutepunkter (også T-kryss)', 'network-cross': 'Tegn i ett strøk, også gjennom kryss' }, default: 'ends', showIf: { enableLineJoining: true },
        helpByValue: { ends: 'Linjer som slutter der en annen begynner, tegnes uten løft. Rask og trygg.', network: 'Linjer som berører hverandre blir et nett, og pennen følger linjene gjennom møtepunktene. Gir mye færre løft i mønstre som rutenett, Truchet, labyrinter og trær.', 'network-cross': 'Som over, men pennen kan også svinge der linjer krysser. Færrest løft. Kan ta litt lenger tid å beregne.' } },
      { key: 'enablePathSorting', label: 'Sorter rekkefølgen (kortest vei mellom linjene)', type: 'checkbox', default: true, help: 'Skjer automatisk. Plotteren tar nærmeste linje hver gang, så pennen flyttes kortest mulig i luften.' },
      { key: 'sortQuality', label: 'Sortering', type: 'select', options: ['nearest', 'better'], labels: { nearest: 'Rask (nærmeste nabo)', better: 'Grundigere (2-opt, kortere luftvei)' }, default: 'nearest', showIf: { enablePathSorting: true } },
      { key: 'allowReverse', label: 'Pennen kan tegne linjer baklengs', type: 'checkbox', default: true, help: 'Slå av for pensel, dyppepenn og skrå penner der retningen på strøket betyr noe.' },
      { key: 'penDownGapMm', label: 'Hopp over små mellomrom uten løft (mm, 0 = av)', type: 'range', min: 0, max: 5, step: 0.05, default: 0, help: 'Korte hopp tegnes som en liten strek i stedet for et løft. Sparer tid i tette mønstre, men streken synes.' },
      { key: 'plotSpeedMmPerSec', label: 'Plottehastighet (mm/s)', type: 'range', min: 10, max: 150, step: 1, default: 50, help: 'Brukes til å anslå tiden. Selve hastigheten stilles i Inkscape (iDraw-utvidelsen).' },
    ],
  },
];

// Filnavn for alle nedlastinger (SVG, PNG, PDF, andre formater)
GLOBAL_SECTIONS.push({
  title: 'Filnavn',
  params: [
    { key: 'fileNameTemplate', label: 'Mal for filnavn', type: 'text', singleLine: true, default: DEFAULT_FILENAME_TEMPLATE, previewOnly: true },
    { key: 'exportMetadata', advanced: true, label: 'Lagre innstillingene inne i SVG-filen (kan inneholde steder og tekst du har skrevet)', type: 'checkbox', default: true, previewOnly: true },
  ],
});

// Andre eksportformater. Påvirker bare filen som lastes ned, ikke tegningen.
export const EXPORT_SECTION = {
  title: 'Eksport til andre formater',
  advanced: true,
  params: [
    { key: 'exportFormat', label: 'Format', type: 'select', options: ['svg-layers', 'gcode', 'hpgl', 'dxf'], labels: { 'svg-layers': 'Én SVG per lag (zip)', gcode: 'G-code (GRBL-plottere)', hpgl: 'HPGL (.plt, eldre plottere)', dxf: 'DXF (CAD, laser, skjæreplotter)' }, default: 'svg-layers', previewOnly: true },
    { type: 'heading', label: 'G-code', showIf: { exportFormat: 'gcode' } },
    { key: 'gcodePenMode', label: 'Pennløft', type: 'select', options: ['servo', 'z', 'spindle'], labels: { servo: 'Servo: M3 S0 / M3 S90', z: 'Z-akse: G0 Z5 / G1 Z0', spindle: 'Av/på: M5 / M3' }, default: 'servo', previewOnly: true, showIf: { exportFormat: 'gcode' } },
    { key: 'gcodePenDownS', label: 'Servo: S-verdi for penn nede', type: 'range', min: 0, max: 1000, step: 1, default: 90, previewOnly: true, showIf: { exportFormat: 'gcode', gcodePenMode: 'servo' } },
    { key: 'gcodePenUpS', label: 'Servo: S-verdi for penn oppe', type: 'range', min: 0, max: 1000, step: 1, default: 0, previewOnly: true, showIf: { exportFormat: 'gcode', gcodePenMode: 'servo' } },
    { key: 'gcodePenDelayMs', label: 'Pause etter pennløft (ms)', type: 'range', min: 0, max: 1000, step: 10, default: 150, previewOnly: true, showIf: { exportFormat: 'gcode' } },
    { key: 'gcodeDrawFeed', label: 'Tegnehastighet (mm/min)', type: 'range', min: 100, max: 20000, step: 50, default: 3000, previewOnly: true, showIf: { exportFormat: 'gcode' } },
    { key: 'gcodeTravelFeed', label: 'Flyttehastighet (mm/min)', type: 'range', min: 100, max: 30000, step: 50, default: 6000, previewOnly: true, showIf: { exportFormat: 'gcode' } },
    { key: 'gcodeFlipY', label: 'Origo nede til venstre (vanlig for GRBL)', type: 'checkbox', default: true, previewOnly: true, showIf: { exportFormat: 'gcode' } },
    { key: 'gcodeLayers', label: 'Flere lag', type: 'select', options: ['pause', 'files'], labels: { pause: 'Én fil, pause (M0) for pennbytte', files: 'Én fil per lag (zip)' }, default: 'pause', previewOnly: true, showIf: { exportFormat: 'gcode' } },
  ],
};
GLOBAL_SECTIONS.push(EXPORT_SECTION);

export const GLOBAL_PARAMS = GLOBAL_SECTIONS.flatMap((s) => s.params);
widen(GLOBAL_PARAMS, WIDER_RANGES.globals);

/** Innstillinger som bare påvirker visningen, ikke geometrien. */
export const PREVIEW_ONLY_KEYS = new Set([
  'penWidthMm',
  'paperBackground',
  'showMarginGuide',
  'showPenUpTravel',
  'showNodes',
  'playbackProgress',
  'showImageUnderlay',
  'monochromePreview',
  ...EXPORT_SECTION.params.filter((d) => d.key).map((d) => d.key),
]);

export function defaultGlobals() {
  const out = {};
  for (const def of GLOBAL_PARAMS) out[def.key] = def.default;
  for (const def of IMAGE_SECTION.params) out[def.key] = def.default;
  for (const def of MAP_SECTION.params) if (def.key) out[def.key] = def.default;
  out.seed = 48291;
  return out;
}
