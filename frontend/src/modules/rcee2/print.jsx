import React from 'react';
import logoUrl from '../../assets/logo.png';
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
import { TriTable, dateOrBlank, formatCivico, withUnit } from '../rceeShared/print';
import {
  CHECKLIST_T2_SEZ_F,
  CONTROLLI_T2_SEZ_B,
  CONTROLLI_T2_SEZ_D,
  QUALIFICHE_RESPONSABILE,
  TIPI_CONTROLLO_T2,
} from './model';

/**
 * Stampa del RCEE Tipo 2 (Allegato III, R.R. Lazio 30/2020), con i mattoncini del kit.
 *   Pag. 1  Sezioni A, B, C, D     Pag. 2  Sezione E (gruppi frigo)     Pag. 3  Sezione F
 */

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
            { label: 'Codice POD / PDR', value: [ub.pod, ub.pdr].filter(Boolean).join(' · '), width: 1 / 2 },
            { label: 'Potenza frigorifera nom. tot.', value: withUnit(rcee.potenza_frigo_tot_kw, 'kW'), width: 1 / 2 },
            { label: 'Potenza termica nom. tot.', value: withUnit(rcee.potenza_termica_tot_kw, 'kW'), width: 1 / 2 },
          ]}
        />
        <CheckboxGrid
          columns={3}
          title="Tipo intervento"
          items={TIPI_CONTROLLO_T2.map((t) => ({ key: t.value, label: t.label, checked: rcee.tipo_controllo === t.value }))}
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
        <TriTable items={CONTROLLI_T2_SEZ_B} values={rcee.doc_check} />
      </PrintSection>

      <PrintSection title="C. Trattamento dell’acqua">
        <FieldGrid
          items={[
            { label: 'Durezza totale acqua', value: withUnit(rcee.trattamento_acqua?.durezza_f, '°f'), width: 1 / 3 },
            { label: 'Trattamento in raffrescamento', value: rcee.trattamento_acqua?.trattamento_raffr, width: 1 / 3 },
            { label: 'Trattamento in riscaldamento', value: rcee.trattamento_acqua?.trattamento_risc, width: 1 / 3 },
            { label: 'Trattamento in ACS', value: rcee.trattamento_acqua?.trattamento_acs, width: 1 / 3 },
            { label: 'Note', value: rcee.trattamento_acqua?.note_acqua, width: 1, hideEmpty: true },
          ]}
        />
      </PrintSection>

      <PrintSection title="D. Controllo dell’impianto (compilare in sede di verifica)">
        <TriTable items={CONTROLLI_T2_SEZ_D} values={rcee.controlli_impianto} />
      </PrintSection>
    </>
  );
}

/** Sì / No / NC di un gruppo; "NC" non esiste per la sola assenza di perdite. */
const VERIFICHE_GRUPPO = [
  { key: 'assenza_perdite_gas', label: 'Assenza perdite gas refrigerante', nc: false },
  { key: 'filtri_puliti', label: 'Filtri puliti', nc: true },
  { key: 'scambiatori_puliti', label: 'Scambiatori puliti', nc: true },
  { key: 'leak_detector', label: 'Rilevatore fughe (leak detector)', nc: true },
];

function GruppoFrigo({ g, index }) {
  const sigla = g.sigla || `GF ${index + 1}`;
  const pair = (a, b) => (a || b ? `${withUnit(a, 'kW') || '—'} / ${withUnit(b, 'kW') || '—'}` : '');
  const columns = [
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
      title={`Gruppo Frigo / PdC ${sigla} — ${g.fabbricante || '—'} ${g.modello || ''} · Matricola: ${g.matricola || '—'} · Anno: ${g.anno_fabbricazione || '—'}`}
    >
      <CheckboxGrid
        columns={2}
        title="Modalità durante la prova"
        items={[
          { key: 'raffrescamento', label: 'Raffrescamento', checked: g.modalita_prova === 'raffrescamento' },
          { key: 'riscaldamento', label: 'Riscaldamento', checked: g.modalita_prova === 'riscaldamento' },
        ]}
      />
      <FieldGrid
        items={[
          { label: 'Tipologia ciclo', value: g.tipologia_ciclo, width: 1 / 2 },
          { label: 'Fluido / Carica F-Gas', value: [g.fluido_frigorigeno, withUnit(g.carica_refrigerante_kg, 'kg')].filter(Boolean).join(' · '), width: 1 / 2 },
          { label: 'Potenza frigo / termica nom.', value: pair(g.potenza_frigorifera_kw, g.potenza_termica_kw), width: 1 / 4 },
          { label: 'Potenza assorbita nom. (F/C)', value: pair(g.potenza_assorbita_frigo_kw, g.potenza_assorbita_risc_kw), width: 1 / 4 },
          { label: 'Circuito controllato / totale', value: g.circuito_controllato ? `${g.circuito_controllato} / ${g.num_circuiti || '1'}` : '', width: 1 / 4 },
          { label: 'Surriscaldamento', value: withUnit(g.t_surriscaldamento, 'K / °C'), width: 1 / 4 },
          { label: 'Sottoraffreddamento', value: withUnit(g.t_sottoraffreddamento, 'K / °C'), width: 1 / 4 },
          { label: 'Temperatura condensazione', value: withUnit(g.t_condensazione, '°C'), width: 1 / 4 },
          { label: 'Temperatura evaporazione', value: withUnit(g.t_evaporazione, '°C'), width: 1 / 4 },
          { label: 'T ingresso lato esterno', value: withUnit(g.t_ing_esterno, '°C'), width: 1 / 4 },
          { label: 'T uscita lato esterno', value: withUnit(g.t_usc_esterno, '°C'), width: 1 / 4 },
          { label: 'T ingresso lato utenze', value: withUnit(g.t_ing_utenze, '°C'), width: 1 / 4 },
          { label: 'T uscita lato utenze', value: withUnit(g.t_usc_utenze, '°C'), width: 1 / 4 },
          { label: 'Potenza elettrica assorbita mis.', value: withUnit(g.potenza_assorbita_misurata_kw, 'kW'), width: 1 / 4 },
          { label: 'Corrente assorbita mis.', value: withUnit(g.corrente_misurata_a, 'A'), width: 1 / 4 },
        ]}
      />
      <DataTable columns={columns} rows={VERIFICHE_GRUPPO.map((v) => ({ label: v.label, nc: v.nc, value: g[v.key] || '' }))} />
    </PrintSection>
  );
}

function PaginaE({ rcee }) {
  const gruppi = Array.isArray(rcee.gruppi_frigo) ? rcee.gruppi_frigo : [];
  return (
    <>
      <PrintSection title="E. Controllo e verifica energetica del gruppo frigo / pompa di calore">
        <Paragraph small>
          Dati di targa da Libretto e rilievi strumentali in campo · gli spazi vuoti si compilano in loco · Rapporto N°{' '}
          <strong>{rcee.rcee_number || '—'}</strong>
        </Paragraph>
      </PrintSection>
      {gruppi.map((g, index) => (
        <GruppoFrigo key={g.id ?? index} g={g} index={index} />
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
          items={CHECKLIST_T2_SEZ_F.map((item) => ({ key: item.key, label: item.label, checked: Boolean(rcee.checklist?.[item.key]) }))}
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
            { label: 'Certificato / Patentino F-Gas', value: rcee.patentino_fgas, width: 1 },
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

/** Layout personalizzato dello schema `rcee2` (vedi schema.print.layout). */
export function Rcee2Print({ doc: rcee, issuer: issuerProp }) {
  const issuer = resolveIssuer(issuerProp);

  return (
    <PrintDocument
      compact
      className="pk-dense"
      id="documento-rcee2"
      runningFooter={
        <>
          <span>
            {issuer.name} · P.IVA {issuer.vat} · Tel. {issuer.phone}
          </span>
          <span>
            RCEE Tipo 2 (Gruppi Frigo) — R.R. Lazio 30/2020 · Rapporto N° {rcee.rcee_number || '—'}
          </span>
        </>
      }
    >
      <DocHeader
        title="Rapporto di controllo di efficienza energetica Tipo 2"
        subtitle="Gruppi frigo / pompe di calore — Allegato III (D.M. 10/02/2014 · R.R. Lazio n. 30/2020)"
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
