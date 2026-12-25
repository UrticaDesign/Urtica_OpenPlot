// core/tsp.js
// Rute gjennom punkter for TSP-kunst. Kortest mulig rute gir den roligste linjen, så ruten lages i fire steg:
//   1. greedyTour: de korteste forbindelsene først (jevnere utgangspunkt enn nærmeste nabo)
//   2. optimizeTour: 2-opt og Or-opt med nabolister til ingenting blir bedre
//   3. optimizeTour: små lokale omstokkinger («iterated local search») som bare beholdes når ruten blir kortere
//   4. uncrossTour: finner og fjerner de siste kryssingene
// Alt regnes med faste tall fra seed og uten klokke, så samme innstillinger alltid gir samme linje. DOM-fri.

/** De k nærmeste naboene for hvert punkt, i én flat tabell (−1 = færre naboer). */
function neighborTable(X, Y, k) {
  const n = X.length;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    if (X[i] < minX) minX = X[i];
    if (X[i] > maxX) maxX = X[i];
    if (Y[i] < minY) minY = Y[i];
    if (Y[i] > maxY) maxY = Y[i];
  }
  // Omtrent to punkter per rute; grensen på antall ruter gjelder når alle punktene ligger på en linje
  const side = Math.max(maxX - minX, maxY - minY, 1e-6);
  const cs = Math.max(Math.sqrt((Math.max(maxX - minX, side / 1000) * Math.max(maxY - minY, side / 1000) * 2) / n), side / 2000);
  const gw = Math.floor((maxX - minX) / cs) + 1;
  const gh = Math.floor((maxY - minY) / cs) + 1;
  const start = new Int32Array(gw * gh + 1);
  const cell = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    cell[i] = Math.floor((Y[i] - minY) / cs) * gw + Math.floor((X[i] - minX) / cs);
    start[cell[i] + 1]++;
  }
  for (let c = 0; c < gw * gh; c++) start[c + 1] += start[c];
  const at = start.slice(0, gw * gh);
  const ids = new Int32Array(n);
  for (let i = 0; i < n; i++) ids[at[cell[i]]++] = i;
  const out = new Int32Array(n * k).fill(-1);
  const bd = new Float64Array(k);
  const bi = new Int32Array(k);
  const maxR = Math.max(gw, gh);
  for (let i = 0; i < n; i++) {
    const gx = cell[i] % gw, gy = (cell[i] - gx) / gw;
    let m = 0;
    for (let r = 0; r <= maxR; r++) {
      for (let y = gy - r; y <= gy + r; y++) {
        if (y < 0 || y >= gh) continue;
        const step = y === gy - r || y === gy + r || r === 0 ? 1 : 2 * r;
        for (let x = gx - r; x <= gx + r; x += step) {
          if (x < 0 || x >= gw) continue;
          for (let q = start[y * gw + x]; q < start[y * gw + x + 1]; q++) {
            const j = ids[q];
            if (j === i) continue;
            const d = (X[j] - X[i]) ** 2 + (Y[j] - Y[i]) ** 2;
            if (m === k && d >= bd[k - 1]) continue;
            let s = m < k ? m++ : k - 1;
            while (s > 0 && bd[s - 1] > d) {
              bd[s] = bd[s - 1];
              bi[s] = bi[s - 1];
              s--;
            }
            bd[s] = d;
            bi[s] = j;
          }
        }
      }
      if (m === k && (r * cs) ** 2 >= bd[k - 1]) break;
    }
    for (let s = 0; s < m; s++) out[i * k + s] = bi[s];
  }
  return out;
}

/** Lukket rute der de korteste forbindelsene velges først. Returnerer rekkefølgen (indekser). */
export function greedyTour(pts) {
  const n = pts.length;
  if (n < 4) return pts.map((_, i) => i);
  const X = Float64Array.from(pts, (p) => p[0]);
  const Y = Float64Array.from(pts, (p) => p[1]);
  const link = new Int32Array(n * 2).fill(-1);
  const deg = new Uint8Array(n);
  const root = Int32Array.from({ length: n }, (_, i) => i);
  const find = (a) => {
    while (root[a] !== a) a = root[a] = root[root[a]];
    return a;
  };
  let parts = n;
  let active = root.slice();
  let k = 8;
  while (parts > 1) {
    // Naboer bare blant løse ender; det blir færre og færre av dem for hver runde
    const ax = Float64Array.from(active, (i) => X[i]);
    const ay = Float64Array.from(active, (i) => Y[i]);
    const nb = neighborTable(ax, ay, k);
    const A = [], B = [], D = [];
    for (let i = 0; i < active.length; i++) {
      for (let s = 0; s < k; s++) {
        const j = nb[i * k + s];
        if (j < 0) break;
        const a = active[i], b = active[j];
        if (find(a) === find(b)) continue;
        A.push(a);
        B.push(b);
        D.push((X[a] - X[b]) ** 2 + (Y[a] - Y[b]) ** 2);
      }
    }
    const order = Int32Array.from({ length: D.length }, (_, i) => i).sort((p, q) => D[p] - D[q] || p - q);
    for (const e of order) {
      const a = A[e], b = B[e];
      if (deg[a] > 1 || deg[b] > 1) continue;
      const ra = find(a), rb = find(b);
      if (ra === rb) continue;
      link[a * 2 + deg[a]++] = b;
      link[b * 2 + deg[b]++] = a;
      root[ra] = rb;
      parts--;
    }
    active = active.filter((i) => deg[i] < 2);
    k = 6;
  }
  // Følg lenkene fra den ene enden til den andre
  let cur = 0;
  for (let i = 0; i < n; i++) if (deg[i] < 2) { cur = i; break; }
  const tour = [];
  let prev = -1;
  while (cur >= 0 && tour.length < n) {
    tour.push(cur);
    const a = link[cur * 2], b = link[cur * 2 + 1];
    const nx = a !== prev ? a : b;
    prev = cur;
    cur = nx;
  }
  return tour;
}

/**
 * Forbedrer en lukket rute på stedet: 2-opt og Or-opt til ingenting blir bedre, deretter `kicks` små
 * omstokkinger som bare beholdes når ruten blir kortere. rng: { random() }.
 */
export function optimizeTour(pts, tour, { kicks = 0, rng = null, onProgress = null } = {}) {
  const n = tour.length;
  if (n < 5) return tour;
  const K = Math.min(8, n - 1);
  const X = Float64Array.from(pts, (p) => p[0]);
  const Y = Float64Array.from(pts, (p) => p[1]);
  const nb = neighborTable(X, Y, K);
  const T = Int32Array.from(tour);
  const pos = new Int32Array(n);
  for (let i = 0; i < n; i++) pos[T[i]] = i;
  const d = (a, b) => Math.sqrt((X[a] - X[b]) ** 2 + (Y[a] - Y[b]) ** 2);
  const next = (i) => (i + 1 === n ? 0 : i + 1);
  const prev = (i) => (i === 0 ? n - 1 : i - 1);

  // Alle endringer er snuinger av en bit av ruten. De føres i en logg, så en omstokking kan tas tilbake.
  let log = null;
  const reverse = (i, j) => {
    // Snu biten fra plass i til j (rundt enden om nødvendig). Den korteste siden snus; ruten blir den samme.
    let len = j - i + 1;
    if (len <= 0) len += n;
    if (len * 2 > n) {
      const a = next(j);
      j = prev(i);
      i = a;
      len = n - len;
    }
    if (log) log.push(i, j);
    for (let s = len >> 1; s > 0; s--) {
      const a = T[i], b = T[j];
      T[i] = b;
      pos[b] = i;
      T[j] = a;
      pos[a] = j;
      i = next(i);
      j = prev(j);
    }
  };

  const queue = new Int32Array(n);
  const queued = new Uint8Array(n);
  let qh = 0, qn = 0;
  const push = (c) => {
    if (queued[c]) return;
    queued[c] = 1;
    queue[(qh + qn++) % n] = c;
  };

  /** Prøver å forbedre rundt punkt a. Returnerer hvor mye kortere ruten ble (0 = ingenting). */
  const improve = (a) => {
    for (let dir = 0; dir < 2; dir++) {
      const i = pos[a];
      const b = T[dir === 0 ? next(i) : prev(i)];
      const dab = d(a, b);
      for (let s = 0; s < K; s++) {
        const c = nb[a * K + s];
        const dac = d(a, c);
        if (dac >= dab) break;
        const j = pos[c];
        const e = T[dir === 0 ? next(j) : prev(j)];
        const gain = dab + d(c, e) - dac - d(b, e);
        if (gain > 1e-9) {
          if (dir === 0) reverse(next(i), j);
          else reverse(j, prev(i));
          push(a); push(b); push(c); push(e);
          return gain;
        }
      }
    }
    // Or-opt: flytt en bit på 1–3 punkter som starter i a, inn mellom en nabo og punktet ved siden av
    for (let dir = 0; dir < 2; dir++) {
      const step = dir === 0 ? next : prev;
      const back = dir === 0 ? prev : next;
      let end = pos[a];
      const before = T[back(pos[a])];
      for (let len = 1; len <= 3; len++) {
        if (len > 1) end = step(end);
        const z = T[end];
        const after = T[step(end)];
        if (after === before) break;
        const freed = d(before, a) + d(z, after) - d(before, after);
        if (freed <= 1e-9) continue;
        for (let s = 0; s < K; s++) {
          const c = nb[a * K + s];
          const dac = d(a, c);
          if (dac >= freed) break;
          const j = pos[c];
          let off = dir === 0 ? j - pos[a] : pos[a] - j;
          if (off < 0) off += n;
          if (off < len) continue; // c er med i biten
          for (let side = 0; side < 2; side++) {
            const f = T[side === 0 ? next(j) : prev(j)];
            let fo = dir === 0 ? pos[f] - pos[a] : pos[a] - pos[f];
            if (fo < 0) fo += n;
            if (fo < len) continue;
            const gain = freed + d(c, f) - dac - d(z, f);
            if (gain > 1e-9) {
              moveSegment(before, a, z, after, c, f, side === dir);
              push(a); push(z); push(before); push(after); push(c); push(f);
              return gain;
            }
          }
        }
      }
    }
    return 0;
  };

  /** Bytter kantene a–b og c–e (samme retning i ruten) med a–c og b–e. */
  const swap = (a, b, c, e) => {
    if (T[next(pos[a])] === b) reverse(pos[b], pos[c]);
    else reverse(pos[a], pos[e]);
  };
  /**
   * Flytter biten a…z (mellom before og after) inn mellom c og f, med a mot c og z mot f.
   * cFirst: c kommer før f når ruten følges fra after og videre.
   */
  const moveSegment = (before, a, z, after, c, f, cFirst) => {
    if (cFirst) {
      if (after !== c) {
        swap(before, a, c, f); // before c…after z…a f
        swap(before, c, after, z); // before after…c z…a f
        swap(c, z, a, f); // before after…c a…z f
      } else {
        // Bare ett punkt mellom biten og målet: before a…z c f → before c a…z f
        swap(before, a, c, f); // before c z…a f
        swap(c, z, a, f);
      }
    } else {
      swap(before, a, f, c); // before f…after z…a c
      if (after !== f) swap(before, f, after, z); // before after…f z…a c
    }
  };

  const drain = () => {
    let total = 0;
    while (qn > 0) {
      const c = queue[qh];
      qh = (qh + 1) % n;
      qn--;
      queued[c] = 0;
      for (let g = improve(c); g > 0; g = improve(c)) total += g;
    }
    return total;
  };

  for (let i = 0; i < n; i++) push(T[i]);
  drain();
  onProgress?.(0.3);

  // Små omstokkinger: to nabobiter bytter plass, området rundt forbedres på nytt, og resultatet
  // beholdes bare hvis ruten ble kortere
  if (rng && n >= 12) {
    const span = Math.min(50, Math.floor((n - 2) / 3));
    log = [];
    for (let t = 0; t < kicks; t++) {
      log.length = 0;
      const i = Math.floor(rng.random() * n);
      const l1 = 1 + Math.floor(rng.random() * span);
      const l2 = 1 + Math.floor(rng.random() * span);
      const at = (o) => T[(i + o) % n];
      const p0 = at(0), a = at(1), z = at(l1), after = at(l1 + 1), c = at(l1 + l2), f = at(l1 + l2 + 1);
      const worse = d(p0, after) + d(c, a) + d(z, f) - d(p0, a) - d(z, after) - d(c, f);
      moveSegment(p0, a, z, after, c, f, true);
      push(p0); push(a); push(z); push(after); push(c); push(f);
      if (drain() < worse - 1e-9) {
        for (let q = log.length - 2; q >= 0; q -= 2) {
          let x = log[q], y = log[q + 1];
          let len = y - x + 1;
          if (len <= 0) len += n;
          for (let s = len >> 1; s > 0; s--) {
            const u = T[x], v = T[y];
            T[x] = v;
            pos[v] = x;
            T[y] = u;
            pos[u] = y;
            x = next(x);
            y = prev(y);
          }
        }
      }
      if ((t & 1023) === 0) onProgress?.(0.3 + (0.65 * t) / kicks);
    }
    log = null;
  }

  // De siste kryssingene: å bytte om to kanter som krysser, gjør alltid ruten kortere, så dette tar slutt
  for (let round = 0; round < 60; round++) {
    const found = crossings(X, Y, T);
    if (!found.length) break;
    for (const [a, b, c, e] of found) {
      if (T[next(pos[a])] === b && T[next(pos[c])] === e) swap(a, b, c, e);
      else if (T[prev(pos[a])] === b && T[prev(pos[c])] === e) swap(a, b, c, e);
    }
  }
  for (let i = 0; i < n; i++) tour[i] = T[i];
  onProgress?.(1);
  return tour;
}

/** Kantene i en lukket rute som krysser hverandre: [[a, b, c, e]] der a→b krysser c→e. */
function crossings(X, Y, T) {
  const n = T.length;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, total = 0;
  for (let i = 0; i < n; i++) {
    const a = T[i], b = T[(i + 1) % n];
    minX = Math.min(minX, X[a]);
    maxX = Math.max(maxX, X[a]);
    minY = Math.min(minY, Y[a]);
    maxY = Math.max(maxY, Y[a]);
    total += Math.hypot(X[a] - X[b], Y[a] - Y[b]);
  }
  const cs = Math.max((total / n) * 1.5, Math.max(maxX - minX, maxY - minY) / 1500, 1e-6);
  const gw = Math.floor((maxX - minX) / cs) + 1;
  const cells = new Map();
  const out = [];
  const side = (p, q, r) => (X[q] - X[p]) * (Y[r] - Y[p]) - (Y[q] - Y[p]) * (X[r] - X[p]);
  const seen = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const a = T[i], b = T[(i + 1) % n];
    const x0 = Math.floor((Math.min(X[a], X[b]) - minX) / cs), x1 = Math.floor((Math.max(X[a], X[b]) - minX) / cs);
    const y0 = Math.floor((Math.min(Y[a], Y[b]) - minY) / cs), y1 = Math.floor((Math.max(Y[a], Y[b]) - minY) / cs);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const key = y * gw + x;
        let list = cells.get(key);
        if (!list) cells.set(key, (list = []));
        for (const j of list) {
          if (seen[j] === i) continue;
          seen[j] = i;
          const c = T[j], e = T[(j + 1) % n];
          if (c === a || c === b || e === a || e === b) continue;
          if (side(a, b, c) * side(a, b, e) < 0 && side(c, e, a) * side(c, e, b) < 0) out.push([a, b, c, e]);
        }
        list.push(i);
      }
    }
  }
  return out;
}

/** Antall kryssinger i en lukket rute (til tester). */
export function countCrossings(pts, tour) {
  return crossings(Float64Array.from(pts, (p) => p[0]), Float64Array.from(pts, (p) => p[1]), tour).length;
}
