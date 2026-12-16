// core/lsystem.js
// Lindenmayer-systemer: strengomskriving og en skilpaddetolker i millimeter. DOM-fri.
// F og G tegner, f flytter uten å tegne, + og - svinger, [ og ] lagrer og henter posisjon.

/** Utvider aksiomet n ganger. rules: { F: 'F+F', ... }. Stopper ved maxLen tegn. */
export function expand(axiom, rules, n, maxLen = 600000) {
  let s = axiom;
  for (let i = 0; i < n; i++) {
    let out = '';
    for (const ch of s) {
      out += rules[ch] ?? ch;
      if (out.length > maxLen) return s;
    }
    s = out;
  }
  return s;
}

/**
 * Tolker strengen. Gir { lines: [[[x,y],...]], leaves: [[x,y,depth]] } der hver sammenhengende
 * strek er én polylinje (grener starter nye linjer).
 * o: { angleDeg, startAngleDeg, step, decay, angleJitterDeg, lengthJitter, rng, draw: 'FG', depthOf }
 */
export function turtle(str, o) {
  const draw = o.draw || 'FGAB';
  const rad = Math.PI / 180;
  let x = 0;
  let y = 0;
  let a = (o.startAngleDeg ?? -90) * rad;
  let len = o.step ?? 1;
  let depth = 0;
  const stack = [];
  const lines = [];
  const leaves = [];
  let cur = [[x, y]];
  const flush = () => {
    if (cur.length > 1) lines.push({ pts: cur, depth });
  };
  for (const ch of str) {
    if (draw.includes(ch) || ch === 'f') {
      const jl = o.lengthJitter && o.rng ? 1 + o.rng.range(-o.lengthJitter, o.lengthJitter) : 1;
      x += Math.cos(a) * len * jl;
      y += Math.sin(a) * len * jl;
      if (ch === 'f') {
        flush();
        cur = [[x, y]];
      } else cur.push([x, y]);
    } else if (ch === '+' || ch === '-') {
      const j = o.angleJitterDeg && o.rng ? o.rng.range(-o.angleJitterDeg, o.angleJitterDeg) : 0;
      a += (ch === '+' ? 1 : -1) * (o.angleDeg + j) * rad;
    } else if (ch === '|') a += Math.PI;
    else if (ch === '[') {
      stack.push([x, y, a, len, depth]);
      depth++;
      len *= o.decay ?? 1;
    } else if (ch === ']') {
      leaves.push([x, y, depth]);
      flush();
      [x, y, a, len, depth] = stack.pop() || [0, 0, a, len, 0];
      cur = [[x, y]];
    }
  }
  flush();
  return { lines, leaves };
}
