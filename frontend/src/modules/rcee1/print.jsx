import React from 'react';
import logoUrl from '../../assets/logo.png';
import { formatDateIt } from '../../core/forms/datetime';
import {
  CheckBox,
  CheckboxGrid,
  DataTable,
  DocHeader,
  FieldGrid,
  NotesBlock,
  PageBreak,
  Paragraph,
  PrintDocument,
  PrintSection,
  SignatureBlock,
  resolveIssuer,
} from '../../core/print';
import {
  CHECKLIST_T1_SEZ_F,
  CONTROLLI_T1_SEZ_B,
  CONTROLLI_T1_SEZ_D,
  QUALIFICHE_RESPONSABILE,
  TIPI_CONTROLLO_T1,
} from './model';

/**
 * Stampa del RCEE Tipo 1 (Allegato II, R.R. Lazio 30/2020): tre pagine A4 costruite con i
 * mattoncini del kit (core/print). Ogni campo vuoto resta una riga da compilare a penna.
 *   Pag. 1  Sezioni A, B, C, D     Pag. 2  Sezione E (gruppi termici)     Pag. 3  Sezione F
 */

const BLANK_DATE = '____ / ____ / ________';
const dateOrBlank = (value) => formatDateIt(value) || BLANK_DATE;
const withUnit = (value, unit) => (String(value ?? '').trim() ? `${String(value).trim()} ${unit}` : '');

function formatCivico(civico) {
  const clean = String(civico || '').trim();
  if (!clean) return '';
  if (/^(s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?)$/i.test(clean)) return 's.n.c.';
  if (/^(n°|n\.|num)/i.test(clean)) return clean;
  return `n° ${clean}`;
}

/** Tabella "voce / Sì No NC" delle sezioni B e D. */
function TriTable({ items, values }) {
  const columns = [
    { id: 'label', label: 'Voce' },
    ...[
      ['si', 'Sì'],
      ['no', 'No'],
      ['nc', 'NC'],
    ].map(([value, label]) => ({
      id: value,
      label,
      width: '12mm',
      align: 'center',
      render: (row) => <CheckBox checked={row.value === value} />,
    })),
  ];
  return <DataTable columns={columns} rows={items.map((item) => ({ label: item.label, value: values?.[item.key] || '' }))} />;
}

/** Riquadro per incollare lo scontrino dell'analizzatore di combustione. */
function ReceiptBox({ label, strumento, taratura }) {
  return (
    <div
      style={{
        border: '0.35mm dashed #64748b',
        borderRadius: '1.5mm',
        padding: '2.5mm 3mm',
        minHeight: '22mm',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#fafafa',
      }}
    >
      <div className="pk-label">Spazio per allegare lo scontrino dell’analizzatore di combustione ({label})</div>
      <div className="pk-note">
        Strumento: <strong>{strumento || '____________________'}</strong> · Taratura valida fino al:{' '}
        <strong>{taratura ? formatDateIt(taratura) : BLANK_DATE}</strong>
      </div>
    </div>
  );
}

function PaginaAD({ rcee, issuer }) {
  const ub = rcee.ubicazione || {};
  const resp = rcee.responsabile || {};
  const catasto = [
    ub.foglio ? `Fg. ${ub.foglio}` : '',
    ub.particella ? `Part. ${ub.particella}` : '',
    ub.subalterno ? `Sub. ${ub.subalterno}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const subAddress = [ub.scala ? `Sc. ${ub.scala}` : '', ub.piano ? `P. ${ub.piano}` : '', ub.interno ? `Int. ${ub.interno}` : '']
    .filter(Boolean)
    .join(' · ');
  const comuneLine = [ub.comune, ub.provincia ? `(${ub.provincia})` : '', ub.cap].filter(Boolean).join(' ');
  // La sola provincia predefinita "(RM)" non è un indirizzo: meglio la riga da compilare a penna
  const comune = /^\(\w+\)$/.test(comuneLine) ? '' : comuneLine;
  const ubicazione = [ub.indirizzo, formatCivico(ub.civico)].filter(Boolean).join(' ');

  return (
    <>
      <PrintSection title="A. Dati identificativi dell’impianto, del responsabile e dell’impresa">
        <FieldGrid
          items={[
            { label: 'Ubicazione', value: ubicazione, width: 1 / 3 },
            { label: 'Comune / Prov. / CAP', value: comune, width: 1 / 3 },
            { label: 'Rif. Libretto N°', value: rcee.source_libretto_number, width: 1 / 6 },
            { label: 'Cod. Catasto Lazio', value: rcee.codice_catasto, width: 1 / 6 },
            { label: 'Scala / Piano / Interno', value: subAddress, width: 1 / 4 },
            { label: 'Catasto (Fg. · Part. · Sub.)', value: catasto, width: 1 / 4 },
            { label: 'Codice PDR (Gas)', value: ub.pdr, width: 1 / 4 },
            { label: 'Potenza termica nom. tot. max', value: withUnit(rcee.potenza_termica_tot_kw, 'kW'), width: 1 / 4 },
          ]}
        />
        <CheckboxGrid
          columns={3}
          title="Tipo intervento"
          items={TIPI_CONTROLLO_T1.map((t) => ({ key: t.value, label: t.label, checked: rcee.tipo_controllo === t.value }))}
        />
        <CheckboxGrid
          columns={4}
          title="Responsabile dell’impianto"
          items={QUALIFICHE_RESPONSABILE.map((q) => ({ key: q.id, label: q.label.replace('Amministratore di condominio', 'Amministratore di cond.'), checked: resp.qualifica === q.id }))}
        />
        <FieldGrid
          items={[
            { label: 'Cognome e Nome', value: [resp.cognome, resp.nome].filter(Boolean).join(' '), width: 1 / 3 },
            { label: 'Ragione Sociale', value: resp.ragione_sociale, width: 1 / 3 },
            { label: 'C.F. / P.IVA', value: resp.p_iva || resp.codice_fiscale, width: 1 / 3 },
            { label: 'Telefono / PEC', value: [resp.telefono, resp.email].filter(Boolean).join(' · '), width: 1 / 2 },
            { label: 'Impresa manutentrice / installatrice', value: `${issuer.name} — P.IVA ${issuer.vat}`, width: 1 / 2 },
            {
              label: 'Sede e recapiti',
              value: [issuer.address, issuer.phone ? `Tel. ${issuer.phone}` : '', issuer.email].filter(Boolean).join(' · '),
              width: 1,
            },
          ]}
        />
      </PrintSection>

      <PrintSection title="B. Documentazione tecnica a corredo">
        <TriTable items={CONTROLLI_T1_SEZ_B} values={rcee.doc_check} />
      </PrintSection>

      <PrintSection title="C. Trattamento dell’acqua">
        <FieldGrid
          items={[
            { label: 'Durezza totale acqua', value: withUnit(rcee.trattamento_acqua?.durezza_f, '°f'), width: 1 / 3 },
            { label: 'Trattamento in riscaldamento', value: rcee.trattamento_acqua?.trattamento_risc, width: 1 / 3 },
            { label: 'Trattamento in ACS', value: rcee.trattamento_acqua?.trattamento_acs, width: 1 / 3 },
            { label: 'Note', value: rcee.trattamento_acqua?.note_acqua, width: 1, hideEmpty: true },
          ]}
        />
      </PrintSection>

      <PrintSection title="D. Controllo dell’impianto (compilare in sede di verifica)">
        <TriTable items={CONTROLLI_T1_SEZ_D} values={rcee.controlli_impianto} />
      </PrintSection>
    </>
  );
}

function GruppoTermico({ g, index, rcee }) {
  const sigla = g.sigla || `GT ${index + 1}`;
  const conformita = [
    { label: 'Rispetto limite CO (≤ 1000 ppm)', value: g.co_conforme, nc: false },
    { label: 'Rendimento ≥ minimo di legge', value: g.rendimento_conforme, nc: false },
    { label: 'Rispetto indice Bacharach', value: g.rispetto_bacharach, nc: true },
  ];
  const conformitaColumns = [
    { id: 'label', label: 'Verifica' },
    ...[
      ['si', 'Sì'],
      ['no', 'No'],
      ['nc', 'NC'],
    ].map(([value, label]) => ({
      id: value,
      label,
      width: '12mm',
      align: 'center',
      render: (row) => (value === 'nc' && !row.nc ? null : <CheckBox checked={row.value === value} />),
    })),
  ];

  return (
    <PrintSection
      keepTogether
      title={`Gruppo Termico ${sigla} — ${g.fabbricante || '—'} ${g.modello || ''} · Matricola: ${g.matricola || '—'} · Anno: ${g.anno_fabbricazione || '—'}`}
    >
      <FieldGrid
        items={[
          { label: 'Tipologia generatore', value: g.tipologia_generatore, width: 1 / 4 },
          { label: 'Combustibile', value: g.combustibile, width: 1 / 4 },
          { label: 'Potenza termica utile nom.', value: withUnit(g.potenza_termica_utile_kw, 'kW'), width: 1 / 4 },
          { label: 'Potenza termica al focolare', value: withUnit(g.potenza_focolare_kw, 'kW'), width: 1 / 4 },
          { label: 'Fluido termovettore', value: g.fluido_termovettore || 'Acqua calda', width: 1 / 4 },
          { label: 'Temperatura fumi', value: withUnit(g.temp_fumi_c, '°C'), width: 1 / 4 },
          { label: 'Temperatura aria comburente', value: withUnit(g.temp_aria_comb_c, '°C'), width: 1 / 4 },
          { label: 'O₂ (Ossigeno)', value: withUnit(g.o2_pct, '%'), width: 1 / 4 },
          { label: 'CO₂ (Anidride carbonica)', value: withUnit(g.co2_pct, '%'), width: 1 / 4 },
          { label: 'CO (fumi secchi senz’aria)', value: withUnit(g.co_ppm, 'ppm'), width: 1 / 4 },
          { label: 'Portata combustibile', value: g.portata_combustibile, width: 1 / 4 },
          {
            label: 'Indice Bacharach (1 / 2 / 3)',
            value: [g.bacharach_1, g.bacharach_2, g.bacharach_3].some((v) => String(v ?? '').trim())
              ? [g.bacharach_1, g.bacharach_2, g.bacharach_3].map((v) => String(v ?? '').trim() || '—').join(' / ')
              : '',
            width: 1 / 4,
          },
          { label: 'Tiraggio (solo tipo B)', value: withUnit(g.tiraggio_pa, 'Pa'), width: 1 / 4 },
          { label: 'Rendimento combustione misurato', value: withUnit(g.rendimento_misurato_pct, '%'), width: 1 / 4 },
          { label: 'Rendimento minimo di legge', value: withUnit(g.rendimento_minimo_pct, '%'), width: 1 / 4 },
          { label: 'Evacuazione fumi', value: g.evacuazione_fumi, width: 1 / 4 },
        ]}
      />
      <DataTable columns={conformitaColumns} rows={conformita} />
      <ReceiptBox label={sigla} strumento={rcee.strumento_analizzatore} taratura={rcee.scadenza_taratura} />
    </PrintSection>
  );
}

function PaginaE({ rcee }) {
  const gruppi = Array.isArray(rcee.gruppi_termici) ? rcee.gruppi_termici : [];
  return (
    <>
      <PrintSection title="E. Controllo e verifica energetica del gruppo termico">
        <Paragraph small>
          Analisi di combustione (media di 3 misurazioni) · gli spazi vuoti si compilano in loco · Rapporto N°{' '}
          <strong>{rcee.rcee_number || '—'}</strong>
        </Paragraph>
      </PrintSection>
      {gruppi.map((g, index) => (
        <GruppoTermico key={g.id ?? index} g={g} index={index} rcee={rcee} />
      ))}
    </>
  );
}

function PaginaF({ rcee, issuer }) {
  const resp = rcee.responsabile || {};
  const fullRespName = [resp.cognome, resp.nome].filter(Boolean).join(' ');
  const respSignName =
    fullRespName && resp.ragione_sociale ? `${fullRespName} — ${resp.ragione_sociale}` : fullRespName || resp.ragione_sociale || '';
  const impianto = rcee.impianto_puo_funzionare;

  return (
    <>
      <PrintSection title="F. Check-list miglioramento energetico, esito e firme">
        <CheckboxGrid
          columns={1}
          title="Possibili interventi di miglioramento dell’efficienza energetica"
          items={CHECKLIST_T1_SEZ_F.map((item) => ({ key: item.key, label: item.label, checked: Boolean(rcee.checklist?.[item.key]) }))}
        />
        <NotesBlock title="Osservazioni" text={rcee.osservazioni} minHeight="11mm" />
        <NotesBlock title="Raccomandazioni (carenze non urgenti / interventi consigliati)" text={rcee.raccomandazioni} minHeight="9mm" />
        <NotesBlock title="Prescrizioni (carenze gravi — messa fuori servizio e diffida d’uso)" text={rcee.prescrizioni} minHeight="9mm" />
      </PrintSection>

      <PrintSection keepTogether>
        <Paragraph>
          Il tecnico dichiara, in riferimento ai punti A, B, C, D, E sopra menzionati, che l’apparecchio può essere messo in
          servizio ed usato normalmente ai fini dell’efficienza energetica senza compromettere la sicurezza delle persone,
          degli animali domestici e dei beni.
        </Paragraph>
        <CheckboxGrid
          columns={2}
          title="L’impianto può funzionare"
          items={[
            { key: 'si', label: 'Sì', checked: impianto === 'si' },
            { key: 'no', label: 'No', checked: impianto === 'no' },
          ]}
        />
        <FieldGrid
          items={[
            { label: 'Si raccomanda intervento manutentivo entro il', value: dateOrBlank(rcee.data_prossimo_controllo), width: 1 / 2 },
            { label: 'Data del presente controllo', value: dateOrBlank(rcee.data_controllo), width: 1 / 2 },
            { label: 'Orario arrivo / partenza', value: [rcee.ora_arrivo, rcee.ora_partenza].some(Boolean) ? `${rcee.ora_arrivo || '____'} / ${rcee.ora_partenza || '____'}` : '', width: 1 / 2 },
            { label: 'Tecnico controllore', value: rcee.tecnico_nome, width: 1 / 2 },
            {
              label: 'Bollino / Catasto Lazio',
              value: [rcee.codice_bollino, rcee.importo_bollino ? `(€ ${rcee.importo_bollino})` : ''].filter(Boolean).join(' '),
              width: 1,
            },
          ]}
        />
        <SignatureBlock
          items={[
            { key: 't', label: 'Firma leggibile del Tecnico', name: `${rcee.tecnico_nome || issuer.name} (timbro e firma)` },
            { key: 'r', label: 'Firma per presa visione del Responsabile dell’Impianto', name: respSignName || 'Firma leggibile del Responsabile' },
          ]}
        />
        <Paragraph small>
          Il tecnico declina ogni responsabilità per sinistri a persone, animali o cose derivanti da manomissioni
          dell’impianto o dell’apparecchio da parte di terzi, ovvero da carenza di manutenzione successiva. Copia del presente
          rapporto deve essere conservata allegata al Libretto di Impianto e trasmessa al Catasto Impianti Termici della
          Regione Lazio secondo le cadenze previste dal R.R. n. 30/2020.
        </Paragraph>
      </PrintSection>
    </>
  );
}

/** Layout personalizzato dello schema `rcee1` (vedi schema.print.layout). */
export function Rcee1Print({ doc: rcee, issuer: issuerProp }) {
  const issuer = resolveIssuer(issuerProp);

  return (
    <PrintDocument
      compact
      className="pk-dense"
      id="documento-rcee1"
      runningFooter={
        <>
          <span>
            {issuer.name} · P.IVA {issuer.vat} · Tel. {issuer.phone}
          </span>
          <span>
            RCEE Tipo 1 (Gruppi Termici) — R.R. Lazio 30/2020 · Rapporto N° {rcee.rcee_number || '—'}
          </span>
        </>
      }
    >
      <DocHeader
        title="Rapporto di controllo di efficienza energetica Tipo 1"
        subtitle="Gruppi termici / caldaie — Allegato II (D.M. 10/02/2014 · R.R. Lazio n. 30/2020)"
        number={rcee.rcee_number || '—'}
        date={rcee.data_controllo}
        issuer={issuer}
        logo={logoUrl}
      />
      <PaginaAD rcee={rcee} issuer={issuer} />
      <PageBreak />
      <PaginaE rcee={rcee} />
      <PageBreak />
      <PaginaF rcee={rcee} issuer={issuer} />
    </PrintDocument>
  );
}
