/**
 * Compressione foto prima di salvarle: lato lungo massimo `maxSize` px e JPEG.
 * Un telefono produce foto da 4-8 MB: troppo per IndexedDB e per la rete in cantiere.
 * Dove il browser non sa ridimensionare (o il file non è una foto) restituisce l'originale.
 */
export async function compressImage(file, { maxSize = 1600, quality = 0.8 } = {}) {
  if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    // Se la "compressione" ingrandisce il file, tieni l'originale
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  } finally {
    bitmap?.close?.();
  }
}
