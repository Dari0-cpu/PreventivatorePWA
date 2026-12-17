import React, { useRef, useState } from 'react';
import { useToast } from '../../core/feedback';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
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
  previewTab: '2. Anteprima & Stampa',
};

const Preview = ({ doc }) => <SchemaPrint schema={preventivoSchema} doc={doc} issuer={doc.issuer} />;

/** Pulsanti propri del preventivo: copia, file .json, DiCo, rubrica. */
function Toolbar({ state, doc, notify, onCreateDico, onRememberClient }) {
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
      <button type="button" className="btn btn-ghost btn-sm" onClick={duplicate}>
        Duplica
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCreateDico(doc)}>
        Crea DiCo
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={!doc.client?.name?.trim()}
        onClick={() => {
          onRememberClient(doc.client);
          notify('Cliente salvato in rubrica');
        }}
      >
        Salva in rubrica
      </button>
      <input ref={fileRef} type="file" accept=".json" style={{ display: 'none' }} onChange={importFile} />
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
        Importa .json
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => exportQuoteToFile(doc)}>
        Esporta .json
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
  onRememberClient,
  isPrinting = false,
  defaultShowArchive = false,
}) {
  const [mobilePreview, setMobilePreview] = useState(false);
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
        renderToolbar={({ doc, notify }) => (
          <Toolbar
            state={state}
            doc={doc}
            notify={notify}
            onCreateDico={onCreateDico}
            onRememberClient={onRememberClient}
          />
        )}
        renderForm={({ doc, setDoc }) => (
          <>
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
              totals={computeQuoteTotals(doc.sections)}
              onPrint={print}
              onOpenPreview={() => setMobilePreview(true)}
              isPrinting={isPrinting}
            />
          </>
        )}
        renderPreview={Preview}
      />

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
