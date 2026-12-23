import { supabase as sharedSupabase } from '../../lib/supabase';
import { getAttachments } from '../data';
import { BUCKET, SIGNATURE_FOLDER } from '../data/attachments';
import { getDb, getMeta, setMeta } from '../data/db';
import { makeId } from '../id';

/**
 * I timbri e le firme dell'account: `{ id, kind, name, image, ratio }`.
 *
 * L'elenco è un piccolo file JSON nella cartella privata dell'utente nel bucket `allegati`
 * (`<user_id>/firme/elenco.json`), accanto alle immagini. Le policy del bucket (migrazione
 * 0002) lasciano leggere e scrivere quella cartella solo al suo proprietario.
 * Una copia resta sul dispositivo per lavorare offline e si cancella all'uscita.
 *
 * Gli eliminati restano segnati in `removed`: così due dispositivi si uniscono senza che
 * un timbro tolto ricompaia.
 */

const META_PREFIX = 'firme:';
const EMPTY = { items: [], removed: [] };

export function mergeLibraries(a, b) {
  const removed = [...new Set([...(a.removed || []), ...(b.removed || [])])].sort();
  const items = new Map();
  [...(a.items || []), ...(b.items || [])].forEach((item) => {
    if (!removed.includes(item.id)) items.set(item.id, item);
  });
  return {
    items: [...items.values()].sort((x, y) => (x.created_at < y.created_at ? -1 : x.created_at > y.created_at ? 1 : 0)),
    removed,
  };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function createSignatureLibrary({
  db = getDb(),
  supabase = sharedSupabase,
  attachments = getAttachments(),
  bucket = BUCKET,
} = {}) {
  async function currentUser() {
    const { data } = (await supabase?.auth.getSession()) || {};
    return data?.session?.user?.id || null;
  }

  const readLocal = (userId) => getMeta(db, `${META_PREFIX}${userId}`, EMPTY);

  async function readRemote(userId) {
    const files = supabase.storage.from(bucket);
    const folder = `${userId}/${SIGNATURE_FOLDER}`;
    // Prima si guarda se c'è: un errore di rete non va scambiato per "elenco vuoto"
    const { data: found, error: listError } = await files.list(folder, { search: 'elenco.json' });
    if (listError) throw listError;
    if (!found?.some((file) => file.name === 'elenco.json')) return EMPTY;
    const { data, error } = await files.download(`${folder}/elenco.json`);
    if (error) throw error;
    return JSON.parse(await data.text());
  }

  /** Elenco salvato su questo dispositivo: subito, anche offline. */
  async function list() {
    const userId = await currentUser();
    return userId ? (await readLocal(userId)).items : [];
  }

  /** Allinea dispositivo e account. Ritorna { items, synced }. */
  async function sync() {
    const userId = await currentUser();
    if (!userId) return { items: [], synced: false };
    try {
      const remote = await readRemote(userId);
      const merged = mergeLibraries(remote, await readLocal(userId));
      await setMeta(db, `${META_PREFIX}${userId}`, merged);
      if (!same(merged, remote)) {
        const { failed } = await attachments.uploadPending();
        const { error } = await supabase.storage
          .from(bucket)
          .upload(
            `${userId}/${SIGNATURE_FOLDER}/elenco.json`,
            new Blob([JSON.stringify(merged)], { type: 'application/json' }),
            { contentType: 'application/json', cacheControl: '0', upsert: true },
          );
        if (error) throw error;
        return { items: merged.items, synced: failed === 0 };
      }
      return { items: merged.items, synced: true };
    } catch {
      return { items: (await readLocal(userId)).items, synced: false };
    }
  }

  async function add({ kind, name, blob, ratio }) {
    const userId = await currentUser();
    if (!userId) throw new Error('Accesso richiesto per salvare timbro e firma.');
    const image = await attachments.add(blob, { caption: name, folder: SIGNATURE_FOLDER });
    const item = { id: makeId(), kind, name, image, ratio, created_at: new Date().toISOString() };
    const local = await readLocal(userId);
    await setMeta(db, `${META_PREFIX}${userId}`, mergeLibraries(local, { items: [item] }));
    return item;
  }

  /** Toglie dall'elenco. L'immagine resta: serve ai documenti già timbrati. */
  async function remove(id) {
    const userId = await currentUser();
    if (!userId) return;
    await setMeta(db, `${META_PREFIX}${userId}`, mergeLibraries(await readLocal(userId), { removed: [id] }));
  }

  return { list, sync, add, remove };
}

let shared = null;
export function getSignatureLibrary() {
  if (!shared) shared = createSignatureLibrary();
  return shared;
}

/**
 * Uscita dall'account: timbri e firme non restano sul dispositivo. Ciò che non è ancora
 * stato caricato resta (sarebbe perso), ma si apre solo con lo stesso account.
 */
export async function forgetSignatures(db = getDb()) {
  const images = await db
    .table('attachments')
    .filter((item) => item.status === 'uploaded' && item.path.includes(`/${SIGNATURE_FOLDER}/`))
    .primaryKeys();
  await db.table('attachments').bulkDelete(images);
  const waiting = await db
    .table('attachments')
    .filter((item) => item.path.includes(`/${SIGNATURE_FOLDER}/`))
    .count();
  if (waiting) return;
  const lists = await db.table('meta').where('key').startsWith(META_PREFIX).primaryKeys();
  await db.table('meta').bulkDelete(lists);
}
