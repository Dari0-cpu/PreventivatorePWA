import { useEffect, useRef } from 'react';
import { getDb } from './db';

/**
 * Bozze: il documento aperto di OGNI modulo si salva da solo in IndexedDB
 * (debounce 400 ms) e si ripristina al riavvio. Generalizza l'autosave
 * che prima esisteva solo per il preventivo (useQuote).
 */

export const DRAFT_DELAY_MS = 400;

export function createDrafts({ db = getDb() } = {}) {
  const store = () => db.table('drafts');

  return {
    async save(moduleId, doc) {
      await store().put({ moduleId, doc, saved_at: new Date().toISOString() });
    },

    /** Documento in bozza oppure null. */
    async load(moduleId) {
      const row = await store().get(moduleId);
      return row ? row.doc : null;
    },

    async has(moduleId) {
      return Boolean(await store().get(moduleId));
    },

    async clear(moduleId) {
      await store().delete(moduleId);
    },

    /**
     * Salvataggio con debounce: `schedule(doc)` rimanda a `delay` ms dall'ultima
     * modifica; `flush()` salva subito l'ultimo documento in attesa (da usare
     * prima di chiudere o cambiare schermata); `cancel()` lo scarta.
     */
    createSaver(moduleId, { delay = DRAFT_DELAY_MS, onSaved } = {}) {
      const self = this;
      let timer = null;
      let pending;
      let hasPending = false;

      async function flush() {
        if (timer) clearTimeout(timer);
        timer = null;
        if (!hasPending) return false;
        const doc = pending;
        hasPending = false;
        pending = undefined;
        await self.save(moduleId, doc);
        onSaved?.(new Date());
        return true;
      }

      return {
        schedule(doc) {
          pending = doc;
          hasPending = true;
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => {
            flush().catch((err) => console.error('Errore salvataggio bozza:', err));
          }, delay);
        },
        flush,
        cancel() {
          if (timer) clearTimeout(timer);
          timer = null;
          hasPending = false;
          pending = undefined;
        },
      };
    },
  };
}

let shared = null;
export function getDrafts() {
  if (!shared) shared = createDrafts();
  return shared;
}

/**
 * Hook: salva `doc` come bozza di `moduleId` a ogni modifica (debounce 400 ms).
 * `enabled=false` (es. documento vuoto o appena salvato) sospende l'autosave.
 * Ritorna `{ clear }` per scartare la bozza dopo il salvataggio definitivo.
 */
export function useAutosaveDraft(moduleId, doc, { enabled = true, delay = DRAFT_DELAY_MS, drafts = null } = {}) {
  const saverRef = useRef(null);
  const draftsRef = useRef(drafts);

  useEffect(() => {
    draftsRef.current = drafts;
  });

  useEffect(() => {
    saverRef.current = (draftsRef.current || getDrafts()).createSaver(moduleId, { delay });
    const saver = saverRef.current;
    return () => {
      saver.flush().catch(() => {}); // all'uscita non si perde l'ultima modifica
    };
  }, [moduleId, delay]);

  useEffect(() => {
    if (enabled && doc) saverRef.current?.schedule(doc);
  }, [doc, enabled]);

  return {
    clear: async () => {
      saverRef.current?.cancel();
      await (draftsRef.current || getDrafts()).clear(moduleId);
    },
  };
}
