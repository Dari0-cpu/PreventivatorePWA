// frontend/src/interventi/InterventoView.jsx
import React, { useMemo, useRef, useState } from 'react';
import {
  AMBITI_IMPIANTO,
  CAUSALI_FGAS,
  CONTROLLI_SICUREZZA,
  ESITI_INTERVENTO,
  GWP_MAP,
  PRESET_INTERVENTI,
  STATI_PAGAMENTO,
  TIPOLOGIE_INTERVENTO,
  buildWhatsappSummary,
  compressWorkPhoto,
  computeInterventoTotals,
  computeTco2Eq,
  createEmptyRicambio,
  getLastInterventoSyncError,
  saveTechSignature,
} from './interventoModel';
import { SignaturePad } from './SignaturePad';
import { InterventoPrintPreview } from './InterventoPrintPreview';
import { clientLabel, clientSubLabel } from '../quote/quoteModel';
import { formatCurrency, formatDate } from '../lib/format';

const TABS = [
  { id: 'lavoro', label: '1. Cliente & Lavoro' },
  { id: 'dettagli', label: '2. Ricambi, Controlli & F-Gas' },
  { id: 'firme', label: '3. Foto & Firme' },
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

export function InterventoView({
  interventi,
  activeIntervento,
  onChangeIntervento,
  onSelectIntervento,
  onNewIntervento,
  onSaveIntervento,
  onDeleteIntervento,
  onPrintIntervento,
  onScheduleFollowUp,
  onCreateQuoteFromIntervento,
  onCreateFgas,
  onCreateRaee,
  clients,
  issuer,
}) {
  const [activeTab, setActiveTab] = useState('lavoro');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [clientSuggestOpen, setClientSuggestOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  const [openExtras, setOpenExtras] = useState({
    impianto: false,
    fgas: Boolean(activeIntervento?.fgas?.attivo),
    economico: Boolean(activeIntervento?.economico?.mostra_in_stampa),
    prescrizioni: false,
  });

  const photoInputRef = useRef(null);
  const totals = useMemo(() => computeInterventoTotals(activeIntervento), [activeIntervento]);

  const toggleExtra = (key) => {
    setOpenExtras((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredInterventi = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return interventi;
    return interventi.filter((item) =>
      [
        item.rapporto_number,
        item.committente?.nome,
        item.ubicazione?.indirizzo,
        item.ubicazione?.comune,
        item.titolo_intervento,
        item.codice_catasto,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [interventi, search]);

  const clientSuggestions = useMemo(() => {
    const q = (activeIntervento.committente?.nome || '').trim().toLowerCase();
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
  }, [activeIntervento.committente?.nome, clients]);

  const updateField = (field, value) => {
    onChangeIntervento({ ...activeIntervento, [field]: value });
  };

  const updateNested = (section, field, value) => {
    onChangeIntervento({
      ...activeIntervento,
      [section]: { ...(activeIntervento[section] || {}), [field]: value },
    });
  };

  const showNotice = (msg) => {
    setSaveNotice(msg);
    window.setTimeout(() => setSaveNotice(''), 3000);
  };

  const handleSave = async () => {
    setSaveNotice('Salvataggio…');
    await onSaveIntervento(activeIntervento);
    const syncErr = getLastInterventoSyncError();
    showNotice(syncErr ? 'Salvato in locale' : 'Rapporto salvato');
  };

  const handleCopyWhatsapp = async () => {
    const text = buildWhatsappSummary(activeIntervento, issuer);
    try {
      await navigator.clipboard.writeText(text);
      showNotice('Riepilogo WhatsApp copiato!');
    } catch {
      window.prompt('Copia questo riepilogo per WhatsApp:', text);
    }
  };

  const applyClient = (clientData) => {
    onChangeIntervento({
      ...activeIntervento,
      committente: {
        ...(activeIntervento.committente || {}),
        nome: clientData.name || '',
        p_iva_cf: clientData.tax_id || clientData.vat || clientData.cf || '',
        indirizzo: clientData.address || '',
        cap: clientData.cap || '',
        comune: clientData.city || '',
        provincia: clientData.province || 'RM',
        telefono: clientData.phone || '',
        email: clientData.email || '',
      },
      nome_firmatario_cliente: activeIntervento.nome_firmatario_cliente || clientData.name || '',
    });
    setClientSuggestOpen(false);
  };

  const applyPreset = (preset) => {
    onChangeIntervento({
      ...activeIntervento,
      ambito: preset.ambito,
      tipologia: preset.tipologia,
      titolo_intervento: preset.titolo,
      lavoro_eseguito: preset.lavoro,
      controlli: {
        ...(activeIntervento.controlli || {}),
        ...preset.controlli,
      },
      fgas: {
        ...(activeIntervento.fgas || {}),
        attivo: Boolean(preset.fgasAttivo),
      },
    });
    if (preset.fgasAttivo) {
      setOpenExtras((prev) => ({ ...prev, fgas: true }));
    }
    showNotice(`Preset "${preset.label}" applicato`);
  };

  const setNowTime = (field) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    updateField(field, `${hh}:${mm}`);
  };

  const updateRicambio = (id, field, value) => {
    updateField(
      'materiali',
      (activeIntervento.materiali || []).map((row) =>
        row.id === id ? { ...row, [field]: value } : row,
      ),
    );
  };

  const removeRicambio = (id) => {
    updateField(
      'materiali',
      (activeIntervento.materiali || []).filter((row) => row.id !== id),
    );
  };

  const updateFgasFluido = (fluidoVal) => {
    const key = String(fluidoVal || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const mapped = GWP_MAP[key];
    onChangeIntervento({
      ...activeIntervento,
      fgas: {
        ...(activeIntervento.fgas || {}),
        fluido: fluidoVal,
        ...(mapped ? { gwp: String(mapped) } : {}),
      },
    });
  };

  const handleUploadPhotos = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setPhotoBusy(true);
    try {
      const processed = [];
      for (let i = 0; i < files.length; i += 1) {
        const ph = await compressWorkPhoto(files[i]);
        processed.push(ph);
      }
      updateField('photos', [...(activeIntervento.photos || []), ...processed]);
    } catch (err) {
      showNotice(err?.message || 'Errore caricamento foto');
    } finally {
      setPhotoBusy(false);
      event.target.value = '';
    }
  };

  const handleClientSignatureChange = (dataUrl) => {
    const nowStamp = dataUrl
      ? new Date().toLocaleString('it-IT', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    onChangeIntervento({
      ...activeIntervento,
      firma_cliente: dataUrl,
      data_firma_digitale: nowStamp,
    });
  };

  const tco2Aggiunti = computeTco2Eq(
    activeIntervento.fgas?.kg_aggiunti,
    activeIntervento.fgas?.fluido,
    activeIntervento.fgas?.gwp,
  );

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
              Archivio Rapporti ({interventi.length})
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onNewIntervento}>
              + Nuovo Rapporto
            </button>
            {saveNotice ? <span className="status-pill">{saveNotice}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave}>
              Salva Rapporto
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await onSaveIntervento(activeIntervento);
                onPrintIntervento();
              }}
            >
              Stampa / PDF
            </button>
          </div>
        </div>

        {/* AZIONI RAPIDE COLLEGATE */}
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
            Azioni rapide:
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyWhatsapp}>
            Copia testo WhatsApp
          </button>
          {onScheduleFollowUp ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onScheduleFollowUp(activeIntervento)}
            >
              {activeIntervento.fgas?.attivo
                ? 'Alert F-Gas / Follow-up in Calendario →'
                : 'Follow-up in Calendario →'}
            </button>
          ) : null}
          {onCreateQuoteFromIntervento ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onCreateQuoteFromIntervento(activeIntervento)}
            >
              Crea Preventivo →
            </button>
          ) : null}

          {onCreateFgas ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                await onSaveIntervento(activeIntervento);
                onCreateFgas(activeIntervento);
              }}
            >
              Scheda F-Gas →
            </button>
          ) : null}

          {onCreateRaee ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                await onSaveIntervento(activeIntervento);
                onCreateRaee(activeIntervento);
              }}
            >
              RAEE 1c1 →
            </button>
          ) : null}
        </div>

        {/* DRAWER ARCHIVIO */}
        {showArchiveDrawer ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca rapporto per numero, cliente, indirizzo o lavorazione…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredInterventi.length === 0 ? (
              <div className="small muted">Nessun rapporto di intervento in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredInterventi.map((item) => (
                  <div
                    key={item.id}
                    className={`dico-archive-item ${
                      item.id === activeIntervento.id ? 'is-selected' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="dico-archive-open"
                      onClick={() => {
                        onSelectIntervento(item);
                        setShowArchiveDrawer(false);
                      }}
                    >
                      <strong>Rapporto N° {item.rapporto_number || '—'}</strong>
                      <span>{item.committente?.nome || 'Cliente senza nome'}</span>
                      <small className="muted">
                        {formatDate(item.date)} · {item.titolo_intervento || 'Intervento tecnico'}
                        {item.firma_cliente ? ' · Firmato ✓' : ''}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="btn btn-icon btn-danger"
                      onClick={() => onDeleteIntervento(item.id)}
                      title="Elimina rapporto"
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
              {tab.id === 'dettagli' && (activeIntervento.materiali?.length || 0) > 0 ? (
                <span className="nav-badge">{activeIntervento.materiali.length}</span>
              ) : null}
              {tab.id === 'firme' &&
              ((activeIntervento.photos?.length || 0) > 0 || activeIntervento.firma_cliente) ? (
                <span className="nav-badge">
                  {(activeIntervento.photos?.length || 0) + (activeIntervento.firma_cliente ? 1 : 0)}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: CLIENTE, ORARI & LAVORO ==================== */}
      {activeTab === 'lavoro' ? (
        <div className="stack-md">
          {/* PRESET RAPIDI */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Compilazione rapida in cantiere</div>
                <h2 className="panel-title">Modelli rapidi di intervento</h2>
                <p className="panel-sub">
                  Tocca un modello per precompilare ambito, descrizione lavoro e controlli tipici (poi
                  puoi modificare liberamente tutto).
                </p>
              </div>
            </div>
            <div className="chip-row">
              {PRESET_INTERVENTI.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="chip"
                  onClick={() => applyPreset(preset)}
                >
                  + {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* ESTREMI E CLIENTE */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 1 · Anagrafica &amp; Tempi</div>
                <h2 className="panel-title">Cliente, Luogo e Orario Intervento</h2>
              </div>
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'int-num',
                label: 'N° Rapporto',
                value: activeIntervento.rapporto_number,
                onChange: (v) => updateField('rapporto_number', v),
              })}
              {renderInput({
                id: 'int-date',
                label: 'Data intervento',
                type: 'date',
                value: activeIntervento.date,
                onChange: (v) => updateField('date', v),
              })}
              {renderInput({
                id: 'int-tec',
                label: 'Tecnico esecutore',
                value: activeIntervento.tecnico_nome,
                onChange: (v) => updateField('tecnico_nome', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              <div className="field">
                <div className="row-between" style={{ marginBottom: 4 }}>
                  <label className="field-label" htmlFor="int-ora-a" style={{ margin: 0 }}>
                    Ora arrivo
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '1px 6px', fontSize: 11 }}
                    onClick={() => setNowTime('ora_arrivo')}
                  >
                    Adesso
                  </button>
                </div>
                <input
                  id="int-ora-a"
                  className="input"
                  type="time"
                  value={activeIntervento.ora_arrivo || ''}
                  onChange={(e) => updateField('ora_arrivo', e.target.value)}
                />
              </div>

              <div className="field">
                <div className="row-between" style={{ marginBottom: 4 }}>
                  <label className="field-label" htmlFor="int-ora-p" style={{ margin: 0 }}>
                    Ora partenza
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '1px 6px', fontSize: 11 }}
                    onClick={() => setNowTime('ora_partenza')}
                  >
                    Adesso
                  </button>
                </div>
                <input
                  id="int-ora-p"
                  className="input"
                  type="time"
                  value={activeIntervento.ora_partenza || ''}
                  onChange={(e) => updateField('ora_partenza', e.target.value)}
                />
              </div>

              {renderInput({
                id: 'int-ore-man',
                label: `Ore lavorate ${
                  totals.autoHours > 0 ? `(auto: ${totals.autoHours} h)` : '(auto da orari)'
                }`,
                value: activeIntervento.ore_lavorate_manuali,
                inputMode: 'decimal',
                placeholder: totals.autoHours > 0 ? String(totals.autoHours) : 'Es. 1.5',
                onChange: (v) => updateField('ore_lavorate_manuali', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              <div className="field suggest-wrap">
                <label className="field-label" htmlFor="int-cli-nome">
                  Cliente / Ragione Sociale (rubrica)
                </label>
                <input
                  id="int-cli-nome"
                  className="input"
                  autoComplete="off"
                  value={activeIntervento.committente?.nome || ''}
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
                id: 'int-cli-tel',
                label: 'Telefono cliente',
                value: activeIntervento.committente?.telefono,
                inputMode: 'tel',
                onChange: (v) => updateNested('committente', 'telefono', v),
              })}
              {renderInput({
                id: 'int-cli-addr',
                label: 'Indirizzo cliente',
                value: activeIntervento.committente?.indirizzo,
                onChange: (v) => updateNested('committente', 'indirizzo', v),
              })}
              {renderInput({
                id: 'int-cli-com',
                label: 'Comune',
                value: activeIntervento.committente?.comune,
                placeholder: 'Guidonia Montecelio / Roma',
                onChange: (v) => updateNested('committente', 'comune', v),
              })}
              {renderInput({
                id: 'int-cli-cf',
                label: 'P.IVA / Codice Fiscale',
                value: activeIntervento.committente?.p_iva_cf,
                onChange: (v) => updateNested('committente', 'p_iva_cf', v),
              })}
              {renderInput({
                id: 'int-cli-mail',
                label: 'Email / PEC',
                value: activeIntervento.committente?.email,
                type: 'email',
                onChange: (v) => updateNested('committente', 'email', v),
              })}
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeIntervento.same_ubicazione)}
                  onChange={(e) => updateField('same_ubicazione', e.target.checked)}
                />
                Il luogo di intervento coincide con l’indirizzo del cliente
              </label>
            </div>

            {!activeIntervento.same_ubicazione ? (
              <div className="grid-3" style={{ marginTop: 10 }}>
                {renderInput({
                  id: 'int-ub-via',
                  label: 'Via / Piazza intervento',
                  value: activeIntervento.ubicazione?.indirizzo,
                  onChange: (v) => updateNested('ubicazione', 'indirizzo', v),
                })}
                {renderInput({
                  id: 'int-ub-civ',
                  label: 'Civico',
                  value: activeIntervento.ubicazione?.civico,
                  onChange: (v) => updateNested('ubicazione', 'civico', v),
                })}
                {renderInput({
                  id: 'int-ub-com',
                  label: 'Comune intervento',
                  value: activeIntervento.ubicazione?.comune,
                  onChange: (v) => updateNested('ubicazione', 'comune', v),
                })}
                {renderInput({
                  id: 'int-ub-sc',
                  label: 'Scala',
                  value: activeIntervento.ubicazione?.scala,
                  onChange: (v) => updateNested('ubicazione', 'scala', v),
                })}
                {renderInput({
                  id: 'int-ub-p',
                  label: 'Piano',
                  value: activeIntervento.ubicazione?.piano,
                  onChange: (v) => updateNested('ubicazione', 'piano', v),
                })}
                {renderInput({
                  id: 'int-ub-int',
                  label: 'Interno',
                  value: activeIntervento.ubicazione?.interno,
                  onChange: (v) => updateNested('ubicazione', 'interno', v),
                })}
              </div>
            ) : null}

            {/* SEZIONE ESPANDIBILE: ALTRE INFO IMPIANTO, CATASTO E APPARECCHIO */}
            <CollapsibleExtra
              title="Altre informazioni (Apparecchio, Catasto Lazio, 2° Tecnico, Referente)"
              summary={
                [
                  activeIntervento.apparecchio?.marca || '',
                  activeIntervento.codice_catasto
                    ? `Catasto ${activeIntervento.codice_catasto}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Opzionale'
              }
              isOpen={openExtras.impianto}
              onToggle={() => toggleExtra('impianto')}
            >
              <div className="grid-3">
                {renderInput({
                  id: 'int-catasto',
                  label: 'Codice Catasto Impianto (Lazio)',
                  value: activeIntervento.codice_catasto,
                  onChange: (v) => updateField('codice_catasto', v),
                })}
                {renderInput({
                  id: 'int-lib-rif',
                  label: 'Rif. Libretto Impianto N°',
                  value: activeIntervento.source_libretto_number,
                  onChange: (v) => updateField('source_libretto_number', v),
                })}
                {renderInput({
                  id: 'int-num-tec',
                  label: 'N° Tecnici presenti',
                  value: activeIntervento.num_tecnici,
                  inputMode: 'numeric',
                  onChange: (v) => updateField('num_tecnici', v),
                })}
                {renderInput({
                  id: 'int-tec2',
                  label: 'Eventuale 2° Tecnico / Aiutante',
                  value: activeIntervento.secondo_tecnico,
                  onChange: (v) => updateField('secondo_tecnico', v),
                })}
                {renderInput({
                  id: 'int-ref-loco',
                  label: 'Referente in loco (es. inquilino)',
                  value: activeIntervento.referente_loco,
                  onChange: (v) => updateField('referente_loco', v),
                })}
                {renderInput({
                  id: 'int-tel-loco',
                  label: 'Telefono referente in loco',
                  value: activeIntervento.telefono_loco,
                  inputMode: 'tel',
                  onChange: (v) => updateField('telefono_loco', v),
                })}
                {renderInput({
                  id: 'int-app-tipo',
                  label: 'Apparecchio interessato (tipo)',
                  value: activeIntervento.apparecchio?.tipo,
                  placeholder: 'Es. Caldaia murale / Clima Dual Split',
                  onChange: (v) => updateNested('apparecchio', 'tipo', v),
                })}
                {renderInput({
                  id: 'int-app-marca',
                  label: 'Marca apparecchio',
                  value: activeIntervento.apparecchio?.marca,
                  onChange: (v) => updateNested('apparecchio', 'marca', v),
                })}
                {renderInput({
                  id: 'int-app-mod',
                  label: 'Modello apparecchio',
                  value: activeIntervento.apparecchio?.modello,
                  onChange: (v) => updateNested('apparecchio', 'modello', v),
                })}
                {renderInput({
                  id: 'int-app-mat',
                  label: 'Matricola (S/N)',
                  value: activeIntervento.apparecchio?.matricola,
                  onChange: (v) => updateNested('apparecchio', 'matricola', v),
                })}
                {renderInput({
                  id: 'int-app-anno',
                  label: 'Anno',
                  value: activeIntervento.apparecchio?.anno,
                  inputMode: 'numeric',
                  onChange: (v) => updateNested('apparecchio', 'anno', v),
                })}
                {renderInput({
                  id: 'int-app-kw',
                  label: 'Potenza (kW)',
                  value: activeIntervento.apparecchio?.potenza_kw,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('apparecchio', 'potenza_kw', v),
                })}
              </div>
              <div style={{ marginTop: 10 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeIntervento.allegato_a_libretto)}
                    onChange={(e) => updateField('allegato_a_libretto', e.target.checked)}
                  />
                  Stampa dicitura «Allegato al Libretto di Impianto (Regione Lazio R.R. 30/2020)»
                </label>
              </div>
            </CollapsibleExtra>
          </div>

          {/* DESCRIZIONE INTERVENTO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 2 · Attività Svolta</div>
                <h2 className="panel-title">Tipologia, Difetto e Lavoro Eseguito</h2>
              </div>
            </div>

            <div className="grid-2" style={{ marginBottom: 12 }}>
              <div className="field">
                <label className="field-label" htmlFor="int-tipo">
                  Tipologia intervento
                </label>
                <select
                  id="int-tipo"
                  className="select"
                  value={activeIntervento.tipologia || 'riparazione_guasto'}
                  onChange={(e) => updateField('tipologia', e.target.value)}
                >
                  {TIPOLOGIE_INTERVENTO.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="int-ambito">
                  Ambito impianto (D.M. 37/08)
                </label>
                <select
                  id="int-ambito"
                  className="select"
                  value={activeIntervento.ambito || 'idrico'}
                  onChange={(e) => updateField('ambito', e.target.value)}
                >
                  {AMBITI_IMPIANTO.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {renderInput({
              id: 'int-titolo',
              label: 'Oggetto breve intervento',
              value: activeIntervento.titolo_intervento,
              placeholder: 'Es. Sostituzione flessibili e valvola di carico bagno',
              onChange: (v) => updateField('titolo_intervento', v),
            })}

            <div className="field" style={{ marginTop: 12 }}>
              <label className="field-label" htmlFor="int-difetto">
                Anomalia / Difetto segnalato (opzionale)
              </label>
              <textarea
                id="int-difetto"
                className="textarea"
                rows={2}
                placeholder="Es. Perdita d'acqua sotto il lavello cucina / Clima non raffredda…"
                value={activeIntervento.difetto_segnalato || ''}
                onChange={(e) => updateField('difetto_segnalato', e.target.value)}
              />
            </div>

            <div className="field" style={{ marginTop: 12 }}>
              <label className="field-label" htmlFor="int-lavoro">
                Descrizione dettagliata del lavoro eseguito (vuoto = righe a penna in stampa)
              </label>
              <textarea
                id="int-lavoro"
                className="textarea"
                rows={4}
                placeholder="Descrivi passo passo l’intervento eseguito…"
                value={activeIntervento.lavoro_eseguito || ''}
                onChange={(e) => updateField('lavoro_eseguito', e.target.value)}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 2: RICAMBI, CONTROLLI, F-GAS & ECONOMICO ==================== */}
      {activeTab === 'dettagli' ? (
        <div className="stack-md">
          {/* MATERIALI E RICAMBI */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 3 · Ricambi &amp; Materiali</div>
                <h2 className="panel-title">
                  Materiali Impiegati ({(activeIntervento.materiali || []).length})
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  updateField('materiali', [
                    ...(activeIntervento.materiali || []),
                    createEmptyRicambio(),
                  ])
                }
              >
                + Aggiungi materiale
              </button>
            </div>

            {(activeIntervento.materiali || []).length === 0 ? (
              <div className="stack-sm">
                <div className="small muted">Nessun materiale o ricambio aggiunto.</div>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeIntervento.stampa_righe_materiali_vuote)}
                    onChange={(e) =>
                      updateField('stampa_righe_materiali_vuote', e.target.checked)
                    }
                  />
                  Stampa comunque una tabella con 3 righe vuote da compilare a penna sul posto
                </label>
              </div>
            ) : (
              <div className="stack-sm">
                {activeIntervento.materiali.map((row) => (
                  <div key={row.id} className="section-card">
                    <div className="grid-3">
                      {renderInput({
                        id: `ric-desc-${row.id}`,
                        label: 'Descrizione materiale / ricambio',
                        value: row.descrizione,
                        placeholder: 'Es. Flessibile inox 1/2" F/F 40 cm',
                        onChange: (v) => updateRicambio(row.id, 'descrizione', v),
                      })}
                      {renderInput({
                        id: `ric-cod-${row.id}`,
                        label: 'Codice / Marca (opzionale)',
                        value: row.codice,
                        onChange: (v) => updateRicambio(row.id, 'codice', v),
                      })}
                      <div className="grid-3" style={{ gap: 6, alignItems: 'end' }}>
                        {renderInput({
                          id: `ric-qta-${row.id}`,
                          label: 'Q.tà',
                          value: row.quantita,
                          inputMode: 'decimal',
                          onChange: (v) => updateRicambio(row.id, 'quantita', v),
                        })}
                        {renderInput({
                          id: `ric-um-${row.id}`,
                          label: 'U.M.',
                          value: row.unita,
                          placeholder: 'pz / m',
                          onChange: (v) => updateRicambio(row.id, 'unita', v),
                        })}
                        {renderInput({
                          id: `ric-pu-${row.id}`,
                          label: '€ Unit.',
                          value: row.prezzo_unitario,
                          inputMode: 'decimal',
                          placeholder: 'Opz.',
                          onChange: (v) => updateRicambio(row.id, 'prezzo_unitario', v),
                        })}
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-danger"
                        onClick={() => removeRicambio(row.id)}
                      >
                        Rimuovi riga
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* VERIFICHE DI SICUREZZA */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 4 · Collaudo &amp; Sicurezza</div>
                <h2 className="panel-title">Verifiche Eseguite &amp; Esito</h2>
                <p className="panel-sub">
                  Lascia <strong>____</strong> sulle voci che barrerai a penna sul posto.
                </p>
              </div>
            </div>

            <div className="stack-sm">
              {CONTROLLI_SICUREZZA.map((c) => (
                <div
                  key={c.key}
                  className="row-between section-card"
                  style={{ padding: '9px 12px', gap: 10, flexWrap: 'wrap' }}
                >
                  <span>{c.label}</span>
                  <TriSelector
                    value={activeIntervento.controlli?.[c.key] || ''}
                    onChange={(v) => updateNested('controlli', c.key, v)}
                  />
                </div>
              ))}
            </div>

            <div style={{ marginTop: 14 }}>
              <span className="field-label">Esito finale dell’intervento</span>
              <div className="chip-row" style={{ marginTop: 6 }}>
                {ESITI_INTERVENTO.map((e) => (
                  <button
                    key={e.id || 'blank'}
                    type="button"
                    className={`chip ${activeIntervento.esito === e.id ? 'is-chip-selected' : ''}`}
                    onClick={() => updateField('esito', e.id)}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>

            {/* EXTRA 1: RACCOMANDAZIONI & PRESCRIZIONI */}
            <CollapsibleExtra
              title="Altre informazioni esito (Raccomandazioni, Prescrizioni sicurezza, Prossimo controllo)"
              summary={
                activeIntervento.prescrizioni_sicurezza
                  ? 'Prescrizioni presenti'
                  : activeIntervento.data_prossima_manutenzione
                    ? `Prossimo: ${formatDate(activeIntervento.data_prossima_manutenzione)}`
                    : 'Opzionale'
              }
              isOpen={openExtras.prescrizioni}
              onToggle={() => toggleExtra('prescrizioni')}
            >
              <div className="grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="int-racc">
                    Raccomandazioni (interventi consigliati non urgenti)
                  </label>
                  <textarea
                    id="int-racc"
                    className="textarea"
                    rows={2}
                    value={activeIntervento.raccomandazioni || ''}
                    onChange={(e) => updateField('raccomandazioni', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="int-presc">
                    Prescrizioni di sicurezza (carenze gravi / diffida d’uso)
                  </label>
                  <textarea
                    id="int-presc"
                    className="textarea"
                    rows={2}
                    value={activeIntervento.prescrizioni_sicurezza || ''}
                    onChange={(e) => updateField('prescrizioni_sicurezza', e.target.value)}
                  />
                </div>
              </div>
              <div className="grid-2" style={{ marginTop: 10 }}>
                {renderInput({
                  id: 'int-next-man',
                  label: 'Data prossimo controllo / manutenzione consigliata',
                  type: 'date',
                  value: activeIntervento.data_prossima_manutenzione,
                  onChange: (v) => updateField('data_prossima_manutenzione', v),
                })}
              </div>
            </CollapsibleExtra>

            {/* EXTRA 2: MOVIMENTAZIONE F-GAS */}
            <CollapsibleExtra
              title="Sezione F-Gas (Rabbocchi, Recupero gas e Banca Dati D.P.R. 146/2018)"
              summary={
                activeIntervento.fgas?.attivo
                  ? `ATTIVA · ${activeIntervento.fgas.fluido || 'Gas'}${
                      tco2Aggiunti ? ` (${tco2Aggiunti} tCO₂eq)` : ''
                    }`
                  : 'Non attiva'
              }
              isOpen={openExtras.fgas}
              onToggle={() => toggleExtra('fgas')}
            >
              <div style={{ marginBottom: 12 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeIntervento.fgas?.attivo)}
                    onChange={(e) => updateNested('fgas', 'attivo', e.target.checked)}
                  />
                  <strong>Includi riquadro Movimentazione F-Gas nel Rapporto PDF</strong>
                </label>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label className="field-label" htmlFor="int-fgas-caus">
                    Causale intervento F-Gas
                  </label>
                  <select
                    id="int-fgas-caus"
                    className="select"
                    value={activeIntervento.fgas?.causale || CAUSALI_FGAS[0]}
                    onChange={(e) => updateNested('fgas', 'causale', e.target.value)}
                  >
                    {CAUSALI_FGAS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                {renderInput({
                  id: 'int-fgas-fluido',
                  label: 'Refrigerante (es. R32, R410A)',
                  value: activeIntervento.fgas?.fluido,
                  onChange: updateFgasFluido,
                })}
                {renderInput({
                  id: 'int-fgas-gwp',
                  label: 'GWP (auto)',
                  value: activeIntervento.fgas?.gwp,
                  inputMode: 'numeric',
                  onChange: (v) => updateNested('fgas', 'gwp', v),
                })}
                {renderInput({
                  id: 'int-fgas-add',
                  label: 'Kg aggiunti / rabboccati',
                  value: activeIntervento.fgas?.kg_aggiunti,
                  inputMode: 'decimal',
                  placeholder: 'Es. 0.45',
                  onChange: (v) => updateNested('fgas', 'kg_aggiunti', v),
                })}
                {renderInput({
                  id: 'int-fgas-rec',
                  label: 'Kg recuperati',
                  value: activeIntervento.fgas?.kg_recuperati,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('fgas', 'kg_recuperati', v),
                })}
                {renderInput({
                  id: 'int-fgas-tot',
                  label: 'Carica totale macchina (kg)',
                  value: activeIntervento.fgas?.carica_totale_kg,
                  inputMode: 'decimal',
                  onChange: (v) => updateNested('fgas', 'carica_totale_kg', v),
                })}
                {renderInput({
                  id: 'int-fgas-pat',
                  label: 'N° Patentino F-Gas Tecnico',
                  value: activeIntervento.fgas?.patentino_fgas,
                  onChange: (v) => updateNested('fgas', 'patentino_fgas', v),
                })}
              </div>

              <div className="chip-row" style={{ marginTop: 10 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeIntervento.fgas?.fornito_da_terzi)}
                    onChange={(e) => updateNested('fgas', 'fornito_da_terzi', e.target.checked)}
                  />
                  Gas fornito dal cliente / terzi
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeIntervento.fgas?.trasmesso_banca_dati)}
                    onChange={(e) =>
                      updateNested('fgas', 'trasmesso_banca_dati', e.target.checked)
                    }
                  />
                  Già caricato su Banca Dati F-Gas (entro 30 gg)
                </label>
              </div>
            </CollapsibleExtra>

            {/* EXTRA 3: RIEPILOGO ECONOMICO OPZIONALE */}
            <CollapsibleExtra
              title="Riepilogo economico & Pagamento (opzionale — nascondibile in stampa)"
              summary={
                activeIntervento.economico?.mostra_in_stampa
                  ? totals.imponibile > 0
                    ? `Visibile in PDF · Tot. € ${formatCurrency(totals.totaleIvato)}`
                    : 'Visibile in PDF (importi ____)'
                  : 'Nascosto in stampa'
              }
              isOpen={openExtras.economico}
              onToggle={() => toggleExtra('economico')}
            >
              <div style={{ marginBottom: 12 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeIntervento.economico?.mostra_in_stampa)}
                    onChange={(e) =>
                      updateNested('economico', 'mostra_in_stampa', e.target.checked)
                    }
                  />
                  <strong>Mostra importi e riepilogo economico nel PDF</strong> (togli la spunta se
                  consegni il foglio a inquilino/portiere o sotto contratto)
                </label>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label className="field-label" htmlFor="int-stato-pag">
                    Stato / Modalità pagamento
                  </label>
                  <select
                    id="int-stato-pag"
                    className="select"
                    value={activeIntervento.economico?.stato_pagamento || 'da_fatturare'}
                    onChange={(e) => updateNested('economico', 'stato_pagamento', e.target.value)}
                  >
                    {STATI_PAGAMENTO.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                {renderInput({
                  id: 'int-chiam',
                  label: 'Diritto di chiamata (€)',
                  value: activeIntervento.economico?.diritto_chiamata,
                  inputMode: 'decimal',
                  placeholder: 'Es. 50',
                  onChange: (v) => updateNested('economico', 'diritto_chiamata', v),
                })}
                {renderInput({
                  id: 'int-tar-ora',
                  label: 'Tariffa oraria manodopera (€/h)',
                  value: activeIntervento.economico?.tariffa_oraria,
                  inputMode: 'decimal',
                  placeholder: 'Es. 45',
                  onChange: (v) => updateNested('economico', 'tariffa_oraria', v),
                })}
                <div className="field">
                  <label className="field-label" htmlFor="int-iva">
                    Aliquota IVA (%)
                  </label>
                  <select
                    id="int-iva"
                    className="select"
                    value={activeIntervento.economico?.iva_percentuale || '10'}
                    onChange={(e) => updateNested('economico', 'iva_percentuale', e.target.value)}
                  >
                    <option value="10">10% (Manutenzione residenziale)</option>
                    <option value="22">22% (Ordinaria / Commerciale)</option>
                    <option value="0">0% (Esente / Reverse Charge)</option>
                  </select>
                </div>
                {renderInput({
                  id: 'int-note-econ',
                  label: 'Note economiche',
                  value: activeIntervento.economico?.note_economiche,
                  placeholder: 'Es. Seguirà fattura elettronica',
                  onChange: (v) => updateNested('economico', 'note_economiche', v),
                })}
              </div>
            </CollapsibleExtra>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 3: FOTO PRIMA/DOPO & FIRME SU SCHERMO ==================== */}
      {activeTab === 'firme' ? (
        <div className="stack-md">
          {/* FIRME DIGITALI SU SCHERMO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Firme di Accettazione</div>
                <h2 className="panel-title">Firma su Schermo (Telefono / Tablet / PC)</h2>
                <p className="panel-sub">
                  Puoi far firmare subito il cliente col dito qui sotto oppure lasciare lo spazio
                  vuoto per firmare a penna sul foglio stampato.
                </p>
              </div>
            </div>

            <div className="grid-2" style={{ marginBottom: 12 }}>
              {renderInput({
                id: 'int-firmatario',
                label: 'Nome e Cognome di chi firma per il Cliente',
                value: activeIntervento.nome_firmatario_cliente,
                placeholder: activeIntervento.committente?.nome || 'Es. Rossi Mario',
                onChange: (v) => updateField('nome_firmatario_cliente', v),
              })}
              <div className="field" style={{ justifyContent: 'flex-end' }}>
                <label className="check" style={{ marginBottom: 8 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(activeIntervento.cliente_assente)}
                    onChange={(e) => updateField('cliente_assente', e.target.checked)}
                  />
                  Cliente assente al termine dell’intervento (firma differita)
                </label>
              </div>
            </div>

            <div className="stack-md">
              <SignaturePad
                label="Firma del Cliente / Responsabile"
                sublabel={
                  activeIntervento.data_firma_digitale
                    ? `Firmato il ${activeIntervento.data_firma_digitale}`
                    : 'Lascia vuoto se preferisci la firma a penna su carta'
                }
                value={activeIntervento.firma_cliente}
                disabled={Boolean(activeIntervento.cliente_assente)}
                onChange={handleClientSignatureChange}
              />

              <SignaturePad
                label="Firma del Tecnico Esecutore"
                sublabel={activeIntervento.tecnico_nome || 'CRI.MA. IMPIANTI S.R.L.'}
                value={activeIntervento.firma_tecnico}
                onChange={(url) => updateField('firma_tecnico', url)}
                extraActions={
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={!activeIntervento.firma_tecnico}
                    onClick={() => {
                      saveTechSignature(activeIntervento.firma_tecnico);
                      showNotice('Firma tecnico salvata come predefinita');
                    }}
                    title="Usa automaticamente questa firma sui prossimi rapporti"
                  >
                    Salva come predefinita
                  </button>
                }
              />
            </div>
          </div>

          {/* FOTO PRIMA / DOPO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Allegato Fotografico (Pagina 2 opzionale)</div>
                <h2 className="panel-title">
                  Foto Cantiere — Prima / Durante / Dopo ({(activeIntervento.photos || []).length})
                </h2>
                <p className="panel-sub">
                  Utili per documentare guasti, perdite o il lavoro finito. Se non carichi foto, il
                  rapporto resta su una singola pagina A4.
                </p>
              </div>
              <div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleUploadPhotos}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={photoBusy}
                  onClick={() => photoInputRef.current?.click()}
                >
                  {photoBusy ? 'Compressione…' : '+ Carica / Scatta foto'}
                </button>
              </div>
            </div>

            {(activeIntervento.photos || []).length === 0 ? (
              <div className="cal-day-empty">Nessuna foto allegata a questo intervento.</div>
            ) : (
              <div className="dico-photos-grid">
                {activeIntervento.photos.map((photo, idx) => (
                  <div key={photo.id} className="dico-photo-card">
                    <img src={photo.src} alt={photo.caption || `Foto ${idx + 1}`} />
                    <div className="chip-row" style={{ gap: 4 }}>
                      {['Prima', 'Durante', 'Dopo'].map((fase) => (
                        <button
                          key={fase}
                          type="button"
                          className={`chip ${photo.fase === fase ? 'is-chip-selected' : ''}`}
                          onClick={() =>
                            updateField(
                              'photos',
                              activeIntervento.photos.map((p) =>
                                p.id === photo.id ? { ...p, fase } : p,
                              ),
                            )
                          }
                        >
                          {fase}
                        </button>
                      ))}
                    </div>
                    <input
                      className="input"
                      placeholder={`Didascalia Foto ${idx + 1}`}
                      value={photo.caption || ''}
                      onChange={(e) =>
                        updateField(
                          'photos',
                          activeIntervento.photos.map((p) =>
                            p.id === photo.id ? { ...p, caption: e.target.value } : p,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-danger"
                      onClick={() =>
                        updateField(
                          'photos',
                          activeIntervento.photos.filter((p) => p.id !== photo.id),
                        )
                      }
                    >
                      Rimuovi
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 4: ANTEPRIMA & STAMPA ==================== */}
      {activeTab === 'preview' ? (
        <div className="doc-frame">
          <InterventoPrintPreview intervento={activeIntervento} issuer={issuer} />
        </div>
      ) : null}
    </div>
  );
}