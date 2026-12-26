// core/imageStore.js
// Husker sist brukte bilde mellom besøk. IndexedDB brukes først, fordi localStorage bare rommer
// noen få MB (et detaljert flyfoto ble for stort og falt ut, Urtica 18. des.). Bildet blir på enheten.

const DB = 'penplotter-generator';
const STORE = 'images';
const KEY = 'last';
const DESIGN_KEY = 'calendar-design'; // designet som er lastet inn i kalenderen

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB mangler'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => { db.close(); resolve(req?.result); };
        t.onerror = t.onabort = () => { db.close(); reject(t.error); };
      })
  );
}

/** Lagrer { name, dataUrl }. Gir true når det gikk. */
export async function saveLastImage(entry) {
  try {
    await tx('readwrite', (s) => s.put(entry, KEY));
    return true;
  } catch {
    return false;
  }
}

/** Henter { name, dataUrl } eller null. */
export async function loadLastImage() {
  try {
    return (await tx('readonly', (s) => s.get(KEY))) || null;
  } catch {
    return null;
  }
}

export async function clearLastImage() {
  try {
    await tx('readwrite', (s) => s.delete(KEY));
  } catch {
    /* ignorer */
  }
}

export async function saveCalendarDesign(design) {
  try {
    await tx('readwrite', (s) => (design ? s.put(design, DESIGN_KEY) : s.delete(DESIGN_KEY)));
    return true;
  } catch {
    return false;
  }
}

export async function loadCalendarDesign() {
  try {
    return (await tx('readonly', (s) => s.get(DESIGN_KEY))) || null;
  } catch {
    return null;
  }
}
