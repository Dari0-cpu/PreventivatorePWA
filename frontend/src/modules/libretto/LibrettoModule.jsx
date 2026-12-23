import React from 'react';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatDate } from '../../lib/format';
import { librettoSearchText } from './model';
import { librettoSchema } from './schema';
import { NameplateContext, useNameplateQueue } from './useNameplateQueue';

function describeLibretto(item) {
  return {
    title: `Libretto N° ${item.libretto_number || '—'}`,
    subtitle: item.committente_nome || item.responsabile?.ragione_sociale || 'Senza nome',
    meta: `${formatDate(item.date)} · ${item.ubicazione?.comune || item.ubicazione?.indirizzo || '—'}`,
  };
}

const LABELS = {
  archive: 'Archivio Libretti',
  newDoc: '+ Nuovo Libretto',
  save: 'Salva Libretto',
  print: 'Stampa / PDF Libretto',
  search: 'Cerca libretto per numero, catasto, cliente o comune…',
  empty: 'Nessun libretto salvato in archivio.',
  saved: () => 'Libretto salvato',
  confirmDelete: 'Eliminare definitivamente questo Libretto Impianto?',
  deleteTitle: 'Elimina libretto',
  formTab: 'Compila libretto',
  signTab: '4. Firma',
  previewTab: '5. Anteprima & Stampa',
};

/** Modulo Libretto Impianto: archivio, compilazione (con lettura targhette) e anteprima. */
export default function LibrettoModule({
  state,
  issuer,
  onPrint,
  onConvertToDico,
  onCreateRcee,
  onCreateRcee1,
  onCreateContratto,
  onCreateIntervento,
  onCreateFgas,
  onCreateRaee,
  isPrinting = false,
  nameplateServices,
}) {
  const queue = useNameplateQueue(state, nameplateServices);
  const actions = [
    ['Trasforma in Di.Co. →', onConvertToDico],
    ['Crea RCEE Tipo 1 →', onCreateRcee1],
    ['Crea RCEE Tipo 2 →', onCreateRcee],
    ['Contratto Manut. →', onCreateContratto],
    ['Rapporto Intervento →', onCreateIntervento],
    ['Scheda F-Gas →', onCreateFgas],
    ['RAEE 1c1 →', onCreateRaee],
  ].filter(([, action]) => action);

  return (
    <NameplateContext.Provider value={queue}>
      <ModuleWorkspace
        state={state}
        labels={LABELS}
        searchText={librettoSearchText}
        describe={describeLibretto}
        onNew={() => {
          queue.clear();
          state.create();
        }}
        onPrint={onPrint}
        isPrinting={isPrinting}
        // I documenti generati partono dal libretto salvato, così hanno id e numero
        renderToolbar={({ notify }) =>
          actions.map(([label, action]) => (
            <button
              key={label}
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                try {
                  action(await state.save());
                } catch (err) {
                  notify(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
                }
              }}
            >
              {label}
            </button>
          ))
        }
        renderForm={({ doc, setDoc }) => <SchemaForm schema={librettoSchema} doc={doc} onChange={setDoc} />}
        renderPreview={({ doc }) => <SchemaPrint schema={librettoSchema} doc={doc} issuer={issuer} />}
      />
    </NameplateContext.Provider>
  );
}
