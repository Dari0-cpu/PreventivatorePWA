import React from 'react';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatDate } from '../../lib/format';
import { clearRcee1FieldMeasurements, rcee1ResponsabileName, rcee1SearchText } from './model';
import { rcee1Schema } from './schema';

/** Riga dell'archivio: numero, responsabile, data controllo e comune. */
function describeRcee1(item) {
  return {
    title: `RCEE Tipo 1 N° ${item.rcee_number || '—'}`,
    subtitle: rcee1ResponsabileName(item) || 'Senza nome',
    meta: `${item.data_controllo ? formatDate(item.data_controllo) : 'Da compilare in loco'} · ${
      item.ubicazione?.comune || item.ubicazione?.indirizzo || '—'
    }`,
  };
}

const LABELS = {
  archive: 'Archivio RCEE Tipo 1',
  newDoc: '+ Nuovo RCEE Tipo 1',
  save: 'Salva RCEE 1',
  print: 'Stampa / PDF RCEE 1',
  search: 'Cerca RCEE Tipo 1 per numero, catasto, cliente o comune…',
  empty: 'Nessun RCEE Tipo 1 salvato in archivio.',
  saved: () => 'RCEE Tipo 1 salvato',
  confirmDelete: 'Eliminare definitivamente questo RCEE Tipo 1?',
  deleteTitle: 'Elimina RCEE Tipo 1',
  formTab: 'Compila rapporto',
  signTab: '4. Firma',
  previewTab: '5. Anteprima & Stampa',
};

/**
 * Modulo RCEE Tipo 1: archivio, compilazione (SchemaForm a schede A–C / D / E–F) e anteprima.
 * Il documento aperto e il salvataggio arrivano da `useModuleDocument` (prop `state`).
 */
export function Rcee1Module({ state, issuer, onPrint, isPrinting = false }) {
  return (
    <ModuleWorkspace
      state={state}
      labels={LABELS}
      searchText={rcee1SearchText}
      describe={describeRcee1}
      onPrint={onPrint}
      isPrinting={isPrinting}
      renderToolbar={({ doc, setDoc, notify }) => (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          title="Svuota data, orari, controlli e misure: in stampa restano gli spazi da compilare a penna"
          onClick={() => {
            setDoc(clearRcee1FieldMeasurements(doc));
            notify('Misure svuotate: compila in loco');
          }}
        >
          Svuota misure
        </button>
      )}
      renderForm={({ doc, setDoc }) => (
        <>
          <p className="panel-sub">
            Lascia vuoti i campi da rilevare sul posto: in stampa usciranno come spazi <strong>________</strong> pronti
            per la penna.
          </p>
          <SchemaForm schema={rcee1Schema} doc={doc} onChange={setDoc} />
        </>
      )}
      renderPreview={({ doc }) => <SchemaPrint schema={rcee1Schema} doc={doc} issuer={issuer} />}
    />
  );
}
