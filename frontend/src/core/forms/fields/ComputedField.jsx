import React from 'react';

const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
const num = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 3 });

/** Applica il `format` del campo: 'money' | 'number' | funzione | testo (default). */
export function formatComputed(field, value) {
  if (value === null || value === undefined || value === '') return '';
  if (typeof field.format === 'function') return field.format(value);
  if (field.format === 'money') return euro.format(Number(value) || 0);
  if (field.format === 'number') return num.format(Number(value) || 0);
  return String(value);
}

/** Valore calcolato dal resto del documento: non si modifica e non si salva. */
export function ComputedField({ id, field, doc, rootDoc }) {
  let result;
  try {
    result = field.compute(doc, rootDoc);
  } catch {
    result = '';
  }
  const text = formatComputed(field, result);
  return (
    <output id={id} className="sf-computed amount" aria-live="polite">
      {text || '—'}
      {text && field.unit ? ` ${field.unit}` : ''}
    </output>
  );
}
