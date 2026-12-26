// generators/treeCrown.js
// Trekroner, vokst fram etter art (core/treeGrow.js) eller lest fra et foto, der treet skilles fra himmelen.
// Tegnes som greinverk (én strek per grein, tykke greiner som kontur) eller som silhuett med lysåpninger, klar
// for penn eller skjæremaskin. Resten av veien er den samme for begge: en maske og en liste med greiner.

import { distanceTo, groundRow, growthHabit, mainTree, morph, readBranches, regions, skeleton, smoothPath, tidy, treeness } from '../core/treePhoto.js';
import { growTwigs, leaves, roots } from '../core/treeFiction.js';
import { growTree, TREE_FANTASIES, TREE_KINDS, TREES } from '../core/treeGrow.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';
import { cutAway } from '../core/woodDetails.js';
import { divide } from '../core/woodFiction.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { isolines, polygonArea } from '../core/marchingSquares.js';
import { fillRings, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { SpatialHash } from '../core/spatialHash.js';
import { ownFiller } from '../core/ownFill.js';
import { chaikin, length, resample, simplify } from '../core/polyline.js';
import { lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
/** Det som legges til treet: på et foto er det «fiktiv del», på et tegnet tre er det en del av tegningen. */
const extraOf = (p) => (photo(p) ? p.fiction : p.addOn) ?? 'none';
const fictive = (p) => extraOf(p) !== 'none';
const grown = (p, ...kinds) => kinds.includes(extraOf(p));
const branchy = (p) => p.style === 'branches';
const crown = (p) => p.style === 'silhouette';

const KIND_LABELS = {
  oak: 'Eik: bred krone og kraftige, krokete greiner', beech: 'Bøk: jevn kuppel med fine kvister', birch: 'Hengebjørk: slank, med lange kvister som henger', ash: 'Ask: få greiner, og ender som svinger opp',
  elm: 'Alm: greinene sprer seg som en vifte', lime: 'Lind: høy og tett, med fine kvister øverst', maple: 'Lønn: stor kuppel, greiner i par', aspen: 'Osp: smal og åpen, med lang stamme', rowan: 'Rogn: lite tre med oppreiste greiner',
  poplar: 'Pyramidepoppel: smal søyle', weepingWillow: 'Sørgepil: kvistene henger mot bakken', spruce: 'Gran: kjegle med greiner i kranser', weepingSpruce: 'Hengegran: kjegle der kvistene henger', pine: 'Furu: bar stamme og ujevn krone øverst', larch: 'Lerk: slank kjegle med lange greiner', mixed: 'En skog med alle slagene',
};

export const meta = {
  id: 'treeCrown',
  name: 'Trekroner',
  category: 'Natur og kultur',
  usesImage: photo,
  seedless: true, // «Variant av trærne» bestemmer i stedet
  wholeSheet: fictive,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Eik om vinteren', params: {} },
    { name: 'Hengebjørk', params: { species: 'birch' } },
    { name: 'Bøk med løv, som silhuett', params: { species: 'beech', style: 'silhouette' } },
    { name: 'Granskog i silhuett', params: { species: 'spruce', style: 'silhouette', count: 7 } },
    { name: 'Tre med krøller', params: { species: 'maple', fantasy: 70 } },
    { name: 'Tre med røtter', params: { species: 'ash', addOn: 'roots' } },
    { name: 'Eget foto av et tre', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Treet kommer fra', type: 'select', options: ['species', 'photo'], labels: { species: 'Regnes ut etter art', photo: 'Leses fra et foto' }, default: 'species', noRandom: true },
    { key: 'species', label: 'Art', type: 'select', options: [...TREE_KINDS, 'mixed'], labels: KIND_LABELS, default: 'oak', onPick: { mixed: { count: { min: 9 } } }, showIf: drawn, help: 'Formen på kronen og retningen på greinene følger beskrivelser av artene. Antall greiner og målene er anslag.' },
    { key: 'style', label: 'Tegn treet som', type: 'select', options: ['branches', 'silhouette'], labels: { branches: 'Greinverk: én strek per grein (uten blader)', silhouette: 'Silhuett: omriss med lysåpninger (med blader)' }, default: 'branches' },
    {
      key: 'detail',
      label: 'Detaljnivå',
      type: 'select',
      options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare hovedformen', 2: 'Nivå 2: store greiner og åpninger', 3: 'Nivå 3: de fleste greiner og åpninger', 4: 'Nivå 4: alle kvister og bladkanter' },
      default: '3',
    },
    { key: 'count', label: 'Antall trær', type: 'range', min: 1, max: 24, step: 1, default: 1, showIf: drawn },
    { key: 'treeVariation', label: 'Variant av trærne', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: drawn, help: 'Hvert tall gir et nytt tre av samme art.' },

    { type: 'heading', label: 'Naturlig variasjon' },
    { key: 'agePct', label: 'Alder: fra ungt til gammelt tre (%)', type: 'range', min: 0, max: 100, step: 1, default: 60, showIf: drawn, help: 'Unge trær er slanke. Gamle trær får tykk stamme, bred krone og mer krokete greiner.' },
    { key: 'unevenPct', label: 'Skjev og ujevn vekst (%)', type: 'range', min: 0, max: 100, step: 1, default: 40, showIf: drawn },
    { key: 'densePct', label: 'Hvor tett greinene sitter (%)', type: 'range', min: 30, max: 180, step: 1, default: 100, showIf: drawn },
    { key: 'wind', label: 'Vind', type: 'range', min: -1, max: 1, step: 0.01, default: 0, showIf: drawn, help: 'Bøyer alle trærne til samme side, som på kysten.' },
    { key: 'brokenPct', label: 'Knekte greiner (%)', type: 'range', min: 0, max: 80, step: 1, default: 0, showIf: drawn },
    { key: 'leafPct', label: 'Hvor mye løv eller nåler (%)', type: 'range', min: 10, max: 200, step: 1, default: 100, showIf: (p) => drawn(p) && crown(p), help: 'Lav verdi slipper mer lys gjennom kronen, som om høsten.' },

    { type: 'heading', label: 'Plassering av trærne' },
    { key: 'heightPct', label: 'Høyde (% av arket)', type: 'range', min: 15, max: 100, step: 1, default: 96, showIf: drawn },
    { key: 'unevenHeightPct', label: 'Ulik høyde (%)', type: 'range', min: 0, max: 80, step: 1, default: 30, showIf: (p) => drawn(p) && p.count > 1 },
    { key: 'spreadPct', label: 'Bredde på gruppen (% av arket)', type: 'range', min: 10, max: 100, step: 1, default: 85, showIf: (p) => drawn(p) && p.count > 1 },

    { key: 'groupLook', label: 'Trærne i gruppen', type: 'select', options: ['front', 'merged'], labels: { front: 'Hvert for seg: trærne foran skjuler dem bak', merged: 'Én felles silhuett' }, default: 'front', showIf: (p) => drawn(p) && crown(p) && p.count > 1 },

    { type: 'heading', label: 'Fra virkelighet til fantasi' },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: (p) => drawn(p) || grown(p, 'grow', 'roots'), help: '0 gir et naturlig tre. Høyere verdi gir krøller og slyng.' },
    { key: 'fantasyForm', label: 'Fantasien viser seg som', type: 'select', options: TREE_FANTASIES, labels: { curl: 'Greiner som ruller seg i spiraler', angular: 'Kantede greiner i faste vinkler', twist: 'En stamme som skrur seg', weep: 'Alt henger ned' }, default: 'curl', showIf: (p) => drawn(p) && p.fantasy > 0 },
    {
      key: 'addOn', label: 'Legg til', type: 'select', options: ['none', 'leaves', 'roots', 'grow', 'echo'],
      labels: { none: 'Ingenting', leaves: 'Blader på kvistene', roots: 'Røtter som speiler kronen', grow: 'Kvister som vokser videre', echo: 'Ringer rundt kronen' }, default: 'none', showIf: drawn, help: 'Det som legges til, får sitt eget lag.',
    },

    { type: 'heading', label: 'Greinverk' },
    { key: 'trunk', label: 'Stamme og tykke greiner', type: 'select', options: ['outline', 'both', 'line'], labels: { outline: 'Kontur', both: 'Kontur og midtlinje', line: 'Bare midtlinje' }, default: 'outline', showIf: { style: 'branches' } },
    { key: 'thickMm', label: 'Kontur fra tykkelse (mm)', type: 'range', min: 0.5, max: 12, step: 0.1, default: 1.8, showIf: { style: 'branches', trunk: '!line' }, help: 'Greiner som er tykkere enn dette, tegnes med kontur. Tynnere greiner blir én strek.' },
    { key: 'minTwigMm', label: 'Korteste kvist (mm)', type: 'range', min: 0.5, max: 40, step: 0.1, default: 1.5, showIf: { style: 'branches' } },
    { key: 'calmMm', label: 'Glatt greinene (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.6, showIf: { style: 'branches' } },

    { key: 'gapMm', label: 'Minste luft mellom kvistene (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.5, showIf: (p) => drawn(p) && branchy(p), help: 'Kvister som ville ligget oppå andre, tas bort, så kronen ikke blir svart. 0 tegner alle.' },

    { type: 'heading', label: 'Silhuett' },
    { key: 'holes', label: 'Tegn lysåpninger', type: 'checkbox', default: true, showIf: { style: 'silhouette', detail: ['2', '3', '4'] } },
    { key: 'minAreaMm2', label: 'Minste åpning og flekk (mm²)', type: 'range', min: 0, max: 60, step: 0.1, default: 1.5, help: 'Mindre lysprikker og løvfliser tas bort. Sett den høyere for skjæremaskin, så papiret ikke rives opp.' },
    { key: 'minWidthMm', label: 'Tynneste grein i silhuetten (mm)', type: 'range', min: 0, max: 5, step: 0.05, default: 0.5, showIf: { style: 'silhouette' }, help: 'Tynnere greiner gjøres så brede at de holder når silhuetten skjæres ut.' },
    { key: 'roundMm', label: 'Glatt omrisset (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.3, showIf: { style: 'silhouette' } },

    ...lightFields(),

    { type: 'heading', label: 'Fyll' },
    { key: 'treeFill', label: 'Fyll i treet', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none', help: 'Lysåpningene blir stående tomme. I greinverk fylles stammen og de tykke greinene.' },
    { key: 'treeFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 1, showIf: { treeFill: '!none' } },
    { key: 'treeFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { treeFill: '!none' } },

    { type: 'heading', label: 'Skille treet fra himmelen' },
    { key: 'threshold', label: 'Hvor mye som regnes som tre', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo, help: 'Høyere verdi tar med blekere kvister og blader. Lavere verdi tar bort skyer og støy.' },
    { key: 'twigLift', label: 'Løft tynne kvister', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 , showIf: photo},
    { key: 'channel', label: 'Les himmelen i', type: 'select', options: ['auto', 'b', 'grey'], labels: { auto: 'Velg selv det som skiller best', b: 'Blå kanal', grey: 'Gråtoner' }, default: 'auto', showIf: photo, help: 'Himmelen er oftest lys i den blå kanalen, mens blader og bark er mørke.' },
    { key: 'lightTree', label: 'Treet er lysere enn himmelen', type: 'checkbox', default: false , showIf: photo},
    { key: 'onlyMain', label: 'Bare det største treet', type: 'checkbox', default: true , showIf: photo},
    { key: 'ground', label: 'Kutt marka nederst', type: 'checkbox', default: true, showIf: photo, help: 'Gjelder når marka dekker nesten hele bredden av bildet.' },
    { key: 'cutBottomPct', label: 'Kutt mer nederst (%)', type: 'range', min: 0, max: 60, step: 0.5, default: 0 , showIf: photo},

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    {
      key: 'fiction',
      label: 'Tegningen viser',
      type: 'select',
      options: ['none', 'grow', 'leaves', 'roots', 'echo'],
      labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: kvistene vokser videre', leaves: 'Fiktiv del: treet får blader', roots: 'Fiktiv del: røtter som speiler kronen', echo: 'Fiktiv del: ringer rundt kronen' },
      default: 'none',
      showIf: photo,
      help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.',
    },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 75, showIf: (p) => photo(p) && fictive(p) },
    { key: 'shootMm', label: 'Lengde på nye skudd (mm)', type: 'range', min: 2, max: 60, step: 0.5, default: 11, showIf: (p) => grown(p, 'grow') },
    { key: 'generations', label: 'Antall forgreininger', type: 'range', min: 1, max: 7, step: 1, default: 3, showIf: (p) => grown(p, 'grow') },
    { key: 'airMm', label: 'Luft mellom kvistene (mm)', type: 'range', min: 0.4, max: 8, step: 0.1, default: 1.4, showIf: (p) => grown(p, 'grow') },
    { key: 'leafForm', label: 'Bladform', type: 'select', options: ['species', 'oval', 'birch', 'willow', 'heart'], labels: { species: 'Følger arten', oval: 'Ovalt blad', birch: 'Spisst blad, som bjørk', willow: 'Smalt blad, som pil', heart: 'Hjerteformet blad, som lind' }, default: 'species', showIf: (p) => grown(p, 'leaves') },
    { key: 'leafMm', label: 'Bladlengde (mm)', type: 'range', min: 1.5, max: 25, step: 0.1, default: 5, showIf: (p) => grown(p, 'leaves') },
    { key: 'leafDensity', label: 'Hvor mange blader', type: 'range', min: 0.05, max: 1, step: 0.01, default: 0.8, showIf: (p) => grown(p, 'leaves') },
    { key: 'rootPct', label: 'Dybde på røttene (%)', type: 'range', min: 10, max: 100, step: 1, default: 45, showIf: (p) => grown(p, 'roots') },
    { key: 'echoMm', label: 'Avstand mellom ringene (mm)', type: 'range', min: 0.8, max: 20, step: 0.1, default: 3, showIf: (p) => grown(p, 'echo') },
    { key: 'echoCount', label: 'Antall ringer', type: 'range', min: 1, max: 80, step: 1, default: 12, showIf: (p) => grown(p, 'echo') },
    { key: 'variation', label: 'Variant av den fiktive delen', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: (p) => grown(p, 'grow', 'leaves', 'roots') },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Hvor fotoet ligger på arket. Med en fiktiv del er det mindre enn arket, og røtter trenger plass under. */
function photoPlace(p, b, img, ground) {
  if (!fictive(p)) return { ...img.placement, toMm: img.pxToMm, perPx: img.mmPerPx };
  const s = img.settings;
  const below = p.fiction === 'roots' ? (ground / img.height) * (p.rootPct / 100) - (1 - ground / img.height) : 0;
  const share = p.fiction === 'roots' ? Math.max(p.photoPct, 90) / 100 : p.photoPct / 100;
  const k = Math.min(b.w / img.width, b.h / (img.height * (1 + Math.max(0, below)))) * share * (s.zoom ?? 1);
  const w = img.width * k;
  const h = img.height * k;
  const x = b.x + (b.w - w) / 2 + (s.offsetXMm ?? 0);
  const y = b.y + (b.h - h * (1 + Math.max(0, below))) / 2 + (s.offsetYMm ?? 0);
  const flip = !!s.flipHorizontal;
  return { x, y, w, h, flip, perPx: k, toMm: (px, py) => [x + (flip ? img.width - px : px) * k, y + py * k] };
}

/** Omrisset av en maske, jevnt og lukket, i piksler. */
function outline(mask, W, H, smooth) {
  const out = distanceTo((i) => mask[i] === 1, W, H);
  const inn = distanceTo((i) => mask[i] === 0, W, H);
  const d = new Float32Array(W * H);
  const cap = 4 + smooth * 3;
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? Math.min(cap, inn[i] - 0.5) : -Math.min(cap, out[i] - 0.5);
  return isolines({ cols: W, rows: H, data: gaussianBlur(d, W, H, Math.max(0.7, smooth)), cellMm: 1, x0: 0, y0: 0 }, 0, { padValue: -cap });
}

export function generate(ctx) {
  const p = { ...ctx.params, fiction: extraOf(ctx.params) };
  return drawn(p) ? drawTree(ctx, p, growTrees(p, ctx.boundsMm)) : drawTree(ctx, p, readTree(ctx, p));
}

/** Leser treet i fotoet. */
function readTree(ctx, p) {
  const img = ctx.imageSampler;
  const b = ctx.boundsMm;
  const { width: W, height: H } = img;
  const { tree, channel, clarity } = treeness({ b: img.grids.raw('b'), grey: img.grids.raw('grey') }, W, H, { channel: p.channel, light: p.lightTree, twigs: p.twigLift });
  ctx.progress?.(0.3);
  const limit = 0.85 - p.threshold * 0.7;
  let mask = Uint8Array.from(tree, (v) => (v > limit ? 1 : 0));
  let ground = p.ground ? groundRow(mask, W, H) : H;
  ground = Math.max(1, Math.round(Math.min(ground, H * (1 - p.cutBottomPct / 100))));
  mask.fill(0, ground * W);

  const place = photoPlace(p, b, img, ground);
  const perPx = place.perPx;
  const area = (mm2) => mm2 / (perPx * perPx);
  tidy(mask, W, H, Math.max(6, area(Math.min(p.minAreaMm2, 1))), Math.max(3, area(p.style === 'branches' ? 0.15 : 0)));
  if (p.onlyMain) mask = mainTree(mask, W, H, 5 / perPx);
  const info = { place: { x: place.x, y: place.y, w: place.w, h: place.h, flip: place.flip }, tree: true, channel, clarity, branches: 0, holes: 0, ground: ground < H };
  return { mask, W, H, ground, place, photo: info };
}

/** Lar trærne vokse, og legger dem i den samme slags maske som et foto gir. */
function growTrees(p, b) {
  const level = Number(p.detail);
  const seed = Math.round(p.treeVariation) * 613;
  const rng = createRng(seed);
  const n = Math.round(p.count);
  const group = n > 1;
  const trees = Array.from({ length: n }, (_, i) => {
    const kind = p.species === 'mixed' ? TREE_KINDS[(i * 4 + Math.round(p.treeVariation) - 1) % TREE_KINDS.length] : p.species;
    const tree = growTree(kind, {
      rng: createRng(seed + i * 37), level, age: clamp01(p.agePct / 100 + (group ? rng.range(-0.15, 0.15) : 0)), uneven: p.unevenPct / 100, density: p.densePct / 100,
      wind: p.wind, broken: p.brokenPct / 100, fantasy: p.fantasy / 100, fantasyForm: p.fantasyForm,
    });
    return { ...tree, kind, high: (group ? TREES[kind].height * (1 - (p.unevenHeightPct / 100) * rng.range(0, 1)) : 1), at: group ? (i + 0.5 + rng.range(-0.28, 0.28)) / n - 0.5 : 0 };
  });
  const needle = (t) => TREES[t.kind].needles;
  // Hele treet, eller hele gruppen, skal være med på arket
  const below = p.fiction === 'roots' ? 1 / (1 + p.rootPct / 100) : 1;
  const room = { w: b.w * (crown(p) ? 0.94 : 0.985), h: b.h * (crown(p) ? 0.96 : 0.985) * below };
  const sized = (t) => room.h * (p.heightPct / 100) * t.high;
  let spread = group ? room.w * (p.spreadPct / 100) : 0;
  const span = (k) => {
    let [x0, x1, y1] = [Infinity, -Infinity, 0];
    for (const t of trees) for (const br of t.branches) for (const [x, y] of br.pts) [x0, x1, y1] = [Math.min(x0, t.at * spread + x * sized(t) * k), Math.max(x1, t.at * spread + x * sized(t) * k), Math.max(y1, y * sized(t) * k)];
    return [x0, x1, y1];
  };
  let k = 1;
  // I en gruppe står trærne heller litt tettere enn at alle blir små
  for (let i = 0; group && i < 12; i++) {
    const [x0, x1] = span(k);
    if (x1 - x0 <= room.w) break;
    if (i % 2) k *= 0.94;
    else spread *= 0.88;
  }
  for (let i = 0; i < 4; i++) {
    const [x0, x1, y1] = span(k);
    k *= Math.min(1, room.h / y1, Math.max(0.6, room.w / (x1 - x0)));
  }
  const [x0, x1] = span(k);
  const perPx = Math.max(0.12, Math.max(b.w, b.h) / (p.style === 'silhouette' ? 950 : 1200));
  const [W, H] = [Math.ceil(b.w / perPx), Math.ceil(b.h / perPx)];
  const foot = b.h * 0.9925 * below;
  const ground = Math.min(H, Math.ceil(foot / perPx) + 1);
  const whole = new Uint8Array(W * H);
  const stout = new Uint8Array(W * H); // stammen og de tykke greinene, som tegnes med kontur
  const disc = (mask, x, y, r) => {
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(ground - 1, Math.floor(y + r)); j++) {
      const w = Math.sqrt(Math.max(0, r * r - (j + 0.5 - y) ** 2));
      for (let i = Math.max(0, Math.round(x - w)); i < Math.min(W, Math.round(x + w)); i++) mask[j * W + i] = 1;
    }
  };
  const twigs = [];
  const apart = p.style === 'silhouette' && group && p.groupLook !== 'merged';
  const single = [];
  if (apart) trees.sort((s, t) => sized(s) - sized(t)); // de laveste står foran
  for (const t of trees) {
    const mask = apart ? new Uint8Array(W * H) : whole;
    const size = (sized(t) * k) / perPx;
    const mid = (b.w / 2 + t.at * spread - (x0 + x1) / 2) / perPx;
    const base = twigs.length;
    const kept = new Map();
    for (const [i, br] of t.branches.entries()) {
      if (br.order > level) continue;
      const pts = resample(chaikin(br.pts.map(([x, y]) => [mid + x * size, foot / perPx - y * size]), 2), 1);
      if (pts.length < 2) continue;
      const r = pts.map((_, j) => {
        const f = (j / (pts.length - 1)) * (br.r.length - 1);
        const lo = Math.floor(f);
        return Math.max(0.3, (br.r[lo] + (br.r[Math.min(br.r.length - 1, lo + 1)] - br.r[lo]) * (f - lo)) * size);
      });
      kept.set(i, twigs.length - base);
      const len = br.len * size;
      twigs.push({ pts, r, parent: br.parent < 0 ? -1 : base + (kept.get(br.parent) ?? 0), at: 0, len, seen: len, loop: false, order: br.order });
      for (let j = 0; j < pts.length; j++) disc(mask, ...pts[j], Math.max(br.order < 2 && p.style === 'silhouette' ? 0.45 / perPx : 0.8, r[j]));
      for (let j = 0; j < pts.length; j++) if (r[j] * perPx * 2 >= p.thickMm) disc(stout, ...pts[j], r[j]);
    }
    if (p.style === 'silhouette') {
      // Løvet er mange små klynger langs kvistene. Færre klynger slipper lyset gjennom.
      const leaf = createRng(seed + 5);
      const share = Math.min(1, (p.leafPct / 100) * 0.42);
      const big = Math.max(0.7, p.leafPct / 100) ** 0.5;
      const sizeOf = (needle(t) ? 0.0085 : 0.0125) * size * big;
      for (const [x, y, q] of t.tips) if (leaf.range(0, 1) < share) disc(mask, mid + x * size + leaf.gaussian(0, sizeOf * 0.5), foot / perPx - y * size + leaf.gaussian(0, sizeOf * 0.4), sizeOf * q * leaf.range(0.55, 1.35));
      // Løv uten kontakt med treet tas bort
      const { label } = regions(mask, W, H, 1);
      const trunk = new Set(twigs[base].pts.map(([x, y]) => label[Math.min(ground - 1, Math.floor(y)) * W + Math.floor(x)]));
      for (let i = 0; i < mask.length; i++) if (mask[i] && !trunk.has(label[i])) mask[i] = 0;
    }
    if (apart) {
      let [ax, bx, ay] = [W, 0, H];
      for (let i = 0; i < mask.length; i++) if (mask[i]) [ax, bx, ay, whole[i]] = [Math.min(ax, i % W), Math.max(bx, i % W), Math.min(ay, Math.floor(i / W)), 1];
      const pad = Math.ceil(5 / perPx);
      const box = { x: Math.max(0, ax - pad), y: Math.max(0, ay - pad) };
      [box.w, box.h] = [Math.min(W, bx + pad) - box.x, Math.min(H, ground + 1) - box.y];
      box.mask = Uint8Array.from({ length: box.w * box.h }, (_, i) => mask[(box.y + Math.floor(i / box.w)) * W + box.x + (i % box.w)]);
      single.push(box);
    }
  }
  const place = { x: b.x, y: b.y, w: W * perPx, h: H * perPx, flip: false, perPx, toMm: (px, py) => [b.x + px * perPx, b.y + py * perPx] };
  return { mask: whole, W, H, ground, place, single: apart ? single : null, twigs: airy(twigs, (p.gapMm * (level === 4 ? 0.5 : 1)) / perPx), stout, leafForm: TREES[p.species === 'mixed' ? 'birch' : p.species].leafForm };
}

/** Kvister som ville ligget oppå andre kvister, tas bort, så kronen ikke blir svart. De største greinene går foran. */
function airy(twigs, gap) {
  if (!(gap > 0)) return twigs;
  const hash = new SpatialHash(Math.max(1, gap));
  const place = (t, i) => t.pts.forEach((q) => hash.insert(q[0], q[1], i));
  const gone = new Set();
  const order = twigs.map((_, i) => i).sort((a, b) => twigs[a].order - twigs[b].order);
  for (const i of order) {
    const t = twigs[i];
    if (gone.has(t.parent)) {
      gone.add(i);
      continue;
    }
    if (t.order >= 2) {
      let [hit, n] = [0, 0];
      for (let j = Math.ceil(Math.min(t.pts.length * 0.3, gap * 2)); j < t.pts.length; j += 2) {
        n++;
        let near = false;
        hash.forEachNear(t.pts[j][0], t.pts[j][1], gap, (e) => (near = e.item !== i && e.item !== t.parent));
        if (near) hit++;
      }
      if (n && hit / n > (t.order === 2 ? 0.6 : 0.3)) {
        gone.add(i);
        continue;
      }
    }
    place(t, i);
  }
  const at = new Map();
  const kept = [];
  twigs.forEach((t, i) => {
    if (gone.has(i)) return;
    at.set(i, kept.length);
    kept.push({ ...t, parent: t.parent < 0 ? -1 : at.get(t.parent) });
  });
  return kept;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const EXTRA_NAMES = { leaves: 'Blader', roots: 'Røtter', grow: 'Nye kvister', echo: 'Ringer' };

/** Tegner treet ut fra masken og greinene. */
function drawTree(ctx, p, { mask, W, H, ground, place, photo, twigs: known, stout: solidWood, single, leafForm = 'birch' }) {
  const b = ctx.boundsMm;
  const level = Number(p.detail);
  const perPx = place.perPx;
  const area = (mm2) => mm2 / (perPx * perPx);
  ctx.progress?.(0.5);

  const toLine = (pts, tol = 0.04) => simplify(pts.map((q) => place.toMm(...q)), tol);
  const needTwigs = p.style === 'branches' || p.fiction === 'grow' || p.fiction === 'leaves' || p.fiction === 'roots';
  let twigs = known ?? (needTwigs ? readBranches(mask, W, H) : []);
  const habit = growthHabit(twigs);
  const tall = twigs.length ? twigs.reduce((m, t) => Math.max(m, t.len), 0) : 0;
  const shortest = Math.max(p.style === 'branches' ? p.minTwigMm / perPx : 2, known ? 0 : tall * [0.2, 0.09, 0.028, 0][level - 1]);
  // En kvist som bare er en rest av en løkke rundt en lysåpning, må være tydelig lengre
  twigs = twigs.filter((t) => (t.parent < 0 ? t.len >= shortest : t.seen >= shortest * (t.loop ? 2 : 1) && (known || t.seen > t.r[0] * 0.6)));

  let main = [];
  let thick = [];
  let stout = null;
  const plates = []; // formene som kan skyggelegges, forfra og bakover
  let solid = []; // de lukkede formene som kan fylles
  if (p.style === 'branches') {
    if (photo) photo.branches = twigs.length;
    if (p.trunk !== 'line') {
      const r = p.thickMm / 2 / perPx;
      stout = solidWood ?? morph(mask, W, H, { open: Math.max(1, r) });
      tidy(stout, W, H, r * r * 40, r * r * 0.5);
      thick = outline(stout, W, H, Math.max(0.9, r * 0.4)).map((pl) => toLine(pl));
    }
    const shape = (t) => smoothPath(t.pts, Math.max(1, p.calmMm / perPx));
    const lines = twigs.map(shape);
    const inStout = (x, y) => stout[Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)))] === 1;
    main = (stout && p.trunk === 'outline' ? divide(lines, (x, y) => !inStout(x, y)).yes : lines).map((pl) => toLine(pl)).filter((pl) => length(pl) >= Math.min(1, p.minTwigMm));
  } else {
    const [close, hole] = [[4.5, Infinity], [1.4, 12], [0.4, 3], [0, 0]][level - 1];
    const least = p.holes && level > 1 ? Math.max(hole, p.minAreaMm2) : Infinity;
    const soft = Math.max(p.roundMm, level === 1 ? 1.2 : 0) / perPx;
    const shapeOf = (mask, W, H, ground) => {
      let shape = mask;
      if (p.minWidthMm > 0 && level > 1) {
        const bone = skeleton(mask, W, H);
        const d = distanceTo((i) => bone[i] === 1, W, H);
        const r = p.minWidthMm / 2 / perPx;
        shape = Uint8Array.from(mask, (v, i) => (v || d[i] <= r ? 1 : 0));
      }
      shape = morph(shape, W, H, { close: close / perPx, open: level === 1 ? 0.8 / perPx : 0 });
      shape.fill(0, ground * W);
      tidy(shape, W, H, area(Math.max(p.minAreaMm2, level === 1 ? 40 : 0)), area(least));
      return shape;
    };
    const rims = (shape, W, H) => outline(shape, W, H, soft).filter((pl) => polygonArea(pl) >= area(Math.min(least, Math.max(0.1, p.minAreaMm2))) * 0.5);
    if (single) {
      // En skog: hvert tre får sitt eget omriss, og trærne foran skjuler dem bak
      const front = new Uint8Array(W * H);
      for (const t of single) {
        const shape = shapeOf(t.mask, t.w, t.h, ground - t.y);
        const lines = rims(shape, t.w, t.h).map((pl) => pl.map(([x, y]) => [x + t.x, y + t.y]));
        solid.push(...lines.map((pl) => toLine(pl)));
        plates.push({ rings: lines.map((pl) => toLine(pl)) });
        main.push(...divide(lines, (x, y) => !front[Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)))], 2).yes.map((pl) => toLine(pl)));
        tidy(shape, t.w, t.h, 0, Infinity); // lysåpningene viser ikke trærne bak, ellers blir det uro
        for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) if (shape[j * t.w + i]) front[(j + t.y) * W + i + t.x] = 1;
      }
      if (p.treeFill !== 'none') solid = rims(front, W, H).map((pl) => toLine(pl));
    } else {
      const shape = shapeOf(mask, W, H, ground);
      if (photo) photo.holes = regions(shape, W, H, 0).edge.filter((e) => !e).length;
      main = rims(shape, W, H).map((pl) => toLine(pl));
    }
  }
  ctx.progress?.(0.8);

  const own = ownFiller(ctx);
  const fills = [];
  if (!solid.length) solid = p.style === 'branches' ? thick : main;
  if (!plates.length && solid.length) plates.push({ rings: solid });
  if (p.treeFill !== 'none' && solid.length) {
    const sp = p.treeFillSpacingMm;
    own.fill({
      to: fills, layer: p.partLayers ? 2 : 0, name: p.partLayers ? 'Fyll' : 'Greiner', color: p.partLayers ? '#8a7a5c' : undefined, rings: solid, pattern: p.treeFill, spacing: sp, angle: (p.treeFillAngleDeg * Math.PI) / 180,
      draw: () => fillRings(solid, { pattern: p.treeFill, spacingMm: sp, angleDeg: p.treeFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.treeFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(p.variation), createNoise(p.variation)),
    });
  }

  // ---------------------------------------------------------------- den fiktive delen
  let fiction = [];
  let extra = [];
  if (fictive(p)) {
    const tools = { rng: createRng(p.variation), noise: createNoise(p.variation) };
    const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
    const near = distanceTo((i) => mask[i] === 1, W, H);
    const cellAt = (x, y) => {
      const px = place.flip ? W - (x - place.x) / perPx : (x - place.x) / perPx;
      const py = (y - place.y) / perPx;
      return px < 0 || py < 0 || px >= W || py >= H ? -1 : Math.floor(py) * W + Math.floor(px);
    };
    const gapTo = (x, y) => {
      const i = cellAt(x, y);
      return i < 0 ? Infinity : near[i] * perPx;
    };
    const inside = (m, x, y) => {
      const i = cellAt(x, y);
      return !!m && i >= 0 && m[i] === 1;
    };
    const floor = place.toMm(0, ground)[1];
    // Endene som treet har fra før, og hvilken vei de peker
    const tips = twigs
      .filter((t) => !t.loop && t.pts.length > 4)
      .map((t) => {
        const e = place.toMm(...t.pts.at(-1));
        const s = place.toMm(...t.pts[Math.max(0, t.pts.length - 9)]);
        return { at: e, dir: Math.atan2(e[1] - s[1], e[0] - s[0]) };
      })
      .filter((t) => t.at[1] < floor - 2 && sheet(...t.at));
    if (p.fiction === 'grow') {
      const start = p.airMm * 1.2;
      const grown = growTwigs({
        ...tools,
        tips: tips.map((t) => ({ ...t, len: p.shootMm * tools.rng.range(0.7, 1.25) })),
        blocked: (x, y) => !sheet(x, y) || y > floor - 1 || (gapTo(x, y) < p.airMm * 0.7 && !tips.some((t) => Math.hypot(t.at[0] - x, t.at[1] - y) < start)),
        angle: habit.angle * 2 * 0.8,
        fantasy: p.fantasy / 100,
        generations: Math.round(p.generations),
        air: p.airMm,
      });
      fiction = grown.lines.map((pl) => simplify(pl, 0.05));
    } else if (p.fiction === 'leaves') {
      const spots = [...tips];
      for (const t of twigs) {
        const every = Math.max(4, (p.leafMm * 0.75) / perPx);
        for (let i = Math.round(every * tools.rng.range(0.6, 1.4)); i < t.pts.length - 2; i += Math.round(every)) {
          if (t.r[i] * 2 * perPx > Math.max(1.4, p.leafMm * 0.22)) continue; // bladene sitter på kvistene, ikke på stammen
          const [a, c] = [place.toMm(...t.pts[Math.max(0, i - 3)]), place.toMm(...t.pts[i + 2])];
          spots.push({ at: place.toMm(...t.pts[i]), dir: Math.atan2(c[1] - a[1], c[0] - a[0]) + (tools.rng.bool(0.5) ? 1 : -1) * 0.8 });
        }
      }
      const got = leaves({ ...tools, spots, size: p.leafMm, form: p.leafForm === 'species' ? leafForm : p.leafForm, density: p.leafDensity, blocked: (x, y) => !sheet(x, y) || y > floor || inside(stout, x, y) });
      fiction = got.rims;
      extra = got.veins;
      if (known) main = cutAway(main, got.rims.map((ring) => ({ ring }))); // bladene dekker kvistene bak
    } else if (p.fiction === 'roots') {
      const source = twigs.filter((t) => t.parent < 0 || t.seen > tall * 0.05).map((t) => toLine(smoothPath(t.pts, 2)));
      const foot = twigs.reduce((a, t) => (t.parent < 0 && (!a || t.len > a.len) ? t : a), null);
      const cx = foot ? place.toMm(...foot.pts[0])[0] : place.x + place.w / 2;
      // Stammen under den nederste store greina har ikke noe motstykke i jorda
      const low = twigs.filter((t) => t.parent >= 0 && t.seen > tall * 0.15).map((t) => floor - place.toMm(...t.pts[0])[1]);
      const bare = low.length ? Math.max(0, Math.min(...low)) : 0;
      fiction = divide(roots(source, { cx, ground: floor, bare, deepest: place.h * (p.rootPct / 100), share: p.rootPct / 100, fantasy: p.fantasy / 100, noise: tools.noise }), (x, y) => sheet(x, y) && y >= floor).yes;
    } else {
      // Ringer i jevn avstand fra treet, ut over arket
      const cell = Math.max(0.4, Math.max(b.w, b.h) / 700);
      const cols = Math.ceil(b.w / cell);
      const rows = Math.ceil(b.h / cell);
      const on = new Uint8Array(cols * rows);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) on[j * cols + i] = gapTo(b.x + (i + 0.5) * cell, b.y + (j + 0.5) * cell) < cell * 0.8 ? 1 : 0;
      const d = distanceTo((i) => on[i] === 1, cols, rows);
      const data = gaussianBlur(d, cols, rows, 1.5);
      for (let n = 1; n <= p.echoCount; n++) {
        const at = (n * p.echoMm) / cell;
        for (const pl of isolines({ cols, rows, data, cellMm: cell, x0: b.x, y0: b.y }, at, { padValue: at * 0.999 })) {
          if (length(pl) < p.echoMm * 2) continue;
          fiction.push(simplify(chaikin(pl, 1), 0.05));
        }
      }
    }
  }
  const layers = [
    { layerIndex: 0, name: p.style === 'branches' ? 'Greiner' : 'Silhuett', polylines: main, ...(photo ? { photo } : {}) },
    { layerIndex: 1, name: 'Stamme og tykke greiner', color: '#5b4636', polylines: thick },
    { layerIndex: 2, name: 'Fyll', color: '#8a7a5c', polylines: fills },
    { layerIndex: 3, name: photo ? 'Fiktiv del' : EXTRA_NAMES[p.fiction], color: p.fiction === 'leaves' ? '#3f7d3a' : '#1f6f8b', polylines: fiction },
    { layerIndex: 4, name: 'Bladnerver', color: '#c9822b', polylines: extra },
    ...shadeLayer(p, () => relief(plates.reverse(), p.style === 'branches' ? {} : { bumps: { size: 5, amount: 1.3, noise: createNoise(p.variation) } }), { layerIndex: 5, seed: p.variation, stems: p.style === 'branches' ? main : [] }),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
