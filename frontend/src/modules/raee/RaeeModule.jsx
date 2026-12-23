import React from 'react';
import { useToast } from '../../core/feedback';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatDate } from '../../lib/format';
import {
  buildRaeeClipboardText,
  computeArchiveDepositSummary,
  computeDepositStatus,
  computeRaeeTotals,
  raeeSearchText,
} from './model';
import { RaeeLedgerPrint } from './print';
import { raeeSchema } from './schema';

function describeRaee(item) {
  return {
    title: `DDT RAEE N° ${item.ddt_number || '—'} · ${item.regime === 'ordinario_rentri' ? 'RENTRI' : '1c1'}`,
    subtitle: item.cliente?.nome || 'Senza cliente',
    meta: `${formatDate(item.date)} · ${computeRaeeTotals(item).totalKg} kg · ${computeDepositStatus(item).label}`,
  };
}

const LABELS = {
  archive: 'Archivio RAEE',
  archiveSuffix: (docs) => {
    const count = computeArchiveDepositSummary(docs).inDeposit.count;
    return count > 0 ? ` · ${count} in D6` : '';
  },
  newDoc: '+ Nuovo DDT RAEE',
  save: 'Salva',
  print: 'Stampa DDT (1 pag.)',
  search: 'Cerca DDT RAEE per numero, cliente, EER, xFIR o comune…',
  empty: 'Nessuna pratica RAEE in archivio.',
  saved: () => 'Pratica RAEE salvata',
  confirmDelete: 'Eliminare definitivamente questa pratica RAEE?',
  deleteTitle: 'Elimina pratica RAEE',
  formTab: 'Compila pratica',
  signTab: '3. Firma',
  previewTab: '4. Anteprima & Stampa',
};

/** Stato della pratica, giacenza in D6 e azioni rapide. */
function StatusBanner({ doc, docs, save, notify, onSchedule, onCreateFgas }) {
  const toast = useToast();
  const status = computeDepositStatus(doc);
  const summary = computeArchiveDepositSummary(docs);

  const copy = async () => {
    const txt = buildRaeeClipboardText(doc);
    try {
      await navigator.clipboard.writeText(txt);
      notify('Dati copiati! Pronti per CdC RAEE / RENTRI');
    } catch {
      toast.error('Copia non riuscita: consenti l\'accesso agli appunti del browser.');
    }
  };

  const createFgas = async () => {
    try {
      onCreateFgas(await save());
    } catch (err) {
      notify(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
    }
  };

  return (
    <div className="panel stack-sm">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <span>
          <strong>Stato pratica:</strong> {status.label}
        </span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
            Copia dati portale
          </button>
          {onSchedule ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSchedule(doc)}>
              Promemoria Calendario →
            </button>
          ) : null}
          {computeRaeeTotals(doc).hasR1 && onCreateFgas ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={createFgas}>
              Scheda F-Gas (R1) →
            </button>
          ) : null}
          <a href="https://www.cdcraee.it/" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
            CdC RAEE ↗
          </a>
          <a href="https://www.rentri.gov.it/" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
            RENTRI ↗
          </a>
        </div>
      </div>
      <div className="small muted">
        Giacenza Deposito D6 (limite 3.500 kg/gruppo): R1 <strong>{summary.inDeposit.R1} kg</strong> · R2{' '}
        <strong>{summary.inDeposit.R2} kg</strong> · R4 <strong>{summary.inDeposit.R4} kg</strong> · Totale anno{' '}
        {summary.currentYear}: <strong>{summary.yearTotals.totalKg} kg</strong>
      </div>
    </div>
  );
}

/** Modulo RAEE: archivio, compilazione, DDT e schedario. */
export function RaeeModule({ state, issuer, printMode, onChangePrintMode, onPrint, onSchedule, onCreateFgas, isPrinting = false }) {
  return (
    <ModuleWorkspace
      state={state}
      labels={LABELS}
      searchText={raeeSearchText}
      describe={describeRaee}
      onPrint={() => onPrint('ddt')}
      isPrinting={isPrinting}
      renderToolbar={() => (
        <button type="button" className="btn btn-ghost btn-sm" disabled={isPrinting} onClick={() => onPrint('schedario')}>
          Stampa Schedario
        </button>
      )}
      renderForm={({ doc, setDoc, notify }) => (
        <>
          <StatusBanner doc={doc} docs={state.docs} save={state.save} notify={notify} onSchedule={onSchedule} onCreateFgas={onCreateFgas} />
          <SchemaForm schema={raeeSchema} doc={doc} onChange={setDoc} />
        </>
      )}
      renderPreview={({ doc, signing }) => signing ? (
        <SchemaPrint schema={raeeSchema} doc={doc} issuer={issuer} />
      ) : (
        <>
          <div className="panel chip-row">
            <button type="button" className={`chip ${printMode !== 'schedario' ? 'is-chip-selected' : ''}`} onClick={() => onChangePrintMode('ddt')}>
              Documento di Trasporto RAEE (DDT — 1 pag.)
            </button>
            <button type="button" className={`chip ${printMode === 'schedario' ? 'is-chip-selected' : ''}`} onClick={() => onChangePrintMode('schedario')}>
              Schedario Carico/Scarico ({state.docs.length} movimenti)
            </button>
          </div>
          {printMode === 'schedario' ? (
            <RaeeLedgerPrint doc={doc} docs={state.docs} issuer={issuer} />
          ) : (
            <SchemaPrint schema={raeeSchema} doc={doc} issuer={issuer} />
          )}
        </>
      )}
    />
  );
}
