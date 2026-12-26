// generators/beetleTracks.js
// Barkbillespor: gangene under barken etter seks slags barkbiller, tegnet eller lest fra et foto.

import { BEETLE_KINDS, beetleSize, beetleTracks } from '../core/beetleTracks.js';
import { gridSpots } from '../core/gridSpots.js';
import { fillFields, isPhoto, isShaped, naturePattern, photoFields } from '../core/naturePattern.js';
import { createNoise } from '../core/noise.js';
import { surfaceGrows } from '../core/photoSurface.js';
import { simplify } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { cutAway } from '../core/woodDetails.js';
import { isLit, lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';

const LABELS = {
  spruce: 'Stor granbarkbille: to eller tre loddrette ganger',
  star: 'Sekstannet barkbille: ganger som en stjerne',
  hook: 'Stor margborer: én gang med krok, som en spaserstokk',
  gull: 'Liten margborer: på tvers, som en måke i flukt',
  birch: 'Bjørkesplintborer: én gang med lufthull',
  elm: 'Almesplintborer: korte ganger med larver i vifte',
  mixed: 'Ulike barkbiller på samme ark',
};

export const meta = {
  id: 'beetleTracks',
  name: 'Barkbillespor',
  category: 'Natur og kultur',
  maxLayers: 7, // også «Lys og skygge»
  seedless: true, // «Variant av sporene» bestemmer i stedet
  usesImage: isPhoto,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Granbarkbille', params: {} },
    { name: 'Stjernen', params: { species: 'star' } },
    { name: 'Bjørkebark', params: { species: 'birch' } },
    { name: 'Seks slags spor', params: { species: 'mixed', count: 6 } },
    { name: 'Tett angrep', params: { species: 'spruce', count: 9, airPct: 0 } },
    { name: 'Ganger som krøller', params: { species: 'star', fantasy: 80 } },
    { name: 'Eget foto av spor', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Sporene kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'species', label: 'Slags barkbille', type: 'select', options: [...BEETLE_KINDS, 'mixed'], labels: LABELS, default: 'spruce', onPick: { mixed: { count: { min: 6 } } }, showIf: isShaped, help: 'Hunnen gnager den tykke morgangen. Larvene gnager de tynne gangene ut fra den, og gangene blir bredere når larvene vokser. Antall og mål er anslag.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: morgangen og annenhver larvegang', 2: 'Nivå 2: alle larvegangene', 3: 'Nivå 3: også kammeret der larven blir voksen', 4: 'Nivå 4: også fibrene i veden' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store ark.',
    },
    { key: 'count', label: 'Antall gangsystemer', type: 'range', min: 1, max: 40, step: 1, default: 1, showIf: isShaped },
    { key: 'reachPct', label: 'Lengde på larvegangene (%)', type: 'range', min: 10, max: 200, step: 5, default: 100, showIf: isShaped },
    { key: 'larvaePct', label: 'Antall larver (%)', type: 'range', min: 20, max: 160, step: 5, default: 100, showIf: isShaped },
    { key: 'trackVariation', label: 'Variant av sporene', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: isShaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped, help: 'Morgangene ruller seg sammen, og larvegangene virvler.' },

    { type: 'heading', label: 'Form på gangene' },
    { key: 'arms', label: 'Antall morganger (0 = som hos arten)', type: 'range', min: 0, max: 12, step: 1, default: 0, showIf: isShaped },
    { key: 'trackStyle', label: 'Gangene tegnes som', type: 'select', options: ['outline', 'single'], labels: { outline: 'Omriss, som kan fylles', single: 'Enkle streker' }, default: 'outline', showIf: isShaped },
    { key: 'wildPct', label: 'Hvor mye larvene bukter seg (%)', type: 'range', min: 0, max: 100, step: 1, default: 30, showIf: isShaped },
    { key: 'crossPct', label: 'Larver som krysser andre ganger (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped, help: 'I naturen viker larvene for hverandre, så gangene sjelden krysser.' },
    { key: 'fibreDeg', label: 'Retning på fibrene i veden (°)', type: 'range', min: -90, max: 90, step: 1, default: 0, showIf: isShaped, help: '0 er loddrett, som i et stående tre.' },
    { key: 'fibreMm', label: 'Avstand mellom fibrene (mm)', type: 'range', min: 0.8, max: 12, step: 0.1, default: 2.5, showIf: (p) => isShaped(p) && p.detail === '4' },
    { key: 'airPct', label: 'Luft mellom gangsystemene (%)', type: 'range', min: 0, max: 60, step: 1, default: 8, showIf: (p) => isShaped(p) && p.count > 1 },

    ...photoFields({ heading: 'Lese sporene i fotoet', grow: 'Fiktiv del: nye ganger utenfor fotoet' }),
    ...lightFields((p) => isPhoto(p) || p.trackStyle === 'outline'),
    ...fillFields('trackFill', { when: (p) => isPhoto(p) || p.trackStyle === 'outline' }),
  ],
};

function make(p, b, { alone }) {
  const seed = Math.round(p.trackVariation) * 71;
  const [rng, noise] = [createRng(seed), createNoise(seed)];
  const level = Number(p.detail);
  const n = alone ? 1 : Math.round(p.count);
  const angle = (p.fibreDeg * Math.PI) / 180;
  const kinds = Array.from({ length: n }, (_, i) => (p.species === 'mixed' ? BEETLE_KINDS[(i + Math.round(p.trackVariation) - 1) % BEETLE_KINDS.length] : p.species));
  const reach = p.reachPct / 100;
  // Plassen et system trenger når veden står på skrå
  const need = kinds.map((k) => {
    const [w, h] = beetleSize(k).map((v) => 1 + (v - 1) * (0.4 + 0.6 * Math.max(0.5, reach)));
    const [c, s] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
    return [w * c + h * s, w * s + h * c];
  });
  const mean = need.reduce((m, q) => m + q[1] / q[0], 0) / n;
  const spots = gridSpots(b, n, mean, 1 - (n > 1 ? p.airPct / 100 : 0));
  const systems = kinds.map((kind, i) => {
    const size = Math.min(spots[i].w / need[i][0], spots[i].h / need[i][1]);
    // Et par ganger på hver side av kammeret gir litt uro i rekkene
    const nudge = n > 1 ? size * 0.08 : 0;
    return { kind, x: spots[i].x + rng.range(-nudge, nudge), y: spots[i].y + rng.range(-nudge, nudge), size, angle: angle + rng.range(-0.05, 0.05), arms: p.arms };
  });
  const single = p.trackStyle === 'single';
  const out = beetleTracks(systems, {
    level, reach, density: p.larvaePct / 100, wild: p.wildPct / 100, fantasy: p.fantasy / 100, crossing: p.crossPct / 100, asLines: single,
    inside: (x, y) => x > b.x + 0.5 && y > b.y + 0.5 && x < b.x + b.w - 0.5 && y < b.y + b.h - 0.5, rng, noise,
  });
  const fibres = [];
  if (level > 3) {
    const far = Math.hypot(b.w, b.h) / 2;
    const [cx, cy, c, s] = [b.x + b.w / 2, b.y + b.h / 2, Math.cos(angle), Math.sin(angle)];
    for (let u = -far; u < far; u += p.fibreMm) {
      let v = -far + rng.range(0, 30);
      while (v < far) {
        const long = rng.range(20, 90);
        const pl = [];
        for (let k = 0; k <= long; k += 3) {
          const x = u + p.fibreMm * 1.6 * noise.simplex2(u / 40, (v + k) / 90);
          pl.push([cx + x * c - (v + k) * s, cy + x * s + (v + k) * c]);
        }
        fibres.push(simplify(pl, 0.03));
        v += long + rng.range(2, 16);
      }
    }
  }
  return { mothers: out.mothers, larvae: out.larvae, small: [...out.pupae, ...out.holes], fibres: single ? fibres : cutAway(fibres, out.rings.map((ring) => ({ ring })), 1.5), cells: out.rings.map((r) => [r]), solids: isLit(p) && !single ? relief(out.rings.map((r) => ({ rings: [r] })), { sign: -1 }) : [] };
}

export const generate = naturePattern({
  parts: [['mothers', 'Morganger'], ['larvae', 'Larveganger', '#8a5a34'], ['small', 'Hull og kammer', '#5a4636'], ['fibres', 'Fibrer i veden', '#c0a27c']],
  make, kind: 'beetle', photoRelief: { sign: -1 }, fillKey: 'trackFill', seedKey: 'trackVariation',
});
