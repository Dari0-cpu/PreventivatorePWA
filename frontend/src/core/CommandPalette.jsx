import React, { useMemo, useRef, useState } from 'react';
import { formatDate } from '../lib/format';
import { Modal } from './ui/Modal';

const MAX_PER_GROUP = 8;

/**
 * Ricerca da ogni schermata (Ctrl+K). `commands`: [{ id, label, group, run }] schermate e azioni;
 * `documents`: voci di buildDashboardData; `clients`: voci di buildClientDirectory.
 */
export function CommandPalette({ commands, documents, clients, onOpenDocument, onOpenClient, onClose }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  const results = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    const match = (text) => tokens.every((token) => text.toLowerCase().includes(token));
    const list = commands
      .filter((command) => match(command.label))
      .slice(0, tokens.length ? MAX_PER_GROUP : undefined)
      .map((command) => ({ ...command, sub: '' }));
    if (!tokens.length) return list;
    const people = clients
      .filter(({ client }) => match(Object.values(client).join(' ')))
      .slice(0, MAX_PER_GROUP)
      .map((entry) => ({
        id: `client:${entry.key}`,
        group: 'Clienti',
        label: entry.client.name,
        sub: entry.client.city,
        run: () => onOpenClient(entry.key),
      }));
    const docs = documents
      .filter((item) => match(item.searchText))
      .slice(0, 24)
      .map((item) => ({
        id: item.id,
        group: 'Documenti',
        label: item.title,
        sub: [formatDate(item.date), item.subtitle].filter(Boolean).join(' · '),
        run: () => onOpenDocument(item),
      }));
    return [...people, ...docs, ...list];
  }, [query, commands, documents, clients, onOpenClient, onOpenDocument]);

  const run = (result) => {
    if (!result) return;
    onClose();
    result.run();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      run(results[active]);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!results.length) return;
      const next = (active + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      setActive(next);
      listRef.current?.querySelectorAll('[role="option"]')[next]?.scrollIntoView?.({ block: 'nearest' });
    }
  };

  return (
    <Modal title="Cerca" hideTitle className="palette" onClose={onClose}>
      <input
        type="text"
        className="palette-input"
        data-autofocus
        role="combobox"
        aria-expanded="true"
        aria-controls="palette-results"
        aria-activedescendant={results[active] ? `palette-${active}` : undefined}
        aria-label="Cerca documenti, clienti e schermate"
        placeholder="Cerca cliente, indirizzo, numero, schermata…"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <div id="palette-results" className="palette-results" role="listbox" aria-label="Risultati" ref={listRef}>
        {results.length === 0 ? <p className="small muted">Nessun risultato per «{query.trim()}».</p> : null}
        {results.map((result, index) => (
          <React.Fragment key={result.id}>
            {result.group !== results[index - 1]?.group ? (
              <div className="palette-group" role="presentation">{result.group}</div>
            ) : null}
            <div
              id={`palette-${index}`}
              role="option"
              aria-selected={index === active}
              className={`palette-item ${index === active ? 'is-active' : ''}`}
              onMouseMove={() => setActive(index)}
              onClick={() => run(result)}
            >
              <span>{result.label}</span>
              {result.sub ? <small className="muted">{result.sub}</small> : null}
            </div>
          </React.Fragment>
        ))}
      </div>
    </Modal>
  );
}
