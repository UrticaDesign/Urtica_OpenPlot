// core/prng.js
// Deterministisk Mulberry32 PRNG. DOM-fri og p5-fri, så den kan kjøres i Web Worker.
// Alle generatorer får en rng-instans injisert og skal aldri bruke Math.random().

/** Lager en rå Mulberry32-funksjon som returnerer flyttall i [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Blander et heltall slik at nærliggende seeds gir helt ulike sekvenser. */
export function hashSeed(seed, salt = 0) {
  let h = (seed ^ Math.imul(salt + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Lager et rng-objekt med hjelpefunksjoner.
 * rng.random()          -> [0, 1)
 * rng.range(a, b)       -> [a, b)
 * rng.int(a, b)         -> heltall i [a, b] (inklusivt)
 * rng.bool(p)           -> true med sannsynlighet p
 * rng.gaussian(m, sd)   -> normalfordelt (Box-Muller)
 * rng.pick(arr)         -> tilfeldig element
 * rng.shuffle(arr)      -> stokker en kopi
 * rng.fork(salt)        -> ny uavhengig rng avledet fra samme seed
 */
export function createRng(seed) {
  const baseSeed = seed >>> 0;
  const next = mulberry32(hashSeed(baseSeed, 1));
  let spareGaussian = null;

  const rng = {
    seed: baseSeed,
    random: next,
    range(a, b) {
      return a + (b - a) * next();
    },
    int(a, b) {
      return a + Math.floor(next() * (b - a + 1));
    },
    bool(p = 0.5) {
      return next() < p;
    },
    gaussian(mean = 0, sd = 1) {
      if (spareGaussian !== null) {
        const v = spareGaussian;
        spareGaussian = null;
        return mean + sd * v;
      }
      let u = 0;
      let v = 0;
      while (u === 0) u = next();
      while (v === 0) v = next();
      const mag = Math.sqrt(-2 * Math.log(u));
      spareGaussian = mag * Math.sin(Math.PI * 2 * v);
      return mean + sd * mag * Math.cos(Math.PI * 2 * v);
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle(arr) {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    fork(salt = 1) {
      return createRng(hashSeed(baseSeed, 1000 + salt));
    },
  };
  return rng;
}

export function randomSeed() {
  // Eneste sted Math.random() er lov: å velge en ny seed i UI-et.
  return 1 + Math.floor(Math.random() * 999999);
}
