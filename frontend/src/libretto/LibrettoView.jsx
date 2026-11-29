import React, { useMemo, useRef, useState } from 'react';
import {
  TERZO_RESPONSABILE_CRIMA,
  createEmptyResponsabile,
  DESTINAZIONI_USO_LAZIO,
  FLUIDI_UTENZE_PDC,
  GWP_MAP,
  PHOTO_BATCH_SIZE,
  QUALIFICHE_RESPONSABILE,
  SORGENTI_ESTERNE_PDC,
  TIPOLOGIE_CICLO_PDC,
  TIPOLOGIE_INTERVENTO_LIBRETTO,
  TIPOLOGIE_UNITA_INTERNA,
  UTILIZZI_ACCUMULO,
  analyzePhotoBatchWithGemini,
  compressNameplateImage,
  computeLibrettoTotals,
  createEmptyAccumulo,
  createEmptyCaldaia,
  createEmptyControllo,
  createEmptyMacchinaFrigo,
  createEmptyUnitaInterna,
  getLastLibrettoSyncError,
  mergeExtractedIntoLibretto,
} from './librettoModel';
import { LibrettoPrintPreview } from './LibrettoPrintPreview';
import { clientLabel, clientSubLabel } from '../quote/quoteModel';
import { formatDate } from '../lib/format';

const TABS = [
  { id: 'ident', label: '1. Dati & Responsabile' },
  { id: 'ai_photos', label: '2. Foto Targhette AI' },
  { id: 'machines', label: '3. Macchine & Schede' },
  { id: 'preview', label: '4. Anteprima & Stampa' },
];

function renderInputField({
  id,
  label,
  value,
  onChange,
  placeholder = '',
  type = 'text',
  inputMode,
}) {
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

function renderTextAreaField({ id, label, value, onChange, rows = 2, placeholder = '' }) {
  return (
    <div className="field">
      {label ? (
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
      ) : null}
      <textarea
        id={id}
        className="textarea"
        rows={rows}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function TipologiaComboField({
  id,
  label = 'Tipologia',
  value,
  onChange,
  options,
  placeholder = 'Scegli o scrivi…',
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="field suggest-wrap">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        autoComplete="off"
        value={value ?? ''}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 130)}
        onChange={(e) => onChange(e.target.value)}
      />
      {open ? (
        <div className="suggest" role="listbox">
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              className="suggest-item"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(opt);
                setOpen(false);
              }}
            >
              {opt}
              {opt === value ? <small>Attuale</small> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
export function LibrettoView({
  libretti,
  activeLibretto,
  onChangeLibretto,
  onSelectLibretto,
  onNewLibretto,
  onSaveLibretto,
  onDeleteLibretto,
  onPrintLibretto,
  onConvertToDico,
  onCreateRcee,
  onCreateRcee1,
  onCreateContratto,
  onCreateIntervento,
  onCreateFgas,
  onCreateRaee,
  clients,
  issuer,
}) {
  const [activeTab, setActiveTab] = useState('ident');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [clientSuggestOpen, setClientSuggestOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  const [queuedPhotos, setQueuedPhotos] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiProgress, setAiProgress] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiSummary, setAiSummary] = useState('');

  const [expandedMachines, setExpandedMachines] = useState({});

  const toggleMachineAdvanced = (id) => {
    setExpandedMachines((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const fileInputRef = useRef(null);
  const totals = useMemo(() => computeLibrettoTotals(activeLibretto), [activeLibretto]);

  const filteredLibretti = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return libretti;
    return libretti.filter((l) =>
      [
        l.libretto_number,
        l.codice_catasto,
        l.committente_nome,
        l.responsabile?.cognome,
        l.ubicazione?.indirizzo,
        l.ubicazione?.comune,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [libretti, search]);

  const clientSuggestions = useMemo(() => {
    const q = (activeLibretto.committente_nome || '').trim().toLowerCase();
    const pool = clients.filter((c) => c.name);
    const matches = q
      ? pool.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.city || '').toLowerCase().includes(q) ||
            (c.address || '').toLowerCase().includes(q),
        )
      : pool;
    return matches.slice(0, 5);
  }, [activeLibretto.committente_nome, clients]);

  const isSuggestOpen = clientSuggestOpen && clientSuggestions.length > 0;

  const updateField = (field, value) => {
    onChangeLibretto({ ...activeLibretto, [field]: value });
  };

  const updateNested = (section, field, value) => {
    onChangeLibretto({
      ...activeLibretto,
      [section]: { ...(activeLibretto[section] || {}), [field]: value },
    });
  };

const isCrimaResponsabile = (resp) =>
    resp?.p_iva === TERZO_RESPONSABILE_CRIMA.p_iva ||
    resp?.codice_fiscale === TERZO_RESPONSABILE_CRIMA.codice_fiscale;

  const handleSelectQualifica = (qualificaId) => {
    if (qualificaId === 'terzo_responsabile') {
      updateField('responsabile', { ...TERZO_RESPONSABILE_CRIMA });
      return;
    }
    const current = activeLibretto.responsabile || {};
    if (isCrimaResponsabile(current)) {
      updateField('responsabile', createEmptyResponsabile(qualificaId));
    } else {
      updateNested('responsabile', 'qualifica', qualificaId);
    }
  };

  const applyClientFromDirectory = (clientData) => {
    const rawName = String(clientData.name || '').trim();
    const isCompany =
      Boolean(clientData.vat || clientData.p_iva) ||
      /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|s\.?s\.?|immobiliare|condominio|soc\.|cooperativa|studio|impresa|ditta)\b/i.test(
        rawName,
      );

    const parts = rawName.split(/\s+/).filter(Boolean);
    const parsedNome = !isCompany && parts.length >= 2 ? parts[0] : '';
    const parsedCognome = !isCompany ? (parts.length >= 2 ? parts.slice(1).join(' ') : rawName) : '';

    const currentResp = activeLibretto.responsabile || {};
    const keepTerzo = currentResp.qualifica === 'terzo_responsabile';

    onChangeLibretto({
      ...activeLibretto,
      committente_nome: rawName,
      ubicazione: {
        ...activeLibretto.ubicazione,
        indirizzo: clientData.address || activeLibretto.ubicazione?.indirizzo || '',
        cap: clientData.cap || activeLibretto.ubicazione?.cap || '',
        comune: clientData.city || activeLibretto.ubicazione?.comune || '',
        provincia: clientData.province || activeLibretto.ubicazione?.provincia || 'RM',
      },
      responsabile: keepTerzo
        ? currentResp
        : createEmptyResponsabile(currentResp.qualifica || 'proprietario', {
            ragione_sociale: isCompany ? rawName : '',
            nome: parsedNome,
            cognome: parsedCognome,
            codice_fiscale: clientData.cf || clientData.codice_fiscale || '',
            p_iva: clientData.vat || clientData.p_iva || '',
            indirizzo: clientData.address || '',
            cap: clientData.cap || '',
            comune: clientData.city || '',
            provincia: clientData.province || 'RM',
            telefono: clientData.phone || clientData.telefono || '',
            email: clientData.email || '',
          }),
    });
    setClientSuggestOpen(false);
  };

  const copyUbicazioneToResponsabile = () => {
    const ub = activeLibretto.ubicazione || {};
    const fullVia = [ub.indirizzo, ub.civico].filter(Boolean).join(' ');
    updateField('responsabile', {
      ...(activeLibretto.responsabile || createEmptyResponsabile()),
      indirizzo: fullVia,
      cap: ub.cap || '',
      comune: ub.comune || '',
      provincia: ub.provincia || 'RM',
    });
  };

  const clearResponsabile = () => {
    const q = activeLibretto.responsabile?.qualifica;
    updateField(
      'responsabile',
      createEmptyResponsabile(q === 'terzo_responsabile' ? 'proprietario' : q || 'proprietario'),
    );
  };

const handleSave = async () => {
  setSaveNotice('Salvataggio…');
  await onSaveLibretto(activeLibretto);
  const syncErr = getLastLibrettoSyncError();
  setSaveNotice(syncErr ? `Salvato in locale (cloud: ${syncErr})` : 'Libretto salvato');
  window.setTimeout(() => setSaveNotice(''), 3500);
};

  const handleSelectNameplatePhotos = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setAiError('');
    setAiProgress(`Compressione di ${files.length} foto in corso…`);

    try {
      const compressed = [];
      for (let i = 0; i < files.length; i += 1) {
        const item = await compressNameplateImage(files[i]);
        compressed.push(item);
      }
      setQueuedPhotos((prev) => [...prev, ...compressed]);
      setAiProgress('');
    } catch (err) {
      setAiError(err?.message || 'Errore durante la lettura delle immagini.');
      setAiProgress('');
    } finally {
      event.target.value = '';
    }
  };

  const handleRunAiExtraction = async ({ onlyPending = true } = {}) => {
    const targets = onlyPending
      ? queuedPhotos.filter((p) => p.status === 'pending' || p.status === 'error')
      : queuedPhotos;

    if (!targets.length) {
      setAiError('Carica almeno una foto nuova (oppure premi "Rianalizza tutte").');
      return;
    }

    setIsAnalyzing(true);
    setAiError('');
    setAiSummary('');

    let workingLibretto = activeLibretto;
    let totalFrigoAdded = 0;
    let totalUiAdded = 0;
    let totalCaldaieAdded = 0;
    const totalBatches = Math.ceil(targets.length / PHOTO_BATCH_SIZE);

    try {
      for (let b = 0; b < totalBatches; b += 1) {
        const start = b * PHOTO_BATCH_SIZE;
        const batch = targets.slice(start, start + PHOTO_BATCH_SIZE);
        const batchIds = new Set(batch.map((item) => item.id));

        setAiProgress(
          `Analisi Gemini — blocco ${b + 1} di ${totalBatches} (foto ${start + 1}–${
            start + batch.length
          } di ${targets.length})…`,
        );

        setQueuedPhotos((prev) =>
          prev.map((p) => (batchIds.has(p.id) ? { ...p, status: 'processing', error: '' } : p)),
        );

        try {
          const extracted = await analyzePhotoBatchWithGemini(batch);
          const beforeFrigo = (workingLibretto.macchine_frigo || []).length;
          const beforeUi = (workingLibretto.unita_interne || []).length;
          const beforeCald = (workingLibretto.caldaie || []).length;

          workingLibretto = mergeExtractedIntoLibretto(workingLibretto, extracted);
          onChangeLibretto(workingLibretto);

          totalFrigoAdded += (workingLibretto.macchine_frigo || []).length - beforeFrigo;
          totalUiAdded += (workingLibretto.unita_interne || []).length - beforeUi;
          totalCaldaieAdded += (workingLibretto.caldaie || []).length - beforeCald;

          setQueuedPhotos((prev) =>
            prev.map((p) => (batchIds.has(p.id) ? { ...p, status: 'done', error: '' } : p)),
          );
        } catch (batchErr) {
          const msg = batchErr?.message || 'Errore sul blocco corrente.';
          setQueuedPhotos((prev) =>
            prev.map((p) => (batchIds.has(p.id) ? { ...p, status: 'error', error: msg } : p)),
          );
          setAiError(msg);
        }
      }

      setAiSummary(
        `Estrazione completata: +${totalFrigoAdded} macchine frigo/PdC, +${totalUiAdded} unità interne/split${
          totalCaldaieAdded ? `, +${totalCaldaieAdded} caldaie` : ''
        }. Puoi caricare altre targhette o controllare i dati nello Step 3.`,
      );
    } finally {
      setIsAnalyzing(false);
      setAiProgress('');
    }
  };

  const updateMacchinaGas = (id, gasValue) => {
    const gasKey = String(gasValue || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const mappedGwp = GWP_MAP[gasKey];
    updateField(
      'macchine_frigo',
      (activeLibretto.macchine_frigo || []).map((row) =>
        row.id === id
          ? {
              ...row,
              fluido_frigorigeno: gasValue,
              ...(mappedGwp ? { gwp: String(mappedGwp) } : {}),
            }
          : row,
      ),
    );
  };

  const updateListItem = (listKey, id, field, value) => {
    updateField(
      listKey,
      (activeLibretto[listKey] || []).map((row) =>
        row.id === id ? { ...row, [field]: value } : row,
      ),
    );
  };

  const SIGLA_PREFIX = {
    macchine_frigo: 'GF',
    unita_interne: 'UI',
    caldaie: 'GT',
    accumuli: 'AC',
  };

  const renumberList = (listKey, list) => {
    const prefix = SIGLA_PREFIX[listKey];
    if (!prefix) return list;
    const defaultPattern = new RegExp(`^${prefix}\\s*\\d+$`, 'i');
    return list.map((row, idx) => {
      const current = String(row.sigla || '').trim();
      return !current || defaultPattern.test(current)
        ? { ...row, sigla: `${prefix} ${idx + 1}` }
        : row;
    });
  };

  const removeListItem = (listKey, id) => {
    const filtered = (activeLibretto[listKey] || []).filter((row) => row.id !== id);
    updateField(listKey, renumberList(listKey, filtered));
  };

  const pendingPhotosCount = queuedPhotos.filter(
    (p) => p.status === 'pending' || p.status === 'error',
  ).length;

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
              Archivio Libretti ({libretti.length})
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setQueuedPhotos([]);
                setAiSummary('');
                setAiError('');
                onNewLibretto();
              }}
            >
              + Nuovo Libretto
            </button>
            {saveNotice ? <span className="status-pill">{saveNotice}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave}>
              Salva Libretto
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await onSaveLibretto(activeLibretto);
                onPrintLibretto();
              }}
            >
              Stampa / PDF Libretto
            </button>
          </div>
        </div>

        {/* GENERAZIONE RAPIDA DOCUMENTI DAL LIBRETTO */}
        {onConvertToDico ||
        onCreateRcee ||
        onCreateRcee1 ||
        onCreateContratto ||
        onCreateIntervento ||
        onCreateFgas ? (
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
              Genera da questo Libretto:
            </span>
            {onConvertToDico ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await onSaveLibretto(activeLibretto);
                  onConvertToDico(activeLibretto);
                }}
              >
                Trasforma in Di.Co. →
              </button>
            ) : null}

            {onCreateRcee1 ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await onSaveLibretto(activeLibretto);
                  onCreateRcee1(activeLibretto);
                }}
              >
                Crea RCEE Tipo 1 →
              </button>
            ) : null}

            {onCreateRcee ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await onSaveLibretto(activeLibretto);
                  onCreateRcee(activeLibretto);
                }}
              >
                Crea RCEE Tipo 2 →
              </button>
            ) : null}
            {onCreateContratto ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await onSaveLibretto(activeLibretto);
                  onCreateContratto(activeLibretto);
                }}
              >
                Contratto Manut. →
              </button>
            ) : null}

            {onCreateIntervento ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await onSaveLibretto(activeLibretto);
                  onCreateIntervento(activeLibretto);
                }}
              >
                Rapporto Intervento →
              </button>
            ) : null}

            {onCreateFgas ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await onSaveLibretto(activeLibretto);
                  onCreateFgas(activeLibretto);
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
                  await onSaveLibretto(activeLibretto);
                  onCreateRaee(activeLibretto);
                }}
              >
                RAEE 1c1 →
              </button>
            ) : null}
          </div>
        ) : null}


        {/* DRAWER ARCHIVIO */}
        {showArchiveDrawer ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca libretto per numero, catasto, cliente o comune…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredLibretti.length === 0 ? (
              <div className="small muted">Nessun libretto salvato in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredLibretti.map((item) => (
                  <div
                    key={item.id}
                    className={`dico-archive-item ${
                      item.id === activeLibretto.id ? 'is-selected' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="dico-archive-open"
                      onClick={() => {
                        onSelectLibretto(item);
                        setShowArchiveDrawer(false);
                      }}
                    >
                      <strong>Libretto N° {item.libretto_number || '—'}</strong>
                      <span>
                        {item.committente_nome || item.responsabile?.ragione_sociale || 'Senza nome'}
                      </span>
                      <small className="muted">
                        {formatDate(item.date)} ·{' '}
                        {item.ubicazione?.comune || item.ubicazione?.indirizzo || '—'}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="btn btn-icon btn-danger"
                      onClick={() => onDeleteLibretto(item.id)}
                      title="Elimina libretto"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* STEP IN ALTO */}
        <div className="dico-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`dico-tab ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
              {tab.id === 'ai_photos' && queuedPhotos.length > 0 ? (
                <span className="nav-badge">{queuedPhotos.length}</span>
              ) : null}
              {tab.id === 'machines' &&
              totals.countFrigo + totals.countUnitaInterne + totals.countCaldaie > 0 ? (
                <span className="nav-badge">
                  {totals.countFrigo + totals.countUnitaInterne + totals.countCaldaie}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>
  
      {/* ==================== STEP 1: IDENTIFICAZIONE & RESPONSABILE ==================== */}
      {activeTab === 'ident' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Scheda 1 · Sez. 1.6</div>
                <h2 className="panel-title">Responsabile dell’Impianto (Cliente)</h2>
                <p className="panel-sub">
                  Inserisci i dati del proprietario, occupante o amministratore (si compila in
                  automatico scegliendo il cliente dalla rubrica). Usa «Terzo Responsabile» solo in
                  caso di delega scritta a CRI.MA. IMPIANTI.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={copyUbicazioneToResponsabile}
                >
                  Copia indirizzo impianto
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearResponsabile}>
                  Svuota
                </button>
              </div>
            </div>

            <div className="chip-row" style={{ marginBottom: 14 }}>
              {QUALIFICHE_RESPONSABILE.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  className={`chip ${
                    activeLibretto.responsabile?.qualifica === q.id ? 'is-chip-selected' : ''
                  }`}
                  onClick={() => handleSelectQualifica(q.id)}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="grid-3">
              {renderInputField({
                id: 'lib-resp-cognome',
                label: 'Cognome (o Legale Rapp.)',
                value: activeLibretto.responsabile?.cognome || '',
                onChange: (v) => updateNested('responsabile', 'cognome', v),
                placeholder: 'Es. Rossi',
              })}
              {renderInputField({
                id: 'lib-resp-nome',
                label: 'Nome',
                value: activeLibretto.responsabile?.nome || '',
                onChange: (v) => updateNested('responsabile', 'nome', v),
                placeholder: 'Es. Mario',
              })}
              {renderInputField({
                id: 'lib-resp-cf',
                label: 'Codice Fiscale',
                value: activeLibretto.responsabile?.codice_fiscale || '',
                onChange: (v) => updateNested('responsabile', 'codice_fiscale', v.toUpperCase()),
                placeholder: 'Opzionale se azienda',
              })}
            </div>

            <div className="grid-2" style={{ marginTop: 12 }}>
              {renderInputField({
                id: 'lib-resp-rs',
                label: 'Ragione Sociale (se società / condominio)',
                value: activeLibretto.responsabile?.ragione_sociale || '',
                onChange: (v) => updateNested('responsabile', 'ragione_sociale', v),
                placeholder: 'Es. ABITARE 2003 IMMOBILIARE S.R.L.',
              })}
              {renderInputField({
                id: 'lib-resp-piva',
                label: 'Partita IVA',
                value: activeLibretto.responsabile?.p_iva || '',
                onChange: (v) => updateNested('responsabile', 'p_iva', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInputField({
                id: 'lib-resp-addr',
                label: 'Indirizzo',
                value: activeLibretto.responsabile?.indirizzo || '',
                onChange: (v) => updateNested('responsabile', 'indirizzo', v),
              })}
              {renderInputField({
                id: 'lib-resp-comune',
                label: 'Comune',
                value: activeLibretto.responsabile?.comune || '',
                onChange: (v) => updateNested('responsabile', 'comune', v),
              })}
              {renderInputField({
                id: 'lib-resp-cap',
                label: 'CAP',
                value: activeLibretto.responsabile?.cap || '',
                onChange: (v) => updateNested('responsabile', 'cap', v),
                inputMode: 'numeric',
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInputField({
                id: 'lib-resp-prov',
                label: 'Provincia',
                value: activeLibretto.responsabile?.provincia || '',
                onChange: (v) => updateNested('responsabile', 'provincia', v.toUpperCase()),
              })}
              {renderInputField({
                id: 'lib-resp-tel',
                label: 'Telefono',
                value: activeLibretto.responsabile?.telefono || '',
                onChange: (v) => updateNested('responsabile', 'telefono', v),
                inputMode: 'tel',
              })}
              {renderInputField({
                id: 'lib-resp-email',
                label: 'Email / PEC',
                value: activeLibretto.responsabile?.email || '',
                onChange: (v) => updateNested('responsabile', 'email', v),
                type: 'email',
              })}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Scheda 1 · Sez. 1.1 – 1.3 (Regione Lazio)</div>
                <h2 className="panel-title">Ubicazione Impianto, Catasto e Servizi</h2>
              </div>
            </div>

            <div className="grid-3">
              {renderInputField({
                id: 'lib-num',
                label: 'N° Libretto interno',
                value: activeLibretto.libretto_number,
                onChange: (v) => updateField('libretto_number', v),
              })}
              {renderInputField({
                id: 'lib-catasto',
                label: 'Codice Catasto Impianto (Lazio)',
                value: activeLibretto.codice_catasto || '',
                onChange: (v) => updateField('codice_catasto', v),
                placeholder: 'Opzionale / se già assegnato',
              })}
              {renderInputField({
                id: 'lib-date',
                label: 'Data compilazione',
                type: 'date',
                value: activeLibretto.date,
                onChange: (v) => updateField('date', v),
              })}
            </div>

            <div className="grid-2" style={{ marginTop: 12 }}>
              <div className="field suggest-wrap">
                <label className="field-label" htmlFor="lib-committente">
                  Committente / Utente (pesca dalla rubrica)
                </label>
                <input
                  id="lib-committente"
                  className="input"
                  autoComplete="off"
                  value={activeLibretto.committente_nome || ''}
                  placeholder="Es. Mario Rossi"
                  onChange={(e) => {
                    updateField('committente_nome', e.target.value);
                    setClientSuggestOpen(true);
                  }}
                  onFocus={() => setClientSuggestOpen(true)}
                  onBlur={() => window.setTimeout(() => setClientSuggestOpen(false), 130)}
                />
                {isSuggestOpen ? (
                  <div className="suggest" role="listbox">
                    {clientSuggestions.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        className="suggest-item"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyClientFromDirectory(c)}
                      >
                        {clientLabel(c)}
                        {clientSubLabel(c) ? <small>{clientSubLabel(c)}</small> : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="field">
                <label className="field-label" htmlFor="lib-dest">
                  Destinazione d’uso edificio
                </label>
                <select
                  id="lib-dest"
                  className="select"
                  value={activeLibretto.ubicazione?.destinazione_uso || DESTINAZIONI_USO_LAZIO[0]}
                  onChange={(e) => updateNested('ubicazione', 'destinazione_uso', e.target.value)}
                >
                  {DESTINAZIONI_USO_LAZIO.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInputField({
                id: 'lib-via',
                label: 'Indirizzo (Via / Piazza)',
                value: activeLibretto.ubicazione?.indirizzo || '',
                onChange: (v) => updateNested('ubicazione', 'indirizzo', v),
              })}
              {renderInputField({
                id: 'lib-civ',
                label: 'Civico',
                value: activeLibretto.ubicazione?.civico || '',
                onChange: (v) => updateNested('ubicazione', 'civico', v),
              })}
              {renderInputField({
                id: 'lib-comune',
                label: 'Comune',
                value: activeLibretto.ubicazione?.comune || '',
                onChange: (v) => updateNested('ubicazione', 'comune', v),
                placeholder: 'Guidonia Montecelio / Roma',
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInputField({
                id: 'lib-cap',
                label: 'CAP',
                value: activeLibretto.ubicazione?.cap || '',
                onChange: (v) => updateNested('ubicazione', 'cap', v),
                inputMode: 'numeric',
              })}
              {renderInputField({
                id: 'lib-prov',
                label: 'Provincia',
                value: activeLibretto.ubicazione?.provincia || 'RM',
                onChange: (v) => updateNested('ubicazione', 'provincia', v.toUpperCase()),
              })}
              {renderInputField({
                id: 'lib-forn',
                label: 'Fornitore energia',
                value: activeLibretto.ubicazione?.fornitore_energia || '',
                onChange: (v) => updateNested('ubicazione', 'fornitore_energia', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInputField({
                id: 'lib-scala',
                label: 'Scala',
                value: activeLibretto.ubicazione?.scala || '',
                onChange: (v) => updateNested('ubicazione', 'scala', v),
              })}
              {renderInputField({
                id: 'lib-piano',
                label: 'Piano',
                value: activeLibretto.ubicazione?.piano || '',
                onChange: (v) => updateNested('ubicazione', 'piano', v),
              })}
              {renderInputField({
                id: 'lib-interno',
                label: 'Interno',
                value: activeLibretto.ubicazione?.interno || '',
                onChange: (v) => updateNested('ubicazione', 'interno', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInputField({
                id: 'lib-fg',
                label: 'Catasto — Foglio',
                value: activeLibretto.ubicazione?.foglio || '',
                onChange: (v) => updateNested('ubicazione', 'foglio', v),
              })}
              {renderInputField({
                id: 'lib-part',
                label: 'Particella / Mappale',
                value: activeLibretto.ubicazione?.particella || '',
                onChange: (v) => updateNested('ubicazione', 'particella', v),
              })}
              {renderInputField({
                id: 'lib-sub',
                label: 'Subalterno',
                value: activeLibretto.ubicazione?.subalterno || '',
                onChange: (v) => updateNested('ubicazione', 'subalterno', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInputField({
                id: 'lib-pod',
                label: 'Codice POD (Elettrico)',
                value: activeLibretto.ubicazione?.pod || '',
                onChange: (v) => updateNested('ubicazione', 'pod', v),
                placeholder: 'IT001E...',
              })}
              {renderInputField({
                id: 'lib-pdr',
                label: 'Codice PDR (Gas, opzionale)',
                value: activeLibretto.ubicazione?.pdr || '',
                onChange: (v) => updateNested('ubicazione', 'pdr', v),
              })}
              {renderInputField({
                id: 'lib-vol',
                label: 'Volume lordo climatizzato (m³)',
                value: activeLibretto.ubicazione?.volume_lordo_m3 || '',
                onChange: (v) => updateNested('ubicazione', 'volume_lordo_m3', v),
                inputMode: 'decimal',
              })}
            </div>

            <div style={{ marginTop: 14 }}>
              <span className="field-label">Tipologia intervento &amp; Servizi</span>
              <div className="chip-row" style={{ marginTop: 6 }}>
                {TIPOLOGIE_INTERVENTO_LIBRETTO.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`chip ${
                      activeLibretto.tipologia_intervento === t.id ? 'is-chip-selected' : ''
                    }`}
                    onClick={() => updateField('tipologia_intervento', t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="chip-row" style={{ marginTop: 10 }}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeLibretto.servizi?.climatizzazione_estiva)}
                    onChange={(e) =>
                      updateNested('servizi', 'climatizzazione_estiva', e.target.checked)
                    }
                  />
                  Climatizzazione estiva
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeLibretto.servizi?.climatizzazione_invernale)}
                    onChange={(e) =>
                      updateNested('servizi', 'climatizzazione_invernale', e.target.checked)
                    }
                  />
                  Climatizzazione invernale
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeLibretto.servizi?.produzione_acs)}
                    onChange={(e) => updateNested('servizi', 'produzione_acs', e.target.checked)}
                  />
                  Produzione ACS
                </label>
              </div>
            </div>

            {/* Opzioni Copertina */}
            <div className="dico-options-box">
              <div className="eyebrow" style={{ marginBottom: 8 }}>
                Copertina personalizzata CRI.MA. &amp; Sezioni da stampare
              </div>
              <div className="grid-2">
                <div className="stack-sm" style={{ gap: 6 }}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(activeLibretto.cover_options?.include_cover)}
                      onChange={(e) =>
                        updateNested('cover_options', 'include_cover', e.target.checked)
                      }
                    />
                    Includi Copertina elegante con logo CRI.MA.
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(activeLibretto.cover_options?.include_scheda_567)}
                      onChange={(e) =>
                        updateNested('cover_options', 'include_scheda_567', e.target.checked)
                      }
                    />
                    Includi Schede 5, 6 e 7 (Sottosistemi e Split interni)
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(activeLibretto.cover_options?.include_scheda_8)}
                      onChange={(e) =>
                        updateNested('cover_options', 'include_scheda_8', e.target.checked)
                      }
                    />
                    Includi Scheda 8 (Sistemi di accumulo / Bollitori)
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(activeLibretto.cover_options?.include_scheda_11_12)}
                      onChange={(e) =>
                        updateNested('cover_options', 'include_scheda_11_12', e.target.checked)
                      }
                    />
                    Includi Schede 11.2 / 12 (Registro Controlli e Manutenzioni)
                  </label>
                </div>
                {renderInputField({
                  id: 'lib-cover-tagline',
                  label: 'Dicitura copertina sopra al nome azienda',
                  value:
                    activeLibretto.cover_options?.cover_tagline ||
                    'Fornito, redatto e certificato a cura di',
                  onChange: (v) => updateNested('cover_options', 'cover_tagline', v),
                })}
              </div>
            </div>

            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setActiveTab('ai_photos')}
              >
                Avanti: Carica Foto Targhette AI →
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ==================== STEP 2: UPLOAD FOTO TARGHETTE AI ==================== */}
      {activeTab === 'ai_photos' ? (
        <div className="panel">
          <div className="panel-head">
            <div>
              <div className="eyebrow">Gemini Vision · Lettura Targhette</div>
              <h2 className="panel-title">Carica le foto delle targhette delle macchine</h2>
              <p className="panel-sub">
                Puoi selezionare 10 o più foto insieme e aggiungerne altre in seguito. Ogni foto
                viene compressa ed elaborata automaticamente a blocchi di {PHOTO_BATCH_SIZE} per
                compilare Scheda 4.4 e Scheda 7.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={handleSelectNameplatePhotos}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
              >
                + Aggiungi foto targhette
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleRunAiExtraction({ onlyPending: true })}
                disabled={isAnalyzing || pendingPhotosCount === 0}
              >
                {isAnalyzing
                  ? 'Analisi in corso…'
                  : `Analizza ${pendingPhotosCount > 0 ? `(${pendingPhotosCount})` : ''} con Gemini`}
              </button>
            </div>
          </div>

          {aiProgress ? <div className="lib-ai-banner is-info">{aiProgress}</div> : null}

          {aiError ? (
            <div className="note-alert" role="alert">
              <span>{aiError}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAiError('')}>
                Chiudi
              </button>
            </div>
          ) : null}

          {aiSummary ? (
            <div className="lib-ai-banner is-success">
              <span>{aiSummary}</span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setActiveTab('machines')}
              >
                Vai alle Macchine →
              </button>
            </div>
          ) : null}

          {queuedPhotos.length === 0 ? (
            <div
              className="lib-dropzone"
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
            >
              <strong>Clicca qui per caricare le foto delle targhette</strong>
              <span className="small muted">
                Unità esterne, split interni, pompe di calore o caldaie (anche 10+ foto alla volta)
              </span>
            </div>
          ) : (
            <>
              <div className="row-between" style={{ marginBottom: 10 }}>
                <span className="small muted">
                  {queuedPhotos.length} foto in lista ·{' '}
                  {queuedPhotos.filter((p) => p.status === 'done').length} analizzate ·{' '}
                  {pendingPhotosCount} da analizzare
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleRunAiExtraction({ onlyPending: false })}
                    disabled={isAnalyzing}
                  >
                    Rianalizza tutte
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger"
                    onClick={() => setQueuedPhotos([])}
                    disabled={isAnalyzing}
                  >
                    Svuota lista foto
                  </button>
                </div>
              </div>

              <div className="dico-photos-grid">
                {queuedPhotos.map((photo, idx) => (
                  <div key={photo.id} className="dico-photo-card">
                    <img src={photo.previewUrl} alt={photo.name || `Targhetta ${idx + 1}`} />
                    <div className="row-between">
                      <span
                        className="small"
                        style={{
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: 140,
                        }}
                      >
                        {photo.name || `Foto ${idx + 1}`}
                      </span>
                      <span className={`lib-photo-badge is-${photo.status}`}>
                        {photo.status === 'pending' && 'In coda'}
                        {photo.status === 'processing' && 'Lettura…'}
                        {photo.status === 'done' && 'Letta ✓'}
                        {photo.status === 'error' && 'Errore'}
                      </span>
                    </div>
                    {photo.error ? (
                      <div className="small" style={{ color: 'var(--danger)' }}>
                        {photo.error}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-danger"
                      disabled={isAnalyzing}
                      onClick={() =>
                        setQueuedPhotos((prev) => prev.filter((item) => item.id !== photo.id))
                      }
                    >
                      Rimuovi
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* ==================== STEP 3: MACCHINE, SOTTOSISTEMI & CONTROLLI ==================== */}
      {activeTab === 'machines' ? (
        <div className="stack-md">
          {/* SCHEDA 4.4 */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Scheda 4.4 · Macchine Frigorifere / Pompe di Calore</div>
                <h2 className="panel-title">
                  Unità Esterne / PdC ({(activeLibretto.macchine_frigo || []).length})
                </h2>
                <p className="panel-sub">
                  Potenza totale: <strong>{totals.totFrigoKw} kW</strong> raffr. ·{' '}
                  <strong>{totals.totRiscKw} kW</strong> risc. ·{' '}
                  <strong>{totals.totGasKg} kg</strong> refrigerante
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  updateField('macchine_frigo', [
                    ...(activeLibretto.macchine_frigo || []),
                    createEmptyMacchinaFrigo((activeLibretto.macchine_frigo || []).length + 1),
                  ])
                }
              >
                + Aggiungi Macchina (GF)
              </button>
            </div>

            {(activeLibretto.macchine_frigo || []).length === 0 ? (
              <div className="cal-day-empty">
                Nessuna macchina presente. Carica le foto delle targhette nello Step 2 o aggiungila
                manualmente.
              </div>
            ) : (
              <div className="stack-md">
                {activeLibretto.macchine_frigo.map((m) => {
                  const isExpanded = Boolean(expandedMachines[m.id]);

                  return (
                    <div key={m.id} className="section-card">
                      <div className="row-between" style={{ marginBottom: 10 }}>
                        <span className="step-num">{m.sigla || 'GF'}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-danger"
                          onClick={() => removeListItem('macchine_frigo', m.id)}
                        >
                          Elimina macchina
                        </button>
                      </div>

                      <div className="grid-3">
                        {renderInputField({
                          id: `gf-sigla-${m.id}`,
                          label: 'Sigla',
                          value: m.sigla,
                          onChange: (v) => updateListItem('macchine_frigo', m.id, 'sigla', v),
                        })}
                        {renderInputField({
                          id: `gf-fab-${m.id}`,
                          label: 'Fabbricante / Marca',
                          value: m.fabbricante,
                          onChange: (v) =>
                            updateListItem('macchine_frigo', m.id, 'fabbricante', v),
                        })}
                        {renderInputField({
                          id: `gf-mod-${m.id}`,
                          label: 'Modello',
                          value: m.modello,
                          onChange: (v) => updateListItem('macchine_frigo', m.id, 'modello', v),
                        })}
                        {renderInputField({
                          id: `gf-mat-${m.id}`,
                          label: 'Matricola (S/N)',
                          value: m.matricola,
                          onChange: (v) => updateListItem('macchine_frigo', m.id, 'matricola', v),
                        })}
                        {renderInputField({
                          id: `gf-anno-${m.id}`,
                          label: 'Anno fabbricazione',
                          value: m.anno_fabbricazione,
                          inputMode: 'numeric',
                          onChange: (v) =>
                            updateListItem('macchine_frigo', m.id, 'anno_fabbricazione', v),
                        })}
                        {renderInputField({
                          id: `gf-alim-${m.id}`,
                          label: 'Alimentazione',
                          value: m.alimentazione,
                          onChange: (v) =>
                            updateListItem('macchine_frigo', m.id, 'alimentazione', v),
                        })}
                        {renderInputField({
                          id: `gf-pf-${m.id}`,
                          label: 'Potenza frigorifera nom. (kW)',
                          value: m.potenza_frigorifera_kw,
                          inputMode: 'decimal',
                          onChange: (v) =>
                            updateListItem('macchine_frigo', m.id, 'potenza_frigorifera_kw', v),
                        })}
                        {renderInputField({
                          id: `gf-pt-${m.id}`,
                          label: 'Potenza termica nom. (kW)',
                          value: m.potenza_termica_kw,
                          inputMode: 'decimal',
                          onChange: (v) =>
                            updateListItem('macchine_frigo', m.id, 'potenza_termica_kw', v),
                        })}
                        {renderInputField({
                          id: `gf-circ-${m.id}`,
                          label: 'N° circuiti frigoriferi',
                          value: m.num_circuiti,
                          inputMode: 'numeric',
                          placeholder: '1',
                          onChange: (v) =>
                            updateListItem('macchine_frigo', m.id, 'num_circuiti', v),
                        })}
                        {renderInputField({
                          id: `gf-paf-${m.id}`,
                          label: 'Pot. assorbita Raffr. (kW)',
                          value: m.potenza_assorbita_frigo_kw,
                          inputMode: 'decimal',
                          placeholder: 'Nominale (es. 3.45)',
                          onChange: (v) =>
                            updateListItem(
                              'macchine_frigo',
                              m.id,
                              'potenza_assorbita_frigo_kw',
                              v,
                            ),
                        })}
                        {renderInputField({
                          id: `gf-par-${m.id}`,
                          label: 'Pot. assorbita Risc. (kW)',
                          value: m.potenza_assorbita_risc_kw,
                          inputMode: 'decimal',
                          placeholder: 'Nominale (es. 3.10)',
                          onChange: (v) =>
                            updateListItem('macchine_frigo', m.id, 'potenza_assorbita_risc_kw', v),
                        })}
                        {renderInputField({
                          id: `gf-gas-${m.id}`,
                          label: 'Fluido frigorigeno (es. R32)',
                          value: m.fluido_frigorigeno,
                          onChange: (v) => updateMacchinaGas(m.id, v),
                        })}
                        {renderInputField({
                          id: `gf-kg-${m.id}`,
                          label: 'Carica refrigerante (kg)',
                          value: m.carica_refrigerante_kg,
                          inputMode: 'decimal',
                          onChange: (v) =>
                            updateListItem('macchine_frigo', m.id, 'carica_refrigerante_kg', v),
                        })}
                        {renderInputField({
                          id: `gf-gwp-${m.id}`,
                          label: 'GWP',
                          value: m.gwp,
                          inputMode: 'numeric',
                          onChange: (v) => updateListItem('macchine_frigo', m.id, 'gwp', v),
                        })}
                        {renderInputField({
                          id: `gf-note-${m.id}`,
                          label: 'Note',
                          value: m.note,
                          onChange: (v) => updateListItem('macchine_frigo', m.id, 'note', v),
                        })}
                      </div>

                      {/* DETTAGLI AVANZATI ESPANDIBILI */}
                      <div
                        style={{
                          marginTop: 12,
                          paddingTop: 10,
                          borderTop: '1px solid var(--border, #e2e8f0)',
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-expanded={isExpanded}
                          onClick={() => toggleMachineAdvanced(m.id)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <span>
                            Altri campi (Ciclo, Sorgente, Fluido, Data install.) ·{' '}
                            <span className="muted">
                              {m.sorgente_esterna || 'Aria'} → {m.fluido_utenze || 'Aria'}
                            </span>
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
                              transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                              transition: 'transform 0.18s ease',
                              flexShrink: 0,
                            }}
                          >
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </button>

                        {isExpanded ? (
                          <div className="grid-2" style={{ marginTop: 10 }}>
                            <TipologiaComboField
                              id={`gf-ciclo-${m.id}`}
                              label="Tipologia ciclo"
                              value={m.tipologia_ciclo}
                              options={TIPOLOGIE_CICLO_PDC}
                              placeholder="Scegli o scrivi ciclo…"
                              onChange={(v) =>
                                updateListItem('macchine_frigo', m.id, 'tipologia_ciclo', v)
                              }
                            />
                            {renderInputField({
                              id: `gf-inst-${m.id}`,
                              label: 'Data installazione',
                              type: 'date',
                              value: m.data_installazione,
                              onChange: (v) =>
                                updateListItem('macchine_frigo', m.id, 'data_installazione', v),
                            })}
                            <TipologiaComboField
                              id={`gf-sorg-${m.id}`}
                              label="Sorgente lato esterno"
                              value={m.sorgente_esterna}
                              options={SORGENTI_ESTERNE_PDC}
                              placeholder="Es. Aria, Acqua di falda…"
                              onChange={(v) =>
                                updateListItem('macchine_frigo', m.id, 'sorgente_esterna', v)
                              }
                            />
                            <TipologiaComboField
                              id={`gf-fluido-${m.id}`}
                              label="Fluido lato utenze"
                              value={m.fluido_utenze}
                              options={FLUIDI_UTENZE_PDC}
                              placeholder="Es. Aria, Acqua…"
                              onChange={(v) =>
                                updateListItem('macchine_frigo', m.id, 'fluido_utenze', v)
                              }
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* UNITÀ INTERNE / SPLIT */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Scheda 7 · Terminali di Emissione</div>
                <h2 className="panel-title">
                  Unità Interne / Split ({(activeLibretto.unita_interne || []).length})
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  updateField('unita_interne', [
                    ...(activeLibretto.unita_interne || []),
                    createEmptyUnitaInterna((activeLibretto.unita_interne || []).length + 1),
                  ])
                }
              >
                + Aggiungi Unità Interna
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(activeLibretto.unita_interne || []).length > 0 ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      updateField(
                        'unita_interne',
                        renumberList('unita_interne', activeLibretto.unita_interne || []),
                      )
                    }
                  >
                    Rinumera UI
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    updateField('unita_interne', [
                      ...(activeLibretto.unita_interne || []),
                      createEmptyUnitaInterna((activeLibretto.unita_interne || []).length + 1),
                    ])
                  }
                >
                  + Aggiungi Unità Interna
                </button>
              </div>

            {(activeLibretto.unita_interne || []).length === 0 ? (
              <div className="small muted">Nessuna unità interna separata.</div>
            ) : (
              <div className="stack-sm">
                {activeLibretto.unita_interne.map((u, idx) => (
                  <div key={u.id} className="section-card">
                    <div className="row-between" style={{ marginBottom: 10 }}>
                      <span className="step-num">{u.sigla || `UI ${idx + 1}`}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-danger"
                        onClick={() => removeListItem('unita_interne', u.id)}
                      >
                        Rimuovi UI
                      </button>
                    </div>

                    <div className="grid-3">
                      <TipologiaComboField
                        id={`ui-tip-${u.id}`}
                        label="Tipologia (scegli o scrivi)"
                        value={u.tipologia}
                        options={TIPOLOGIE_UNITA_INTERNA}
                        onChange={(v) => updateListItem('unita_interne', u.id, 'tipologia', v)}
                      />
                      {renderInputField({
                        id: `ui-sigla-${u.id}`,
                        label: 'Sigla',
                        value: u.sigla,
                        placeholder: `UI ${idx + 1}`,
                        onChange: (v) => updateListItem('unita_interne', u.id, 'sigla', v),
                      })}
                      {renderInputField({
                        id: `ui-loc-${u.id}`,
                        label: 'Locale (es. Soggiorno)',
                        value: u.locale,
                        onChange: (v) => updateListItem('unita_interne', u.id, 'locale', v),
                      })}
                      {renderInputField({
                        id: `ui-fab-${u.id}`,
                        label: 'Fabbricante',
                        value: u.fabbricante,
                        onChange: (v) => updateListItem('unita_interne', u.id, 'fabbricante', v),
                      })}
                      {renderInputField({
                        id: `ui-mod-${u.id}`,
                        label: 'Modello',
                        value: u.modello,
                        onChange: (v) => updateListItem('unita_interne', u.id, 'modello', v),
                      })}
                      {renderInputField({
                        id: `ui-mat-${u.id}`,
                        label: 'Matricola',
                        value: u.matricola,
                        onChange: (v) => updateListItem('unita_interne', u.id, 'matricola', v),
                      })}
                      {renderInputField({
                        id: `ui-pf-${u.id}`,
                        label: 'Pot. Frigo (kW)',
                        value: u.potenza_frigo_kw,
                        onChange: (v) => updateListItem('unita_interne', u.id, 'potenza_frigo_kw', v),
                      })}
                      {renderInputField({
                        id: `ui-pt-${u.id}`,
                        label: 'Pot. Termica (kW)',
                        value: u.potenza_termica_kw,
                        onChange: (v) => updateListItem('unita_interne', u.id, 'potenza_termica_kw', v),
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>



          {/* SCHEDA 8: SISTEMI DI ACCUMULO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Scheda 8 · Sez. 8.1 Sistemi di Accumulo</div>
                <h2 className="panel-title">
                  Bollitori / Accumuli ({(activeLibretto.accumuli || []).length})
                </h2>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(activeLibretto.accumuli || []).length > 0 ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      updateField(
                        'accumuli',
                        renumberList('accumuli', activeLibretto.accumuli || []),
                      )
                    }
                  >
                    Rinumera AC
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    onChangeLibretto({
                      ...activeLibretto,
                      accumuli: [
                        ...(activeLibretto.accumuli || []),
                        createEmptyAccumulo((activeLibretto.accumuli || []).length + 1),
                      ],
                      cover_options: {
                        ...(activeLibretto.cover_options || {}),
                        include_scheda_8: true,
                      },
                    })
                  }
                >
                  + Aggiungi Accumulo (AC)
                </button>
              </div>
            </div>

            {(activeLibretto.accumuli || []).length === 0 ? (
              <div className="small muted">
                Nessun accumulo inserito. Aggiungilo se è presente un bollitore/puffer o se richiesto per ACS.
              </div>
            ) : (
              <div className="stack-sm">
                {activeLibretto.accumuli.map((ac, idx) => (
                  <div key={ac.id} className="section-card">
                    <div className="row-between" style={{ marginBottom: 10 }}>
                      <span className="step-num">{ac.sigla || `AC ${idx + 1}`}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-danger"
                        onClick={() => removeListItem('accumuli', ac.id)}
                      >
                        Rimuovi Accumulo
                      </button>
                    </div>
                    <div className="grid-3">
                      {renderInputField({
                        id: `ac-sigla-${ac.id}`,
                        label: 'Sigla',
                        value: ac.sigla,
                        onChange: (v) => updateListItem('accumuli', ac.id, 'sigla', v),
                      })}
                      {renderInputField({
                        id: `ac-fab-${ac.id}`,
                        label: 'Fabbricante',
                        value: ac.fabbricante,
                        onChange: (v) => updateListItem('accumuli', ac.id, 'fabbricante', v),
                      })}
                      {renderInputField({
                        id: `ac-mod-${ac.id}`,
                        label: 'Modello',
                        value: ac.modello,
                        onChange: (v) => updateListItem('accumuli', ac.id, 'modello', v),
                      })}
                      {renderInputField({
                        id: `ac-mat-${ac.id}`,
                        label: 'Matricola',
                        value: ac.matricola,
                        onChange: (v) => updateListItem('accumuli', ac.id, 'matricola', v),
                      })}
                      {renderInputField({
                        id: `ac-lit-${ac.id}`,
                        label: 'Capacità (Litri)',
                        value: ac.capacita_litri,
                        inputMode: 'numeric',
                        placeholder: 'Es. 200',
                        onChange: (v) => updateListItem('accumuli', ac.id, 'capacita_litri', v),
                      })}
                      <TipologiaComboField
                        id={`ac-uti-${ac.id}`}
                        label="Utilizzo"
                        value={ac.utilizzo}
                        options={UTILIZZI_ACCUMULO}
                        onChange={(v) => updateListItem('accumuli', ac.id, 'utilizzo', v)}
                      />
                      {renderInputField({
                        id: `ac-coib-${ac.id}`,
                        label: 'Coibentazione',
                        value: ac.coibentazione,
                        placeholder: 'Presente / Assente',
                        onChange: (v) => updateListItem('accumuli', ac.id, 'coibentazione', v),
                      })}
                      {renderInputField({
                        id: `ac-inst-${ac.id}`,
                        label: 'Data installazione',
                        type: 'date',
                        value: ac.data_installazione,
                        onChange: (v) => updateListItem('accumuli', ac.id, 'data_installazione', v),
                      })}
                      {renderInputField({
                        id: `ac-note-${ac.id}`,
                        label: 'Note',
                        value: ac.note,
                        onChange: (v) => updateListItem('accumuli', ac.id, 'note', v),
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>




          {/* CALDAIE EVENTUALI (SEZ. 4.1) */}
          {(activeLibretto.caldaie || []).length > 0 ? (
            <div className="panel">
              <div className="panel-head">
                <div>
                  <div className="eyebrow">Scheda 4.1 · Gruppi Termici / Caldaie</div>
                  <h2 className="panel-title">
                    Caldaie ({(activeLibretto.caldaie || []).length})
                  </h2>
                </div>
              </div>
              <div className="stack-sm">
                {activeLibretto.caldaie.map((c) => (
                  <div key={c.id} className="section-card">
                    <div className="grid-3">
                      {renderInputField({
                        id: `gt-fab-${c.id}`,
                        label: 'Fabbricante',
                        value: c.fabbricante,
                        onChange: (v) => updateListItem('caldaie', c.id, 'fabbricante', v),
                      })}
                      {renderInputField({
                        id: `gt-mod-${c.id}`,
                        label: 'Modello',
                        value: c.modello,
                        onChange: (v) => updateListItem('caldaie', c.id, 'modello', v),
                      })}
                      {renderInputField({
                        id: `gt-mat-${c.id}`,
                        label: 'Matricola',
                        value: c.matricola,
                        onChange: (v) => updateListItem('caldaie', c.id, 'matricola', v),
                      })}
                      {renderInputField({
                        id: `gt-comb-${c.id}`,
                        label: 'Combustibile',
                        value: c.combustibile,
                        onChange: (v) => updateListItem('caldaie', c.id, 'combustibile', v),
                      })}
                      {renderInputField({
                        id: `gt-kw-${c.id}`,
                        label: 'Potenza utile (kW)',
                        value: c.potenza_termica_utile_kw,
                        onChange: (v) =>
                          updateListItem('caldaie', c.id, 'potenza_termica_utile_kw', v),
                      })}
                      <div className="field" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-danger"
                          onClick={() => removeListItem('caldaie', c.id)}
                        >
                          Rimuovi Caldaia
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* SOTTOSISTEMI & CONTROLLO INIZIALE */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Schede 5, 6, 7 &amp; 11.2 / 12</div>
                <h2 className="panel-title">Sottosistemi e Verifiche</h2>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    updateField('caldaie', [
                      ...(activeLibretto.caldaie || []),
                      createEmptyCaldaia((activeLibretto.caldaie || []).length + 1),
                    ])
                  }
                >
                  + Aggiungi Caldaia (4.1)
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    updateField('controlli', [
                      ...(activeLibretto.controlli || []),
                      createEmptyControllo(),
                    ])
                  }
                >
                  + Aggiungi Controllo
                </button>
              </div>
            </div>

            <div className="grid-2">
              {renderInputField({
                id: 'lib-sub-reg',
                label: 'Scheda 5 — Regolazione',
                value: activeLibretto.sottosistemi?.regolazione || '',
                onChange: (v) => updateNested('sottosistemi', 'regolazione', v),
              })}
              {renderInputField({
                id: 'lib-sub-dist',
                label: 'Scheda 6 — Distribuzione',
                value: activeLibretto.sottosistemi?.distribuzione || '',
                onChange: (v) => updateNested('sottosistemi', 'distribuzione', v),
              })}
              {renderInputField({
                id: 'lib-sub-em',
                label: 'Scheda 7 — Emissione',
                value: activeLibretto.sottosistemi?.emissione || '',
                onChange: (v) => updateNested('sottosistemi', 'emissione', v),
              })}
              {renderInputField({
                id: 'lib-sub-acq',
                label: 'Scheda 2 — Trattamento acqua',
                value: activeLibretto.sottosistemi?.trattamento_acqua || '',
                onChange: (v) => updateNested('sottosistemi', 'trattamento_acqua', v),
              })}
            </div>

            {(activeLibretto.controlli || []).length > 0 ? (
              <div className="stack-sm" style={{ marginTop: 14 }}>
                <div className="eyebrow">Registro Controlli (Schede 11.2 / 12)</div>
                {activeLibretto.controlli.map((chk) => (
                  <div key={chk.id} className="section-card">
                    <div className="grid-3">
                      {renderInputField({
                        id: `chk-data-${chk.id}`,
                        label: 'Data controllo',
                        type: 'date',
                        value: chk.data,
                        onChange: (v) => updateListItem('controlli', chk.id, 'data', v),
                      })}
                      {renderInputField({
                        id: `chk-tipo-${chk.id}`,
                        label: 'Tipo intervento',
                        value: chk.tipo_intervento,
                        onChange: (v) => updateListItem('controlli', chk.id, 'tipo_intervento', v),
                      })}
                      {renderInputField({
                        id: `chk-tec-${chk.id}`,
                        label: 'Tecnico',
                        value: chk.tecnico,
                        onChange: (v) => updateListItem('controlli', chk.id, 'tecnico', v),
                      })}
                    </div>
                    <div className="grid-2" style={{ marginTop: 10 }}>
                      {renderInputField({
                        id: `chk-esito-${chk.id}`,
                        label: 'Esito',
                        value: chk.esito,
                        onChange: (v) => updateListItem('controlli', chk.id, 'esito', v),
                      })}
                      {renderInputField({
                        id: `chk-note-${chk.id}`,
                        label: 'Note controllo',
                        value: chk.note,
                        onChange: (v) => updateListItem('controlli', chk.id, 'note', v),
                      })}
                    </div>
                    <div className="row-between" style={{ marginTop: 10 }}>
                      <div className="chip-row">
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={Boolean(chk.assenza_perdite_fgas)}
                            onChange={(e) =>
                              updateListItem(
                                'controlli',
                                chk.id,
                                'assenza_perdite_fgas',
                                e.target.checked,
                              )
                            }
                          />
                          Assenza perdite F-Gas
                        </label>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={Boolean(chk.pulizia_filtri)}
                            onChange={(e) =>
                              updateListItem('controlli', chk.id, 'pulizia_filtri', e.target.checked)
                            }
                          />
                          Pulizia filtri
                        </label>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={Boolean(chk.verifica_scarico_condensa)}
                            onChange={(e) =>
                              updateListItem(
                                'controlli',
                                chk.id,
                                'verifica_scarico_condensa',
                                e.target.checked,
                              )
                            }
                          />
                          Scarico condensa OK
                        </label>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-danger"
                        onClick={() => removeListItem('controlli', chk.id)}
                      >
                        Elimina
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div style={{ marginTop: 12 }}>
              {renderTextAreaField({
                id: 'lib-note-generali',
                label: 'Note tecniche generali',
                value: activeLibretto.note_generali || '',
                onChange: (v) => updateField('note_generali', v),
                rows: 2,
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* ==================== STEP 4: ANTEPRIMA & STAMPA ==================== */}
      {activeTab === 'preview' ? (
        <div className="doc-frame">
          {React.createElement(LibrettoPrintPreview, {
            libretto: activeLibretto,
            issuer,
          })}
        </div>
      ) : null}
    </div>
  );
}