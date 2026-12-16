import React from 'react';

/**
 * Via d'uscita per i campi che non rientrano nei tipi standard (CAD, estrazione AI,
 * testo formattato). `field.component` riceve { field, value, onChange, doc, onDocChange, readOnly }.
 */
export function CustomField({ field, ...props }) {
  return React.createElement(field.component, { field, ...props });
}
