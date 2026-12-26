// core/photoDialog.js
// Vinduet «Rett opp og rens bildet»: punktene settes på fotoet til venstre, og resultatet vises til høyre mens de dras.
// Rensingen (core/photoClean.js) skjer før bildet rettes opp.
// Selve utregningen ligger i core/straighten.js. Bildet blir i nettleseren.

import { EASY_MODES, FIX_FIELDS, FIX_MODES, MODE_HELP, MODE_LABELS, defaultFix, ovalOf, planFix, shrink, startPoints, straighten } from './straighten.js';
import { CLEAN_FIELDS, CLEAN_PRESETS, cleanPhoto, suggestClean } from './photoClean.js';
import { CLEAN_DEMOS, cleanDemo } from './cleanDemo.js';
import { SKEW_DEMOS, skewDemo } from './skewDemo.js';

const PREVIEW = 420;
const el = (id) => document.getElementById(id);
const copy = (f) => ({ ...f, pts: f.pts.map((q) => [...q]) });

/**
 * @param {object} o
 *   control(def, get, set): lager et felt slik som i panelet. isEasy(): enkel visning?
 *   apply(fix, image, cleaned): brukeren vil ha det rettede bildet. cleaned: bildet etter rensing, før det rettes opp
 */
export function createPhotoDialog({ control, isEasy, apply }) {
  let source = null; // hele bildet
  let small = null; // forminsket, til forhåndsvisningen
  let photo = null; // lerret med det forminskede bildet
  let fix = null;
  let undo = [];
  let drag = null; // punktet som dras
  let picked = -1; // punktet som piltastene flytter
  let queued = false;
  let tidy = null; // bildet etter rensing: { key, img, small, photo }
  let spotAt = [0.5, 0.5]; // utsnittet i full størrelse
  let waiting = 0;
  const src = el('photofix-src');
  const out = el('photofix-out');

  const toCanvas = ({ data, width, height }) => {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    c.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
    return c;
  };
  const remember = () => {
    undo.push(copy(fix));
    if (undo.length > 60) undo.shift();
  };
  const refresh = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!source) return;
      drawSource();
      drawResult();
    });
  };
  const cleaning = () => fix.clean !== 'none';
  const cleanKey = () => (cleaning() ? CLEAN_FIELDS.map((d) => fix[d.key]).join('|') : 'none');
  /** Bildet slik det er etter rensing. Utregningen tar litt tid, så den gjøres én gang per valg. */
  function cleaned() {
    const key = cleanKey();
    if (tidy?.key !== key) {
      const img = cleaning() ? cleanPhoto(source, fix) : source;
      tidy = { key, img, small: cleaning() ? shrink(img, 640) : small, full: null };
    }
    return tidy;
  }
  /** Rensingen venter til brukeren har sluppet glidebryteren. */
  function cleanSoon() {
    clearTimeout(waiting);
    if (!cleaning()) return refresh();
    el('photofix-found').hidden = false;
    el('photofix-found').textContent = 'Renser bildet …';
    waiting = setTimeout(() => {
      if (!source) return;
      const { period, glare } = cleaned().img.info ?? {};
      const text = [];
      if (fix.cleanDots > 0) text.push(period ? `Fant trykkpunkter med ${Math.round(period * 10) / 10} piksler mellom.` : 'Fant ingen jevne trykkpunkter.');
      if (fix.cleanGlare > 0) text.push(glare ? 'Fant gjenskinn og fylte det.' : 'Fant ikke gjenskinn.');
      const box = el('photofix-found');
      box.innerHTML = '';
      for (const t of text) { const s = document.createElement('span'); s.textContent = t; box.append(s, ' '); }
      box.hidden = !text.length;
      refresh();
    }, 180);
  }

  /** Punktet til ovalens korte akse ligger alltid vinkelrett på den lange. */
  function settle(i) {
    if (fix.mode !== 'circle' || i === 3) return;
    const [c, a, b] = fix.pts.map(([u, v]) => [u * source.width, v * source.height]);
    const turn = Math.atan2(a[1] - c[1], a[0] - c[0]);
    let side = -(b[0] - c[0]) * Math.sin(turn) + (b[1] - c[1]) * Math.cos(turn);
    if (i === 1) side = Math.hypot(b[0] - c[0], b[1] - c[1]) * (side < 0 ? -1 : 1);
    if (Math.abs(side) < 3) side = side < 0 ? -3 : 3;
    fix.pts[2] = [(c[0] - side * Math.sin(turn)) / source.width, (c[1] + side * Math.cos(turn)) / source.height];
  }
  /** Med «Sett midten for seg» vises den virkelige midten i stedet for midten av ovalen. */
  const shown = (i) => fix.mode !== 'circle' || i !== (fix.centre ? 0 : 3);
  const clamp = (v) => Math.max(-0.5, Math.min(1.5, v));
  function movePoint(i, u, v) {
    const old = fix.pts[i];
    const [du, dv] = [clamp(u) - old[0], clamp(v) - old[1]];
    if (fix.mode === 'circle' && i === 0) fix.pts = fix.pts.map(([a, b]) => [a + du, b + dv]);
    else fix.pts[i] = [old[0] + du, old[1] + dv];
    settle(i);
    refresh();
  }

  /** Rammen rundt fotoet gjør at punkter kan ligge litt utenfor bildet. */
  const view = () => {
    const pad = 0.06;
    const k = Math.min(src.width / (small.width * (1 + 2 * pad)), src.height / (small.height * (1 + 2 * pad)));
    return { k, x: (src.width - small.width * k) / 2, y: (src.height - small.height * k) / 2 };
  };
  function fitCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = src.clientWidth || 300;
    const h = Math.min(window.innerHeight * (window.innerWidth < 641 ? 0.34 : 0.48), (w * small.height) / small.width);
    src.style.height = `${h}px`;
    src.width = Math.round(w * dpr);
    src.height = Math.round(h * dpr);
    return dpr;
  }
  function drawSource() {
    const dpr = fitCanvas();
    const ctx = src.getContext('2d');
    const { k, x, y } = view();
    ctx.fillStyle = '#8884';
    ctx.fillRect(0, 0, src.width, src.height);
    ctx.drawImage(photo, x, y, small.width * k, small.height * k);
    const at = ([a, b]) => [x + a * k, y + b * k];
    const plan = planFix(fix, small.width, small.height);
    for (const [wide, color] of [[3 * dpr, 'rgba(255,255,255,0.65)'], [1.2 * dpr, plan.ok ? '#0b63c5' : '#d01818']]) {
      ctx.lineWidth = wide;
      ctx.strokeStyle = color;
      for (const l of plan.lines) {
        ctx.beginPath();
        let on = false;
        for (const q of l) {
          const [a, b] = at(q);
          if (!Number.isFinite(a) || Math.abs(a) > 1e5 || Math.abs(b) > 1e5) on = false;
          else if (on) ctx.lineTo(a, b);
          else ctx.moveTo(a, b), (on = true);
        }
        ctx.stroke();
      }
    }
    fix.pts.forEach(([u, v], i) => {
      if (!shown(i)) return;
      const [a, b] = at([u * small.width, v * small.height]);
      ctx.beginPath();
      ctx.arc(a, b, 8 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = i === 3 && fix.mode === 'circle' ? '#ffe14d' : i === picked ? '#ffb000' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.5 * dpr;
      ctx.strokeStyle = '#0b63c5';
      ctx.stroke();
    });
    if (drag) drawLoupe(ctx, dpr);
  }
  /** Forstørrelse av stedet under fingeren, i hjørnet lengst unna. */
  function drawLoupe(ctx, dpr) {
    const [u, v] = fix.pts[drag.i];
    const r = Math.min(62 * dpr, src.width * 0.2);
    const cx = u < 0.5 ? src.width - r - 6 : r + 6;
    const cy = v < 0.5 ? src.height - r - 6 : r + 6;
    const span = Math.max(source.width, source.height) * 0.05;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.clip();
    const s = r / span;
    ctx.translate(cx - u * source.width * s, cy - v * source.height * s);
    ctx.scale(s, s);
    ctx.drawImage(drag.full, 0, 0);
    ctx.restore();
    ctx.lineWidth = 2 * dpr;
    ctx.strokeStyle = '#0b63c5';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.moveTo(cx - 9 * dpr, cy);
    ctx.lineTo(cx + 9 * dpr, cy);
    ctx.moveTo(cx, cy - 9 * dpr);
    ctx.lineTo(cx, cy + 9 * dpr);
    ctx.stroke();
  }
  /** Samme sted i bildet før og etter, i full størrelse: trykkpunkter synes ikke i det lille bildet. */
  function drawSpot() {
    const box = el('photofix-spot');
    box.hidden = !cleaning() || tidy?.key !== cleanKey();
    if (box.hidden) return;
    const c = el('photofix-zoom');
    const [w, h] = [Math.min(160, source.width), Math.min(110, source.height)];
    c.width = w * 4 + 8;
    c.height = h * 2;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const x = Math.round(Math.max(0, Math.min(source.width - w, spotAt[0] * source.width - w / 2)));
    const y = Math.round(Math.max(0, Math.min(source.height - h, spotAt[1] * source.height - h / 2)));
    [source, tidy.img].forEach((img, i) => {
      const part = new Uint8ClampedArray(w * h * 4);
      for (let j = 0; j < h; j++) part.set(img.data.subarray(((y + j) * img.width + x) * 4, ((y + j) * img.width + x + w) * 4), j * w * 4);
      ctx.drawImage(toCanvas({ data: part, width: w, height: h }), i * (w * 2 + 8), 0, w * 2, h * 2);
    });
  }
  function drawResult() {
    if (cleaning() && tidy?.key !== cleanKey()) return cleanSoon();
    const img = straighten(cleaned().small, fix, PREVIEW);
    drawSpot();
    el('photofix-bad').hidden = !!img;
    el('btn-photofix-use').disabled = !img;
    if (!img) return;
    out.width = img.width;
    out.height = img.height;
    out.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  }

  function buildFields() {
    const easy = isEasy();
    const modes = FIX_MODES.filter((m) => !easy || EASY_MODES.includes(m) || m === fix.mode);
    const box = el('photofix-mode');
    box.innerHTML = '';
    box.append(control({ key: 'photofixMode', label: 'Hva skal rettes opp?', type: 'select', options: modes, labels: MODE_LABELS }, () => fix.mode, (m) => {
      remember();
      fix = { ...fix, mode: m, pts: startPoints(m, source.width, source.height) };
      picked = -1;
      buildFields();
      refresh();
    }));
    el('photofix-help').textContent = MODE_HELP[fix.mode];
    el('btn-photofix-demo').textContent = fix.mode === 'flat' ? CLEAN_DEMOS[fix.clean] : SKEW_DEMOS[fix.mode];
    el('btn-photofix-reset').hidden = fix.mode === 'flat';
    const root = el('photofix-fields');
    root.innerHTML = '';
    for (const d of FIX_FIELDS) {
      if (!d.when(fix) || (easy && !d.easy && fix[d.key] === (CLEAN_PRESETS[fix.clean][d.key] ?? d.default))) continue;
      root.append(control(d, () => fix[d.key], (v) => {
        fix[d.key] = v;
        if (d.key === 'clean') Object.assign(fix, CLEAN_PRESETS[v]);
        if (d.key.startsWith('clean')) cleanSoon();
        if (d.type !== 'range') buildFields();
        refresh();
      }));
    }
    el('photofix-more').hidden = !easy;
  }

  const spot = (e) => {
    const r = src.getBoundingClientRect();
    const { k, x, y } = view();
    const s = src.width / r.width;
    return [((e.clientX - r.left) * s - x) / k / small.width, ((e.clientY - r.top) * s - y) / k / small.height];
  };
  src.addEventListener('pointerdown', (e) => {
    if (!source) return;
    const [u, v] = spot(e);
    const r = src.getBoundingClientRect();
    const per = view().k * (r.width / src.width); // skjermpiksler per piksel i det lille bildet
    let best = -1;
    let near = e.pointerType === 'mouse' ? 18 : 34;
    fix.pts.forEach((q, i) => {
      if (!shown(i)) return;
      const d = Math.hypot((q[0] - u) * small.width, (q[1] - v) * small.height) * per;
      if (d < near) [near, best] = [d, i];
    });
    if (best < 0 && fix.mode === 'circle') {
      // Et drag inni ovalen flytter hele
      const { mid } = ovalOf([...fix.pts.slice(0, 3), [u, v]], small.width, small.height);
      if (Math.hypot(...mid) < 1) best = 0;
    }
    picked = best;
    if (best < 0 && cleaning()) spotAt = [Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v))];
    if (best >= 0) {
      e.preventDefault();
      remember();
      drag = { i: best, off: [fix.pts[best][0] - u, fix.pts[best][1] - v], full: toCanvas(source) };
      src.setPointerCapture(e.pointerId);
      src.focus({ preventScroll: true });
    }
    refresh();
  });
  src.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [u, v] = spot(e);
    movePoint(drag.i, u + drag.off[0], v + drag.off[1]);
  });
  const drop = () => {
    drag = null;
    refresh();
  };
  src.addEventListener('pointerup', drop);
  src.addEventListener('pointercancel', drop);
  src.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step || !fix.pts.length) return;
    e.preventDefault();
    e.stopPropagation();
    if (picked < 0) picked = shown(0) ? 0 : 3;
    remember();
    const n = e.shiftKey ? 10 : 1;
    movePoint(picked, fix.pts[picked][0] + (step[0] * n) / source.width, fix.pts[picked][1] + (step[1] * n) / source.height);
  });
  el('btn-photofix-undo').addEventListener('click', () => {
    if (!undo.length) return;
    fix = undo.pop();
    picked = -1;
    buildFields();
    refresh();
  });
  el('btn-photofix-reset').addEventListener('click', () => {
    remember();
    fix = defaultFix(fix.mode, source.width, source.height);
    picked = -1;
    buildFields();
    refresh();
  });
  el('btn-photofix-turn').addEventListener('click', () => {
    remember();
    fix.turn = (fix.turn + 1) % 4;
    refresh();
  });
  /** Bytter til et testbilde for den valgte måten, så den kan prøves uten eget foto. */
  el('btn-photofix-demo').addEventListener('click', () => {
    const { mode, clean } = fix;
    if (mode === 'flat') {
      const kind = clean === 'none' ? 'print' : clean;
      return start({ ...cleanDemo(kind), name: CLEAN_DEMOS[kind] }, null, mode, kind);
    }
    start({ ...skewDemo(mode), name: SKEW_DEMOS[mode] }, null, mode);
  });
  const close = () => {
    el('photofix-modal').hidden = true;
    clearTimeout(waiting);
    source = small = photo = drag = tidy = null;
  };
  el('btn-photofix-use').addEventListener('click', () => {
    const [f, img, ready] = [copy(fix), source, cleaned().img];
    close();
    apply(f, img, ready);
  });
  el('btn-photofix-cancel').addEventListener('click', close);
  el('btn-photofix-close').addEventListener('click', close);
  el('photofix-modal').addEventListener('keydown', (e) => {
    e.stopPropagation(); // snarveiene til tegningen skal ikke virke her
    if (e.key === 'Escape') close();
  });
  window.addEventListener('resize', refresh);

  function start(image, saved, mode = 'quad', clean = null) {
    source = image;
    small = shrink(image, 640);
    photo = toCanvas(small);
    fix = saved ? copy(saved) : defaultFix(mode, image.width, image.height);
    // «Rens bildet» foreslår hva slags bilde det er
    if (!saved && mode === 'flat') fix.clean = clean ?? suggestClean(image);
    if (!saved) Object.assign(fix, CLEAN_PRESETS[fix.clean]);
    tidy = null;
    spotAt = [0.5, 0.5];
    el('photofix-found').hidden = true;
    el('photofix-spot').hidden = true;
    undo = [];
    picked = -1;
    el('photofix-modal').hidden = false;
    buildFields();
    drawSource();
    drawResult();
    src.focus({ preventScroll: true });
  }

  return {
    /** Åpner vinduet med et bilde. saved: oppsettet som ble brukt sist på samme bilde, eller null. mode: 'flat' for bare rensing. */
    open: start,
    close,
  };
}
