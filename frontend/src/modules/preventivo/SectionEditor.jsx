import React, { useRef, useEffect } from 'react';
import { InlineTitle } from '../../components/Field';
import { formatEuro } from '../../core/money';
import { sanitizeHtml } from '../../core/sanitize';
import {
  AMOUNT_NOTE_PRESETS,
  computeLineAmount,
  PRICE_BASIS,
  SECTION_TITLE_PRESETS,
  sectionPricing,
  UNIT_PRESETS,
} from './model';

export function SectionEditor({
  section,
  index,
  sectionCount,
  sectionAmount,
  onUpdateSection,
  onRemoveSection,
  onMoveSection,
  onAddLine,
  onPickLine,
  onUpdateLine,
  onDuplicateLine,
  onRemoveLine,
}) {
  const editorRef = useRef(null);
  const sectionType = section.type === 'boq' ? 'boq' : 'textual';
  const pricingMode = section.pricing_mode === 'single' ? 'single' : 'total';
  const boqMode = section.boq_mode === 'unit_prices' ? 'unit_prices' : 'metric';
  const notesPosition = section.notes_position || 'above';
  const lines = Array.isArray(section.lines) ? section.lines : [];
  const pricing = sectionPricing(section);
  const countMode = pricing.kind === 'unit' ? pricing.key : pricing.kind;
  const setCountMode = (mode) =>
    onUpdateSection({
      is_optional: mode === 'optional',
      price_basis: PRICE_BASIS[mode] ? mode : '',
    });

  useEffect(() => {
    if (
      sectionType === 'textual' &&
      pricingMode === 'total' &&
      editorRef.current &&
      editorRef.current.innerHTML !== (section.body || '')
    ) {
      editorRef.current.innerHTML = sanitizeHtml(section.body);
    }
  }, [section.id, section.body, sectionType, pricingMode]);

  const execCommand = (event, command) => {
    event.preventDefault();
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, null);
    onUpdateSection('body', editorRef.current.innerHTML);
  };

  const toggleTextualPricingMode = () => {
    onUpdateSection('pricing_mode', pricingMode === 'total' ? 'single' : 'total');
  };

  const toggleBoqMode = () => {
    onUpdateSection('boq_mode', boqMode === 'metric' ? 'unit_prices' : 'metric');
  };

  return (
    <div className="section-card">
      {/* 1. TITOLO SEZIONE + PULSANTE TOTALE/SINGOLO (o COMPUTO/ELENCO PREZZI) */}
      <div className="section-head">
        <span className="step-num">{String(index + 1).padStart(2, '0')}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <InlineTitle
            value={section.title}
            onChange={(value) => onUpdateSection('title', value)}
            placeholder={
              sectionType === 'boq'
                ? 'Titolo computo (es. COMPUTO METRICO ESTIMATIVO)'
                : 'Titolo sezione (es. OPERE MURARIE)'
            }
          />
        </div>

        {sectionType === 'textual' ? (
          <button
            type="button"
            className={`btn btn-sm section-mode-btn ${
              pricingMode === 'single' ? 'is-single' : 'is-total'
            }`}
            onClick={toggleTextualPricingMode}
            title={
              pricingMode === 'total'
                ? 'Modalità Totale: scrivi un solo prezzo finale. Clicca per passare a Singolo (un prezzo per ogni operazione).'
                : 'Modalità Singolo: ogni operazione ha il suo prezzo e il totale è automatico. Clicca per tornare a Totale.'
            }
          >
            {pricingMode === 'total' ? 'Totale' : 'Singolo'}
          </button>
        ) : (
          <button
            type="button"
            className={`btn btn-sm section-mode-btn ${
              boqMode === 'unit_prices' ? 'is-single' : 'is-total'
            }`}
            onClick={toggleBoqMode}
            title="Alterna tra Computo metrico estimativo (con quantità e totale) ed Elenco prezzi unitari"
          >
            {boqMode === 'metric' ? 'Computo metrico' : 'Elenco prezzi'}
          </button>
        )}
      </div>

      {/* SWITCH TIPO BLOCCO + PRESET TITOLI */}
      <div className="row-between" style={{ marginBottom: 12, gap: 8 }}>
        <div className="section-type-switch" role="group" aria-label="Tipo blocco">
          <button
            type="button"
            className={`section-type-pill ${sectionType === 'textual' ? 'is-active' : ''}`}
            onClick={() => onUpdateSection('type', 'textual')}
          >
            Testuale
          </button>
          <button
            type="button"
            className={`section-type-pill ${sectionType === 'boq' ? 'is-active' : ''}`}
            onClick={() => onUpdateSection('type', 'boq')}
          >
            Computo metrico / Elenco prezzi
          </button>
        </div>

        <div className="chip-row">
          {SECTION_TITLE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="chip"
              onClick={() => onUpdateSection('title', preset)}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* 2A. TESTUALE — MODALITÀ TOTALE (Rich text classico) */}
      {sectionType === 'textual' && pricingMode === 'total' ? (
        <div className="field" style={{ marginBottom: 14 }}>
          <span className="field-label">Descrizione delle lavorazioni</span>

          <div className="custom-rich-box">
            <div className="custom-rich-toolbar">
              <button
                type="button"
                className="custom-rich-btn"
                onMouseDown={(e) => execCommand(e, 'bold')}
                title="Grassetto (Ctrl+B)"
              >
                <strong>B</strong>
              </button>
              <button
                type="button"
                className="custom-rich-btn"
                onMouseDown={(e) => execCommand(e, 'italic')}
                title="Corsivo (Ctrl+I)"
              >
                <em>I</em>
              </button>
              <button
                type="button"
                className="custom-rich-btn"
                onMouseDown={(e) => execCommand(e, 'underline')}
                title="Sottolineato (Ctrl+U)"
              >
                <u>U</u>
              </button>

              <span className="custom-rich-sep" />

              <button
                type="button"
                className="custom-rich-btn"
                onMouseDown={(e) => execCommand(e, 'insertUnorderedList')}
                title="Elenco puntato"
              >
                • Elenco puntato
              </button>
              <button
                type="button"
                className="custom-rich-btn"
                onMouseDown={(e) => execCommand(e, 'insertOrderedList')}
                title="Elenco numerato"
              >
                1. Elenco numerato
              </button>
            </div>

            <div
              ref={editorRef}
              className="custom-rich-editor"
              contentEditable
              suppressContentEditableWarning
              data-placeholder="Descrivi le lavorazioni... Usa i pulsanti sopra per elenchi, grassetto o sottolineato."
              onInput={(e) => onUpdateSection('body', e.currentTarget.innerHTML)}
            />
          </div>
        </div>
      ) : null}

      {/* 2B. TESTUALE — MODALITÀ SINGOLO (Ogni operazione con il suo prezzo + totale automatico) */}
      {sectionType === 'textual' && pricingMode === 'single' ? (
        <div className="field" style={{ marginBottom: 14 }}>
          <div className="row-between" style={{ marginBottom: 4 }}>
            <span className="field-label">Operazioni con prezzo singolo</span>
            <span className="small muted">Il totale della sezione viene sommato in automatico</span>
          </div>

          <div className="single-ops-list">
            {lines.map((line, lineIndex) => (
              <div key={line.id} className="single-op-row">
                <span className="single-op-num">{lineIndex + 1}.</span>

                <textarea
                  className="textarea single-op-desc"
                  rows={2}
                  placeholder="Descrivi l’operazione (es. Posa in opera rete elettrosaldata…)"
                  value={line.description || ''}
                  onChange={(e) => onUpdateLine(line.id, 'description', e.target.value)}
                />

                <div className="single-op-price-wrap">
                  <span className="single-op-euro">€</span>
                  <input
                    className="input amount-input"
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    aria-label={`Prezzo operazione ${lineIndex + 1}`}
                    value={line.unit_price ?? ''}
                    onChange={(e) => onUpdateLine(line.id, 'unit_price', e.target.value)}
                  />
                </div>

                <div className="single-op-actions">
                  <button
                    type="button"
                    className="btn btn-icon"
                    onClick={() => onDuplicateLine(line.id)}
                    title="Duplica operazione"
                    aria-label="Duplica operazione"
                  >
                    ⧉
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    onClick={() => onRemoveLine(line.id)}
                    title="Rimuovi operazione"
                    aria-label="Rimuovi operazione"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="chip-row" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onAddLine}>
              + Aggiungi operazione
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onPickLine}>
              Voci già usate…
            </button>
          </div>
        </div>
      ) : null}

      {/* 2C. COMPUTO METRICO ESTIMATIVO / ELENCO PREZZI UNITARI */}
      {sectionType === 'boq' ? (
        <div className="field" style={{ marginBottom: 14 }}>
          <div className="row-between" style={{ marginBottom: 4 }}>
            <span className="field-label">
              {boqMode === 'metric'
                ? 'Voci del computo metrico estimativo'
                : 'Voci elenco prezzi unitari'}
            </span>
            <span className="small muted">
              {boqMode === 'metric'
                ? 'Importo = Quantità × Prezzo unitario'
                : 'Solo prezzi unitari per unità di misura (senza totale)'}
            </span>
          </div>

          <div className="boq-editor-list">
            {lines.map((line, lineIndex) => {
              const rowTotal = computeLineAmount(line, section);
              return (
                <div key={line.id} className="boq-editor-card">
                  <div className="boq-editor-top">
                    <input
                      className="input boq-code-input"
                      placeholder={String(lineIndex + 1).padStart(2, '0')}
                      title="Codice / Articolo (opzionale)"
                      value={line.code || ''}
                      onChange={(e) => onUpdateLine(line.id, 'code', e.target.value)}
                    />
                    <textarea
                      className="textarea boq-desc-input"
                      rows={2}
                      placeholder="Descrizione voce di capitolato / lavorazione…"
                      value={line.description || ''}
                      onChange={(e) => onUpdateLine(line.id, 'description', e.target.value)}
                    />
                    <div className="single-op-actions">
                      <button
                        type="button"
                        className="btn btn-icon"
                        onClick={() => onDuplicateLine(line.id)}
                        title="Duplica voce"
                        aria-label="Duplica voce"
                      >
                        ⧉
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-danger"
                        onClick={() => onRemoveLine(line.id)}
                        title="Elimina voce"
                        aria-label="Elimina voce"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <div className={`boq-editor-metrics ${boqMode === 'unit_prices' ? 'is-unit-only' : ''}`}>
                    <div className="field">
                      <label className="field-label">U.M.</label>
                      <input
                        className="input"
                        list={`unit-presets-${section.id}`}
                        placeholder="a corpo"
                        value={line.unit ?? ''}
                        onChange={(e) => onUpdateLine(line.id, 'unit', e.target.value)}
                      />
                    </div>

                    {boqMode === 'metric' ? (
                      <div className="field">
                        <label className="field-label">Quantità</label>
                        <input
                          className="input amount-input"
                          type="text"
                          inputMode="decimal"
                          placeholder="1"
                          value={line.quantity ?? ''}
                          onChange={(e) => onUpdateLine(line.id, 'quantity', e.target.value)}
                        />
                      </div>
                    ) : null}

                    <div className="field">
                      <label className="field-label">Prezzo unit. (€)</label>
                      <input
                        className="input amount-input"
                        type="text"
                        inputMode="decimal"
                        placeholder="0,00"
                        value={line.unit_price ?? ''}
                        onChange={(e) => onUpdateLine(line.id, 'unit_price', e.target.value)}
                      />
                    </div>

                    {boqMode === 'metric' ? (
                      <div className="field">
                        <span className="field-label">Importo</span>
                        <div className="boq-row-total amount">{formatEuro(rowTotal)}</div>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <datalist id={`unit-presets-${section.id}`}>
            {UNIT_PRESETS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>

          <div className="chip-row" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onAddLine}>
              + Aggiungi voce
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onPickLine}>
              Voci già usate…
            </button>
          </div>
        </div>
      ) : null}

      {/* 3. NOTE DELLA SEZIONE */}
      <div className="field" style={{ marginBottom: 14 }}>
        <div className="row-between" style={{ marginBottom: 4 }}>
          <label className="field-label" htmlFor={`sec-notes-${section.id}`}>
            Note della sezione (stampate in grigio nel PDF)
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="small muted">Posizione:</span>
            <select
              className="select"
              style={{ width: 'auto', minHeight: 30, padding: '3px 26px 3px 8px', fontSize: 12 }}
              value={notesPosition}
              onChange={(e) => onUpdateSection('notes_position', e.target.value)}
            >
              <option value="above">Sopra al prezzo</option>
              <option value="below">Sotto al prezzo</option>
            </select>
          </div>
        </div>
        <textarea
          id={`sec-notes-${section.id}`}
          className="textarea"
          rows={2}
          style={{ fontStyle: 'italic' }}
          placeholder="Es. Tutti i materiali sono a carico della committenza (opzionale)…"
          value={section.section_notes || ''}
          onChange={(e) => onUpdateSection('section_notes', e.target.value)}
        />
      </div>

      {/* 4. BLOCCO PREZZO A FINE SEZIONE */}
      <div className="amount-row">
        {sectionType === 'textual' && pricingMode === 'total' ? (
          <div className="field">
            <label className="field-label" htmlFor={`amount-${section.id}`}>
              Importo sezione (€)
            </label>
            <input
              id={`amount-${section.id}`}
              className="input amount-input"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={section.amount}
              onChange={(event) => onUpdateSection('amount', event.target.value)}
            />
          </div>
        ) : sectionType === 'boq' && boqMode === 'unit_prices' ? (
          <div className="field">
            <span className="field-label">Modalità prezzi</span>
            <div className="small muted" style={{ paddingTop: 8 }}>
              Elenco prezzi unitari
            </div>
          </div>
        ) : (
          <div className="field">
            <span className="field-label">Totale calcolato (€)</span>
            <div className="amount-auto-box amount">{formatEuro(sectionAmount)}</div>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor={`note-${section.id}`}>
            Dicitura IVA / Note prezzo
          </label>
          <input
            id={`note-${section.id}`}
            className="input"
            list="amount-notes"
            placeholder="+ IVA"
            value={section.amount_note}
            onChange={(event) => onUpdateSection('amount_note', event.target.value)}
          />
        </div>

        {!(sectionType === 'boq' && boqMode === 'unit_prices') ? (
          <div className="amount-preview">
            <span className="field-label">Anteprima riga prezzo</span>
            <span className="amount-preview-value">
              {pricing.kind === 'unit' ? `${pricing.label}:` : 'Il prezzo di quanto sopra descritto è:'}{' '}
              <strong>
                {formatEuro(sectionAmount)}
                {pricing.suffix}
                {section.amount_note ? ` ${section.amount_note}` : ''}
              </strong>
            </span>
          </div>
        ) : null}
      </div>

      <datalist id="amount-notes">
        {AMOUNT_NOTE_PRESETS.map((preset) => (
          <option key={preset} value={preset} />
        ))}
      </datalist>

      {/* 5. AZIONI SEZIONE */}
      <div className="row-between" style={{ marginTop: 14 }}>
        <label className="field" style={{ margin: 0 }} title="Le opzioni e i prezzi unitari restano fuori dal totale generale">
          <span className="field-label">Come conta nel totale</span>
          <select
            className="input"
            aria-label="Come conta nel totale"
            value={countMode}
            onChange={(event) => setCountMode(event.target.value)}
          >
            <option value="total">Prezzo a corpo (nel totale)</option>
            <option value="optional">Opzione alternativa (esclusa dal totale)</option>
            {Object.entries(PRICE_BASIS).map(([key, basis]) => (
              <option key={key} value={key}>
                {basis.label} (escluso dal totale)
              </option>
            ))}
          </select>
        </label>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => onMoveSection(-1)}
            disabled={index === 0}
            title="Sposta su"
            aria-label="Sposta sezione su"
          >
            ↑
          </button>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => onMoveSection(1)}
            disabled={index === sectionCount - 1}
            title="Sposta giù"
            aria-label="Sposta sezione giù"
          >
            ↓
          </button>
          <button
            type="button"
            className="btn btn-icon btn-danger"
            onClick={onRemoveSection}
            disabled={sectionCount <= 1}
            title="Elimina sezione"
            aria-label="Elimina sezione"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}