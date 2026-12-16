import React, { useId } from 'react';
import { useFormServices } from '../services';

const norm = (text) => String(text || '').trim().toLowerCase();

/**
 * Scelta del cliente dalla rubrica. Il valore è l'oggetto cliente
 * (`{ name, address, vat, ... }`, come nel preventivo): scrivendo un nome già
 * in rubrica si compilano da soli gli altri dati; un nome nuovo resta libero.
 */
export function ClienteField({ id, field, value, onChange, readOnly }) {
  const { loadClients } = useFormServices();
  const listId = useId();
  const client = value && typeof value === 'object' ? value : {};
  const directory = loadClients();

  const handleName = (name) => {
    const known = directory.find((item) => norm(item.name) === norm(name));
    // Nome in rubrica: porta con sé i suoi dati; altrimenti cambia solo il nome
    onChange(known ? { ...client, ...known } : { ...client, name });
  };

  return (
    <div className="sf-cliente">
      <input
        id={id}
        className="input"
        type="text"
        list={listId}
        autoComplete="off"
        value={client.name ?? ''}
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
