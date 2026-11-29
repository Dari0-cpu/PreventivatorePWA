// frontend/src/verbali/VerbaliView.jsx
import React, { useMemo, useState } from 'react';
import {
  DOCUMENTI_CONSEGNATI_CHECKLIST,
  FLUIDI_PROVA_GAS,
  PROVE_COLLAUDO_CHECKLIST,
  TIPI_VERBALE,
  getLastVerbaleSyncError,
  patchVerbaleFromDico,
  patchVerbaleFromLibretto,
} from './verbaliModel';
import { VerbaliPrintPreview } from './VerbaliPrintPreview';
import { clientLabel, clientSubLabel } from '../quote/quoteModel';
import { formatDate } from '../lib/format';

const TABS = [
  { id: 'compila', label: '1. Compila Verbale' },
  { id: 'preview', label: '2. Anteprima & Stampa (1 pag. A4)' },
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

function TriSelector({ value, onChange }) {
  const options = [
    { id: '', label: '____' },
    { id: 'si', label: 'Sì' },
    { id: 'no', label: 'No' },
    { id: 'nc', label: 'NC' },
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

export function VerbaliView({
  verbali,
  activeVerbale,
  onChangeVerbale,
  onSelectVerbale,
  onNewVerbale,
  onSaveVerbale,
  onDeleteVerbale,
  onPrintVerbale,
  clients,
  libretti = [],
  dicos = [],
  issuer,
}) {
  const [activeTab, setActiveTab] = useState('compila');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [clientSuggestOpen, setClientSuggestOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [openExtras, setOpenExtras] = useState({
    importa: false,
    ubicazione: false,
    dettagli: false,
  });

  const toggleExtra = (key) => {
    setOpenExtras((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const showNotice = (msg) => {
    setSaveNotice(msg);
    window.setTimeout(() => setSaveNotice(''), 3000);
  };

  const filteredVerbali = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return verbali;
    return verbali.filter((v) =>
      [
        v.verbale_number,
        v.tipo,
        v.committente?.nome,
        v.ubicazione?.indirizzo,
        v.ubicazione?.comune,
        v.i40?.pdr,
        v.prova_gas?.pdr,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [verbali, search]);

  const clientSuggestions = useMemo(() => {
    const q = (activeVerbale.committente?.nome || '').trim().toLowerCase();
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
  }, [activeVerbale.committente?.nome, clients]);

  const updateField = (field, value) => {
    onChangeVerbale({ ...activeVerbale, [field]: value });
  };

  const updateNested = (section, field, value) => {
    onChangeVerbale({
      ...activeVerbale,
      [section]: { ...(activeVerbale[section] || {}), [field]: value },
    });
  };

  const updateDeep = (section, subSection, field, value) => {
    onChangeVerbale({
      ...activeVerbale,
      [section]: {
        ...(activeVerbale[section] || {}),
        [subSection]: {
          ...(activeVerbale[section]?.[subSection] || {}),
          [field]: value,
        },
      },
    });
  };

  const applyClient = (clientData) => {
    onChangeVerbale({
      ...activeVerbale,
      committente: {
        ...(activeVerbale.committente || {}),
        nome: clientData.name || '',
        p_iva_cf: clientData.tax_id || clientData.vat || clientData.cf || '',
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
    await onSaveVerbale(activeVerbale);
    const syncErr = getLastVerbaleSyncError();
    showNotice(syncErr ? 'Salvato in locale' : 'Verbale salvato');
  };

  const pg = activeVerbale.prova_gas || {};
  const i40 = activeVerbale.i40 || {};
  const col = activeVerbale.collaudo || {};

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
              Archivio Verbali ({verbali.length})
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNewVerbale(activeVerbale.tipo)}
            >
              + Nuovo Verbale
            </button>
            {saveNotice ? <span className="status-pill">{saveNotice}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave}>
              Salva Verbale
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await onSaveVerbale(activeVerbale);
                onPrintVerbale();
              }}
            >
              Stampa / PDF (1 pag.)
            </button>
          </div>
        </div>

        {/* SELETTORE TIPO VERBALE */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            marginTop: 10,
            paddingTop: 10,
            borderTop: '1px solid var(--border, #e2e8f0)',
          }}
        >
          <span className="small muted" style={{ fontWeight: 600 }}>
            Tipo Verbale:
          </span>
          {TIPI_VERBALE.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chip ${activeVerbale.tipo === t.id ? 'is-chip-selected' : ''}`}
              onClick={() => updateField('tipo', t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* DRAWER ARCHIVIO */}
        {showArchiveDrawer ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca verbale per numero, cliente, PDR o indirizzo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredVerbali.length === 0 ? (
              <div className="small muted">Nessun verbale salvato in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredVerbali.map((item) => {
                  const typeLabel =
                    TIPI_VERBALE.find((t) => t.id === item.tipo)?.short || item.tipo;
                  return (
                    <div
                      key={item.id}
                      className={`dico-archive-item ${
                        item.id === activeVerbale.id ? 'is-selected' : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="dico-archive-open"
                        onClick={() => {
                          onSelectVerbale(item);
                          setShowArchiveDrawer(false);
                        }}
                      >
                        <strong>
                          {typeLabel} N° {item.verbale_number || '—'}
                        </strong>
                        <span>{item.committente?.nome || 'Senza committente'}</span>
                        <small className="muted">
                          {formatDate(item.date)} ·{' '}
                          {item.ubicazione?.comune || item.committente?.comune || '—'}
                        </small>
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        onClick={() => onDeleteVerbale(item.id)}
                        title="Elimina verbale"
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
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: COMPILAZIONE ==================== */}
      {activeTab === 'compila' ? (
        <div className="stack-md">
          {/* ANAGRAFICA COMUNE + IMPORT RAPIDO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Dati Generali · 1 Pagina A4</div>
                <h2 className="panel-title">Estremi Verbale e Committente</h2>
                <p className="panel-sub">
                  Ogni campo lasciato vuoto stampa uno spazio <strong>________</strong> da compilare
                  a penna sul posto.
                </p>
              </div>
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'vrb-num',
                label: 'N° Verbale',
                value: activeVerbale.verbale_number,
                onChange: (v) => updateField('verbale_number', v),
              })}
              {renderInput({
                id: 'vrb-date',
                label: 'Data verbale',
                type: 'date',
                value: activeVerbale.date,
                onChange: (v) => updateField('date', v),
              })}
              {renderInput({
                id: 'vrb-tec',
                label: 'Tecnico / Resp. Tecnico',
                value: activeVerbale.tecnico_nome,
                onChange: (v) => updateField('tecnico_nome', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              <div className="field suggest-wrap">
                <label className="field-label" htmlFor="vrb-cli">
                  Committente / Cliente Finale (rubrica)
                </label>
                <input
                  id="vrb-cli"
                  className="input"
                  autoComplete="off"
                  value={activeVerbale.committente?.nome || ''}
                  placeholder="Cerca in rubrica o scrivi…"
                  onChange={(e) => {
                    updateNested('committente', 'nome', e.target.value);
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
                id: 'vrb-cf',
                label: 'C.F. / P.IVA',
                value: activeVerbale.committente?.p_iva_cf,
                onChange: (v) => updateNested('committente', 'p_iva_cf', v.toUpperCase()),
              })}
              {renderInput({
                id: 'vrb-addr',
                label: 'Indirizzo',
                value: activeVerbale.committente?.indirizzo,
                onChange: (v) => updateNested('committente', 'indirizzo', v),
              })}
              {renderInput({
                id: 'vrb-com',
                label: 'Comune',
                value: activeVerbale.committente?.comune,
                onChange: (v) => updateNested('committente', 'comune', v),
              })}
              {renderInput({
                id: 'vrb-tel',
                label: 'Telefono',
                value: activeVerbale.committente?.telefono,
                inputMode: 'tel',
                onChange: (v) => updateNested('committente', 'telefono', v),
              })}
              {renderInput({
                id: 'vrb-rif-dico',
                label: 'Rif. Di.Co. N° (opz.)',
                value: activeVerbale.rif_dico,
                onChange: (v) => updateField('rif_dico', v),
              })}
            </div>

            {/* IMPORT RAPIDO DA LIBRETTO O DICO */}
            {libretti.length > 0 || dicos.length > 0 ? (
              <CollapsibleExtra
                title="Importa dati rapidamente da un Libretto o una Di.Co. esistente"
                summary={`${libretti.length} libretti · ${dicos.length} Di.Co.`}
                isOpen={openExtras.importa}
                onToggle={() => toggleExtra('importa')}
              >
                <div className="grid-2">
                  <div className="field">
                    <label className="field-label" htmlFor="vrb-imp-lib">
                      Importa da Libretto Impianto
                    </label>
                    <select
                      id="vrb-imp-lib"
                      className="select"
                      defaultValue=""
                      onChange={(e) => {
                        const found = libretti.find((l) => l.id === e.target.value);
                        if (found) {
                          onChangeVerbale(patchVerbaleFromLibretto(activeVerbale, found));
                          showNotice(`Dati importati dal Libretto N° ${found.libretto_number}`);
                        }
                        e.target.value = '';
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
                      defaultValue=""
                      onChange={(e) => {
                        const found = dicos.find((d) => d.id === e.target.value);
                        if (found) {
                          onChangeVerbale(patchVerbaleFromDico(activeVerbale, found));
                          showNotice(`Dati importati dalla Di.Co. N° ${found.dico_number}`);
                        }
                        e.target.value = '';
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
              </CollapsibleExtra>
            ) : null}

            {/* UBICAZIONE DISTINTA + RIFERIMENTI */}
            <CollapsibleExtra
              title="Altre info (Ubicazione diversa dal cliente, Rif. Preventivo / Libretto, CCIAA)"
              summary={activeVerbale.same_ubicazione ? 'Stesso indirizzo cliente' : 'Indirizzo cantiere distinto'}
              isOpen={openExtras.ubicazione}
              onToggle={() => toggleExtra('ubicazione')}
            >
              <div style={{ marginBottom: 10 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeVerbale.same_ubicazione)}
                    onChange={(e) => updateField('same_ubicazione', e.target.checked)}
                  />
                  L’ubicazione dell’impianto coincide con l’indirizzo del Committente
                </label>
              </div>
              {!activeVerbale.same_ubicazione ? (
                <div className="grid-3" style={{ marginBottom: 12 }}>
                  {renderInput({
                    id: 'vrb-ub-via',
                    label: 'Via / Piazza impianto',
                    value: activeVerbale.ubicazione?.indirizzo,
                    onChange: (v) => updateNested('ubicazione', 'indirizzo', v),
                  })}
                  {renderInput({
                    id: 'vrb-ub-civ',
                    label: 'Civico',
                    value: activeVerbale.ubicazione?.civico,
                    onChange: (v) => updateNested('ubicazione', 'civico', v),
                  })}
                  {renderInput({
                    id: 'vrb-ub-com',
                    label: 'Comune impianto',
                    value: activeVerbale.ubicazione?.comune,
                    onChange: (v) => updateNested('ubicazione', 'comune', v),
                  })}
                  {renderInput({
                    id: 'vrb-ub-sc',
                    label: 'Scala',
                    value: activeVerbale.ubicazione?.scala,
                    onChange: (v) => updateNested('ubicazione', 'scala', v),
                  })}
                  {renderInput({
                    id: 'vrb-ub-p',
                    label: 'Piano',
                    value: activeVerbale.ubicazione?.piano,
                    onChange: (v) => updateNested('ubicazione', 'piano', v),
                  })}
                  {renderInput({
                    id: 'vrb-ub-int',
                    label: 'Interno',
                    value: activeVerbale.ubicazione?.interno,
                    onChange: (v) => updateNested('ubicazione', 'interno', v),
                  })}
                </div>
              ) : null}

              <div className="grid-3">
                {renderInput({
                  id: 'vrb-rif-prev',
                  label: 'Rif. Preventivo N°',
                  value: activeVerbale.rif_preventivo,
                  onChange: (v) => updateField('rif_preventivo', v),
                })}
                {renderInput({
                  id: 'vrb-rif-lib',
                  label: 'Rif. Libretto N°',
                  value: activeVerbale.rif_libretto,
                  onChange: (v) => updateField('rif_libretto', v),
                })}
                {renderInput({
                  id: 'vrb-tit',
                  label: 'Titolare / Dichiarante',
                  value: activeVerbale.titolare,
                  onChange: (v) => updateField('titolare', v),
                })}
              </div>
            </CollapsibleExtra>
          </div>

          {/* ==================== FORM 1: PROVA DI TENUTA GAS ==================== */}
          {activeVerbale.tipo === 'prova_gas' ? (
            <div className="panel">
              <div className="panel-head">
                <div>
                  <div className="eyebrow">UNI 7129:2015 · UNI 11137:2019</div>
                  <h2 className="panel-title">Parametri e Rilievi Prova di Tenuta Gas</h2>
                </div>
              </div>

              <div className="chip-row" style={{ marginBottom: 14 }}>
                <button
                  type="button"
                  className={`chip ${pg.norma === 'uni_7129' ? 'is-chip-selected' : ''}`}
                  onClick={() =>
                    onChangeVerbale({
                      ...activeVerbale,
                      prova_gas: {
                        ...pg,
                        norma: 'uni_7129',
                        fluido_prova: 'Aria',
                        pressione_prova: '100 mbar',
                        durata_stabilizzazione_min: '15',
                        durata_prova_min: '15',
                      },
                    })
                  }
                >
                  UNI 7129:2015 (Nuovo impianto / Rifacimento)
                </button>
                <button
                  type="button"
                  className={`chip ${pg.norma === 'uni_11137' ? 'is-chip-selected' : ''}`}
                  onClick={() =>
                    onChangeVerbale({
                      ...activeVerbale,
                      prova_gas: {
                        ...pg,
                        norma: 'uni_11137',
                        fluido_prova: 'Gas di esercizio (Metano — solo UNI 11137)',
                        pressione_prova: '20 mbar (pressione esercizio)',
                      },
                    })
                  }
                >
                  UNI 11137:2019 (Impianto esistente in esercizio)
                </button>
              </div>

              <div className="grid-3">
                {renderInput({
                  id: 'pg-pdr',
                  label: 'Codice PDR (14 cifre)',
                  value: pg.pdr,
                  placeholder: '____ (in loco)',
                  onChange: (v) => updateNested('prova_gas', 'pdr', v),
                })}
                <div className="field">
                  <label className="field-label" htmlFor="pg-gas">
                    Gas distribuito
                  </label>
                  <select
                    id="pg-gas"
                    className="select"
                    value={pg.tipo_gas || 'Gas naturale (Metano)'}
                    onChange={(e) => updateNested('prova_gas', 'tipo_gas', e.target.value)}
                  >
                    <option value="Gas naturale (Metano)">Gas naturale (Metano)</option>
                    <option value="GPL">GPL</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pg-fluido">
                    Fluido di prova
                  </label>
                  <select
                    id="pg-fluido"
                    className="select"
                    value={pg.fluido_prova || FLUIDI_PROVA_GAS[0]}
                    onChange={(e) => updateNested('prova_gas', 'fluido_prova', e.target.value)}
                  >
                    {FLUIDI_PROVA_GAS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                {renderInput({
                  id: 'pg-press',
                  label: 'Pressione di prova',
                  value: pg.pressione_prova,
                  placeholder: '100 mbar',
                  onChange: (v) => updateNested('prova_gas', 'pressione_prova', v),
                })}
                {renderInput({
                  id: 'pg-pi',
                  label: 'Pressione iniziale (vuoto = ____)',
                  value: pg.pressione_iniziale,
                  placeholder: '____ (in loco)',
                  onChange: (v) => updateNested('prova_gas', 'pressione_iniziale', v),
                })}
                {renderInput({
                  id: 'pg-pf',
                  label: 'Pressione finale (vuoto = ____)',
                  value: pg.pressione_finale,
                  placeholder: '____ (in loco)',
                  onChange: (v) => updateNested('prova_gas', 'pressione_finale', v),
                })}
                {renderInput({
                  id: 'pg-dp',
                  label: 'Caduta di pressione ΔP',
                  value: pg.caduta_pressione,
                  placeholder: '____ (0 mbar per UNI 7129)',
                  onChange: (v) => updateNested('prova_gas', 'caduta_pressione', v),
                })}
                {renderInput({
                  id: 'pg-disp',
                  label: 'Dispersione (dm³/h — UNI 11137)',
                  value: pg.dispersione_dm3h,
                  inputMode: 'decimal',
                  placeholder: '____ (≤ 1,0 idoneo)',
                  onChange: (v) => updateNested('prova_gas', 'dispersione_dm3h', v),
                })}
                {renderInput({
                  id: 'pg-vol',
                  label: 'Volume interno impianto (dm³)',
                  value: pg.volume_impianto_dm3,
                  inputMode: 'decimal',
                  placeholder: '____',
                  onChange: (v) => updateNested('prova_gas', 'volume_impianto_dm3', v),
                })}
              </div>

              <div style={{ marginTop: 14 }}>
                <span className="field-label">Esito verifica tenuta</span>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {[
                    { id: '', label: '____ (in loco)' },
                    { id: 'idoneo', label: 'Positivo — Idoneo' },
                    ...(pg.norma === 'uni_11137'
                      ? [{ id: 'idoneo_temporaneo', label: 'Idoneo temporaneamente (30 gg)' }]
                      : []),
                    { id: 'non_idoneo', label: 'Negativo — Non idoneo' },
                  ].map((opt) => (
                    <button
                      key={opt.id || 'blank'}
                      type="button"
                      className={`chip ${pg.esito === opt.id ? 'is-chip-selected' : ''}`}
                      onClick={() => updateNested('prova_gas', 'esito', opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <CollapsibleExtra
                title="Altre informazioni prova (Strumento, Taratura, Durate, Note)"
                summary={pg.strumento_marca_modello || 'Manometro / Cercafughe'}
                isOpen={openExtras.dettagli}
                onToggle={() => toggleExtra('dettagli')}
              >
                <div className="grid-3">
                  {renderInput({
                    id: 'pg-str',
                    label: 'Strumento (Marca / Modello)',
                    value: pg.strumento_marca_modello,
                    placeholder: 'Es. Testo 324 / Manometro U',
                    onChange: (v) => updateNested('prova_gas', 'strumento_marca_modello', v),
                  })}
                  {renderInput({
                    id: 'pg-smat',
                    label: 'Matricola strumento',
                    value: pg.strumento_matricola,
                    onChange: (v) => updateNested('prova_gas', 'strumento_matricola', v),
                  })}
                  {renderInput({
                    id: 'pg-star',
                    label: 'Scadenza taratura',
                    type: 'date',
                    value: pg.strumento_taratura,
                    onChange: (v) => updateNested('prova_gas', 'strumento_taratura', v),
                  })}
                  {renderInput({
                    id: 'pg-tstab',
                    label: 'Durata stabilizzazione (min)',
                    value: pg.durata_stabilizzazione_min,
                    inputMode: 'numeric',
                    onChange: (v) => updateNested('prova_gas', 'durata_stabilizzazione_min', v),
                  })}
                  {renderInput({
                    id: 'pg-tprov',
                    label: 'Durata prova (min)',
                    value: pg.durata_prova_min,
                    inputMode: 'numeric',
                    onChange: (v) => updateNested('prova_gas', 'durata_prova_min', v),
                  })}
                </div>
                <div className="field" style={{ marginTop: 10 }}>
                  <label className="field-label" htmlFor="pg-note">
                    Note tecniche (vuoto = righe a penna)
                  </label>
                  <textarea
                    id="pg-note"
                    className="textarea"
                    rows={2}
                    value={pg.note || ''}
                    onChange={(e) => updateNested('prova_gas', 'note', e.target.value)}
                  />
                </div>
              </CollapsibleExtra>
            </div>
          ) : null}

          {/* ==================== FORM 2: ALLEGATO I/40 ==================== */}
          {activeVerbale.tipo === 'allegato_i40' ? (
            <div className="panel">
              <div className="panel-head">
                <div>
                  <div className="eyebrow">Delibera ARERA 40/2014/R/gas</div>
                  <h2 className="panel-title">Attestazione Corretta Esecuzione — Allegato I/40</h2>
                </div>
              </div>

              <div className="grid-3">
                {renderInput({
                  id: 'i40-pdr',
                  label: 'Codice PDR (14 cifre)',
                  value: i40.pdr,
                  placeholder: '0161...',
                  onChange: (v) => updateNested('i40', 'pdr', v),
                })}
                {renderInput({
                  id: 'i40-vend',
                  label: 'Società di Vendita Gas',
                  value: i40.venditore_nome,
                  placeholder: 'Es. Eni Plenitude / Enel / Acea',
                  onChange: (v) => updateNested('i40', 'venditore_nome', v),
                })}
                {renderInput({
                  id: 'i40-prat',
                  label: 'Codice Pratica / Rintracciabilità',
                  value: i40.codice_pratica,
                  onChange: (v) => updateNested('i40', 'codice_pratica', v),
                })}
                {renderInput({
                  id: 'i40-kw',
                  label: 'Portata termica complessiva (kW)',
                  value: i40.portata_termica_kw,
                  inputMode: 'decimal',
                  placeholder: 'Es. 24 (se > 50 kW serve progetto)',
                  onChange: (v) => updateNested('i40', 'portata_termica_kw', v),
                })}
                {renderInput({
                  id: 'i40-norme',
                  label: 'Norme tecniche seguite',
                  value: i40.norme_seguite,
                  onChange: (v) => updateNested('i40', 'norme_seguite', v),
                })}
              </div>

              <div className="grid-2" style={{ marginTop: 14 }}>
                <div>
                  <span className="field-label">Tipologia impianto gas</span>
                  <div className="chip-row" style={{ marginTop: 6 }}>
                    {[
                      { id: 'nuovo', label: 'Nuovo impianto' },
                      { id: 'modificato', label: 'Modificato' },
                      { id: 'trasformato', label: 'Trasformato' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`chip ${i40.tipo_intervento === t.id ? 'is-chip-selected' : ''}`}
                        onClick={() => updateNested('i40', 'tipo_intervento', t.id)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="field-label">Esecuzione lavori</span>
                  <div className="chip-row" style={{ marginTop: 6 }}>
                    <button
                      type="button"
                      className={`chip ${i40.opzione_esecuzione === 'A' ? 'is-chip-selected' : ''}`}
                      onClick={() => updateNested('i40', 'opzione_esecuzione', 'A')}
                    >
                      Opzione A — Eseguito in proprio
                    </button>
                    <button
                      type="button"
                      className={`chip ${i40.opzione_esecuzione === 'B' ? 'is-chip-selected' : ''}`}
                      onClick={() => updateNested('i40', 'opzione_esecuzione', 'B')}
                    >
                      Opzione B — Eseguito da terzi / verifica
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 14 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(i40.attesa_gas_prove_finali)}
                    onChange={(e) => updateNested('i40', 'attesa_gas_prove_finali', e.target.checked)}
                  />
                  <strong>Prove finali di funzionamento rinviate all’attivazione della fornitura gas</strong>{' '}
                  (standard Delibera 40/14)
                </label>
              </div>

              <CollapsibleExtra
                title="Allegati tecnici Delibera 40/14, Di.Co. già emessa e Note"
                summary="Materiali, Schema, Visura camerale"
                isOpen={openExtras.dettagli}
                onToggle={() => toggleExtra('dettagli')}
              >
                <div className="grid-2" style={{ gap: 8, marginBottom: 12 }}>
                  {[
                    ['relazione_materiali', 'Relazione tipologie materiali'],
                    ['schema_impianto', 'Schema dell’impianto gas realizzato'],
                    ['visura_camerale', 'Copia visura / requisiti tecnico-professionali'],
                    ['progetto', 'Progetto professionista (> 50 kW)'],
                    ['dico_precedenti', 'Riferimento a Di.Co. precedenti'],
                    ['dichiarazione_rispondenza', 'Dichiarazione di Rispondenza (Di.Ri.)'],
                  ].map(([k, lbl]) => (
                    <label key={k} className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(i40.allegati?.[k])}
                        onChange={(e) => updateDeep('i40', 'allegati', k, e.target.checked)}
                      />
                      {lbl}
                    </label>
                  ))}
                </div>

                <div className="grid-2">
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(i40.dico_gia_emessa)}
                        onChange={(e) => updateNested('i40', 'dico_gia_emessa', e.target.checked)}
                      />
                      Cita Di.Co. già emessa
                    </label>
                  </div>
                  {i40.dico_gia_emessa
                    ? renderInput({
                        id: 'i40-dico-dt',
                        label: 'Data Di.Co.',
                        type: 'date',
                        value: i40.dico_data,
                        onChange: (v) => updateNested('i40', 'dico_data', v),
                      })
                    : null}
                </div>

                <div className="field" style={{ marginTop: 10 }}>
                  <label className="field-label" htmlFor="i40-note">
                    Note aggiuntive
                  </label>
                  <input
                    id="i40-note"
                    className="input"
                    value={i40.note || ''}
                    onChange={(e) => updateNested('i40', 'note', e.target.value)}
                  />
                </div>
              </CollapsibleExtra>
            </div>
          ) : null}

          {/* ==================== FORM 3: COLLAUDO E FINE LAVORI ==================== */}
          {activeVerbale.tipo === 'collaudo' ? (
            <div className="panel">
              <div className="panel-head">
                <div>
                  <div className="eyebrow">Consegna Impianto &amp; Chiusura Cantiere</div>
                  <h2 className="panel-title">Verbale di Collaudo e Fine Lavori</h2>
                </div>
              </div>

              {renderInput({
                id: 'col-ogg',
                label: 'Oggetto delle opere realizzate',
                value: col.oggetto_lavori,
                placeholder: 'Es. Fornitura e posa impianto idrico-sanitario e climatizzazione',
                onChange: (v) => updateNested('collaudo', 'oggetto_lavori', v),
              })}

              <div className="grid-3" style={{ marginTop: 12 }}>
                {renderInput({
                  id: 'col-dl',
                  label: 'Direzione Lavori (opzionale)',
                  value: col.direzione_lavori,
                  placeholder: 'Es. Arch. / Geom. …',
                  onChange: (v) => updateNested('collaudo', 'direzione_lavori', v),
                })}
                {renderInput({
                  id: 'col-ini',
                  label: 'Data inizio lavori',
                  type: 'date',
                  value: col.data_inizio_lavori,
                  onChange: (v) => updateNested('collaudo', 'data_inizio_lavori', v),
                })}
                {renderInput({
                  id: 'col-fin',
                  label: 'Data fine lavori',
                  type: 'date',
                  value: col.data_fine_lavori,
                  onChange: (v) => updateNested('collaudo', 'data_fine_lavori', v),
                })}
              </div>

              <div style={{ marginTop: 14 }}>
                <span className="field-label">Prove funzionali eseguite (lascia ____ per barrare sul posto)</span>
                <div className="stack-sm" style={{ marginTop: 6 }}>
                  {PROVE_COLLAUDO_CHECKLIST.map((p) => (
                    <div
                      key={p.key}
                      className="row-between section-card"
                      style={{ padding: '8px 12px', gap: 10, flexWrap: 'wrap' }}
                    >
                      <span>{p.label}</span>
                      <TriSelector
                        value={col.prove?.[p.key] || ''}
                        onChange={(v) => updateDeep('collaudo', 'prove', p.key, v)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ marginTop: 14 }}>
                <span className="field-label">Esito accettazione lavori</span>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {[
                    { id: '', label: '____ (in loco)' },
                    { id: 'senza_riserve', label: 'Accettato senza riserve' },
                    { id: 'con_riserve', label: 'Accettato con riserve' },
                  ].map((opt) => (
                    <button
                      key={opt.id || 'blank'}
                      type="button"
                      className={`chip ${col.accettazione === opt.id ? 'is-chip-selected' : ''}`}
                      onClick={() => updateNested('collaudo', 'accettazione', opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <CollapsibleExtra
                title="Documenti consegnati, Svincolo saldo finale e Riserve"
                summary={col.svincolo_saldo ? 'Clausola svincolo saldo attiva' : 'Opzionale'}
                isOpen={openExtras.dettagli}
                onToggle={() => toggleExtra('dettagli')}
              >
                <div className="stack-sm" style={{ gap: 6, marginBottom: 12 }}>
                  <span className="field-label">Documentazione consegnata</span>
                  {DOCUMENTI_CONSEGNATI_CHECKLIST.map((d) => (
                    <label key={d.key} className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(col.documenti?.[d.key])}
                        onChange={(e) => updateDeep('collaudo', 'documenti', d.key, e.target.checked)}
                      />
                      {d.label}
                    </label>
                  ))}
                </div>

                <div className="grid-2" style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(col.svincolo_saldo)}
                        onChange={(e) => updateNested('collaudo', 'svincolo_saldo', e.target.checked)}
                      />
                      Includi autorizzazione svincolo saldo finale lavori
                    </label>
                  </div>
                  {col.svincolo_saldo
                    ? renderInput({
                        id: 'col-saldo',
                        label: 'Importo saldo (€, opzionale)',
                        value: col.importo_saldo,
                        inputMode: 'decimal',
                        placeholder: 'Es. 2.400,00',
                        onChange: (v) => updateNested('collaudo', 'importo_saldo', v),
                      })
                    : null}
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label className="field-label" htmlFor="col-ris">
                      Eventuali riserve / prescrizioni (vuoto = righe a penna)
                    </label>
                    <textarea
                      id="col-ris"
                      className="textarea"
                      rows={2}
                      value={col.riserve_note || ''}
                      onChange={(e) => updateNested('collaudo', 'riserve_note', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="col-note">
                      Note finali
                    </label>
                    <textarea
                      id="col-note"
                      className="textarea"
                      rows={2}
                      value={col.note_finali || ''}
                      onChange={(e) => updateNested('collaudo', 'note_finali', e.target.value)}
                    />
                  </div>
                </div>
              </CollapsibleExtra>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ==================== TAB 2: ANTEPRIMA & STAMPA ==================== */}
      {activeTab === 'preview' ? (
        <div className="doc-frame">
          <VerbaliPrintPreview verbale={activeVerbale} issuer={issuer} />
        </div>
      ) : null}
    </div>
  );
}