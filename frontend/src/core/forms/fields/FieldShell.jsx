import React from 'react';

/** Cornice comune dei campi: etichetta, obbligatorietà, suggerimento ed errore. */
export function FieldShell({ id, field, error, children, labelFor = true }) {
  return (
    <div className={`field sf-field${error ? ' has-error' : ''}`} data-field={field.id}>
      {field.label ? (
        <label className="field-label" id={`${id}-label`} htmlFor={labelFor ? id : undefined}>
          {field.label}
          {field.required ? <span className="sf-required" aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      {children}
      {field.hint ? <span className="field-hint">{field.hint}</span> : null}
      {error ? (
        <span className="field-hint sf-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
