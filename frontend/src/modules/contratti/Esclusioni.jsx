import React from 'react';
import { DEFAULT_ESCLUSIONI_CLIMA, DEFAULT_ESCLUSIONI_IDRICO } from './model';

/** Preset delle esclusioni (campo `custom` dello schema): sostituisce o aggiunge in coda. */
export function EsclusioniPresets({ doc, onDocChange, readOnly }) {
  const current = String(doc.esclusioni || '').trim();
  const set = (esclusioni) => onDocChange({ ...doc, esclusioni });

  return (
    <div className="chip-row">
      <button type="button" className="chip" disabled={readOnly} onClick={() => set(DEFAULT_ESCLUSIONI_CLIMA)}>
        Ripristina preset Clima/F-Gas
      </button>
      <button
        type="button"
        className="chip"
        disabled={readOnly}
        onClick={() => set(current ? `${current}\n${DEFAULT_ESCLUSIONI_IDRICO}` : DEFAULT_ESCLUSIONI_IDRICO)}
      >
        + Aggiungi esclusioni Idrico / Pozzo / Irrigazione
      </button>
    </div>
  );
}
