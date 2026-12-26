// generators/wood.js
// Treverk og årringer (avdelingen «Naturmønstre»): endeved med årringer fra marg til bark, eller en planke
// skåret på langs med katedralmønster (core/plank.js).
//
// Stammen bygges innenfra og ut: hvert år legger til en bredde som alltid er større enn null i alle
// retninger, så ringene aldri krysser hverandre. Bredden følger alder, vær (klima), skjev vekst og
// flikete vekst. Treslagene er sett med innstillinger, ikke egne algoritmer.
//
// Fakta om treslagene (kildene står i credits.js): furu og eik har synlig mørk kjerneved, gran og bjørk
// har ikke; gran har jevn overgang til sommerved; eik er ringporet med brede margstråler; bjørk er
// spredtporet med lite synlige årringer; einer vokser ofte skjevt og svært sakte.

import * as woodPhoto from './woodPhoto.js';
import { onlyWhen, photoPart } from '../core/photoPart.js';
import { createNoise } from '../core/noise.js';
import { createRng } from '../core/prng.js';
import { dream, ease } from '../core/woodFiction.js';
import { simplify, length, resample } from '../core/polyline.js';
import { fillRings, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';
import { plank } from '../core/plank.js';
import { ribbon, lens, apart, cutAway, outlines, woodLabel } from '../core/woodDetails.js';

const TAU = Math.PI * 2;

// Det som skiller treslagene. Porer, margstråler, kjerneved og margflekker følger kildene i credits.js.
// Tallene for form, bredde og antall er skjønn, valgt for at tegningen skal ligne.
const PLAIN = { age: 40, climate: 0.35, aging: 0.3, eccentric: 0.1, waviness: 0.3, lobes: 0.08, latewoodLines: 0, latewoodShare: 0.3, latewoodWave: 0, heartwood: false, heartPct: 50, rays: 0, wideRays: 0, pores: false, darkFlecks: 0, burl: 0, bark: 'smooth', barkThicknessMm: 3, archLength: 0.18, crook: 0.2, knots: 2, knotMm: 13, mirrors: 0, mirrorMm: 10, flame: 0 };
const tree = (o) => ({ ...PLAIN, ...o });
const BIRCH = { age: 32, eccentric: 0.18, waviness: 0.5, lobes: 0.1, darkFlecks: 8, barkThicknessMm: 2, archLength: 0.15, crook: 0.3, knots: 1, knotMm: 12 };
const PRESETS = {
  pine: tree({ age: 48, climate: 0.45, aging: 0.45, eccentric: 0.12, waviness: 0.22, latewoodLines: 2, heartwood: true, heartPct: 52, bark: 'plates', barkThicknessMm: 7, archLength: 0.15, crook: 0.12, knots: 3, knotMm: 20 }),
  spruce: tree({ age: 62, climate: 0.3, aging: 0.35, eccentric: 0.06, waviness: 0.12, lobes: 0.05, latewoodLines: 2, latewoodShare: 0.65, bark: 'cracked', archLength: 0.25, crook: 0.08, knots: 6, knotMm: 10 }),
  oak: tree({ age: 44, climate: 0.4, aging: 0.25, eccentric: 0.15, waviness: 0.38, lobes: 0.14, latewoodLines: 1, latewoodShare: 0.5, heartwood: true, heartPct: 72, rays: 90, pores: true, bark: 'cracked', barkThicknessMm: 6, archLength: 0.2, knots: 1, knotMm: 18, mirrors: 60, mirrorMm: 22 }),
  birch: tree(BIRCH),
  juniper: tree({ age: 72, climate: 0.6, aging: 0.1, eccentric: 0.4, waviness: 0.6, lobes: 0.4, heartwood: true, heartPct: 60, barkThicknessMm: 1.5, archLength: 0.1, crook: 0.5, knots: 5, knotMm: 13 }),
  ash: tree({ age: 36, climate: 0.5, aging: 0.2, waviness: 0.2, latewoodLines: 1, latewoodShare: 0.6, pores: true, bark: 'cracked', barkThicknessMm: 5, archLength: 0.22, crook: 0.12, knots: 0 }),
  beech: tree({ age: 46, climate: 0.25, waviness: 0.26, rays: 170, mirrors: 130, mirrorMm: 6, barkThicknessMm: 2, knots: 1 }),
  elm: tree({ age: 40, climate: 0.4, waviness: 0.42, lobes: 0.16, latewoodLines: 2, latewoodShare: 0.6, latewoodWave: 0.6, heartwood: true, heartPct: 80, pores: true, bark: 'cracked', barkThicknessMm: 6, crook: 0.4, mirrors: 30, mirrorMm: 8 }),
  alder: tree({ age: 34, waviness: 0.45, lobes: 0.12, wideRays: 6, darkFlecks: 45, bark: 'cracked', knots: 2 }),
  maple: tree({ age: 42, climate: 0.25, waviness: 0.18, rays: 110, mirrors: 70, mirrorMm: 5, bark: 'cracked', knots: 1 }),
  lime: tree({ age: 38, climate: 0.15, aging: 0.2, waviness: 0.14, lobes: 0.05, bark: 'cracked', barkThicknessMm: 5, archLength: 0.3, crook: 0.1, knots: 0 }),
  aspen: tree({ age: 24, climate: 0.35, aging: 0.35, waviness: 0.3, lobes: 0.06, barkThicknessMm: 4, archLength: 0.2, knots: 2, knotMm: 16 }),
  rowan: tree({ age: 52, climate: 0.45, waviness: 0.45, lobes: 0.14, eccentric: 0.2, heartwood: true, heartPct: 58, barkThicknessMm: 2, crook: 0.3, knots: 3, knotMm: 9 }),
  willow: tree({ age: 26, climate: 0.5, waviness: 0.55, lobes: 0.24, eccentric: 0.28, darkFlecks: 14, bark: 'cracked', barkThicknessMm: 5, crook: 0.5, knots: 3 }),
  yew: tree({ age: 85, climate: 0.5, aging: 0.1, waviness: 0.55, lobes: 0.42, eccentric: 0.3, latewoodLines: 1, heartwood: true, heartPct: 86, barkThicknessMm: 2, archLength: 0.12, crook: 0.45, knots: 5, knotMm: 9 }),
  cherry: tree({ age: 38, climate: 0.4, waviness: 0.3, latewoodLines: 1, latewoodShare: 0.6, heartwood: true, heartPct: 74, rays: 70, pores: true, barkThicknessMm: 3, crook: 0.22, knots: 1, mirrors: 60, mirrorMm: 6 }),
  hazel: tree({ age: 28, climate: 0.4, waviness: 0.55, lobes: 0.3, eccentric: 0.2, wideRays: 9, barkThicknessMm: 1.5, crook: 0.45, knots: 2, knotMm: 8 }),
  curlyBirch: tree({ ...BIRCH, waviness: 0.6, darkFlecks: 130, burl: 0.8 }),
  flameBirch: tree({ ...BIRCH, waviness: 0.35, flame: 0.75, knots: 0 }),
};
// Latinske navn brukes også i etiketten
const LATIN = { pine: 'Pinus sylvestris', spruce: 'Picea abies', oak: 'Quercus robur', birch: 'Betula', juniper: 'Juniperus communis', ash: 'Fraxinus excelsior', beech: 'Fagus sylvatica', elm: 'Ulmus glabra', alder: 'Alnus', maple: 'Acer platanoides', lime: 'Tilia cordata', aspen: 'Populus tremula', rowan: 'Sorbus aucuparia', willow: 'Salix caprea', yew: 'Taxus baccata', cherry: 'Prunus avium', hazel: 'Corylus avellana', curlyBirch: 'Betula', flameBirch: 'Betula' };
const PRESET_LABELS = {
  pine: 'Furu (Pinus sylvestris)',
  spruce: 'Gran (Picea abies)',
  oak: 'Eik (Quercus robur)',
  birch: 'Bjørk (Betula)',
  juniper: 'Einer (Juniperus communis)',
  ash: 'Ask (Fraxinus excelsior)',
  beech: 'Bøk (Fagus sylvatica)',
  elm: 'Alm (Ulmus glabra)',
  alder: 'Svartor og gråor (Alnus)',
  maple: 'Spisslønn (Acer platanoides)',
  lime: 'Lind (Tilia cordata)',
  aspen: 'Osp (Populus tremula)',
  rowan: 'Rogn (Sorbus aucuparia)',
  willow: 'Selje (Salix caprea)',
  yew: 'Barlind (Taxus baccata)',
  cherry: 'Fuglekirsebær (Prunus avium)',
  hazel: 'Hassel (Corylus avellana)',
  curlyBirch: 'Masurbjørk (Betula)',
  flameBirch: 'Flammebjørk (Betula)',
};
const RINGS = { nb: 'årringer', da: 'årringe', en: 'growth rings', sv: 'årsringar', de: 'Jahresringe' };

const detailed = (p) => Number(p.detail) >= 3;
const endGrain = (p) => p.cut !== 'plank' && p.cut !== 'quarter';
const lengthwise = (p) => !endGrain(p);
const isPlank = (p) => p.cut === 'plank';
const isQuarter = (p) => p.cut === 'quarter';
const creative = (p) => p.interpretation === 'creative';

const fromPhoto = (p) => p.source === 'photo';
const PHOTO = photoPart(woodPhoto.meta, 'photo', fromPhoto);

export const meta = {
  id: 'wood',
  name: 'Treverk og årringer',
  category: 'Naturmønstre',
  presets: PRESETS,
  usesImage: fromPhoto,
  seedless: fromPhoto,
  wholeSheet: (p) => fromPhoto(p) && woodPhoto.meta.wholeSheet(PHOTO.back(p)),
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Furustokk', params: {} },
    { name: 'Eikeskive med margstråler', params: { species: 'oak', detail: '3' } },
    { name: 'Furuplanke', params: { cut: 'plank' } },
    { name: 'Masurbjørk', params: { species: 'curlyBirch' } },
    { name: 'Årringer med mønster', params: { detail: '1', interpretation: 'creative', fillArea: 'bands', woodFill: 'cross', woodFillSpacingMm: 1.6 } },
    { name: 'Eget foto av endeved', params: { source: 'photo' } },
    { name: 'Eget foto av en planke', params: { source: 'photo', photoCut: 'plank' } },
  ],
  params: [
    { key: 'source', label: 'Årringene kommer fra', type: 'select', options: ['species', 'photo'], labels: { species: 'Regnes ut etter treslag', photo: 'Leses fra et foto' }, default: 'species', noRandom: true },
    ...[
    { key: 'species', label: 'Treslag', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'pine', preset: true },
    { key: 'cut', label: 'Snitt', type: 'select', options: ['end', 'plank', 'quarter'], labels: { end: 'Endeved (tvers over stammen)', plank: 'Planke (langs stammen, med katedralmønster)', quarter: 'Stående årringer (skåret gjennom margen)' }, default: 'end', noRandom: true, help: 'En vanlig planke er skåret et stykke fra margen. Da blir årringene til buer. Skåret gjennom margen blir de nesten rette linjer.' },
    { key: 'detail', label: 'Detaljgrad', type: 'select', options: ['1', '2', '3', '4'], labels: { 1: 'Nivå 1: grafisk, få og myke ringer', 2: 'Nivå 2: klassisk, alle årringene', 3: 'Nivå 3: botanisk, med sommerved, margstråler og porer', 4: 'Nivå 4: mikro, med fibrer og tett sommerved' }, default: '2', noRandom: true, help: 'Nivå 1 passer til tykk tusj, pensel og kutting. Nivå 3 passer til en tynn penn. Nivå 4 passer til den tynneste pennen og store ark, og gir svært mange streker.' },
    { key: 'interpretation', label: 'Uttrykk', type: 'select', options: ['natural', 'creative'], labels: { natural: 'Naturlig: bare linjene i veden', creative: 'Kreativt: fyll valgte deler med mønster' }, default: 'natural', noRandom: true, help: 'Med «Kreativt» fylles den delen du velger. Resten av valgene for fyllet står i «Fyll og skravering».' },
    { key: 'view', label: 'Utsnitt', type: 'select', options: ['whole', 'cover', 'corner'], labels: { whole: 'Hele stammen', cover: 'Fyll hele arket (barken havner utenfor)', corner: 'Margen i et hjørne av arket' }, default: 'whole', noRandom: true, showIf: endGrain },
    { key: 'grainDir', label: 'Retning på fibrene', type: 'select', options: ['up', 'across'], labels: { up: 'Stående', across: 'Liggende' }, default: 'up', noRandom: true, showIf: lengthwise },

    { type: 'heading', label: 'Fra virkelighet til fantasi' },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, noRandom: true, help: '0 gir ekte ved. Høyere verdi flytter linjene mer. De krysser aldri hverandre.' },
    { key: 'fantasyForm', label: 'Fantasien viser seg som', type: 'select', options: ['dream', 'swirl'], labels: { dream: 'Bølger, som i en drøm', swirl: 'En virvel midt på arket' }, default: 'dream', noRandom: true, showIf: (p) => p.fantasy > 0 },
    { key: 'fantasyVariation', label: 'Variant av fantasien', type: 'range', min: 1, max: 99, step: 1, default: 1, noRandom: true, showIf: (p) => p.fantasy > 0 },

    { type: 'heading', label: 'Treets liv' },
    { key: 'age', label: 'Alder (antall årringer)', type: 'range', min: 5, max: 200, step: 1, default: PRESETS.pine.age },
    { key: 'climate', label: 'Gode og dårlige år (variasjon i bredden)', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.climate, help: 'Høy verdi gir noen svært smale og noen brede årringer, slik tørre og kalde somre gjør.' },
    { key: 'aging', label: 'Smalere ringer med alderen', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.aging },

    { type: 'heading', label: 'Planken', showIf: lengthwise },
    { key: 'archLength', label: 'Lengde på buene', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.archLength, showIf: isPlank, help: 'Høy verdi gir få og lange buer, som i en rett stamme. Lav verdi gir mange korte.' },
    { key: 'pithDist', label: 'Avstand fra margen', type: 'range', min: 0, max: 1, step: 0.01, default: 0.25, showIf: isPlank, help: 'Nær margen blir buene spisse. Lenger ute blir de brede og runde.' },
    { key: 'sideways', label: 'Buene til siden', type: 'range', min: -1, max: 1, step: 0.01, default: 0, showIf: isPlank },
    { key: 'crook', label: 'Kroket stamme', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.crook, showIf: lengthwise, help: 'En kroket stamme gir øyer og buer som snur.' },
    { key: 'knots', label: 'Kvister (antall)', type: 'range', min: 0, max: 20, step: 1, default: PRESETS.pine.knots, showIf: isPlank, help: 'Årringene bøyer seg rundt hver kvist.' },
    { key: 'knotMm', label: 'Størrelse på kvistene (mm)', type: 'range', min: 3, max: 50, step: 0.5, default: PRESETS.pine.knotMm, showIf: (p) => isPlank(p) && p.knots > 0 },
    { key: 'plankEdge', label: 'Tegn kanten av planken', type: 'checkbox', default: true, showIf: lengthwise },
    { key: 'mirrors', label: 'Speil (antall)', type: 'range', min: 0, max: 250, step: 1, default: PRESETS.pine.mirrors, showIf: isQuarter, help: 'Speil er margstråler som ligger flatt i snittet. De er store i eik og små og mange i bøk.' },
    { key: 'mirrorMm', label: 'Lengde på speilene (mm)', type: 'range', min: 2, max: 60, step: 0.5, default: PRESETS.pine.mirrorMm, showIf: (p) => isQuarter(p) && p.mirrors > 0 },
    { key: 'flame', label: 'Flammeved (bølgete fibrer)', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.flame, showIf: lengthwise, help: 'Fibrene går i bølger, som i flammebjørk.' },

    { type: 'heading', label: 'Formen på stammen' },
    { key: 'eccentric', label: 'Skjev vekst (margen utenfor midten)', type: 'range', min: 0, max: 0.8, step: 0.01, default: PRESETS.pine.eccentric, showIf: endGrain, help: 'Trær i bratt terreng eller mye vind vokser mer på den ene siden.' },
    { key: 'eccentricDeg', label: 'Retning for skjev vekst (°)', type: 'range', min: 0, max: 360, step: 1, default: 90, showIf: (p) => endGrain(p) && p.eccentric > 0 },
    { key: 'waviness', label: 'Bølger i ringene', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.waviness },
    { key: 'lobes', label: 'Flikete stamme', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.lobes, showIf: endGrain },

    { type: 'heading', label: 'Detaljer i veden' },
    { key: 'latewoodLines', label: 'Ekstra linjer i sommerveden', type: 'range', min: 0, max: 5, step: 1, default: PRESETS.pine.latewoodLines, showIf: detailed },
    { key: 'latewoodShare', label: 'Sommervedens andel av årringen', type: 'range', min: 0.1, max: 0.9, step: 0.01, default: PRESETS.pine.latewoodShare, showIf: (p) => detailed(p) && p.latewoodLines > 0, help: 'Lav verdi gir en brå overgang, som i furu. Høy verdi gir en jevn overgang, som i gran.' },
    { key: 'latewoodWave', label: 'Bølger i sommerveden', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.latewoodWave, showIf: (p) => detailed(p) && endGrain(p) && p.latewoodLines > 0, help: 'Bølgete bånd, som i alm.' },
    { key: 'heartwood', label: 'Vis kjerneveden', type: 'checkbox', default: PRESETS.pine.heartwood, help: 'Kjerneveden er den eldste, innerste delen. Hos furu og eik er den tydelig mørkere. Den får sitt eget lag.' },
    { key: 'heartPct', label: 'Kjernevedens andel av årringene (%)', type: 'range', min: 10, max: 90, step: 1, default: PRESETS.pine.heartPct, showIf: (p) => p.heartwood || (creative(p) && ['heart', 'sap'].includes(p.fillArea)) },
    { key: 'rays', label: 'Margstråler (antall)', type: 'range', min: 0, max: 300, step: 1, default: PRESETS.pine.rays, showIf: detailed, help: 'Tynne linjer fra margen og utover. De er tydelige i eik. I en planke ses de som korte streker.' },
    { key: 'pores', label: 'Porer i vårveden', type: 'checkbox', default: PRESETS.pine.pores, showIf: detailed, help: 'Små streker langs innsiden av hver årring, som i eik. Gir mange penneløft.' },
    { key: 'poreSpacingMm', label: 'Avstand mellom porene (mm)', type: 'range', min: 1.5, max: 12, step: 0.1, default: 4, showIf: (p) => detailed(p) && p.pores },

    { key: 'wideRays', label: 'Brede margstråler (antall)', type: 'range', min: 0, max: 40, step: 1, default: PRESETS.pine.wideRays, showIf: (p) => detailed(p) && endGrain(p), help: 'Mange smale stråler som ligger samlet og ser ut som én bred, som i or og hassel.' },
    { key: 'darkFlecks', label: 'Mørke flekker (antall)', type: 'range', min: 0, max: 300, step: 1, default: PRESETS.pine.darkFlecks, showIf: (p) => p.detail !== '1', help: 'Margflekker, som er vanlige i bjørk og or. Masurbjørk har svært mange.' },
    { key: 'burl', label: 'Masur (urolig ved)', type: 'range', min: 0, max: 1, step: 0.01, default: PRESETS.pine.burl },

    { type: 'heading', label: 'Tørkesprekker' },
    { key: 'cracks', label: 'Sprekker (antall)', type: 'range', min: 0, max: 12, step: 1, default: 0, noRandom: true, help: 'Årringene brytes ved sprekken.' },
    { key: 'crackFrom', label: 'Sprekkene starter', type: 'select', options: ['bark', 'pith'], labels: { bark: 'Ytterst, ved barken', pith: 'Innerst, ved margen' }, default: 'bark', showIf: (p) => endGrain(p) && p.cracks > 0 },
    { key: 'crackMm', label: 'Bredde på sprekkene (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 4, showIf: (p) => p.cracks > 0 },
    { key: 'crackPct', label: 'Lengde på sprekkene (%)', type: 'range', min: 10, max: 100, step: 1, default: 60, showIf: (p) => p.cracks > 0 },

    { type: 'heading', label: 'Bark', showIf: endGrain },
    { key: 'bark', label: 'Bark', type: 'select', options: ['none', 'smooth', 'cracked', 'plates'], labels: { none: 'Ingen', smooth: 'Glatt', cracked: 'Oppsprukket', plates: 'Grove plater' }, default: PRESETS.pine.bark, showIf: endGrain },
    { key: 'barkThicknessMm', label: 'Barkens tykkelse (mm)', type: 'range', min: 0.5, max: 25, step: 0.1, default: PRESETS.pine.barkThicknessMm, showIf: (p) => endGrain(p) && p.bark !== 'none' },

    { type: 'heading', label: 'Fyll' },
    { key: 'fillArea', label: 'Hva fylles', type: 'select', options: ['heart', 'sap', 'bands', 'all'], labels: { heart: 'Kjerneveden', sap: 'Yteveden (utenfor kjerneveden)', bands: 'Hver tredje årring', all: 'Alt' }, default: 'heart', showIf: creative },
    { key: 'woodFill', label: 'Mønster i fyllet', type: 'select', options: FILL_PATTERNS, labels: FILL_LABELS, default: 'parallel', showIf: creative },
    { key: 'woodFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.4, max: 10, step: 0.1, default: 1.5, showIf: creative },
    { key: 'woodFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: creative },

    { type: 'heading', label: 'Linjene' },
    { key: 'minGapMm', label: 'Minste avstand mellom linjene (mm)', type: 'range', min: 0.2, max: 3, step: 0.05, default: 0.5, noRandom: true, help: 'Der ringene ligger tettere enn dette, stopper noen av linjene, så blekket ikke flyter sammen. Omtrent bredden på pennestreken eller litt mer.' },
    { key: 'smoothDeg', label: 'Glatte ringer (°)', type: 'range', min: 0, max: 40, step: 1, default: 0, showIf: endGrain },
    { key: 'partLayers', label: 'Egne lag for kjerneved, margstråler, bark, kvister og fyll', type: 'checkbox', default: true, noRandom: true, help: 'Av: alt tegnes med samme penn, i ett lag.' },
    { key: 'label', label: 'Etikett med latinsk navn og antall årringer', type: 'checkbox', default: false, noRandom: true, help: 'Skrives med én strek per bokstav nederst på arket, i et eget lag.' },
    { key: 'labelMm', label: 'Høyde på etiketten (mm)', type: 'range', min: 2, max: 15, step: 0.5, default: 3.5, noRandom: true, showIf: { label: true } },
    ].map((d) => onlyWhen(d, (p) => !fromPhoto(p))),
    ...PHOTO.params,
  ],
};

/** Glidende gjennomsnitt rundt sirkelen (radius i antall punkter), tre ganger for en myk kurve. */
function smoothRing(r, half) {
  const M = r.length;
  if (half < 1) return r;
  let src = r;
  for (let pass = 0; pass < 3; pass++) {
    const out = new Float64Array(M);
    let s = 0;
    for (let j = -half; j <= half; j++) s += src[(j + M * 2) % M];
    for (let j = 0; j < M; j++) {
      out[j] = s / (2 * half + 1);
      s += src[(j + half + 1) % M] - src[(j - half + M) % M];
    }
    src = out;
  }
  return src;
}

/** Hvor mye bredere eller smalere årringen blir i år i, ut fra været og alderen. */
const ringWidth = (p, weather, i, age) => Math.exp(p.climate * 0.75 * Math.max(-2.2, Math.min(2.2, weather)) - p.aging * 1.8 * (i / age));
const heartRing = (p, age) => Math.max(1, Math.min(age - 1, Math.round((age * p.heartPct) / 100)));
const ringStep = (level, age) => (level === 1 ? Math.max(1, Math.round(age / 14)) : 1);

/** Tegner fyllet i hvert område (lukkede ringer) og legger det i `to`. */
function fillAreas(ctx, own, areas, to) {
  const { params: p, noise } = ctx, fr = ctx.rng.fork(24), part = p.partLayers !== false;
  for (const area of areas)
    own.fill({
      to, layer: part ? 4 : 0, name: part ? 'Fyll' : 'Årringer', color: part ? '#c9822b' : undefined, rings: area, pattern: p.woodFill, spacing: p.woodFillSpacingMm, angle: (p.woodFillAngleDeg * Math.PI) / 180,
      draw: () => fillRings(area, { pattern: p.woodFill, spacingMm: p.woodFillSpacingMm, angleDeg: p.woodFillAngleDeg, waveAmpMm: p.woodFillSpacingMm * 0.45, waveLenMm: p.woodFillSpacingMm * 4, dotSizeMm: p.woodFill === 'circles' ? p.woodFillSpacingMm * 0.6 : Math.min(0.5, p.woodFillSpacingMm * 0.35), tileMm: p.woodFillSpacingMm * 5 }, fr, noise),
    });
}

const WITH_CRACKS = { Bark: 'Bark og sprekker', Kvister: 'Kvister og sprekker' };

/** Lagene, i rekkefølgen lysest penn sist; `edge` er barken eller kvistene. */
function layersOf(p, own, { edgeName, holes = [], ...lines }) {
  // Sprekker, speil og flekker: linjene stopper ved kanten, og omrisset tegnes etterpå
  const shortest = Math.max(1, p.minGapMm * 3);
  const main = cutAway(lines.main, holes, shortest), heart = cutAway(lines.heart, holes, shortest), fills = cutAway(lines.fills, holes);
  const fine = [...cutAway(lines.fine, holes), ...outlines(holes, 'fine')], edge = [...cutAway(lines.edge, holes, shortest), ...outlines(holes, 'edge')];
  if (p.partLayers === false) return [{ layerIndex: 0, name: 'Årringer', polylines: [...main, ...heart, ...fine, ...edge, ...fills] }, ...own.guides];
  return [
    { layerIndex: 0, name: 'Årringer', polylines: main },
    { layerIndex: 1, name: 'Kjerneved', color: '#9c4a1a', polylines: heart },
    { layerIndex: 2, name: 'Margstråler og porer', color: '#1f6f8b', polylines: fine },
    { layerIndex: 3, name: p.cracks > 0 ? WITH_CRACKS[edgeName] : edgeName, color: '#5b4636', polylines: edge },
    { layerIndex: 4, name: 'Fyll', color: '#c9822b', polylines: fills },
  ].filter((l) => l.polylines.length).concat(own.guides);
}

/** Planke: de samme årene som i endeveden, men sett på langs. */
function drawPlank(ctx, level, age) {
  const { params: p, rng } = ctx;
  let weather = 0;
  const widths = Array.from({ length: age }, (_, i) => ringWidth(p, (weather = weather * 0.45 + rng.gaussian(0, 1) * 0.89), i + 1, age));
  const heartAt = heartRing(p, age), step = ringStep(level, age);
  const { region, knots, ...lines } = plank({ ...ctx, widths, level, heartAt, step, quarter: isQuarter(p) });
  const own = ownFiller(ctx), fills = [];
  if (creative(p)) {
    const spans = { heart: [[0, heartAt]], sap: [[heartAt, age]], all: [[0, age]] }[p.fillArea] ?? [];
    if (p.fillArea === 'bands') for (let i = age; i >= 1; i -= 3 * step) spans.push([Math.max(0, i - step), i]);
    fillAreas(ctx, own, spans.map(([lo, hi]) => region(lo, hi)).filter((rings) => rings.length), fills);
  }
  return layersOf(p, own, { ...lines, edge: knots, edgeName: 'Kvister', fills });
}

export function generate(whole) {
  if (fromPhoto(whole.params)) return woodPhoto.generate({ ...whole, params: PHOTO.back(whole.params) });
  const { params: p } = whole;
  const level = Number(p.detail);
  const age = Math.max(2, Math.round(p.age));

  // Etiketten får sin egen stripe nederst, så den aldri kolliderer med tegningen
  const strip = p.label ? Math.min(whole.boundsMm.h * 0.3, p.labelMm * 2.2) : 0;
  const b = { ...whole.boundsMm, h: whole.boundsMm.h - strip };
  const ctx = { ...whole, boundsMm: b };
  const tag = p.label ? woodLabel(`${LATIN[p.species] ?? ''} · ${age} ${RINGS[whole.uiLang] ?? RINGS.nb}`, whole.boundsMm, p.labelMm) : [];
  const layers = lengthwise(p) ? drawPlank(ctx, level, age) : drawEnd(ctx, level, age);
  if (p.fantasy > 0) dreamed(layers, p, b);
  return tag.length ? withLabel(layers, tag, p) : layers;
}

/** Etiketten i sitt eget lag, foran hjelpelinjene for fyllet. */
function withLabel(layers, tag, p) {
  if (p.partLayers === false) {
    layers[0].polylines.push(...tag);
    return layers;
  }
  const at = layers.findIndex((l) => l.guide);
  layers.splice(at < 0 ? layers.length : at, 0, { layerIndex: 5, name: 'Etikett', color: '#111111', polylines: tag });
  return layers;
}

/** Fantasien: veden flytter seg som i en drøm eller en virvel. Linjer som ikke krysset før, krysser ikke etterpå. */
function dreamed(layers, p, b) {
  const seed = Math.round(p.fantasyVariation);
  const f = p.fantasy / 100;
  const [cx, cy, R] = [b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2];
  const wave = dream(f, { rng: createRng(seed), noise: createNoise(seed) });
  // Ved kanten av arket ligger veden stille, så ingenting havner utenfor
  const calm = (x, y) => ease(Math.min(x - b.x, y - b.y, b.x + b.w - x, b.y + b.h - y) / (R * 0.45));
  const swirl = (x, y) => {
    const [dx, dy] = [x - cx, y - cy];
    const a = (seed % 2 ? 1 : -1) * f * 4.5 * ease(1 - Math.hypot(dx, dy) / R);
    return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
  };
  const move = p.fantasyForm === 'swirl' ? ([x, y]) => swirl(x, y) : ([x, y]) => wave(x, y, calm(x, y));
  for (const l of layers) l.polylines = l.polylines.map((pl) => simplify(resample(pl, 0.7).map(move), 0.02));
}

/** Endeved: årringene rundt margen. */
function drawEnd(ctx, level, age) {
  const { params: p, rng, noise, progress, boundsMm: b } = ctx;

  // Størrelsen anslås først, så antall punkter per ring passer til målet i mm
  const guess = p.view === 'whole' ? Math.min(b.w, b.h) / 2 : Math.hypot(b.w, b.h);
  const M = Math.max(360, Math.min(2400, Math.round((TAU * guess) / 0.7)));
  const cos = new Float64Array(M), sin = new Float64Array(M);
  for (let j = 0; j < M; j++) {
    cos[j] = Math.cos((j / M) * TAU);
    sin[j] = Math.sin((j / M) * TAU);
  }

  // --- Veksten: bredden år for år, og hvordan den fordeler seg rundt stammen ---
  const o = rng.range(0, 500);
  const phi = (p.eccentricDeg * Math.PI) / 180;
  const lobe = new Float64Array(M);
  for (let j = 0; j < M; j++) {
    const n = noise.simplex2(o + cos[j] * 0.9, o + sin[j] * 0.9) * 0.75 + noise.simplex2(o + 40 + cos[j] * 1.9, o + sin[j] * 1.9) * 0.45;
    lobe[j] = 1 + p.eccentric * Math.cos((j / M) * TAU - phi) + p.lobes * n * 1.1;
  }
  const rings = [new Float64Array(M)]; // rings[i] = radius rundt stammen etter år i
  let weather = 0;
  const total = Array.from({ length: age }, (_, i) => Math.exp(-p.aging * 1.8 * ((i + 1) / age))).reduce((a, c) => a + c, 0);
  // Bølgene måles over veden, ikke i vinkel: like store ved margen som ved barken, og de dør ut etter noen år
  const L1 = total * 0.42, L2 = total * 0.15, L3 = total * 0.11;
  const healing = Math.round(M * 0.018);
  for (let i = 1; i <= age; i++) {
    weather = weather * 0.45 + rng.gaussian(0, 1) * 0.89;
    const width = ringWidth(p, weather, i, age);
    const prev = rings[i - 1], next = new Float64Array(M);
    // Flikene kommer gradvis: en ung stamme er nesten rund
    const k = Math.min(1, i / (age * 0.35));
    // Hulrom gror igjen raskere enn kuler, så ujevnheter ikke vokser til tagger
    const calm = smoothRing(prev, healing);
    for (let j = 0; j < M; j++) {
      const heal = Math.max(-0.7, Math.min(0.9, (0.3 * (calm[j] - prev[j])) / width));
      const x = (prev[j] + width) * cos[j], y = (prev[j] + width) * sin[j];
      const wave = noise.simplex2(o + 90 + x / L1, o + y / L1) * 0.75 + noise.simplex2(o + 170 + x / L2, o + y / L2) * 0.85 + (p.burl > 0 ? noise.simplex2(o + 230 + x / L3, o + y / L3) * p.burl * 0.5 : 0);
      next[j] = prev[j] + width * Math.max(0.12, 1 + (lobe[j] - 1) * k + (p.waviness * 0.8 + p.burl * 0.1) * wave + heal);
    }
    rings.push(next);
  }

  // --- Målestokk og plassering ---
  const barkMm = p.bark === 'none' ? 0 : p.barkThicknessMm;
  const last = rings[age];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, rMin = Infinity;
  for (let j = 0; j < M; j++) {
    x0 = Math.min(x0, last[j] * cos[j]); x1 = Math.max(x1, last[j] * cos[j]);
    y0 = Math.min(y0, last[j] * sin[j]); y1 = Math.max(y1, last[j] * sin[j]);
    rMin = Math.min(rMin, last[j]);
  }
  let scale, cx, cy;
  if (p.view === 'whole') {
    const room = Math.max(1, Math.min((b.w - 2 * barkMm - 0.4) / (x1 - x0), (b.h - 2 * barkMm - 0.4) / (y1 - y0)));
    scale = Math.min((b.w - 2 * barkMm - 0.4) / (x1 - x0), (b.h - 2 * barkMm - 0.4) / (y1 - y0));
    if (!(scale > 0)) scale = room * 0.01;
    cx = b.x + b.w / 2 - ((x0 + x1) / 2) * scale;
    cy = b.y + b.h / 2 - ((y0 + y1) / 2) * scale;
  } else {
    // Margen midt på arket eller i et hjørne; den korteste radien når det fjerneste hjørnet
    cx = p.view === 'corner' ? b.x + b.w * 0.12 : b.x + b.w / 2;
    cy = p.view === 'corner' ? b.y + b.h * 0.9 : b.y + b.h / 2;
    const far = Math.hypot(Math.max(cx - b.x, b.x + b.w - cx), Math.max(cy - b.y, b.y + b.h - cy));
    scale = (far * 1.02) / rMin;
  }
  const half = Math.round((((level === 1 ? 9 : 0) + p.smoothDeg) / 360) * M * 0.5);
  for (let i = 1; i <= age; i++) {
    const r = smoothRing(rings[i], half);
    const out = new Float64Array(M);
    for (let j = 0; j < M; j++) out[j] = r[j] * scale;
    rings[i] = out;
  }
  const at = (r, j) => [cx + r * cos[j], cy + r * sin[j]];
  // Ringene starter på ulike steder, så pennen ikke setter alle merkene sine på én rad
  let turn = rng.int(0, M - 1);
  const loop = (r) => {
    const pl = [];
    turn = (turn + Math.round(M * 0.381966)) % M;
    for (let q = 0; q < M; q++) pl.push(at(r[(q + turn) % M], (q + turn) % M));
    pl.push([pl[0][0], pl[0][1]]);
    return simplify(pl, 0.02);
  };

  // --- Linjer som stopper der det blir for trangt ---
  const gap = p.minGapMm;
  const minRun = Math.max(3, gap * 5);
  /** Linjen r der show[j] er sann, som én lukket eller flere åpne streker. */
  const pieces = (r, show) => {
    let start = -1;
    for (let j = 0; j < M; j++) if (!show[j]) { start = j; break; }
    if (start < 0) return [loop(r)];
    const out = [];
    let cur = [];
    const end = () => {
      if (cur.length > 1 && length(cur) >= minRun) out.push(simplify(cur, 0.02));
      cur = [];
    };
    for (let k = 1; k <= M; k++) {
      const j = (start + k) % M;
      if (show[j]) cur.push(at(r[j], j));
      else end();
    }
    end();
    return out;
  };
  const outer = rings[age];
  const inner = new Float64Array(M); // radien til forrige linje som ble tegnet, i hver retning
  const heartAt = heartRing(p, age);
  const step = ringStep(level, age);
  const main = [], heart = [], fine = [], bark = [], fills = [];
  const drawnMain = [];
  for (let i = 1; i < age; i++) {
    const isEdge = p.heartwood && i === heartAt;
    if (!isEdge && (age - i) % step !== 0) continue;
    const r = rings[i];
    const show = new Uint8Array(M);
    for (let j = 0; j < M; j++) {
      // Litt mer plass kreves for å begynne på nytt enn for å fortsette, så linjen ikke hakker
      const need = j > 0 && !show[j - 1] ? gap * 1.1 : gap * 0.85;
      show[j] = r[j] - inner[j] >= need && outer[j] - r[j] >= gap ? 1 : 0;
    }
    const lines = pieces(r, show);
    for (let j = 0; j < M; j++) if (show[j]) inner[j] = r[j];
    drawnMain.push({ i, show });
    (p.heartwood && i <= heartAt ? heart : main).push(...lines);
    if (i % 8 === 0) progress?.(0.6 * (i / age));
  }
  main.push(loop(outer));

  // --- Nivå 3: sommerved, margstråler og porer ---
  if (level >= 3) {
    const n = Math.round(p.latewoodLines) + (level >= 4 ? 2 : 0);
    if (n > 0) {
      for (let i = 1; i <= age; i++) {
        const lo = rings[i - 1], hi = rings[i];
        const to = p.heartwood && i <= heartAt ? heart : main;
        // Utenfra og innover fra årsgrensen, med litt større avstand for hver linje
        const near = Float64Array.from(hi);
        for (let k = 1; k <= n; k++) {
          const f = 1 - p.latewoodShare * Math.pow(k / n, 1.25);
          const r = new Float64Array(M), show = new Uint8Array(M);
          for (let j = 0; j < M; j++) {
            const wavy = p.latewoodWave > 0 ? p.latewoodWave * 0.18 * noise.simplex2(o + 400 + (hi[j] * cos[j]) / 9, i * 3.7 + (hi[j] * sin[j]) / 9) : 0;
            r[j] = lo[j] + (hi[j] - lo[j]) * Math.min(1, f + wavy);
            show[j] = near[j] - r[j] >= gap && r[j] - lo[j] >= gap ? 1 : 0;
            if (show[j]) near[j] = r[j];
          }
          to.push(...pieces(r, show));
        }
      }
    }
    const ring = (f) => {
      const i = Math.min(age - 1, Math.floor(f * age)), t = f * age - i;
      return (j) => rings[i][j] + (rings[i + 1][j] - rings[i][j]) * t;
    };
    const rayRng = rng.fork(21);
    const nRays = Math.round(p.rays);
    for (let k = 0; k < nRays; k++) {
      const j0 = Math.round(((k + rayRng.range(-0.35, 0.35)) / nRays) * M + M) % M;
      // Strålene starter der det er plass mellom dem
      const room = Math.min(0.85, (nRays * gap * 2.2) / (TAU * Math.max(1, outer[j0])));
      const f0 = Math.min(0.9, room + rayRng.random() * 0.45);
      const f1 = Math.min(0.995, f0 + rayRng.range(0.12, 0.5));
      const bend = rayRng.range(-1, 1) * 0.012 * M;
      const pl = [];
      const m = 14;
      for (let q = 0; q <= m; q++) {
        const u = q / m;
        const j = (Math.round(j0 + bend * u * u) + M) % M;
        pl.push(at(ring(f0 + (f1 - f0) * u)(j), j));
      }
      if (length(pl) > 1.5) fine.push(pl);
    }
    if (p.pores) {
      const poreRng = rng.fork(22);
      for (let i = 1; i <= age; i++) {
        const lo = rings[i - 1], hi = rings[i];
        const len = Math.min(0.9, gap * 1.2);
        for (let s = poreRng.random() * p.poreSpacingMm, j = 0; j < M; j++) {
          s -= (TAU / M) * lo[j];
          if (s > 0) continue;
          s = p.poreSpacingMm * poreRng.range(0.7, 1.3);
          if (hi[j] - lo[j] < gap * 2 + len) continue;
          const r = lo[j] + gap * poreRng.range(0.7, 1.1);
          fine.push([at(r, j), at(r + len, j)]);
        }
      }
    }
  }

  // --- Nivå 4: fibrer i vårveden, korte streker på tvers av årringen ---
  if (level >= 4) {
    const fr = rng.fork(25), every = Math.max(2.2, gap * 4), share = 1 - p.latewoodShare;
    for (let i = 2; i <= age; i++) {
      const lo = rings[i - 1], hi = rings[i];
      for (let s = fr.random() * every, j = 0; j < M; j++) {
        s -= (TAU / M) * lo[j];
        if (s > 0) continue;
        s = every * fr.range(0.6, 1.4);
        const r0 = lo[j] + gap * (p.pores ? 2.6 : 0.8), r1 = lo[j] + (hi[j] - lo[j]) * share - gap * 0.8;
        if (r1 - r0 >= 0.8) fine.push([at(r0 + (r1 - r0) * fr.range(0, 0.3), j), at(r1 - (r1 - r0) * fr.range(0, 0.3), j)]);
      }
    }
  }

  // --- Sprekker, brede margstråler og mørke flekker: felt som årringene stopper ved ---
  const holes = [];
  /** Punktet i brøkdelen f av veien fra margen til barken. */
  const spot = (f, j) => {
    const q = ((Math.round(j) % M) + M) % M, i = Math.min(age - 1, Math.floor(f * age)), t = f * age - i;
    return at(rings[i][q] + (rings[i + 1][q] - rings[i][q]) * t, q);
  };
  const strand = (f0, f1, j0, bend, n = 24) => Array.from({ length: n + 1 }, (_, k) => spot(f0 + ((f1 - f0) * k) / n, j0 + M * bend * noise.simplex2(o + 500 + j0, (k / n) * 2.2)));
  const cr = rng.fork(26);
  for (let k = 0; k < p.cracks; k++) {
    const j0 = ((k + cr.range(-0.3, 0.3)) / p.cracks) * M, long = (p.crackPct / 100) * cr.range(0.7, 1), w = p.crackMm * cr.range(0.6, 1);
    if (p.crackFrom === 'pith') holes.push(ribbon(strand(0.02, Math.max(0.1, long), j0, 0.006), (u) => w * Math.pow(1 - u, 0.8) * Math.min(1, 0.25 + u * 6)));
    else holes.push(ribbon(strand(1 - long * 0.97, 1, j0, 0.004), (u) => w * Math.pow(u, 0.9), { open: 'end' }));
  }
  if (level >= 3) {
    const wr = rng.fork(27), n = Math.round(p.wideRays);
    const list = [];
    for (let k = 0; k < n; k++) list.push(ribbon(strand(wr.range(0.12, 0.45), 0.99, ((k + wr.range(-0.3, 0.3)) / n) * M, 0.006), lens(wr.range(0.8, 1.5)), { to: 'fine' }));
    holes.push(...list);
  }
  if (level >= 2 && p.darkFlecks > 0) {
    const dr = rng.fork(28), list = [];
    for (let k = 0; k < p.darkFlecks; k++) {
      const f = Math.sqrt(dr.range(0.02, 0.95)), j0 = dr.range(0, M), long = dr.range(1.5, 4.5), n = 8;
      const span = (long / Math.max(3, outer[Math.floor(j0)] * f) / TAU) * M, slant = p.burl * dr.range(-0.05, 0.05);
      list.push(ribbon(Array.from({ length: n + 1 }, (_, q) => spot(Math.max(0.01, Math.min(0.99, f + slant * (q / n - 0.5))), j0 + span * (q / n - 0.5))), lens(dr.range(0.6, 1.3)), { to: 'fine' }));
    }
    holes.push(...apart([...holes, ...list]).filter((h) => list.includes(h)));
  }

  // --- Bark ---
  if (p.bark !== 'none') {
    const T = p.barkThicknessMm;
    const cut = new Float64Array(M); // 0 = full tykkelse, 1 = sprekk helt inn
    const wide = [];
    if (p.bark !== 'smooth') {
      const cr = rng.fork(23);
      const mean = outer.reduce((s, v) => s + v, 0) / M;
      const every = Math.max(2.5, T * (p.bark === 'plates' ? 2.2 : 1.1));
      const n = Math.max(5, Math.round((TAU * mean) / every));
      for (let k = 0; k < n; k++) {
        const c = ((k + cr.range(-0.3, 0.3)) / n) * M;
        const depth = p.bark === 'plates' ? cr.range(0.65, 0.88) : cr.range(0.3, 0.8);
        const w = Math.max(1.5, (M / n) * cr.range(0.1, 0.2));
        wide.push(Math.round(c + M) % M);
        for (let j = Math.floor(c - w); j <= Math.ceil(c + w); j++) {
          const q = ((j % M) + M) % M;
          cut[q] = Math.max(cut[q], depth * Math.max(0, 1 - Math.abs(j - c) / w));
        }
      }
    }
    const edge = new Float64Array(M);
    for (let j = 0; j < M; j++) {
      const rough = noise.simplex2(o + 300 + cos[j] * 14, o + sin[j] * 14) * (p.bark === 'smooth' ? 0.1 : 0.16);
      edge[j] = outer[j] + T * (0.84 + rough) * (1 - cut[j]);
    }
    bark.push(loop(edge));
    // Plater: én eller flere linjer i hver plate, langs veksten
    if (p.bark === 'plates' && level > 1) {
      const n = Math.max(1, Math.min(4, Math.floor(T / Math.max(1.6, gap * 2.5)) - 1));
      for (let k = 1; k <= n; k++) {
        const r = new Float64Array(M), show = new Uint8Array(M);
        for (let j = 0; j < M; j++) {
          r[j] = outer[j] + (T * 0.84 * k) / (n + 1);
          show[j] = edge[j] - r[j] >= gap && r[j] - outer[j] >= gap ? 1 : 0;
        }
        bark.push(...pieces(r, show));
      }
    }
  }
  progress?.(0.8);

  // --- Fyll i valgte deler («Kreativt») ---
  const own = ownFiller(ctx);
  if (creative(p)) {
    const areas = [];
    if (p.fillArea === 'heart') areas.push([loop(rings[heartAt])]);
    else if (p.fillArea === 'sap') areas.push([loop(outer), loop(rings[heartAt])]);
    else if (p.fillArea === 'all') areas.push([loop(outer)]);
    else for (let i = age; i >= 1; i -= 3 * step) areas.push(i - step > 0 ? [loop(rings[i]), loop(rings[i - step])] : [loop(rings[i])]);
    fillAreas(ctx, own, areas, fills);
  }

  return layersOf(p, own, { main, heart, fine, edge: bark, edgeName: 'Bark', fills, holes });
}
