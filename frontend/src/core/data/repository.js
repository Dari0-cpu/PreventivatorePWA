import { supabase as sharedSupabase } from '../../lib/supabase';
import { nextNumber } from '../numbering';
import { notifyLocalChange, subscribeTable } from './bus';
import { getDb } from './db';
import { TABLES } from './tables';

/**
 * Archivio locale-first di una tabella.
 *
 * I documenti vivono in IndexedDB; la sincronizzazione con Supabase la fa
 * `sync.js` in background. Ogni record locale ha:
 *   updated_at  ISO, aggiornato a ogni salvataggio
 *   _dirty      1 = da inviare al server
 *   _deleted    1 = cancellato (segnaposto finché il server non lo sa)
 * I campi `_*` non escono mai da list/get.
 */

export function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Toglie i campi interni (`_dirty`, `_deleted`, `_localOnly`, ...). */
export function stripInternal(record) {
  if (!record) return record;
  const clean = {};
  Object.keys(record).forEach((key) => {
    if (!key.startsWith('_')) clean[key] = record[key];
  });
  return clean;
}

/**
 * @param {object} options
 * @param {string} options.table         nome tabella (chiave di TABLES)
 * @param {string[]} [options.indexColumns]  colonne indicizzate (solo documentazione/`findBy`)
 * @param {object} [options.numbering]   { field, series?, format? } per numerare al primo salvataggio
 * @param {object} [options.db]          database (default: quello condiviso)
 * @param {object|null} [options.supabase]  client per la numerazione online
 */
export function createRepository({
  table,
  indexColumns = [],
  numbering = null,
  db = getDb(),
  supabase = sharedSupabase,
}) {
  if (!TABLES[table] && !db.tables.some((t) => t.name === table)) {
    throw new Error(`Tabella sconosciuta: ${table}`);
  }
  const store = () => db.table(table);

  async function allRaw() {
    return store().toArray();
  }

  return {
    table,
    indexColumns,

    /** Documenti attivi, dal più recente. */
    async list() {
      const rows = await store().where('_deleted').equals(0).toArray();
      rows.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
      return rows.map(stripInternal);
    },

    async get(id) {
      const row = await store().get(id);
      return row && !row._deleted ? stripInternal(row) : null;
    },

    /** Documenti con `column` = `value` (la colonna va dichiarata in indexColumns o nello schema). */
    async findBy(column, value) {
      const rows = await store().where(column).equals(value).toArray();
      return rows.filter((row) => !row._deleted).map(stripInternal);
    },

    /**
     * Salva un documento (nuovo o esistente) e lo mette in coda per il sync.
     * Al primo salvataggio assegna id e, se configurato, il numero progressivo.
     */
    async save(doc) {
      const now = new Date().toISOString();
      const existing = doc.id ? await store().get(doc.id) : null;

      const entry = {
        ...stripInternal(doc),
        id: doc.id || makeId(),
        created_at: doc.created_at || existing?.created_at || now,
        updated_at: now,
      };

      if (numbering?.field && !String(entry[numbering.field] ?? '').trim()) {
        const result = await nextNumber({
          supabase,
          series: numbering.series || table,
          records: await allRaw(),
          field: numbering.field,
          format: numbering.format,
        });
        entry[numbering.field] = result.number;
      }

      await store().put({ ...entry, _dirty: 1, _deleted: 0 });
      notifyLocalChange(table);
      return entry;
    },

    /** Cancella: il record resta come segnaposto finché il server non lo conferma. */
    async remove(id) {
      const existing = await store().get(id);
      if (!existing) return false;
      await store().put({
        ...existing,
        updated_at: new Date().toISOString(),
        _dirty: 1,
        _deleted: 1,
      });
      notifyLocalChange(table);
      return true;
    },

    /** Chiama `listener` a ogni cambiamento locale o dopo un pull. Ritorna la funzione per smettere. */
    subscribe(listener) {
      return subscribeTable(table, listener);
    },
  };
}
