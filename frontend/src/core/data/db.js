import Dexie from 'dexie';
import { TABLES, indexColumnsFor } from './tables';

/**
 * Database locale (IndexedDB). Un archivio per ogni tabella Supabase, più:
 *  - meta:        valori di servizio (cursori di pull, stato migrazione)
 *  - drafts:      bozza aperta di ogni modulo
 *  - attachments: allegati (Blob) in attesa di upload o in cache
 *  - conflicts:   copie locali scartate perché il server era più recente
 *
 * Flag `_dirty` e `_deleted` sono numeri 0/1 (IndexedDB non indicizza i boolean).
 */

export const DB_NAME = 'preventivatore';

function buildSchema(tables) {
  const stores = {};
  Object.values(tables).forEach((entry) => {
    stores[entry.table] = ['id', 'updated_at', '_dirty', '_deleted', ...indexColumnsFor(entry)].join(
      ', ',
    );
  });
  stores.meta = 'key';
  stores.drafts = 'moduleId';
  stores.attachments = 'id, status, path';
  stores.conflicts = '++seq, table, id';
  return stores;
}

/** Crea un database. `name` e `tables` sono parametrizzabili per i test. */
export function createDb({ name = DB_NAME, tables = TABLES } = {}) {
  const db = new Dexie(name);
  db.version(1).stores(buildSchema(tables));
  return db;
}

let defaultDb = null;

/** Database condiviso dell'app (aperto al primo uso). */
export function getDb() {
  if (!defaultDb) defaultDb = createDb();
  return defaultDb;
}

/** Solo test: scarta il database condiviso. */
export function resetDefaultDb() {
  if (defaultDb) defaultDb.close();
  defaultDb = null;
}

export async function getMeta(db, key, fallback = null) {
  const row = await db.table('meta').get(key);
  return row ? row.value : fallback;
}

export async function setMeta(db, key, value) {
  await db.table('meta').put({ key, value });
}
