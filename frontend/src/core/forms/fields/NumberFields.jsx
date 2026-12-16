import React from 'react';
import { formatEuro } from '../../money';



/**
 * Numero tecnico (kg, kW, ore): testo libero, riletto con `parseMeasure`
 * da chi usa il valore. Si salva quello che l'utente ha scritto: nessun
 * arrotondamento mentre digita.
 */
export function NumberField({ id, field, value, onChange, readOnly }) {
  return (
    <div className="sf-unit-row">
      <input
        id={id}
        className="input"
        type="text"
        inputMode="decimal"
        value={value ?? ''}
        placeholder={field.placeholder || ''}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
      />
      {field.unit ? <span className="muted small">{field.unit}</span> : null}
    </div>
  );
}

/** Importo in euro: testo libero ("1.250,50", "€ 50"), letto con `parseAmount`. */
export function AmountField({ id, field, value, onChange, readOnly }) {
  const raw = value === null || value === undefined ? '' : String(value);
  const showPreview = raw.trim() !== '' && !/^-?\d+$/.test(raw.trim());

  return (
    <div>
      <div className="sf-unit-row">
        <input
          id={id}
          className="input amount-input"
          type="text"
          inputMode="decimal"
          value={raw}
          placeholder={field.placeholder || '0,00'}
          readOnly={readOnly}
          onChange={(event) => onChange(event.target.value)}
        />
        <span className="muted small">{field.unit || '€'}</span>
      </div>
      {showPreview ? <span className="field-hint sf-preview">= {formatEuro(raw)}</span> : null}
    </div>
  );
}
