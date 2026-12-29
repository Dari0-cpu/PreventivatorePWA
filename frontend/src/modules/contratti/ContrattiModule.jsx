import React, { useCallback, useState } from 'react';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatEuro } from '../../core/money';
import { formatDate } from '../../lib/format';
import { CalendarioEditor } from './CalendarioEditor';
import { computeContrattoAnnualFee, contrattoSearchText, getContrattoClientDisplay } from './model';
import { contrattoSchema } from './schema';

function describeContratto(item) {
  const fee = computeContrattoAnnualFee(item);
  return {
    title: `Contratto N° ${item.contratto_number || '—'}`,
    subtitle: getContrattoClientDisplay(item) || 'Senza nome',
    meta: `${item.profilo === 'completo' ? 'Completo' : 'Standard'} · ${formatDate(item.date)} · ${fee > 0 ? `${formatEuro(fee)}/anno` : 'Canone da definire'}`,
  };
}

const LABELS = {
  archive: 'Archivio Contratti',
  newDoc: '+ Nuovo Contratto',
  save: 'Salva Contratto',
  print: 'Stampa / PDF Contratto',
  search: 'Cerca contratto per numero, cliente, titolo o indirizzo…',
  empty: 'Nessun contratto salvato in archivio.',
  saved: () => 'Contratto salvato',
  confirmDelete: 'Eliminare definitivamente questo Contratto di Manutenzione?',
  deleteTitle: 'Elimina contratto',
  formTab: 'Compila contratto',
  signTab: '3. Firma',
  previewTab: '4. Anteprima & Stampa',
};

/** Modulo Contratti di Manutenzione: archivio, compilazione e anteprima. */
export function ContrattiModule({ state, issuer, onPrint, onSchedule, onCreateIntervento, onPreviewCalendario, onPrintCalendario, isPrinting = false }) {
  const [calendarioOf, setCalendarioOf] = useState(null); // contratto di cui è aperto il calendario
  const { patch } = state;
  const saveCalendario = useCallback(
    async (calendario) => {
      if (!(await patch(calendarioOf.id, { calendario }))) throw new Error('il contratto non è più in archivio');
    },
    [patch, calendarioOf],
  );

  if (calendarioOf) {
    return (
      <CalendarioEditor
        contratto={calendarioOf}
        issuer={issuer}
        onSave={saveCalendario}
        onPreview={onPreviewCalendario}
        onPrint={onPrintCalendario}
        onClose={() => setCalendarioOf(null)}
        isPrinting={isPrinting}
      />
    );
  }

  return (
    <ModuleWorkspace
      state={state}
      labels={LABELS}
      searchText={contrattoSearchText}
      describe={describeContratto}
      onPrint={onPrint}
      isPrinting={isPrinting}
      renderItemActions={(item) => (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCalendarioOf(item)}>
          Calendario PDF
        </button>
      )}
      renderToolbar={({ doc, notify }) => (
        <>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={async () => {
              try {
                setCalendarioOf(await state.save());
              } catch (err) {
                notify(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
              }
            }}
          >
            Genera Calendario PDF
          </button>
          {onSchedule ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSchedule(doc)}>
              Programma in Calendario →
            </button>
          ) : null}
          {onCreateIntervento ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                try {
                  onCreateIntervento(await state.save());
                } catch (err) {
                  notify(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
                }
              }}
            >
              Nuova Scheda Intervento →
            </button>
          ) : null}
        </>
      )}
      renderForm={({ doc, setDoc }) => <SchemaForm schema={contrattoSchema} doc={doc} onChange={setDoc} />}
      renderPreview={({ doc }) => <SchemaPrint schema={contrattoSchema} doc={doc} issuer={issuer} />}
    />
  );
}
