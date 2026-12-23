import React, { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useConfirm } from '../feedback';
import { StatusBadge } from '../ui/StatusBadge';
import { useMediaQuery } from '../ui/useMediaQuery';
import { useStored } from '../ui/useStored';
import { FitPage } from './FitPage';

const SignatureStudio = lazy(() => import('../signatures/SignatureStudio'));

/**
 * Cornice comune dei moduli documento: archivio con ricerca, "Nuovo", "Salva", "Stampa / PDF",
 * stato (bozza / modifiche non salvate) e le due schede "Compila" / "Anteprima".
 * Il documento aperto e il salvataggio arrivano da `useModuleDocument` (prop `state`):
 * il modulo fornisce solo testi, riga d'archivio, form e anteprima.
 *
 * @param {object} p
 * @param {object} p.state          risultato di useModuleDocument
 * @param {object} p.labels         { archive, archiveSuffix?, newDoc, save, print, printing?, search, empty, saved(doc), confirmDelete,
 *                                    deleteTitle?, formTab, signTab, previewTab }
 * @param {Function} p.searchText   (doc) => testo minuscolo su cui cerca l'archivio
 * @param {Function} p.describe     (doc) => { title, subtitle, meta, amount?, badge?: { label, tone } } per la riga d'archivio
 * @param {Function} p.renderForm   ({ doc, setDoc, notify }) => nodo
 * @param {Function} p.renderPreview ({ doc, signing? }) => nodo (signing: scheda Firma, solo il documento)
 * @param {Function} [p.onNew]      di serie state.create()
 * @param {Function} p.onPrint
 * @param {boolean} [p.isPrinting]
 * @param {Function} [p.renderToolbar] ({ doc, setDoc, notify }) => pulsanti in più accanto a "Salva"
 * @param {boolean} [p.defaultShowArchive] schermata archivio: elenco a tutta pagina finché non si apre un documento
 * @param {object[]} [p.filters]    [{ id, label, match(doc) }] filtri rapidi dell'archivio
 * @param {Function} [p.renderItemActions] (doc) => pulsanti in più sulla riga d'archivio
 * @param {boolean} [p.sidePreview] anteprima accanto al modulo su schermi larghi (di serie sì)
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
  filters = null,
  renderItemActions = null,
  sidePreview = true,
}) {
  const { docs, doc, setDoc, save, create, select, remove, dirty, restored, saving } = state;
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState('compila');
  const [showArchive, setShowArchive] = useState(defaultShowArchive);
  const [search, setSearch] = useState('');
  const [filterId, setFilterId] = useState('all');
  const wide = useMediaQuery('(min-width: 1280px)');
  const [sideOpen, setSideOpen] = useStored('crima_side_preview', true);
  const canSide = sidePreview && wide;
  // L'anteprima affiancata può restare un attimo indietro: scrivere resta fluido
  const deferredDoc = useDeferredValue(doc);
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
    const filter = filters?.find((item) => item.id === filterId);
    return docs.filter((item) => (!filter || filter.match(item)) && (!q || searchText(item).includes(q)));
  }, [docs, search, searchText, filters, filterId]);

  const handleSave = async () => {
    try {
      const saved = await save();
      notify(labels.saved(saved));
    } catch (err) {
      notify(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
    }
  };

  const handleOpen = async (item) => {
    const loses = dirty && item.id !== doc.id;
    if (
      loses &&
      !(await confirm({
        message: 'Aprire questo documento? Le modifiche non salvate di quello attuale andranno perse.',
        confirmLabel: 'Apri',
        danger: true,
      }))
    )
      return;
    // Già aperto: si torna a quello, senza ricaricarlo sopra le modifiche in corso
    if (item.id !== doc.id) select(item);
    setShowArchive(false);
  };

  const handleDelete = async (item) => {
    if (!(await confirm({ title: labels.deleteTitle, message: labels.confirmDelete, confirmLabel: 'Elimina', danger: true }))) return;
    await remove(item.id);
  };

  const archiveOnly = defaultShowArchive && showArchive;
  const status = restored && dirty ? 'Bozza ripristinata' : dirty ? 'Modifiche non salvate' : '';
  const tabs = [
    { id: 'compila', label: labels.formTab },
    { id: 'firma', label: labels.signTab },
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
              <>
                <span className="status-pill">{status}</span>
                <span className="small muted">Bozza conservata sul dispositivo</span>
              </>
            ) : null}
          </div>

          <div style={{ display: archiveOnly ? 'none' : 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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
          <div className={`dico-archive-box ${archiveOnly ? 'is-full' : ''}`}>
            <input
              type="search"
              className="input"
              placeholder={labels.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filters ? (
              <div className="chip-row archive-filters" role="group" aria-label="Filtra archivio">
                {[{ id: 'all', label: 'Tutti', match: () => true }, ...filters].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`chip ${filterId === item.id ? 'is-chip-selected' : ''}`}
                    aria-pressed={filterId === item.id}
                    onClick={() => setFilterId(item.id)}
                  >
                    {item.label} {docs.filter(item.match).length}
                  </button>
                ))}
              </div>
            ) : null}
            {filtered.length === 0 ? (
              <div className="small muted">{labels.empty}</div>
            ) : (
              <div className="dico-archive-list">
                {filtered.map((item) => {
                  const { title, subtitle, meta, amount, badge } = describe(item);
                  return (
                    <div key={item.id} className={`dico-archive-item ${item.id === doc.id ? 'is-selected' : ''}`}>
                      <button
                        type="button"
                        className="dico-archive-open"
                        onClick={() => handleOpen(item)}
                      >
                        <span className="archive-main">
                          <strong>{title}</strong>
                          <span>{subtitle}</span>
                          <span className="archive-meta">
                            <small className="muted">{meta}</small>
                            {badge ? <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge> : null}
                          </span>
                        </span>
                        {amount ? <span className="archive-amount">{amount}</span> : null}
                      </button>
                      {renderItemActions ? renderItemActions(item) : null}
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

        {archiveOnly ? null : <div className="dico-tabs">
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
          {canSide && activeTab === 'compila' ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm side-preview-toggle"
              aria-pressed={sideOpen}
              onClick={() => setSideOpen(!sideOpen)}
            >
              {sideOpen ? 'Nascondi anteprima' : 'Affianca anteprima'}
            </button>
          ) : null}
        </div>}
      </div>

      {archiveOnly ? null : activeTab === 'compila' ? (
        canSide && sideOpen ? (
          <div className="tp-layout">
            <div className="stack-md">{renderForm({ doc, setDoc, notify })}</div>
            <div className="preview-dock">
              <span className="eyebrow">Anteprima documento</span>
              <div className="doc-frame">
                <div className="doc-scroll">
                  <FitPage>{renderPreview({ doc: deferredDoc })}</FitPage>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="stack-md">{renderForm({ doc, setDoc, notify })}</div>
        )
      ) : activeTab === 'firma' ? (
        <Suspense fallback={null}>
          {/* key: un altro documento riparte da capo (selezione, annulla) */}
          <SignatureStudio key={doc.id || 'nuovo'} doc={doc} setDoc={setDoc} renderPreview={renderPreview} />
        </Suspense>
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
