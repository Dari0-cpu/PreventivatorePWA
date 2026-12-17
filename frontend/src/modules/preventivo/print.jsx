import React from 'react';
import logoUrl from '../../assets/logo.png';
import { formatEuro, parseAmount } from '../../core/money';
import { DataTable, NotesBlock, PrintDocument, PrintSection } from '../../core/print';
import { formatDateIt } from '../../core/forms/datetime';
import { computeLineAmount, computeQuoteTotals, filledLines, sectionPricing } from './model';
import './print.css';

const money = (value) => (parseAmount(value) !== 0 ? formatEuro(value) : '—');
const pre = (value) => <span className="pk-pre">{value || '—'}</span>;
const qty = (value) => {
  const n = parseAmount(value);
  return n ? n.toLocaleString('it-IT') : '—';
};

/** Testata in stile lettera: azienda a sinistra; numero, data e destinatario a destra, sopra la riga. */
function QuoteHeader({ doc, issuer, name }) {
  const client = doc.client || {};
  const number = String(doc.quote_number || '').trim();
  const city = [client.cap, client.city, client.province ? `(${client.province})` : ''].filter(Boolean).join(' ');
  const issuerLines = [issuer.address, issuer.vat ? `P.IVA ${issuer.vat}` : '', issuer.phone, issuer.email].filter(Boolean);

  return (
    <header className="pq-header">
      <div className="pq-issuer">
        <img className="pq-logo" src={logoUrl} alt="" />
        <div>
          <div className="pq-issuer-name">{name}</div>
          {issuerLines.map((line) => (
            <div className="pq-issuer-line" key={line}>
              {line}
            </div>
          ))}
        </div>
      </div>

      <div className="pq-meta">
        <h1 className="pq-doc-number">
          PREVENTIVO{number ? <> N° {number}</> : null}
        </h1>
        {doc.date ? <div className="pq-doc-date">Data: {formatDateIt(doc.date)}</div> : null}

        <div className="pq-addressee">
          <div className="pq-addressee-name">
            <span className="pq-salutation">{client.salutation || 'SPETT.LE'}</span>{' '}
            {client.name?.trim() || 'Destinatario da compilare'}
          </div>
          {client.address ? <div>{client.address}</div> : null}
          {city ? <div>{city}</div> : null}
          {client.tax_id ? <div>P.IVA / C.F.: {client.tax_id}</div> : null}
        </div>
      </div>
    </header>
  );
}

/** Voci con prezzo singolo: elenco numerato, prezzo allineato a destra. */
function SingleList({ section, lines, suffix = '' }) {
  return (
    <ol className="pq-list">
      {lines.map((line, i) => {
        const value = parseAmount(line.unit_price);
        return (
          <li className="pq-list-item" key={line.id ?? i}>
            <span className="pq-list-num">{i + 1}.</span>
            <span className="pq-list-text">{pre(line.description)}</span>
            <span className={`pq-list-price${value < 0 ? ' is-negative' : ''}`}>
              {money(line.unit_price)}
              {value !== 0 ? suffix : ''}
              {value !== 0 && section.amount_note ? <small> {section.amount_note}</small> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function BoqTable({ section, lines }) {
  const metric = section.boq_mode !== 'unit_prices';
  const columns = [
    { id: 'code', label: 'N°', width: '7%', render: (line, i) => line.code?.trim() || String(i + 1).padStart(2, '0') },
    { id: 'description', label: 'Descrizione', render: (line) => pre(line.description) },
    { id: 'unit', label: 'U.M.', width: '9%', render: (line) => line.unit || 'a corpo' },
    metric && { id: 'qty', label: 'Q.tà', width: '8%', align: 'right', render: (line) => qty(line.quantity) },
    { id: 'price', label: 'Prezzo unit.', width: '15%', align: 'right', render: (line) => money(line.unit_price) },
    metric && {
      id: 'total',
      label: 'Importo',
      width: '15%',
      align: 'right',
      render: (line) => <strong>{money(computeLineAmount(line, section))}</strong>,
    },
  ];
  return <DataTable columns={columns.filter(Boolean)} rows={lines} />;
}

function QuoteSection({ section, index, amount }) {
  const boq = section.type === 'boq';
  const list = boq || section.pricing_mode === 'single';
  const lines = list ? filledLines(section) : [];
  const note = section.section_notes?.trim() ? <div className="pq-note">{section.section_notes}</div> : null;
  const below = section.notes_position === 'below';
  const pricing = sectionPricing(section);
  const title = (
    <>
      {section.title || `Sezione ${index + 1}`}
      {pricing.kind !== 'total' ? <span className="pq-optional"> {pricing.label}</span> : null}
    </>
  );
  const kindClass = { optional: 'pq-is-optional', unit: 'pq-is-unit', total: '' }[pricing.kind];

  return (
    <PrintSection title={title} keepTogether={!list} className={kindClass}>
      {below ? null : note}
      {!list && section.body ? (
        <div className="pq-body">
          <NotesBlock html={section.body} />
        </div>
      ) : null}
      {!list && !section.body ? <div className="pq-note">Descrizione da compilare…</div> : null}
      {list && lines.length > 0 ? (
        boq ? <BoqTable section={section} lines={lines} /> : <SingleList section={section} lines={lines} suffix={pricing.suffix} />
      ) : null}
      {list && lines.length === 0 ? <div className="pq-note">Nessuna voce inserita…</div> : null}
      {below ? note : null}
      {/* con un prezzo unitario la somma delle voci non ha senso: il prezzo è su ogni riga */}
      {amount !== 0 && !(list && pricing.kind === 'unit') ? (
        <div className="pq-price">
          <span>
            {pricing.kind === 'unit'
              ? pricing.label
              : boq
                ? 'Totale computo sezione'
                : 'Il prezzo di quanto sopra descritto è'}
          </span>
          <span className="pq-price-value">
            {formatEuro(amount)}
            {pricing.suffix}
            {section.amount_note ? <small> {section.amount_note}</small> : null}
          </span>
        </div>
      ) : boq && section.boq_mode === 'unit_prices' && section.amount_note ? (
        <div className="pq-note">Prezzi unitari espressi {section.amount_note}.</div>
      ) : null}
    </PrintSection>
  );
}

/** Stampa del preventivo: lettera commerciale costruita sul kit di stampa. */
export function QuotePrint({ doc }) {
  const issuer = doc.issuer || {};
  const name = issuer.name || 'CRI.MA. IMPIANTI S.R.L.';
  const totals = computeQuoteTotals(doc.sections);
  const payment = doc.payment_terms?.trim();
  const exclusions = doc.notes?.trim();

  return (
    <PrintDocument
      data-schema="preventivo"
      className="pq-doc"
      runningFooter={
        <>
          <span>
            <strong>{name}</strong>
            {issuer.address ? ` — ${issuer.address}` : ''}
            {issuer.vat ? ` — P.IVA ${issuer.vat}` : ''}
          </span>
          <span>{[issuer.phone, issuer.email].filter(Boolean).join(' · ')}</span>
        </>
      }
    >
      <QuoteHeader doc={doc} issuer={issuer} name={name} />

      <div className="pq-object">
        <span className="pq-object-label">OGGETTO:</span>
        <span className="pq-object-value">{doc.object_title || 'Preventivo di spesa come da capitolato.'}</span>
      </div>
      {doc.doc_title?.trim() ? <div className="pq-title">{doc.doc_title.trim()}</div> : null}
      {doc.intro_text?.trim() ? <div className="pq-intro">{doc.intro_text.trim()}</div> : null}

      {doc.sections.map((section, index) => (
        <QuoteSection
          key={section.id}
          section={section}
          index={index}
          amount={totals.bySection[section.id]?.amount || 0}
        />
      ))}

      {doc.show_total ? (
        <div className="pq-totals pk-avoid-break">
          {totals.optionsTotal !== 0 ? (
            <div className="pq-total-row">
              <span>Opzioni alternative (escluse dal totale)</span>
              <span>{formatEuro(totals.optionsTotal)}</span>
            </div>
          ) : null}
          <div className="pq-grand-total">
            <span>TOTALE COMPLESSIVO</span>
            <span>{formatEuro(totals.total)}</span>
          </div>
          {totals.unitPriced > 0 ? (
            <div className="pq-total-note">
              I prezzi unitari (al metro, cadauno, orari) non sono compresi nel totale: si applicano alle quantità effettive.
            </div>
          ) : null}
        </div>
      ) : null}

      {payment || exclusions ? (
        <div className={`pq-terms pk-avoid-break${payment && exclusions ? ' is-double' : ''}`}>
          {payment ? (
            <div className="pq-term">
              <div className="pq-term-title">Modalità di pagamento</div>
              <div className="pk-pre">{payment}</div>
            </div>
          ) : null}
          {exclusions ? (
            <div className="pq-term">
              <div className="pq-term-title">Esclusioni</div>
              <div className="pk-pre">{exclusions}</div>
            </div>
          ) : null}
        </div>
      ) : null}

      {doc.show_signatures === false ? null : (
      <div className="pq-sign pk-avoid-break">
        <div className="pq-sign-box">
          <div className="pq-sign-label">{name}</div>
          <div className="pq-sign-line" />
        </div>
        <div className="pq-sign-box">
          <div className="pq-sign-label">Per accettazione (data, timbro e firma)</div>
          <div className="pq-sign-line" />
        </div>
      </div>
      )}
    </PrintDocument>
  );
}
