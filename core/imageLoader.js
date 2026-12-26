// core/imageLoader.js
// Hovedtråden: dekoder opplastede bilder (JPG/PNG/WebP) til rå piksler
// ({ id, name, data: Uint8ClampedArray, width, height }) som kan sendes til Web Workeren.
// Dette er den eneste bildemodulen som bruker DOM/canvas.

const MAX_SIDE = 1600; // nok detaljer for A3, og raskt å filtrere

let counter = 0;

function newId(name) {
  counter += 1;
  return `${name}-${Date.now().toString(36)}-${counter}`;
}

function drawToPixels(source, srcW, srcH, name, maxSide = MAX_SIDE) {
  const k = Math.min(1, maxSide / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * k));
  const h = Math.max(1, Math.round(srcH * k));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  return { id: newId(name), name, data: imgData.data, width: w, height: h, thumbnail: canvas.toDataURL('image/jpeg', 0.7) };
}

/** Bilde fra piksler programmet har regnet ut selv: { data, width, height }. */
export function imageFromPixels({ data, width, height }, name) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
  return drawToPixels(canvas, width, height, name);
}

/** Leser en File (fra <input type=file> eller dra-og-slipp). */
export async function loadImageFile(file, maxSide = MAX_SIDE) {
  if (!file || !/^image\//.test(file.type)) throw new Error('Filen er ikke et bilde');
  // imageOrientation: 'from-image' respekterer EXIF-rotasjon fra mobilkamera
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('Nettleseren kan ikke åpne dette bildet. Lagre det som JPG eller PNG, og prøv igjen.');
  });
  try {
    return drawToPixels(bitmap, bitmap.width, bitmap.height, file.name.replace(/\.[^.]+$/, ''), maxSide);
  } finally {
    bitmap.close?.();
  }
}

/** Leser et bilde fra en URL (også data-URL). */
export async function loadImageUrl(url, name, maxSide = MAX_SIDE) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Kunne ikke hente ${name}`);
  return loadImageBlob(await res.blob(), name, maxSide);
}

/** Leser et bilde fra en Blob. */
export async function loadImageBlob(blob, name, maxSide = MAX_SIDE) {
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  try {
    return drawToPixels(bitmap, bitmap.width, bitmap.height, name, maxSide);
  } finally {
    bitmap.close?.();
  }
}

/** Pikslene som PNG (tapsfritt), til å huske bildet mellom besøk. */
export function imageToPngBlob(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** Demobildet: ammonitt-gravyren i assets/. Faller tilbake til et tegnet bilde uten nett. */
export async function loadDemoImage() {
  try {
    return await loadImageUrl(new URL('../assets/demo-ammonite.jpg', import.meta.url).href, 'demo');
  } catch {
    return createDemoImage();
  }
}

/**
 * Lager et demobilde (skyggelagt kule, gradient og former) så bildegeneratorene
 * viser noe før brukeren har lastet opp et eget bilde.
 */
export function createDemoImage(width = 800, height = 1000) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#f4f4f4');
  bg.addColorStop(1, '#9a9a9a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Gulv-skygge
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(width * 0.52, height * 0.78, width * 0.3, height * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Kule med lys oppe til venstre
  const r = width * 0.3;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const sphere = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.05, cx, cy, r);
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.45, '#8a8a8a');
  sphere.addColorStop(1, '#151515');
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Mørk ramme-stripe og en liten lys sirkel for kontrast
  ctx.fillStyle = '#222';
  ctx.fillRect(width * 0.08, height * 0.08, width * 0.84, height * 0.03);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(width * 0.8, height * 0.22, width * 0.06, 0, Math.PI * 2);
  ctx.fill();

  return drawToPixels(canvas, width, height, 'demo', MAX_SIDE);
}
