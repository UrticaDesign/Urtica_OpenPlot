// core/penTypes.js
// Penntyper og dypping i maling. DOM-fri.
//
// Penntypen kan påvirke designet (kan slås av):
//  - korte streker fjernes der pennen likevel bare lager en klatt
//  - retningen på strøket (pensel og dyppepenn trekkes, de skyves ikke)
//  - flere strøk på samme linje (blyant, akvarell)
//  - startsløyfe for kulepenn (får blekket til å flyte)
//  - advarsel når linjene ligger tettere enn pennen er bred
// Dypping: pennen kjøres til kar med vann og maling innenfor arket, etter en
// valgt strekklengde og ved start av hvert lag.

export const PEN_TYPES = {
  none: { label: 'Ingen tilpasning (av)', width: null },
  ballpoint: { label: 'Kulepenn', width: 0.35, minStroke: 0.3, passes: 1, reverse: true, bleed: 0, flourish: 0, help: 'Tåler høy fart og tett skravering. Kan hoppe over i starten: prøv en liten startsløyfe. iDraw: hastighet 25–40 %, lett trykk.' },
  fineliner: { label: 'Fineliner (0,1–0,8)', width: 0.3, minStroke: 0.2, passes: 1, reverse: true, bleed: 0.1, help: 'Jevn, skarp strek. Liker glatt papir. Hold farten moderat så streken ikke blir tynn.' },
  gel: { label: 'Gelpenn (også hvit og metallic)', width: 0.5, minStroke: 0.4, passes: 1, reverse: true, bleed: 0.05, help: 'Dekkende, fin på mørkt papir. Tørker sakte: la lagene tørke før neste lag.' },
  marker: { label: 'Tusj / sprittusj', width: 0.8, minStroke: 0.8, passes: 1, reverse: true, bleed: 0.35, help: 'Blør og flyter ut. Linjene bør ligge minst én pennebredde fra hverandre. Rask fart gir jevnere strek.' },
  brushpen: { label: 'Penselpenn', width: 1.5, minStroke: 1.2, passes: 1, reverse: false, bleed: 0.15, help: 'Strøket blir bredere jo lenger ned pennen går. Trekk strøkene i én retning. Senk pennen litt mer i iDraw for bredere strek.' },
  pencil: { label: 'Blyant / fargeblyant', width: 0.4, minStroke: 0.2, passes: 2, reverse: true, bleed: 0, help: 'Svak strek: tegn hver linje to eller tre ganger. Spiss blyanten mellom lagene.' },
  fountain: { label: 'Fyllepenn', width: 0.5, minStroke: 0.5, passes: 1, reverse: false, bleed: 0.15, help: 'Spissen må gå forover. Tegn ikke baklengs, og hold farten jevn.' },
  dip: { label: 'Dyppepenn (stålpenn med blekk)', width: 0.5, minStroke: 0.6, passes: 1, reverse: false, bleed: 0.15, dip: true, dipEvery: 60, help: 'Må dyppes ofte (ca. 4–8 cm strek). Trekk pennen mot deg, ikke skyv. Slå på dypping under.' },
  brush: { label: 'Pensel med akvarell eller blekk', width: 3, minStroke: 2, passes: 1, reverse: false, bleed: 0.4, dip: true, dipEvery: 150, help: 'Dypp i vann og maling. Senk pennen bare litt, så penselen ikke presses flat. Bruk tykt akvarellpapir som er tapet fast.' },
};
export const PEN_TYPE_IDS = Object.keys(PEN_TYPES);
export const PEN_TYPE_LABELS = Object.fromEntries(PEN_TYPE_IDS.map((k) => [k, PEN_TYPES[k].label]));
export const PEN_TYPE_HELP = Object.fromEntries(PEN_TYPE_IDS.map((k) => [k, PEN_TYPES[k].help || 'Pennen påvirker ikke designet.']));

const penOn = (g) => g.penType && g.penType !== 'none' && g.penTypeAffects !== false;

/** Optimaliseringen må ikke snu strøk for penner som bare kan trekkes. */
/** Valgt strekretning: penntypens retning når den er satt, ellers den felles i Plotter-optimalisering. */
export function strokeDirectionOf(g) {
  if (penOn(g) && g.penStrokeDirection && g.penStrokeDirection !== 'any') return g.penStrokeDirection;
  return g.strokeDirection || 'any';
}

export function penAllowsReverse(g) {
  // Med fast strekretning må optimaliseringen ikke snu strekene tilbake
  if (strokeDirectionOf(g) !== 'any') return false;
  if (!penOn(g)) return g.allowReverse !== false;
  return g.allowReverse !== false && PEN_TYPES[g.penType]?.reverse !== false;
}

/** Før optimaliseringen: fjern for korte strøk og legg strøkene i valgt retning. */
export function applyPenBefore(layers, g) {
  const dir = strokeDirectionOf(g);
  if (!penOn(g) && dir === 'any') return layers;
  const minLen = penOn(g) ? (g.penMinStrokeMm ?? PEN_TYPES[g.penType]?.minStroke ?? 0) : 0;
  return layers.map((l) => {
    let pls = l.polylines.filter((pl) => pl.length >= 2 && (minLen <= 0 || lengthOf(pl) >= minLen || isTinyMark(pl)));
    if (dir !== 'any') pls = pls.map((pl) => orient(pl, dir));
    return { ...l, polylines: pls };
  });
}

// Prikker (tegnet som bitte små sirkler eller streker) beholdes: de er meningen
function isTinyMark(pl) {
  return pl.length >= 4 && Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) < 0.05;
}

function orient(pl, dir) {
  const a = pl[0], z = pl[pl.length - 1];
  const dx = z[0] - a[0], dy = z[1] - a[1];
  let want;
  if (dir === 'down') want = dy >= 0;
  else if (dir === 'right') want = dx >= 0;
  else if (dir === 'down-right') want = dx + dy >= 0;
  else if (dir === 'up') want = dy <= 0;
  else if (dir === 'left') want = dx <= 0;
  else want = true;
  return want ? pl : pl.slice().reverse();
}

/**
 * Etter optimaliseringen: flere strøk, startsløyfe og dypping.
 * Returnerer { layers, dips, notes }.
 */
export function applyPenAfter(layers, g, paper) {
  const notes = [];
  let dips = 0;
  if (!penOn(g) && !g.dipEnabled) return { layers, dips, notes };
  const type = PEN_TYPES[g.penType] || {};
  const passes = penOn(g) ? Math.max(1, Math.round(g.penPasses ?? type.passes ?? 1)) : 1;
  const flourish = penOn(g) ? Math.max(0, g.penStartFlourishMm ?? 0) : 0;
  const rev = penAllowsReverse(g);
  let out = layers.map((l) => {
    let pls = l.polylines;
    if (passes > 1) {
      const next = [];
      for (const pl of pls) {
        for (let k = 0; k < passes; k++) next.push(rev && k % 2 === 1 ? pl.slice().reverse() : pl);
      }
      // Etter hverandre uten løft når endene møtes (frem og tilbake)
      pls = rev ? mergeTouching(next) : next;
    }
    if (flourish > 0) pls = pls.map((pl) => addFlourish(pl, flourish));
    return { ...l, polylines: pls };
  });

  if (penOn(g) && (type.bleed ?? 0) > 0 && g.penType !== 'brush' && g.penType !== 'brushpen') {
    const crowd = crowdedShare(out, g.penWidthMm ?? type.width ?? 0.5);
    if (crowd > 0.15)
      notes.push(`Omtrent ${Math.round(crowd * 100)} % av strekene ligger tettere enn pennen er bred. ${type.label} vil flyte sammen der. Øk avstanden mellom linjene eller velg en tynnere penn.`);
  }

  if (g.dipEnabled) {
    const wells = dipWells(g, paper, layers);
    notes.push(...wells.notes);
    if (wells.list.length) {
      const res = insertDips(out, g, wells.list);
      out = res.layers;
      dips = res.dips;
      if (g.dipGuideLayer) {
        const guide = wells.list.flatMap((w) => wellOutline(w));
        out = out.concat([{ layerIndex: Math.min(11, out.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1), name: 'Plassering av kar (tegn først med blyant)', color: '#6aa0ff', polylines: guide, plotFirst: g.dipGuideFirst !== false, isGuide: true }]);
      }
    }
  }
  if (g.dipEnabled) {
    // Maling: lyse farger først, pause før hvert lag (tørking) og lavere fart, som merker i lagnavnet
    const speed = Math.round(g.paintSpeedPct ?? 0);
    out = out.map((l) => (l.isGuide ? l : { ...l, lightFirst: g.paintLightFirst !== false, pauseBefore: !!g.paintDryPause, speedPct: speed > 0 ? speed : 0 }));
  }
  if (penOn(g) && (g.penType === 'brush' || g.penType === 'brushpen')) {
    const crowd = crowdedShare(out.filter((l) => !l.isGuide), Math.max(1, g.penWidthMm ?? type.width ?? 1.5));
    if (crowd > 0.15) notes.push(`Omtrent ${Math.round(crowd * 100)} % av strøkene ligger tettere enn penselen er bred. Øk avstanden mellom linjene, ellers flyter malingen sammen.`);
  }
  return { layers: out, dips, notes };
}

function mergeTouching(pls) {
  const out = [];
  for (const pl of pls) {
    const prev = out[out.length - 1];
    if (prev) {
      const a = prev[prev.length - 1], b = pl[0];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) {
        out[out.length - 1] = prev.concat(pl.slice(1));
        continue;
      }
    }
    out.push(pl.slice());
  }
  return out;
}

// Liten sløyfe før streken starter (kulepenn): en sirkel som starter og slutter i startpunktet
function addFlourish(pl, r) {
  if (pl.length < 2) return pl;
  const [a, b] = pl;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L; // vinkelrett på streken
  const cx = a[0] + nx * r, cy = a[1] + ny * r;
  const t0 = Math.atan2(a[1] - cy, a[0] - cx);
  const n = 12;
  const loop = [];
  for (let i = 0; i < n; i++) {
    const t = t0 + (i / n) * Math.PI * 2;
    loop.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
  }
  return loop.concat(pl);
}

// Andel av punktene som har en annen strek nærmere enn pennebredden
export function crowdedShare(layers, width) {
  const cell = Math.max(0.2, width);
  let total = 0, crowded = 0;
  for (const l of layers) {
    const grid = new Map();
    const samples = [];
    l.polylines.forEach((pl, id) => {
      let acc = 0;
      for (let i = 1; i < pl.length; i++) {
        const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
        acc += d;
        if (acc < width * 2) continue;
        acc = 0;
        const p = pl[i];
        samples.push([p[0], p[1], id]);
        const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push([p[0], p[1], id]);
      }
    });
    const step = Math.max(1, Math.floor(samples.length / 4000));
    for (let s = 0; s < samples.length; s += step) {
      const [x, y, id] = samples[s];
      total++;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
      let hit = false;
      for (let dx = -1; dx <= 1 && !hit; dx++)
        for (let dy = -1; dy <= 1 && !hit; dy++)
          for (const q of grid.get(`${gx + dx},${gy + dy}`) || [])
            if (q[2] !== id && Math.hypot(q[0] - x, q[1] - y) < width * 0.9) {
              hit = true;
              break;
            }
      if (hit) crowded++;
    }
  }
  return total ? crowded / total : 0;
}

// ---------------------------------------------------------------- dyppekar

/**
 * Plasserer karene innenfor arket. Returnerer { list: [{x,y,r,kind,label,layer}], notes }.
 * kind: 'water' | 'paint'. Ett malingskar per lag når dipPaintPerLayer er på.
 */
export function dipWells(g, paper, layers = []) {
  const notes = [];
  const d = Math.max(8, g.dipWellSizeMm ?? 30);
  const r = d / 2;
  const gap = Math.max(0, g.dipWellGapMm ?? 6);
  const layerIds = [...new Set(layers.filter((l) => l.polylines.length && !l.isGuide && !l.screenOnly && !/^Plassering av kar/.test(l.name || '')).map((l) => l.layerIndex))].sort((a, b) => a - b);
  const kinds = [];
  if (g.dipWater) kinds.push({ kind: 'water', label: 'Vann' });
  if (g.dipPaintPerLayer && layerIds.length > 1) layerIds.forEach((li, k) => kinds.push({ kind: 'paint', label: `Maling ${k + 1} (lag ${li + 1})`, layer: li }));
  else kinds.push({ kind: 'paint', label: 'Maling / blekk', layer: null });

  const W = paper.widthMm, H = paper.heightMm, b = paper.boundsMm;
  const place = g.dipWellPlacement || 'top';
  const len = kinds.length * d + (kinds.length - 1) * gap;
  const list = [];
  let x0, y0, horizontal = true;
  if (place === 'custom') {
    x0 = g.dipWellXmm ?? 20;
    y0 = g.dipWellYmm ?? 20;
    horizontal = (g.dipWellRow || 'horizontal') === 'horizontal';
  } else if (place === 'top' || place === 'bottom') {
    const zone = place === 'top' ? b.y : H - (b.y + b.h);
    x0 = (W - len) / 2 + r;
    y0 = place === 'top' ? zone / 2 : b.y + b.h + zone / 2;
    if (zone < d + 4) notes.push(`Margen ${place === 'top' ? 'øverst' : 'nederst'} er ${zone.toFixed(0)} mm, men karene trenger minst ${(d + 4).toFixed(0)} mm. Øk margen eller velg mindre kar.`);
  } else {
    horizontal = false;
    const zone = place === 'left' ? b.x : W - (b.x + b.w);
    x0 = place === 'left' ? zone / 2 : b.x + b.w + zone / 2;
    y0 = (H - len) / 2 + r;
    if (zone < d + 4) notes.push(`Margen ${place === 'left' ? 'til venstre' : 'til høyre'} er ${zone.toFixed(0)} mm, men karene trenger minst ${(d + 4).toFixed(0)} mm. Øk margen eller velg mindre kar.`);
  }
  kinds.forEach((k, i) => {
    const x = horizontal ? x0 + i * (d + gap) : x0;
    const y = horizontal ? y0 : y0 + i * (d + gap);
    list.push({ ...k, x, y, r });
  });
  let moved = false;
  for (const w of list) {
    // Fase 12: karene (og avstrykingen) holdes alltid innenfor arket, så pennen aldri kjører utenfor kanten
    const m = 1;
    const nx = Math.max(w.r + m, Math.min(W - w.r - m, w.x));
    const ny = Math.max(w.r + m, Math.min(H - w.r - m, w.y));
    if (Math.abs(nx - w.x) > 1e-6 || Math.abs(ny - w.y) > 1e-6) moved = true;
    w.x = nx;
    w.y = ny;
  }
  if (moved) notes.push('Karene fikk ikke plass helt ute ved kanten og er flyttet innover på arket. Øk margen eller velg mindre kar.');
  for (const w of list) {
    const ox = Math.max(0, Math.min(w.x + w.r, b.x + b.w) - Math.max(w.x - w.r, b.x));
    const oy = Math.max(0, Math.min(w.y + w.r, b.y + b.h) - Math.max(w.y - w.r, b.y));
    if (ox > 0 && oy > 0) {
      notes.push(`«${w.label}» overlapper tegneområdet. Øk margen der karene står, eller flytt dem.`);
      break;
    }
  }
  return { list, notes };
}

function wellOutline(w) {
  const circ = [];
  for (let i = 0; i <= 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    circ.push([w.x + Math.cos(t) * w.r, w.y + Math.sin(t) * w.r]);
  }
  const c = Math.min(3, w.r * 0.2);
  return [circ, [[w.x - c, w.y], [w.x + c, w.y]], [[w.x, w.y - c], [w.x, w.y + c]]];
}

/** Bevegelsen i et kar (pennen nede). */
function dipMotion(w, g) {
  const motion = g.dipMotion || 'circle';
  const reps = Math.max(1, Math.round(g.dipRepeats ?? 2));
  const rr = w.r * 0.45;
  const pts = [];
  if (motion === 'dip') {
    // ned og opp: en bitte liten strek midt i karet
    for (let k = 0; k < reps; k++) pts.push([[w.x, w.y], [w.x + 0.2, w.y]]);
    return pts;
  }
  if (motion === 'zigzag') {
    const line = [];
    for (let k = 0; k <= reps * 2; k++) line.push([w.x + (k % 2 ? rr : -rr), w.y + (k / (reps * 2) - 0.5) * rr]);
    pts.push(line);
  } else {
    const line = [];
    const n = 24 * reps;
    for (let i = 0; i <= n; i++) {
      const t = (i / 24) * Math.PI * 2;
      line.push([w.x + Math.cos(t) * rr, w.y + Math.sin(t) * rr]);
    }
    pts.push(line);
  }
  // Avstryk: trekk penselen ut mot kanten av karet så overskuddet blir igjen
  if (g.dipWipe && w.kind === 'paint') pts.push([[w.x, w.y], [w.x, w.y - w.r * 0.85]]);
  return pts;
}

/** Setter inn dypping i hvert lag: ved start og når strekklengden er brukt opp. */
function insertDips(layers, g, wells) {
  const every = Math.max(5, g.dipEveryMm ?? 120);
  const seq = g.dipSequence || 'paint';
  const water = wells.find((w) => w.kind === 'water');
  let dips = 0;
  const out = layers.map((l) => {
    if (!l.polylines.length || l.name === 'Plassering av kar (tegn først med blyant)') return l;
    const paint = wells.find((w) => w.kind === 'paint' && (w.layer === l.layerIndex || w.layer == null)) || wells.find((w) => w.kind === 'paint');
    // Blekk-gradering: etter malingsdyppet kommer bare vanndypp, så blekket blir lysere og lysere
    const grad = water ? Math.max(0, Math.round(g.dipGradientSteps ?? 0)) : 0;
    let k = 0;
    const dipNow = (first) => {
      dips++;
      const res = [];
      if (grad > 0 && !first && k++ % (grad + 1) !== grad) {
        res.push(...dipMotion(water, g));
        return res;
      }
      if (grad > 0 && !first) k = 0;
      if (water && (seq === 'water-paint' || (seq === 'rinse-on-layer' && first))) res.push(...dipMotion(water, g));
      if (paint) res.push(...dipMotion(paint, g));
      return res;
    };
    const pls = [...dipNow(true)];
    let left = every;
    for (const pl of l.polylines) {
      let cur = [pl[0]];
      for (let i = 1; i < pl.length; i++) {
        const a = cur[cur.length - 1], b = pl[i];
        let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        let from = a;
        while (d > left) {
          const f = left / d;
          const mid = [from[0] + (b[0] - from[0]) * f, from[1] + (b[1] - from[1]) * f];
          cur.push(mid);
          if (cur.length >= 2) pls.push(cur);
          pls.push(...dipNow(false));
          cur = [mid];
          from = mid;
          d = Math.hypot(b[0] - from[0], b[1] - from[1]);
          left = every;
        }
        left -= d;
        cur.push(b);
      }
      if (cur.length >= 2) pls.push(cur);
    }
    return { ...l, polylines: pls, dipped: true };
  });
  return { layers: out, dips };
}

function lengthOf(pl) {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
}

/**
 * Rengjøringsfil: penselen vaskes i vannkaret (eller i alle karene når det ikke finnes vannkar),
 * stryker av mot kanten og parkerer i hjørnet. Plottes som et eget, kort plott.
 */
export function cleaningLayers(g, paper, rounds = 4) {
  const g2 = { ...g, dipEnabled: true, dipWater: true, dipMotion: 'circle', dipRepeats: Math.max(2, Math.round(rounds)), dipWipe: true };
  const wells = dipWells(g2, paper, [{ layerIndex: 0, polylines: [[[0, 0], [1, 1]]] }]);
  const water = wells.list.filter((w) => w.kind === 'water');
  const use = water.length ? water : wells.list;
  const pls = [];
  for (let i = 0; i < 2; i++) for (const w of use) pls.push(...dipMotion(w, g2));
  return { layers: pls.length ? [{ layerIndex: 0, name: 'Rengjøring av penselen', color: '#1c7ed6', polylines: pls }] : [], notes: wells.notes };
}
