// core/connectDetails.js
// Fine streker fra bildet kobles på linjer som alt er sammenhengende («Sammenhengende skisse»).
// Hver strek får en kort bro til nærmeste linje eller til en strek som alt er koblet på (Prims
// algoritme). Linjen går ut på streken og tilbake over den, så laget fortsatt er én linje. DOM-fri.

/** Setter inn punkter så ingen bit er lengre enn step. */
export function densify(pl, step) {
  const out = [pl[0]];
  for (let i = 1; i < pl.length; i++) {
    const [ax, ay] = pl[i - 1], [bx, by] = pl[i];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / step);
    for (let k = 1; k < n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
    out.push(pl[i]);
  }
  return out;
}

/** Punktene i ruter på size mm, lagret som tall (host, punkt). */
function cellIndex(size) {
  const map = new Map();
  const key = (i, j) => (i + 32768) * 65536 + (j + 32768);
  return {
    add(x, y, host, idx) {
      const k = key(Math.floor(x / size), Math.floor(y / size));
      const a = map.get(k);
      if (a) a.push(host, idx);
      else map.set(k, [host, idx]);
    },
    at: (i, j) => map.get(key(i, j)),
  };
}

const direction = (pl, i) => {
  const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

const span = (pl) => {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
};

/**
 * @param paths  sammenhengende linjer (én per lag eller del av et lag)
 * @param lines  løse streker
 * @param o { reachMm: lengste bro, clearMm: streker nærmere enn dette langs en linje er unødvendige, minLengthMm }
 * @returns { paths: like mange linjer som inn, attached, dropped }
 */
export function connectDetails(paths, lines, { reachMm = 3, clearMm = 0.3, minLengthMm = 1 } = {}) {
  const step = 0.5;
  const hosts = paths.map((p) => ({ pts: densify(p, step), kids: new Map() }));
  const nBase = hosts.length;

  // Der en strek ligger langs en linje som alt finnes, tegnes den ikke på nytt
  if (clearMm > 0) {
    const near = cellIndex(clearMm);
    hosts.forEach((h, hi) => h.pts.forEach((q, i) => near.add(q[0], q[1], hi, i)));
    const covered = (pl, i) => {
      const [x, y] = pl[i], [dx, dy] = direction(pl, i);
      const ci = Math.floor(x / clearMm), cj = Math.floor(y / clearMm);
      for (let a = ci - 1; a <= ci + 1; a++)
        for (let b = cj - 1; b <= cj + 1; b++) {
          const c = near.at(a, b);
          if (!c) continue;
          for (let k = 0; k < c.length; k += 2) {
            const pts = hosts[c[k]].pts, q = pts[c[k + 1]];
            if ((q[0] - x) ** 2 + (q[1] - y) ** 2 > clearMm * clearMm) continue;
            const [ex, ey] = direction(pts, c[k + 1]);
            if (Math.abs(dx * ex + dy * ey) > 0.8) return true;
          }
        }
      return false;
    };
    const free = [];
    for (const raw of lines) {
      const pl = densify(raw, Math.min(step, clearMm));
      let cur = [];
      const flush = () => {
        if (cur.length > 1 && span(cur) >= minLengthMm) free.push(cur);
        cur = [];
      };
      pl.forEach((q, i) => (covered(pl, i) ? flush() : cur.push(q)));
      flush();
    }
    lines = free;
  } else lines = lines.map((l) => densify(l, step));
  for (const pts of lines) hosts.push({ pts, kids: new Map() });

  const size = Math.max(0.4, Math.min(1, reachMm / 4));
  const rings = Math.ceil(reachMm / size) + 1;
  const base = cellIndex(size), loose = cellIndex(size);
  hosts.forEach((h, hi) => h.pts.forEach((q, i) => (hi < nBase ? base : loose).add(q[0], q[1], hi, i)));

  // Kø med de korteste broene først
  const heap = [];
  const push = (e) => {
    let i = heap.length;
    heap.push(e);
    while (i && heap[(i - 1) >> 1].d > e.d) {
      heap[i] = heap[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    heap[i] = e;
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1].d < heap[c].d) c++;
        if (heap[c].d >= last.d) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top;
  };

  // Hver strek: nærmeste punkt på linjene som er sammenhengende fra før (søker utover, ring for ring)
  for (let li = nBase; li < hosts.length; li++) {
    const pts = hosts[li].pts;
    let bd = reachMm * reachMm, best = null;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      const ci = Math.floor(x / size), cj = Math.floor(y / size);
      for (let r = 0; r <= rings; r++) {
        if (r > 1 && ((r - 1) * size) ** 2 > bd) break;
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b += Math.abs(a) === r ? 1 : 2 * r || 1) {
            const c = base.at(ci + a, cj + b);
            if (!c) continue;
            for (let k = 0; k < c.length; k += 2) {
              const q = hosts[c[k]].pts[c[k + 1]];
              const d = (q[0] - x) ** 2 + (q[1] - y) ** 2;
              if (d < bd) {
                bd = d;
                best = { d, host: c[k], at: c[k + 1], line: li, childAt: i };
              }
            }
          }
      }
    }
    if (best) push(best);
  }

  const done = new Uint8Array(hosts.length);
  const reach2 = reachMm * reachMm;
  const seen = new Float64Array(hosts.length).fill(Infinity); // korteste bro som alt ligger i køen
  let attached = 0;
  while (heap.length) {
    const e = pop();
    if (done[e.line]) continue;
    done[e.line] = 1;
    attached++;
    const kids = hosts[e.host].kids;
    if (!kids.has(e.at)) kids.set(e.at, []);
    kids.get(e.at).push({ line: e.line, at: e.childAt });
    // Naboer som kan henge seg på denne streken
    const pts = hosts[e.line].pts;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      const ci = Math.floor(x / size), cj = Math.floor(y / size);
      for (let a = ci - rings; a <= ci + rings; a++)
        for (let b = cj - rings; b <= cj + rings; b++) {
          const c = loose.at(a, b);
          if (!c) continue;
          for (let k = 0; k < c.length; k += 2) {
            const li = c[k];
            if (done[li]) continue;
            const q = hosts[li].pts[c[k + 1]];
            const d = (q[0] - x) ** 2 + (q[1] - y) ** 2;
            if (d > reach2 || d >= seen[li]) continue;
            seen[li] = d;
            push({ d, host: e.line, at: i, line: li, childAt: c[k + 1] });
          }
        }
    }
  }

  const out = [];
  const kidsAt = (h, i, cur) => {
    const ks = h.kids.get(i);
    if (!ks) return;
    h.kids.delete(i); // bare første gang punktet passeres
    for (const k of ks) {
      walk(hosts[k.line], k.at, cur);
      cur.push(h.pts[i]);
    }
  };
  const walk = (h, at, cur) => {
    const p = h.pts, n = p.length;
    const visit = (i) => {
      cur.push(p[i]);
      kidsAt(h, i, cur);
    };
    visit(at);
    if (n > 3 && Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 1e-6) {
      for (let t = 1; t < n; t++) visit((at + t) % (n - 1));
      return;
    }
    // Den korteste enden først
    const ends = at < n - 1 - at ? [-1, 1] : [1, -1];
    for (const s of ends) {
      const end = s < 0 ? 0 : n - 1;
      for (let i = at; i !== end; ) visit((i += s));
      for (let i = end; i !== at; ) cur.push(p[(i -= s)]);
    }
  };
  for (let hi = 0; hi < nBase; hi++) {
    const cur = [];
    hosts[hi].pts.forEach((q, i) => {
      cur.push(q);
      kidsAt(hosts[hi], i, cur);
    });
    out.push(cur);
  }
  return { paths: out, attached, dropped: hosts.length - nBase - attached };
}
