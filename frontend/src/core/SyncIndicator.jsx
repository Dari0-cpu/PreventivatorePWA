import { getSync } from './data';
import { useSyncStatus } from './data/useSyncStatus';

const ICONS = { offline: '⚠', syncing: '↻', pending: '●', error: '!', synced: '✓' };

export function syncLabel(status) {
  switch (status.state) {
    case 'offline':
      return 'Offline';
    case 'syncing':
      return 'Sincronizzo…';
    case 'pending':
      return `${status.pending} da sincronizzare`;
    case 'error':
      return 'Errore sync — riprova';
    default:
      return 'Sincronizzato';
  }
}

/** Pillola di stato della sincronizzazione (con "riprova" in caso di errore). */
export default function SyncIndicator({ status: statusProp, onRetry }) {
  const live = useSyncStatus();
  const status = statusProp || live;
  const retry = onRetry || (() => getSync().syncAll());

  return (
    <span className={`fb-sync fb-sync-${status.state}`} role="status" aria-live="polite" title={status.error || undefined}>
      <span aria-hidden="true">{ICONS[status.state] || ICONS.synced}</span>
      {status.state === 'error' ? (
        <button type="button" className="fb-sync-retry" onClick={retry}>{syncLabel(status)}</button>
      ) : (
        <span>{syncLabel(status)}</span>
      )}
    </span>
  );
}

export { SyncIndicator };
