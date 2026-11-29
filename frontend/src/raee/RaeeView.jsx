// frontend/src/raee/RaeeView.jsx
import React, { useMemo, useState } from 'react';
import {
  FASI_TRASPORTO_RAEE,
  ORIGINI_RAEE,
  PRESET_APPARECCHI_RAEE,
  RAGGRUPPAMENTI_RAEE,
  REGIMI_RAEE,
  STATI_PRATICA_RAEE,
  buildRaeeClipboardText,
  computeArchiveDepositSummary,
  computeDepositStatus,
  computeRaeeTotals,
  createEmptyRaeeItem,
  getAutoEerCode,
  getAutoHp,
  getLastRaeeSyncError,
  saveRaeeDefaults,
} from './raeeModel';
import { RaeePrintPreview } from './RaeePrintPreview';
import { clientLabel, clientSubLabel } from '../quote/quoteModel';
import { formatDate, todayIso } from '../lib/format';

const TABS = [
  { id: 'pratica', label: '1. Regime, Cliente & Tratta' },
  { id: 'apparecchi', label: '2. Apparecchi RAEE & Trasporto' },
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
        borderTop: '1px solid var(--line, #e2e8f0)',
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

export function RaeeView({
  raees,
  activeRaee,
  onChangeRaee,
  onSelectRaee,
  onNewRaee,
  onSaveRaee,
  onDeleteRaee,
  printMode,
  onChangePrintMode,
  onPrintRaee,
  onScheduleRaee,
  onCreateFgasFromRaee,
  clients,
  issuer,
}) {
  const [activeTab, setActiveTab] = useState('pratica');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [clientSuggestOpen, setClientSuggestOpen] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  const [openExtras, setOpenExtras] = useState({
    azienda: false,
    riferimenti: false,
    trasporto: false,
  });

  const depositStatus = useMemo(() => computeDepositStatus(activeRaee), [activeRaee]);
  const totals = useMemo(() => computeRaeeTotals(activeRaee), [activeRaee]);
  const archiveSummary = useMemo(() => computeArchiveDepositSummary(raees), [raees]);

  const filteredRaees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return raees;
    return raees.filter((r) =>
      [
        r.ddt_number,
        r.cliente?.nome,
        r.luogo_ritiro?.indirizzo,
        r.luogo_ritiro?.comune,
        r.destinatario?.nome,
        r.rentri?.numero_xfir,
        ...(r.items || []).map((i) => `${i.raggruppamento} ${i.codice_eer} ${i.descrizione}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [raees, search]);

  const clientSuggestions = useMemo(() => {
    const q = (activeRaee.cliente?.nome || '').trim().toLowerCase();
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
  }, [activeRaee.cliente?.nome, clients]);

  const showNotice = (msg) => {
    setSaveNotice(msg);
    window.setTimeout(() => setSaveNotice(''), 3200);
  };

  const updateField = (field, value) => {
    onChangeRaee({ ...activeRaee, [field]: value });
  };

  const updateNested = (section, field, value) => {
    onChangeRaee({
      ...activeRaee,
      [section]: { ...(activeRaee[section] || {}), [field]: value },
    });
  };

  /** Cambia origine (domestico/professionale) e riallinea automaticamente i codici EER di tutte le righe. */
  const handleChangeOrigine = (nextOrigine) => {
    const updatedItems = (activeRaee.items || []).map((it) => {
      const nextEer = getAutoEerCode(it.raggruppamento, nextOrigine);
      return {
        ...it,
        codice_eer: nextEer,
        caratteristica_hp: getAutoHp(it.raggruppamento, nextEer),
      };
    });
    onChangeRaee({
      ...activeRaee,
      origine: nextOrigine,
      items: updatedItems,
    });
  };

  /** Cambia regime (1c1 semplificato vs RENTRI ordinario) aggiornando anche lo stato coerente. */
  const handleChangeRegime = (nextRegime) => {
    const nextStato =
      nextRegime === 'ordinario_rentri'
        ? activeRaee.rentri?.quarta_copia_ricevuta
          ? 'rentri_chiuso'
          : 'rentri_aperto'
        : activeRaee.data_conferimento_finale
          ? 'conferito'
          : 'in_deposito_d6';
    onChangeRaee({
      ...activeRaee,
      regime: nextRegime,
      stato: nextStato,
    });
  };

  const updateItem = (id, field, value) => {
    const next = (activeRaee.items || []).map((it) => {
      if (it.id !== id) return it;
      if (field === 'raggruppamento') {
        const nextEer = getAutoEerCode(value, activeRaee.origine);
        return {
          ...it,
          raggruppamento: value,
          codice_eer: nextEer,
          caratteristica_hp: getAutoHp(value, nextEer),
          gas_recuperato: value === 'R1',
        };
      }
      return { ...it, [field]: value };
    });
    updateField('items', next);
  };

  const addPresetItem = (preset) => {
    const eer = getAutoEerCode(preset.raggruppamento, activeRaee.origine);
    const newItem = createEmptyRaeeItem((activeRaee.items || []).length + 1, activeRaee.origine, {
      raggruppamento: preset.raggruppamento,
      codice_eer: eer,
      caratteristica_hp: getAutoHp(preset.raggruppamento, eer),
      descrizione: preset.descrizione,
      peso_kg: preset.peso_kg,
      gas_recuperato: preset.raggruppamento === 'R1',
    });

    // Se la prima riga è ancora vuota la sostituisce invece di aggiungerne una doppia
    const current = activeRaee.items || [];
    if (current.length === 1 && !current[0].descrizione && !current[0].marca_modello) {
      updateField('items', [newItem]);
    } else {
      updateField('items', [...current, newItem]);
    }
  };

  const removeItem = (id) => {
    const next = (activeRaee.items || []).filter((it) => it.id !== id);
    updateField(
      'items',
      next.length > 0 ? next : [createEmptyRaeeItem(1, activeRaee.origine)],
    );
  };

  const applyClient = (c) => {
    const isCompany =
      Boolean(c.vat || c.p_iva) ||
      /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|condominio|studio|impresa|ditta|immobiliare)\b/i.test(
        c.name || '',
      );
    const nextOrigine = isCompany ? 'professionale' : 'domestico';
    const updatedItems = (activeRaee.items || []).map((it) => {
      const nextEer = getAutoEerCode(it.raggruppamento, nextOrigine);
      return {
        ...it,
        codice_eer: nextEer,
        caratteristica_hp: getAutoHp(it.raggruppamento, nextEer),
      };
    });

    onChangeRaee({
      ...activeRaee,
      origine: nextOrigine,
      items: updatedItems,
      cliente: {
        ...(activeRaee.cliente || {}),
        nome: c.name || '',
        p_iva_cf: c.tax_id || c.vat || c.cf || '',
        indirizzo: c.address || '',
        cap: c.cap || '',
        comune: c.city || '',
        provincia: c.province || 'RM',
        telefono: c.phone || '',
        email: c.email || '',
      },
    });
    setClientSuggestOpen(false);
  };

  const handleSave = async () => {
    setSaveNotice('Salvataggio…');
    await onSaveRaee(activeRaee);
    const syncErr = getLastRaeeSyncError();
    showNotice(syncErr ? 'Salvato in locale' : 'Pratica RAEE salvata');
  };

  const handleCopyForPortal = async () => {
    const txt = buildRaeeClipboardText(activeRaee);
    try {
      await navigator.clipboard.writeText(txt);
      showNotice('Dati copiati! Pronti per CdC RAEE / RENTRI');
    } catch {
      window.prompt('Copia i dati RAEE:', txt);
    }
  };

  const triggerPrint = async (mode) => {
    onChangePrintMode(mode);
    await onSaveRaee(activeRaee);
    onPrintRaee(mode);
  };

  const statusTone = {
    done: { bg: 'var(--acc-soft)', border: 'var(--acc-border)', color: 'var(--acc)' },
    pending: { bg: 'rgba(234, 179, 8, 0.12)', border: 'rgba(234, 179, 8, 0.45)', color: '#a16207' },
    urgent: { bg: 'var(--danger-soft)', border: 'var(--danger-border)', color: 'var(--danger)' },
    overdue: { bg: 'var(--danger-soft)', border: 'var(--danger-border)', color: 'var(--danger)' },
    neutral: { bg: 'var(--surf-2)', border: 'var(--line)', color: 'var(--mute)' },
  }[depositStatus.status];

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
              Archivio RAEE ({raees.length})
              {archiveSummary.inDeposit.count > 0
                ? ` · ${archiveSummary.inDeposit.count} in D6`
                : ''}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onNewRaee}>
              + Nuovo DDT RAEE
            </button>
            {saveNotice ? <span className="status-pill">{saveNotice}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave}>
              Salva
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => triggerPrint('schedario')}
              title="Stampa il registro cronologico di tutti i movimenti RAEE"
            >
              Stampa Schedario
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => triggerPrint('ddt')}
            >
              Stampa DDT (1 pag.)
            </button>
          </div>
        </div>

        {/* BANNER STATO DEPOSITO / RENTRI + AZIONI RAPIDE */}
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
            background: statusTone.bg,
            border: `1px solid ${statusTone.border}`,
            fontSize: 13,
          }}
        >
          <span>
            <strong>Stato pratica:</strong> {depositStatus.label}
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyForPortal}>
              Copia dati portale
            </button>
            {onScheduleRaee ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onScheduleRaee(activeRaee)}
              >
                Promemoria Calendario →
              </button>
            ) : null}
            {totals.hasR1 && onCreateFgasFromRaee ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await onSaveRaee(activeRaee);
                  onCreateFgasFromRaee(activeRaee);
                }}
                title="Prepara Scheda Banca Dati F-Gas per smantellamento/recupero gas (30 gg)"
              >
                Scheda F-Gas (R1) →
              </button>
            ) : null}
            <a
              href="https://www.cdcraee.it/"
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-sm"
              style={{ textDecoration: 'none' }}
            >
              CdC RAEE ↗
            </a>
            <a
              href="https://www.rentri.gov.it/"
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-sm"
              style={{ textDecoration: 'none' }}
            >
              RENTRI ↗
            </a>
          </div>
        </div>

        {/* MONITOR GIACENZA DEPOSITO D6 (SOGLIA 3.500 KG) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginTop: 8,
            fontSize: 12,
          }}
          className="muted"
        >
          <strong>Giacenza attuale Deposito D6 (limite 3.500 kg/gruppo):</strong>
          <span>
            R1 Clima/PdC: <strong>{archiveSummary.inDeposit.R1} kg</strong>
          </span>
          <span>
            R2 Grandi Bianchi: <strong>{archiveSummary.inDeposit.R2} kg</strong>
          </span>
          <span>
            R4 Caldaie/PED: <strong>{archiveSummary.inDeposit.R4} kg</strong>
          </span>
          <span>
            · Totale anno {archiveSummary.currentYear}:{' '}
            <strong>{archiveSummary.yearTotals.totalKg} kg</strong>
          </span>
        </div>

        {/* DRAWER ARCHIVIO */}
        {showArchiveDrawer ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca DDT RAEE per numero, cliente, EER, xFIR o comune…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredRaees.length === 0 ? (
              <div className="small muted">Nessuna pratica RAEE in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredRaees.map((item) => {
                  const t = computeRaeeTotals(item);
                  const st = computeDepositStatus(item);
                  return (
                    <div
                      key={item.id}
                      className={`dico-archive-item ${
                        item.id === activeRaee.id ? 'is-selected' : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="dico-archive-open"
                        onClick={() => {
                          onSelectRaee(item);
                          setShowArchiveDrawer(false);
                        }}
                      >
                        <strong>
                          DDT RAEE N° {item.ddt_number || '—'} ·{' '}
                          {item.regime === 'ordinario_rentri' ? 'RENTRI' : '1c1'}
                        </strong>
                        <span>{item.cliente?.nome || 'Senza cliente'}</span>
                        <small className="muted">
                          {formatDate(item.date)} · {t.totalKg} kg · {st.label}
                        </small>
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        onClick={() => onDeleteRaee(item.id)}
                        title="Elimina pratica RAEE"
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
                <span className="nav-badge">{(activeRaee.items || []).length}</span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: REGIME, CLIENTE & TRATTA ==================== */}
      {activeTab === 'pratica' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Art. 11 D.Lgs. 49/2014 (L. 166/2024) · D.M. 59/2023 RENTRI</div>
                <h2 className="panel-title">Regime Normativo, Origine e Fase di Trasporto</h2>
              </div>
            </div>

            <div className="grid-2" style={{ marginBottom: 14 }}>
              <div>
                <span className="field-label">Regime gestione rifiuti</span>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {REGIMI_RAEE.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`chip ${activeRaee.regime === r.id ? 'is-chip-selected' : ''}`}
                      onClick={() => handleChangeRegime(r.id)}
                    >
                      {r.short}
                    </button>
                  ))}
                </div>
                <div className="small muted" style={{ marginTop: 6 }}>
                  {REGIMI_RAEE.find((r) => r.id === activeRaee.regime)?.desc}
                </div>
              </div>

              <div>
                <span className="field-label">Origine RAEE (aggiorna i codici EER)</span>
                <div className="chip-row" style={{ marginTop: 6 }}>
                  {ORIGINI_RAEE.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`chip ${activeRaee.origine === o.id ? 'is-chip-selected' : ''}`}
                      onClick={() => handleChangeOrigine(o.id)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                <div className="small muted" style={{ marginTop: 6 }}>
                  {ORIGINI_RAEE.find((o) => o.id === activeRaee.origine)?.destHint}
                </div>
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <span className="field-label">Fase di trasporto coperta da questo DDT</span>
              <div className="chip-row" style={{ marginTop: 6 }}>
                {FASI_TRASPORTO_RAEE.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`chip ${activeRaee.fase_trasporto === f.id ? 'is-chip-selected' : ''}`}
                    onClick={() => updateField('fase_trasporto', f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'raee-num',
                label: 'N° DDT RAEE',
                value: activeRaee.ddt_number,
                onChange: (v) => updateField('ddt_number', v),
              })}
              {renderInput({
                id: 'raee-date',
                label: 'Data ritiro / trasporto',
                type: 'date',
                value: activeRaee.date,
                onChange: (v) => updateField('date', v),
              })}
              <div className="field">
                <label className="field-label" htmlFor="raee-stato">
                  Stato pratica
                </label>
                <select
                  id="raee-stato"
                  className="select"
                  value={activeRaee.stato || 'in_deposito_d6'}
                  onChange={(e) => {
                    const nextStato = e.target.value;
                    onChangeRaee({
                      ...activeRaee,
                      stato: nextStato,
                      data_conferimento_finale:
                        nextStato === 'conferito'
                          ? activeRaee.data_conferimento_finale || todayIso()
                          : activeRaee.data_conferimento_finale,
                    });
                  }}
                >
                  {STATI_PRATICA_RAEE.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* RIQUADRO RENTRI (VISIBILE SE REGIME ORDINARIO) */}
            {activeRaee.regime === 'ordinario_rentri' ? (
              <div className="section-card" style={{ marginTop: 14 }}>
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  Tracciabilità Portale RENTRI — Formulario Digitale xFIR
                </div>
                <div className="grid-3">
                  {renderInput({
                    id: 'raee-xfir',
                    label: 'Codice xFIR Digitale',
                    value: activeRaee.rentri?.numero_xfir,
                    placeholder: 'Es. XFIR-2026-...',
                    onChange: (v) => updateNested('rentri', 'numero_xfir', v),
                  })}
                  {renderInput({
                    id: 'raee-reg-cron',
                    label: 'N° Registro Cronologico RENTRI',
                    value: activeRaee.rentri?.numero_registro_cronologico,
                    onChange: (v) => updateNested('rentri', 'numero_registro_cronologico', v),
                  })}
                  {renderInput({
                    id: 'raee-data-4c',
                    label: 'Data ricezione 4ª copia',
                    type: 'date',
                    value: activeRaee.rentri?.data_quarta_copia,
                    onChange: (v) => updateNested('rentri', 'data_quarta_copia', v),
                  })}
                </div>
                <div style={{ marginTop: 10 }}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(activeRaee.rentri?.quarta_copia_ricevuta)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        onChangeRaee({
                          ...activeRaee,
                          stato: checked ? 'rentri_chiuso' : 'rentri_aperto',
                          rentri: {
                            ...(activeRaee.rentri || {}),
                            quarta_copia_ricevuta: checked,
                            data_quarta_copia: checked
                              ? activeRaee.rentri?.data_quarta_copia || todayIso()
                              : '',
                          },
                        });
                      }}
                    />
                    <strong>4ª copia digitale ricevuta dall’impianto (movimento RENTRI chiuso)</strong>
                  </label>
                </div>
              </div>
            ) : null}

            {/* CREDENZIALI AZIENDALI CDC RAEE D6 & RENTRI (SALVATE IN AUTOMATICO) */}
            <CollapsibleExtra
              title="Dati aziendali CdC RAEE (Deposito D6) & RENTRI (salvati come predefiniti)"
              summary={
                activeRaee.codice_cdc_d6
                  ? `Cod. D6: ${activeRaee.codice_cdc_d6}`
                  : 'Inserisci codice iscrizione D6'
              }
              isOpen={openExtras.azienda}
              onToggle={() => setOpenExtras((p) => ({ ...p, azienda: !p.azienda }))}
            >
              <div className="grid-3">
                {renderInput({
                  id: 'raee-d6-cod',
                  label: 'Codice Iscrizione CdC RAEE (Servizio D6)',
                  value: activeRaee.codice_cdc_d6,
                  placeholder: 'Es. D6-RM-...',
                  onChange: (v) => updateField('codice_cdc_d6', v),
                })}
                {renderInput({
                  id: 'raee-rentri-cod',
                  label: 'Codice Iscrizione RENTRI (opz.)',
                  value: activeRaee.codice_rentri,
                  placeholder: 'Es. RENTRI-...',
                  onChange: (v) => updateField('codice_rentri', v),
                })}
                {renderInput({
                  id: 'raee-ora',
                  label: 'Ora inizio trasporto (vuoto = ____)',
                  type: 'time',
                  value: activeRaee.ora_inizio_trasporto,
                  onChange: (v) => updateField('ora_inizio_trasporto', v),
                })}
              </div>
              <div style={{ marginTop: 10 }}>
                {renderInput({
                  id: 'raee-d6-addr',
                  label: 'Indirizzo Deposito Preliminare D6 comunicato al CdC RAEE',
                  value: activeRaee.deposito_d6_indirizzo,
                  onChange: (v) => updateField('deposito_d6_indirizzo', v),
                })}
              </div>
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    saveRaeeDefaults({
                      codice_cdc_d6: activeRaee.codice_cdc_d6,
                      deposito_d6_indirizzo: activeRaee.deposito_d6_indirizzo,
                      codice_rentri: activeRaee.codice_rentri,
                      targa_automezzo: activeRaee.trasporto?.targa_automezzo,
                      conducente_nome: activeRaee.trasporto?.conducente,
                      cdr_nome_abituale: activeRaee.destinatario?.nome,
                      cdr_indirizzo_abituale: activeRaee.destinatario?.indirizzo,
                      cdr_autorizzazione_abituale: activeRaee.destinatario?.autorizzazione,
                    });
                    showNotice('Dati CdC RAEE / Deposito D6 salvati come predefiniti');
                  }}
                >
                  Salva come predefiniti aziendali
                </button>
              </div>
            </CollapsibleExtra>
          </div>

          {/* CLIENTE / LUOGO DI RITIRO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 2 · Luogo di Produzione (Origine RAEE)</div>
                <h2 className="panel-title">Cliente / Produttore e Indirizzo di Ritiro</h2>
              </div>
            </div>

            <div className="grid-3">
              <div className="field suggest-wrap">
                <label className="field-label" htmlFor="raee-cli-nome">
                  Cliente / Ragione Sociale (rubrica)
                </label>
                <input
                  id="raee-cli-nome"
                  className="input"
                  autoComplete="off"
                  value={activeRaee.cliente?.nome || ''}
                  placeholder="Cerca in rubrica o scrivi…"
                  onChange={(e) => {
                    updateNested('cliente', 'nome', e.target.value);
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
                id: 'raee-cli-cf',
                label: 'C.F. / P.IVA',
                value: activeRaee.cliente?.p_iva_cf,
                onChange: (v) => updateNested('cliente', 'p_iva_cf', v.toUpperCase()),
              })}
              {renderInput({
                id: 'raee-cli-tel',
                label: 'Telefono',
                value: activeRaee.cliente?.telefono,
                inputMode: 'tel',
                onChange: (v) => updateNested('cliente', 'telefono', v),
              })}
              {renderInput({
                id: 'raee-cli-addr',
                label: 'Indirizzo',
                value: activeRaee.cliente?.indirizzo,
                onChange: (v) => updateNested('cliente', 'indirizzo', v),
              })}
              {renderInput({
                id: 'raee-cli-com',
                label: 'Comune',
                value: activeRaee.cliente?.comune,
                onChange: (v) => updateNested('cliente', 'comune', v),
              })}
              {renderInput({
                id: 'raee-cli-cap',
                label: 'CAP',
                value: activeRaee.cliente?.cap,
                inputMode: 'numeric',
                onChange: (v) => updateNested('cliente', 'cap', v),
              })}
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={Boolean(activeRaee.same_luogo_ritiro)}
                  onChange={(e) => updateField('same_luogo_ritiro', e.target.checked)}
                />
                Il luogo di ritiro del RAEE coincide con l’indirizzo del Cliente
              </label>
            </div>

            {!activeRaee.same_luogo_ritiro ? (
              <div className="grid-3" style={{ marginTop: 10 }}>
                {renderInput({
                  id: 'raee-luo-via',
                  label: 'Via / Piazza luogo ritiro',
                  value: activeRaee.luogo_ritiro?.indirizzo,
                  onChange: (v) => updateNested('luogo_ritiro', 'indirizzo', v),
                })}
                {renderInput({
                  id: 'raee-luo-civ',
                  label: 'Civico',
                  value: activeRaee.luogo_ritiro?.civico,
                  onChange: (v) => updateNested('luogo_ritiro', 'civico', v),
                })}
                {renderInput({
                  id: 'raee-luo-com',
                  label: 'Comune luogo ritiro',
                  value: activeRaee.luogo_ritiro?.comune,
                  onChange: (v) => updateNested('luogo_ritiro', 'comune', v),
                })}
              </div>
            ) : null}

            <CollapsibleExtra
              title="Riferimenti fattura nuovo AEE, Libretto, Rapporto e Scheda F-Gas"
              summary={activeRaee.rif_fattura_nuovo || 'Opzionale'}
              isOpen={openExtras.riferimenti}
              onToggle={() => setOpenExtras((p) => ({ ...p, riferimenti: !p.riferimenti }))}
            >
              <div className="grid-3">
                {renderInput({
                  id: 'raee-fatt',
                  label: 'Rif. Fattura / DDT vendita nuovo AEE',
                  value: activeRaee.rif_fattura_nuovo,
                  placeholder: 'Es. Fatt. 124/2026',
                  onChange: (v) => updateField('rif_fattura_nuovo', v),
                })}
                {renderInput({
                  id: 'raee-lib',
                  label: 'Rif. Libretto Impianto N°',
                  value: activeRaee.source_libretto_number,
                  onChange: (v) => updateField('source_libretto_number', v),
                })}
                {renderInput({
                  id: 'raee-fg',
                  label: 'Rif. Scheda F-Gas N° (se R1)',
                  value: activeRaee.rif_scheda_fgas,
                  onChange: (v) => updateField('rif_scheda_fgas', v),
                })}
              </div>
            </CollapsibleExtra>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 2: APPARECCHI RAEE & TRASPORTO ==================== */}
      {activeTab === 'apparecchi' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 3 · Classificazione EER &amp; Quantitativi</div>
                <h2 className="panel-title">
                  Apparecchiature RAEE Ritirate ({totals.totalQty} pz · {totals.totalKg} kg)
                </h2>
                <p className="panel-sub">
                  Clicca un preset rapido HVAC o compila la riga: Raggruppamento e Codice EER si
                  compilano in automatico.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  updateField('items', [
                    ...(activeRaee.items || []),
                    createEmptyRaeeItem((activeRaee.items || []).length + 1, activeRaee.origine),
                  ])
                }
              >
                + Aggiungi Riga
              </button>
            </div>

            {/* PRESET RAPIDI HVAC */}
            <div style={{ marginBottom: 14 }}>
              <span className="field-label">Aggiunta rapida da cantiere</span>
              <div className="chip-row" style={{ marginTop: 6 }}>
                {PRESET_APPARECCHI_RAEE.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="chip"
                    onClick={() => addPresetItem(p)}
                  >
                    + {p.label} ({p.raggruppamento})
                  </button>
                ))}
              </div>
            </div>

            {/* ELENCO RIGHE */}
            <div className="stack-md">
              {(activeRaee.items || []).map((it, idx) => (
                <div key={it.id} className="section-card">
                  <div className="row-between" style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="step-num">RAEE {idx + 1}</span>
                      <span className="status-pill">
                        {it.raggruppamento} · EER {it.codice_eer}
                        {it.caratteristica_hp ? ` (${it.caratteristica_hp})` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-danger"
                      onClick={() => removeItem(it.id)}
                    >
                      Rimuovi
                    </button>
                  </div>

                  <div className="grid-3">
                    <div className="field">
                      <label className="field-label" htmlFor={`rit-ragg-${it.id}`}>
                        Raggruppamento RAEE
                      </label>
                      <select
                        id={`rit-ragg-${it.id}`}
                        className="select"
                        value={it.raggruppamento || 'R1'}
                        onChange={(e) => updateItem(it.id, 'raggruppamento', e.target.value)}
                      >
                        {Object.values(RAGGRUPPAMENTI_RAEE).map((r) => (
                          <option key={r.code} value={r.code}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {renderInput({
                      id: `rit-eer-${it.id}`,
                      label: 'Codice EER (automatico)',
                      value: it.codice_eer,
                      onChange: (v) => updateItem(it.id, 'codice_eer', v),
                    })}
                    {renderInput({
                      id: `rit-desc-${it.id}`,
                      label: 'Descrizione apparecchio vecchio',
                      value: it.descrizione,
                      placeholder: 'Es. Climatizzatore split 12000 BTU',
                      onChange: (v) => updateItem(it.id, 'descrizione', v),
                    })}
                    {renderInput({
                      id: `rit-mm-${it.id}`,
                      label: 'Marca / Modello vecchio (opz.)',
                      value: it.marca_modello,
                      placeholder: 'Es. Daikin / Riello',
                      onChange: (v) => updateItem(it.id, 'marca_modello', v),
                    })}
                    {renderInput({
                      id: `rit-qty-${it.id}`,
                      label: 'Quantità (pezzi)',
                      value: it.quantita,
                      inputMode: 'numeric',
                      onChange: (v) => updateItem(it.id, 'quantita', v),
                    })}
                    {renderInput({
                      id: `rit-kg-${it.id}`,
                      label: 'Peso stimato / effettivo (kg)',
                      value: it.peso_kg,
                      inputMode: 'decimal',
                      placeholder: 'Es. 38',
                      onChange: (v) => updateItem(it.id, 'peso_kg', v),
                    })}
                  </div>

                  <div className="grid-2" style={{ marginTop: 10 }}>
                    {renderInput({
                      id: `rit-nuovo-${it.id}`,
                      label: 'Apparecchio nuovo fornito in sostituzione (1 contro 1)',
                      value: it.apparecchio_nuovo_rif,
                      placeholder: 'Es. LG Dualcool 12000 BTU R32',
                      onChange: (v) => updateItem(it.id, 'apparecchio_nuovo_rif', v),
                    })}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', paddingTop: 18 }}>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={Boolean(it.integro)}
                          onChange={(e) => updateItem(it.id, 'integro', e.target.checked)}
                        />
                        Apparecchio integro (non manomesso)
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* DESTINAZIONE FINALE & TRASPORTO */}
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione 4 · Conferimento &amp; Automezzo</div>
                <h2 className="panel-title">Destinazione Finale (CdR / Impianto) e Trasporto</h2>
              </div>
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'raee-tr-targa',
                label: 'Targa automezzo',
                value: activeRaee.trasporto?.targa_automezzo,
                placeholder: 'Es. FR 123 AB',
                onChange: (v) => updateNested('trasporto', 'targa_automezzo', v.toUpperCase()),
              })}
              {renderInput({
                id: 'raee-tr-cond',
                label: 'Conducente',
                value: activeRaee.trasporto?.conducente,
                onChange: (v) => updateNested('trasporto', 'conducente', v),
              })}
              {renderInput({
                id: 'raee-dt-conf',
                label: 'Data conferimento a CdR / Impianto',
                type: 'date',
                value: activeRaee.data_conferimento_finale,
                onChange: (v) => {
                  onChangeRaee({
                    ...activeRaee,
                    data_conferimento_finale: v,
                    stato:
                      v && activeRaee.regime !== 'ordinario_rentri'
                        ? 'conferito'
                        : activeRaee.stato,
                  });
                },
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'raee-dest-nome',
                label:
                  activeRaee.origine === 'professionale'
                    ? 'Impianto Autorizzato / Sistema Collettivo'
                    : 'Centro di Raccolta (CdR) / Impianto Autorizzato',
                value: activeRaee.destinatario?.nome,
                placeholder:
                  activeRaee.origine === 'professionale'
                    ? 'Es. Impianto trattamento autorizzato (NO CdR comunale)'
                    : 'Es. Isola Ecologica Guidonia / Impianto autorizzato',
                onChange: (v) => updateNested('destinatario', 'nome', v),
              })}
              {renderInput({
                id: 'raee-dest-addr',
                label: 'Indirizzo CdR / Impianto',
                value: activeRaee.destinatario?.indirizzo,
                onChange: (v) => updateNested('destinatario', 'indirizzo', v),
              })}
              {renderInput({
                id: 'raee-dest-aut',
                label: 'N° Autorizzazione impianto (opz.)',
                value: activeRaee.destinatario?.autorizzazione,
                onChange: (v) => updateNested('destinatario', 'autorizzazione', v),
              })}
            </div>

            <CollapsibleExtra
              title="Trasportatore terzo e Note sul trasporto / F-Gas"
              summary={
                activeRaee.trasporto?.eseguito_da === 'terzi'
                  ? activeRaee.trasporto?.trasportatore_terzo || 'Terzi'
                  : 'Mezzo proprio CRI.MA.'
              }
              isOpen={openExtras.trasporto}
              onToggle={() => setOpenExtras((p) => ({ ...p, trasporto: !p.trasporto }))}
            >
              <div className="grid-2" style={{ marginBottom: 10 }}>
                <div className="field">
                  <label className="field-label" htmlFor="raee-tr-chi">
                    Trasporto eseguito da
                  </label>
                  <select
                    id="raee-tr-chi"
                    className="select"
                    value={activeRaee.trasporto?.eseguito_da || 'proprio'}
                    onChange={(e) => updateNested('trasporto', 'eseguito_da', e.target.value)}
                  >
                    <option value="proprio">Mezzo proprio CRI.MA. IMPIANTI S.R.L.</option>
                    <option value="terzi">Trasportatore terzo incaricato</option>
                  </select>
                </div>
                {activeRaee.trasporto?.eseguito_da === 'terzi'
                  ? renderInput({
                      id: 'raee-tr-terzo',
                      label: 'Ragione Sociale Trasportatore Terzo',
                      value: activeRaee.trasporto?.trasportatore_terzo,
                      onChange: (v) => updateNested('trasporto', 'trasportatore_terzo', v),
                    })
                  : null}
              </div>

              <div className="field">
                <label className="field-label" htmlFor="raee-note">
                  Note (es. gas refrigerante recuperato in bombola, integrità apparecchio)
                </label>
                <textarea
                  id="raee-note"
                  className="textarea"
                  rows={2}
                  value={activeRaee.note || ''}
                  onChange={(e) => updateField('note', e.target.value)}
                />
              </div>
            </CollapsibleExtra>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 3: ANTEPRIMA & STAMPA ==================== */}
      {activeTab === 'preview' ? (
        <div className="stack-sm">
          <div className="row-between panel" style={{ padding: '10px 14px' }}>
            <div className="chip-row">
              <button
                type="button"
                className={`chip ${printMode !== 'schedario' ? 'is-chip-selected' : ''}`}
                onClick={() => onChangePrintMode('ddt')}
              >
                Documento di Trasporto RAEE (DDT — 1 pag.)
              </button>
              <button
                type="button"
                className={`chip ${printMode === 'schedario' ? 'is-chip-selected' : ''}`}
                onClick={() => onChangePrintMode('schedario')}
              >
                Schedario Carico/Scarico Completo ({raees.length} movimenti)
              </button>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => triggerPrint(printMode)}
            >
              Stampa vista corrente
            </button>
          </div>

          <div className="doc-frame">
            <RaeePrintPreview
              raee={activeRaee}
              raees={raees}
              printMode={printMode}
              issuer={issuer}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}