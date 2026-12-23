import React from 'react';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatDate } from '../../lib/format';
import { clearRcee2FieldMeasurements, rcee2ResponsabileName, rcee2SearchText } from './model';
import { rcee2Schema } from './schema';

/** Riga dell'archivio: numero, responsabile, data controllo e comune. */
function describeRcee2(item) {
  return {
    title: `RCEE Tipo 2 N° ${item.rcee_number || '—'}`,
    subtitle: rcee2ResponsabileName(item) || 'Senza nome',
    meta: `${item.data_controllo ? formatDate(item.data_controllo) : 'Da compilare in loco'} · ${
      item.ubicazione?.comune || item.ubicazione?.indirizzo || '—'
    }`,
  };
}

const LABELS = {
  archive: 'Archivio RCEE Tipo 2',
  newDoc: '+ Nuovo RCEE Tipo 2',
  save: 'Salva RCEE 2',
  print: 'Stampa / PDF RCEE 2',
  search: 'Cerca RCEE Tipo 2 per numero, catasto, cliente o comune…',
  empty: 'Nessun RCEE Tipo 2 salvato in archivio.',
  saved: () => 'RCEE Tipo 2 salvato',
  confirmDelete: 'Eliminare definitivamente questo RCEE Tipo 2?',
  deleteTitle: 'Elimina RCEE Tipo 2',
  formTab: 'Compila rapporto',
  signTab: '4. Firma',
  previewTab: '5. Anteprima & Stampa',
};

/**
 * Modulo RCEE Tipo 2: archivio, compilazione (SchemaForm a schede A–C / D / E–F) e anteprima.
 * Il documento aperto e il salvataggio arrivano da `useModuleDocument` (prop `state`).
 */
export function Rcee2Module({ state, issuer, onPrint, isPrinting = false }) {
  return (
    <ModuleWorkspace
      state={state}
      labels={LABELS}
      searchText={rcee2SearchText}
      describe={describeRcee2}
      onPrint={onPrint}
      isPrinting={isPrinting}
      renderToolbar={({ doc, setDoc, notify }) => (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          title="Svuota data, orari, controlli e misure: in stampa restano gli spazi da compilare a penna"
          onClick={() => {
            setDoc(clearRcee2FieldMeasurements(doc));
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
          <SchemaForm schema={rcee2Schema} doc={doc} onChange={setDoc} />
        </>
      )}
      renderPreview={({ doc }) => <SchemaPrint schema={rcee2Schema} doc={doc} issuer={issuer} />}
    />
  );
}
