import { supabase as sharedSupabase } from '../../lib/supabase';
import { notifyTable, onLocalChange } from './bus';
import { getDb, getMeta, setMeta } from './db';
import { stripInternal } from './repository';
import { TABLES } from './tables';

/**
 * Sincronizzazione incrementale IndexedDB <-> Supabase.
 *
 * Ogni ciclo, per ogni tabella: prima PULL (righe con updated_at >= cursore),
 * poi PUSH (record `_dirty`) con upsert. Regole di conflitto:
 *  - un record locale `_dirty` non viene sovrascritto da dati server uguali o
 *    più vecchi;
 *  - se il server ha una versione più recente (modificata su un altro
 *    dispositivo) vince il server, e la copia locale scartata finisce
 *    nell'archivio `conflicts` (niente si perde);
 *  - i cancellati viaggiano come `deleted_at` (colonna aggiunta da 0002).
 *
 * Stato esposto alla UI: 'offline' | 'syncing' | 'pending' (da sincronizzare N)
 * | 'error' | 'synced'.
 */

const DEFAULT_DEBOUNCE_MS = 1500;
const PAGE_SIZE = 1000;
const BATCH_SIZE = 50;
const UNIQUE_VIOLATION = '23505';

const toIso = (value) => {
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? '' : new Date(ms).toISOString();
};

/** Copia del record senza i flag di errore/conflitto dell'ultimo tentativo. */
function withoutFlags(record) {
  const copy = { ...record };
  delete copy._conflict;
  delete copy._error;
  return copy;
}

export function createSync({
  db = getDb(),
  supabase = sharedSupabase,
  tables = TABLES,
  attachments = null,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false),
} = {}) {
  const entries = Object.values(tables);
  const listeners = new Set();
  let status = { state: 'synced', pending: 0, conflicts: 0, error: null, lastSyncAt: null };
  let running = null;
  let rerun = false;
  let timer = null;
  let stopFns = [];

  function setStatus(patch) {
    const next = { ...status, ...patch };
    const changed = Object.keys(next).some((key) => next[key] !== status[key]);
    if (!changed) return;
    status = next;
    listeners.forEach((listener) => listener(status));
  }

  async function countPending() {
    let pending = 0;
    let conflicts = 0;
    for (const entry of entries) {
      const dirty = await db.table(entry.table).where('_dirty').equals(1).toArray();
      pending += dirty.length;
      conflicts += dirty.filter((row) => row._conflict).length;
    }
    return { pending, conflicts };
  }

  async function refreshStatus(extra = {}) {
    const { pending, conflicts } = await countPending();
    let state;
    if (!isOnline()) state = 'offline';
    else if (extra.error || conflicts > 0) state = 'error';
    else if (pending > 0) state = 'pending';
    else state = 'synced';
    setStatus({ pending, conflicts, state, error: extra.error ?? null, ...extra.patch });
  }

  /* ---------------------------- PULL ---------------------------- */

  async function applyRemote(entry, row) {
    const store = db.table(entry.table);
    const local = await store.get(row.id);
    const remoteUpdated = toIso(row.updated_at);

    if (local) {
      const localUpdated = toIso(local.updated_at);
      if (local._dirty) {
        if (remoteUpdated <= localUpdated) return false; // la modifica locale è più recente: resta
        await db.table('conflicts').add({
          table: entry.table,
          id: row.id,
          local: stripInternal(local),
          remote_updated_at: remoteUpdated,
          at: new Date().toISOString(),
        });
      } else if (remoteUpdated <= localUpdated) {
        return false; // già allineato
      }
    }

    if (row.deleted_at) {
      if (local) await store.delete(row.id);
      return Boolean(local);
    }

    const doc = row.data && typeof row.data === 'object' ? row.data : {};
    await store.put({
      ...doc,
      id: row.id,
      created_at: row.created_at || doc.created_at,
      updated_at: remoteUpdated,
      _dirty: 0,
      _deleted: 0,
    });
    return true;
  }

  async function pullTable(entry) {
    const metaKey = `pull:${entry.table}`;
    const cursor = await getMeta(db, metaKey, null);
    let from = 0;
    let newest = cursor;
    let changed = 0;

    for (;;) {
      let query = supabase
        .from(entry.table)
        .select('id, data, created_at, updated_at, deleted_at')
        .order('updated_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (cursor) query = query.gte('updated_at', cursor);

      const { data, error } = await query;
      if (error) throw new Error(`${entry.table}: ${error.message}`);
      const rows = data || [];

      for (const row of rows) {
        if (await applyRemote(entry, row)) changed += 1;
        const updated = toIso(row.updated_at);
        if (updated && (!newest || updated > newest)) newest = updated;
      }
      if (rows.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    if (newest && newest !== cursor) await setMeta(db, metaKey, newest);
    if (changed) notifyTable(entry.table);
    return changed;
  }

  /* ---------------------------- PUSH ---------------------------- */

  function buildRow(entry, record) {
    const doc = stripInternal(record);
    return {
      ...entry.toRow(doc),
      id: record.id,
      data: doc,
      created_at: doc.created_at || record.updated_at,
      updated_at: record.updated_at,
      deleted_at: record._deleted ? record.updated_at : null,
    };
  }

  /** Conferma l'invio: toglie `_dirty` solo se il record non è cambiato nel frattempo. */
  async function markPushed(entry, record) {
    const store = db.table(entry.table);
    await db.transaction('rw', store, async () => {
      const current = await store.get(record.id);
      if (!current || current.updated_at !== record.updated_at) return;
      if (current._deleted) await store.delete(record.id);
      else await store.put({ ...withoutFlags(current), _dirty: 0 });
    });
  }

  async function markFailed(entry, record, error) {
    const store = db.table(entry.table);
    const current = await store.get(record.id);
    if (!current || current.updated_at !== record.updated_at) return;
    const duplicate = error.code === UNIQUE_VIOLATION;
    await store.put({
      ...withoutFlags(current),
      ...(duplicate ? { _conflict: 'numero_duplicato' } : { _error: error.message }),
    });
  }

  async function pushTable(entry, report) {
    const dirty = await db.table(entry.table).where('_dirty').equals(1).toArray();
    let pushed = 0;

    for (let i = 0; i < dirty.length; i += BATCH_SIZE) {
      const batch = dirty.slice(i, i + BATCH_SIZE);
      const { error } = await supabase
        .from(entry.table)
        .upsert(
          batch.map((record) => buildRow(entry, record)),
          { onConflict: 'id' },
        );

      if (!error) {
        for (const record of batch) await markPushed(entry, record);
        pushed += batch.length;
        continue;
      }

      // Il lotto è fallito: si riprova un record alla volta per isolare quello colpevole.
      for (const record of batch) {
        const { error: single } = await supabase
          .from(entry.table)
          .upsert(buildRow(entry, record), { onConflict: 'id' });
        if (!single) {
          await markPushed(entry, record);
          pushed += 1;
        } else {
          await markFailed(entry, record, single);
          if (single.code === UNIQUE_VIOLATION) {
            report.conflicts.push({ table: entry.table, id: record.id });
          } else {
            report.errors.push(`${entry.table}: ${single.message}`);
          }
        }
      }
    }
    return pushed;
  }

  /* ---------------------------- CICLO ---------------------------- */

  async function runOnce() {
    const report = { pulled: 0, pushed: 0, errors: [], conflicts: [], skipped: null };

    if (!supabase) {
      report.skipped = 'supabase non configurato';
      await refreshStatus();
      return report;
    }
    if (!isOnline()) {
      report.skipped = 'offline';
      await refreshStatus();
      return report;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session) {
      report.skipped = 'non autenticato';
      await refreshStatus({ error: 'Accesso richiesto' });
      return report;
    }

    setStatus({ state: 'syncing', error: null });

    for (const entry of entries) {
      try {
        report.pulled += await pullTable(entry);
      } catch (err) {
        report.errors.push(err.message);
      }
    }

    if (attachments) {
      try {
        const upload = await attachments.uploadPending();
        if (upload.failed) report.errors.push(`allegati: ${upload.failed} non caricati`);
      } catch (err) {
        report.errors.push(`allegati: ${err.message}`);
      }
    }

    for (const entry of entries) {
      try {
        report.pushed += await pushTable(entry, report);
      } catch (err) {
        report.errors.push(`${entry.table}: ${err.message}`);
      }
    }

    const now = new Date().toISOString();
    const error = report.errors.length ? report.errors[0] : null;
    await refreshStatus({ error, patch: { lastSyncAt: now } });

    if (!error && status.pending === 0) await setMeta(db, 'lastFullSyncAt', now);
    return report;
  }

  /** Esegue un ciclo di sync. Chiamate sovrapposte vengono accorpate in un secondo giro. */
  async function syncAll() {
    if (running) {
      rerun = true;
      return running;
    }
    running = (async () => {
      let report;
      try {
        do {
          rerun = false;
          report = await runOnce();
        } while (rerun);
      } catch (err) {
        await refreshStatus({ error: err.message });
        report = { pulled: 0, pushed: 0, errors: [err.message], conflicts: [], skipped: null };
      } finally {
        running = null;
      }
      return report;
    })();
    return running;
  }

  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      syncAll();
    }, debounceMs);
  }

  /** Avvia la sync: subito, su `online`, al ritorno in primo piano e dopo ogni salvataggio. */
  function start() {
    if (stopFns.length) return stop;

    stopFns.push(onLocalChange(() => {
      refreshStatus();
      schedule();
    }));

    if (typeof window !== 'undefined') {
      const onOnline = () => syncAll();
      const onOffline = () => refreshStatus();
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      stopFns.push(() => window.removeEventListener('online', onOnline));
      stopFns.push(() => window.removeEventListener('offline', onOffline));
    }
    if (typeof document !== 'undefined') {
      const onVisible = () => {
        if (document.visibilityState === 'visible') syncAll();
      };
      document.addEventListener('visibilitychange', onVisible);
      stopFns.push(() => document.removeEventListener('visibilitychange', onVisible));
    }

    refreshStatus().then(() => syncAll());
    return stop;
  }

  function stop() {
    if (timer) clearTimeout(timer);
    timer = null;
    stopFns.forEach((fn) => fn());
    stopFns = [];
  }

  return {
    start,
    stop,
    syncAll,
    refreshStatus,
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
