import React, { useState } from 'react';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatDate } from '../../lib/format';
import { TIPI_VERBALE, patchVerbaleFromDico, patchVerbaleFromLibretto, verbaleSearchText } from './model';
import { verbaliSchema } from './schema';

/** Importa anagrafica e dati impianto da un Libretto o una Di.Co. esistente. */
function ImportPanel({ libretti, dicos, doc, onChange, onNotice }) {
  const [open, setOpen] = useState(false);
  if (libretti.length === 0 && dicos.length === 0) return null;

  return (
    <section className="section-card" style={{ marginBottom: 12 }}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        style={{ width: '100%', display: 'flex', justifyContent: 'space-between', gap: 8 }}
      >
        <span>
          <strong>Importa dati rapidamente da un Libretto o una Di.Co. esistente</strong>
          <span className="muted"> · {libretti.length} libretti · {dicos.length} Di.Co.</span>
        </span>
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open ? (
        <div className="grid-2" style={{ marginTop: 12 }}>
          <div className="field">
            <label className="field-label" htmlFor="vrb-imp-lib">
              Importa da Libretto Impianto
            </label>
            <select
              id="vrb-imp-lib"
              className="select"
              value=""
              onChange={(e) => {
                const found = libretti.find((l) => l.id === e.target.value);
                if (!found) return;
                onChange(patchVerbaleFromLibretto(doc, found));
                onNotice(`Dati importati dal Libretto N° ${found.libretto_number}`);
              }}
            >
              <option value="">Seleziona un Libretto…</option>
              {libretti.map((l) => (
                <option key={l.id} value={l.id}>
                  Libretto N° {l.libretto_number} — {l.committente_nome || l.ubicazione?.comune || '—'}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="vrb-imp-dico">
              Importa da Di.Co. 37/08
            </label>
            <select
              id="vrb-imp-dico"
              className="select"
              value=""
              onChange={(e) => {
                const found = dicos.find((d) => d.id === e.target.value);
                if (!found) return;
                onChange(patchVerbaleFromDico(doc, found));
                onNotice(`Dati importati dalla Di.Co. N° ${found.dico_number}`);
              }}
            >
              <option value="">Seleziona una Di.Co.…</option>
              {dicos.map((d) => (
                <option key={d.id} value={d.id}>
                  Di.Co. N° {d.dico_number} — {d.client?.name || d.location?.city || '—'}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Righe dell'archivio: tipo e numero, committente, data e comune. */
function describeVerbale(item) {
  const typeLabel = TIPI_VERBALE.find((t) => t.id === item.tipo)?.short || item.tipo;
  return {
    title: `${typeLabel} N° ${item.verbale_number || '—'}`,
    subtitle: item.committente?.nome || 'Senza committente',
    meta: `${formatDate(item.date)} · ${item.ubicazione?.comune || item.committente?.comune || '—'}`,
  };
}

const LABELS = {
  archive: 'Archivio Verbali',
  newDoc: '+ Nuovo Verbale',
  save: 'Salva Verbale',
  print: 'Stampa / PDF (1 pag.)',
  search: 'Cerca verbale per numero, cliente, PDR o indirizzo…',
  empty: 'Nessun verbale salvato in archivio.',
  saved: (saved) => `Verbale N° ${saved.verbale_number} salvato`,
  confirmDelete: 'Eliminare definitivamente questo Verbale?',
  deleteTitle: 'Elimina verbale',
  formTab: '1. Compila Verbale',
  signTab: '2. Firma',
  previewTab: '3. Anteprima & Stampa (1 pag. A4)',
};

/**
 * Modulo Verbali: archivio, compilazione (SchemaForm) e anteprima (SchemaPrint).
 * Il documento aperto e il salvataggio arrivano da `useModuleDocument` (prop `state`).
 */
export function VerbaliModule({ state, libretti = [], dicos = [], issuer, onPrint, isPrinting = false }) {
  return (
    <ModuleWorkspace
      state={state}
      labels={LABELS}
      searchText={verbaleSearchText}
      describe={describeVerbale}
      onNew={() => state.create(state.doc.tipo)}
      onPrint={onPrint}
      isPrinting={isPrinting}
      renderForm={({ doc, setDoc, notify }) => (
        <>
          <p className="panel-sub">
            Ogni campo lasciato vuoto stampa uno spazio <strong>________</strong> da compilare a penna sul posto.
          </p>
          <ImportPanel libretti={libretti} dicos={dicos} doc={doc} onChange={setDoc} onNotice={notify} />
          <SchemaForm schema={verbaliSchema} doc={doc} onChange={setDoc} />
        </>
      )}
      renderPreview={({ doc }) => <SchemaPrint schema={verbaliSchema} doc={doc} issuer={issuer} />}
    />
  );
}
