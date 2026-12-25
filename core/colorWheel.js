// core/colorWheel.js
// Programmets egen fargesirkel (Urtica 25. des.: «når farger skal velges, så er fargesirkelen alltid
// standard»). Nettleserens fargevelger ser ulik ut på hver enhet (rutenett på iPad, Windows-dialogen i
// Firefox), så alle <input type="color"> åpner denne i stedet: kulør rundt sirkelen, metning inn mot
// midten, lysstyrke under, hex-kode og de siste fargene du har brukt. Feltet får vanlige input- og
// change-hendelser, så koden rundt virker som før.

const RECENT_KEY = 'urtica-openplot:recent-colors:v1';
const RECENT_MAX = 12;
let tr = (s) => s;
let open = null; // { input, root, cleanup }

/** Kobler fargesirkelen til alle fargefelt i dokumentet. translate = funksjonen for oversettelse. */
export function installColorWheel(translate) {
  if (typeof translate === 'function') tr = translate;
  const isColor = (el) => el instanceof HTMLInputElement && el.type === 'color' && !el.disabled && !el.dataset.native;
  // Klikk (også fra tastaturet) åpner sirkelen i stedet for nettleserens velger
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target instanceof Element ? e.target.closest('input[type="color"]') : null;
      const label = !el && e.target instanceof Element ? e.target.closest('label') : null;
      const input = el || (label?.control && isColor(label.control) ? label.control : null);
      if (!input || !isColor(input)) return;
      e.preventDefault();
      openColorWheel(input);
    },
    true
  );
  // Noen nettlesere åpner velgeren allerede ved pointerdown
  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = e.target instanceof Element ? e.target.closest('input[type="color"]') : null;
      if (el && isColor(el)) e.preventDefault();
    },
    true
  );
}

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

/** HSV (h 0–360, s og v 0–1) → RGB 0–255 */
export function hsvToRgb(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5) * 255, f(3) * 255, f(1) * 255];
}
export function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max];
}

function recentColors() {
  try {
    const a = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(a) ? a.filter((x) => hexToRgb(x)) : [];
  } catch {
    return [];
  }
}
function addRecent(hex) {
  const list = [hex, ...recentColors().filter((x) => x.toLowerCase() !== hex.toLowerCase())].slice(0, RECENT_MAX);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* lagringen er full eller av */
  }
}

export function closeColorWheel(commit = true) {
  if (!open) return;
  const { input, root, cleanup, start } = open;
  open = null;
  cleanup();
  root.remove();
  if (commit) {
    if (input.value.toLowerCase() !== start.toLowerCase()) {
      addRecent(input.value);
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  } else if (input.value !== start) {
    input.value = start;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  input.focus?.({ preventScroll: true });
}

const COPY_KEY = 'urtica-openplot:copied-color';
/** Kopiert farge (Urtica 25. des.: «det må være mulig å kopiere en farge»). Lagres i nettleseren, så den kan limes inn i et annet fargefelt. */
export function copiedColor() {
  try {
    const c = localStorage.getItem(COPY_KEY);
    return /^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : '';
  } catch {
    return '';
  }
}
export function copyColor(hex) {
  try {
    localStorage.setItem(COPY_KEY, hex);
  } catch {
    /* lagring ikke tillatt */
  }
  try {
    navigator.clipboard?.writeText?.(hex)?.catch?.(() => {});
  } catch {
    /* utklippstavlen ikke tilgjengelig */
  }
}

export function openColorWheel(input) {
  if (open) closeColorWheel(open.input !== input);
  if (!open && document.getElementById('color-wheel')) document.getElementById('color-wheel').remove();
  const start = input.value || '#000000';
  let [h, s, v] = rgbToHsv(...(hexToRgb(start) || [0, 0, 0]));

  const root = document.createElement('div');
  root.id = 'color-wheel';
  root.className = 'color-wheel';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', tr('Velg farge'));
  const SIZE = 200;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE * dpr;
  canvas.style.width = canvas.style.height = `${SIZE}px`;
  canvas.className = 'cw-wheel';
  canvas.setAttribute('aria-label', tr('Fargesirkel: kulør rundt, metning inn mot midten'));
  const bright = document.createElement('input');
  bright.type = 'range';
  bright.min = '0';
  bright.max = '100';
  bright.className = 'cw-bright';
  bright.setAttribute('aria-label', tr('Lysstyrke'));
  const brightLabel = document.createElement('label');
  brightLabel.className = 'cw-row';
  const bl = document.createElement('span');
  bl.textContent = tr('Lysstyrke');
  brightLabel.append(bl, bright);
  const row = document.createElement('div');
  row.className = 'cw-row';
  const swOld = document.createElement('button');
  swOld.type = 'button';
  swOld.className = 'cw-swatch';
  swOld.style.background = start;
  swOld.title = tr('Tilbake til fargen du hadde');
  const swNew = document.createElement('span');
  swNew.className = 'cw-swatch cw-new';
  const hex = document.createElement('input');
  hex.type = 'text';
  hex.className = 'cw-hex no-i18n';
  hex.maxLength = 7;
  hex.spellcheck = false;
  hex.setAttribute('aria-label', tr('Fargekode (hex)'));
  row.append(swOld, swNew, hex);
  // Kopier / lim inn farge mellom fargefelt
  const cp = document.createElement('div');
  cp.className = 'cw-row cw-copy';
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.textContent = tr('Kopier farge');
  const pasteBtn = document.createElement('button');
  pasteBtn.type = 'button';
  const pasteSw = document.createElement('span');
  pasteSw.className = 'cw-swatch cw-paste-sw';
  const pasteTxt = document.createElement('span');
  pasteTxt.textContent = tr('Lim inn farge');
  pasteBtn.append(pasteSw, pasteTxt);
  const showPaste = () => {
    const c = copiedColor();
    pasteBtn.disabled = !c;
    pasteSw.style.background = c || 'transparent';
    pasteBtn.title = c ? `${tr('Lim inn farge')} ${c}` : tr('Kopier en farge først');
  };
  showPaste();
  cp.append(copyBtn, pasteBtn);
  const recent = document.createElement('div');
  recent.className = 'cw-recent';
  const rec = recentColors();
  if (rec.length) {
    const rl = document.createElement('span');
    rl.className = 'cw-recent-label';
    rl.textContent = tr('Siste farger');
    recent.append(rl);
    for (const c of rec) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cw-swatch';
      b.style.background = c;
      b.title = c;
      b.addEventListener('click', () => setHex(c, true));
      recent.append(b);
    }
  }
  const btns = document.createElement('div');
  btns.className = 'cw-buttons';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = tr('Avbryt');
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'primary';
  ok.textContent = tr('Ferdig');
  btns.append(cancel, ok);
  root.append(canvas, brightLabel, row, cp, recent, btns);
  document.body.append(root);

  // Plassering: under feltet, innenfor vinduet
  const place = () => {
    const r = input.getBoundingClientRect();
    const w = root.offsetWidth, hh = root.offsetHeight;
    let x = Math.min(window.innerWidth - w - 8, Math.max(8, r.left));
    let y = r.bottom + 6;
    if (y + hh > window.innerHeight - 8) y = Math.max(8, r.top - hh - 6);
    root.style.left = `${x}px`;
    root.style.top = `${y}px`;
  };

  const ctx = canvas.getContext('2d');
  const R = (SIZE / 2 - 6) * dpr, C = (SIZE / 2) * dpr;
  let wheelImg = null;
  const drawWheel = () => {
    if (wheelImg) {
      ctx.putImageData(wheelImg, 0, 0);
      drawMarker();
      return;
    }
    const img = ctx.createImageData(canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++)
      for (let x = 0; x < canvas.width; x++) {
        const dx = x - C, dy = y - C;
        const d = Math.hypot(dx, dy);
        const i = (y * canvas.width + x) * 4;
        if (d > R + 1) continue;
        const hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
        // Sirkelen vises alltid i full lysstyrke, så kulørene er lette å se; lysstyrken stilles under
        const [r, g, b] = hsvToRgb(hue, Math.min(1, d / R), 1);
        img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b;
        img.data[i + 3] = d > R ? Math.round(255 * (R + 1 - d)) : 255;
      }
    wheelImg = img;
    ctx.putImageData(img, 0, 0);
    drawMarker();
  };
  const drawMarker = () => {
    // Markøren
    const a = (h * Math.PI) / 180;
    const mx = C + Math.cos(a) * s * R, my = C + Math.sin(a) * s * R;
    ctx.lineWidth = 2.5 * dpr;
    ctx.strokeStyle = s < 0.5 ? '#111' : '#fff';
    ctx.beginPath();
    ctx.arc(mx, my, 7 * dpr, 0, Math.PI * 2);
    ctx.stroke();
  };
  const update = (fire) => {
    const val = rgbToHex(...hsvToRgb(h, s, v));
    drawWheel();
    bright.value = String(Math.round(v * 100));
    const full = rgbToHex(...hsvToRgb(h, s, 1));
    bright.style.background = `linear-gradient(to right, #000, ${full})`;
    swNew.style.background = val;
    if (document.activeElement !== hex) hex.value = val;
    if (fire && input.value.toLowerCase() !== val) {
      input.value = val;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };
  const setHex = (txt, fire) => {
    const rgb = hexToRgb(txt);
    if (!rgb) return false;
    [h, s, v] = rgbToHsv(...rgb);
    update(fire);
    return true;
  };

  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    const dx = (e.clientX - r.left) * dpr - C, dy = (e.clientY - r.top) * dpr - C;
    h = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    s = Math.min(1, Math.hypot(dx, dy) / R);
    // Er fargen nesten svart, gir et trykk i sirkelen full lysstyrke, så man ser hva man velger
    if (v < 0.2) v = 1;
    update(true);
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    pick(e);
    const move = (ev) => pick(ev);
    const up = () => {
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  });
  canvas.style.touchAction = 'none';
  bright.addEventListener('input', () => {
    v = Number(bright.value) / 100;
    update(true);
  });
  hex.addEventListener('input', () => {
    const t = hex.value.trim();
    if (/^#?[0-9a-f]{6}$/i.test(t)) setHex(t.startsWith('#') ? t : `#${t}`, true);
  });
  hex.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') closeColorWheel(true);
  });
  swOld.addEventListener('click', () => setHex(start, true));
  copyBtn.addEventListener('click', () => {
    copyColor(input.value);
    showPaste();
    copyBtn.textContent = tr('Kopiert');
    setTimeout(() => (copyBtn.textContent = tr('Kopier farge')), 1200);
  });
  pasteBtn.addEventListener('click', () => {
    const c = copiedColor();
    if (c) setHex(c, true);
  });
  ok.addEventListener('click', () => closeColorWheel(true));
  cancel.addEventListener('click', () => closeColorWheel(false));

  const onDoc = (e) => {
    if (!root.contains(e.target) && e.target !== input) closeColorWheel(true);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeColorWheel(false);
    }
  };
  const onResize = () => place();
  setTimeout(() => document.addEventListener('pointerdown', onDoc, true), 0);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  const cleanup = () => {
    document.removeEventListener('pointerdown', onDoc, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
  };
  open = { input, root, cleanup, start };
  update(false);
  place();
  canvas.focus?.();
  return root;
}
