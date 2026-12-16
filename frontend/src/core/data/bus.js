/**
 * Piccolo bus di eventi del nucleo dati.
 *  - notifica per tabella: chi ascolta (repository.subscribe) rilegge la lista;
 *  - notifica "modifica locale": il sync la usa per partire dopo un salvataggio.
 */

const tableListeners = new Map();
const localChangeListeners = new Set();

export function subscribeTable(table, listener) {
  if (!tableListeners.has(table)) tableListeners.set(table, new Set());
  tableListeners.get(table).add(listener);
  return () => tableListeners.get(table)?.delete(listener);
}

/** Avvisa gli ascoltatori di una tabella (dopo scritture locali o pull). */
export function notifyTable(table) {
  tableListeners.get(table)?.forEach((listener) => {
    try {
      listener();
    } catch (err) {
      console.error('Errore in un ascoltatore del repository:', err);
    }
  });
}

export function onLocalChange(listener) {
  localChangeListeners.add(listener);
  return () => localChangeListeners.delete(listener);
}

/** Segnala che un record locale è stato modificato (da sincronizzare). */
export function notifyLocalChange(table) {
  notifyTable(table);
  localChangeListeners.forEach((listener) => {
    try {
      listener(table);
    } catch (err) {
      console.error('Errore in un ascoltatore di modifica locale:', err);
    }
  });
}
