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
  Paragraph,
  PrintDocument,
  PrintSection,
  SignatureBlock,
} from '../../core/print';
import { DOCUMENTI_CONSEGNATI_CHECKLIST, PROVE_COLLAUDO_CHECKLIST, getVerbaleLocationString } from './model';

/**
 * Stampa dei verbali: una pagina A4 per tipo, costruita con gli stessi mattoncini
 * del resto dell'app (core/print). I campi vuoti restano righe da compilare a penna.
 */

const BLANK_DATE = '____/____/________';
const DEFAULT_ISSUER = {
  name: 'CRI.MA. IMPIANTI S.R.L.',
  vat: '17953441007',
  address: 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)',
  phone: '+39 348 3352372',
  email: 'info.crimaimpianti@gmail.com',
};

const dateOrBlank = (value) => formatDateIt(value) || BLANK_DATE;
const joinRefs = (parts) => parts.filter(Boolean).join(' · ') || '—';
const withUnit = (value, unit) => (String(value ?? '').trim() ? `${String(value).trim()} ${unit}` : '');

function subLocation(verbale) {
  if (verbale.same_ubicazione) return '';
  const u = verbale.ubicazione || {};
  return [u.scala ? `Sc. ${u.scala}` : '', u.piano ? `P. ${u.piano}` : '', u.interno ? `Int. ${u.interno}` : '']
    .filter(Boolean)
    .join(' · ');
}

function locationValue(verbale) {
  let base = getVerbaleLocationString(verbale);
  // Solo la provincia predefinita "(RM)" non è un indirizzo: meglio la riga da compilare a penna
  if (/^\(\w+\)$/.test(base)) base = '';
  const sub = subLocation(verbale);
  return sub && base ? `${base} (${sub})` : base;
}

function ProvaGas({ verbale, issuer }) {
  const comm = verbale.committente || {};
  const pg = verbale.prova_gas || {};
  const is11137 = pg.norma === 'uni_11137';

  return (
    <>
      <PrintSection title="1. Estremi impianto, committente e norma applicata">
        <CheckboxGrid
          columns={2}
          items={[
            { key: 'n7129', label: 'UNI 7129:2015 (Nuovo impianto / Rifacimento)', checked: pg.norma === 'uni_7129' },
            { key: 'n11137', label: 'UNI 11137:2019 (Impianto esistente)', checked: is11137 },
          ]}
          title="Norma di riferimento"
        />
        <FieldGrid
          items={[
            { label: 'Committente / Utente', value: comm.nome, width: 1 / 2 },
            { label: 'C.F. / P.IVA', value: comm.p_iva_cf, width: 1 / 2 },
            { label: 'Ubicazione impianto', value: locationValue(verbale), width: 1 },
            { label: 'Tipo gas', value: pg.tipo_gas, width: 1 / 3 },
            { label: 'Codice PDR', value: pg.pdr, width: 1 / 3 },
            { label: 'Volume interno impianto', value: withUnit(pg.volume_impianto_dm3, 'dm³'), width: 1 / 3 },
            {
              label: 'Rif. Di.Co. / Libretto',
              value: joinRefs([
                verbale.rif_dico ? `Di.Co. N° ${verbale.rif_dico}` : '',
                verbale.rif_libretto ? `Libretto N° ${verbale.rif_libretto}` : '',
              ]),
              width: 1,
            },
          ]}
        />
      </PrintSection>

      <PrintSection title="2. Condizioni di prova, strumentazione e rilievi">
        <FieldGrid
          items={[
            { label: 'Fluido di prova', value: pg.fluido_prova, width: 1 / 2 },
            { label: 'Pressione di prova', value: pg.pressione_prova, width: 1 / 2 },
            { label: 'Tempo di stabilizzazione', value: withUnit(pg.durata_stabilizzazione_min, 'min'), width: 1 / 2 },
            { label: 'Durata della prova', value: withUnit(pg.durata_prova_min, 'min'), width: 1 / 2 },
            { label: 'Pressione iniziale rilevata', value: pg.pressione_iniziale, width: 1 / 2 },
            { label: 'Pressione finale rilevata', value: pg.pressione_finale, width: 1 / 2 },
            { label: 'Caduta di pressione (ΔP)', value: pg.caduta_pressione, width: 1 / 2 },
            { label: 'Dispersione misurata (UNI 11137)', value: withUnit(pg.dispersione_dm3h, 'dm³/h'), width: 1 / 2 },
            { label: 'Strumento (marca / modello)', value: pg.strumento_marca_modello, width: 1 / 2 },
            {
              label: 'Matricola / scadenza taratura',
              value: [pg.strumento_matricola, pg.strumento_taratura ? formatDateIt(pg.strumento_taratura) : '']
                .filter(Boolean)
                .join(' · '),
              width: 1 / 2,
            },
          ]}
        />
      </PrintSection>

      <PrintSection title="3. Criteri di accettabilità ed esito della verifica">
        <Paragraph small>
          {is11137 ? (
            <>
              <strong>Soglie UNI 11137 (Metano / GPL):</strong> Idoneo ≤ 1,0 dm³/h (GPL ≤ 0,4) · Idoneo temporaneamente
              (riparazione entro 30 gg) &gt; 1,0 e ≤ 5,0 dm³/h (GPL ≤ 2,0) · Non idoneo (messa fuori servizio immediata)
              &gt; 5,0 dm³/h (GPL &gt; 2,0).
            </>
          ) : (
            <>
              <strong>Criterio UNI 7129:2015:</strong> Prova con aria o gas inerte (mai ossigeno) a ≥ 100 mbar per almeno
              15 min dopo stabilizzazione; esito positivo solo con caduta di pressione nulla (ΔP = 0).
            </>
          )}
        </Paragraph>
        <CheckboxGrid
          columns={1}
          items={[
            {
              key: 'idoneo',
              checked: pg.esito === 'idoneo',
              label: (
                <>
                  <strong>ESITO POSITIVO — Impianto IDONEO al funzionamento</strong> (tenuta conforme alla norma)
                </>
              ),
            },
            ...(is11137
              ? [
                  {
                    key: 'temp',
                    checked: pg.esito === 'idoneo_temporaneo',
                    label: (
                      <>
                        <strong>IDONEO TEMPORANEAMENTE</strong> (dispersione entro soglia temporanea — obbligo ripristino
                        entro 30 giorni)
                      </>
                    ),
                  },
                ]
              : []),
            {
              key: 'non',
              checked: pg.esito === 'non_idoneo',
              label: (
                <>
                  <strong>ESITO NEGATIVO — Impianto NON IDONEO</strong> (impianto intercettato / messo fuori servizio fino
                  a ripristino)
                </>
              ),
            },
          ]}
        />
        <NotesBlock title="Note / osservazioni tecniche" text={pg.note} minHeight="11mm" />
      </PrintSection>

      <PrintSection keepTogether>
        <Paragraph>
          Il sottoscritto tecnico abilitato <strong>{verbale.tecnico_nome || 'Mario Pimpini'}</strong> per conto
          dell’impresa <strong>{issuer.name}</strong> (abilitata D.M. 37/08 lett. E) attesta la veridicità dei rilievi
          strumentali sopra riportati.
        </Paragraph>
        <FieldGrid items={[{ label: 'Data verifica', value: dateOrBlank(verbale.date), width: 1 / 3 }]} />
        <SignatureBlock
          items={[
            { key: 't', label: 'Il Tecnico Verificatore / Impresa (timbro e firma)', name: verbale.tecnico_nome || issuer.name },
            { key: 'c', label: 'Per presa visione — Il Committente', name: comm.nome || '' },
          ]}
        />
      </PrintSection>
    </>
  );
}

const I40_ALLEGATI = [
  ['relazione_materiali', 'Relazione con tipologie dei materiali utilizzati'],
  ['schema_impianto', 'Schema dell’impianto gas realizzato'],
  ['visura_camerale', 'Copia certificato / visura requisiti tecnico-professionali'],
  ['progetto', 'Progetto redatto da professionista (obbligatorio se > 50 kW)'],
  ['dico_precedenti', 'Riferimento a Dichiarazioni di Conformità precedenti'],
  ['dichiarazione_rispondenza', 'Dichiarazione di Rispondenza (Di.Ri. se applicabile)'],
];

function AllegatoI40({ verbale, issuer }) {
  const comm = verbale.committente || {};
  const i40 = verbale.i40 || {};

  return (
    <>
      <PrintSection title="Sezione 1 — Dati identificativi della richiesta di attivazione fornitura gas">
        <FieldGrid
          items={[
            { label: 'Società di vendita gas', value: i40.venditore_nome, width: 1 / 2 },
            { label: 'Codice pratica / rintracciabilità', value: i40.codice_pratica, width: 1 / 2 },
            { label: 'Codice PDR (14 cifre)', value: i40.pdr, width: 1 / 2 },
            { label: 'Portata termica complessiva', value: withUnit(i40.portata_termica_kw, 'kW'), width: 1 / 2 },
            { label: 'Cliente finale', value: comm.nome, width: 1 / 2 },
            { label: 'C.F. / P.IVA cliente', value: comm.p_iva_cf, width: 1 / 2 },
            { label: 'Ubicazione impianto da attivare', value: locationValue(verbale), width: 1 },
          ]}
        />
      </PrintSection>

      <PrintSection title="Sezione 2 — Attestazione dell’impresa installatrice (D.M. 37/08)">
        <Paragraph>
          Il sottoscritto <strong>{verbale.titolare || 'Cristina Giacomozzi'}</strong>, in qualità di Titolare / Legale
          Rappresentante dell’impresa <strong>{issuer.name}</strong>, con sede in <strong>{issuer.address}</strong>, P.IVA{' '}
          <strong>{issuer.vat}</strong>, Tel. <strong>{issuer.phone}</strong>, Email <strong>{issuer.email}</strong>,
          iscritta nel Registro delle Imprese della C.C.I.A.A. di <strong>{verbale.cciaa_provincia || 'Roma (RM)'}</strong>{' '}
          al N° REA <strong>{verbale.cciaa_numero || '1752188'}</strong>, abilitata ai sensi del D.M. 37/08 per gli impianti
          di cui all’art. 1, comma 2, lettera <strong>E</strong> (e C), Resp. Tecnico{' '}
          <strong>{verbale.tecnico_nome || 'Mario Pimpini'}</strong>,
        </Paragraph>
        <CheckboxGrid
          columns={3}
          title="relativamente all’impianto di utenza gas inteso come:"
          items={[
            { key: 'nuovo', label: 'Nuovo impianto', checked: i40.tipo_intervento === 'nuovo' },
            { key: 'mod', label: 'Impianto modificato', checked: i40.tipo_intervento === 'modificato' },
            { key: 'tra', label: 'Impianto trasformato', checked: i40.tipo_intervento === 'trasformato' },
          ]}
        />
        <CheckboxGrid
          columns={1}
          items={[
            {
              key: 'A',
              checked: i40.opzione_esecuzione === 'A',
              label: (
                <>
                  <strong>Opzione A:</strong> dichiara di aver eseguito in proprio l’impianto sopra indicato nel rispetto
                  della regola dell’arte e delle norme tecniche applicabili: <strong>{i40.norme_seguite || 'UNI 7129:2015'}</strong>.
                </>
              ),
            },
            {
              key: 'B',
              checked: i40.opzione_esecuzione === 'B',
              label: (
                <>
                  <strong>Opzione B:</strong> dichiara di aver verificato la rispondenza e la sicurezza dell’impianto
                  eseguito da terzi / preesistente secondo la normativa tecnica vigente.
                </>
              ),
            },
            {
              key: 'att',
              checked: Boolean(i40.attesa_gas_prove_finali),
              label: (
                <>
                  Dichiara che l’impianto ha superato la prova di tenuta preliminare e che{' '}
                  <strong>
                    le sole verifiche finali di funzionalità degli apparecchi saranno completate immediatamente dopo
                    l’attivazione della fornitura di gas
                  </strong>{' '}
                  da parte del Distributore, a seguito della quale sarà rilasciata / completata la Dichiarazione di
                  Conformità D.M. 37/08.
                </>
              ),
            },
            ...(i40.dico_gia_emessa
              ? [
                  {
                    key: 'dico',
                    checked: true,
                    label: (
                      <>
                        Riferimento Dichiarazione di Conformità N° <strong>{verbale.rif_dico || '____'}</strong> del{' '}
                        <strong>{dateOrBlank(i40.dico_data)}</strong>.
                      </>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </PrintSection>

      <PrintSection title="Allegati tecnici obbligatori alla documentazione di accertamento (Delibera 40/2014)">
        <CheckboxGrid
          columns={1}
          items={I40_ALLEGATI.map(([key, label]) => ({ key, label, checked: Boolean(i40.allegati?.[key]) }))}
        />
        {i40.note?.trim() ? (
          <Paragraph>
            <strong>Note aggiuntive:</strong> {i40.note}
          </Paragraph>
        ) : null}
      </PrintSection>

      <PrintSection keepTogether>
        <FieldGrid
          items={[
            {
              label: 'Luogo e data',
              value: `${verbale.ubicazione?.comune || comm.comune || 'Guidonia Montecelio'}, ${dateOrBlank(verbale.date)}`,
              width: 1,
            },
          ]}
        />
        <SignatureBlock
          items={[
            { key: 'rt', label: 'Il Responsabile Tecnico', name: verbale.tecnico_nome || 'Mario Pimpini' },
            { key: 'dic', label: 'Il Dichiarante / Installatore (timbro e firma)', name: verbale.titolare || issuer.name },
          ]}
        />
        <Paragraph small>
          <strong>Nota procedurale (Delibera ARERA 40/2014/R/gas):</strong> Il presente Allegato I/40, firmato e timbrato
          dall’installatore con gli allegati tecnici obbligatori e l’Allegato H/40 firmato dal Cliente Finale, deve essere
          trasmesso al Distributore locale ai fini dell’accertamento documentale e dell’attivazione della fornitura gas.
        </Paragraph>
      </PrintSection>
    </>
  );
}

function Collaudo({ verbale }) {
  const comm = verbale.committente || {};
  const col = verbale.collaudo || {};

  const triColumns = [
    { id: 'label', label: 'Prova' },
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

  return (
    <>
      <PrintSection title="1. Estremi cantiere, committente e riferimenti">
        <FieldGrid
          items={[
            { label: 'Committente', value: comm.nome, width: 1 / 2 },
            { label: 'C.F. / P.IVA', value: comm.p_iva_cf, width: 1 / 2 },
            { label: 'Ubicazione cantiere', value: locationValue(verbale), width: 1 },
            { label: 'Oggetto delle opere eseguite', value: col.oggetto_lavori, width: 1 },
            {
              label: 'Rif. Preventivo / Di.Co. / Libretto',
              value: joinRefs([
                verbale.rif_preventivo ? `Prev. N° ${verbale.rif_preventivo}` : '',
                verbale.rif_dico ? `Di.Co. N° ${verbale.rif_dico}` : '',
                verbale.rif_libretto ? `Libretto N° ${verbale.rif_libretto}` : '',
              ]),
              width: 1 / 2,
            },
            {
              label: 'Periodo lavori',
              value: `${col.data_inizio_lavori ? formatDateIt(col.data_inizio_lavori) : '____/____'} → ${dateOrBlank(col.data_fine_lavori)}`,
              width: 1 / 2,
            },
            { label: 'Direzione lavori / tecnico incaricato', value: col.direzione_lavori, width: 1, hideEmpty: true },
          ]}
        />
      </PrintSection>

      <PrintSection title="2. Esito prove funzionali e collaudo in contraddittorio">
        <DataTable
          columns={triColumns}
          rows={PROVE_COLLAUDO_CHECKLIST.map((item) => ({ label: item.label, value: col.prove?.[item.key] || '' }))}
        />
      </PrintSection>

      <PrintSection title="3. Documentazione consegnata al committente">
        <CheckboxGrid
          columns={1}
          items={DOCUMENTI_CONSEGNATI_CHECKLIST.map((d) => ({ key: d.key, label: d.label, checked: Boolean(col.documenti?.[d.key]) }))}
        />
      </PrintSection>

      <PrintSection title="4. Dichiarazione di accettazione e chiusura lavori">
        <CheckboxGrid
          columns={1}
          items={[
            {
              key: 'senza',
              checked: col.accettazione === 'senza_riserve',
              label: (
                <strong>
                  ACCETTAZIONE SENZA RISERVE — Le opere sono state eseguite a regola d’arte e risultano pienamente
                  funzionanti e conformi agli accordi.
                </strong>
              ),
            },
            {
              key: 'con',
              checked: col.accettazione === 'con_riserve',
              label: (
                <>
                  <strong>ACCETTAZIONE CON RISERVE / PRESCRIZIONI</strong> (dettagliate qui sotto):
                </>
              ),
            },
          ]}
        />
        <NotesBlock text={col.riserve_note} minHeight="11mm" />
        {col.svincolo_saldo ? (
          <Paragraph small>
            Con la sottoscrizione del presente verbale il Committente prende in consegna l’impianto e autorizza
            l’emissione della fattura / liquidazione del <strong>saldo finale lavori</strong>
            {col.importo_saldo ? ` (importo convenuto: € ${col.importo_saldo})` : ''}.
          </Paragraph>
        ) : null}
        {col.note_finali?.trim() ? (
          <Paragraph>
            <strong>Note:</strong> {col.note_finali}
          </Paragraph>
        ) : null}
      </PrintSection>

      <PrintSection keepTogether>
        <FieldGrid items={[{ label: 'Data consegna', value: dateOrBlank(verbale.date), width: 1 / 3 }]} />
        <SignatureBlock
          items={[
            { key: 'imp', label: 'Per l’impresa esecutrice (timbro e firma)', name: verbale.tecnico_nome || '' },
            { key: 'cli', label: 'Per accettazione — Il Committente / D.L.', name: col.direzione_lavori || comm.nome || '' },
          ]}
        />
      </PrintSection>
    </>
  );
}

const HEADERS = {
  prova_gas: (v) => ({
    title: 'Verbale di prova di tenuta impianto gas',
    subtitle:
      v.prova_gas?.norma === 'uni_11137'
        ? 'Norma UNI 11137:2019 — Verifica della tenuta di impianti interni a gas in esercizio'
        : 'Norma UNI 7129:2015 — Prova di tenuta per nuovi impianti o rifacimenti',
    footerLabel: 'Prova di tenuta gas',
  }),
  allegato_i40: () => ({
    title: 'Allegato I/40 — Attestazione di corretta esecuzione',
    subtitle: 'Deliberazione ARERA 40/2014/R/gas — Accertamento della sicurezza degli impianti di utenza gas',
    footerLabel: 'Allegato I/40 — Delibera 40/2014/R/gas',
  }),
  collaudo: () => ({
    title: 'Verbale di collaudo e fine lavori',
    subtitle: 'Attestazione di ultimazione opere, collaudo funzionale e consegna impianto',
    footerLabel: 'Collaudo e fine lavori',
  }),
};

/** Layout personalizzato dello schema `verbali` (vedi schema.print.layout). */
export function VerbaliPrint({ doc: verbale, issuer: issuerProp }) {
  const issuer = { ...DEFAULT_ISSUER, ...Object.fromEntries(Object.entries(issuerProp || {}).filter(([, v]) => v)) };
  const tipo = HEADERS[verbale.tipo] ? verbale.tipo : 'prova_gas';
  const head = HEADERS[tipo](verbale);
  const number = tipo === 'allegato_i40' ? verbale.i40?.codice_pratica || verbale.verbale_number : verbale.verbale_number;

  const Body = tipo === 'allegato_i40' ? AllegatoI40 : tipo === 'collaudo' ? Collaudo : ProvaGas;

  return (
    <PrintDocument
      compact
      id="documento-verbale"
      runningFooter={
        <>
          <span>
            {issuer.name} · P.IVA {issuer.vat} · CCIAA {verbale.cciaa_provincia || 'RM'} REA {verbale.cciaa_numero || '1752188'}
          </span>
          <span>
            Verbale N° {verbale.verbale_number || '—'} · <strong>{head.footerLabel}</strong>
          </span>
        </>
      }
    >
      <DocHeader
        title={head.title}
        subtitle={head.subtitle}
        number={number || '—'}
        date={verbale.date}
        issuer={issuer}
        logo={logoUrl}
      />
      <Body verbale={verbale} issuer={issuer} />
    </PrintDocument>
  );
}
