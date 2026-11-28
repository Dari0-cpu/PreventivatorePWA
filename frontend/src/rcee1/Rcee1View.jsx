// frontend/src/rcee1/Rcee1View.jsx
import React, { useMemo, useState } from 'react';
import {
  CHECKLIST_T1_SEZ_F,
  COMBUSTIBILI_T1,
  CONTROLLI_T1_SEZ_B,
  CONTROLLI_T1_SEZ_D,
  QUALIFICHE_RESPONSABILE,
  TIPOLOGIE_GENERATORE_T1,
  TRATTAMENTI_ACQUA_T1,
  clearRcee1FieldMeasurements,
  createEmptyRcee1GruppoTermico,
  getLastRcee1SyncError,
} from './rcee1Model';
import { Rcee1PrintPreview } from './Rcee1PrintPreview';
import { clientLabel, clientSubLabel } from '../quote/quoteModel';
import { formatDate } from '../lib/format';

const TABS = [
  { id: 'sez_ac', label: '1. Sez. A–C (Impianto)' },
  { id: 'sez_d', label: '2. Sez. D (Controlli)' },
  { id: 'sez_ef', label: '3. Sez. E–F (Fumi & Esito)' },
  { id: 'preview', label: '4. Anteprima & Stampa' },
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

function TriSelector({ value, onChange, includeNc = true }) {
  const options = includeNc
    ? [
        { id: '', label: '____ (in loco)' },
        { id: 'si', label: 'Sì' },
        { id: 'no', label: 'No' },
        { id: 'nc', label: 'NC' },
      ]
    : [
        { id: '', label: '____ (in loco)' },
        { id: 'si', label: 'Sì' },
        { id: 'no', label: 'No' },
      ];

  return (
    <div className="chip-row" style={{ gap: 4 }}>
      {options.map((opt) => (
        <button
          key={opt.id || 'blank'}
          type="button"
          className={`chip ${value === opt.id ? 'is-chip-selected' : ''}`}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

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

export function Rcee1View({
  rcee1s,
  activeRcee1,
  onChangeRcee1,
  onSelectRcee1,
  onNewRcee1,
  onSaveRcee1,
  onDeleteRcee1,
  onPrintRcee1,
  clients,
  issuer,
}) {
  const [activeTab, setActiveTab] = useState('sez_ac');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [clientSuggestOpen, setClientSuggestOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  const [openExtras, setOpenExtras] = useState({
    catasto: false,
    bollino: false,
  });
  const [expandedGt, setExpandedGt] = useState({});

  const toggleExtra = (key) => {
    setOpenExtras((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleGtExtra = (id) => {
    setExpandedGt((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredRcee1s = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rcee1s;
    return rcee1s.filter((r) =>
      [
        r.rcee_number,
        r.codice_catasto,
        r.responsabile?.ragione_sociale,
        r.responsabile?.cognome,
        r.ubicazione?.indirizzo,
        r.ubicazione?.comune,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [rcee1s, search]);

  const clientSuggestions = useMemo(() => {
    const q = (activeRcee1.responsabile?.ragione_sociale || '').trim().toLowerCase();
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
  }, [activeRcee1.responsabile?.ragione_sociale, clients]);

  const updateField = (field, value) => {
    onChangeRcee1({ ...activeRcee1, [field]: value });
  };

  const updateNested = (section, field, value) => {
    onChangeRcee1({
      ...activeRcee1,
      [section]: { ...(activeRcee1[section] || {}), [field]: value },
    });
  };

  const updateGruppo = (id, field, value) => {
    updateField(
      'gruppi_termici',
      (activeRcee1.gruppi_termici || []).map((g) => (g.id === id ? { ...g, [field]: value } : g)),
    );
  };

  const removeGruppo = (id) => {
    const next = (activeRcee1.gruppi_termici || []).filter((g) => g.id !== id);
    updateField('gruppi_termici', next.length > 0 ? next : [createEmptyRcee1GruppoTermico(1)]);
  };

  const applyClient = (clientData) => {
    const rawName = String(clientData.name || '').trim();
    const isCompany =
      Boolean(clientData.vat || clientData.p_iva) ||
      /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|immobiliare|condominio|soc\.|studio|impresa|ditta)\b/i.test(
        rawName,
      );
    const parts = rawName.split(/\s+/).filter(Boolean);

    onChangeRcee1({
      ...activeRcee1,
      responsabile: {
        ...(activeRcee1.responsabile || {}),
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
        ...(activeRcee1.ubicazione || {}),
        indirizzo: activeRcee1.ubicazione?.indirizzo || clientData.address || '',
        cap: activeRcee1.ubicazione?.cap || clientData.cap || '',
        comune: activeRcee1.ubicazione?.comune || clientData.city || '',
        provincia: activeRcee1.ubicazione?.provincia || clientData.province || 'RM',
      },
    });
    setClientSuggestOpen(false);
  };

  const handleSave = async () => {
    setSaveNotice('Salvataggio…');
    await onSaveRcee1(activeRcee1);
    const syncErr = getLastRcee1SyncError();
    setSaveNotice(syncErr ? 'Salvato in locale' : 'RCEE Tipo 1 salvato');
    window.setTimeout(() => setSaveNotice(''), 3000);
  };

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
              Archivio RCEE Tipo 1 ({rcee1s.length})
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onNewRcee1}>
              + Nuovo RCEE Tipo 1
            </button>
            {saveNotice ? <span className="status-pill">{saveNotice}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave}>
              Salva RCEE 1
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await onSaveRcee1(activeRcee1);
                onPrintRcee1();
              }}
            >
              Stampa / PDF RCEE 1
            </button>
          </div>
        </div>

        {/* DRAWER ARCHIVIO */}
        {showArchiveDrawer ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca RCEE Tipo 1 per numero, catasto, cliente o comune…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredRcee1s.length === 0 ? (
              <div className="small muted">Nessun RCEE Tipo 1 salvato in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredRcee1s.map((item) => (
                  <div
                    key={item.id}
                    className={`dico-archive-item ${
                      item.id === activeRcee1.id ? 'is-selected' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="dico-archive-open"
                      onClick={() => {
                        onSelectRcee1(item);
                        setShowArchiveDrawer(false);
                      }}
                    >
                      <strong>RCEE Tipo 1 N° {item.rcee_number || '—'}</strong>
                      <span>
                        {item.responsabile?.ragione_sociale ||
                          [item.responsabile?.cognome, item.responsabile?.nome]
                            .filter(Boolean)
                            .join(' ') ||
                          'Senza nome'}
                      </span>
                      <small className="muted">
                        {item.data_controllo
                          ? formatDate(item.data_controllo)
                          : 'Da compilare in loco'}{' '}
                        · {item.ubicazione?.comune || item.ubicazione?.indirizzo || '—'}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="btn btn-icon btn-danger"
                      onClick={() => onDeleteRcee1(item.id)}
                      title="Elimina RCEE Tipo 1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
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
              {tab.id === 'sez_ef' ? (
                <span className="nav-badge">{(activeRcee1.gruppi_termici || []).length}</span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: SEZ. A, B, C ==================== */}
      {activeTab === 'sez_ac' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione A · Allegato II Tipo 1 (Lazio)</div>
                <h2 className="panel-title">Estremi Rapporto e Impianto Termico</h2>
                <p className="panel-sub">
                  Lascia vuoti i campi da rilevare sul posto: in stampa usciranno come spazi{' '}
                  <strong>________</strong> pronti per la penna.
                </p>
              </div>
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'rcee1-num',
                label: 'N° Rapporto RCEE Tipo 1',
                value: activeRcee1.rcee_number,
                onChange: (v) => updateField('rcee_number', v),
              })}
              {renderInput({
                id: 'rcee1-lib-num',
                label: 'Rif. Libretto Impianto N°',
                value: activeRcee1.source_libretto_number,
                onChange: (v) => updateField('source_libretto_number', v),
              })}
              {renderInput({
                id: 'rcee1-catasto',
                label: 'Codice Catasto Impianto (Lazio)',
                value: activeRcee1.codice_catasto,
                placeholder: '____ (in loco)',
                onChange: (v) => updateField('codice_catasto', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'rcee1-via',
                label: 'Indirizzo impianto',
                value: activeRcee1.ubicazione?.indirizzo,
                onChange: (v) => updateNested('ubicazione', 'indirizzo', v),
              })}
              {renderInput({
                id: 'rcee1-civ',
                label: 'Civico',
                value: activeRcee1.ubicazione?.civico,
                onChange: (v) => updateNested('ubicazione', 'civico', v),
              })}
              {renderInput({
                id: 'rcee1-comune',
                label: 'Comune',
                value: activeRcee1.ubicazione?.comune,
                onChange: (v) => updateNested('ubicazione', 'comune', v),
              })}
            </div>

            <div className="grid-2" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'rcee1-ptot',
                label: 'Potenza termica nom. tot. max (kW)',
                value: activeRcee1.potenza_termica_tot_kw,
                inputMode: 'decimal',
                placeholder: 'Es. 24',
                onChange: (v) => updateField('potenza_termica_tot_kw', v),
              })}
              {renderInput({
                id: 'rcee1-pdr',
                label: 'Codice PDR (Gas)',
                value: activeRcee1.ubicazione?.pdr,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('ubicazione', 'pdr', v),
              })}
            </div>

            <div style={{ marginTop: 14 }}>
              <span className="field-label">Tipo controllo</span>
              <div className="chip-row" style={{ marginTop: 6 }}>
                {[
                  { id: 'prima_messa_in_esercizio', label: '1ª messa in esercizio / sostituzione' },
                  { id: 'periodico', label: 'Controllo periodico' },
                  { id: 'straordinario', label: 'Straordinario' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`chip ${
                      activeRcee1.tipo_controllo === t.id ? 'is-chip-selected' : ''
                    }`}
                    onClick={() => updateField('tipo_controllo', t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <CollapsibleExtra
              title="Altre informazioni immobile (Scala, Interno, Catasto, CAP, POD)"
              summary={
                activeRcee1.ubicazione?.foglio
                  ? `Fg. ${activeRcee1.ubicazione.foglio}`
                  : 'Opzionale'
              }
              isOpen={openExtras.catasto}
              onToggle={() => toggleExtra('catasto')}
            >
              <div className="grid-3">
                {renderInput({
                  id: 'rcee1-scala',
                  label: 'Scala',
                  value: activeRcee1.ubicazione?.scala,
                  onChange: (v) => updateNested('ubicazione', 'scala', v),
                })}
                {renderInput({
                  id: 'rcee1-piano',
                  label: 'Piano',
                  value: activeRcee1.ubicazione?.piano,
                  onChange: (v) => updateNested('ubicazione', 'piano', v),
                })}
                {renderInput({
                  id: 'rcee1-int',
                  label: 'Interno',
                  value: activeRcee1.ubicazione?.interno,
                  onChange: (v) => updateNested('ubicazione', 'interno', v),
                })}
                {renderInput({
                  id: 'rcee1-fg',
                  label: 'Foglio',
                  value: activeRcee1.ubicazione?.foglio,
                  onChange: (v) => updateNested('ubicazione', 'foglio', v),
                })}
                {renderInput({
                  id: 'rcee1-part',
                  label: 'Particella',
                  value: activeRcee1.ubicazione?.particella,
                  onChange: (v) => updateNested('ubicazione', 'particella', v),
                })}
                {renderInput({
                  id: 'rcee1-sub',
                  label: 'Subalterno',
                  value: activeRcee1.ubicazione?.subalterno,
                  onChange: (v) => updateNested('ubicazione', 'subalterno', v),
                })}
                {renderInput({
                  id: 'rcee1-cap',
                  label: 'CAP',
                  value: activeRcee1.ubicazione?.cap,
                  inputMode: 'numeric',
                  onChange: (v) => updateNested('ubicazione', 'cap', v),
                })}
                {renderInput({
                  id: 'rcee1-prov',
                  label: 'Provincia',
                  value: activeRcee1.ubicazione?.provincia,
                  onChange: (v) => updateNested('ubicazione', 'provincia', v.toUpperCase()),
                })}
                {renderInput({
                  id: 'rcee1-pod',
                  label: 'Codice POD (opzionale)',
                  value: activeRcee1.ubicazione?.pod,
                  onChange: (v) => updateNested('ubicazione', 'pod', v),
                })}
              </div>
            </CollapsibleExtra>
          </div>

          {/* RESPONSABILE */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione A · Responsabile</div>
                <h2 className="panel-title">Responsabile dell’Impianto</h2>
              </div>
            </div>

            <div className="chip-row" style={{ marginBottom: 12 }}>
              {QUALIFICHE_RESPONSABILE.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className={`chip ${
                    activeRcee1.responsabile?.qualifica === q.id ? 'is-chip-selected' : ''
                  }`}
                  onClick={() => updateNested('responsabile', 'qualifica', q.id)}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="grid-3">
              <div className="field suggest-wrap">
                <label className="field-label" htmlFor="rcee1-resp-rs">
                  Ragione Sociale / Cliente (rubrica)
                </label>
                <input
                  id="rcee1-resp-rs"
                  className="input"
                  autoComplete="off"
                  value={activeRcee1.responsabile?.ragione_sociale || ''}
                  placeholder="Cerca in rubrica o scrivi…"
                  onChange={(e) => {
                    updateNested('responsabile', 'ragione_sociale', e.target.value);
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
                id: 'rcee1-resp-cog',
                label: 'Cognome (o Legale Rapp.)',
                value: activeRcee1.responsabile?.cognome,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('responsabile', 'cognome', v),
              })}
              {renderInput({
                id: 'rcee1-resp-nom',
                label: 'Nome',
                value: activeRcee1.responsabile?.nome,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('responsabile', 'nome', v),
              })}
              {renderInput({
                id: 'rcee1-resp-piva',
                label: 'P.IVA / Codice Fiscale',
                value: activeRcee1.responsabile?.p_iva || activeRcee1.responsabile?.codice_fiscale,
                onChange: (v) => updateNested('responsabile', 'p_iva', v),
              })}
              {renderInput({
                id: 'rcee1-resp-tel',
                label: 'Telefono',
                value: activeRcee1.responsabile?.telefono,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('responsabile', 'telefono', v),
              })}
              {renderInput({
                id: 'rcee1-resp-email',
                label: 'Email / PEC',
                value: activeRcee1.responsabile?.email,
                onChange: (v) => updateNested('responsabile', 'email', v),
              })}
            </div>
          </div>

          {/* SEZIONE B & C */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezioni B &amp; C</div>
                <h2 className="panel-title">Documentazione a corredo &amp; Trattamento acqua</h2>
              </div>
            </div>

            <div className="stack-sm">
              {CONTROLLI_T1_SEZ_B.map((item) => (
                <div
                  key={item.key}
                  className="row-between section-card"
                  style={{ padding: '10px 12px', gap: 10, flexWrap: 'wrap' }}
                >
                  <span>{item.label}</span>
                  <TriSelector
                    value={activeRcee1.doc_check?.[item.key] || ''}
                    onChange={(v) => updateNested('doc_check', item.key, v)}
                  />
                </div>
              ))}
            </div>

            <div className="grid-3" style={{ marginTop: 14 }}>
              {renderInput({
                id: 'rcee1-dur',
                label: 'Durezza totale acqua (°f)',
                value: activeRcee1.trattamento_acqua?.durezza_f,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('trattamento_acqua', 'durezza_f', v),
              })}
              <div className="field">
                <label className="field-label" htmlFor="rcee1-tr-risc">
                  Trattamento in riscaldamento
                </label>
                <input
                  id="rcee1-tr-risc"
                  className="input"
                  list="rcee1-trattamenti-list"
                  placeholder="____ (in loco)"
                  value={activeRcee1.trattamento_acqua?.trattamento_risc || ''}
                  onChange={(e) =>
                    updateNested('trattamento_acqua', 'trattamento_risc', e.target.value)
                  }
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rcee1-tr-acs">
                  Trattamento in ACS
                </label>
                <input
                  id="rcee1-tr-acs"
                  className="input"
                  list="rcee1-trattamenti-list"
                  placeholder="____ (in loco)"
                  value={activeRcee1.trattamento_acqua?.trattamento_acs || ''}
                  onChange={(e) =>
                    updateNested('trattamento_acqua', 'trattamento_acs', e.target.value)
                  }
                />
              </div>
              <datalist id="rcee1-trattamenti-list">
                {TRATTAMENTI_ACQUA_T1.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 2: SEZ. D (CONTROLLO IMPIANTO) ==================== */}
      {activeTab === 'sez_d' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">Sezione D · Verifica in campo</div>
              <h2 className="panel-title">Controllo dell’Impianto (Caldaie / Gruppi Termici)</h2>
              <p className="panel-sub">
                Lascia <strong>____ (in loco)</strong> su ciò che verificherai sul posto: in stampa
                le caselle Sì / No / NC usciranno vuote da barrare a penna.
              </p>
            </div>
          </div>

          <div className="stack-sm">
            {CONTROLLI_T1_SEZ_D.map((item) => (
              <div
                key={item.key}
                className="row-between section-card"
                style={{ padding: '10px 12px', gap: 10, flexWrap: 'wrap' }}
              >
                <span>{item.label}</span>
                <TriSelector
                  value={activeRcee1.controlli_impianto?.[item.key] || ''}
                  onChange={(v) => updateNested('controlli_impianto', item.key, v)}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 3: SEZ. E & F (ANALISI FUMI & ESITO) ==================== */}
      {activeTab === 'sez_ef' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione E · Analisi di Combustione sul Posto</div>
                <h2 className="panel-title">
                  Gruppi Termici / Caldaie ({(activeRcee1.gruppi_termici || []).length})
                </h2>
                <p className="panel-sub">
                  Ogni campo di misura lasciato vuoto stampa automaticamente{' '}
                  <strong>________</strong> con l’unità di misura (°C, %, ppm, Pa) più il riquadro
                  per lo scontrino dell’analizzatore.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onChangeRcee1(clearRcee1FieldMeasurements(activeRcee1))}
                >
                  Svuota misure (compila in loco)
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    updateField('gruppi_termici', [
                      ...(activeRcee1.gruppi_termici || []),
                      createEmptyRcee1GruppoTermico((activeRcee1.gruppi_termici || []).length + 1),
                    ])
                  }
                >
                  + Aggiungi GT
                </button>
              </div>
            </div>

            <div className="stack-md">
              {(activeRcee1.gruppi_termici || []).map((g, idx) => (
                <div key={g.id} className="section-card">
                  <div className="row-between" style={{ marginBottom: 10 }}>
                    <span className="step-num">
                      {g.sigla || `GT ${idx + 1}`} · {g.fabbricante || '—'} {g.modello || ''}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-danger"
                      onClick={() => removeGruppo(g.id)}
                    >
                      Rimuovi GT
                    </button>
                  </div>

                  {/* Dati di targa */}
                  <div className="grid-3">
                    {renderInput({
                      id: `rgt-fab-${g.id}`,
                      label: 'Fabbricante',
                      value: g.fabbricante,
                      onChange: (v) => updateGruppo(g.id, 'fabbricante', v),
                    })}
                    {renderInput({
                      id: `rgt-mod-${g.id}`,
                      label: 'Modello',
                      value: g.modello,
                      onChange: (v) => updateGruppo(g.id, 'modello', v),
                    })}
                    {renderInput({
                      id: `rgt-mat-${g.id}`,
                      label: 'Matricola',
                      value: g.matricola,
                      onChange: (v) => updateGruppo(g.id, 'matricola', v),
                    })}
                    <div className="field">
                      <label className="field-label" htmlFor={`rgt-tip-${g.id}`}>
                        Tipologia generatore
                      </label>
                      <select
                        id={`rgt-tip-${g.id}`}
                        className="select"
                        value={g.tipologia_generatore || TIPOLOGIE_GENERATORE_T1[0]}
                        onChange={(e) => updateGruppo(g.id, 'tipologia_generatore', e.target.value)}
                      >
                        {TIPOLOGIE_GENERATORE_T1.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor={`rgt-comb-${g.id}`}>
                        Combustibile
                      </label>
                      <select
                        id={`rgt-comb-${g.id}`}
                        className="select"
                        value={g.combustibile || COMBUSTIBILI_T1[0]}
                        onChange={(e) => updateGruppo(g.id, 'combustibile', e.target.value)}
                      >
                        {COMBUSTIBILI_T1.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    {renderInput({
                      id: `rgt-pu-${g.id}`,
                      label: 'Potenza termica utile (kW)',
                      value: g.potenza_termica_utile_kw,
                      inputMode: 'decimal',
                      onChange: (v) => updateGruppo(g.id, 'potenza_termica_utile_kw', v),
                    })}
                  </div>

                  {/* Misure fumi principali */}
                  <div
                    style={{
                      marginTop: 14,
                      paddingTop: 12,
                      borderTop: '1px dashed var(--border, #cbd5e1)',
                    }}
                  >
                    <div className="eyebrow" style={{ marginBottom: 8 }}>
                      Rilievi analizzatore fumi (lascia vuoto per stampare ________)
                    </div>

                    <div className="grid-3">
                      {renderInput({
                        id: `rgt-tf-${g.id}`,
                        label: 'Temp. fumi (°C)',
                        value: g.temp_fumi_c,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 'temp_fumi_c', v),
                      })}
                      {renderInput({
                        id: `rgt-ta-${g.id}`,
                        label: 'Temp. aria comburente (°C)',
                        value: g.temp_aria_comb_c,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 'temp_aria_comb_c', v),
                      })}
                      {renderInput({
                        id: `rgt-o2-${g.id}`,
                        label: 'O₂ (%)',
                        value: g.o2_pct,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 'o2_pct', v),
                      })}
                      {renderInput({
                        id: `rgt-co2-${g.id}`,
                        label: 'CO₂ (%)',
                        value: g.co2_pct,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 'co2_pct', v),
                      })}
                      {renderInput({
                        id: `rgt-co-${g.id}`,
                        label: 'CO fumi secchi (ppm)',
                        value: g.co_ppm,
                        placeholder: '____ (≤ 1000 ppm)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 'co_ppm', v),
                      })}
                      {renderInput({
                        id: `rgt-rmis-${g.id}`,
                        label: 'Rendimento misurato (%)',
                        value: g.rendimento_misurato_pct,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 'rendimento_misurato_pct', v),
                      })}
                    </div>

                    <div className="row-between" style={{ marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <span className="field-label">CO ≤ 1000 ppm</span>
                        <div style={{ marginTop: 4 }}>
                          <TriSelector
                            includeNc={false}
                            value={g.co_conforme}
                            onChange={(v) => updateGruppo(g.id, 'co_conforme', v)}
                          />
                        </div>
                      </div>
                      <div>
                        <span className="field-label">Rendimento ≥ minimo di legge</span>
                        <div style={{ marginTop: 4 }}>
                          <TriSelector
                            includeNc={false}
                            value={g.rendimento_conforme}
                            onChange={(v) => updateGruppo(g.id, 'rendimento_conforme', v)}
                          />
                        </div>
                      </div>
                    </div>

                    <CollapsibleExtra
                      title="Altri dati caldaia (Pot. focolare, Anno, Tiraggio, Portata, Bacharach)"
                      summary={`${g.evacuazione_fumi || 'Forzata'} · Rend. min. ${
                        g.rendimento_minimo_pct ? `${g.rendimento_minimo_pct}%` : '____'
                      }`}
                      isOpen={Boolean(expandedGt[g.id])}
                      onToggle={() => toggleGtExtra(g.id)}
                    >
                      <div className="grid-3">
                        {renderInput({
                          id: `rgt-pfoc-${g.id}`,
                          label: 'Potenza al focolare (kW)',
                          value: g.potenza_focolare_kw,
                          inputMode: 'decimal',
                          onChange: (v) => updateGruppo(g.id, 'potenza_focolare_kw', v),
                        })}
                        {renderInput({
                          id: `rgt-anno-${g.id}`,
                          label: 'Anno fabbricazione',
                          value: g.anno_fabbricazione,
                          inputMode: 'numeric',
                          onChange: (v) => updateGruppo(g.id, 'anno_fabbricazione', v),
                        })}
                        <div className="field">
                          <label className="field-label" htmlFor={`rgt-evac-${g.id}`}>
                            Evacuazione fumi
                          </label>
                          <select
                            id={`rgt-evac-${g.id}`}
                            className="select"
                            value={g.evacuazione_fumi || 'Forzata'}
                            onChange={(e) => updateGruppo(g.id, 'evacuazione_fumi', e.target.value)}
                          >
                            <option value="Forzata">Forzata</option>
                            <option value="Naturale">Naturale</option>
                          </select>
                        </div>
                        {renderInput({
                          id: `rgt-rmin-${g.id}`,
                          label: 'Rendimento minimo di legge (%)',
                          value: g.rendimento_minimo_pct,
                          placeholder: '____ (es. 90,0)',
                          inputMode: 'decimal',
                          onChange: (v) => updateGruppo(g.id, 'rendimento_minimo_pct', v),
                        })}
                        {renderInput({
                          id: `rgt-port-${g.id}`,
                          label: 'Portata combustibile (m³/h)',
                          value: g.portata_combustibile,
                          placeholder: '____ (in loco)',
                          inputMode: 'decimal',
                          onChange: (v) => updateGruppo(g.id, 'portata_combustibile', v),
                        })}
                        {renderInput({
                          id: `rgt-tir-${g.id}`,
                          label: 'Tiraggio (Pa, solo tipo B)',
                          value: g.tiraggio_pa,
                          placeholder: '____ (in loco)',
                          inputMode: 'decimal',
                          onChange: (v) => updateGruppo(g.id, 'tiraggio_pa', v),
                        })}
                        {renderInput({
                          id: `rgt-b1-${g.id}`,
                          label: 'Bacharach 1 (gasolio)',
                          value: g.bacharach_1,
                          onChange: (v) => updateGruppo(g.id, 'bacharach_1', v),
                        })}
                        {renderInput({
                          id: `rgt-b2-${g.id}`,
                          label: 'Bacharach 2 (gasolio)',
                          value: g.bacharach_2,
                          onChange: (v) => updateGruppo(g.id, 'bacharach_2', v),
                        })}
                        {renderInput({
                          id: `rgt-b3-${g.id}`,
                          label: 'Bacharach 3 (gasolio)',
                          value: g.bacharach_3,
                          onChange: (v) => updateGruppo(g.id, 'bacharach_3', v),
                        })}
                      </div>
                      <div style={{ marginTop: 10 }}>
                        <span className="field-label">Rispetto indice Bacharach</span>
                        <div style={{ marginTop: 4 }}>
                          <TriSelector
                            value={g.rispetto_bacharach}
                            onChange={(v) => updateGruppo(g.id, 'rispetto_bacharach', v)}
                          />
                        </div>
                      </div>
                    </CollapsibleExtra>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SEZIONE F */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione F · Conclusioni &amp; Firme</div>
                <h2 className="panel-title">Check-list, Esito e Tecnico</h2>
              </div>
            </div>

            <div className="stack-sm" style={{ marginBottom: 14 }}>
              {CHECKLIST_T1_SEZ_F.map((item) => (
                <label key={item.key} className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeRcee1.checklist?.[item.key])}
                    onChange={(e) => updateNested('checklist', item.key, e.target.checked)}
                  />
                  {item.label}
                </label>
              ))}
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'rcee1-data',
                label: 'Data controllo (vuota = ____)',
                type: 'date',
                value: activeRcee1.data_controllo,
                onChange: (v) => updateField('data_controllo', v),
              })}
              {renderInput({
                id: 'rcee1-ora-a',
                label: 'Ora arrivo (vuota = ____)',
                value: activeRcee1.ora_arrivo,
                placeholder: 'Es. 09:30',
                onChange: (v) => updateField('ora_arrivo', v),
              })}
              {renderInput({
                id: 'rcee1-ora-p',
                label: 'Ora partenza (vuota = ____)',
                value: activeRcee1.ora_partenza,
                placeholder: 'Es. 10:45',
                onChange: (v) => updateField('ora_partenza', v),
              })}
              {renderInput({
                id: 'rcee1-tec',
                label: 'Tecnico controllore',
                value: activeRcee1.tecnico_nome,
                onChange: (v) => updateField('tecnico_nome', v),
              })}
              {renderInput({
                id: 'rcee1-next',
                label: 'Prossimo controllo entro',
                type: 'date',
                value: activeRcee1.data_prossimo_controllo,
                onChange: (v) => updateField('data_prossimo_controllo', v),
              })}
            </div>

            <div style={{ marginTop: 14 }}>
              <span className="field-label">Esito: L’impianto può funzionare</span>
              <div style={{ marginTop: 6 }}>
                <TriSelector
                  includeNc={false}
                  value={activeRcee1.impianto_puo_funzionare}
                  onChange={(v) => updateField('impianto_puo_funzionare', v)}
                />
              </div>
            </div>

            <div className="grid-3" style={{ marginTop: 14 }}>
              <div className="field">
                <label className="field-label" htmlFor="rcee1-oss">
                  Osservazioni (vuoto = righe a penna)
                </label>
                <textarea
                  id="rcee1-oss"
                  className="textarea"
                  rows={2}
                  value={activeRcee1.osservazioni || ''}
                  onChange={(e) => updateField('osservazioni', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rcee1-racc">
                  Raccomandazioni (vuoto = righe a penna)
                </label>
                <textarea
                  id="rcee1-racc"
                  className="textarea"
                  rows={2}
                  value={activeRcee1.raccomandazioni || ''}
                  onChange={(e) => updateField('raccomandazioni', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rcee1-presc">
                  Prescrizioni (vuoto = righe a penna)
                </label>
                <textarea
                  id="rcee1-presc"
                  className="textarea"
                  rows={2}
                  value={activeRcee1.prescrizioni || ''}
                  onChange={(e) => updateField('prescrizioni', e.target.value)}
                />
              </div>
            </div>

            <CollapsibleExtra
              title="Altre informazioni (Analizzatore fumi, Taratura, Bollino Regionale Lazio)"
              summary={
                [
                  activeRcee1.strumento_analizzatore || '',
                  activeRcee1.codice_bollino ? `Bollino ${activeRcee1.codice_bollino}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Opzionale'
              }
              isOpen={openExtras.bollino}
              onToggle={() => toggleExtra('bollino')}
            >
              <div className="grid-2">
                {renderInput({
                  id: 'rcee1-strum',
                  label: 'Analizzatore di combustione (Marca / Modello / S/N)',
                  value: activeRcee1.strumento_analizzatore,
                  placeholder: 'Es. Testo 300 S/N ...',
                  onChange: (v) => updateField('strumento_analizzatore', v),
                })}
                {renderInput({
                  id: 'rcee1-tar',
                  label: 'Scadenza taratura analizzatore',
                  type: 'date',
                  value: activeRcee1.scadenza_taratura,
                  onChange: (v) => updateField('scadenza_taratura', v),
                })}
                {renderInput({
                  id: 'rcee1-boll',
                  label: 'Codice Bollino / Trasmissione Catasto Lazio',
                  value: activeRcee1.codice_bollino,
                  placeholder: '____ (in loco)',
                  onChange: (v) => updateField('codice_bollino', v),
                })}
                {renderInput({
                  id: 'rcee1-imp-boll',
                  label: 'Importo bollino (€, opzionale)',
                  value: activeRcee1.importo_bollino,
                  inputMode: 'decimal',
                  onChange: (v) => updateField('importo_bollino', v),
                })}
              </div>
              <div style={{ marginTop: 10 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeRcee1.trasmesso_catasto)}
                    onChange={(e) => updateField('trasmesso_catasto', e.target.checked)}
                  />
                  Rapporto già trasmesso al Catasto Impianti Termici Regione Lazio
                </label>
              </div>
            </CollapsibleExtra>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 4: ANTEPRIMA & STAMPA ==================== */}
      {activeTab === 'preview' ? (
        <div className="doc-frame">
          <Rcee1PrintPreview rcee1={activeRcee1} issuer={issuer} />
        </div>
      ) : null}
    </div>
  );
}