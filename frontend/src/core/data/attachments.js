import { supabase as sharedSupabase } from '../../lib/supabase';
import { getDb } from './db';
import { makeId } from './repository';

/**
 * Allegati (foto, firme, sfondi CAD).
 *
 * Il documento conserva solo un riferimento `{ id, path, caption }`.
 * Il file vive in IndexedDB (copia Blob, subito disponibile anche offline) e
 * viene caricato in background nel bucket privato Supabase `allegati`.
 * Percorso: `<user_id>/<id>.<ext>`, richiesto dalle policy della migrazione 0002.
 */

export const BUCKET = 'allegati';
/** Sottocartella dei timbri e delle firme dell'account: si aprono solo dall'account che li ha caricati. */
export const SIGNATURE_FOLDER = 'firme';

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
};

/** { id, path, caption } -> true. */
export function isAttachmentRef(value) {
  return Boolean(
    value && typeof value === 'object' && typeof value.id === 'string' && typeof value.path === 'string',
  );
}

export function isDataUrl(value) {
  return typeof value === 'string' && /^data:[^;,]+(;[^,]*)?,/.test(value);
}

/** "data:image/png;base64,...." -> Blob. */
export function dataUrlToBlob(dataUrl) {
  const comma = dataUrl.indexOf(',');
  const header = dataUrl.slice(5, comma);
  const [mime, ...flags] = header.split(';');
  const body = dataUrl.slice(comma + 1);
  let bytes;
  if (flags.includes('base64')) {
    const binary = atob(body);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  } else {
    bytes = new TextEncoder().encode(decodeURIComponent(body));
  }
  return new Blob([bytes], { type: mime || 'application/octet-stream' });
}

export function createAttachments({
  db = getDb(),
  supabase = sharedSupabase,
  bucket = BUCKET,
  getUserId = async () => {
    const { data } = (await supabase?.auth.getSession()) || {};
    return data?.session?.user?.id || null;
  },
} = {}) {
  const store = () => db.table('attachments');

  /** Salva un file in locale e lo mette in coda per l'upload. Ritorna il riferimento da tenere nel documento. */
  async function add(blob, { caption = '', folder = '' } = {}) {
    const userId = await getUserId();
    if (!userId) throw new Error('Accesso richiesto per salvare allegati.');
    const id = makeId();
    const ext = EXT_BY_MIME[blob.type] || 'bin';
    const path = [userId, folder, `${id}.${ext}`].filter(Boolean).join('/');
    await store().put({
      id,
      path,
      mime: blob.type,
      size: blob.size,
      blob,
      status: 'pending',
      attempts: 0,
      created_at: new Date().toISOString(),
    });
    return { id, path, caption };
  }

  /** Converte un base64 esistente in allegato (firme/foto già salvate nei vecchi documenti). */
  async function ingestDataUrl(dataUrl, { caption = '' } = {}) {
    return add(dataUrlToBlob(dataUrl), { caption });
  }

  /**
   * Sostituisce ricorsivamente ogni data URL del documento con un riferimento.
   * Da usare dai moduli sui soli campi allegato; non tocca il documento originale.
   */
  async function convertDataUrlsDeep(value, options = {}) {
    if (isDataUrl(value)) return ingestDataUrl(value, options);
    if (Array.isArray(value)) {
      return Promise.all(value.map((item) => convertDataUrlsDeep(item, options)));
    }
    if (value && typeof value === 'object' && !isAttachmentRef(value)) {
      const entries = await Promise.all(
        Object.entries(value).map(async ([key, item]) => [key, await convertDataUrlsDeep(item, options)]),
      );
      return Object.fromEntries(entries);
    }
    return value;
  }

  /** Blob dell'allegato: dalla copia locale, altrimenti scaricato e messo in cache. */
  async function getBlob(ref) {
    // Il server lo vieta già; qui vale anche per la copia sul dispositivo
    const [owner, folder] = ref.path.split('/');
    if (folder === SIGNATURE_FOLDER && owner !== (await getUserId())) return null;
    const local = await store().get(ref.id);
    if (local?.blob) return local.blob;
    if (!supabase) return null;
    const { data, error } = await supabase.storage.from(bucket).download(ref.path);
    if (error || !data) return null;
    await store().put({
      id: ref.id,
      path: ref.path,
      mime: data.type,
      size: data.size,
      blob: data,
      status: 'uploaded',
      attempts: 0,
      created_at: new Date().toISOString(),
    });
    return data;
  }

  /** URL utilizzabile in <img src>. Chi lo chiama deve poi fare URL.revokeObjectURL. */
  async function getObjectUrl(ref) {
    const blob = await getBlob(ref);
    return blob ? URL.createObjectURL(blob) : null;
  }

  /** Carica in Storage gli allegati in coda. Ritorna { uploaded, failed }. */
  async function uploadPending() {
    const result = { uploaded: 0, failed: 0 };
    if (!supabase) return result;
    const queue = await store().where('status').anyOf('pending', 'error').toArray();

    for (const item of queue) {
      try {
        const { error } = await supabase.storage
          .from(bucket)
          .upload(item.path, item.blob, { contentType: item.mime, upsert: true });
        if (error) throw error;
        await store().update(item.id, { status: 'uploaded' });
        result.uploaded += 1;
      } catch (err) {
        await store().update(item.id, {
          status: 'error',
          attempts: (item.attempts || 0) + 1,
          error: err.message,
        });
        result.failed += 1;
      }
    }
    return result;
  }

  /** Elimina un allegato (locale e, se già caricato, anche da Storage). */
  async function remove(ref) {
    const local = await store().get(ref.id);
    await store().delete(ref.id);
    if (supabase && (!local || local.status === 'uploaded')) {
      await supabase.storage.from(bucket).remove([ref.path]);
    }
  }

  async function pendingCount() {
    return store().where('status').anyOf('pending', 'error').count();
  }

  return {
    add,
    ingestDataUrl,
    convertDataUrlsDeep,
    getBlob,
    getObjectUrl,
    uploadPending,
    remove,
    pendingCount,
  };
}
