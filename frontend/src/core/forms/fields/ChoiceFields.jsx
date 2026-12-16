import React from 'react';
import { normalizeOptions } from '../schema';

export function SelectField({ id, field, value, onChange, readOnly }) {
  const options = normalizeOptions(field.options);
  return (
    <select
      id={id}
      className="select"
      value={value ?? ''}
      disabled={readOnly}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{field.placeholder || '—'}</option>
      {options.map((option) => (
        <option key={String(option.value)} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** Casella singola: l'etichetta sta accanto alla casella. */
export function CheckboxField({ id, field, value, onChange, readOnly }) {
  return (
    <label className="check" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={value === true}
        disabled={readOnly}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{field.checkLabel || field.label}</span>
    </label>
  );
}

/** Più caselle: il valore è l'elenco dei valori spuntati, nell'ordine delle opzioni. */
export function CheckboxGroupField({ id, field, value, onChange, readOnly }) {
  const options = normalizeOptions(field.options);
  const selected = Array.isArray(value) ? value : [];

  const toggle = (optionValue) => {
    const next = selected.includes(optionValue)
      ? selected.filter((item) => item !== optionValue)
      : [...selected, optionValue];
    onChange(options.map((o) => o.value).filter((v) => next.includes(v)));
  };

  return (
    <div className="sf-check-grid" role="group" aria-labelledby={`${id}-label`}>
      {options.map((option) => (
        <label className="check" key={String(option.value)}>
          <input
            type="checkbox"
            checked={selected.includes(option.value)}
            disabled={readOnly}
            onChange={() => toggle(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

/** Sì / No / NC (+ "in loco" = ancora da compilare a mano sulla stampa). */
export function SiNoNcField({ id, field, value, onChange, readOnly }) {
  const options = [
    { id: '', label: field.blankLabel || '____ (in loco)' },
    { id: 'si', label: 'Sì' },
    { id: 'no', label: 'No' },
    ...(field.includeNc === false ? [] : [{ id: 'nc', label: 'NC' }]),
  ];
  const current = value ?? '';

  return (
    <div className="chip-row" role="radiogroup" aria-labelledby={`${id}-label`} style={{ gap: 4 }}>
      {options.map((option) => (
        <button
          key={option.id || 'blank'}
          type="button"
          role="radio"
          aria-checked={current === option.id}
          disabled={readOnly}
          className={`chip ${current === option.id ? 'is-chip-selected' : ''}`}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
