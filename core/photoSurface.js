// core/photoSurface.js
// Felles for flater i foto (sprekker og brostein): linjene leses, feltene mellom dem lukkes, og et tegnet mønster
// kan fortsette utenfor fotoet eller ta over i høyre halvdel. DOM-fri.

import { awayFrom, dropEchoes } from './fold.js';
import { cellsBetween, usualSize } from './photoCells.js';
import { readLines } from './photoLines.js';
import { cellAt } from './photoPlace.js';
import { length } from './polyline.js';
import { sides } from './splitPhoto.js';
import { divide } from './woodFiction.js';

export const surfaceGrows = (p) => p.source === 'photo' && (p.fiction ?? 'none') !== 'none';

/** gap: bredden på sprekken eller fugen (mm), til de lukkede feltene. minSize: minste felt (mm). joined: se subjectMask. */
export function readSurface(p, b, img, { kind, gap, minSize, cells: wantCells, joined = false, progress }) {
  const got = readLines(p, b, img, { share: surfaceGrows(p) ? p.photoPct / 100 : null, kind, solid: true, joined, progress });
  const { place } = got;
  if (got.rims.length) for (const k of ['main', 'side', 'fine']) got[k] = awayFrom(got[k], got.rims, place.perPx * 9);
  got.fine = dropEchoes(got.fine, [...got.main, ...got.side], place.perPx * 9);
  const inside = got.info.whole ? null : (x, y) => {
    const i = cellAt(place, got.W, got.H, x, y);
    return i >= 0 && got.mask[i] === 1;
  };
  const needed = wantCells || surfaceGrows(p);
  // Bare en liten del av de fineste linjene er ekte sprekker, så de deler ikke feltene
  const cells = needed ? cellsBetween([...got.main, ...got.side, ...got.fine], place, { gap, minSize, inside }) : [];
  got.info.cells = cells.length || undefined;
  return { ...got, cells, size: usualSize(cells) };
}

/** Vanlig avstand mellom linjene (mm): flaten delt på den samlede lengden. */
export function usualGap(got) {
  const total = [...got.main, ...got.side].reduce((s, pl) => s + length(pl), 0);
  return total > 0 ? (got.place.w * got.place.h) / total : null;
}

/** Legger det tegnede mønsteret utenfor fotoet, eller i høyre halvdel. made(b): linjene som tegnes i rammen b. */
export function joinSurface(p, b, got, lists, made) {
  const { place } = got;
  const box = { x: Math.max(b.x, place.x), y: Math.max(b.y, place.y) };
  box.w = Math.min(b.x + b.w, place.x + place.w) - box.x;
  box.h = Math.min(b.y + b.h, place.y + place.h) - box.y;
  if (p.fiction === 'split') {
    const mid = box.x + box.w / 2;
    return { lists: lists.map((l) => sides(l, mid).left), fiction: sides(made(box), mid).right };
  }
  const inPhoto = (x, y) => x > box.x && y > box.y && x < box.x + box.w && y < box.y + box.h;
  return { lists, fiction: divide(made(b), inPhoto, 0.6).no.filter((l) => l.length > 1) };
}
