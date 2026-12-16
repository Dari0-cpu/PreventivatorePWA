import React from 'react';
import logoUrl from '../../assets/logo.png';
import { formatEuro, parseAmount } from '../../core/money';
import { DataTable, DocHeader, NotesBlock, PrintDocument, PrintSection } from '../../core/print';
import { computeLineAmount, computeQuoteTotals, filledLines } from './model';
import './print.css';

const money = (value) => (parseAmount(value) !== 0 ? formatEuro(value) : '—');
const pre = (value) => <span className="pk-pre">{value || '—'}</span>;
const qty = (value) => {
  const n = parseAmount(value);
  return n ? n.toLocaleString('it-IT') : '—';
};

function SectionLines({ section, lines }) {
  if (section.type !== 'boq') {
    const price = (line) =>
      section.amount_note && parseAmount(line.unit_price) !== 0
        ? `${formatEuro(line.unit_price)} ${section.amount_note}`
        : money(line.unit_price);
    return (
      <DataTable
        columns={[
          { id: 'n', label: 'N°', width: '8%', render: (_, i) => i + 1 },
          { id: 'description', label: 'Operazione', render: (line) => pre(line.description) },
          { id: 'price', label: 'Importo', width: '28%', align: 'right', render: price },
        ]}
        rows={lines}
      />
    );
  }

  const metric = section.boq_mode !== 'unit_prices';
  const columns = [
    { id: 'code', label: 'N°', width: '8%', render: (line, i) => line.code?.trim() || String(i + 1).padStart(2, '0') },
    { id: 'description', label: 'Descrizione', render: (line) => pre(line.description) },
    { id: 'unit', label: 'U.M.', width: '9%', render: (line) => line.unit || 'a corpo' },
    metric && { id: 'qty', label: 'Q.tà', width: '9%', align: 'right', render: (line) => qty(line.quantity) },
    { id: 'price', label: 'Prezzo unit.', width: '15%', align: 'right', render: (line) => money(line.unit_price) },
    metric && {
      id: 'total',
      label: 'Importo',
      width: '15%',
      align: 'right',
      render: (line) => money(computeLineAmount(line, section)),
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
  const title = `${section.title || `Sezione ${index + 1}`}${section.is_optional ? ' (Opzione alternativa)' : ''}`;

  return (
    <PrintSection title={title} keepTogether={!list}>
      {!list && section.body ? <NotesBlock html={section.body} /> : null}
      {!list && !section.body ? <div className="pq-note">Descrizione da compilare…</div> : null}
      {list && lines.length > 0 ? <SectionLines section={section} lines={lines} /> : null}
      {list && lines.length === 0 ? <div className="pq-note">Nessuna voce inserita…</div> : null}
      {below ? null : note}
      {amount !== 0 ? (
        <div className="pq-price">
          {boq ? 'Totale computo sezione:' : 'Il prezzo di quanto sopra descritto è:'} <strong>{formatEuro(amount)}</strong>
          {section.amount_note ? ` ${section.amount_note}` : ''}
        </div>
      ) : boq && section.boq_mode === 'unit_prices' && section.amount_note ? (
        <div className="pq-note">Prezzi unitari espressi {section.amount_note}.</div>
      ) : null}
      {below ? note : null}
    </PrintSection>
  );
}

/** Stampa del preventivo, costruita con i mattoncini del kit. */
export function QuotePrint({ doc }) {
  const issuer = doc.issuer || {};
  const client = doc.client || {};
  const name = issuer.name || 'CRI.MA. IMPIANTI S.R.L.';
  const totals = computeQuoteTotals(doc.sections);
  const city = [client.cap, client.city, client.province ? `(${client.province})` : ''].filter(Boolean).join(' ');

  return (
    <PrintDocument
      data-schema="preventivo"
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
      <DocHeader
        title="PREVENTIVO"
        number={String(doc.quote_number || '').trim()}
        date={doc.date}
        issuer={{ ...issuer, name }}
        logo={logoUrl}
      />

      <div className="pq-addressee">
        <div>
          {client.salutation || 'SPETT.LE'} <strong>{client.name?.trim() || 'Destinatario da compilare'}</strong>
        </div>
        {client.address ? <div>{client.address}</div> : null}
        {city ? <div>{city}</div> : null}
        {client.tax_id ? <div>P.IVA / C.F.: {client.tax_id}</div> : null}
      </div>

      <div className="pq-object">OGGETTO: {doc.object_title || 'Preventivo di spesa come da capitolato.'}</div>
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
        <PrintSection keepTogether>
          {totals.optionsTotal !== 0 ? (
            <div className="pq-total">
              <span>Opzioni alternative (escluse)</span>
              <span>{formatEuro(totals.optionsTotal)}</span>
            </div>
          ) : null}
          <div className="pq-total is-grand">
            <span>TOTALE COMPLESSIVO</span>
            <span>{formatEuro(totals.total)}</span>
          </div>
        </PrintSection>
      ) : null}

      {doc.payment_terms?.trim() ? <NotesBlock title="Modalità di pagamento" text={doc.payment_terms} /> : null}
      {doc.notes?.trim() ? <NotesBlock title="Esclusioni" text={doc.notes} /> : null}
    </PrintDocument>
  );
}
