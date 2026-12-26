// core/safeSvg.js
// Trygg lesing av SVG-filer fra brukeren. Filen tolkes i et eget, dødt dokument (skript kjører ikke
// og ingenting hentes derfra), og bare figurer og geometri kopieres over i et nytt SVG-element.
// Hendelser (onload, onerror), lenker, bilder, stilark og fremmed HTML følger aldri med.

const NS = 'http://www.w3.org/2000/svg';
const SHAPES = new Set(['path', 'polygon', 'polyline', 'rect', 'circle', 'ellipse', 'line']);
/** Beholdere som bare grupperer; de blir til <g> i kopien. */
const GROUPS = new Set(['g', 'a', 'switch']);
const ATTRS = ['transform', 'd', 'points', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'x1', 'y1', 'x2', 'y2', 'viewBox', 'preserveAspectRatio', 'display'];
/** Stilregler som flytter eller former en figur. */
const STYLES = ['transform', 'transform-origin', 'transform-box', 'display', 'd', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r'];

function copyGeometry(from, to) {
  for (const name of ATTRS) {
    const v = from.getAttribute(name);
    if (v !== null) to.setAttribute(name, v);
  }
  for (const name of STYLES) {
    const v = from.style?.getPropertyValue(name);
    if (v && !/url\s*\(/i.test(v)) to.style.setProperty(name, v);
  }
}

function copyChildren(from, to, doc) {
  for (const child of from.children) {
    const tag = child.localName;
    if (child.namespaceURI !== NS) continue;
    const name = SHAPES.has(tag) || tag === 'svg' ? tag : GROUPS.has(tag) ? 'g' : null;
    if (!name) continue;
    const el = doc.createElementNS(NS, name);
    copyGeometry(child, el);
    copyChildren(child, el, doc);
    to.append(el);
  }
}

/** Et nytt <svg>-element med bare geometrien fra teksten, eller null når det ikke finnes noe <svg>. */
export function safeSvgElement(text, doc = globalThis.document) {
  const clean = String(text).replace(/<\?xml[^>]*>/i, '').replace(/<!DOCTYPE[^>]*>/i, '');
  const src = new DOMParser().parseFromString(clean, 'text/html').querySelector('svg');
  if (!src) return null;
  const svg = doc.createElementNS(NS, 'svg');
  copyGeometry(src, svg);
  copyChildren(src, svg, doc);
  return svg;
}
