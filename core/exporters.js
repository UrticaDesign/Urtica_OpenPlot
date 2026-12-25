// core/exporters.js
// Eksport til andre plotterformater enn samlet SVG (Fase 4): G-code (GRBL), HPGL, DXF og
// én SVG per pennelag. Alle tar de samme ferdig klipte og optimaliserte lagene som SVG-eksporten.
// Koordinater i mm med origo øverst til venstre; formater med origo nede til venstre speiles.

import { exportSVG } from './svgExporter.js';

const f3 = (v) => {
  const s = v.toFixed(3);
  return s.replace(/0+$/, '').replace(/\.$/, '') || '0';
};
const usable = (layers) => layers.filter((l) => l.polylines && l.polylines.some((pl) => pl.length >= 2)).slice().sort((a, b) => a.layerIndex - b.layerIndex);
const label = (l) => `${l.layerIndex + 1} ${l.name || `Lag ${l.layerIndex + 1}`}`;

export const GCODE_DEFAULTS = {
  penUpCommand: 'M3 S0',
  penDownCommand: 'M3 S90',
  penDelayMs: 150,
  drawFeed: 3000,
  travelFeed: 6000,
  flipY: true,
  layerPause: true,
  flavor: 'GRBL',
  pauseCommand: 'M0',
};

/** G-code for GRBL-baserte penplottere: G21 (mm), G90 (absolutt), pen opp/ned som kommandoer. */
export function exportGcode(layers, paper, opts = {}) {
  const o = { ...GCODE_DEFAULTS, ...opts };
  const H = paper.heightMm;
  const Y = (y) => (o.flipY ? H - y : y);
  const dwell = o.penDelayMs > 0 ? `G4 P${f3(o.penDelayMs / 1000)}` : null;
  const up = [o.penUpCommand, dwell].filter(Boolean);
  const down = [o.penDownCommand, dwell].filter(Boolean);
  const out = [
    `; Urtica OpenPlot – G-code (${o.flavor})`,
    `; Papir ${paper.format} ${f3(paper.widthMm)} x ${f3(paper.heightMm)} mm${o.flipY ? ', origo nede til venstre' : ', origo oppe til venstre'}`,
    'G21 ; millimeter',
    'G90 ; absolutte koordinater',
    ...up,
  ];
  const list = usable(layers);
  list.forEach((layer, k) => {
    out.push('', `; Lag ${label(layer)}`);
    if (k > 0 && o.layerPause) out.push(...up, 'G0 X0 Y0', `${o.pauseCommand} ; Bytt penn: lag ${label(layer)}`);
    for (const pl of layer.polylines) {
      if (pl.length < 2) continue;
      out.push(`G0 X${f3(pl[0][0])} Y${f3(Y(pl[0][1]))} F${o.travelFeed}`, ...down);
      let first = true;
      for (let i = 1; i < pl.length; i++) {
        out.push(`G1 X${f3(pl[i][0])} Y${f3(Y(pl[i][1]))}${first ? ` F${o.drawFeed}` : ''}`);
        first = false;
      }
      out.push(...up);
    }
  });
  out.push('', 'G0 X0 Y0', ...(o.flavor === 'GRBL' ? ['M5'] : []), '; slutt');
  return out.join('\n') + '\n';
}

/** HPGL: 40 plotterenheter per mm, origo nede til venstre, én penn (SPn) per lag. */
export function exportHPGL(layers, paper) {
  const H = paper.heightMm;
  const u = (v) => Math.round(v * 40);
  const out = ['IN;'];
  usable(layers).forEach((layer, k) => {
    out.push(`SP${Math.min(8, k + 1)};`);
    for (const pl of layer.polylines) {
      if (pl.length < 2) continue;
      out.push(`PU${u(pl[0][0])},${u(H - pl[0][1])};`);
      const pts = [];
      for (let i = 1; i < pl.length; i++) pts.push(`${u(pl[i][0])},${u(H - pl[i][1])}`);
      out.push(`PD${pts.join(',')};`);
    }
    out.push('PU;');
  });
  out.push('SP0;');
  return out.join('\n') + '\n';
}

/**
 * DXF i mm, ett DXF-lag per pennelag. Skrevet som R12 (POLYLINE/VERTEX), som alle CAD-,
 * laser- og vinylkutterprogrammer leser; LWPOLYLINE krever R2000 med håndtak og
 * avvises av flere enkle lesere.
 */
export function exportDXF(layers, paper) {
  const H = paper.heightMm;
  const list = usable(layers);
  const name = (l) => `PEN${l.layerIndex + 1}`;
  const aci = (k) => [7, 1, 5, 3, 30, 6, 4, 2][k % 8];
  const o = [];
  const g = (code, val) => o.push(String(code), String(val));
  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$INSUNITS'); g(70, 4);
  g(9, '$EXTMIN'); g(10, 0); g(20, 0);
  g(9, '$EXTMAX'); g(10, f3(paper.widthMm)); g(20, f3(paper.heightMm));
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, list.length);
  list.forEach((l, k) => {
    g(0, 'LAYER'); g(2, name(l)); g(70, 0); g(62, aci(k)); g(6, 'CONTINUOUS');
  });
  g(0, 'ENDTAB');
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  for (const l of list)
    for (const pl of l.polylines) {
      if (pl.length < 2) continue;
      g(0, 'POLYLINE'); g(8, name(l)); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, 0);
      for (const [x, y] of pl) {
        g(0, 'VERTEX'); g(8, name(l)); g(10, f3(x)); g(20, f3(H - y)); g(30, 0);
      }
      g(0, 'SEQEND'); g(8, name(l));
    }
  g(0, 'ENDSEC');
  g(0, 'EOF');
  return o.join('\n') + '\n';
}

/** Én SVG per pennelag, samme arkstørrelse, så de kan legges nøyaktig oppå hverandre. */
export function exportLayerSVGs(layers, paper, { penWidthMm, meta, background, baseName, nodeType = 'corner' }) {
  return usable(layers).map((layer) => ({
    name: `${baseName}_lag${layer.layerIndex + 1}_${(layer.name || 'lag').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'lag'}.svg`,
    data: exportSVG({ layers: [layer], paper, penWidthMm, meta, background, nodeType }),
  }));
}
