import React from 'react';
import logoUrl from '../../assets/logo.png';
import { formatDateIt } from '../../core/forms/datetime';
import { DataTable } from '../../core/print';
import { resolveIssuer } from '../../core/print/issuer';
import { dataEstesa, ordinaVisite } from './calendario';
import './calendario.css';

const COLONNE = (articolo) => [
  { id: 'n', label: 'N°', width: '6%', align: 'center', render: (_, index) => <strong>{index + 1}</strong> },
  { id: 'data', label: 'Data Proposta', width: '22%', render: (row) => <strong className="cal-data">{dataEstesa(row.data)}</strong> },
  {
    id: 'tipo',
    label: `Tipologia di Intervento (Art. ${articolo})`,
    width: '31%',
    render: (row) => (
      <>
        <strong>{row.titolo}</strong>
        {row.descrizione ? <div className="pk-pre">{row.descrizione}</div> : null}
      </>
    ),
  },
  { id: 'impianti', label: 'Impianti Interessati', width: '23%' },
  { id: 'riferimento', label: 'Riferimento', width: '18%', render: (row) => <span className="cal-rif">{row.riferimento}</span> },
];

const Firma = ({ label, name }) => (
  <div className="cal-sign" data-sign-box>
    <div className="pk-label">{label}</div>
    <div>{name}</div>
    <div className="cal-sign-line" />
  </div>
);

/** Allegato operativo: calendario delle visite di un anno. */
export function CalendarioPrint({ doc, issuer: rawIssuer }) {
  const issuer = resolveIssuer(rawIssuer);
  const footer = [`${issuer.name} · P.IVA ${issuer.vat}`, `Allegato Calendario ${doc.anno}`];
  // Il testo finisce dentro una stringa CSS: via i caratteri che la chiuderebbero
  const piede = footer.join(' · ').replace(/["\\\r\n]/g, ' ');

  return (
    <div className="pk-doc cal-doc">
      <style>{`@page calendario {
        size: A4 portrait;
        margin: 14mm 16mm 20mm;
        @bottom-left { content: "${piede}"; width: 75%; font: 7.5pt Inter, Arial, sans-serif; color: #64748b; }
        @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 7.5pt Inter, Arial, sans-serif; color: #64748b; }
      }`}</style>

      <header className="pk-header">
        <div className="pk-header-issuer">
          <img className="pk-logo" src={logoUrl} alt="" />
          <div>
            <div className="pk-issuer-name cal-issuer">{issuer.name}</div>
            <div className="pk-issuer-contact">
              {[issuer.address, `Tel. ${issuer.phone}`, doc.pec ? `PEC: ${doc.pec}` : ''].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>
        <div className="pk-header-doc cal-badge">
          <strong>ALLEGATO OPERATIVO</strong>
          <div>
            Contratto N° {doc.contratto_number || '—'} del {formatDateIt(doc.contratto_date)}
          </div>
        </div>
      </header>

      <h1 className="pk-title">Calendario Interventi di Manutenzione Programmata</h1>
      <p className="cal-periodo">
        Piano cronologico delle visite programmate per l’anno {doc.anno} (01/01/{doc.anno} – 31/12/{doc.anno})
      </p>

      <table className="cal-info">
        <tbody>
          <tr>
            <th>Committente</th>
            <td>{doc.committente}</td>
            <th>Ubicazione Impianto</th>
            <td>{doc.ubicazione}</td>
          </tr>
          <tr>
            <th>Impianti in Contratto</th>
            <td>{doc.impianti}</td>
            <th>Totale Visite Annue</th>
            <td>{doc.totale_visite}</td>
          </tr>
        </tbody>
      </table>

      <h2 className="cal-h2">Programma Cronologico delle Visite — Anno {doc.anno}</h2>
      <DataTable columns={COLONNE(doc.articoli.servizio)} rows={ordinaVisite(doc.visite)} emptyText="Nessuna visita in programma" />

      {doc.note.trim() ? (
        <div className="cal-note pk-avoid-break">
          <strong>{doc.note_titolo}</strong>
          <ul>
            {doc.note.split('\n').filter((line) => line.trim()).map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="cal-signs pk-avoid-break">
        <Firma label="Per l’Impresa Manutentrice" name={issuer.name} />
        <Firma label="Per presa visione — Il Committente" name={doc.committente} />
      </div>

      {/* In stampa lo scrive @page, su ogni foglio e col numero di pagina */}
      <div className="pk-running-footer cal-screen-footer">
        {footer.map((text) => <span key={text}>{text}</span>)}
      </div>
    </div>
  );
}
