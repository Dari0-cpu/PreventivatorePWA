/**
 * Da foto di un timbro/firma su carta a PNG trasparente ritagliato.
 * Stesso metodo di FirmaLocale: sopra la soglia di luminosità il pixel sparisce,
 * poco sotto sfuma (bordi morbidi), poi si tagliano i margini vuoti.
 */

export const DEFAULT_THRESHOLD = 215;
const FEATHER = 45;
const MAX_SIDE = 1400;

/** Rende trasparente lo sfondo chiaro. Modifica e restituisce `data` (RGBA). */
export function knockOutBackground(data, threshold = DEFAULT_THRESHOLD) {
  const low = Math.max(0, threshold - FEATHER);
  for (let i = 0; i < data.length; i += 4) {
    const light = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    if (light >= threshold) data[i + 3] = 0;
    else if (light > low) data[i + 3] = Math.round((data[i + 3] * (threshold - light)) / (threshold - low));
  }
  return data;
}

/** Rettangolo con qualcosa di visibile, oppure null se l'immagine è vuota. */
export function contentBox(data, width, height) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] <= 6) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** File scelto -> canvas ridotto, pronto da ripulire più volte cambiando soglia. */
export async function readPhoto(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Immagine non leggibile: usa una foto JPG o PNG.');
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = canvasOf(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas;
}

/** Canvas ripulito e ritagliato; null se con questa soglia non resta nulla. */
export function cleanPhoto(source, { removeBackground = true, threshold = DEFAULT_THRESHOLD } = {}) {
  const { width, height } = source;
  const image = source.getContext('2d').getImageData(0, 0, width, height);
  if (removeBackground) knockOutBackground(image.data, threshold);
  const box = contentBox(image.data, width, height);
  if (!box) return null;
  const out = canvasOf(box.width, box.height);
  out.getContext('2d').putImageData(image, -box.left, -box.top);
  return out;
}

/** Testo (la data) come immagine trasparente, da posare come una firma. */
export function textAsset(text) {
  const canvas = canvasOf(1, 1);
  const font = '600 96px Inter, Arial, sans-serif';
  canvas.getContext('2d').font = font;
  canvas.width = Math.ceil(canvas.getContext('2d').measureText(text).width) + 8;
  canvas.height = 96;
  const ctx = canvas.getContext('2d'); // ridimensionare azzera lo stato
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1c1c1b';
  ctx.fillText(text, 4, 50);
  return { id: 'data', kind: 'data', name: text, ratio: canvas.height / canvas.width, image: { id: `data:${text}`, src: canvas.toDataURL('image/png') } };
}

export function toPng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Immagine non salvata.'))), 'image/png');
  });
}
