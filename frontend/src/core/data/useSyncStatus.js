import { useSyncExternalStore } from 'react';
import { getSync } from './index';

const subscribe = (listener) => getSync().subscribe(listener);
const getSnapshot = () => getSync().getStatus();

/**
 * Stato della sincronizzazione per la UI:
 * { state: 'offline'|'syncing'|'pending'|'error'|'synced', pending, conflicts, error, lastSyncAt }
 */
export function useSyncStatus() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Testo breve in italiano per l'indicatore di stato. */
export function describeSyncStatus(status) {
  switch (status.state) {
    case 'offline':
      return status.pending ? `Offline · ${status.pending} da sincronizzare` : 'Offline';
    case 'syncing':
      return 'Sincronizzazione…';
    case 'pending':
      return `Da sincronizzare: ${status.pending}`;
    case 'error':
      return status.conflicts ? `Conflitto numero (${status.conflicts})` : 'Errore di sincronizzazione';
    default:
      return 'Sincronizzato';
  }
}
