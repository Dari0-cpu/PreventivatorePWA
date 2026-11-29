// frontend/src/fgas/FgasView.jsx
import React, { useMemo, useState } from 'react';
import {
  CAUSE_PERDITA_FGAS,
  DESTINAZIONI_GAS_RECUPERATO,
  ESITI_CONTROLLO_PERDITE,
  GWP_FGAS_MAP,
  ORIGINI_GAS_AGGIUNTO,
  TIPI_INTERVENTO_FGAS,
  TIPOLOGIE_APPARECCHIATURA_FGAS,
  buildFgasPortalClipboardText,
  calcFgasTco2,
  computeFgasDeadlineInfo,
  computeLeakCheckRule,
  createEmptyFgasApparecchio,
  getFgasOperatorDisplay,
  getLastFgasSyncError,
  saveFgasCertDefaults,
} from './fgasModel';
import { FgasPrintPreview } from './FgasPrintPreview';
import { clientLabel, clientSubLabel } from '../quote/quoteModel';
import { formatDate, todayIso } from '../lib/format';

const TABS = [
  { id: 'pratica', label: '1. Operatore & Pratica' },
  { id: 'apparecchi', label: '2. Apparecchi & Gas' },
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

export function FgasView({
  fgasList,
  activeFgas,
  onChangeFgas,
  onSelectFgas,
  onNewFgas,
  onSaveFgas,
  onDeleteFgas,
  onPrintFgas,
  onScheduleFgasAlert,
  clients,
  issuer,
}) {
  const [activeTab, setActiveTab] = useState('pratica');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [clientSuggestOpen, setClientSuggestOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  const [openExtras, setOpenExtras] = useState({
    fiscale: false,
    certificati: false,
  });
  const [expandedApps, setExpandedApps] = useState({});

  const deadline = useMemo(
    () => computeFgasDeadlineInfo(activeFgas.data_intervento, activeFgas.trasmessa),
    [activeFgas.data_intervento, activeFgas.trasmessa],
  );

  const pendingCount = useMemo(
    () => (fgasList || []).filter((item) => !item.trasmessa).length,
    [fgasList],
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return fgasList;
    return fgasList.filter((item) =>
      [
        item.scheda_number,
        item.numero_pratica_banca_dati,
        item.operatore?.ragione_sociale,
        item.operatore?.cognome,
        item.luogo?.indirizzo,
        item.luogo?.comune,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [fgasList, search]);

  const clientSuggestions = useMemo(() => {
    const q = (activeFgas.operatore?.ragione_sociale || '').trim().toLowerCase();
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
  }, [activeFgas.operatore?.ragione_sociale, clients]);

  const showNotice = (msg) => {
    setSaveNotice(msg);
    window.setTimeout(() => setSaveNotice(''), 3200);
  };

  const updateField = (field, value) => {
    onChangeFgas({ ...activeFgas, [field]: value });
  };

  const updateNested = (section, field, value) => {
    onChangeFgas({
      ...activeFgas,
      [section]: { ...(activeFgas[section] || {}), [field]: value },
    });
  };

  const updateApp = (id, field, value) => {
    updateField(
      'apparecchi',
      (activeFgas.apparecchi || []).map((a) => (a.id === id ? { ...a, [field]: value } : a)),
    );
  };

  const updateAppGas = (id, gasVal) => {
    const key = String(gasVal || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const mapped = GWP_FGAS_MAP[key];
    updateField(
      'apparecchi',
      (activeFgas.apparecchi || []).map((a) =>
        a.id === id
          ? { ...a, fluido_frigorigeno: gasVal, ...(mapped ? { gwp: String(mapped) } : {}) }
          : a,
      ),
    );
  };

  const removeApp = (id) => {
    const next = (activeFgas.apparecchi || []).filter((a) => a.id !== id);
    updateField('apparecchi', next.length > 0 ? next : [createEmptyFgasApparecchio(1)]);
  };

  const applyClient = (clientData) => {
    const rawName = String(clientData.name || '').trim();
    const isCompany =
      Boolean(clientData.vat || clientData.p_iva) ||
      /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|immobiliare|condominio|soc\.|studio|impresa|ditta)\b/i.test(
        rawName,
      );
    const parts = rawName.split(/\s+/).filter(Boolean);

    onChangeFgas({
      ...activeFgas,
      operatore: {
        ...(activeFgas.operatore || {}),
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
    });
    setClientSuggestOpen(false);
  };

  const handleSave = async () => {
    setSaveNotice('Salvataggio…');
    await onSaveFgas(activeFgas);
    const syncErr = getLastFgasSyncError();
    showNotice(syncErr ? 'Salvato in locale' : 'Scheda F-Gas salvata');
  };

  const handleCopyForPortal = async () => {
    const txt = buildFgasPortalClipboardText(activeFgas);
    try {
      await navigator.clipboard.writeText(txt);
      showNotice('Dati copiati! Pronti da incollare su bancadati.fgas.it');
    } catch {
      window.prompt('Copia i dati per il portale F-Gas:', txt);
    }
  };

  const bannerColors = {
    done: { bg: '#f0fdf4', border: '#86efac', color: '#14532d' },
    pending: { bg: '#fffbeb', border: '#fde68a', color: '#92400e' },
    urgent: { bg: '#fef2f2', border: '#fca5a5', color: '#991b1b' },
    overdue: { bg: '#fef2f2', border: '#ef4444', color: '#991b1b' },
    neutral: { bg: '#f8fafc', border: '#cbd5e1', color: '#475569' },
  }[deadline.status];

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
              Archivio F-Gas ({fgasList.length})
              {pendingCount > 0 ? ` · ${pendingCount} da inviare` : ''}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onNewFgas}>
              + Nuova Scheda F-Gas
            </button>
            {saveNotice ? <span className="status-pill">{saveNotice}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave}>
              Salva Scheda
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await onSaveFgas(activeFgas);
                onPrintFgas();
              }}
            >
              Stampa / PDF
            </button>
          </div>
        </div>

        {/* BANNER SCADENZA 30 GIORNI + AZIONI RAPIDE */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            marginTop: 10,
            padding: '8px 12px',
            borderRadius: 8,
            background: bannerColors.bg,
            border: `1px solid ${bannerColors.border}`,
            color: bannerColors.color,
            fontSize: 13,
          }}
        >
          <span>
            <strong>Banca Dati F-Gas (30 gg):</strong> {deadline.label}
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyForPortal}>
              Copia dati per portale
            </button>
            {onScheduleFgasAlert ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onScheduleFgasAlert(activeFgas)}
                title="Crea promemoria nel Calendario prima della scadenza dei 30 giorni"
              >
                Alert 30 gg in Calendario →
              </button>
            ) : null}
            <a
              href="https://bancadati.fgas.it/"
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-sm"
              style={{ textDecoration: 'none' }}
            >
              Apri bancadati.fgas.it ↗
            </a>
          </div>
        </div>

        {/* DRAWER ARCHIVIO */}
        {showArchiveDrawer ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca scheda F-Gas per numero, pratica, operatore o comune…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredList.length === 0 ? (
              <div className="small muted">Nessuna scheda F-Gas in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredList.map((item) => {
                  const dl = computeFgasDeadlineInfo(item.data_intervento, item.trasmessa);
                  return (
                    <div
                      key={item.id}
                      className={`dico-archive-item ${
                        item.id === activeFgas.id ? 'is-selected' : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="dico-archive-open"
                        onClick={() => {
                          onSelectFgas(item);
                          setShowArchiveDrawer(false);
                        }}
                      >
                        <strong>
                          Scheda F-Gas N° {item.scheda_number || '—'}{' '}
                          {item.trasmessa ? '✓' : '· DA INVIARE'}
                        </strong>
                        <span>{getFgasOperatorDisplay(item.operatore) || 'Senza operatore'}</span>
                        <small className="muted">
                          {formatDate(item.data_intervento)} · {dl.label}
                        </small>
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        onClick={() => onDeleteFgas(item.id)}
                        title="Elimina scheda F-Gas"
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
              {tab.id === 'apparecchi' ? (
                <span className="nav-badge">{(activeFgas.apparecchi || []).length}</span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: OPERATORE & PRATICA ==================== */}
      {activeTab === 'pratica' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">D.P.R. 146/2018 · Reg. (UE) 2024/573</div>
                <h2 className="panel-title">Tipo Intervento e Stato Trasmissione</h2>
              </div>
            </div>

            <div className="chip-row" style={{ marginBottom: 14 }}>
              {TIPI_INTERVENTO_FGAS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`chip ${
                    activeFgas.tipo_intervento === t.id ? 'is-chip-selected' : ''
                  }`}
                  onClick={() => updateField('tipo_intervento', t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'fg-num',
                label: 'N° Scheda interna',
                value: activeFgas.scheda_number,
                onChange: (v) => updateField('scheda_number', v),
              })}
              {renderInput({
                id: 'fg-data',
                label: 'Data intervento (calcola 30 gg)',
                type: 'date',
                value: activeFgas.data_intervento,
                onChange: (v) => updateField('data_intervento', v),
              })}
              {renderInput({
                id: 'fg-pratica',
                label: 'N° Pratica / Cod. Banca Dati',
                value: activeFgas.numero_pratica_banca_dati,
                placeholder: 'Compila dopo invio sul portale',
                onChange: (v) => updateField('numero_pratica_banca_dati', v),
              })}
            </div>

            <div
              className="row-between section-card"
              style={{ marginTop: 12, padding: '10px 12px', flexWrap: 'wrap', gap: 10 }}
            >
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeFgas.trasmessa)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onChangeFgas({
                      ...activeFgas,
                      trasmessa: checked,
                      data_trasmissione: checked ? activeFgas.data_trasmissione || todayIso() : '',
                    });
                  }}
                />
                <strong>Comunicazione già trasmessa su bancadati.fgas.it</strong>
              </label>

              {activeFgas.trasmessa ? (
                <div style={{ minWidth: 180 }}>
                  {renderInput({
                    id: 'fg-data-trasm',
                    label: 'Data trasmissione',
                    type: 'date',
                    value: activeFgas.data_trasmissione,
                    onChange: (v) => updateField('data_trasmissione', v),
                  })}
                </div>
              ) : null}
            </div>

            {/* EXTRA 1: FATTURA / DOCUMENTO FISCALE */}
            <CollapsibleExtra
              title="Estremi Fattura / Ricevuta e Riferimenti interni"
              summary={
                activeFgas.documento_numero
                  ? `${activeFgas.documento_tipo || 'Fattura'} N° ${activeFgas.documento_numero}`
                  : 'Richiesto sul portale F-Gas'
              }
              isOpen={openExtras.fiscale}
              onToggle={() => setOpenExtras((p) => ({ ...p, fiscale: !p.fiscale }))}
            >
              <div className="grid-3">
                <div className="field">
                  <label className="field-label" htmlFor="fg-doc-tipo">
                    Tipo documento fiscale
                  </label>
                  <select
                    id="fg-doc-tipo"
                    className="select"
                    value={activeFgas.documento_tipo || 'Fattura'}
                    onChange={(e) => updateField('documento_tipo', e.target.value)}
                  >
                    <option value="Fattura">Fattura</option>
                    <option value="Ricevuta fiscale / Scontrino">Ricevuta fiscale / Scontrino</option>
                    <option value="Intervento in garanzia / Contratto">
                      Intervento in garanzia / Contratto
                    </option>
                  </select>
                </div>
                {renderInput({
                  id: 'fg-doc-num',
                  label: 'Numero fattura / documento',
                  value: activeFgas.documento_numero,
                  placeholder: 'Es. 142/2026',
                  onChange: (v) => updateField('documento_numero', v),
                })}
                {renderInput({
                  id: 'fg-doc-data',
                  label: 'Data documento',
                  type: 'date',
                  value: activeFgas.documento_data,
                  onChange: (v) => updateField('documento_data', v),
                })}
                {renderInput({
                  id: 'fg-lib-rif',
                  label: 'Rif. Libretto Impianto N°',
                  value: activeFgas.source_libretto_number,
                  onChange: (v) => updateField('source_libretto_number', v),
                })}
                {renderInput({
                  id: 'fg-int-rif',
                  label: 'Rif. Rapporto Intervento N°',
                  value: activeFgas.source_intervento_number,
                  onChange: (v) => updateField('source_intervento_number', v),
                })}
                {renderInput({
                  id: 'fg-catasto',
                  label: 'Codice Catasto Impianto (Lazio)',
                  value: activeFgas.codice_catasto,
                  onChange: (v) => updateField('codice_catasto', v),
                })}
              </div>
            </CollapsibleExtra>

            {/* EXTRA 2: CERTIFICATI IMPRESA & TECNICO F-GAS */}
            <CollapsibleExtra
              title="Certificati F-Gas Impresa e Tecnico (salvati come predefiniti)"
              summary={
                [
                  activeFgas.certificato_impresa
                    ? `Impresa ${activeFgas.certificato_impresa}`
                    : 'Cert. Impresa da inserire',
                  activeFgas.patentino_tecnico
                    ? `Patentino ${activeFgas.patentino_tecnico}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
              }
              isOpen={openExtras.certificati}
              onToggle={() => setOpenExtras((p) => ({ ...p, certificati: !p.certificati }))}
            >
              <div className="grid-3">
                {renderInput({
                  id: 'fg-cert-imp',
                  label: 'N° Certificato Impresa F-Gas',
                  value: activeFgas.certificato_impresa,
                  placeholder: 'Es. FGAS-IMP-...',
                  onChange: (v) => updateField('certificato_impresa', v),
                })}
                {renderInput({
                  id: 'fg-pat-tec',
                  label: 'N° Patentino Persona F-Gas',
                  value: activeFgas.patentino_tecnico,
                  placeholder: 'Es. PR-...',
                  onChange: (v) => updateField('patentino_tecnico', v),
                })}
                {renderInput({
                  id: 'fg-tec-nome',
                  label: 'Nome Tecnico Certificato',
                  value: activeFgas.tecnico_nome,
                  onChange: (v) => updateField('tecnico_nome', v),
                })}
              </div>
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    saveFgasCertDefaults({
                      certificato_impresa: activeFgas.certificato_impresa,
                      patentino_tecnico: activeFgas.patentino_tecnico,
                      tecnico_nome: activeFgas.tecnico_nome,
                    });
                    showNotice('Certificati F-Gas salvati come predefiniti');
                  }}
                >
                  Salva come predefiniti per le prossime schede
                </button>
              </div>
            </CollapsibleExtra>
          </div>

          {/* OPERATORE & SITO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 2 · Operatore &amp; Ubicazione</div>
                <h2 className="panel-title">Operatore (Proprietario / Gestore) e Sito</h2>
              </div>
            </div>

            <div className="grid-3">
              <div className="field suggest-wrap">
                <label className="field-label" htmlFor="fg-op-rs">
                  Ragione Sociale / Cliente (rubrica)
                </label>
                <input
                  id="fg-op-rs"
                  className="input"
                  autoComplete="off"
                  value={activeFgas.operatore?.ragione_sociale || ''}
                  placeholder="Cerca in rubrica o scrivi…"
                  onChange={(e) => {
                    updateNested('operatore', 'ragione_sociale', e.target.value);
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
                id: 'fg-op-cog',
                label: 'Cognome (se privato / legale rapp.)',
                value: activeFgas.operatore?.cognome,
                onChange: (v) => updateNested('operatore', 'cognome', v),
              })}
              {renderInput({
                id: 'fg-op-nom',
                label: 'Nome',
                value: activeFgas.operatore?.nome,
                onChange: (v) => updateNested('operatore', 'nome', v),
              })}
              {renderInput({
                id: 'fg-op-piva',
                label: 'P.IVA / Codice Fiscale',
                value: activeFgas.operatore?.p_iva || activeFgas.operatore?.codice_fiscale,
                onChange: (v) => updateNested('operatore', 'p_iva', v.toUpperCase()),
              })}
              {renderInput({
                id: 'fg-op-tel',
                label: 'Telefono',
                value: activeFgas.operatore?.telefono,
                inputMode: 'tel',
                onChange: (v) => updateNested('operatore', 'telefono', v),
              })}
              {renderInput({
                id: 'fg-op-mail',
                label: 'Email / PEC',
                value: activeFgas.operatore?.email,
                type: 'email',
                onChange: (v) => updateNested('operatore', 'email', v),
              })}
              {renderInput({
                id: 'fg-op-addr',
                label: 'Indirizzo Operatore',
                value: activeFgas.operatore?.indirizzo,
                onChange: (v) => updateNested('operatore', 'indirizzo', v),
              })}
              {renderInput({
                id: 'fg-op-com',
                label: 'Comune Operatore',
                value: activeFgas.operatore?.comune,
                onChange: (v) => updateNested('operatore', 'comune', v),
              })}
              {renderInput({
                id: 'fg-op-cap',
                label: 'CAP',
                value: activeFgas.operatore?.cap,
                inputMode: 'numeric',
                onChange: (v) => updateNested('operatore', 'cap', v),
              })}
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeFgas.same_luogo)}
                  onChange={(e) => updateField('same_luogo', e.target.checked)}
                />
                Il sito di installazione coincide con l’indirizzo dell’Operatore
              </label>
            </div>

            {!activeFgas.same_luogo ? (
              <div className="grid-3" style={{ marginTop: 10 }}>
                {renderInput({
                  id: 'fg-luo-via',
                  label: 'Indirizzo sito installazione',
                  value: activeFgas.luogo?.indirizzo,
                  onChange: (v) => updateNested('luogo', 'indirizzo', v),
                })}
                {renderInput({
                  id: 'fg-luo-civ',
                  label: 'Civico',
                  value: activeFgas.luogo?.civico,
                  onChange: (v) => updateNested('luogo', 'civico', v),
                })}
                {renderInput({
                  id: 'fg-luo-com',
                  label: 'Comune sito',
                  value: activeFgas.luogo?.comune,
                  onChange: (v) => updateNested('luogo', 'comune', v),
                })}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 2: APPARECCHI & GAS ==================== */}
      {activeTab === 'apparecchi' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 3 · Apparecchiature e Refrigerante</div>
                <h2 className="panel-title">
                  Apparecchiature F-Gas ({(activeFgas.apparecchi || []).length})
                </h2>
                <p className="panel-sub">
                  Il calcolo delle <strong>tCO₂eq</strong> e della cadenza dei controlli perdite si
                  aggiorna in tempo reale.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  updateField('apparecchi', [
                    ...(activeFgas.apparecchi || []),
                    createEmptyFgasApparecchio((activeFgas.apparecchi || []).length + 1),
                  ])
                }
              >
                + Aggiungi Apparecchio
              </button>
            </div>

            <div className="stack-md">
              {(activeFgas.apparecchi || []).map((a, idx) => {
                const tco2Pres = calcFgasTco2(a.kg_presenti, a.fluido_frigorigeno, a.gwp);
                const tco2Add = calcFgasTco2(a.kg_aggiunti, a.fluido_frigorigeno, a.gwp);
                const rule = computeLeakCheckRule(
                  tco2Pres.num,
                  a.ermeticamente_sigillata,
                  a.sistema_rilevamento_perdite,
                );
                const isExpanded = Boolean(expandedApps[a.id]);

                return (
                  <div key={a.id} className="section-card">
                    <div className="row-between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="step-num">{a.sigla || `APP ${idx + 1}`}</span>
                        {tco2Pres.text ? (
                          <span className="status-pill">{tco2Pres.text} tCO₂eq</span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-danger"
                        onClick={() => removeApp(a.id)}
                      >
                        Rimuovi apparecchio
                      </button>
                    </div>

                    <div className="grid-3">
                      <div className="field">
                        <label className="field-label" htmlFor={`fga-tip-${a.id}`}>
                          Tipologia apparecchiatura
                        </label>
                        <select
                          id={`fga-tip-${a.id}`}
                          className="select"
                          value={a.tipologia_apparecchiatura || TIPOLOGIE_APPARECCHIATURA_FGAS[0]}
                          onChange={(e) =>
                            updateApp(a.id, 'tipologia_apparecchiatura', e.target.value)
                          }
                        >
                          {TIPOLOGIE_APPARECCHIATURA_FGAS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      {renderInput({
                        id: `fga-fab-${a.id}`,
                        label: 'Fabbricante / Marca',
                        value: a.fabbricante,
                        onChange: (v) => updateApp(a.id, 'fabbricante', v),
                      })}
                      {renderInput({
                        id: `fga-mod-${a.id}`,
                        label: 'Modello',
                        value: a.modello,
                        onChange: (v) => updateApp(a.id, 'modello', v),
                      })}
                      {renderInput({
                        id: `fga-mat-${a.id}`,
                        label: 'Matricola (S/N)',
                        value: a.matricola,
                        onChange: (v) => updateApp(a.id, 'matricola', v),
                      })}
                      <div className="field">
                        <label className="field-label" htmlFor={`fga-gas-${a.id}`}>
                          Fluido F-Gas
                        </label>
                        <input
                          id={`fga-gas-${a.id}`}
                          className="input"
                          list="fgas-known-list"
                          value={a.fluido_frigorigeno || ''}
                          placeholder="Es. R32, R410A, R134A"
                          onChange={(e) => updateAppGas(a.id, e.target.value)}
                        />
                      </div>
                      {renderInput({
                        id: `fga-gwp-${a.id}`,
                        label: 'GWP (auto)',
                        value: a.gwp,
                        inputMode: 'numeric',
                        onChange: (v) => updateApp(a.id, 'gwp', v),
                      })}
                      {renderInput({
                        id: `fga-kgp-${a.id}`,
                        label: 'Carica presente (kg)',
                        value: a.kg_presenti,
                        inputMode: 'decimal',
                        placeholder: 'Es. 1.45',
                        onChange: (v) => updateApp(a.id, 'kg_presenti', v),
                      })}
                      {renderInput({
                        id: `fga-kga-${a.id}`,
                        label: `Gas aggiunto (kg)${tco2Add.text ? ` · ${tco2Add.text} tCO₂eq` : ''}`,
                        value: a.kg_aggiunti,
                        inputMode: 'decimal',
                        placeholder: '0 se nessuno',
                        onChange: (v) => updateApp(a.id, 'kg_aggiunti', v),
                      })}
                      {renderInput({
                        id: `fga-kgr-${a.id}`,
                        label: 'Gas recuperato (kg)',
                        value: a.kg_recuperati,
                        inputMode: 'decimal',
                        placeholder: '0 se nessuno',
                        onChange: (v) => updateApp(a.id, 'kg_recuperati', v),
                      })}
                    </div>

                    <div
                      style={{
                        marginTop: 10,
                        padding: '7px 10px',
                        borderRadius: 6,
                        background: rule.required ? '#fffbeb' : '#f8fafc',
                        border: `1px solid ${rule.required ? '#fde68a' : '#e2e8f0'}`,
                        fontSize: 12.5,
                        color: rule.required ? '#92400e' : '#475569',
                      }}
                    >
                      <strong>Controllo perdite:</strong> {rule.label}
                    </div>

                    {/* DETTAGLI AVANZATI APPARECCHIO */}
                    <CollapsibleExtra
                      title="Altre informazioni portale F-Gas (Ermetica, Leak Detector, Origine gas, Perdite)"
                      summary={
                        [
                          a.ermeticamente_sigillata ? 'Ermetica' : 'Non ermetica',
                          a.fornito_da_terzi ? 'Gas da terzi' : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      }
                      isOpen={isExpanded}
                      onToggle={() =>
                        setExpandedApps((prev) => ({ ...prev, [a.id]: !prev[a.id] }))
                      }
                    >
                      <div className="chip-row" style={{ marginBottom: 12 }}>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={Boolean(a.ermeticamente_sigillata)}
                            onChange={(e) =>
                              updateApp(a.id, 'ermeticamente_sigillata', e.target.checked)
                            }
                          />
                          Apparecchiatura ermeticamente sigillata
                        </label>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={Boolean(a.sistema_rilevamento_perdite)}
                            onChange={(e) =>
                              updateApp(a.id, 'sistema_rilevamento_perdite', e.target.checked)
                            }
                          />
                          Sistema automatico rilevamento perdite (leak detector)
                        </label>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={Boolean(a.fornito_da_terzi)}
                            onChange={(e) => updateApp(a.id, 'fornito_da_terzi', e.target.checked)}
                          />
                          Gas aggiunto fornito dal cliente / terzi
                        </label>
                      </div>

                      <div className="grid-3">
                        {renderInput({
                          id: `fga-cod-${a.id}`,
                          label: 'Codice Univoco Banca Dati (se già censita)',
                          value: a.codice_univoco_banca_dati,
                          onChange: (v) => updateApp(a.id, 'codice_univoco_banca_dati', v),
                        })}
                        {renderInput({
                          id: `fga-anno-${a.id}`,
                          label: 'Anno costruzione',
                          value: a.anno_costruzione,
                          inputMode: 'numeric',
                          onChange: (v) => updateApp(a.id, 'anno_costruzione', v),
                        })}
                        <div className="field">
                          <label className="field-label" htmlFor={`fga-orig-${a.id}`}>
                            Origine gas aggiunto
                          </label>
                          <select
                            id={`fga-orig-${a.id}`}
                            className="select"
                            value={a.origine_gas_aggiunto || ORIGINI_GAS_AGGIUNTO[0]}
                            onChange={(e) => updateApp(a.id, 'origine_gas_aggiunto', e.target.value)}
                          >
                            {ORIGINI_GAS_AGGIUNTO.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label className="field-label" htmlFor={`fga-dest-${a.id}`}>
                            Destinazione gas recuperato
                          </label>
                          <select
                            id={`fga-dest-${a.id}`}
                            className="select"
                            value={a.destinazione_gas_recuperato || DESTINAZIONI_GAS_RECUPERATO[0]}
                            onChange={(e) =>
                              updateApp(a.id, 'destinazione_gas_recuperato', e.target.value)
                            }
                          >
                            {DESTINAZIONI_GAS_RECUPERATO.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label className="field-label" htmlFor={`fga-esito-${a.id}`}>
                            Esito controllo perdite
                          </label>
                          <select
                            id={`fga-esito-${a.id}`}
                            className="select"
                            value={a.esito_controllo_perdite || ''}
                            onChange={(e) =>
                              updateApp(a.id, 'esito_controllo_perdite', e.target.value)
                            }
                          >
                            {ESITI_CONTROLLO_PERDITE.map((e) => (
                              <option key={e.id || 'blank'} value={e.id}>
                                {e.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label className="field-label" htmlFor={`fga-causa-${a.id}`}>
                            Causa perdita (se rilevata)
                          </label>
                          <input
                            id={`fga-causa-${a.id}`}
                            className="input"
                            list="fgas-cause-list"
                            value={a.causa_perdita || ''}
                            placeholder="Solo se perdita rilevata"
                            onChange={(e) => updateApp(a.id, 'causa_perdita', e.target.value)}
                          />
                        </div>
                      </div>
                    </CollapsibleExtra>
                  </div>
                );
              })}
            </div>

            <datalist id="fgas-known-list">
              {Object.keys(GWP_FGAS_MAP).map((gas) => (
                <option key={gas} value={gas} />
              ))}
            </datalist>
            <datalist id="fgas-cause-list">
              {CAUSE_PERDITA_FGAS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            <div className="field" style={{ marginTop: 14 }}>
              <label className="field-label" htmlFor="fg-note-gen">
                Note tecniche generali
              </label>
              <textarea
                id="fg-note-gen"
                className="textarea"
                rows={2}
                value={activeFgas.note_generali || ''}
                onChange={(e) => updateField('note_generali', e.target.value)}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 3: ANTEPRIMA & STAMPA ==================== */}
      {activeTab === 'preview' ? (
        <div className="doc-frame">
          <FgasPrintPreview scheda={activeFgas} issuer={issuer} />
        </div>
      ) : null}
    </div>
  );
}