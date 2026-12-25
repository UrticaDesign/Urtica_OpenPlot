// core/i18nDom.js
// Oversetter alt som vises i appen: tekstnoder og attributtene title, placeholder og aria-label.
// En MutationObserver tar også med alt som bygges senere (paneler, meldinger, lister).
// Originalteksten huskes, så det går an å bytte språk fram og tilbake.

import { t, getLang } from './i18n.js';

const ATTRS = ['title', 'placeholder', 'aria-label', 'label'];
const textOrig = new WeakMap(); // node -> { orig, shown }
const attrOrig = new WeakMap(); // element -> { attr: { orig, shown } }
let observer = null;
let busy = false;

const skip = (el) => !el || !!el.closest('script, style, textarea, svg, canvas, [contenteditable], .no-i18n');
// Attributter (for eksempel placeholder i et tekstområde) oversettes også der brukeren skriver
const skipAttr = (el) => !el || !!el.closest('script, style, svg, canvas, .no-i18n');

function doText(node) {
  if (skip(node.parentElement)) return;
  const rec = textOrig.get(node);
  const orig = rec && node.data === rec.shown ? rec.orig : node.data;
  const shown = t(orig, getLang());
  textOrig.set(node, { orig, shown });
  if (node.data !== shown) node.data = shown;
}

function doAttrs(el) {
  if (skipAttr(el)) return;
  let recs = attrOrig.get(el);
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v == null) continue;
    if (!recs) attrOrig.set(el, (recs = {}));
    const r = recs[a];
    const orig = r && v === r.shown ? r.orig : v;
    const shown = t(orig, getLang());
    recs[a] = { orig, shown };
    if (v !== shown) el.setAttribute(a, shown);
  }
}

function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1) return;
  doAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) doText(n);
    else doAttrs(n);
  }
}

/** Oversetter hele dokumentet nå, og alt som legges til senere. */
export function translateDocument() {
  busy = true;
  walk(document.body);
  const tt = document.querySelector('title');
  if (tt) walk(tt);
  busy = false;
  if (observer) return;
  observer = new MutationObserver((muts) => {
    if (busy) return;
    busy = true;
    for (const m of muts) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
    }
    busy = false;
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
