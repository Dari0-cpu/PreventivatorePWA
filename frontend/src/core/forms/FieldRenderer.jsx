import React, { useId } from 'react';
import { FieldShell } from './fields/FieldShell';
import { FULL_WIDTH_TYPES, getFieldComponent } from './fields';
import { fieldPath, getPath, setPath } from './schema';

/**
 * Disegna UN campo (etichetta + controllo) dentro un documento `doc`.
 * Usato da SchemaForm per i campi di sezione e dai repeater per i campi di riga.
 */
export function FieldRenderer({ field, doc, onDocChange, readOnly = false, error, rootDoc }) {
  const reactId = useId();
  const id = `${reactId}-${field.id}`;
  const Component = getFieldComponent(field.type);

  if (!Component) {
    return (
      <div className="sf-field sf-error" role="alert">
        Tipo di campo "{field.type}" non disponibile ({field.id})
      </div>
    );
  }

  const path = fieldPath(field);
  const value = getPath(doc, path);
  const handleChange = (next) => onDocChange(setPath(doc, path, next));
  // Casella singola: l'etichetta è già accanto alla casella
  const bareLabel = field.type === 'checkbox';
  const shellField = bareLabel ? { ...field, label: '' } : field;

  return (
    <div className={FULL_WIDTH_TYPES.has(field.type) || field.wide ? 'sf-cell is-wide' : 'sf-cell'}>
      <FieldShell id={id} field={shellField} error={error} labelFor={!['checkbox_group', 'si_no_nc'].includes(field.type)}>
        <Component
          id={id}
          field={field}
          value={value}
          onChange={handleChange}
          doc={doc}
          rootDoc={rootDoc ?? doc}
          onDocChange={onDocChange}
          readOnly={readOnly || field.readOnly === true}
        />
      </FieldShell>
    </div>
  );
}
