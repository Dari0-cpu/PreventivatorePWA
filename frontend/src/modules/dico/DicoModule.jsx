import React, { useState } from 'react';
import { useConfirm } from '../../core/feedback';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatDate } from '../../lib/format';
import { DICO_TEMPLATES, dicoSearchText } from './model';
import { dicoSchema } from './schema';

/** Modello completo: norme, schema CAD, materiali e libretto sostituiscono quelli aperti. */
export function applyTemplate(doc, template) {
  return {
    ...doc,
    ...template.build(),
    attachments: { ...doc.attachments, relazione_materiali: true, schema_impianto: true },
  };
}

function Templates({ doc, onChange, onNotice }) {
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const load = async (template) => {
    const hasDrawing = (doc.drawing?.elements?.length || 0) > 0;
    if (hasDrawing && !(await confirm({ message: `Caricare il modello "${template.name}"? Sostituirà lo schema CAD e i materiali attuali.`, confirmLabel: 'Carica modello' }))) {
      return;
    }
    onChange(applyTemplate(doc, template));
    setOpen(false);
    onNotice(`Modello "${template.name}" caricato`);
  };

  return (
    <section className="section-card" style={{ marginBottom: 12 }}>
      <button type="button" className="btn btn-ghost btn-sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        Modelli pronti {open ? '▴' : '▾'}
      </button>
      {open ? (
        <div className="grid-3" style={{ marginTop: 10 }}>
          {DICO_TEMPLATES.map((template) => (
            <button key={template.id} type="button" className="dico-tpl-card" onClick={() => load(template)}>
              <strong>{template.name}</strong>
              <small className="muted">{template.subtitle}</small>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function describeDico(item) {
  return {
    title: `DiCo N° ${item.dico_number || '—'}`,
    subtitle: item.client?.name || 'Senza committente',
    meta: `${formatDate(item.date)} · ${item.location?.city || item.location?.address || '—'}`,
  };
}

const LABELS = {
  archive: 'Archivio DiCo',
  newDoc: '+ Nuova DiCo',
  save: 'Salva DiCo',
  print: 'Stampa / PDF Fascicolo',
  search: 'Cerca DiCo per numero, cliente o indirizzo…',
  empty: 'Nessuna DiCo salvata.',
  saved: () => 'DiCo salvata',
  confirmDelete: 'Eliminare definitivamente questa Dichiarazione di Conformità?',
  deleteTitle: 'Elimina DiCo',
  formTab: 'Compila DiCo',
  signTab: '5. Firma',
  previewTab: '6. Anteprima & Stampa',
};

/** Modulo Di.Co. 37/08: archivio, modelli, compilazione (con CAD) e anteprima. */
export default function DicoModule({ state, issuer, onPrint, isPrinting = false }) {
  return (
    <ModuleWorkspace
      sidePreview={false} // il disegno CAD usa tutta la larghezza
      state={state}
      labels={LABELS}
      searchText={dicoSearchText}
      describe={describeDico}
      onPrint={onPrint}
      isPrinting={isPrinting}
      renderForm={({ doc, setDoc, notify }) => (
        <>
          <Templates doc={doc} onChange={setDoc} onNotice={notify} />
          <SchemaForm schema={dicoSchema} doc={doc} onChange={setDoc} />
        </>
      )}
      renderPreview={({ doc }) => <SchemaPrint schema={dicoSchema} doc={doc} issuer={issuer} />}
    />
  );
}
