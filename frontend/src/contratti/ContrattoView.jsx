// frontend/src/contratti/ContrattoView.jsx
import React, { useMemo, useState } from 'react';
import {
  CADENZE_FATTURAZIONE,
  DEFAULT_ESCLUSIONI_CLIMA,
  DEFAULT_ESCLUSIONI_IDRICO,
  MODALITA_PAGAMENTO_CONTRATTO,
  OPERAZIONI_INCLUSE_PRESET,
  PERIODICITA_VISITE,
  PROFILI_CONTRATTO,
  QUALIFICHE_RESPONSABILE,
  REGIMI_IVA_CONTRATTO,
  TIPOLOGIE_CONTRATTO,
  addYearsMinusOneDayIso,
  applyProfiloContratto,
  computeContrattoAnnualFee,
  computeVoceServizioTotals,
  createEmptyApparecchioContratto,
  createEmptyVoceServizio,
  getLastContrattoSyncError,
  normalizeContratto,
} from './contrattoModel';
import { ContrattoPrintPreview } from './ContrattoPrintPreview';
import { clientLabel, clientSubLabel } from '../quote/quoteModel';
import { formatCurrency, formatDate } from '../lib/format';

const TABS = [
  { id: 'parti', label: '1. Copertina, Parti & Impianti' },
  { id: 'piano', label: '2. Servizi, Economico & Clausole' },
  { id: 'preview', label: '3. Anteprima & Stampa' },
];

const OP_GROUPS = [
  { id: 'clima', label: 'Climatizzazione & Pompe di calore' },
  { id: 'caldaia', label: 'Caldaie & Acqua Calda Sanitaria' },
  { id: 'idrico', label: 'Impianti Idrici, Pompe & Irrigazione' },
  { id: 'normativa', label: 'Adempimenti Libretto & RCEE' },
];

const CLAUSOLE_TOGGLES = [
  { key: 'requisiti_dm37', label: 'Art. Requisiti D.M. 37/08 & CCIAA' },
  { key: 'rct_personale', label: 'Art. Polizza RCT & Regolarità Personale' },
  { key: 'scheda_intervento', label: 'Rilascio Scheda Intervento a fine visita' },
  { key: 'assistenza_extra', label: 'Art. Interventi di Assistenza Extra-Contratto' },
  { key: 'mancato_accesso', label: 'Art. Spostamenti & Addebito Mancato Accesso' },
  { key: 'risolutiva_espressa', label: 'Clausola Risolutiva Espressa (art. 1456 c.c.)' },
  { key: 'adeguamento_tariffe', label: 'Adeguamento Tariffe al Rinnovo Annuale' },
  { key: 'tariffe_extra', label: 'Art. Tariffe Extra & Diritto di Chiamata' },
  { key: 'smaltimento_rifiuti', label: 'Art. Smaltimento Rifiuti (D.Lgs. 152/2006)' },
  { key: 'riferimenti_libretto', label: 'Mostra Cod. Catasto Lazio & Rif. Libretto' },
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
  activeContratto: rawActiveContratto,
  onChangeContratto,
  onSelectContratto,
  onNewContratto,
  onSaveContratto,
  onDeleteContratto,
  onPrintContratto,
  onScheduleInCalendar,
  onCreateIntervento,
  clients,
  issuer,
}) {
  const activeContratto = useMemo(
    () => normalizeContratto(rawActiveContratto),
    [rawActiveContratto],
  );

  const [activeTab, setActiveTab] = useState('parti');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [clientSuggestOpen, setClientSuggestOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  const [openExtras, setOpenExtras] = useState({
    anagrafica: false,
    impresa: false,
    esclusioni: false,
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
        c.titolo_copertina,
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

  const updateVoceServizio = (id, field, value) => {
    updateField(
      'voci_servizio',
      (activeContratto.voci_servizio || []).map((v) =>
        v.id === id ? { ...v, [field]: value } : v,
      ),
    );
  };

  const removeVoceServizio = (id) => {
    updateField(
      'voci_servizio',
      (activeContratto.voci_servizio || []).filter((v) => v.id !== id),
    );
  };

  const toggleOperazione = (opId) => {
    const current = activeContratto.operazioni_incluse || [];
    const next = current.includes(opId)
      ? current.filter((id) => id !== opId)
      : [...current, opId];
    updateField('operazioni_incluse', next);
  };

  const appendEsclusionePreset = (text) => {
    const current = (activeContratto.esclusioni || '').trim();
    const next = current ? `${current}\n${text}` : text;
    updateField('esclusioni', next);
  };

  const applyClient = (clientData) => {
    const rawName = String(clientData.name || '').trim();
    const isCompany =
      Boolean(clientData.vat || clientData.p_iva) ||
      /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|onlus|associazione|immobiliare|condominio|soc\.|studio|impresa|ditta)\b/i.test(
        rawName,
      );
    const parts = rawName.split(/\s+/).filter(Boolean);

    onChangeContratto({
      ...activeContratto,
      committente: {
        ...activeContratto.committente,
        ragione_sociale: isCompany ? rawName : '',
        nome: !isCompany && parts.length >= 2 ? parts[0] : '',
        cognome: !isCompany ? (parts.length >= 2 ? parts.slice(1).join(' ') : rawName) : '',
        p_iva: clientData.vat || clientData.p_iva || '',
        codice_fiscale: clientData.cf || clientData.tax_id || '',
        indirizzo: clientData.address || '',
        cap: clientData.cap || '',
        comune: clientData.city || '',
        provincia: clientData.province || 'RM',
        telefono: clientData.phone || '',
        email: clientData.email || '',
      },
      ubicazione: {
        ...activeContratto.ubicazione,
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

  const canoneTotale = computeContrattoAnnualFee(activeContratto);
  const cl = activeContratto.clausole;
  const activeArticleCount =
    8 +
    [
      cl.requisiti_dm37,
      cl.rct_personale,
      cl.assistenza_extra,
      cl.mancato_accesso,
      cl.tariffe_extra,
      cl.smaltimento_rifiuti,
    ].filter(Boolean).length;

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
            <span className="status-pill">
              {activeArticleCount} articoli ·{' '}
              {activeContratto.include_copertina ? 'Copertina ON' : 'Senza copertina'}
            </span>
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

            {onCreateIntervento ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await onSaveContratto(activeContratto);
                  onCreateIntervento(activeContratto);
                }}
              >
                Nuova Scheda Intervento →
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
              placeholder="Cerca contratto per numero, cliente, titolo o indirizzo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredContratti.length === 0 ? (
              <div className="small muted">Nessun contratto salvato in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredContratti.map((item) => {
                  const fee = computeContrattoAnnualFee(item);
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
                          onSelectContratto(normalizeContratto(item));
                          setShowArchiveDrawer(false);
                        }}
                      >
                        <strong>Contratto N° {item.contratto_number || '—'}</strong>
                        <span>
                          {item.committente?.ragione_sociale ||
                            [item.committente?.nome, item.committente?.cognome]
                              .filter(Boolean)
                              .join(' ') ||
                            'Senza nome'}
                        </span>
                        <small className="muted">
                          {item.profilo === 'completo' ? 'Completo' : 'Standard'} ·{' '}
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

      {/* ==================== TAB 1: COPERTINA, PARTI & IMPIANTI ==================== */}
      {activeTab === 'parti' ? (
        <div className="stack-md">
          {/* PROFILO & COPERTINA */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Struttura Documento &amp; Copertina</div>
                <h2 className="panel-title">Profilo Contrattuale e Titolo</h2>
                <p className="panel-sub">
                  Scegli il profilo di partenza (puoi comunque attivare o disattivare ogni singolo
                  articolo).
                </p>
              </div>
            </div>

            <div className="cnt-profile-grid">
              {PROFILI_CONTRATTO.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`cnt-profile-card ${
                    activeContratto.profilo === p.id ? 'is-selected' : ''
                  }`}
                  onClick={() =>
                    onChangeContratto(applyProfiloContratto(activeContratto, p.id))
                  }
                >
                  <strong>{p.label}</strong>
                  <span>{p.desc}</span>
                </button>
              ))}
            </div>

            <div className="dico-options-box" style={{ marginTop: 14 }}>
              <div className="row-between" style={{ marginBottom: 10 }}>
                <label className="check" style={{ fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(activeContratto.include_copertina)}
                    onChange={(e) => updateField('include_copertina', e.target.checked)}
                  />
                  Includi Copertina dedicata (Pagina 1 del PDF)
                </label>
                <span className="small muted">
                  Il titolo qui sotto appare sia in copertina sia in testa al contratto
                </span>
              </div>

              <div className="grid-2">
                {renderInput({
                  id: 'cnt-title-cover',
                  label: 'Titolo principale del Contratto / Copertina',
                  value: activeContratto.titolo_copertina,
                  placeholder:
                    'Es. CONTRATTO DI MANUTENZIONE E PULIZIA PROGRAMMATA DEGLI IMPIANTI DI CLIMATIZZAZIONE...',
                  onChange: (v) => updateField('titolo_copertina', v),
                })}
                {renderInput({
                  id: 'cnt-sub-cover',
                  label: 'Sottotitolo copertina (opzionale)',
                  value: activeContratto.sottotitolo_copertina,
                  placeholder: 'Es. Impianti di climatizzazione, sollevamento idrico e irrigazione',
                  onChange: (v) => updateField('sottotitolo_copertina', v),
                })}
              </div>

              {activeContratto.include_copertina ? (
                <div style={{ marginTop: 10 }}>
                  {renderInput({
                    id: 'cnt-eyebrow-cover',
                    label: 'Occhiello sopra il titolo (in copertina)',
                    value: activeContratto.occhiello_copertina,
                    placeholder: 'Es. FASCICOLO CONTRATTUALE DI MANUTENZIONE IMPIANTI',
                    onChange: (v) => updateField('occhiello_copertina', v),
                  })}
                </div>
              ) : null}
            </div>
          </div>

          {/* DATI CONTRATTO & COMMITTENTE */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Art. 1 · Estremi, Parti &amp; Ubicazione</div>
                <h2 className="panel-title">Dati Contratto e Committente / Cliente</h2>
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
                label: 'Rif. Libretto Impianto N° (opzionale)',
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
                  Ragione Sociale / Ente / Cliente (rubrica)
                </label>
                <input
                  id="cnt-rs"
                  className="input"
                  autoComplete="off"
                  value={activeContratto.committente?.ragione_sociale || ''}
                  placeholder="Es. A.L.M. Associazione Laziale Motulesi onlus"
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
                id: 'cnt-nom',
                label: 'Nome (o Legale Rapp.)',
                value: activeContratto.committente?.nome,
                onChange: (v) => updateNested('committente', 'nome', v),
              })}
              {renderInput({
                id: 'cnt-cog',
                label: 'Cognome (o Legale Rapp.)',
                value: activeContratto.committente?.cognome,
                onChange: (v) => updateNested('committente', 'cognome', v),
              })}
              {renderInput({
                id: 'cnt-piva',
                label: 'Partita IVA',
                value: activeContratto.committente?.p_iva,
                onChange: (v) => updateNested('committente', 'p_iva', v),
              })}
              {renderInput({
                id: 'cnt-cf',
                label: 'Codice Fiscale',
                value: activeContratto.committente?.codice_fiscale,
                onChange: (v) => updateNested('committente', 'codice_fiscale', v),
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
                label: 'Email / PEC Cliente',
                value: activeContratto.committente?.email,
                type: 'email',
                onChange: (v) => updateNested('committente', 'email', v),
              })}
              {renderInput({
                id: 'cnt-sede',
                label: 'Indirizzo sede legale / residenza',
                value: activeContratto.committente?.indirizzo,
                onChange: (v) => updateNested('committente', 'indirizzo', v),
              })}
              {renderInput({
                id: 'cnt-sede-com',
                label: 'CAP e Comune sede',
                value: [activeContratto.committente?.cap, activeContratto.committente?.comune]
                  .filter(Boolean)
                  .join(' '),
                placeholder: 'Es. 00142 Roma',
                onChange: (v) => {
                  const m = v.trim().match(/^(\d{5})\s+(.*)$/);
                  if (m) {
                    onChangeContratto({
                      ...activeContratto,
                      committente: {
                        ...activeContratto.committente,
                        cap: m[1],
                        comune: m[2],
                      },
                    });
                  } else {
                    updateNested('committente', 'comune', v);
                  }
                },
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'cnt-ub-via',
                label: 'Indirizzo ubicazione impianto',
                value: activeContratto.ubicazione?.indirizzo,
                onChange: (v) => updateNested('ubicazione', 'indirizzo', v),
              })}
              {renderInput({
                id: 'cnt-ub-civ',
                label: 'Civico / Km',
                value: activeContratto.ubicazione?.civico,
                placeholder: 'Es. 12, s.n.c. o Km 0,400',
                onChange: (v) => updateNested('ubicazione', 'civico', v),
              })}
              {renderInput({
                id: 'cnt-ub-com',
                label: 'Comune impianto',
                value: activeContratto.ubicazione?.comune,
                onChange: (v) => updateNested('ubicazione', 'comune', v),
              })}
            </div>

            <div style={{ marginTop: 12 }}>
              <div className="field">
                <label className="field-label" htmlFor="cnt-ogg-sint">
                  Descrizione sintetica impianti in oggetto (Art. 1 — opzionale)
                </label>
                <textarea
                  id="cnt-ogg-sint"
                  className="textarea"
                  rows={2}
                  value={activeContratto.oggetto_sintetico || ''}
                  placeholder="Es. manutenzione e pulizia programmata di n. 20 condizionatori, impianti di sollevamento idrico (pompe sommerse pozzo artesiano e autoclave gemellare) e irrigazione automatica"
                  onChange={(e) => updateField('oggetto_sintetico', e.target.value)}
                />
              </div>
            </div>

            {/* EXTRA ANAGRAFICA B2B & CATASTO */}
            <CollapsibleExtra
              title="Altre informazioni Cliente, Catasto, Utenze & Accesso"
              summary={
                [
                  activeContratto.committente?.rea ? `REA ${activeContratto.committente.rea}` : '',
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
                  id: 'cnt-comm-rea',
                  label: 'N° REA Cliente (aziende/enti)',
                  value: activeContratto.committente?.rea,
                  placeholder: 'Es. 775599',
                  onChange: (v) => updateNested('committente', 'rea', v),
                })}
                {renderInput({
                  id: 'cnt-comm-ruolo',
                  label: 'Carica Legale Rappresentante',
                  value: activeContratto.committente?.legale_rapp_ruolo,
                  placeholder: 'Es. Legale Rappresentante / Presidente',
                  onChange: (v) => updateNested('committente', 'legale_rapp_ruolo', v),
                })}
                {renderInput({
                  id: 'cnt-comm-nasc',
                  label: 'Dati nascita Legale Rapp.',
                  value: activeContratto.committente?.legale_rapp_nascita,
                  placeholder: 'Es. nato a Roma il 08/12/1961',
                  onChange: (v) => updateNested('committente', 'legale_rapp_nascita', v),
                })}
                {renderInput({
                  id: 'cnt-ub-cap',
                  label: 'CAP impianto',
                  value: activeContratto.ubicazione?.cap,
                  onChange: (v) => updateNested('ubicazione', 'cap', v),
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
                  id: 'cnt-catasto',
                  label: 'Codice Catasto Impianto (Lazio)',
                  value: activeContratto.codice_catasto,
                  onChange: (v) => updateField('codice_catasto', v),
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
                  id: 'cnt-ref-loco',
                  label: 'Referente in loco',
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
                  label: 'Note di accesso (orari, chiavi)',
                  value: activeContratto.note_accesso,
                  onChange: (v) => updateField('note_accesso', v),
                })}
              </div>
            </CollapsibleExtra>

            {/* EXTRA IMPRESA */}
            <CollapsibleExtra
              title="Dati Impresa Manutentrice (PEC, REA, Legale Rapp., Lettere D.M. 37/08)"
              summary={`${activeContratto.impresa_extra.legale_rapp_nome} · PEC ${activeContratto.impresa_extra.pec}`}
              isOpen={openExtras.impresa}
              onToggle={() => toggleExtra('impresa')}
            >
              <div className="grid-3">
                {renderInput({
                  id: 'cnt-imp-pec',
                  label: 'PEC Aziendale',
                  value: activeContratto.impresa_extra.pec,
                  onChange: (v) => updateNested('impresa_extra', 'pec', v),
                })}
                {renderInput({
                  id: 'cnt-imp-rea',
                  label: 'N° REA',
                  value: activeContratto.impresa_extra.rea,
                  onChange: (v) => updateNested('impresa_extra', 'rea', v),
                })}
                {renderInput({
                  id: 'cnt-imp-rapp',
                  label: 'Legale Rappresentante',
                  value: activeContratto.impresa_extra.legale_rapp_nome,
                  onChange: (v) => updateNested('impresa_extra', 'legale_rapp_nome', v),
                })}
                {renderInput({
                  id: 'cnt-imp-nasc',
                  label: 'Nascita Legale Rapp.',
                  value: activeContratto.impresa_extra.legale_rapp_nascita,
                  onChange: (v) => updateNested('impresa_extra', 'legale_rapp_nascita', v),
                })}
                {renderInput({
                  id: 'cnt-imp-cf',
                  label: 'C.F. Legale Rapp.',
                  value: activeContratto.impresa_extra.legale_rapp_cf,
                  onChange: (v) => updateNested('impresa_extra', 'legale_rapp_cf', v),
                })}
                {renderInput({
                  id: 'cnt-imp-dm37',
                  label: 'Abilitazioni D.M. 37/08',
                  value: activeContratto.impresa_extra.abilitazioni_dm37,
                  onChange: (v) => updateNested('impresa_extra', 'abilitazioni_dm37', v),
                })}
              </div>
            </CollapsibleExtra>
          </div>

          {/* APPARECCHI COPERTI */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Inventario Macchine (Opzionale)</div>
                <h2 className="panel-title">
                  Apparecchi Coperti ({(activeContratto.apparecchi || []).length})
                </h2>
                <p className="panel-sub">
                  Importati dal Libretto o inseribili manualmente. Se vuoto, vale la descrizione
                  sintetica in Art. 1.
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
                Nessun apparecchio singolo elencato. Puoi aggiungerli qui oppure descrivere il parco
                macchine nel campo &ldquo;Descrizione sintetica impianti&rdquo; qui sopra.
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

      {/* ==================== TAB 2: SERVIZI, ECONOMICO & CLAUSOLE ==================== */}
      {activeTab === 'piano' ? (
        <div className="stack-md">
          {/* PROGRAMMA SERVIZI & TABELLA MULTI-SERVIZIO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Programma di Manutenzione</div>
                <h2 className="panel-title">Articolazione Servizio e Corrispettivi</h2>
              </div>
              <div className="section-type-switch">
                <button
                  type="button"
                  className={`section-type-pill ${
                    activeContratto.modalita_corrispettivo === 'forfait' ? 'is-active' : ''
                  }`}
                  onClick={() => updateField('modalita_corrispettivo', 'forfait')}
                >
                  Canone Unico (Forfait)
                </button>
                <button
                  type="button"
                  className={`section-type-pill ${
                    activeContratto.modalita_corrispettivo === 'tabella' ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    const nextVoci =
                      activeContratto.voci_servizio.length > 0
                        ? activeContratto.voci_servizio
                        : [createEmptyVoceServizio({ titolo: 'Manutenzione ordinaria impianti' })];
                    onChangeContratto({
                      ...activeContratto,
                      modalita_corrispettivo: 'tabella',
                      voci_servizio: nextVoci,
                    });
                  }}
                >
                  Tabella Multi-Servizio
                </button>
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

            {activeContratto.modalita_corrispettivo === 'tabella' ? (
              <div className="stack-sm">
                <div className="row-between">
                  <span className="field-label">
                    Voci di servizio programmato ({activeContratto.voci_servizio.length})
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      updateField('voci_servizio', [
                        ...activeContratto.voci_servizio,
                        createEmptyVoceServizio(),
                      ])
                    }
                  >
                    + Aggiungi Servizio
                  </button>
                </div>

                {activeContratto.voci_servizio.map((voce, idx) => {
                  const calc = computeVoceServizioTotals(voce);
                  return (
                    <div key={voce.id} className="section-card">
                      <div className="row-between" style={{ marginBottom: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="step-num">{String.fromCharCode(65 + idx)}</span>
                          <strong>{voce.titolo || `Servizio ${idx + 1}`}</strong>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="status-pill">
                            € {formatCurrency(calc.costPerVisit)}/visita · €{' '}
                            {formatCurrency(calc.annualTotal)}/anno
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm btn-danger"
                            onClick={() => removeVoceServizio(voce.id)}
                          >
                            Rimuovi
                          </button>
                        </div>
                      </div>

                      <div className="grid-3">
                        {renderInput({
                          id: `svc-tit-${voce.id}`,
                          label: 'Tipologia di intervento',
                          value: voce.titolo,
                          placeholder: 'Es. Pulizia e manutenzione ordinaria condizionatori',
                          onChange: (v) => updateVoceServizio(voce.id, 'titolo', v),
                        })}
                        {renderInput({
                          id: `svc-imp-${voce.id}`,
                          label: 'Impianti / Quantità (etichetta)',
                          value: voce.impianti_label,
                          placeholder: 'Es. 20 condizionatori oppure A corpo (3 impianti)',
                          onChange: (v) => updateVoceServizio(voce.id, 'impianti_label', v),
                        })}
                        {renderInput({
                          id: `svc-cad-${voce.id}`,
                          label: 'Cadenza & Periodo consigliato',
                          value: voce.periodo_consigliato,
                          placeholder: 'Es. Bimestrale / Consigliata aprile-maggio',
                          onChange: (v) => updateVoceServizio(voce.id, 'periodo_consigliato', v),
                        })}
                      </div>

                      <div className="cnt-service-metrics" style={{ marginTop: 10 }}>
                        <div className="field">
                          <label className="field-label" htmlFor={`svc-mode-${voce.id}`}>
                            Calcolo
                          </label>
                          <select
                            id={`svc-mode-${voce.id}`}
                            className="select"
                            value={voce.modalita_calcolo || 'quantita'}
                            onChange={(e) =>
                              updateVoceServizio(voce.id, 'modalita_calcolo', e.target.value)
                            }
                          >
                            <option value="quantita">A quantità (N × prezzo)</option>
                            <option value="a_corpo">A corpo (prezzo fisso visita)</option>
                          </select>
                        </div>
                        {voce.modalita_calcolo !== 'a_corpo'
                          ? renderInput({
                              id: `svc-molt-${voce.id}`,
                              label: 'N° Unità',
                              value: voce.moltiplicatore,
                              inputMode: 'decimal',
                              onChange: (v) => updateVoceServizio(voce.id, 'moltiplicatore', v),
                            })
                          : null}
                        {renderInput({
                          id: `svc-pu-${voce.id}`,
                          label:
                            voce.modalita_calcolo === 'a_corpo'
                              ? 'Prezzo a visita (€)'
                              : 'Prezzo unitario (€)',
                          value: voce.prezzo_unitario,
                          inputMode: 'decimal',
                          placeholder: 'Es. 30,00',
                          onChange: (v) => updateVoceServizio(voce.id, 'prezzo_unitario', v),
                        })}
                        {renderInput({
                          id: `svc-vis-${voce.id}`,
                          label: 'Visite / anno',
                          value: voce.interventi_anno,
                          inputMode: 'numeric',
                          onChange: (v) => updateVoceServizio(voce.id, 'interventi_anno', v),
                        })}
                      </div>

                      <div className="field" style={{ marginTop: 10 }}>
                        <label className="field-label" htmlFor={`svc-ops-${voce.id}`}>
                          Operazioni comprese in questo servizio (una per riga)
                        </label>
                        <textarea
                          id={`svc-ops-${voce.id}`}
                          className="textarea"
                          rows={3}
                          value={voce.operazioni_testo || ''}
                          placeholder="Es.&#10;Pulizia accurata dei filtri dell’aria&#10;Applicazione di prodotto igienizzante specifico"
                          onChange={(e) => updateVoceServizio(voce.id, 'operazioni_testo', v)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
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

                <div style={{ marginTop: 14 }} className="stack-sm">
                  {OP_GROUPS.map((grp) => (
                    <div key={grp.id}>
                      <span className="field-label">{grp.label}</span>
                      <div className="stack-sm" style={{ gap: 5, marginTop: 5 }}>
                        {OPERAZIONI_INCLUSE_PRESET.filter((op) => op.group === grp.id).map((op) => (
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
                  ))}
                </div>
              </>
            )}

            <div className="field" style={{ marginTop: 14 }}>
              <label className="field-label" htmlFor="cnt-op-extra">
                Ulteriori operazioni incluse (una per riga — opzionale)
              </label>
              <textarea
                id="cnt-op-extra"
                className="textarea"
                rows={2}
                value={activeContratto.operazioni_extra || ''}
                placeholder="Es. Controllo pressione vaso di espansione e filtro defangatore"
                onChange={(e) => updateField('operazioni_extra', e.target.value)}
              />
            </div>

            <div className="chip-row" style={{ marginTop: 12 }}>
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
          </div>

          {/* ECONOMICO, FATTURAZIONE & DURATA */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Corrispettivi, Pagamento &amp; Durata</div>
                <h2 className="panel-title">
                  Canone Annuo{' '}
                  {canoneTotale > 0 ? `(€ ${formatCurrency(canoneTotale)})` : ''} e Scadenze
                </h2>
              </div>
            </div>

            <div className="grid-3">
              {activeContratto.modalita_corrispettivo === 'tabella' ? (
                <div className="field">
                  <span className="field-label">Totale calcolato da tabella</span>
                  <div className="amount-auto-box">€ {formatCurrency(canoneTotale)} / anno</div>
                </div>
              ) : (
                renderInput({
                  id: 'cnt-canone',
                  label: 'Canone annuo (€)',
                  value: activeContratto.canone_annuo,
                  inputMode: 'decimal',
                  placeholder: 'Es. 350,00 (vuoto = ____)',
                  onChange: (v) => updateField('canone_annuo', v),
                })
              )}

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
                <label className="field-label" htmlFor="cnt-fatt">
                  Cadenza fatturazione
                </label>
                <select
                  id="cnt-fatt"
                  className="select"
                  value={activeContratto.cadenza_fatturazione || CADENZE_FATTURAZIONE[0]}
                  onChange={(e) => updateField('cadenza_fatturazione', e.target.value)}
                >
                  {CADENZE_FATTURAZIONE.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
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
              {renderInput({
                id: 'cnt-banca',
                label: 'Banca (opzionale)',
                value: activeContratto.banca_pagamento,
                placeholder: 'Es. Intesa Sanpaolo',
                onChange: (v) => updateField('banca_pagamento', v),
              })}
              {renderInput({
                id: 'cnt-iban',
                label: 'IBAN aziendale (opzionale)',
                value: activeContratto.iban_pagamento,
                placeholder: 'IT...',
                onChange: (v) => updateField('iban_pagamento', v),
              })}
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
                    data_scadenza: addYearsMinusOneDayIso(v, activeContratto.durata_anni || 1),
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
          </div>

          {/* ESCLUSIONI & TARIFFE EXTRA */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Esclusioni &amp; Interventi Fuori Canone</div>
                <h2 className="panel-title">Esclusioni, SLA e Tariffe Extra</h2>
              </div>
              <div className="section-type-switch">
                <button
                  type="button"
                  className={`section-type-pill ${
                    activeContratto.modalita_tariffe_extra === 'unica' ? 'is-active' : ''
                  }`}
                  onClick={() => updateField('modalita_tariffe_extra', 'unica')}
                >
                  Tariffa Unica
                </button>
                <button
                  type="button"
                  className={`section-type-pill ${
                    activeContratto.modalita_tariffe_extra === 'fasce' ? 'is-active' : ''
                  }`}
                  onClick={() => updateField('modalita_tariffe_extra', 'fasce')}
                >
                  3 Fasce Orarie
                </button>
              </div>
            </div>

            <div className="chip-row" style={{ marginBottom: 8 }}>
              <button
                type="button"
                className="chip"
                onClick={() => updateField('esclusioni', DEFAULT_ESCLUSIONI_CLIMA)}
              >
                Ripristina preset Clima/F-Gas
              </button>
              <button
                type="button"
                className="chip"
                onClick={() => appendEsclusionePreset(DEFAULT_ESCLUSIONI_IDRICO)}
              >
                + Aggiungi esclusioni Idrico / Pozzo / Irrigazione
              </button>
            </div>

            <div className="field" style={{ marginBottom: 12 }}>
              <label className="field-label" htmlFor="cnt-excl">
                Esclusioni dal canone (una per riga)
              </label>
              <textarea
                id="cnt-excl"
                className="textarea"
                rows={4}
                value={activeContratto.esclusioni || ''}
                onChange={(e) => updateField('esclusioni', e.target.value)}
              />
            </div>

            {activeContratto.modalita_tariffe_extra === 'fasce' ? (
              <div className="grid-3">
                {renderInput({
                  id: 'cnt-ch-lav',
                  label: 'Diritto chiamata lavorativo (€)',
                  value: activeContratto.tariffe_extra.chiamata_lavorativo,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('tariffe_extra', 'chiamata_lavorativo', v),
                })}
                {renderInput({
                  id: 'cnt-ch-pre',
                  label: 'Diritto chiamata pre-notturno (€)',
                  value: activeContratto.tariffe_extra.chiamata_prenotturno,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('tariffe_extra', 'chiamata_prenotturno', v),
                })}
                {renderInput({
                  id: 'cnt-ch-fest',
                  label: 'Diritto chiamata notturno/festivo (€)',
                  value: activeContratto.tariffe_extra.chiamata_festivo,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('tariffe_extra', 'chiamata_festivo', v),
                })}
                {renderInput({
                  id: 'cnt-mo-lav',
                  label: 'Manodopera lavorativo (€/ora)',
                  value: activeContratto.tariffe_extra.manodopera_lavorativo,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('tariffe_extra', 'manodopera_lavorativo', v),
                })}
                {renderInput({
                  id: 'cnt-mo-pre',
                  label: 'Manodopera pre-notturno (€/ora)',
                  value: activeContratto.tariffe_extra.manodopera_prenotturno,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('tariffe_extra', 'manodopera_prenotturno', v),
                })}
                {renderInput({
                  id: 'cnt-mo-fest',
                  label: 'Manodopera notturno/festivo (€/ora)',
                  value: activeContratto.tariffe_extra.manodopera_festivo,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('tariffe_extra', 'manodopera_festivo', v),
                })}
              </div>
            ) : (
              <div className="grid-3">
                {renderInput({
                  id: 'cnt-dir-chiam',
                  label: 'Diritto fisso di chiamata',
                  value: activeContratto.diritto_chiamata_extra,
                  onChange: (v) => updateField('diritto_chiamata_extra', v),
                })}
                {renderInput({
                  id: 'cnt-tar-ora',
                  label: 'Tariffa oraria manodopera',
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
              </div>
            )}

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'cnt-sla',
                label: 'Tempi intervento su guasto (SLA)',
                value: activeContratto.sla_ore_intervento,
                onChange: (v) => updateField('sla_ore_intervento', v),
              })}
              {renderInput({
                id: 'cnt-spost',
                label: 'Preavviso spostamento visita (gg lav.)',
                value: activeContratto.giorni_spostamento_visita,
                inputMode: 'numeric',
                onChange: (v) => updateField('giorni_spostamento_visita', v),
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
          </div>

          {/* ARTICOLI OPZIONALI & CLAUSOLE LEGALI */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Struttura Giuridica ({activeArticleCount} Articoli Attivi)</div>
                <h2 className="panel-title">Articoli Opzionali, Clausole e Firme</h2>
                <p className="panel-sub">
                  Numerazione e riferimenti della doppia firma (artt. 1341–1342 c.c.) si aggiornano
                  in automatico.
                </p>
              </div>
            </div>

            <div className="cnt-toggle-grid">
              {CLAUSOLE_TOGGLES.map((item) => (
                <label key={item.key} className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(cl[item.key])}
                    onChange={(e) => updateNested('clausole', item.key, e.target.checked)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <div className="grid-3" style={{ marginTop: 14 }}>
              {renderInput({
                id: 'cnt-durata',
                label: 'Durata (anni)',
                value: activeContratto.durata_anni,
                inputMode: 'numeric',
                onChange: (v) =>
                  onChangeContratto({
                    ...activeContratto,
                    durata_anni: v,
                    data_scadenza: addYearsMinusOneDayIso(activeContratto.data_inizio, v || 1),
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
                label: 'Foro competente esclusivo',
                value: activeContratto.foro_competente,
                placeholder: 'Es. Roma oppure Tivoli (RM)',
                onChange: (v) => updateField('foro_competente', v),
              })}
            </div>

            <div className="field" style={{ marginTop: 12 }}>
              <label className="field-label" htmlFor="cnt-note-part">
                Note e accordi particolari (opzionale)
              </label>
              <textarea
                id="cnt-note-part"
                className="textarea"
                rows={2}
                value={activeContratto.note_particolari || ''}
                onChange={(e) => updateField('note_particolari', e.target.value)}
              />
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
                Doppia firma specifica (artt. 1341–1342 c.c.)
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeContratto.duplice_copia)}
                  onChange={(e) => updateField('duplice_copia', e.target.checked)}
                />
                Dicitura duplice copia originale firmata su ogni pagina
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeContratto.prodotti_pulizia_inclusi)}
                  onChange={(e) => updateField('prodotti_pulizia_inclusi', e.target.checked)}
                />
                Specifica prodotti di pulizia/igienizzazione inclusi
              </label>
            </div>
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