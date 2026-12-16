import React, { useId, useLayoutEffect, useRef } from 'react';
import { FieldShell } from './fields/FieldShell';
import { FULL_WIDTH_TYPES, getFieldComponent } from './fields';
import { fieldPath, getPath, setPath } from './schema';

// Tipi senza un unico controllo da collegare all'etichetta
const UNLABELLABLE = new Set(['checkbox_group', 'si_no_nc', 'repeater', 'foto']);
const isChips = (field) => field.type === 'select' && field.display === 'chips';
// Tipi che disegnano già da soli la propria etichetta
const OWN_LABEL = new Set(['checkbox', 'firma']);

/**
 * Disegna UN campo (etichetta + controllo) dentro un documento `doc`.
 * Usato da SchemaForm per i campi di sezione e dai repeater per i campi di riga
 * (in quel caso `doc` è la riga e `rootDoc` il documento intero).
 */
export function FieldRenderer({ field, doc, onDocChange, readOnly = false, error, rootDoc }) {
  const reactId = useId();
  const id = `${reactId}-${field.id}`;
  const Component = getFieldComponent(field.type);

  // L'ultimo documento visto: i campi asincroni (foto, firma) scrivono dopo un
  // `await` e non devono ripartire da una copia vecchia del documento.
  const docRef = useRef(doc);
  useLayoutEffect(() => {
    docRef.current = doc;
  });

  if (!Component) {
    return (
      <div className="sf-field sf-error" role="alert">
        Tipo di campo "{field.type}" non disponibile ({field.id})
      </div>
    );
  }

  const path = fieldPath(field);
  const value = field.type === 'computed' ? undefined : getPath(doc, path);
  const handleChange = (next) => {
    const before = docRef.current;
    let nextDoc = setPath(before, path, next);
    // `field.onChange(nextDoc, prevDoc)`: effetti collaterali (es. cambiando la norma si
    // reimpostano pressione e fluido). Deve restituire il documento da salvare.
    if (typeof field.onChange === 'function') nextDoc = field.onChange(nextDoc, before) ?? nextDoc;
    onDocChange(nextDoc);
  };
  const shellField = OWN_LABEL.has(field.type) ? { ...field, label: '' } : field;
  const wide = FULL_WIDTH_TYPES.has(field.type) || field.wide;

  return (
    <div className={wide ? 'sf-cell is-wide' : 'sf-cell'}>
      <FieldShell id={id} field={shellField} error={error} labelFor={!UNLABELLABLE.has(field.type) && !isChips(field)}>
        {React.createElement(Component, {
          id,
          field,
          value,
          onChange: handleChange,
          doc,
          rootDoc: rootDoc ?? doc,
          onDocChange,
          readOnly: readOnly || field.readOnly === true,
        })}
      </FieldShell>
    </div>
  );
}
