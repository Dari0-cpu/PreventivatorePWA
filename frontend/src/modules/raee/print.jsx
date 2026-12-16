import React from 'react';
import logoUrl from '../../assets/logo.png';
import { formatDateIt } from '../../core/forms/datetime';
import {
  CheckboxGrid,
  DataTable,
  DocHeader,
  FieldGrid,
  Paragraph,
  PrintDocument,
  PrintSection,
  SignatureBlock,
  resolveIssuer,
} from '../../core/print';
import { todayIso } from '../../lib/format';
import {
  FASI_TRASPORTO_RAEE,
  computeArchiveDepositSummary,
  computeRaeeTotals,
  getRaeeDestinationLocation,
  getRaeeOriginLocation,
} from './model';

const BLANK_DATE = '____ / ____ / ________';
const dateOrBlank = (value) => formatDateIt(value) || BLANK_DATE;

function footer(issuer, raee, label) {
  return (
    <>
      <span>
        {issuer.name} · P.IVA {issuer.vat} · CdC RAEE D6: {raee?.codice_cdc_d6 || '—'}
      </span>
      <span>{label} · Conservare per 3 anni</span>
    </>
  );
}

/** Documento di trasporto RAEE (1 pagina A4): layout dello schema `raee`. */
export function RaeePrint({ doc: raee, issuer: issuerProp }) {
  const issuer = resolveIssuer(issuerProp);
  const cli = raee.cliente || {};
  const dest = raee.destinatario || {};
  const tr = raee.trasporto || {};
  const ren = raee.rentri || {};
  const items = Array.isArray(raee.items) ? raee.items : [];
  const totals = computeRaeeTotals(raee);
  const rentri = raee.regime === 'ordinario_rentri';
  const refs = [
    raee.source_libretto_number ? `Libretto N° ${raee.source_libretto_number}` : '',
    raee.source_intervento_number ? `Rapporto N° ${raee.source_intervento_number}` : '',
    raee.rif_scheda_fgas ? `Scheda F-Gas N° ${raee.rif_scheda_fgas}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const destination = getRaeeDestinationLocation(raee);

  const columns = [
    { id: 'raggruppamento', label: 'Ragg.', width: '8%' },
    { id: 'eer', label: 'Codice EER', width: '13%', render: (it) => [it.codice_eer, it.caratteristica_hp].filter(Boolean).join(' · ') },
    {
      id: 'descrizione',
      label: 'Descrizione apparecchiatura RAEE',
      render: (it) => (
        <>
          {it.descrizione}
          {it.apparecchio_nuovo_rif ? <div className="pk-note">In sost. con: {it.apparecchio_nuovo_rif}</div> : null}
        </>
      ),
    },
    { id: 'marca', label: 'Marca / Modello / S/N', width: '20%', render: (it) => [it.marca_modello, it.matricola ? `S/N ${it.matricola}` : ''].filter(Boolean).join(' · ') },
    { id: 'quantita', label: 'Pezzi', width: '8%', align: 'center' },
    { id: 'peso_kg', label: 'Kg cad.', width: '10%', align: 'right' },
    { id: 'integro', label: 'Int.', width: '7%', align: 'center', render: (it) => (it.integro ? 'Sì' : 'No') },
  ];

  return (
    <PrintDocument compact className="pk-dense" id="documento-raee" runningFooter={footer(issuer, raee, `DDT RAEE N° ${raee.ddt_number || '—'}`)}>
      <DocHeader
        title="Documento di trasporto RAEE (DDT “1 contro 1”)"
        subtitle="Art. 11, c. 8 D.Lgs. 49/2014 (agg. L. 166/2024 e L. 147/2025) · ex Allegato II D.M. 65/2010"
        number={raee.ddt_number || '—'}
        date={raee.date}
        issuer={issuer}
        logo={logoUrl}
      />
      <PrintSection
        title={
          rentri
            ? 'Regime ordinario RENTRI (D.M. 59/2023): abbinare obbligatoriamente al formulario digitale xFIR'
            : 'Regime semplificato “1 contro 1” (Art. 11 D.Lgs. 49/2014): sostituisce il FIR · esonero RENTRI e MUD'
        }
      >
        <FieldGrid
          items={[
            { label: 'Origine', value: raee.origine === 'professionale' ? 'RAEE professionale' : 'RAEE domestico', width: 1 / 2 },
            { label: 'Ora partenza', value: raee.ora_inizio_trasporto, width: 1 / 2 },
          ]}
        />
      </PrintSection>

      <PrintSection title="1. Installatore / distributore, fase di trasporto e iscrizione CdC RAEE">
        <CheckboxGrid
          columns={3}
          title="Tratta trasporto"
          items={FASI_TRASPORTO_RAEE.map((f) => ({ key: f.id, label: f.short, checked: raee.fase_trasporto === f.id }))}
        />
        <FieldGrid
          items={[
            { label: 'Impresa installatrice / distributore', value: issuer.name, width: 1 / 2 },
            { label: 'Codice iscrizione CdC RAEE (D6)', value: raee.codice_cdc_d6, width: 1 / 2 },
            { label: 'Rif. documento fornitura nuovo AEE', value: raee.rif_fattura_nuovo, width: 1 / 2 },
            { label: 'Rif. interni', value: refs, width: 1 / 2 },
          ]}
        />
      </PrintSection>

      <PrintSection title="2. Luogo di produzione / ritiro (origine) e di destinazione">
        <FieldGrid
          items={[
            { label: 'Mittente / detentore (cliente)', value: cli.nome, width: 1 / 2 },
            { label: 'C.F. / P.IVA / Tel.', value: [cli.p_iva_cf, cli.telefono].filter(Boolean).join(' · '), width: 1 / 2 },
            { label: 'Luogo di produzione / carico del rifiuto', value: getRaeeOriginLocation(raee), width: 1 },
            {
              label: 'Luogo di destinazione',
              value: destination && raee.fase_trasporto !== 'cliente_to_d6' && dest.autorizzazione ? `${destination} (Aut. ${dest.autorizzazione})` : destination,
              width: 1,
            },
          ]}
        />
      </PrintSection>

      <PrintSection title="3. Tipologia di materiale, codici EER e quantitativi">
        <DataTable
          columns={columns}
          rows={items}
          footer={
            <tr>
              <td colSpan={4} style={{ textAlign: 'right' }}>
                <strong>TOTALE CARICO RAEE</strong>
              </td>
              <td style={{ textAlign: 'center' }}>{totals.totalQty || '—'}</td>
              <td style={{ textAlign: 'right' }}>{totals.totalKg > 0 ? `${totals.totalKg} kg` : '____ kg'}</td>
              <td />
            </tr>
          }
        />
      </PrintSection>

      <PrintSection title={rentri ? '4. Estremi del trasporto e riferimenti RENTRI' : '4. Estremi del trasporto'}>
        <FieldGrid
          items={[
            {
              label: 'Trasporto eseguito da',
              value: tr.eseguito_da === 'terzi' ? tr.trasportatore_terzo || 'Trasportatore terzo incaricato' : `${issuer.name} (mezzo proprio)`,
              width: 1 / 2,
            },
            { label: 'Targa automezzo', value: tr.targa_automezzo, width: 1 / 4 },
            { label: 'Conducente', value: tr.conducente, width: 1 / 4 },
            { label: 'Data conferimento finale', value: dateOrBlank(raee.data_conferimento_finale), width: 1 / 2 },
            ...(rentri
              ? [
                  { label: 'Codice iscrizione RENTRI', value: raee.codice_rentri, width: 1 / 2 },
                  { label: 'Numero xFIR digitale', value: ren.numero_xfir, width: 1 / 2 },
                  { label: 'N° registro cronologico RENTRI', value: ren.numero_registro_cronologico, width: 1 / 2 },
                  {
                    label: '4ª copia / esito chiusura',
                    value: ren.quarta_copia_ricevuta ? `Ricevuta${ren.data_quarta_copia ? ` il ${formatDateIt(ren.data_quarta_copia)}` : ''}` : '',
                    width: 1 / 2,
                  },
                ]
              : []),
            { label: 'Note / stato di integrità / F-Gas', value: raee.note, width: 1 },
          ]}
        />
      </PrintSection>

      <PrintSection keepTogether>
        <SignatureBlock
          items={[
            { key: 'c', label: 'Firma Cliente / Produttore (presa consegna)', name: cli.nome || 'Firma leggibile' },
            { key: 'i', label: 'Firma Installatore / Conducente', name: `${tr.conducente || issuer.name} (timbro e firma)` },
            { key: 'd', label: 'Timbro e firma accettazione CdR / Impianto', name: 'Data, ora arrivo e peso verificato' },
          ]}
        />
        <Paragraph small>
          Il ritiro “1 contro 1” semplificato richiede la registrazione del luogo di deposito preliminare sul portale CdC RAEE
          (D6). I RAEE nel deposito preliminare vanno avviati a CdR / impianto ogni 3 mesi o al raggiungimento di 3.500 kg per
          raggruppamento (comunque entro 1 anno). I RAEE professionali non possono essere conferiti ai CdR comunali. Per i RAEE
          R1 con recupero di gas fluorurati effettuare comunicazione alla Banca Dati F-Gas entro 30 giorni.
        </Paragraph>
      </PrintSection>
    </PrintDocument>
  );
}

/** Schedario di carico e scarico: tutto l'archivio, con i totali dell'anno e la giacenza in D6. */
export function RaeeLedgerPrint({ doc: raee, docs = [], issuer: issuerProp }) {
  const issuer = resolveIssuer(issuerProp);
  const summary = computeArchiveDepositSummary(docs);
  const rows = [...docs].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const kg = (value) => `${value} kg`;

  const columns = [
    { id: 'ddt_number', label: 'N° DDT', width: '7%' },
    { id: 'date', label: 'Data ritiro', width: '10%', render: (r) => formatDateIt(r.date) || '—' },
    {
      id: 'cliente',
      label: 'Cliente / luogo produzione',
      width: '21%',
      render: (r) => [r.cliente?.nome || '—', r.origine === 'professionale' ? 'Prof.' : 'Dom.', r.luogo_ritiro?.comune || r.cliente?.comune].filter(Boolean).join(' · '),
    },
    { id: 'gruppi', label: 'Ragg. / EER', width: '13%', render: (r) => [...new Set((r.items || []).map((i) => `${i.raggruppamento} (${i.codice_eer})`))].join(', ') },
    { id: 'apparecchi', label: 'Apparecchiature', render: (r) => (r.items || []).map((i) => i.descrizione || i.marca_modello || 'RAEE').join('; ') },
    {
      id: 'kg',
      label: 'Kg / Pz',
      width: '10%',
      align: 'right',
      render: (r) => {
        const t = computeRaeeTotals(r);
        return `${t.totalKg} kg / ${t.totalQty} pz`;
      },
    },
    {
      id: 'stato',
      label: 'Stato / scarico / xFIR',
      width: '18%',
      render: (r) => {
        if (r.regime === 'ordinario_rentri') {
          return `RENTRI ${r.rentri?.numero_xfir || 'xFIR da emettere'} · ${r.rentri?.quarta_copia_ricevuta ? '4ª copia ricevuta' : 'in attesa 4ª copia'}`;
        }
        if (r.stato === 'conferito' || r.data_conferimento_finale) {
          return ['Conferito', formatDateIt(r.data_conferimento_finale), r.destinatario?.nome || 'CdR / Impianto'].filter(Boolean).join(' · ');
        }
        return 'In Deposito D6';
      },
    },
  ];

  return (
    <PrintDocument compact className="pk-dense" id="documento-raee-schedario" runningFooter={footer(issuer, raee, 'Schedario carico/scarico RAEE')}>
      <DocHeader
        title="Schedario di carico e scarico RAEE"
        subtitle="Registro interno ritiri “1 contro 1” (ex All. I D.M. 65/2010 · Art. 11 D.Lgs. 49/2014) e pratiche RENTRI"
        issuer={issuer}
        logo={logoUrl}
      />
      <PrintSection title={`Anno ${summary.currentYear}`}>
        <FieldGrid
          items={[
            { label: 'Codice CdC RAEE D6', value: raee?.codice_cdc_d6 || '—', width: 1 / 3 },
            { label: 'Deposito D6', value: raee?.deposito_d6_indirizzo || issuer.address, width: 1 / 3 },
            { label: 'Pratiche', value: String(rows.length), width: 1 / 3 },
            { label: 'R1 (Clima/PdC) anno · in D6 / 3.500 kg', value: `${kg(summary.yearTotals.R1)} · ${kg(summary.inDeposit.R1)}`, width: 1 / 4 },
            { label: 'R2 (Grandi Bianchi) anno · in D6', value: `${kg(summary.yearTotals.R2)} · ${kg(summary.inDeposit.R2)}`, width: 1 / 4 },
            { label: 'R4 (Caldaie/PED) anno · in D6', value: `${kg(summary.yearTotals.R4)} · ${kg(summary.inDeposit.R4)}`, width: 1 / 4 },
            { label: `Totale ${summary.currentYear}`, value: `${kg(summary.yearTotals.totalKg)} (${summary.yearTotals.totalPieces} pz) · aperte in D6: ${summary.inDeposit.count}`, width: 1 / 4 },
          ]}
        />
      </PrintSection>
      <PrintSection title="Registro cronologico movimenti RAEE">
        <DataTable columns={columns} rows={rows} emptyText="Nessun movimento RAEE registrato." />
        <Paragraph small>Data stampa registro: {formatDateIt(todayIso())}</Paragraph>
      </PrintSection>
    </PrintDocument>
  );
}
