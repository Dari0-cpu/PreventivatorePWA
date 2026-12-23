import React, { useMemo, useRef, useState } from 'react';
import { useToast } from '../../core/feedback';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { MoreMenu } from '../../core/ui/MoreMenu';
import { FitPage } from '../../core/workspace/FitPage';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import {
  computeQuoteTotals,
  describeQuote,
  duplicateQuote,
  exportQuoteToFile,
  parseQuoteFile,
  quoteSearchText,
} from './model';
import { getPreventiviRepository } from './repository';
import { preventivoSchema } from './schema';
import { SendDialog } from './SendDialog';
import { needsFollowUp, QUOTE_STATUSES, quoteStatus, statusDetail, statusPatch } from './status';
import { todayIso } from '../../lib/format';
import { TotalsBar } from './TotalsBar';

const LABELS = {
  archive: 'Archivio preventivi',
  newDoc: '+ Nuovo',
  save: 'Salva preventivo',
  print: 'Stampa / Salva PDF',
  search: 'Cerca per numero, cliente o oggetto…',
  empty: 'Nessun preventivo in archivio.',
  saved: (saved) => `Preventivo N° ${saved.quote_number} salvato`,
  confirmDelete: 'Eliminare definitivamente questo preventivo dall’archivio?',
  deleteTitle: 'Elimina preventivo',
  formTab: '1. Compila',
  signTab: '2. Firma',
  previewTab: '3. Anteprima & Stampa',
};

const FILTERS = [
  { id: 'follow-up', label: 'Da sollecitare', match: (doc) => needsFollowUp(doc) },
  ...QUOTE_STATUSES.map(({ id, plural }) => ({ id, label: plural, match: (doc) => quoteStatus(doc).id === id })),
];

const Preview = ({ doc }) => <SchemaPrint schema={preventivoSchema} doc={doc} issuer={doc.issuer} />;

/** Pulsanti propri del preventivo: stato, invio e, nel menu, copia, file .json, DiCo, rubrica. */
function Toolbar({ state, doc, notify, onStatus, onSend, onSchedule, onCreateDico, onRememberClient }) {
  const toast = useToast();
  const fileRef = useRef(null);

  const duplicate = () => {
    const copy = duplicateQuote(doc);
    state.create();
    state.setDoc(copy);
    notify('Copia pronta: salva per assegnare il numero');
  };

  const importFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const saved = await getPreventiviRepository().save(parseQuoteFile(await file.text()));
      await state.select(saved);
      notify(`Preventivo N° ${saved.quote_number} importato`);
    } catch {
      toast.error('Impossibile leggere il file selezionato.');
    }
  };

  return (
    <>
      <select
        className={`select status-select is-${quoteStatus(doc).tone}`}
        aria-label="Stato del preventivo"
        title={statusDetail(doc)}
        value={quoteStatus(doc).id}
        onChange={(event) => onStatus(event.target.value)}
      >
        {QUOTE_STATUSES.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      <input ref={fileRef} type="file" accept=".json" style={{ display: 'none' }} onChange={importFile} />
      <MoreMenu
        items={[
          { label: 'Duplica', onSelect: duplicate },
          { label: 'Programma i lavori', onSelect: () => onSchedule?.(doc) },
          { label: 'Crea DiCo', onSelect: () => onCreateDico(doc) },
          {
            label: 'Salva cliente in rubrica',
            disabled: !doc.client?.name?.trim(),
            onSelect: () => {
              onRememberClient(doc.client);
              notify('Cliente salvato in rubrica');
            },
          },
          { label: 'Importa .json', onSelect: () => fileRef.current?.click() },
          { label: 'Esporta .json', onSelect: () => exportQuoteToFile(doc) },
        ]}
      />
      <button type="button" className="btn btn-primary btn-sm" onClick={onSend} disabled={state.saving}>
        Invia
      </button>
    </>
  );
}

/**
 * Modulo Preventivo: archivio, compilazione con anteprima affiancata, totali.
 * Il documento aperto e il salvataggio arrivano da `useModuleDocument` (prop `state`).
 */
export function PreventivoModule({
  state,
  onPrint,
  onNew,
  onCreateDico,
  onSchedule,
  onRememberClient,
  isPrinting = false,
  defaultShowArchive = false,
}) {
  const [mobilePreview, setMobilePreview] = useState(false);
  const toast = useToast();
  const [sending, setSending] = useState(null); // { doc, reminder }
  const totals = useMemo(() => computeQuoteTotals(state.doc.sections), [state.doc.sections]);

  const updateStatus = async (target, fields) => {
    try {
      // Mai salvato: lo stato entra nel documento e si salva con il resto
      if (!target.id || !(await state.patch(target.id, fields))) state.setDoc((doc) => ({ ...doc, ...fields }));
      return true;
    } catch (err) {
      toast.error(`Stato non aggiornato: ${err?.message || 'errore'}`);
      return false;
    }
  };

  // Si invia sempre un documento salvato: ha il numero, e il PDF è identico all'archivio
  const openSend = async () => {
    try {
      const doc = state.dirty || !state.doc.id ? await state.save() : state.doc;
      setSending({ doc, reminder: false });
    } catch (err) {
      toast.error(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
    }
  };

  const handleSent = () => {
    const { doc, reminder } = sending;
    const fields = reminder ? { reminded_at: todayIso() } : { ...statusPatch(doc, 'inviato'), sent_at: todayIso(), reminded_at: '' };
    // Dopo il clic: il link deve aprirsi prima che la finestra si chiuda
    window.setTimeout(async () => {
      setSending(null);
      if (await updateStatus(doc, fields)) {
        toast.success(`Preventivo N° ${doc.quote_number} segnato come ${reminder ? 'sollecitato' : 'inviato'}`);
      }
    }, 0);
  };

  const print = () => {
    setMobilePreview(false);
    onPrint();
  };

  return (
    <>
      <ModuleWorkspace
        state={state}
        labels={LABELS}
        searchText={quoteSearchText}
        describe={describeQuote}
        onNew={onNew}
        onPrint={print}
        isPrinting={isPrinting}
        defaultShowArchive={defaultShowArchive}
        filters={FILTERS}
        sidePreview={false} // ha già la sua anteprima affiancata, dentro renderForm
        renderItemActions={(item) =>
          needsFollowUp(item) ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSending({ doc: item, reminder: true })}>
              Sollecita
            </button>
          ) : null
        }
        renderToolbar={({ doc, notify }) => (
          <Toolbar
            state={state}
            doc={doc}
            notify={notify}
            onStatus={(status) => updateStatus(doc, statusPatch(doc, status))}
            onSend={openSend}
            onSchedule={onSchedule}
            onCreateDico={onCreateDico}
            onRememberClient={onRememberClient}
          />
        )}
        renderForm={({ doc, setDoc }) => (
          <>
            {quoteStatus(doc).id === 'accettato' ? (
              <div className="accepted-strip">
                <strong>{statusDetail(doc)}</strong>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSchedule?.(doc)}>
                  Programma i lavori
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCreateDico(doc)}>
                  Crea DiCo
                </button>
              </div>
            ) : null}
            <div className="tp-layout">
              <div className="tp-col">
                <SchemaForm schema={preventivoSchema} doc={doc} onChange={setDoc} />
              </div>
              <div className="tp-col">
                <div className="preview-dock">
                  <span className="eyebrow">Anteprima documento</span>
                  <div className="doc-frame">
                    <div className="doc-scroll">
                      <Preview doc={doc} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <TotalsBar
              totals={totals}
              onPrint={print}
              onOpenPreview={() => setMobilePreview(true)}
              isPrinting={isPrinting}
            />
          </>
        )}
        renderPreview={Preview}
      />

      {sending ? (
        <SendDialog
          doc={sending.doc}
          reminder={sending.reminder}
          onPrint={print}
          isPrinting={isPrinting}
          onSent={handleSent}
          onClose={() => setSending(null)}
        />
      ) : null}

      {mobilePreview ? (
        <div className="preview-mobile-open no-print">
          <div className="preview-mobile-bar">
            <span className="eyebrow">Anteprima documento</span>
            <div className="preview-mobile-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={print} disabled={isPrinting}>
                Stampa / PDF
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMobilePreview(false)}>
                Chiudi
              </button>
            </div>
          </div>
          <div className="doc-frame">
            <FitPage>
              <Preview doc={state.doc} />
            </FitPage>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default PreventivoModule;
