import { getDb, getMeta, setMeta } from './db';
import { makeId, stripInternal } from './repository';
import { TABLES } from './tables';

/**
 * Migrazione dal vecchio localStorage a IndexedDB.
 *
 * - Importa gli archivi (`crima_*_archive`, ...) segnando i record `_dirty`:
 *   il primo sync fa prima il PULL (il server più recente vince) e poi il PUSH.
 * - Importa la bozza del preventivo (`pv:draft:v1`) nell'archivio bozze.
 * - Ogni chiave si importa UNA volta: il localStorage resta lì, e rileggerlo farebbe
 *   risorgere i documenti eliminati.
 * - NON cancella nulla: `cleanupLegacyStorage` lo fa solo dopo un sync completo
 *   riuscito, e mai prima.
 */

export const LEGACY_DRAFT_KEY = 'pv:draft:v1';
const LEGACY_DRAFT_MODULE = 'quotes';

const toMs = (value) => {
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
};

function readJson(storage, key) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function defaultStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * @returns {Promise<{ imported: Record<string, number>, skipped: Record<string, number>, draft: boolean }>}
 */
export async function migrateFromLocalStorage({
  db = getDb(),
  storage = defaultStorage(),
  tables = TABLES,
} = {}) {
  const summary = { imported: {}, skipped: {}, draft: false };
  if (!storage) return summary;

  const keys = [];
  const now = new Date().toISOString();
  const previous = (await getMeta(db, 'migration', null)) || { keys: [] };
  const done = new Set(previous.imported || []);

  for (const entry of Object.values(tables)) {
    const list = readJson(storage, entry.legacyKey);
    if (!Array.isArray(list)) continue;
    if (done.has(entry.legacyKey)) {
      summary.imported[entry.table] = 0;
      continue;
    }
    keys.push(entry.legacyKey);

    const store = db.table(entry.table);
    let imported = 0;
    let skipped = 0;

    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const doc = stripInternal(raw);
      const id = doc.id || makeId();
      const updatedAt = doc.updated_at || doc.created_at || now;
      const existing = await store.get(id);

      if (existing && toMs(existing.updated_at) >= toMs(updatedAt)) {
        skipped += 1; // quello già in IndexedDB è uguale o più nuovo
        continue;
      }
      await store.put({
        ...doc,
        id,
        created_at: doc.created_at || updatedAt,
        updated_at: updatedAt,
        _dirty: 1,
        _deleted: 0,
      });
      imported += 1;
    }
    summary.imported[entry.table] = imported;
    summary.skipped[entry.table] = skipped;
  }

  // La bozza del preventivo si importa solo a modulo migrato (prima la scriveva ancora il
  // vecchio codice): sostituisce l'eventuale copia rimasta da un import precedente.
  const draft = tables[LEGACY_DRAFT_MODULE] ? readJson(storage, LEGACY_DRAFT_KEY) : null;
  if (draft && typeof draft === 'object' && !done.has(LEGACY_DRAFT_KEY)) {
    keys.push(LEGACY_DRAFT_KEY);
    await db.table('drafts').put({ moduleId: LEGACY_DRAFT_MODULE, doc: draft, saved_at: now });
    summary.draft = true;
  }

  await setMeta(db, 'migration', {
    at: now,
    keys: [...new Set([...(previous.keys || []), ...keys])],
    imported: [...new Set([...done, ...keys])],
  });
  return summary;
}

/**
 * Cancella le chiavi localStorage migrate, ma solo se:
 *  - la migrazione è stata fatta;
 *  - c'è stato un sync completo riuscito DOPO la migrazione;
 *  - non ci sono record ancora da sincronizzare.
 * @returns {Promise<string[]>} chiavi rimosse (vuoto se le condizioni non ci sono)
 */
export async function cleanupLegacyStorage({
  db = getDb(),
  storage = defaultStorage(),
  tables = TABLES,
} = {}) {
  if (!storage) return [];
  const migration = await getMeta(db, 'migration', null);
  const lastSync = await getMeta(db, 'lastFullSyncAt', null);
  if (!migration || !lastSync || toMs(lastSync) < toMs(migration.at)) return [];

  for (const entry of Object.values(tables)) {
    if ((await db.table(entry.table).where('_dirty').equals(1).count()) > 0) return [];
  }

  const removed = [];
  for (const key of migration.keys || []) {
    if (storage.getItem(key) !== null) {
      storage.removeItem(key);
      removed.push(key);
    }
  }
  await setMeta(db, 'migration', { ...migration, keys: [] });
  return removed;
}
