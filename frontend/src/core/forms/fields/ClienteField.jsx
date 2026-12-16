import React, { useId } from 'react';
import { useFormServices } from '../services';

const norm = (text) => String(text || '').trim().toLowerCase();

/**
 * Scelta del cliente dalla rubrica. Il valore è l'oggetto cliente del documento:
 * scrivendo un nome già in rubrica si compilano da soli gli altri dati; un nome nuovo
 * resta libero e conserva il resto.
 *
 * Di serie le chiavi sono quelle della rubrica ({ name, address, tax_id, ... }).
 * Se il documento usa altri nomi, `field.map` collega chiave-rubrica -> chiave-documento:
 *   map: { name: 'nome', tax_id: 'p_iva_cf', address: 'indirizzo', city: 'comune' }
 * `field.clientDefaults` (es. { provincia: 'RM' }) riempie le chiavi che la rubrica lascia vuote.
 * Per regole più particolari `field.fromClient(item, current)` restituisce il nuovo valore
 * (es. dividere "Mario Rossi" in nome e cognome).
 */
export function ClienteField({ id, field, value, onChange, readOnly }) {
  const { loadClients } = useFormServices();
  const listId = useId();
  const map = field.map || {};
  const nameKey = map.name || 'name';
  const client = value && typeof value === 'object' ? value : {};
  const directory = loadClients();

  const fromDirectory = (item) => {
    const patch = {};
    const keys = field.map ? Object.keys(map) : Object.keys(item);
    for (const key of keys) {
      const target = map[key] || key;
      // più nomi possibili per la partita IVA nella rubrica
      const source = key === 'tax_id' ? item.tax_id ?? item.vat ?? item.cf : item[key];
      patch[target] = source ?? '';
    }
    for (const [key, fallback] of Object.entries(field.clientDefaults || {})) {
      if (!patch[key]) patch[key] = fallback;
    }
    return patch;
  };

  const handleName = (name) => {
    const known = directory.find((item) => norm(item.name) === norm(name));
    if (!known) return onChange({ ...client, [nameKey]: name });
    onChange(typeof field.fromClient === 'function' ? field.fromClient(known, client) : { ...client, ...fromDirectory(known) });
  };

  return (
    <div className="sf-cliente">
      <input
        id={id}
        className="input"
        type="text"
        list={listId}
        autoComplete="off"
        value={client[nameKey] ?? ''}
        placeholder={field.placeholder || 'Nome o ragione sociale'}
        readOnly={readOnly}
        onChange={(event) => handleName(event.target.value)}
      />
      <datalist id={listId}>
        {directory.map((item) => (
          <option key={item.name} value={item.name} />
        ))}
      </datalist>
    </div>
  );
}
