import React, { useMemo, useState } from 'react';
import { formatEuro } from '../core/money';
import { formatClientAddress } from '../core/clients';
import { mailtoUrl, mapsUrl, telUrl, whatsappUrl } from '../core/share';
import { StatusBadge } from '../core/ui/StatusBadge';
import { computeQuoteTotals } from '../modules/preventivo/model';
import { quoteStatus, statusDetail } from '../modules/preventivo/status';
import { formatDate, todayIso } from '../lib/format';
import { clientKey } from './clientsModel';

const initials = (name) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('');

function ClientDetail({ entry, events, onBack, onOpenItem, onNewQuote, onNewIntervento, onSchedule }) {
  const { client, items } = entry;
  const address = formatClientAddress(client);
  const quotes = items.filter((item) => item.module === 'quote').map((item) => item.raw);
  const totalOf = (status) =>
    quotes
      .filter((quote) => quoteStatus(quote).id === status)
      .reduce((sum, quote) => sum + computeQuoteTotals(quote.sections).total, 0);
  const today = todayIso();
  const upcoming = events
    .filter((event) => !event.done && String(event.date) >= today && clientKey(event.client_name) === entry.key)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  return (
    <section className="panel client-detail" aria-label={client.name}>
      <button type="button" className="btn btn-ghost btn-sm client-back" onClick={onBack}>
        ← Tutti i clienti
      </button>
      <div className="client-head">
        <span className="client-avatar is-large" aria-hidden="true">{initials(client.name)}</span>
        <div>
          <h2>{client.name}</h2>
          <div className="small muted">{[address, client.tax_id].filter(Boolean).join(' · ') || 'Nessun recapito'}</div>
        </div>
      </div>

      <div className="chip-row">
        {telUrl(client.phone) ? <a className="btn btn-ghost btn-sm" href={telUrl(client.phone)}>Chiama</a> : null}
        {telUrl(client.phone) ? (
          <a className="btn btn-ghost btn-sm" href={whatsappUrl(client.phone)} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        ) : null}
        {client.email ? <a className="btn btn-ghost btn-sm" href={mailtoUrl(client.email)}>Email</a> : null}
        {address ? (
          <a className="btn btn-ghost btn-sm" href={mapsUrl(address)} target="_blank" rel="noopener noreferrer">
            Mappa
          </a>
        ) : null}
      </div>

      <div className="chip-row">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onNewQuote(client)}>+ Preventivo</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNewIntervento(client)}>+ Rapporto</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSchedule(client)}>+ Appuntamento</button>
      </div>

      <dl className="client-stats">
        <div><dt>Accettati</dt><dd>{formatEuro(totalOf('accettato'))}</dd></div>
        <div><dt>In attesa</dt><dd>{formatEuro(totalOf('inviato'))}</dd></div>
        <div><dt>Documenti</dt><dd>{items.length}</dd></div>
      </dl>

      {upcoming.length ? (
        <>
          <h3>Prossimi appuntamenti</h3>
          <ul className="client-events">
            {upcoming.map((event) => (
              <li key={event.id}>
                <strong>{formatDate(event.date)} {event.time}</strong> {event.title}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h3>Documenti</h3>
      {items.length === 0 ? <p className="small muted">Ancora nessun documento per questo cliente.</p> : null}
      <div className="client-docs">
        {items.map((item) => (
          <button key={item.id} type="button" className="row-link" onClick={() => onOpenItem(item)}>
            <span className="row-link-text">
              <strong>{item.title.split(' — ')[0]}</strong>
              <span className="small muted">{[formatDate(item.date), item.subtitle].filter(Boolean).join(' · ')}</span>
            </span>
            {item.module === 'quote' ? (
              <StatusBadge tone={quoteStatus(item.raw).tone}>{statusDetail(item.raw)}</StatusBadge>
            ) : null}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Clienti: elenco con ricerca e scheda con recapiti, documenti e appuntamenti. */
export function ClientsView({ directory, events = [], selectedKey, onSelect, ...actions }) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    return directory.filter(({ client }) => {
      const text = Object.values(client).join(' ').toLowerCase();
      return tokens.every((token) => text.includes(token));
    });
  }, [directory, query]);
  const selected = directory.find((entry) => entry.key === selectedKey);

  return (
    <div className={`clients-layout ${selected ? 'has-selection' : ''}`}>
      <section className="panel clients-list" aria-label="Elenco clienti">
        <input
          type="search"
          className="input"
          placeholder="Cerca per nome, indirizzo o telefono…"
          aria-label="Cerca cliente"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {filtered.length === 0 ? (
          <p className="small muted">
            {directory.length ? 'Nessun cliente trovato.' : 'I clienti compaiono qui da soli quando salvi un documento.'}
          </p>
        ) : null}
        {filtered.map(({ key, client, items }) => (
          <button
            key={key}
            type="button"
            className={`row-link ${key === selectedKey ? 'is-selected' : ''}`}
            onClick={() => onSelect(key)}
          >
            <span className="client-avatar" aria-hidden="true">{initials(client.name)}</span>
            <span className="row-link-text">
              <strong>{client.name}</strong>
              <span className="small muted">{client.city || client.phone || '—'}</span>
            </span>
            <span className="small muted">{items.length} doc.</span>
          </button>
        ))}
      </section>
      {selected ? (
        <ClientDetail key={selected.key} entry={selected} events={events} onBack={() => onSelect(null)} {...actions} />
      ) : (
        <div className="panel clients-empty small muted">Scegli un cliente per vedere documenti e recapiti.</div>
      )}
    </div>
  );
}
