// frontend/src/contratti/ContrattoView.jsx
import React, { useMemo, useState } from 'react';
import {
  MODALITA_PAGAMENTO_CONTRATTO,
  OPERAZIONI_INCLUSE_PRESET,
  PERIODICITA_VISITE,
  QUALIFICHE_RESPONSABILE,
  REGIMI_IVA_CONTRATTO,
  TIPOLOGIE_CONTRATTO,
  addYearsIso,
  createEmptyApparecchioContratto,
  getLastContrattoSyncError,
  parseKw,
} from './contrattoModel';
import { ContrattoPrintPreview } from './ContrattoPrintPreview';
import { clientLabel, clientSubLabel } from '../quote/quoteModel';
import { formatCurrency, formatDate } from '../lib/format';

const TABS = [
  { id: 'parti', label: '1. Parti & Apparecchi' },
  { id: 'piano', label: '2. Piano, Canone & Clausole' },
  { id: 'preview', label: '3. Anteprima & Stampa' },
];

function renderInput({ id, label, value, onChange, placeholder = '', type = 'text', inputMode }) {
  return (
    <div className="field">
      {label ? (
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
      ) : null}
      <input
        id={id}
        className="input"
        type={type}
        inputMode={inputMode}
        value={value ?? ''}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Sezione espandibile con freccia giù per tutti i dati extra e clausole avanzate. */
function CollapsibleExtra({ title, summary, isOpen, onToggle, children }) {
  return (
    <div
      style={{
        marginTop: 14,
        paddingTop: 10,
        borderTop: '1px solid var(--border, #e2e8f0)',
      }}
    >
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-expanded={isOpen}
        onClick={onToggle}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <span>
          <strong>{title}</strong>
          {summary ? <span className="muted"> · {summary}</span> : null}
        </span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.18s ease',
            flexShrink: 0,
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {isOpen ? <div style={{ marginTop: 12 }}>{children}</div> : null}
    </div>
  );
}

export function ContrattoView({
  contratti,
  activeContratto,
  onChangeContratto,
  onSelectContratto,
  onNewContratto,
  onSaveContratto,
  onDeleteContratto,
  onPrintContratto,
  onScheduleInCalendar,
  clients,
  issuer,
}) {
  const [activeTab, setActiveTab] = useState('parti');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [clientSuggestOpen, setClientSuggestOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  const [openExtras, setOpenExtras] = useState({
    anagrafica: false,
    sla: false,
    clausole: false,
  });

  const toggleExtra = (key) => {
    setOpenExtras((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredContratti = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contratti;
    return contratti.filter((c) =>
      [
        c.contratto_number,
        c.codice_catasto,
        c.committente?.ragione_sociale,
        c.committente?.cognome,
        c.ubicazione?.indirizzo,
        c.ubicazione?.comune,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [contratti, search]);

  const clientSuggestions = useMemo(() => {
    const q = (activeContratto.committente?.ragione_sociale || '').trim().toLowerCase();
    const pool = (clients || []).filter((c) => c.name);
    const matches = q
      ? pool.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.city || '').toLowerCase().includes(q) ||
            (c.address || '').toLowerCase().includes(q),
        )
      : pool;
    return matches.slice(0, 5);
  }, [activeContratto.committente?.ragione_sociale, clients]);

  const updateField = (field, value) => {
    onChangeContratto({ ...activeContratto, [field]: value });
  };

  const updateNested = (section, field, value) => {
    onChangeContratto({
      ...activeContratto,
      [section]: { ...(activeContratto[section] || {}), [field]: value },
    });
  };

  const updateApparecchio = (id, field, value) => {
    updateField(
      'apparecchi',
      (activeContratto.apparecchi || []).map((a) => (a.id === id ? { ...a, [field]: value } : a)),
    );
  };

  const removeApparecchio = (id) => {
    updateField(
      'apparecchi',
      (activeContratto.apparecchi || []).filter((a) => a.id !== id),
    );
  };

  const toggleOperazione = (opId) => {
    const current = activeContratto.operazioni_incluse || [];
    const next = current.includes(opId)
      ? current.filter((id) => id !== opId)
      : [...current, opId];
    updateField('operazioni_incluse', next);
  };

  const applyClient = (clientData) => {
    const rawName = String(clientData.name || '').trim();
    const isCompany =
      Boolean(clientData.vat || clientData.p_iva) ||
      /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|immobiliare|condominio|soc\.|studio|impresa|ditta)\b/i.test(
        rawName,
      );
    const parts = rawName.split(/\s+/).filter(Boolean);

    onChangeContratto({
      ...activeContratto,
      committente: {
        ...(activeContratto.committente || {}),
        ragione_sociale: isCompany ? rawName : '',
        nome: !isCompany && parts.length >= 2 ? parts[0] : '',
        cognome: !isCompany ? (parts.length >= 2 ? parts.slice(1).join(' ') : rawName) : '',
        p_iva: clientData.vat || clientData.tax_id || '',
        codice_fiscale: clientData.cf || clientData.tax_id || '',
        indirizzo: clientData.address || '',
        cap: clientData.cap || '',
        comune: clientData.city || '',
        provincia: clientData.province || 'RM',
        telefono: clientData.phone || '',
        email: clientData.email || '',
      },
      ubicazione: {
        ...(activeContratto.ubicazione || {}),
        indirizzo: activeContratto.ubicazione?.indirizzo || clientData.address || '',
        cap: activeContratto.ubicazione?.cap || clientData.cap || '',
        comune: activeContratto.ubicazione?.comune || clientData.city || '',
        provincia: activeContratto.ubicazione?.provincia || clientData.province || 'RM',
      },
    });
    setClientSuggestOpen(false);
  };

  const handleSave = async () => {
    setSaveNotice('Salvataggio…');
    await onSaveContratto(activeContratto);
    const err = getLastContrattoSyncError();
    setSaveNotice(err ? 'Salvato in locale' : 'Contratto salvato');
    window.setTimeout(() => setSaveNotice(''), 3000);
  };

  const canoneNum = parseKw(activeContratto.canone_annuo);

  return (
    <div className="dico-workspace">
      {/* BARRA SUPERIORE */}
      <div className="panel dico-header-bar">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${showArchiveDrawer ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setShowArchiveDrawer((v) => !v)}
            >
              Archivio Contratti ({contratti.length})
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onNewContratto}>
              + Nuovo Contratto
            </button>
            {saveNotice ? <span className="status-pill">{saveNotice}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {onScheduleInCalendar ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onScheduleInCalendar(activeContratto)}
                title="Apre il Calendario precompilato per fissare la prossima manutenzione"
              >
                Programma in Calendario →
              </button>
            ) : null}
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave}>
              Salva Contratto
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await onSaveContratto(activeContratto);
                onPrintContratto();
              }}
            >
              Stampa / PDF Contratto
            </button>
          </div>
        </div>

        {/* DRAWER ARCHIVIO */}
        {showArchiveDrawer ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca contratto per numero, cliente o indirizzo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredContratti.length === 0 ? (
              <div className="small muted">Nessun contratto salvato in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredContratti.map((item) => {
                  const fee = parseKw(item.canone_annuo);
                  return (
                    <div
                      key={item.id}
                      className={`dico-archive-item ${
                        item.id === activeContratto.id ? 'is-selected' : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="dico-archive-open"
                        onClick={() => {
                          onSelectContratto(item);
                          setShowArchiveDrawer(false);
                        }}
                      >
                        <strong>Contratto N° {item.contratto_number || '—'}</strong>
                        <span>
                          {item.committente?.ragione_sociale ||
                            [item.committente?.cognome, item.committente?.nome]
                              .filter(Boolean)
                              .join(' ') ||
                            'Senza nome'}
                        </span>
                        <small className="muted">
                          {formatDate(item.date)} ·{' '}
                          {fee > 0 ? `€ ${formatCurrency(fee)}/anno` : 'Canone da definire'}
                        </small>
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        onClick={() => onDeleteContratto(item.id)}
                        title="Elimina contratto"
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

        {/* TAB */}
        <div className="dico-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`dico-tab ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
              {tab.id === 'parti' && (activeContratto.apparecchi?.length || 0) > 0 ? (
                <span className="nav-badge">{activeContratto.apparecchi.length}</span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: PARTI & APPARECCHI ==================== */}
      {activeTab === 'parti' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Estremi &amp; Committente</div>
                <h2 className="panel-title">Dati Contratto e Responsabile dell’Impianto</h2>
              </div>
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'cnt-num',
                label: 'N° Contratto',
                value: activeContratto.contratto_number,
                onChange: (v) => updateField('contratto_number', v),
              })}
              {renderInput({
                id: 'cnt-date',
                label: 'Data stipula',
                type: 'date',
                value: activeContratto.date,
                onChange: (v) => updateField('date', v),
              })}
              {renderInput({
                id: 'cnt-lib-rif',
                label: 'Rif. Libretto Impianto N°',
                value: activeContratto.source_libretto_number,
                placeholder: 'Es. 1',
                onChange: (v) => updateField('source_libretto_number', v),
              })}
            </div>

            <div className="chip-row" style={{ marginTop: 12, marginBottom: 12 }}>
              {QUALIFICHE_RESPONSABILE.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className={`chip ${
                    activeContratto.committente?.qualifica === q.id ? 'is-chip-selected' : ''
                  }`}
                  onClick={() => updateNested('committente', 'qualifica', q.id)}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="grid-3">
              <div className="field suggest-wrap">
                <label className="field-label" htmlFor="cnt-rs">
                  Ragione Sociale / Cliente (rubrica)
                </label>
                <input
                  id="cnt-rs"
                  className="input"
                  autoComplete="off"
                  value={activeContratto.committente?.ragione_sociale || ''}
                  placeholder="Es. ABITARE 2003 IMMOBILIARE S.R.L."
                  onChange={(e) => {
                    updateNested('committente', 'ragione_sociale', e.target.value);
                    setClientSuggestOpen(true);
                  }}
                  onFocus={() => setClientSuggestOpen(true)}
                  onBlur={() => window.setTimeout(() => setClientSuggestOpen(false), 130)}
                />
                {clientSuggestOpen && clientSuggestions.length > 0 ? (
                  <div className="suggest" role="listbox">
                    {clientSuggestions.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        className="suggest-item"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyClient(c)}
                      >
                        {clientLabel(c)}
                        {clientSubLabel(c) ? <small>{clientSubLabel(c)}</small> : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {renderInput({
                id: 'cnt-cog',
                label: 'Cognome (o Legale Rapp.)',
                value: activeContratto.committente?.cognome,
                onChange: (v) => updateNested('committente', 'cognome', v),
              })}
              {renderInput({
                id: 'cnt-nom',
                label: 'Nome',
                value: activeContratto.committente?.nome,
                onChange: (v) => updateNested('committente', 'nome', v),
              })}
              {renderInput({
                id: 'cnt-piva',
                label: 'P.IVA / Codice Fiscale',
                value:
                  activeContratto.committente?.p_iva || activeContratto.committente?.codice_fiscale,
                onChange: (v) => updateNested('committente', 'p_iva', v),
              })}
              {renderInput({
                id: 'cnt-tel',
                label: 'Telefono',
                value: activeContratto.committente?.telefono,
                inputMode: 'tel',
                onChange: (v) => updateNested('committente', 'telefono', v),
              })}
              {renderInput({
                id: 'cnt-email',
                label: 'Email / PEC',
                value: activeContratto.committente?.email,
                type: 'email',
                onChange: (v) => updateNested('committente', 'email', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'cnt-ub-via',
                label: 'Indirizzo impianto',
                value: activeContratto.ubicazione?.indirizzo,
                onChange: (v) => updateNested('ubicazione', 'indirizzo', v),
              })}
              {renderInput({
                id: 'cnt-ub-civ',
                label: 'Civico / Interno',
                value: activeContratto.ubicazione?.civico,
                placeholder: 'Es. 12 o s.n.c.',
                onChange: (v) => updateNested('ubicazione', 'civico', v),
              })}
              {renderInput({
                id: 'cnt-ub-com',
                label: 'Comune impianto',
                value: activeContratto.ubicazione?.comune,
                onChange: (v) => updateNested('ubicazione', 'comune', v),
              })}
            </div>

            {/* SEZIONE ESPANDIBILE 1: ALTRE INFO ANAGRAFICHE, CATASTO E ACCESSO */}
            <CollapsibleExtra
              title="Altre informazioni (Catasto, POD/PDR, Referente in loco, Accesso)"
              summary={
                [
                  activeContratto.codice_catasto ? `Catasto ${activeContratto.codice_catasto}` : '',
                  activeContratto.referente_loco ? `Ref. ${activeContratto.referente_loco}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Opzionale'
              }
              isOpen={openExtras.anagrafica}
              onToggle={() => toggleExtra('anagrafica')}
            >
              <div className="grid-3">
                {renderInput({
                  id: 'cnt-catasto',
                  label: 'Codice Catasto Impianto (Lazio)',
                  value: activeContratto.codice_catasto,
                  onChange: (v) => updateField('codice_catasto', v),
                })}
                {renderInput({
                  id: 'cnt-scala',
                  label: 'Scala',
                  value: activeContratto.ubicazione?.scala,
                  onChange: (v) => updateNested('ubicazione', 'scala', v),
                })}
                {renderInput({
                  id: 'cnt-int',
                  label: 'Interno',
                  value: activeContratto.ubicazione?.interno,
                  onChange: (v) => updateNested('ubicazione', 'interno', v),
                })}
                {renderInput({
                  id: 'cnt-fg',
                  label: 'Foglio',
                  value: activeContratto.ubicazione?.foglio,
                  onChange: (v) => updateNested('ubicazione', 'foglio', v),
                })}
                {renderInput({
                  id: 'cnt-part',
                  label: 'Particella',
                  value: activeContratto.ubicazione?.particella,
                  onChange: (v) => updateNested('ubicazione', 'particella', v),
                })}
                {renderInput({
                  id: 'cnt-sub',
                  label: 'Subalterno',
                  value: activeContratto.ubicazione?.subalterno,
                  onChange: (v) => updateNested('ubicazione', 'subalterno', v),
                })}
                {renderInput({
                  id: 'cnt-pod',
                  label: 'Codice POD',
                  value: activeContratto.ubicazione?.pod,
                  onChange: (v) => updateNested('ubicazione', 'pod', v),
                })}
                {renderInput({
                  id: 'cnt-pdr',
                  label: 'Codice PDR',
                  value: activeContratto.ubicazione?.pdr,
                  onChange: (v) => updateNested('ubicazione', 'pdr', v),
                })}
                {renderInput({
                  id: 'cnt-sede',
                  label: 'Indirizzo sede Committente',
                  value: activeContratto.committente?.indirizzo,
                  onChange: (v) => updateNested('committente', 'indirizzo', v),
                })}
                {renderInput({
                  id: 'cnt-ref-loco',
                  label: 'Referente in loco (es. portiere / inquilino)',
                  value: activeContratto.referente_loco,
                  onChange: (v) => updateField('referente_loco', v),
                })}
                {renderInput({
                  id: 'cnt-tel-loco',
                  label: 'Telefono referente in loco',
                  value: activeContratto.telefono_loco,
                  inputMode: 'tel',
                  onChange: (v) => updateField('telefono_loco', v),
                })}
                {renderInput({
                  id: 'cnt-note-acc',
                  label: 'Note di accesso (orari, chiavi, scala)',
                  value: activeContratto.note_accesso,
                  onChange: (v) => updateField('note_accesso', v),
                })}
              </div>
            </CollapsibleExtra>
          </div>

          {/* APPARECCHI COPERTI */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Oggetto del Contratto</div>
                <h2 className="panel-title">
                  Apparecchi Coperti ({(activeContratto.apparecchi || []).length})
                </h2>
                <p className="panel-sub">
                  Importati automaticamente dal Libretto. Puoi rimuovere o aggiungere apparecchi
                  prima di stampare.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  updateField('apparecchi', [
                    ...(activeContratto.apparecchi || []),
                    createEmptyApparecchioContratto({
                      sigla: `APP ${(activeContratto.apparecchi || []).length + 1}`,
                    }),
                  ])
                }
              >
                + Aggiungi Apparecchio
              </button>
            </div>

            {(activeContratto.apparecchi || []).length === 0 ? (
              <div className="cal-day-empty">
                Nessun apparecchio inserito. Genera il contratto da un Libretto o aggiungili
                manualmente.
              </div>
            ) : (
              <div className="stack-sm">
                {activeContratto.apparecchi.map((app) => (
                  <div key={app.id} className="section-card">
                    <div className="row-between" style={{ marginBottom: 8 }}>
                      <span className="step-num">{app.sigla || 'APP'}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-danger"
                        onClick={() => removeApparecchio(app.id)}
                      >
                        Rimuovi
                      </button>
                    </div>
                    <div className="grid-3">
                      {renderInput({
                        id: `app-cat-${app.id}`,
                        label: 'Tipologia / Descrizione',
                        value: app.categoria,
                        onChange: (v) => updateApparecchio(app.id, 'categoria', v),
                      })}
                      {renderInput({
                        id: `app-loc-${app.id}`,
                        label: 'Locale / Posizione',
                        value: app.ubicazione_locale,
                        onChange: (v) => updateApparecchio(app.id, 'ubicazione_locale', v),
                      })}
                      {renderInput({
                        id: `app-fab-${app.id}`,
                        label: 'Marca',
                        value: app.fabbricante,
                        onChange: (v) => updateApparecchio(app.id, 'fabbricante', v),
                      })}
                      {renderInput({
                        id: `app-mod-${app.id}`,
                        label: 'Modello',
                        value: app.modello,
                        onChange: (v) => updateApparecchio(app.id, 'modello', v),
                      })}
                      {renderInput({
                        id: `app-mat-${app.id}`,
                        label: 'Matricola',
                        value: app.matricola,
                        onChange: (v) => updateApparecchio(app.id, 'matricola', v),
                      })}
                      {renderInput({
                        id: `app-pot-${app.id}`,
                        label: 'Potenza / Capacità',
                        value: app.potenza_kw,
                        onChange: (v) => updateApparecchio(app.id, 'potenza_kw', v),
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 2: PIANO, CANONE & CLAUSOLE ==================== */}
      {activeTab === 'piano' ? (
        <div className="stack-md">
          {/* PIANO & OPERAZIONI */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Art. 2 · Programma di Manutenzione</div>
                <h2 className="panel-title">Tipologia, Cadenza e Operazioni Incluse</h2>
              </div>
            </div>

            <div className="field" style={{ marginBottom: 12 }}>
              <span className="field-label">Formula contrattuale</span>
              <div className="chip-row" style={{ marginTop: 4 }}>
                {TIPOLOGIE_CONTRATTO.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`chip ${
                      activeContratto.tipologia_contratto === t.id ? 'is-chip-selected' : ''
                    }`}
                    onClick={() => updateField('tipologia_contratto', t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="cnt-per">
                  Periodicità visite ordinarie
                </label>
                <select
                  id="cnt-per"
                  className="select"
                  value={activeContratto.periodicita || 'annuale'}
                  onChange={(e) => updateField('periodicita', e.target.value)}
                >
                  {PERIODICITA_VISITE.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              {renderInput({
                id: 'cnt-periodo',
                label: 'Periodo indicativo visite',
                value: activeContratto.periodo_visite,
                onChange: (v) => updateField('periodo_visite', v),
              })}
            </div>

            <div style={{ marginTop: 14 }}>
              <span className="field-label">Operazioni comprese nel canone</span>
              <div className="stack-sm" style={{ gap: 6, marginTop: 6 }}>
                {OPERAZIONI_INCLUSE_PRESET.map((op) => (
                  <label key={op.id} className="check">
                    <input
                      type="checkbox"
                      checked={(activeContratto.operazioni_incluse || []).includes(op.id)}
                      onChange={() => toggleOperazione(op.id)}
                    />
                    <span>{op.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="chip-row" style={{ marginTop: 14 }}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeContratto.normativa?.include_rcee_tipo2)}
                  onChange={(e) => updateNested('normativa', 'include_rcee_tipo2', e.target.checked)}
                />
                Include RCEE Tipo 2 (PdC / Clima &gt; 12 kW)
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeContratto.normativa?.include_rcee_tipo1)}
                  onChange={(e) => updateNested('normativa', 'include_rcee_tipo1', e.target.checked)}
                />
                Include RCEE Tipo 1 (Caldaie)
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeContratto.normativa?.obbligo_controllo_perdite_5t)}
                  onChange={(e) =>
                    updateNested('normativa', 'obbligo_controllo_perdite_5t', e.target.checked)
                  }
                />
                Verifica perdite F-Gas (≥ 5 tCO₂eq)
              </label>
            </div>

            {/* SEZIONE ESPANDIBILE 2: ESCLUSIONI, SLA & TARIFFE EXTRA */}
            <CollapsibleExtra
              title="Altre informazioni tecniche (Operazioni extra, Esclusioni, SLA guasti, Tariffe)"
              summary={`SLA ${activeContratto.sla_ore_intervento || '48h'} · Sconto ricambi ${
                activeContratto.sconto_ricambi_pct || '0'
              }%`}
              isOpen={openExtras.sla}
              onToggle={() => toggleExtra('sla')}
            >
              <div className="grid-2" style={{ marginBottom: 12 }}>
                <div className="field">
                  <label className="field-label" htmlFor="cnt-op-extra">
                    Ulteriori operazioni incluse (una per riga)
                  </label>
                  <textarea
                    id="cnt-op-extra"
                    className="textarea"
                    rows={3}
                    value={activeContratto.operazioni_extra || ''}
                    placeholder="Es. Controllo pressione vaso di espansione e filtro defangatore"
                    onChange={(e) => updateField('operazioni_extra', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="cnt-excl">
                    Esclusioni dal canone (una per riga)
                  </label>
                  <textarea
                    id="cnt-excl"
                    className="textarea"
                    rows={3}
                    value={activeContratto.esclusioni || ''}
                    onChange={(e) => updateField('esclusioni', e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-3">
                {renderInput({
                  id: 'cnt-sla',
                  label: 'Tempi intervento su guasto (SLA)',
                  value: activeContratto.sla_ore_intervento,
                  onChange: (v) => updateField('sla_ore_intervento', v),
                })}
                {renderInput({
                  id: 'cnt-dir-chiam',
                  label: 'Diritto di chiamata fuori canone',
                  value: activeContratto.diritto_chiamata_extra,
                  onChange: (v) => updateField('diritto_chiamata_extra', v),
                })}
                {renderInput({
                  id: 'cnt-tar-ora',
                  label: 'Tariffa oraria extra abbonati',
                  value: activeContratto.tariffa_oraria_extra,
                  onChange: (v) => updateField('tariffa_oraria_extra', v),
                })}
                {renderInput({
                  id: 'cnt-sconto',
                  label: 'Sconto ricambi abbonati (%)',
                  value: activeContratto.sconto_ricambi_pct,
                  inputMode: 'numeric',
                  onChange: (v) => updateField('sconto_ricambi_pct', v),
                })}
                <div className="field">
                  <label className="field-label" htmlFor="cnt-bollini">
                    Oneri / Bollini catasto regionale
                  </label>
                  <select
                    id="cnt-bollini"
                    className="select"
                    value={activeContratto.normativa?.oneri_bollini || 'esclusi'}
                    onChange={(e) => updateNested('normativa', 'oneri_bollini', e.target.value)}
                  >
                    <option value="esclusi">Esclusi dal canone (a carico Committente)</option>
                    <option value="inclusi">Inclusi nel canone annuo</option>
                  </select>
                </div>
              </div>
            </CollapsibleExtra>
          </div>

          {/* CANONE, DURATA & CLAUSOLE LEGALI */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Artt. 4–6 · Economico e Durata</div>
                <h2 className="panel-title">
                  Canone Annuo {canoneNum > 0 ? `(€ ${formatCurrency(canoneNum)})` : ''} e Durata
                </h2>
              </div>
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'cnt-canone',
                label: 'Canone annuo (€)',
                value: activeContratto.canone_annuo,
                inputMode: 'decimal',
                placeholder: 'Es. 350,00 (vuoto = ____)',
                onChange: (v) => updateField('canone_annuo', v),
              })}
              <div className="field">
                <label className="field-label" htmlFor="cnt-iva">
                  Regime IVA
                </label>
                <select
                  id="cnt-iva"
                  className="select"
                  value={activeContratto.regime_iva || REGIMI_IVA_CONTRATTO[0]}
                  onChange={(e) => updateField('regime_iva', e.target.value)}
                >
                  {REGIMI_IVA_CONTRATTO.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="cnt-pag">
                  Modalità di pagamento
                </label>
                <select
                  id="cnt-pag"
                  className="select"
                  value={activeContratto.modalita_pagamento || MODALITA_PAGAMENTO_CONTRATTO[0]}
                  onChange={(e) => updateField('modalita_pagamento', e.target.value)}
                >
                  {MODALITA_PAGAMENTO_CONTRATTO.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'cnt-start',
                label: 'Data decorrenza',
                type: 'date',
                value: activeContratto.data_inizio,
                onChange: (v) =>
                  onChangeContratto({
                    ...activeContratto,
                    data_inizio: v,
                    data_scadenza: addYearsIso(v, activeContratto.durata_anni || 1),
                  }),
              })}
              {renderInput({
                id: 'cnt-end',
                label: 'Data scadenza',
                type: 'date',
                value: activeContratto.data_scadenza,
                onChange: (v) => updateField('data_scadenza', v),
              })}
              {renderInput({
                id: 'cnt-next',
                label: 'Prossima visita programmata',
                type: 'date',
                value: activeContratto.prossimo_controllo,
                onChange: (v) => updateField('prossimo_controllo', v),
              })}
            </div>

            {/* SEZIONE ESPANDIBILE 3: CLAUSOLE LEGALI AVANZATE */}
            <CollapsibleExtra
              title="Altre clausole (Durata, Rinnovo, Disdetta, IBAN, Foro, Art. 1341 c.c.)"
              summary={`${activeContratto.rinnovo_tacito ? 'Rinnovo tacito' : 'Senza rinnovo'} · Foro ${
                activeContratto.foro_competente || 'Tivoli'
              }`}
              isOpen={openExtras.clausole}
              onToggle={() => toggleExtra('clausole')}
            >
              <div className="grid-3">
                {renderInput({
                  id: 'cnt-durata',
                  label: 'Durata (anni)',
                  value: activeContratto.durata_anni,
                  inputMode: 'numeric',
                  onChange: (v) =>
                    onChangeContratto({
                      ...activeContratto,
                      durata_anni: v,
                      data_scadenza: addYearsIso(activeContratto.data_inizio, v || 1),
                    }),
                })}
                {renderInput({
                  id: 'cnt-disdetta',
                  label: 'Preavviso disdetta (giorni)',
                  value: activeContratto.giorni_disdetta,
                  inputMode: 'numeric',
                  onChange: (v) => updateField('giorni_disdetta', v),
                })}
                {renderInput({
                  id: 'cnt-foro',
                  label: 'Foro competente',
                  value: activeContratto.foro_competente,
                  onChange: (v) => updateField('foro_competente', v),
                })}
              </div>

              <div className="grid-2" style={{ marginTop: 12 }}>
                {renderInput({
                  id: 'cnt-iban',
                  label: 'IBAN aziendale (opzionale)',
                  value: activeContratto.iban_pagamento,
                  placeholder: 'IT...',
                  onChange: (v) => updateField('iban_pagamento', v),
                })}
                <div className="field">
                  <label className="field-label" htmlFor="cnt-note-part">
                    Note e accordi particolari
                  </label>
                  <input
                    id="cnt-note-part"
                    className="input"
                    value={activeContratto.note_particolari || ''}
                    onChange={(e) => updateField('note_particolari', e.target.value)}
                  />
                </div>
              </div>

              <div className="chip-row" style={{ marginTop: 12 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeContratto.rinnovo_tacito)}
                    onChange={(e) => updateField('rinnovo_tacito', e.target.checked)}
                  />
                  Rinnovo tacito annuale salvo disdetta
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeContratto.include_clausola_1341)}
                    onChange={(e) => updateField('include_clausola_1341', e.target.checked)}
                  />
                  Includi doppia firma specifica (artt. 1341–1342 c.c.)
                </label>
              </div>
            </CollapsibleExtra>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 3: ANTEPRIMA & STAMPA ==================== */}
      {activeTab === 'preview' ? (
        <div className="doc-frame">
          <ContrattoPrintPreview contratto={activeContratto} issuer={issuer} />
        </div>
      ) : null}
    </div>
  );
}