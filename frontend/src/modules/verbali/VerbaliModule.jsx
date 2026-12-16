import React, { useMemo, useState } from 'react';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { formatDate } from '../../lib/format';
import { TIPI_VERBALE, patchVerbaleFromDico, patchVerbaleFromLibretto, verbaleSearchText } from './model';
import { verbaliSchema } from './schema';

const TABS = [
  { id: 'compila', label: '1. Compila Verbale' },
  { id: 'preview', label: '2. Anteprima & Stampa (1 pag. A4)' },
];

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

/**
 * Modulo Verbali: archivio, compilazione (SchemaForm) e anteprima (SchemaPrint).
 * Il documento aperto e il salvataggio arrivano da `useModuleDocument` (prop `state`).
 */
export function VerbaliModule({ state, libretti = [], dicos = [], issuer, onPrint, isPrinting = false }) {
  const { docs, doc, setDoc, save, create, select, remove, dirty, restored, saving } = state;
  const [activeTab, setActiveTab] = useState('compila');
  const [showArchive, setShowArchive] = useState(false);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 3000);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? docs.filter((v) => verbaleSearchText(v).includes(q)) : docs;
  }, [docs, search]);

  const handleSave = async () => {
    try {
      const saved = await save();
      showNotice(`Verbale N° ${saved.verbale_number} salvato`);
    } catch (err) {
      showNotice(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm('Eliminare definitivamente questo Verbale?')) return;
    await remove(item.id);
  };

  const status = restored && dirty ? 'Bozza ripristinata' : dirty ? 'Modifiche non salvate' : '';

  return (
    <div className="dico-workspace">
      <div className="panel dico-header-bar">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${showArchive ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setShowArchive((v) => !v)}
            >
              Archivio Verbali ({docs.length})
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => create(doc.tipo)}>
              + Nuovo Verbale
            </button>
            {notice ? <span className="status-pill">{notice}</span> : status ? <span className="status-pill">{status}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave} disabled={saving}>
              {saving ? 'Salvataggio…' : 'Salva Verbale'}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onPrint} disabled={isPrinting || saving}>
              {isPrinting ? 'Preparazione…' : 'Stampa / PDF (1 pag.)'}
            </button>
          </div>
        </div>

        {showArchive ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca verbale per numero, cliente, PDR o indirizzo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filtered.length === 0 ? (
              <div className="small muted">Nessun verbale salvato in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filtered.map((item) => {
                  const typeLabel = TIPI_VERBALE.find((t) => t.id === item.tipo)?.short || item.tipo;
                  return (
                    <div key={item.id} className={`dico-archive-item ${item.id === doc.id ? 'is-selected' : ''}`}>
                      <button
                        type="button"
                        className="dico-archive-open"
                        onClick={() => {
                          select(item);
                          setShowArchive(false);
                        }}
                      >
                        <strong>
                          {typeLabel} N° {item.verbale_number || '—'}
                        </strong>
                        <span>{item.committente?.nome || 'Senza committente'}</span>
                        <small className="muted">
                          {formatDate(item.date)} · {item.ubicazione?.comune || item.committente?.comune || '—'}
                        </small>
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        onClick={() => handleDelete(item)}
                        title="Elimina verbale"
                        aria-label={`Elimina verbale ${item.verbale_number || ''}`}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        <div className="dico-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`dico-tab ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'compila' ? (
        <div className="stack-md">
          <p className="panel-sub">
            Ogni campo lasciato vuoto stampa uno spazio <strong>________</strong> da compilare a penna sul posto.
          </p>
          <ImportPanel libretti={libretti} dicos={dicos} doc={doc} onChange={setDoc} onNotice={showNotice} />
          <SchemaForm schema={verbaliSchema} doc={doc} onChange={setDoc} />
        </div>
      ) : (
        <div className="doc-frame">
          <SchemaPrint schema={verbaliSchema} doc={doc} issuer={issuer} />
        </div>
      )}
    </div>
  );
}
