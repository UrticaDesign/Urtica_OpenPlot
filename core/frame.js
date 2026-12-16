// core/frame.js
// Ramme rundt tegneområdet: enkel, dobbel eller hjørnemerker. DOM-fri.
// Avstanden måles utover fra margen (0 = rammen ligger på marglinjen).

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];

/**
 * @param paper  fra createPaper
 * @param o { frameStyle: 'single'|'double'|'corner-ticks', frameOffsetMm, frameDoubleGapMm, cornerTickMm }
 * @returns Array<polyline>
 */
export function buildFrame(paper, o = {}) {
  const b = paper.boundsMm;
  const off = Math.max(0, o.frameOffsetMm ?? 0);
  // Rammen må ligge minst 1 mm innenfor arkkanten
  const x0 = Math.max(1, b.x - off);
  const y0 = Math.max(1, b.y - off);
  const x1 = Math.min(paper.widthMm - 1, b.x + b.w + off);
  const y1 = Math.min(paper.heightMm - 1, b.y + b.h + off);
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 2 || h <= 2) return [];

  switch (o.frameStyle) {
    case 'double': {
      const gap = Math.max(0.3, o.frameDoubleGapMm ?? 1.5);
      const out = [rect(x0, y0, w, h)];
      if (w > gap * 2 + 1 && h > gap * 2 + 1) out.push(rect(x0 + gap, y0 + gap, w - gap * 2, h - gap * 2));
      return out;
    }
    case 'corner-ticks': {
      const t = Math.min(o.cornerTickMm ?? 8, w / 2, h / 2);
      return [
        [[x0, y0 + t], [x0, y0], [x0 + t, y0]],
        [[x1 - t, y0], [x1, y0], [x1, y0 + t]],
        [[x1, y1 - t], [x1, y1], [x1 - t, y1]],
        [[x0 + t, y1], [x0, y1], [x0, y1 - t]],
      ];
    }
    case 'single':
    default:
      return [rect(x0, y0, w, h)];
  }
}
