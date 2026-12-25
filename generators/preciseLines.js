// generators/preciseLines.js
// Presis strektegning (Urtica 25. des.: «selve tegningen må være presis og med detaljer, mens
// fargeleggingen ikke er det»). Streklaget som legges øverst når et bilde bygges i flere lag.

import { preciseLines } from '../core/preciseLines.js';

export const meta = {
  id: 'preciseLines',
  name: 'Presis strektegning',
  category: 'Bilde: farge og strek i lag',
  usesImage: true,
  seedless: true,
  params: [
    { key: 'sensitivity', label: 'Hvor mange detaljer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6 },
    { key: 'detailMm', label: 'Fineste detalj (grov ← → fin; mm)', reverse: true, type: 'range', min: 0.1, max: 2, step: 0.01, default: 0.22, help: 'Fin gir med nagler, eiker og søm. Grov gir bare de store linjene.' },
    { key: 'shadowLift', label: 'Hent fram linjer i mørke partier', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'colorEdges', label: 'Linjer der bare fargen skifter', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6 },
    { key: 'evenOut', label: 'Jevn ut svake og sterke linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { type: 'heading', label: 'Opprydding' },
    { key: 'minLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 0.3, max: 15, step: 0.1, default: 1.8 },
    { key: 'mergeMm', label: 'Slå sammen dobbeltlinjer nærmere enn (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: 0.45, help: 'En tynn stripe i bildet har to kanter. Her blir de til én strek.' },
    { key: 'joinMm', label: 'Lukk glipper opp til (mm)', type: 'range', min: 0, max: 5, step: 0.05, default: 1 },
    { key: 'smooth', label: 'Glatte linjer', type: 'range', min: 0, max: 6, step: 1, default: 2 },
    { key: 'simplifyMm', label: 'Forenkling (mm)', type: 'range', min: 0.01, max: 0.5, step: 0.01, default: 0.04 },
  ],
};

export function generate({ boundsMm, params: p, imageSampler: img, progress }) {
  const lines = preciseLines(img, boundsMm, p, progress);
  progress?.(1);
  // Ikke #000000: i lagstabelen betyr det «neste standardfarge», og streken skal være svart
  return [{ layerIndex: 0, name: 'Strek', color: '#111111', polylines: lines }];
}
