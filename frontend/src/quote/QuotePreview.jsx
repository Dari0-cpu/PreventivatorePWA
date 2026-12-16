import React from 'react';
import { formatCurrency, formatDate } from '../lib/format';
import { computeQuoteTotals, computeLineAmount, parseAmount } from '../lib/totals';
import { sanitizeHtml } from '../core/sanitize';
import logoUrl from '../assets/logo.png';

/** Formatta CAP, Città e Provincia su una riga pulita in stile lettera commerciale. */
function formatCityLine(client) {
  if (!client) return '';
  const cityPart = [client.cap, client.city].filter(Boolean).join(' ');
  const provPart = client.province ? `(${client.province})` : '';
  return [cityPart, provPart].filter(Boolean).join(' ').trim();
}

/** Documento finale: layout aziendale in verde, ispirato al modello Canva. */
export function QuotePreview({ quote }) {
  const totals = computeQuoteTotals(quote.sections);
  const hasClient = Boolean((quote.client?.name || '').trim());
  const cityLine = formatCityLine(quote.client);
  const docNumber = (quote.quote_number || '').trim()
    ? `PREVENTIVO N° ${quote.quote_number.trim()}`
    : 'PREVENTIVO';

  return (
    <article className="doc" id="documento-preventivo">
      {/* 1. INTESTAZIONE STILE CANVA CON ACCENTO VERDE */}
      <header className="doc-header-canva">
        <div className="doc-header-top">
          <div className="doc-brand-with-logo">
            <img
              src={logoUrl}
              alt="Logo"
              className="doc-logo-img"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div>
              <div className="doc-brand-name">
                {quote.issuer.name || 'CRI.MA. IMPIANTI S.R.L.'}
              </div>
              <div className="doc-brand-lines">
                {quote.issuer.address ? <div>{quote.issuer.address}</div> : null}
                {quote.issuer.vat ? <div>P.IVA: {quote.issuer.vat}</div> : null}
                {quote.issuer.email ? <div>{quote.issuer.email}</div> : null}
                {quote.issuer.phone ? <div>{quote.issuer.phone}</div> : null}
              </div>
            </div>
          </div>

          <div className="doc-meta-box">
            <div className="doc-quote-num">{docNumber}</div>
            <div className="doc-date">Data: {formatDate(quote.date) || '—'}</div>

            <div className="doc-addressee-canva">
              <div className="doc-recipient-title">
                <span className="doc-salutation-inline">
                  {quote.client.salutation || 'SPETT.LE'}
                </span>{' '}
                <span className="doc-client-name-inline">
                  {hasClient ? quote.client.name : 'Destinatario da compilare'}
                </span>
              </div>
              {quote.client.address ? (
                <div className="doc-client-addr">{quote.client.address}</div>
              ) : null}
              {cityLine ? <div className="doc-client-addr">{cityLine}</div> : null}
              {quote.client.tax_id ? (
                <div className="doc-client-addr">P.IVA / C.F.: {quote.client.tax_id}</div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="doc-header-divider" />
      </header>

      {/* 2. OGGETTO + TITOLO + INTESTAZIONE CENTRATA */}
      <div className="doc-head-block">
        <div className="doc-object-bar">
          <span className="doc-object-label">OGGETTO:</span>
          <span className="doc-object-value">
            {quote.object_title || 'Preventivo di spesa come da capitolato.'}
          </span>
        </div>

        {(quote.doc_title || '').trim() ? (
          <div className="doc-heading-title">{quote.doc_title.trim()}</div>
        ) : null}

        {(quote.intro_text || '').trim() ? (
          <div className="doc-intro-text">{quote.intro_text.trim()}</div>
        ) : null}
      </div>

      {/* 3. SEZIONI DEL PREVENTIVO */}
      {quote.sections.map((section, sectionIndex) => {
        const sectionType = section.type === 'boq' ? 'boq' : 'textual';
        const pricingMode = section.pricing_mode === 'single' ? 'single' : 'total';
        const boqMode = section.boq_mode === 'unit_prices' ? 'unit_prices' : 'metric';
        const amount = totals.bySection[section.id]?.amount || 0;
        const hasSectionNotes = Boolean((section.section_notes || '').trim());
        const notesPos = section.notes_position || 'above';

        const filledLines = (section.lines || []).filter(
          (l) =>
            (l.description || '').trim() ||
            parseAmount(l.unit_price) > 0 ||
            (l.code || '').trim(),
        );

        const isListLayout =
          sectionType === 'boq' || (sectionType === 'textual' && pricingMode === 'single');

        return (
          <section
            className={`doc-section ${isListLayout ? 'is-breakable' : ''}`}
            key={section.id}
          >
            <div className="doc-section-title">
              <span>
                {section.title || `Sezione ${sectionIndex + 1}`}
                {section.is_optional ? (
                  <span className="doc-opt-label"> (Opzione alternativa)</span>
                ) : null}
              </span>
            </div>

            {/* A) TESTUALE — TOTALE */}
            {sectionType === 'textual' && pricingMode === 'total' ? (
              section.body ? (
                <div
                  className="doc-body"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(section.body) }}
                />
              ) : (
                <div className="doc-empty">Descrizione da compilare…</div>
              )
            ) : null}

            {/* B) TESTUALE — SINGOLO (Operazione + prezzo allineato) */}
            {sectionType === 'textual' && pricingMode === 'single' ? (
              filledLines.length > 0 ? (
                <div className="doc-single-list">
                  {filledLines.map((line, i) => {
                    const price = parseAmount(line.unit_price);
                    return (
                      <div className="doc-single-item" key={line.id}>
                        <div className="doc-single-left">
                          <span className="doc-single-num">{i + 1}.</span>
                          <span className="doc-single-desc">
                            {line.description || '—'}
                          </span>
                        </div>
                        <div className="doc-single-price">
                          {price > 0 ? (
                            <>
                              <strong>€ {formatCurrency(price)}</strong>
                              {section.amount_note ? (
                                <span className="doc-single-vat">
                                  {' '}
                                  {section.amount_note}
                                </span>
                              ) : null}
                            </>
                          ) : (
                            <span className="doc-single-vat">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="doc-empty">Nessuna operazione inserita…</div>
              )
            ) : null}

            {/* C) COMPUTO METRICO ESTIMATIVO / ELENCO PREZZI UNITARI */}
            {sectionType === 'boq' ? (
              filledLines.length > 0 ? (
                <table className="doc-boq-table">
                  <thead>
                    <tr>
                      <th className="col-code">N°</th>
                      <th className="col-desc">Descrizione</th>
                      <th className="col-um">U.M.</th>
                      {boqMode === 'metric' ? <th className="col-qty">Q.tà</th> : null}
                      <th className="col-unit-price">Prezzo Unit.</th>
                      {boqMode === 'metric' ? <th className="col-total">Importo</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {filledLines.map((line, i) => {
                      const unitPrice = parseAmount(line.unit_price);
                      const qty = parseAmount(line.quantity);
                      const rowTotal = computeLineAmount(line, section);
                      return (
                        <tr key={line.id}>
                          <td className="col-code">
                            {(line.code || '').trim() || String(i + 1).padStart(2, '0')}
                          </td>
                          <td className="col-desc">{line.description || '—'}</td>
                          <td className="col-um">{line.unit || 'a corpo'}</td>
                          {boqMode === 'metric' ? (
                            <td className="col-qty">
                              {qty ? qty.toLocaleString('it-IT') : '—'}
                            </td>
                          ) : null}
                          <td className="col-unit-price">
                            {unitPrice > 0 ? `€ ${formatCurrency(unitPrice)}` : '—'}
                          </td>
                          {boqMode === 'metric' ? (
                            <td className="col-total">
                              {rowTotal > 0 ? `€ ${formatCurrency(rowTotal)}` : '—'}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="doc-empty">Nessuna voce inserita nel computo…</div>
              )
            ) : null}

            {/* Note SOPRA al prezzo */}
            {hasSectionNotes && notesPos === 'above' ? (
              <div className="doc-section-notes">{section.section_notes}</div>
            ) : null}

            {/* Riquadro Prezzo contabile */}
            {amount > 0 ? (
              <div className="doc-section-price-box">
                <span className="doc-price-prefix">
                  {sectionType === 'boq'
                    ? 'Totale computo sezione:'
                    : 'Il prezzo di quanto sopra descritto è:'}
                </span>{' '}
                <strong className="doc-price-figure">€ {formatCurrency(amount)}</strong>
                {section.amount_note ? (
                  <span className="doc-price-vat"> {section.amount_note}</span>
                ) : null}
              </div>
            ) : sectionType === 'boq' && boqMode === 'unit_prices' && section.amount_note ? (
              <div className="doc-section-notes">
                Prezzi unitari espressi {section.amount_note}.
              </div>
            ) : null}

            {/* Note SOTTO al prezzo */}
            {hasSectionNotes && notesPos === 'below' ? (
              <div className="doc-section-notes">{section.section_notes}</div>
            ) : null}
          </section>
        );
      })}

      {/* 4. TOTALE COMPLESSIVO (Solo se spuntato) */}
      {quote.show_total ? (
        <div className="doc-totals">
          {totals.optionsTotal > 0 ? (
            <div className="doc-totals-row">
              <span>Opzioni alternative (escluse)</span>
              <span className="num">€ {formatCurrency(totals.optionsTotal)}</span>
            </div>
          ) : null}
          <div className="doc-totals-row grand">
            <span>TOTALE COMPLESSIVO</span>
            <span className="num">€ {formatCurrency(totals.total)}</span>
          </div>
        </div>
      ) : null}

      {/* 5. PAGAMENTO ED ESCLUSIONI */}
      {(quote.payment_terms || '').trim() ? (
        <div className="doc-block">
          <div className="doc-block-title">Modalità di pagamento</div>
          <div className="doc-block-body">{quote.payment_terms}</div>
        </div>
      ) : null}

      {(quote.notes || '').trim() ? (
        <div className="doc-block">
          <div className="doc-block-title">Esclusioni</div>
          <div className="doc-block-body">{quote.notes}</div>
        </div>
      ) : null}

      {/* 6. PIÈ DI PAGINA (In anteprima e in stampa diretta) */}
      <footer className="doc-clean-footer" data-html2canvas-ignore="true">
        <span>
          <strong>{quote.issuer.name || 'CRI.MA. IMPIANTI S.R.L.'}</strong>
          {quote.issuer.address ? ` — ${quote.issuer.address}` : ''}
          {quote.issuer.vat ? ` — P.IVA ${quote.issuer.vat}` : ''}
        </span>
        <span>
          {[quote.issuer.phone, quote.issuer.email].filter(Boolean).join(' · ')}
        </span>
      </footer>
    </article>
  );
}