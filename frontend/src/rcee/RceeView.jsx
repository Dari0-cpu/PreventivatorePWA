// frontend/src/rcee/RceeView.jsx
import React, { useMemo, useState } from 'react';
import {
  CHECKLIST_SEZ_F,
  CONTROLLI_SEZ_B,
  CONTROLLI_SEZ_D,
  QUALIFICHE_RESPONSABILE,
  clearFieldMeasurements,
  createEmptyRceeGruppoFrigo,
  getLastRceeSyncError,
} from './rceeModel';
import { RceePrintPreview } from './RceePrintPreview';
import { formatDate } from '../lib/format';

const TABS = [
  { id: 'sez_ac', label: '1. Sez. A–C (Impianto)' },
  { id: 'sez_d', label: '2. Sez. D (Controlli)' },
  { id: 'sez_ef', label: '3. Sez. E–F (Misure & Esito)' },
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

export function RceeView({
  rcees,
  activeRcee,
  onChangeRcee,
  onSelectRcee,
  onNewRcee,
  onSaveRcee,
  onDeleteRcee,
  onPrintRcee,
  issuer,
}) {
  const [activeTab, setActiveTab] = useState('sez_ac');
  const [showArchiveDrawer, setShowArchiveDrawer] = useState(false);
  const [search, setSearch] = useState('');
  const [saveNotice, setSaveNotice] = useState('');

  const filteredRcees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rcees;
    return rcees.filter((r) =>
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
  }, [rcees, search]);

  const updateField = (field, value) => {
    onChangeRcee({ ...activeRcee, [field]: value });
  };

  const updateNested = (section, field, value) => {
    onChangeRcee({
      ...activeRcee,
      [section]: { ...(activeRcee[section] || {}), [field]: value },
    });
  };

  const updateGruppo = (id, field, value) => {
    updateField(
      'gruppi_frigo',
      (activeRcee.gruppi_frigo || []).map((g) => (g.id === id ? { ...g, [field]: value } : g)),
    );
  };

  const removeGruppo = (id) => {
    const next = (activeRcee.gruppi_frigo || []).filter((g) => g.id !== id);
    updateField('gruppi_frigo', next.length > 0 ? next : [createEmptyRceeGruppoFrigo(1)]);
  };

  const handleSave = async () => {
    setSaveNotice('Salvataggio…');
    await onSaveRcee(activeRcee);
    const syncErr = getLastRceeSyncError();
    setSaveNotice(syncErr ? 'Salvato in locale' : 'RCEE salvato');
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
              Archivio RCEE ({rcees.length})
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onNewRcee}>
              + Nuovo RCEE Tipo 2
            </button>
            {saveNotice ? <span className="status-pill">{saveNotice}</span> : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSave}>
              Salva RCEE
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await onSaveRcee(activeRcee);
                onPrintRcee();
              }}
            >
              Stampa / PDF RCEE
            </button>
          </div>
        </div>

        {/* DRAWER ARCHIVIO */}
        {showArchiveDrawer ? (
          <div className="dico-archive-box">
            <input
              type="search"
              className="input"
              placeholder="Cerca RCEE per numero, catasto, cliente o comune…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            {filteredRcees.length === 0 ? (
              <div className="small muted">Nessun RCEE salvato in archivio.</div>
            ) : (
              <div className="dico-archive-list">
                {filteredRcees.map((item) => (
                  <div
                    key={item.id}
                    className={`dico-archive-item ${
                      item.id === activeRcee.id ? 'is-selected' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="dico-archive-open"
                      onClick={() => {
                        onSelectRcee(item);
                        setShowArchiveDrawer(false);
                      }}
                    >
                      <strong>RCEE Tipo 2 N° {item.rcee_number || '—'}</strong>
                      <span>
                        {item.responsabile?.ragione_sociale ||
                          [item.responsabile?.cognome, item.responsabile?.nome]
                            .filter(Boolean)
                            .join(' ') ||
                          'Senza nome'}
                      </span>
                      <small className="muted">
                        {item.data_controllo ? formatDate(item.data_controllo) : 'Da compilare in loco'}{' '}
                        · {item.ubicazione?.comune || item.ubicazione?.indirizzo || '—'}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="btn btn-icon btn-danger"
                      onClick={() => onDeleteRcee(item.id)}
                      title="Elimina RCEE"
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
                <span className="nav-badge">{(activeRcee.gruppi_frigo || []).length}</span>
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
                <div className="eyebrow">Sezione A · Allegato III Tipo 2 (Lazio)</div>
                <h2 className="panel-title">Estremi Rapporto e Impianto</h2>
                <p className="panel-sub">
                  Lascia vuoti i campi che non conosci o da compilare sul posto (es. data prova,
                  catasto): in stampa usciranno come spazi <strong>________</strong>.
                </p>
              </div>
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'rcee-num',
                label: 'N° Rapporto RCEE',
                value: activeRcee.rcee_number,
                onChange: (v) => updateField('rcee_number', v),
              })}
              {renderInput({
                id: 'rcee-lib-num',
                label: 'Rif. Libretto Impianto N°',
                value: activeRcee.source_libretto_number,
                onChange: (v) => updateField('source_libretto_number', v),
              })}
              {renderInput({
                id: 'rcee-catasto',
                label: 'Codice Catasto Impianto',
                value: activeRcee.codice_catasto,
                placeholder: '____ (in loco)',
                onChange: (v) => updateField('codice_catasto', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'rcee-via',
                label: 'Indirizzo impianto',
                value: activeRcee.ubicazione?.indirizzo,
                onChange: (v) => updateNested('ubicazione', 'indirizzo', v),
              })}
              {renderInput({
                id: 'rcee-civ',
                label: 'Civico',
                value: activeRcee.ubicazione?.civico,
                onChange: (v) => updateNested('ubicazione', 'civico', v),
              })}
              {renderInput({
                id: 'rcee-comune',
                label: 'Comune',
                value: activeRcee.ubicazione?.comune,
                onChange: (v) => updateNested('ubicazione', 'comune', v),
              })}
            </div>

            <div className="grid-3" style={{ marginTop: 12 }}>
              {renderInput({
                id: 'rcee-pf',
                label: 'Pot. Frigorifera tot. (kW)',
                value: activeRcee.potenza_frigo_tot_kw,
                inputMode: 'decimal',
                onChange: (v) => updateField('potenza_frigo_tot_kw', v),
              })}
              {renderInput({
                id: 'rcee-pt',
                label: 'Pot. Termica tot. (kW)',
                value: activeRcee.potenza_termica_tot_kw,
                inputMode: 'decimal',
                onChange: (v) => updateField('potenza_termica_tot_kw', v),
              })}
              {renderInput({
                id: 'rcee-pod',
                label: 'Codice POD',
                value: activeRcee.ubicazione?.pod,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('ubicazione', 'pod', v),
              })}
            </div>

            <div style={{ marginTop: 14 }}>
              <span className="field-label">Tipo controllo</span>
              <div className="chip-row" style={{ marginTop: 6 }}>
                {[
                  { id: 'prima_messa_in_esercizio', label: 'Prima messa in esercizio' },
                  { id: 'periodico', label: 'Controllo periodico' },
                  { id: 'straordinario', label: 'Straordinario / Sostituzione' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`chip ${activeRcee.tipo_controllo === t.id ? 'is-chip-selected' : ''}`}
                    onClick={() => updateField('tipo_controllo', t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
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
                    activeRcee.responsabile?.qualifica === q.id ? 'is-chip-selected' : ''
                  }`}
                  onClick={() => updateNested('responsabile', 'qualifica', q.id)}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'rcee-resp-rs',
                label: 'Ragione Sociale',
                value: activeRcee.responsabile?.ragione_sociale,
                onChange: (v) => updateNested('responsabile', 'ragione_sociale', v),
              })}
              {renderInput({
                id: 'rcee-resp-cog',
                label: 'Cognome (o Legale Rapp.)',
                value: activeRcee.responsabile?.cognome,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('responsabile', 'cognome', v),
              })}
              {renderInput({
                id: 'rcee-resp-nom',
                label: 'Nome',
                value: activeRcee.responsabile?.nome,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('responsabile', 'nome', v),
              })}
              {renderInput({
                id: 'rcee-resp-piva',
                label: 'P.IVA / Codice Fiscale',
                value: activeRcee.responsabile?.p_iva || activeRcee.responsabile?.codice_fiscale,
                onChange: (v) => updateNested('responsabile', 'p_iva', v),
              })}
              {renderInput({
                id: 'rcee-resp-tel',
                label: 'Telefono',
                value: activeRcee.responsabile?.telefono,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('responsabile', 'telefono', v),
              })}
              {renderInput({
                id: 'rcee-resp-email',
                label: 'Email / PEC',
                value: activeRcee.responsabile?.email,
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
              {CONTROLLI_SEZ_B.map((item) => (
                <div key={item.key} className="row-between section-card" style={{ padding: '10px 12px' }}>
                  <span>{item.label}</span>
                  <TriSelector
                    value={activeRcee.doc_check?.[item.key] || ''}
                    onChange={(v) => updateNested('doc_check', item.key, v)}
                  />
                </div>
              ))}
            </div>

            <div className="grid-2" style={{ marginTop: 14 }}>
              {renderInput({
                id: 'rcee-dur',
                label: 'Durezza totale acqua (°f)',
                value: activeRcee.trattamento_acqua?.durezza_f,
                placeholder: '____ (in loco)',
                onChange: (v) => updateNested('trattamento_acqua', 'durezza_f', v),
              })}
              {renderInput({
                id: 'rcee-tr-acs',
                label: 'Trattamento ACS',
                value: activeRcee.trattamento_acqua?.trattamento_acs,
                placeholder: '____ (es. Assente / Dosatore)',
                onChange: (v) => updateNested('trattamento_acqua', 'trattamento_acs', v),
              })}
              {renderInput({
                id: 'rcee-tr-raff',
                label: 'Trattamento raffrescamento',
                value: activeRcee.trattamento_acqua?.trattamento_raffr,
                placeholder: '____ (es. Non pertinente)',
                onChange: (v) => updateNested('trattamento_acqua', 'trattamento_raffr', v),
              })}
              {renderInput({
                id: 'rcee-tr-note',
                label: 'Note trattamento acqua',
                value: activeRcee.trattamento_acqua?.note_acqua,
                onChange: (v) => updateNested('trattamento_acqua', 'note_acqua', v),
              })}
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
              <h2 className="panel-title">Controllo dell’Impianto</h2>
              <p className="panel-sub">
                Lascia <strong>____ (in loco)</strong> su tutto ciò che verificherai sul posto: in
                stampa le caselle Sì / No / NC usciranno vuote da barrare a penna.
              </p>
            </div>
          </div>

          <div className="stack-sm">
            {CONTROLLI_SEZ_D.map((item) => (
              <div
                key={item.key}
                className="row-between section-card"
                style={{ padding: '10px 12px', gap: 10, flexWrap: 'wrap' }}
              >
                <span>{item.label}</span>
                <TriSelector
                  value={activeRcee.controlli_impianto?.[item.key] || ''}
                  onChange={(v) => updateNested('controlli_impianto', item.key, v)}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 3: SEZ. E & F (MISURE GRUPPI FRIGO & ESITO) ==================== */}
      {activeTab === 'sez_ef' ? (
        <div className="stack-md">
          <div className="panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">Sezione E · Misure Strumentali sul Posto</div>
                <h2 className="panel-title">
                  Gruppi Frigo / Pompe di Calore ({(activeRcee.gruppi_frigo || []).length})
                </h2>
                <p className="panel-sub">
                  Ogni campo di misura lasciato vuoto viene stampato automaticamente come spazio{' '}
                  <strong>________</strong> con l’unità di misura (°C, kW, A).
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onChangeRcee(clearFieldMeasurements(activeRcee))}
                >
                  Svuota misure (compila in loco)
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    updateField('gruppi_frigo', [
                      ...(activeRcee.gruppi_frigo || []),
                      createEmptyRceeGruppoFrigo((activeRcee.gruppi_frigo || []).length + 1),
                    ])
                  }
                >
                  + Aggiungi GF
                </button>
              </div>
            </div>

            <div className="stack-md">
              {(activeRcee.gruppi_frigo || []).map((g, idx) => (
                <div key={g.id} className="section-card">
                  <div className="row-between" style={{ marginBottom: 10 }}>
                    <span className="step-num">
                      {g.sigla || `GF ${idx + 1}`} · {g.fabbricante || '—'} {g.modello || ''}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-danger"
                      onClick={() => removeGruppo(g.id)}
                    >
                      Rimuovi GF
                    </button>
                  </div>

                  {/* Dati di targa */}
                  <div className="grid-3">
                    {renderInput({
                      id: `rgf-fab-${g.id}`,
                      label: 'Fabbricante',
                      value: g.fabbricante,
                      onChange: (v) => updateGruppo(g.id, 'fabbricante', v),
                    })}
                    {renderInput({
                      id: `rgf-mod-${g.id}`,
                      label: 'Modello',
                      value: g.modello,
                      onChange: (v) => updateGruppo(g.id, 'modello', v),
                    })}
                    {renderInput({
                      id: `rgf-mat-${g.id}`,
                      label: 'Matricola',
                      value: g.matricola,
                      onChange: (v) => updateGruppo(g.id, 'matricola', v),
                    })}
                    {renderInput({
                      id: `rgf-pf-${g.id}`,
                      label: 'Pot. Frigo nom. (kW)',
                      value: g.potenza_frigorifera_kw,
                      inputMode: 'decimal',
                      onChange: (v) => updateGruppo(g.id, 'potenza_frigorifera_kw', v),
                    })}
                    {renderInput({
                      id: `rgf-pt-${g.id}`,
                      label: 'Pot. Termica nom. (kW)',
                      value: g.potenza_termica_kw,
                      inputMode: 'decimal',
                      onChange: (v) => updateGruppo(g.id, 'potenza_termica_kw', v),
                    })}
                    {renderInput({
                      id: `rgf-gas-${g.id}`,
                      label: 'Refrigerante / Carica (kg)',
                      value: g.fluido_frigorigeno,
                      onChange: (v) => updateGruppo(g.id, 'fluido_frigorigeno', v),
                    })}
                  </div>

                  {/* Misure in campo */}
                  <div
                    style={{
                      marginTop: 14,
                      paddingTop: 12,
                      borderTop: '1px dashed var(--border, #cbd5e1)',
                    }}
                  >
                    <div className="eyebrow" style={{ marginBottom: 8 }}>
                      Rilievi strumentali sul posto (lascia vuoto per stampare ________)
                    </div>

                    <div className="row-between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <span className="field-label">Modalità di prova</span>
                        <div className="chip-row" style={{ marginTop: 4 }}>
                          {[
                            { id: '', label: '____ (in loco)' },
                            { id: 'raffrescamento', label: 'Raffrescamento' },
                            { id: 'riscaldamento', label: 'Riscaldamento' },
                          ].map((m) => (
                            <button
                              key={m.id || 'blank'}
                              type="button"
                              className={`chip ${g.modalita_prova === m.id ? 'is-chip-selected' : ''}`}
                              onClick={() => updateGruppo(g.id, 'modalita_prova', m.id)}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="field-label">Assenza perdite gas</span>
                        <div style={{ marginTop: 4 }}>
                          <TriSelector
                            includeNc={false}
                            value={g.assenza_perdite_gas}
                            onChange={(v) => updateGruppo(g.id, 'assenza_perdite_gas', v)}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid-3">
                      {renderInput({
                        id: `rgf-surr-${g.id}`,
                        label: 'Surriscaldamento (K / °C)',
                        value: g.t_surriscaldamento,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 't_surriscaldamento', v),
                      })}
                      {renderInput({
                        id: `rgf-sott-${g.id}`,
                        label: 'Sottoraffreddamento (K / °C)',
                        value: g.t_sottoraffreddamento,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 't_sottoraffreddamento', v),
                      })}
                      {renderInput({
                        id: `rgf-cond-${g.id}`,
                        label: 'T condensazione (°C)',
                        value: g.t_condensazione,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 't_condensazione', v),
                      })}
                      {renderInput({
                        id: `rgf-evap-${g.id}`,
                        label: 'T evaporazione (°C)',
                        value: g.t_evaporazione,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 't_evaporazione', v),
                      })}
                      {renderInput({
                        id: `rgf-ie-${g.id}`,
                        label: 'T ing. lato esterno (°C)',
                        value: g.t_ing_esterno,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 't_ing_esterno', v),
                      })}
                      {renderInput({
                        id: `rgf-ue-${g.id}`,
                        label: 'T usc. lato esterno (°C)',
                        value: g.t_usc_esterno,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 't_usc_esterno', v),
                      })}
                      {renderInput({
                        id: `rgf-iu-${g.id}`,
                        label: 'T ing. lato utenze (°C)',
                        value: g.t_ing_utenze,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 't_ing_utenze', v),
                      })}
                      {renderInput({
                        id: `rgf-uu-${g.id}`,
                        label: 'T usc. lato utenze (°C)',
                        value: g.t_usc_utenze,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 't_usc_utenze', v),
                      })}
                      {renderInput({
                        id: `rgf-pam-${g.id}`,
                        label: 'Pot. assorbita misurata (kW)',
                        value: g.potenza_assorbita_misurata_kw,
                        placeholder: '____ (in loco)',
                        inputMode: 'decimal',
                        onChange: (v) => updateGruppo(g.id, 'potenza_assorbita_misurata_kw', v),
                      })}
                    </div>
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
              {CHECKLIST_SEZ_F.map((item) => (
                <label key={item.key} className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(activeRcee.checklist?.[item.key])}
                    onChange={(e) => updateNested('checklist', item.key, e.target.checked)}
                  />
                  {item.label}
                </label>
              ))}
            </div>

            <div className="grid-3">
              {renderInput({
                id: 'rcee-data',
                label: 'Data controllo (vuota = ____)',
                type: 'date',
                value: activeRcee.data_controllo,
                onChange: (v) => updateField('data_controllo', v),
              })}
              {renderInput({
                id: 'rcee-ora-a',
                label: 'Ora arrivo (vuota = ____)',
                value: activeRcee.ora_arrivo,
                placeholder: 'Es. 09:30',
                onChange: (v) => updateField('ora_arrivo', v),
              })}
              {renderInput({
                id: 'rcee-ora-p',
                label: 'Ora partenza (vuota = ____)',
                value: activeRcee.ora_partenza,
                placeholder: 'Es. 10:45',
                onChange: (v) => updateField('ora_partenza', v),
              })}
              {renderInput({
                id: 'rcee-tec',
                label: 'Tecnico controllore',
                value: activeRcee.tecnico_nome,
                onChange: (v) => updateField('tecnico_nome', v),
              })}
              {renderInput({
                id: 'rcee-fgas',
                label: 'N° Patentino F-Gas (opzionale)',
                value: activeRcee.patentino_fgas,
                placeholder: '____ (in loco)',
                onChange: (v) => updateField('patentino_fgas', v),
              })}
              {renderInput({
                id: 'rcee-next',
                label: 'Prossimo controllo entro',
                type: 'date',
                value: activeRcee.data_prossimo_controllo,
                onChange: (v) => updateField('data_prossimo_controllo', v),
              })}
            </div>

            <div style={{ marginTop: 14 }}>
              <span className="field-label">Esito: L’impianto può funzionare</span>
              <div style={{ marginTop: 6 }}>
                <TriSelector
                  includeNc={false}
                  value={activeRcee.impianto_puo_funzionare}
                  onChange={(v) => updateField('impianto_puo_funzionare', v)}
                />
              </div>
            </div>

            <div className="grid-3" style={{ marginTop: 14 }}>
              <div className="field">
                <label className="field-label" htmlFor="rcee-oss">
                  Osservazioni (vuoto = righe a penna)
                </label>
                <textarea
                  id="rcee-oss"
                  className="textarea"
                  rows={2}
                  value={activeRcee.osservazioni || ''}
                  onChange={(e) => updateField('osservazioni', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rcee-racc">
                  Raccomandazioni (vuoto = righe a penna)
                </label>
                <textarea
                  id="rcee-racc"
                  className="textarea"
                  rows={2}
                  value={activeRcee.raccomandazioni || ''}
                  onChange={(e) => updateField('raccomandazioni', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rcee-presc">
                  Prescrizioni (vuoto = righe a penna)
                </label>
                <textarea
                  id="rcee-presc"
                  className="textarea"
                  rows={2}
                  value={activeRcee.prescrizioni || ''}
                  onChange={(e) => updateField('prescrizioni', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ==================== TAB 4: ANTEPRIMA & STAMPA ==================== */}
      {activeTab === 'preview' ? (
        <div className="doc-frame">
          <RceePrintPreview rcee={activeRcee} issuer={issuer} />
        </div>
      ) : null}
    </div>
  );
}