import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDrafts, useAutosaveDraft } from './drafts';

/**
 * Elenco vivo di un repository: si aggiorna da solo a ogni salvataggio, cancellazione
 * o sincronizzazione (pull).
 */
export function useRepositoryList(repository) {
  const [docs, setDocs] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      repository
        .list()
        .then((list) => {
          if (alive) {
            setDocs(list);
            setLoaded(true);
          }
        })
        .catch((err) => console.error(`Errore lettura ${repository.table}:`, err));
    load();
    const unsubscribe = repository.subscribe(load);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [repository]);

  return { docs, loaded };
}

const snapshot = (doc) => JSON.stringify(doc);

/**
 * Il documento aperto di un modulo: archivio, bozza automatica e salvataggio.
 * È il "pezzo comune" di tutti i moduli migrati:
 *
 *  - `doc` / `setDoc`   documento in modifica
 *  - `docs`             archivio (sempre aggiornato)
 *  - `save()`           salva (assegna id e numero al primo salvataggio) e cancella la bozza
 *  - `create(...args)`  documento nuovo (`createEmpty(...args)`); `select(item)` ne apre uno salvato
 *  - `add(doc)`         salva un altro documento in archivio senza aprirlo
 *  - `patch(id, campi)` cambia solo quei campi in archivio, senza salvare il resto
 *  - `remove(id)`       elimina; se era quello aperto ne apre uno nuovo
 *  - `dirty`            modificato dall'ultimo salvataggio / apertura
 *  - `restored`         true se all'avvio è stata ripresa una bozza non salvata
 *
 * La bozza si salva in IndexedDB 400 ms dopo l'ultima modifica e si riprende al riavvio.
 *
 * @param {object} p
 * @param {string} p.moduleId        id del modulo (chiave della bozza)
 * @param {object} p.repository      da `getRepository(...)`
 * @param {Function} p.createEmpty   (...args) => documento nuovo
 * @param {Function} [p.isBlank]     (doc) => true se non c'è nulla da salvare come bozza
 * @param {string} [p.numberField]   campo del numero progressivo (riletto dopo il salvataggio)
 * @param {Function} [p.hydrate]     (doc) => doc completo: applicato a bozza ripresa e documento aperto
 */
export function useModuleDocument({
  moduleId,
  repository,
  createEmpty,
  isBlank = () => false,
  numberField = null,
  hydrate = (doc) => doc,
  drafts = getDrafts(),
}) {
  const { docs, loaded } = useRepositoryList(repository);
  const [doc, setDoc] = useState(() => createEmpty());
  const [baseline, setBaseline] = useState(() => snapshot(doc));
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [saving, setSaving] = useState(false);
  const docRef = useRef(doc);
  useEffect(() => {
    docRef.current = doc;
  });

  const dirty = useMemo(() => snapshot(doc) !== baseline, [doc, baseline]);
  const { clear: clearDraft } = useAutosaveDraft(moduleId, doc, {
    enabled: ready && dirty && !isBlank(doc),
    drafts,
  });

  // All'avvio: riprende la bozza non salvata, se c'è
  useEffect(() => {
    let alive = true;
    drafts
      .load(moduleId)
      .then((draft) => {
        if (!alive) return;
        if (draft && typeof draft === 'object' && !isBlank(draft)) {
          setDoc(hydrate(draft));
          setRestored(true);
        }
      })
      .catch((err) => console.error('Errore lettura bozza:', err))
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
    // solo al montaggio: isBlank/createEmpty sono funzioni del modulo, stabili
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId, drafts]);

  const open = useCallback(
    async (next) => {
      setDoc(next);
      setBaseline(snapshot(next));
      setRestored(false);
      await clearDraft();
    },
    [clearDraft],
  );

  const create = useCallback((...args) => open(createEmpty(...args)), [open, createEmpty]);
  const select = useCallback((item) => open(hydrate(item)), [open, hydrate]);

  const save = useCallback(async () => {
    const sent = docRef.current;
    setSaving(true);
    try {
      const saved = await repository.save(sent);
      // Se nel frattempo si è continuato a scrivere, non si butta via nulla:
      // dal salvataggio si prendono solo id, numero e date.
      setDoc((current) =>
        current === sent
          ? saved
          : {
              ...current,
              id: saved.id,
              created_at: saved.created_at,
              updated_at: saved.updated_at,
              ...(numberField ? { [numberField]: saved[numberField] } : {}),
            },
      );
      setBaseline(snapshot(saved));
      setRestored(false);
      if (docRef.current === sent) await clearDraft();
      return saved;
    } finally {
      setSaving(false);
    }
  }, [repository, clearDraft, numberField]);

  /**
   * Aggiorna solo alcuni campi di un documento in archivio (es. lo stato). Se è quello aperto,
   * le modifiche non salvate restano dove sono e restano "non salvate".
   */
  const patch = useCallback(
    async (id, fields) => {
      const stored = await repository.get(id);
      if (!stored) return null;
      const saved = await repository.save({ ...stored, ...fields });
      if (docRef.current?.id === id) {
        const merged = { ...fields, updated_at: saved.updated_at };
        setDoc((current) => ({ ...current, ...merged }));
        setBaseline((current) => snapshot({ ...JSON.parse(current), ...merged }));
      }
      return saved;
    },
    [repository],
  );

  const remove = useCallback(
    async (id) => {
      await repository.remove(id);
      if (docRef.current?.id === id) await open(createEmpty());
    },
    [repository, open, createEmpty],
  );

  return { docs, loaded, doc, setDoc, save, create, select, add: repository.save, patch, remove, dirty, ready, restored, saving };
}
