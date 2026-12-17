import React, { useEffect, useMemo, useState } from 'react';
import { useConfirm } from '../feedback';
import { FitPage } from './FitPage';

/**
 * Cornice comune dei moduli documento: archivio con ricerca, "Nuovo", "Salva", "Stampa / PDF",
 * stato (bozza / modifiche non salvate) e le due schede "Compila" / "Anteprima".
 * Il documento aperto e il salvataggio arrivano da `useModuleDocument` (prop `state`):
 * il modulo fornisce solo testi, riga d'archivio, form e anteprima.
 *
 * @param {object} p
 * @param {object} p.state          risultato di useModuleDocument
 * @param {object} p.labels         { archive, archiveSuffix?, newDoc, save, print, printing?, search, empty, saved(doc), confirmDelete,
 *                                    deleteTitle?, formTab, previewTab }
 * @param {Function} p.searchText   (doc) => testo minuscolo su cui cerca l'archivio
 * @param {Function} p.describe     (doc) => { title, subtitle, meta } per la riga d'archivio
 * @param {Function} p.renderForm   ({ doc, setDoc, notify }) => nodo
 * @param {Function} p.renderPreview ({ doc }) => nodo
 * @param {Function} [p.onNew]      di serie state.create()
 * @param {Function} p.onPrint
 * @param {boolean} [p.isPrinting]
 * @param {Function} [p.renderToolbar] ({ doc, setDoc, notify }) => pulsanti in più accanto a "Salva"
 * @param {boolean} [p.defaultShowArchive] apre il modulo con l'archivio già visibile
 */
export function ModuleWorkspace({
  state,
  labels,
  searchText,
  describe,
  renderForm,
  renderPreview,
  onNew,
  onPrint,
  isPrinting = false,
  renderToolbar = null,
  defaultShowArchive = false,
}) {
  const { docs, doc, setDoc, save, create, select, remove, dirty, restored, saving } = state;
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState('compila');
  const [showArchive, setShowArchive] = useState(defaultShowArchive);
  const [search, setSearch] = useState('');
  // { text, n }: n cambia a ogni avviso, così lo stesso messaggio ripetuto riavvia il timer
  const [notice, setNotice] = useState({ text: '', n: 0 });

  useEffect(() => {
    if (!notice.text) return undefined;
    const timer = window.setTimeout(() => setNotice((current) => ({ ...current, text: '' })), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const notify = (text) => setNotice((current) => ({ text, n: current.n + 1 }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? docs.filter((item) => searchText(item).includes(q)) : docs;
  }, [docs, search, searchText]);

  const handleSave = async () => {
    try {
      const saved = await save();
      notify(labels.saved(saved));
    } catch (err) {
      notify(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
    }
  };

  const handleDelete = async (item) => {
    if (!(await confirm({ title: labels.deleteTitle, message: labels.confirmDelete, confirmLabel: 'Elimina', danger: true }))) return;
    await remove(item.id);
  };

  const status = restored && dirty ? 'Bozza ripristinata' : dirty ? 'Modifiche non salvate' : '';
  const tabs = [
    { id: 'compila', label: labels.formTab },
    { id: 'preview', label: labels.previewTab },
  ];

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
              {labels.archive} ({docs.length}){labels.archiveSuffix?.(docs) || ''}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => (onNew ? onNew() : create())}>
              {labels.newDoc}
            </button>
            {notice.text ? (
              <span className="status-pill">{notice.text}</span>
            ) : status ? (
              <span className="status-pill">{status}</span>
            ) : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {renderToolbar ? renderToolbar({ doc, setDoc, notify }) : null}
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave} disabled={saving}>
              {saving ? 'Salvataggio…' : labels.save}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onPrint} disabled={isPrinting || saving}>
              {isPrinting ? 'Preparazione…' : labels.print}
            </button>
          </div>
        </div>

        {showArchive ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder={labels.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filtered.length === 0 ? (
              <div className="small muted">{labels.empty}</div>
            ) : (
              <div className="dico-archive-list">
                {filtered.map((item) => {
                  const { title, subtitle, meta } = describe(item);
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
                        <strong>{title}</strong>
                        <span>{subtitle}</span>
                        <small className="muted">{meta}</small>
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        onClick={() => handleDelete(item)}
                        title={labels.deleteTitle || 'Elimina'}
                        aria-label={`${labels.deleteTitle || 'Elimina'} ${title}`}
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
          {tabs.map((tab) => (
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
        <div className="stack-md">{renderForm({ doc, setDoc, notify })}</div>
      ) : (
        <>
          <div className="doc-frame">
            <FitPage>{renderPreview({ doc })}</FitPage>
          </div>
          <div className="preview-print-bar no-print">
            <button type="button" className="btn btn-primary" onClick={onPrint} disabled={isPrinting || saving}>
              {isPrinting ? 'Preparazione…' : 'Stampa'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
