// generators/treeCrown.js
// Trekroner fra foto. Treet skilles fra himmelen, og tegnes som greinverk (én strek per grein, tykke greiner
// som kontur) eller som silhuett med lysåpninger, klar for penn eller skjæremaskin.

import { distanceTo, groundRow, growthHabit, mainTree, morph, readBranches, regions, skeleton, smoothPath, tidy, treeness } from '../core/treePhoto.js';
import { growTwigs, leaves, roots } from '../core/treeFiction.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';
import { divide } from '../core/woodFiction.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { isolines, polygonArea } from '../core/marchingSquares.js';
import { fillRings, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';
import { chaikin, length, simplify } from '../core/polyline.js';

const fictive = (p) => (p.fiction ?? 'none') !== 'none';

export const meta = {
  id: 'treeCrown',
  name: 'Trekroner fra foto',
  category: 'Natur og kultur',
  usesImage: true,
  seedless: true,
  wholeSheet: fictive,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Vintertre med greiner', params: {} },
    { name: 'Løvtre som silhuett', params: { style: 'silhouette' } },
    { name: 'Fylt silhuett', params: { style: 'silhouette', treeFill: 'parallel' } },
    { name: 'Nye blader på greinene', params: { fiction: 'leaves' } },
    { name: 'Tre med røtter', params: { fiction: 'roots' } },
  ],
  params: [
    { key: 'style', label: 'Tegn treet som', type: 'select', options: ['branches', 'silhouette'], labels: { branches: 'Greinverk: én strek per grein (uten blader)', silhouette: 'Silhuett: omriss med lysåpninger (med blader)' }, default: 'branches' },
    {
      key: 'detail',
      label: 'Detaljnivå',
      type: 'select',
      options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare hovedformen', 2: 'Nivå 2: store greiner og åpninger', 3: 'Nivå 3: de fleste greiner og åpninger', 4: 'Nivå 4: alle kvister og bladkanter' },
      default: '3',
    },

    { type: 'heading', label: 'Greinverk' },
    { key: 'trunk', label: 'Stamme og tykke greiner', type: 'select', options: ['outline', 'both', 'line'], labels: { outline: 'Kontur', both: 'Kontur og midtlinje', line: 'Bare midtlinje' }, default: 'outline', showIf: { style: 'branches' } },
    { key: 'thickMm', label: 'Kontur fra tykkelse (mm)', type: 'range', min: 0.5, max: 12, step: 0.1, default: 1.8, showIf: { style: 'branches', trunk: '!line' }, help: 'Greiner som er tykkere enn dette, tegnes med kontur. Tynnere greiner blir én strek.' },
    { key: 'minTwigMm', label: 'Korteste kvist (mm)', type: 'range', min: 0.5, max: 40, step: 0.1, default: 1.5, showIf: { style: 'branches' } },
    { key: 'calmMm', label: 'Glatt greinene (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.6, showIf: { style: 'branches' } },

    { type: 'heading', label: 'Silhuett' },
    { key: 'holes', label: 'Tegn lysåpninger', type: 'checkbox', default: true, showIf: { style: 'silhouette', detail: ['2', '3', '4'] } },
    { key: 'minAreaMm2', label: 'Minste åpning og flekk (mm²)', type: 'range', min: 0, max: 60, step: 0.1, default: 1.5, help: 'Mindre lysprikker og løvfliser tas bort. Sett den høyere for skjæremaskin, så papiret ikke rives opp.' },
    { key: 'minWidthMm', label: 'Tynneste grein i silhuetten (mm)', type: 'range', min: 0, max: 5, step: 0.05, default: 0.5, showIf: { style: 'silhouette' }, help: 'Tynnere greiner gjøres så brede at de holder når silhuetten skjæres ut.' },
    { key: 'roundMm', label: 'Glatt omrisset (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.3, showIf: { style: 'silhouette' } },

    { type: 'heading', label: 'Fyll' },
    { key: 'treeFill', label: 'Fyll i treet', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none', help: 'Lysåpningene blir stående tomme. I greinverk fylles stammen og de tykke greinene.' },
    { key: 'treeFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 1, showIf: { treeFill: '!none' } },
    { key: 'treeFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { treeFill: '!none' } },

    { type: 'heading', label: 'Skille treet fra himmelen' },
    { key: 'threshold', label: 'Hvor mye som regnes som tre', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, help: 'Høyere verdi tar med blekere kvister og blader. Lavere verdi tar bort skyer og støy.' },
    { key: 'twigLift', label: 'Løft tynne kvister', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'channel', label: 'Les himmelen i', type: 'select', options: ['auto', 'b', 'grey'], labels: { auto: 'Velg selv det som skiller best', b: 'Blå kanal', grey: 'Gråtoner' }, default: 'auto', help: 'Himmelen er oftest lys i den blå kanalen, mens blader og bark er mørke.' },
    { key: 'lightTree', label: 'Treet er lysere enn himmelen', type: 'checkbox', default: false },
    { key: 'onlyMain', label: 'Bare det største treet', type: 'checkbox', default: true },
    { key: 'ground', label: 'Kutt marka nederst', type: 'checkbox', default: true, help: 'Gjelder når marka dekker nesten hele bredden av bildet.' },
    { key: 'cutBottomPct', label: 'Kutt mer nederst (%)', type: 'range', min: 0, max: 60, step: 0.5, default: 0 },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    {
      key: 'fiction',
      label: 'Tegningen viser',
      type: 'select',
      options: ['none', 'grow', 'leaves', 'roots', 'echo'],
      labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: kvistene vokser videre', leaves: 'Fiktiv del: treet får blader', roots: 'Fiktiv del: røtter som speiler kronen', echo: 'Fiktiv del: ringer rundt kronen' },
      default: 'none',
      help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.',
    },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 25, showIf: { fiction: ['grow', 'roots'] }, help: '0 gir en naturlig fortsettelse. Høyere verdi gir krøller og slyng.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 75, showIf: { fiction: '!none' } },
    { key: 'shootMm', label: 'Lengde på nye skudd (mm)', type: 'range', min: 2, max: 60, step: 0.5, default: 11, showIf: { fiction: 'grow' } },
    { key: 'generations', label: 'Antall forgreininger', type: 'range', min: 1, max: 7, step: 1, default: 3, showIf: { fiction: 'grow' } },
    { key: 'airMm', label: 'Luft mellom kvistene (mm)', type: 'range', min: 0.4, max: 8, step: 0.1, default: 1.4, showIf: { fiction: 'grow' } },
    { key: 'leafForm', label: 'Bladform', type: 'select', options: ['oval', 'birch', 'willow', 'heart'], labels: { oval: 'Ovalt blad', birch: 'Spisst blad, som bjørk', willow: 'Smalt blad, som pil', heart: 'Hjerteformet blad, som lind' }, default: 'birch', showIf: { fiction: 'leaves' } },
    { key: 'leafMm', label: 'Bladlengde (mm)', type: 'range', min: 1.5, max: 25, step: 0.1, default: 5, showIf: { fiction: 'leaves' } },
    { key: 'leafDensity', label: 'Hvor mange blader', type: 'range', min: 0.05, max: 1, step: 0.01, default: 0.8, showIf: { fiction: 'leaves' } },
    { key: 'rootPct', label: 'Dybde på røttene (%)', type: 'range', min: 10, max: 100, step: 1, default: 45, showIf: { fiction: 'roots' } },
    { key: 'echoMm', label: 'Avstand mellom ringene (mm)', type: 'range', min: 0.8, max: 20, step: 0.1, default: 3, showIf: { fiction: 'echo' } },
    { key: 'echoCount', label: 'Antall ringer', type: 'range', min: 1, max: 80, step: 1, default: 12, showIf: { fiction: 'echo' } },
    { key: 'variation', label: 'Variant av den fiktive delen', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: { fiction: ['grow', 'leaves', 'roots'] } },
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
  const p = ctx.params;
  const img = ctx.imageSampler;
  const b = ctx.boundsMm;
  const { width: W, height: H } = img;
  const level = Number(p.detail);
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
  ctx.progress?.(0.5);

  const photo = { place: { x: place.x, y: place.y, w: place.w, h: place.h, flip: place.flip }, tree: true, channel, clarity, branches: 0, holes: 0, ground: ground < H };
  const toLine = (pts, tol = 0.04) => simplify(pts.map((q) => place.toMm(...q)), tol);
  const needTwigs = p.style === 'branches' || p.fiction === 'grow' || p.fiction === 'leaves' || p.fiction === 'roots';
  let twigs = needTwigs ? readBranches(mask, W, H) : [];
  const habit = growthHabit(twigs);
  const tall = twigs.length ? twigs.reduce((m, t) => Math.max(m, t.len), 0) : 0;
  const shortest = Math.max(p.style === 'branches' ? p.minTwigMm / perPx : 2, tall * [0.2, 0.09, 0.028, 0][level - 1]);
  // En kvist som bare er en rest av en løkke rundt en lysåpning, må være tydelig lengre
  twigs = twigs.filter((t) => (t.parent < 0 ? t.len >= shortest : t.seen >= shortest * (t.loop ? 2 : 1) && t.seen > t.r[0] * 0.6));

  let main = [];
  let thick = [];
  let stout = null;
  if (p.style === 'branches') {
    photo.branches = twigs.length;
    if (p.trunk !== 'line') {
      const r = p.thickMm / 2 / perPx;
      stout = morph(mask, W, H, { open: Math.max(1, r) });
      tidy(stout, W, H, r * r * 40, r * r * 0.5);
      thick = outline(stout, W, H, Math.max(0.9, r * 0.4)).map((pl) => toLine(pl));
    }
    const shape = (t) => smoothPath(t.pts, Math.max(1, p.calmMm / perPx));
    const lines = twigs.map(shape);
    const inStout = (x, y) => stout[Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)))] === 1;
    main = (stout && p.trunk === 'outline' ? divide(lines, (x, y) => !inStout(x, y)).yes : lines).map((pl) => toLine(pl)).filter((pl) => length(pl) >= Math.min(1, p.minTwigMm));
  } else {
    const [close, hole] = [[4.5, Infinity], [1.4, 12], [0.4, 3], [0, 0]][level - 1];
    let shape = mask;
    if (p.minWidthMm > 0 && level > 1) {
      const bone = skeleton(mask, W, H);
      const d = distanceTo((i) => bone[i] === 1, W, H);
      const r = p.minWidthMm / 2 / perPx;
      shape = Uint8Array.from(mask, (v, i) => (v || d[i] <= r ? 1 : 0));
    }
    shape = morph(shape, W, H, { close: close / perPx, open: level === 1 ? 0.8 / perPx : 0 });
    shape.fill(0, ground * W);
    const least = p.holes && level > 1 ? Math.max(hole, p.minAreaMm2) : Infinity;
    tidy(shape, W, H, area(Math.max(p.minAreaMm2, level === 1 ? 40 : 0)), area(least));
    const holes = regions(shape, W, H, 0);
    photo.holes = holes.edge.filter((e) => !e).length;
    const soft = Math.max(p.roundMm, level === 1 ? 1.2 : 0) / perPx;
    main = outline(shape, W, H, soft).filter((pl) => polygonArea(pl) >= area(Math.min(least, Math.max(0.1, p.minAreaMm2))) * 0.5).map((pl) => toLine(pl));
  }
  ctx.progress?.(0.8);

  const own = ownFiller(ctx);
  const fills = [];
  const solid = p.style === 'branches' ? thick : main;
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
      const got = leaves({ ...tools, spots, size: p.leafMm, form: p.leafForm, density: p.leafDensity, blocked: (x, y) => !sheet(x, y) || y > floor || inside(stout, x, y) });
      fiction = got.rims;
      extra = got.veins;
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
    { layerIndex: 0, name: p.style === 'branches' ? 'Greiner' : 'Silhuett', polylines: main, photo },
    { layerIndex: 1, name: 'Stamme og tykke greiner', color: '#5b4636', polylines: thick },
    { layerIndex: 2, name: 'Fyll', color: '#8a7a5c', polylines: fills },
    { layerIndex: 3, name: 'Fiktiv del', color: p.fiction === 'leaves' ? '#3f7d3a' : '#1f6f8b', polylines: fiction },
    { layerIndex: 4, name: 'Bladnerver', color: '#c9822b', polylines: extra },
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
