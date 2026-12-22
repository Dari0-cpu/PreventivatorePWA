import React, { useMemo, useState } from 'react';
import { formatEuro } from '../../core/money';
import { useFormServices } from '../../core/forms/services';
import { Modal } from '../../core/ui/Modal';
import { formatDate } from '../../lib/format';
import { buildPriceHistory, filterHistory } from './priceHistory';

const MAX_ROWS = 60;

/** Scelta di una voce ('lines') o di una lavorazione ('works') già usata nei preventivi in archivio. */
export function PriceHistoryDialog({ kind, onPick, onClose }) {
  const { quotes } = useFormServices();
  const [query, setQuery] = useState('');
  const history = useMemo(() => buildPriceHistory(quotes), [quotes]);
  const items = useMemo(() => filterHistory(history[kind], query), [history, kind, query]);

  return (
    <Modal title={kind === 'lines' ? 'Voci già usate' : 'Lavorazioni già usate'} onClose={onClose}>
      <input
        type="search"
        className="input"
        data-autofocus
        placeholder="Cerca per descrizione o cliente…"
        aria-label="Cerca nelle voci già usate"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {items.length === 0 ? (
        <p className="small muted">
          {history[kind].length === 0
            ? 'Ancora niente da riusare: l’elenco si riempie da solo con i preventivi che salvi.'
            : 'Nessuna voce trovata.'}
        </p>
      ) : (
        <ul className="history-list">
          {items.slice(0, MAX_ROWS).map((item) => (
            <li key={item.key}>
              <button type="button" onClick={() => onPick(item)}>
                <span className="history-text">
                  {item.title ? <strong>{item.title}</strong> : null}
                  <span>{item.description || item.text}</span>
                  <small className="muted">
                    {[formatDate(item.date), item.client, item.count > 1 ? `usata ${item.count} volte` : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
                <span className="history-price">
                  {item.price > 0 ? formatEuro(item.price) : '—'}
                  {item.unit ? <small className="muted">{item.unit}</small> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.length > MAX_ROWS ? (
        <p className="small muted">Mostrate le prime {MAX_ROWS} di {items.length}: affina la ricerca.</p>
      ) : null}
    </Modal>
  );
}
