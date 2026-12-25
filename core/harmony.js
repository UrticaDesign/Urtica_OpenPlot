import { snapToRule } from './proportions.js';
// core/harmony.js
// «Terningen» under hver algoritme: nye, harmoniske innstillinger i stedet for helt tilfeldige.
// - Har algoritmen ferdige stiler, velges en av dem først.
// - Tall trekkes rundt standardverdien (der de fleste algoritmer ser balanserte ut),
//   ikke over hele slideren, og tunge innstillinger (antall, steg, oppløsning ...) holdes nede,
//   så tegningen ikke blir for tett for én penn eller for treg å regne ut.
// - Innstillinger som er låst, eller som brukeren selv har endret, blir stående.
// DOM-fri.

/** Innstillinger som gjør beregningen tung eller tegningen tett når de øker. */
export const HEAVY_KEY = /count|steps|points|iterations|iter|samples|nodes|resolution|grid|particles|depth|levels|lines|rings|passes|seeds|nails|strokes|density|octaves|maxCircles|threads|agents|cells/i;

function triangular(rng) {
  return (rng() + rng()) / 2; // topp i midten
}

function snap(v, def) {
  const step = def.step || 0;
  let out = step ? Math.round((v - def.min) / step) * step + def.min : v;
  out = Math.max(def.min, Math.min(def.max, out));
  const dec = step && step < 1 ? Math.min(6, String(step).split('.')[1]?.length || 0) : 0;
  return dec ? Number(out.toFixed(dec)) : Math.round(out);
}

function randomRange(def, current, rng, spread = 0.35) {
  const span = def.max - def.min;
  const center = def.default ?? current ?? (def.min + def.max) / 2;
  let lo = Math.max(def.min, center - span * spread);
  let hi = Math.min(def.max, center + span * spread);
  if (HEAVY_KEY.test(def.key)) {
    // Tunge innstillinger: fra litt under til litt over standard, aldri mye mer
    lo = Math.max(def.min, center * 0.5);
    hi = Math.min(def.max, Math.max(center * 1.3, lo + (def.step || 0)));
  }
  // Egne grenser for terningen (diceMin/diceMax): holder den innenfor det som blir harmonisk
  if (def.diceMin != null) lo = Math.max(lo, def.diceMin);
  if (def.diceMax != null) hi = Math.min(hi, def.diceMax);
  if (hi < lo) hi = lo;
  let v = lo + (hi - lo) * triangular(rng);
  // Harmoniske verdier: terningen lander på hele forhold (f.eks. frekvenser 1, 2, 3 …), pluss en
  // liten fast forskyvning der det gir den langsomme vandringen (diceOffset)
  if (def.diceStep) v = Math.round(v / def.diceStep) * def.diceStep + (def.diceOffset || 0);
  return snap(v, def);
}

/**
 * @param {object} meta     generatorens meta
 * @param {object} params   nåværende innstillinger
 * @param {object} o
 * @param {Set<string>} [o.keep]  nøkler som ikke skal endres (låst eller endret av brukeren)
 * @param {Set<string>} [o.hidden]  nøkler som ikke vises nå (enkel visning); bare en stil kan endre dem
 * @param {() => number} [o.random]  tilfeldighetskilde 0..1
 * @returns {{ params: object, changed: string[], preset: string|null }}
 */
export function harmonize(meta, params, { keep = new Set(), hidden = new Set(), random = Math.random, rule = null } = {}) {
  const out = { ...params };
  const changed = [];
  let preset = null;
  const defs = meta.params.filter((d) => d.key && d.type !== 'heading' && d.type !== 'text');
  const presetDef = defs.find((d) => d.preset && meta.presets);
  const fromPreset = new Set();
  if (presetDef && !keep.has(presetDef.key)) {
    const names = Object.keys(meta.presets).filter((n) => n !== 'custom');
    if (names.length) {
      preset = names[Math.floor(random() * names.length)];
      out[presetDef.key] = preset;
      changed.push(presetDef.key);
      for (const [k, v] of Object.entries(meta.presets[preset])) {
        if (keep.has(k)) continue;
        out[k] = v;
        fromPreset.add(k);
        changed.push(k);
      }
    }
  }
  for (const def of defs) {
    if (keep.has(def.key) || hidden.has(def.key) || def.preset || def.noRandom) continue;
    // Etter en stil endres bare tallene litt, så stilen fortsatt kjennes igjen
    const nudge = fromPreset.has(def.key);
    if (def.type === 'range') {
      const base = { ...def, default: nudge ? out[def.key] : def.default };
      let v = randomRange(base, out[def.key], random, nudge ? 0.08 : 0.35);
      // Harmoniske proporsjoner: tall fra rekken, gylden vinkel, regelens forhold
      if (rule && !def.diceStep) {
        const sv = snapToRule(def, v, rule);
        if (!(HEAVY_KEY.test(def.key) && sv > v)) v = sv;
      }
      if (v !== out[def.key]) { out[def.key] = v; changed.push(def.key); }
    } else if (def.type === 'select' && !nudge) {
      // Velg et annet alternativ omtrent hver tredje gang, ellers behold
      if (random() < 0.35) {
        const opts = def.options.filter((o) => o !== 'custom' && o !== 'none');
        if (opts.length) {
          const v = opts[Math.floor(random() * opts.length)];
          if (v !== out[def.key]) { out[def.key] = v; changed.push(def.key); }
        }
      }
    } else if (def.type === 'checkbox' && !nudge) {
      if (random() < 0.2) { out[def.key] = !out[def.key]; changed.push(def.key); }
    }
  }
  return { params: out, changed: [...new Set(changed)], preset };
}

/** Er verdien så høy at beregningen kan bli treg? (tung nøkkel og over 2× standard) */
export function isHeavyValue(def, v) {
  if (!def || def.type !== 'range' || !HEAVY_KEY.test(def.key)) return false;
  const d = def.default ?? (def.min + def.max) / 2;
  return d > 0 && v > d * 2.5 && v > def.min + (def.max - def.min) * 0.4;
}
