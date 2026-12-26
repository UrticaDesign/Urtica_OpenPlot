// core/algoPicker.js
// Velgeren for algoritmer: område → gruppe → bilder. Erstatter den lange nedtrekkslisten.
// Selve valget går fortsatt gjennom #generator-select (skjult), så resten av programmet er uendret.
// Områder og grupper står i generators/catalog.js. Nye algoritmer dukker opp av seg selv.

import { THEMES, THEME_INFO, GROUPS, DESCRIPTIONS, groupOf } from '../generators/catalog.js';

/** Små bokstaver uten aksenter, så «Moire» finner «Moiré» og «a» finner «å». */
export const fold = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ß/g, 'ss');

/** Områder med grupper og algoritmer i fast rekkefølge: [{ name, count, groups: [{ name, items: [meta] }] }]. */
export function buildAreas(metas) {
  const order = new Map(GROUPS.flatMap(([, ids]) => ids).map((id, i) => [id, i]));
  const byGroup = new Map();
  for (const m of [...metas].sort((a, b) => (order.get(a.id) ?? 1e4) - (order.get(b.id) ?? 1e4))) {
    const g = groupOf(m);
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(m);
  }
  const areas = THEMES.map(([name, groups]) => ({ name, groups: groups.filter((g) => byGroup.has(g)).map((g) => ({ name: g, items: byGroup.get(g) })) }));
  // En gruppe som er glemt i THEMES, skal likevel kunne nås
  const placed = new Set(THEMES.flatMap(([, g]) => g));
  const rest = [...byGroup].filter(([g]) => !placed.has(g)).map(([name, items]) => ({ name, items }));
  if (rest.length) areas.push({ name: 'Annet', groups: rest });
  return areas.filter((a) => a.groups.length).map((a) => ({ ...a, count: a.groups.reduce((n, g) => n + g.items.length, 0) }));
}

/** Alt søket leter i for én algoritme, på norsk og på valgt språk. */
export function searchText(meta, tr) {
  const texts = [meta.name, DESCRIPTIONS[meta.id] || '', groupOf(meta)];
  return fold([...texts, ...texts.map(tr), meta.id].join(' '));
}

/**
 * Algoritmene som har alle ordene i søket, med treff i navnet først.
 * named: id-er søket peker direkte på (for eksempel et innlimt filnavn). De står aller først.
 */
export function searchAlgos(metas, query, tr, named = new Set()) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const has = (text) => words.every((w) => text.includes(w));
  const hits = metas.filter((m) => !named.has(m.id) && has(searchText(m, tr)));
  const inName = (m) => has(fold(`${m.name} ${tr(m.name)}`));
  return [...metas.filter((m) => named.has(m.id)), ...hits.filter(inName), ...hits.filter((m) => !inName(m))];
}

/** «Harmonograf (pendeltegning)» → ['Harmonograf', 'pendeltegning'], så kortene får korte navn. */
export function splitName(name) {
  const m = /^(.+?)\s*\((.+)\)$/.exec(name);
  return m ? [m[1], m[2]] : [name, ''];
}

// Disse trenger egne kartdata og har ikke noe eksempelbilde, bare et enkelt symbol
export const ICONS = {
  streetMap: 'M8 30 92 18M4 66 96 52M10 100 90 88M24 6 34 114M58 4 66 116M84 8 88 112M8 30 58 60 90 100',
  figureGround: 'M12 14h28v22H12zM52 12h18v30H52zM78 16h12v20H78zM12 48h18v26H12zM40 52h30v14H40zM78 48h12v34H78zM12 86h34v20H12zM56 78h14v28H56zM78 92h12v14H78z',
  gpxTrack: 'M16 104C34 96 20 74 42 70S74 74 70 52 44 40 58 24 82 22 84 14M11 104a5 5 0 1 0 10 0a5 5 0 1 0-10 0M79 14a5 5 0 1 0 10 0a5 5 0 1 0-10 0',
};
/** «Foto: konturer og skisser» → «Konturer og skisser» inne i området, der forstavelsen er overflødig. */
export function groupLabel(group, tr) {
  const short = tr(group).replace(/^[^:]+:\s*/, '');
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** Bildet i offline-filen ligger i selve filen (tools/build-offline.mjs), ellers hentes det fra veiledningen. */
const thumbSrc = (id) => (globalThis.__PP_THUMBS__ ? globalThis.__PP_THUMBS__[id] : ICONS[id] ? '' : `docs/guide/thumbs/${id}.jpg`);

const el = (tag, className = '', text = '') => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
};

/** Eksempelbildet av en algoritme, eller et symbol når det ikke finnes noe bilde. */
export function algoThumb(id) {
  const box = el('span', 'algo-thumb');
  const icon = () => {
    box.classList.add('icon');
const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 120');
    svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS(ns, 'path');
    line.setAttribute('d', ICONS[id] || 'M12 92C30 20 44 20 50 60S74 100 88 28');
    svg.append(line);
    box.replaceChildren(svg);
  };
  const src = thumbSrc(id);
  if (!src) icon();
  else {
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', icon);
    img.src = src;
    box.append(img);
  }
  return box;
}

/**
 * Kobler velgeren til <dialog id="algo-dialog">.
 * findNamed(tekst) kan gi id-er som søket peker direkte på, se searchAlgos.
 * current(), favorites() og recent() gir id-er, toggleFavorite(id) endrer en favoritt, choose(id) bytter algoritme.
 */
export function createAlgoPicker({ metas, tr, current, favorites, recent, toggleFavorite, choose, findNamed = () => new Set() }) {
  const dialog = document.getElementById('algo-dialog');
  const title = document.getElementById('algo-dialog-title');
  const back = document.getElementById('btn-algo-back');
  const search = document.getElementById('generator-search');
  const view = document.getElementById('algo-view');
  const areas = buildAreas(metas);
  const byId = new Map(metas.map((m) => [m.id, m]));
  let area = null; // valgt område, eller null for oversikten
  let group = ''; // valgt gruppe i området, eller '' for alle
  const steps = document.getElementById('algo-steps');
  let starting = false; // åpnet av seg selv første gang: viser de tre stegene

  function card(meta, showGroup) {
    const [name, more] = splitName(tr(meta.name));
    const box = el('div', 'algo-card no-i18n');
    const pick = el('button', 'algo-pick-btn');
    pick.type = 'button';
    pick.dataset.algo = meta.id;
    pick.title = tr(DESCRIPTIONS[meta.id] || '');
    if (meta.id === current()) pick.setAttribute('aria-current', 'true');
    const sub = showGroup ? tr(groupOf(meta)) : more;
    pick.append(algoThumb(meta.id), el('strong', '', name));
    if (sub) pick.append(el('small', '', sub));
    pick.addEventListener('click', () => {
      dialog.close();
      choose(meta.id);
    });
    const star = el('button', 'algo-star');
    star.type = 'button';
    const paint = () => {
      const on = favorites().includes(meta.id);
      star.textContent = on ? '★' : '☆';
      star.classList.toggle('on', on);
      star.setAttribute('aria-pressed', String(on));
      star.setAttribute('aria-label', `${tr('Favoritt')}: ${name}`);
    };
    paint();
    star.addEventListener('click', () => {
      toggleFavorite(meta.id);
      paint();
    });
    box.append(pick, star);
    return box;
  }

  function section(name, list, showGroup = false, noI18n = '') {
    const s = el('section', 'algo-section');
    const grid = el('div', 'algo-grid');
    grid.append(...list.map((m) => card(m, showGroup)));
    s.append(el('h3', noI18n, name), grid);
    return s;
  }

  function areaTile(a) {
    const b = el('button', 'area-tile');
    b.type = 'button';
    b.dataset.area = a.name;
    if (a.groups.some((g) => g.items.some((m) => m.id === current()))) b.classList.add('current');
    // Ett bilde fra hver av de første gruppene, fylt opp fra den første hvis området har få grupper
    const samples = [...new Set([...a.groups.map((g) => g.items[0]), ...a.groups[0].items])].slice(0, 3);
    const pics = el('span', 'area-pics');
    pics.append(...samples.map((m) => algoThumb(m.id)));
    b.append(pics, el('strong', '', a.name), el('small', '', THEME_INFO[a.name] || ''));
    b.addEventListener('click', () => {
      area = a;
      group = '';
      render();
      title.focus({ preventScroll: true });
    });
    return b;
  }

  function showHome() {
    const tiles = el('div', 'area-grid');
    tiles.append(...areas.map(areaTile));
    view.append(tiles);
    const known = (ids) => ids.map((id) => byId.get(id)).filter(Boolean);
    const favs = known(favorites());
    const last = known(recent());
    if (favs.length) view.append(section('★ Favoritter', favs));
    if (last.length) view.append(section('Sist brukt', last));
  }

  function showArea() {
    if (area.groups.length > 1) {
      const chips = el('div', 'algo-themes');
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', 'Gruppe');
      for (const name of ['', ...area.groups.map((g) => g.name)]) {
        const c = el('button', 'theme-chip no-i18n', name ? groupLabel(name, tr) : tr('Alle'));
        c.type = 'button';
        c.dataset.group = name;
        c.setAttribute('aria-pressed', String(name === group));
        c.addEventListener('click', () => {
          group = name;
          render();
          [...view.querySelectorAll('.theme-chip')].find((x) => x.dataset.group === name)?.focus({ preventScroll: true });
        });
        chips.append(c);
      }
      view.append(chips);
    }
    for (const g of area.groups) if (!group || g.name === group) view.append(section(groupLabel(g.name, tr), g.items, false, 'no-i18n'));
  }

  function showSearch(q) {
    const hits = searchAlgos(metas, q, tr, findNamed(q));
    search.classList.toggle('no-match', !hits.length);
    if (hits.length) view.append(section('Treff', hits, true));
    else view.append(el('p', 'muted', 'Ingen treff. Prøv et kortere ord, eller velg et område.'));
  }

  function render() {
    const q = search.value.trim();
    view.innerHTML = '';
    search.classList.remove('no-match');
    back.hidden = !area && !q;
    steps.hidden = !starting || !!area || !!q;
    title.textContent = q || !area ? 'Hva vil du tegne?' : area.name;
    if (q) showSearch(q);
    else if (area) showArea();
    else showHome();
    view.scrollTop = 0;
  }

  back.addEventListener('click', () => {
    // Fra et søk går veien tilbake dit søket startet
    if (search.value.trim()) search.value = '';
    else area = null;
    render();
    title.focus({ preventScroll: true });
  });
  search.addEventListener('input', render);
  document.getElementById('btn-algo-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  // Snarveiene (R, S, 1–3) hører til tegningen og skal ikke virke mens velgeren er åpen
  dialog.addEventListener('keydown', (e) => e.stopPropagation());

  return {
    /** withSearch: rett til søkefeltet. start: første gang programmet brukes. */
    open({ withSearch = false, start = false } = {}) {
      starting = start;
      area = null;
      group = '';
      search.value = '';
      render();
      dialog.showModal();
      view.scrollTop = 0;
      // På berøringsskjerm dekker tastaturet bildene, så feltet får fokus bare når søk er valgt
      if (withSearch || (!start && matchMedia('(pointer: fine)').matches)) search.focus();
      else title.focus({ preventScroll: true });
    },
  };
}
