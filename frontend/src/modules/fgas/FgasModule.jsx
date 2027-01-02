import React from 'react';
import { useToast } from '../../core/feedback';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatDate } from '../../lib/format';
import { buildFgasPortalClipboardText, computeFgasDeadlineInfo, fgasSearchText, getFgasOperatorDisplay } from './model';
import { PortalePanel } from './PortalePanel';
import { fgasSchema } from './schema';

function describeFgas(item) {
  return {
    title: `Scheda F-Gas N° ${item.scheda_number || '—'} ${item.trasmessa ? '✓' : '· DA INVIARE'}`,
    subtitle: getFgasOperatorDisplay(item.operatore) || 'Senza operatore',
    meta: `${formatDate(item.data_intervento)} · ${computeFgasDeadlineInfo(item.data_intervento, item.trasmessa).label}`,
  };
}

const LABELS = {
  archive: 'Archivio F-Gas',
  archiveSuffix: (docs) => {
    const pending = docs.filter((item) => !item.trasmessa).length;
    return pending > 0 ? ` · ${pending} da inviare` : '';
  },
  newDoc: '+ Nuova Scheda F-Gas',
  save: 'Salva Scheda',
  print: 'Stampa / PDF',
  search: 'Cerca scheda F-Gas per numero, pratica, operatore o comune…',
  empty: 'Nessuna scheda F-Gas in archivio.',
  saved: () => 'Scheda F-Gas salvata',
  confirmDelete: 'Eliminare definitivamente questa scheda Banca Dati F-Gas?',
  deleteTitle: 'Elimina scheda F-Gas',
  formTab: 'Compila scheda',
  signTab: '3. Firma',
  previewTab: '4. Anteprima & Stampa',
};

const BANNER = { done: 'var(--acc-text)', pending: 'var(--warn)', urgent: 'var(--danger)', overdue: 'var(--danger)', neutral: 'var(--mute)' };

/** Scadenza dei 30 giorni e azioni rapide verso il portale. */
function DeadlineBanner({ doc, notify, onSchedule }) {
  const toast = useToast();
  const deadline = computeFgasDeadlineInfo(doc.data_intervento, doc.trasmessa);

  const copy = async () => {
    const txt = buildFgasPortalClipboardText(doc);
    try {
      await navigator.clipboard.writeText(txt);
      notify('Dati copiati! Pronti da incollare su bancadati.fgas.it');
    } catch {
      toast.error('Copia non riuscita: consenti l\'accesso agli appunti del browser.');
    }
  };

  return (
    <div className="panel row-between" style={{ flexWrap: 'wrap', gap: 10, color: BANNER[deadline.status] }}>
      <span>
        <strong>Banca Dati F-Gas (30 gg):</strong> {deadline.label}
      </span>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
          Copia dati per portale
        </button>
        {onSchedule ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSchedule(doc)}>
            Alert 30 gg in Calendario →
          </button>
        ) : null}
        <a href="https://bancadati.fgas.it/" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
          Apri bancadati.fgas.it ↗
        </a>
      </div>
    </div>
  );
}

/** Modulo Schede F-Gas: invio al portale, archivio, compilazione e anteprima. */
export function FgasModule({ state, libretti, issuer, onPrint, onSchedule, isPrinting = false }) {
  return (
    <>
      <PortalePanel state={state} libretti={libretti} />
      <ModuleWorkspace
        state={state}
        labels={LABELS}
        searchText={fgasSearchText}
        describe={describeFgas}
        onPrint={onPrint}
        isPrinting={isPrinting}
        renderForm={({ doc, setDoc, notify }) => (
          <>
            <DeadlineBanner doc={doc} notify={notify} onSchedule={onSchedule} />
            <SchemaForm schema={fgasSchema} doc={doc} onChange={setDoc} />
          </>
        )}
        renderPreview={({ doc }) => <SchemaPrint schema={fgasSchema} doc={doc} issuer={issuer} />}
      />
    </>
  );
}
