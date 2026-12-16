import React from 'react';
import { FieldRenderer } from '../FieldRenderer';
import { fieldPath, isVisible, setPath } from '../schema';

/** Riga nuova: i `default` dei campi figli (anche funzioni) sopra un oggetto vuoto. */
export function buildRow(field, rootDoc) {
  let row = {};
  for (const child of field.fields) {
    if (child.default === undefined || child.type === 'computed') continue;
    row = setPath(row, fieldPath(child), typeof child.default === 'function' ? child.default(row, rootDoc) : child.default);
  }
  return row;
}

/** Righe ripetibili (materiali, apparecchi...): ogni riga è un mini-documento con i `fields` del repeater. */
export function RepeaterField({ id, field, value, onChange, rootDoc, readOnly }) {
  const rows = Array.isArray(value) ? value : [];
  const canAdd = !readOnly && (field.max === undefined || rows.length < field.max);
  const canRemove = !readOnly && rows.length > (field.min || 0);

  const updateRow = (index, nextRow) => onChange(rows.map((row, i) => (i === index ? nextRow : row)));
  const removeRow = (index) => onChange(rows.filter((_, i) => i !== index));
  const moveRow = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const rowTitle = (row, index) => {
    if (typeof field.itemLabel === 'function') return field.itemLabel(row, index);
    return `${field.itemLabel || 'Riga'} ${index + 1}`;
  };

  return (
    <div className="sf-repeater" id={id} role="group" aria-labelledby={`${id}-label`}>
      {rows.length === 0 ? <p className="muted small sf-repeater-empty">{field.emptyText || 'Nessuna riga.'}</p> : null}

      {rows.map((row, index) => (
        <div className="sf-repeater-row" key={index} data-row={index}>
          <div className="row-between sf-repeater-head">
            <strong className="small">{rowTitle(row, index)}</strong>
            {!readOnly ? (
              <div className="sf-repeater-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label={`Sposta su ${rowTitle(row, index)}`}
                  disabled={index === 0}
                  onClick={() => moveRow(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label={`Sposta giù ${rowTitle(row, index)}`}
                  disabled={index === rows.length - 1}
                  onClick={() => moveRow(index, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-danger"
                  aria-label={`Rimuovi ${rowTitle(row, index)}`}
                  disabled={!canRemove}
                  onClick={() => removeRow(index)}
                >
                  Rimuovi
                </button>
              </div>
            ) : null}
          </div>
          <div className="sf-grid">
            {field.fields
              .filter((child) => isVisible(child, row, rootDoc))
              .map((child) => (
                <FieldRenderer
                  key={child.id}
                  field={child}
                  doc={row}
                  rootDoc={rootDoc}
                  onDocChange={(nextRow) => updateRow(index, nextRow)}
                  readOnly={readOnly}
                />
              ))}
          </div>
        </div>
      ))}

      {canAdd ? (
        <button
          type="button"
          className="btn btn-ghost btn-sm sf-repeater-add"
          onClick={() => onChange([...rows, buildRow(field, rootDoc)])}
        >
          {field.addLabel || '+ Aggiungi riga'}
        </button>
      ) : null}
    </div>
  );
}

