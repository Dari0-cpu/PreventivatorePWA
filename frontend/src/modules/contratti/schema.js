import { defineSchema } from '../../core/forms/schema';
import { formatEuro } from '../../core/money';
import { makeId } from '../../quote/quoteModel';
import { EsclusioniPresets } from './Esclusioni';
import {
  CADENZE_FATTURAZIONE,
  MODALITA_PAGAMENTO_CONTRATTO,
  OPERAZIONI_INCLUSE_PRESET,
  PERIODICITA_VISITE,
  PROFILI_CONTRATTO,
  QUALIFICHE_RESPONSABILE,
  REGIMI_IVA_CONTRATTO,
  TIPOLOGIE_CONTRATTO,
  addYearsMinusOneDayIso,
  applyProfiloContratto,
  committenteFromClient,
  computeContrattoAnnualFee,
  computeVoceServizioTotals,
  createEmptyContratto,
  createEmptyVoceServizio,
} from './model';
import { ContrattoPrint } from './print';

/**
 * Contratto di manutenzione programmata. I percorsi seguono il formato già salvato:
 * i contratti esistenti si aprono senza conversioni.
 */

const TAB_PARTI = '1. Copertina, Parti & Impianti';
const TAB_PIANO = '2. Servizi, Economico & Clausole';

const text = (path, label, extra = {}) => ({ id: path, type: 'text', label, ...extra });
const area = (path, label, extra = {}) => ({ id: path, type: 'textarea', label, rows: 2, ...extra });
const number = (path, label, extra = {}) => ({ id: path, type: 'number', label, ...extra });
const amount = (path, label, extra = {}) => ({ id: path, type: 'amount', label, ...extra });
const date = (path, label, extra = {}) => ({ id: path, type: 'date', label, now: false, ...extra });
const check = (path, label, extra = {}) => ({ id: path, type: 'checkbox', label, ...extra });
const select = (path, label, options, extra = {}) => ({ id: path, type: 'select', label, options, allowBlank: false, ...extra });
const chips = (path, label, options, extra = {}) => select(path, label, options, { display: 'chips', wide: true, ...extra });
const byId = (list) => list.map((o) => ({ value: o.id, label: o.label }));

const isTabella = (doc) => doc.modalita_corrispettivo === 'tabella';
const isForfait = (doc) => !isTabella(doc);
const isFasce = (doc) => doc.modalita_tariffe_extra === 'fasce';
const isUnica = (doc) => !isFasce(doc);

/** Ogni riga deve avere un id (la Scheda Intervento sceglie la voce per id). */
const withIds = (key, prefix) => (next) => ({
  ...next,
  [key]: next[key].map((row) => (row.id ? row : { ...row, id: makeId(prefix) })),
});

const rinnovaScadenza = (next) => ({
  ...next,
  data_scadenza: addYearsMinusOneDayIso(next.data_inizio, next.durata_anni || 1),
});

/** Scelto il cliente in rubrica, l'ubicazione ancora vuota prende il suo indirizzo. */
function fillUbicazione(next, prev) {
  const c = next.committente || {};
  if (c.indirizzo === prev.committente?.indirizzo && c.comune === prev.committente?.comune) return next;
  const ub = next.ubicazione || {};
  return {
    ...next,
    ubicazione: {
      ...ub,
      indirizzo: ub.indirizzo || c.indirizzo || '',
      cap: ub.cap || c.cap || '',
      comune: ub.comune || c.comune || '',
      provincia: ub.provincia || c.provincia || 'RM',
    },
  };
}

const sections = [
  {
    id: 'struttura',
    tab: TAB_PARTI,
    title: 'Profilo contrattuale e copertina',
    fields: [
      chips('profilo', 'Profilo', byId(PROFILI_CONTRATTO), { onChange: (next) => applyProfiloContratto(next, next.profilo) }),
      check('include_copertina', 'Includi Copertina dedicata (Pagina 1 del PDF)', { wide: true }),
      text('titolo_copertina', 'Titolo principale del Contratto / Copertina', { wide: true }),
      text('sottotitolo_copertina', 'Sottotitolo copertina (opzionale)', { wide: true }),
      text('occhiello_copertina', 'Occhiello sopra il titolo (in copertina)', { wide: true, when: (doc) => Boolean(doc.include_copertina) }),
    ],
  },
  {
    id: 'parti',
    tab: TAB_PARTI,
    title: 'Dati contratto e Committente / Cliente',
    fields: [
      text('contratto_number', 'N° Contratto', { placeholder: 'Si assegna al salvataggio' }),
      date('date', 'Data stipula'),
      text('source_libretto_number', 'Rif. Libretto Impianto N° (opzionale)'),
      chips('committente.qualifica', 'Qualifica committente', byId(QUALIFICHE_RESPONSABILE)),
      {
        id: 'committente',
        type: 'cliente',
        label: 'Ragione Sociale / Ente / Cliente (rubrica)',
        placeholder: 'Cerca in rubrica o scrivi…',
        map: { name: 'ragione_sociale' },
        fromClient: committenteFromClient,
        onChange: fillUbicazione,
      },
      text('committente.nome', 'Nome (o Legale Rapp.)'),
      text('committente.cognome', 'Cognome (o Legale Rapp.)'),
      text('committente.p_iva', 'Partita IVA', { uppercase: true }),
      text('committente.codice_fiscale', 'Codice Fiscale', { uppercase: true }),
      text('committente.telefono', 'Telefono'),
      text('committente.email', 'Email / PEC Cliente'),
      text('committente.indirizzo', 'Indirizzo sede legale / residenza'),
      text('committente.cap', 'CAP sede'),
      text('committente.comune', 'Comune sede'),
      text('ubicazione.indirizzo', 'Indirizzo ubicazione impianto'),
      text('ubicazione.civico', 'Civico / Km'),
      text('ubicazione.comune', 'Comune impianto'),
      area('oggetto_sintetico', 'Descrizione sintetica impianti in oggetto (Art. 1 — opzionale)'),
    ],
  },
  {
    id: 'anagrafica_extra',
    tab: TAB_PARTI,
    title: 'Altre informazioni Cliente, Catasto, Utenze & Accesso',
    collapsible: true,
    collapsed: true,
    summary: (doc) =>
      [
        doc.committente?.rea ? `REA ${doc.committente.rea}` : '',
        doc.codice_catasto ? `Catasto ${doc.codice_catasto}` : '',
        doc.referente_loco ? `Ref. ${doc.referente_loco}` : '',
      ]
        .filter(Boolean)
        .join(' · ') || 'Opzionale',
    fields: [
      text('committente.rea', 'N° REA Cliente (aziende/enti)'),
      text('committente.legale_rapp_ruolo', 'Carica Legale Rappresentante'),
      text('committente.legale_rapp_nascita', 'Dati nascita Legale Rapp.'),
      text('ubicazione.cap', 'CAP impianto'),
      text('ubicazione.scala', 'Scala'),
      text('ubicazione.interno', 'Interno'),
      text('codice_catasto', 'Codice Catasto Impianto (Lazio)'),
      text('ubicazione.foglio', 'Foglio'),
      text('ubicazione.particella', 'Particella'),
      text('ubicazione.subalterno', 'Subalterno'),
      text('ubicazione.pod', 'Codice POD'),
      text('ubicazione.pdr', 'Codice PDR'),
      text('referente_loco', 'Referente in loco'),
      text('telefono_loco', 'Telefono referente in loco'),
      text('note_accesso', 'Note di accesso (orari, chiavi)'),
    ],
  },
  {
    id: 'impresa',
    tab: TAB_PARTI,
    title: 'Dati Impresa Manutentrice (PEC, REA, Legale Rapp., D.M. 37/08)',
    collapsible: true,
    collapsed: true,
    summary: (doc) => `${doc.impresa_extra?.legale_rapp_nome || ''} · PEC ${doc.impresa_extra?.pec || ''}`,
    fields: [
      text('impresa_extra.pec', 'PEC Aziendale'),
      text('impresa_extra.rea', 'N° REA'),
      text('impresa_extra.legale_rapp_nome', 'Legale Rappresentante'),
      text('impresa_extra.legale_rapp_nascita', 'Nascita Legale Rapp.'),
      text('impresa_extra.legale_rapp_cf', 'C.F. Legale Rapp.', { uppercase: true }),
      text('impresa_extra.abilitazioni_dm37', 'Abilitazioni D.M. 37/08'),
    ],
  },
  {
    id: 'apparecchi',
    tab: TAB_PARTI,
    title: 'Apparecchi coperti (opzionale)',
    fields: [
      {
        id: 'apparecchi',
        type: 'repeater',
        label: 'Apparecchi coperti',
        itemLabel: (row, index) => row.sigla || `APP ${index + 1}`,
        addLabel: '+ Aggiungi Apparecchio',
        emptyText: 'Nessun apparecchio elencato: vale la descrizione sintetica in Art. 1.',
        onChange: withIds('apparecchi', 'app'),
        fields: [
          text('sigla', 'Sigla', { default: (_row, root) => `APP ${(root.apparecchi || []).length + 1}` }),
          text('categoria', 'Tipologia / Descrizione', { default: 'Pompa di calore / Unità esterna' }),
          text('ubicazione_locale', 'Locale / Posizione'),
          text('fabbricante', 'Marca'),
          text('modello', 'Modello'),
          text('matricola', 'Matricola'),
          text('potenza_kw', 'Potenza / Capacità'),
          text('gas_info', 'Gas refrigerante'),
        ],
      },
    ],
  },
  {
    id: 'piano',
    tab: TAB_PIANO,
    title: 'Articolazione del servizio',
    fields: [
      chips(
        'modalita_corrispettivo',
        'Corrispettivo',
        [
          { value: 'forfait', label: 'Canone Unico (Forfait)' },
          { value: 'tabella', label: 'Tabella Multi-Servizio' },
        ],
        {
          onChange: (next) =>
            isTabella(next) && !next.voci_servizio?.length
              ? { ...next, voci_servizio: [createEmptyVoceServizio({ titolo: 'Manutenzione ordinaria impianti' })] }
              : next,
        },
      ),
      chips('tipologia_contratto', 'Formula contrattuale', byId(TIPOLOGIE_CONTRATTO)),
      {
        id: 'voci_servizio',
        type: 'repeater',
        label: 'Voci di servizio programmato',
        itemLabel: (row, index) => {
          const calc = computeVoceServizioTotals(row);
          return `${String.fromCharCode(65 + index)}) ${row.titolo || `Servizio ${index + 1}`} · ${formatEuro(calc.annualTotal)}/anno`;
        },
        addLabel: '+ Aggiungi Servizio',
        when: isTabella,
        onChange: withIds('voci_servizio', 'svc'),
        fields: [
          text('titolo', 'Tipologia di intervento'),
          text('impianti_label', 'Impianti / Quantità (etichetta)'),
          text('cadenza_label', 'Cadenza', { default: 'Annuale' }),
          text('periodo_consigliato', 'Periodo consigliato'),
          select(
            'modalita_calcolo',
            'Calcolo',
            [
              { value: 'quantita', label: 'A quantità (N × prezzo)' },
              { value: 'a_corpo', label: 'A corpo (prezzo fisso visita)' },
            ],
            { default: 'quantita' },
          ),
          number('moltiplicatore', 'N° Unità', { default: '1', when: (row) => row.modalita_calcolo !== 'a_corpo' }),
          amount('prezzo_unitario', 'Prezzo unitario / a visita (€)'),
          number('interventi_anno', 'Visite / anno', { default: '1' }),
          {
            id: 'costo_visita',
            type: 'computed',
            label: 'Costo a visita',
            compute: (row) => formatEuro(computeVoceServizioTotals(row).costPerVisit),
          },
          area('operazioni_testo', 'Operazioni comprese (una per riga)', { rows: 3 }),
        ],
      },
      select('periodicita', 'Periodicità visite ordinarie', byId(PERIODICITA_VISITE), { when: isForfait }),
      text('periodo_visite', 'Periodo indicativo visite', { when: isForfait }),
      {
        id: 'operazioni_incluse',
        type: 'checkbox_group',
        label: 'Operazioni incluse',
        options: byId(OPERAZIONI_INCLUSE_PRESET),
        when: isForfait,
      },
      area('operazioni_extra', 'Ulteriori operazioni incluse (una per riga — opzionale)'),
      check('normativa.include_rcee_tipo2', 'Include RCEE Tipo 2 (PdC / Clima > 12 kW)'),
      check('normativa.include_rcee_tipo1', 'Include RCEE Tipo 1 (Caldaie)'),
      check('normativa.obbligo_controllo_perdite_5t', 'Verifica perdite F-Gas (≥ 5 tCO₂eq)'),
    ],
  },
  {
    id: 'economico',
    tab: TAB_PIANO,
    title: 'Corrispettivi, pagamento e durata',
    fields: [
      {
        id: 'canone_calcolato',
        type: 'computed',
        label: 'Canone annuo calcolato',
        wide: true,
        compute: (doc) => formatEuro(computeContrattoAnnualFee(doc)),
      },
      amount('canone_annuo', 'Canone annuo (€)', { placeholder: 'Es. 350,00 (vuoto = ____)', when: isForfait }),
      select('regime_iva', 'Regime IVA', REGIMI_IVA_CONTRATTO),
      select('cadenza_fatturazione', 'Cadenza fatturazione', CADENZE_FATTURAZIONE),
      select('modalita_pagamento', 'Modalità di pagamento', MODALITA_PAGAMENTO_CONTRATTO),
      text('banca_pagamento', 'Banca (opzionale)'),
      text('iban_pagamento', 'IBAN aziendale (opzionale)', { uppercase: true }),
      text('intestatario_iban', 'Intestatario IBAN'),
      date('data_inizio', 'Data decorrenza', { onChange: rinnovaScadenza }),
      number('durata_anni', 'Durata (anni)', { onChange: rinnovaScadenza }),
      date('data_scadenza', 'Data scadenza'),
      date('prossimo_controllo', 'Prossima visita programmata'),
    ],
  },
  {
    id: 'fuori_canone',
    tab: TAB_PIANO,
    title: 'Esclusioni, SLA e tariffe extra',
    fields: [
      { id: 'esclusioni_preset', type: 'custom', component: EsclusioniPresets, wide: true },
      area('esclusioni', 'Esclusioni dal canone (una per riga)', { rows: 4 }),
      chips('modalita_tariffe_extra', 'Tariffe extra', [
        { value: 'unica', label: 'Tariffa Unica' },
        { value: 'fasce', label: '3 Fasce Orarie' },
      ]),
      amount('tariffe_extra.chiamata_lavorativo', 'Diritto chiamata lavorativo (€)', { when: isFasce }),
      amount('tariffe_extra.chiamata_prenotturno', 'Diritto chiamata pre-notturno (€)', { when: isFasce }),
      amount('tariffe_extra.chiamata_festivo', 'Diritto chiamata notturno/festivo (€)', { when: isFasce }),
      amount('tariffe_extra.manodopera_lavorativo', 'Manodopera lavorativo (€/ora)', { when: isFasce }),
      amount('tariffe_extra.manodopera_prenotturno', 'Manodopera pre-notturno (€/ora)', { when: isFasce }),
      amount('tariffe_extra.manodopera_festivo', 'Manodopera notturno/festivo (€/ora)', { when: isFasce }),
      text('diritto_chiamata_extra', 'Diritto fisso di chiamata', { when: isUnica }),
      text('tariffa_oraria_extra', 'Tariffa oraria manodopera', { when: isUnica }),
      number('sconto_ricambi_pct', 'Sconto ricambi abbonati (%)', { when: isUnica }),
      text('sla_ore_intervento', 'Tempi intervento su guasto (SLA)'),
      number('giorni_spostamento_visita', 'Preavviso spostamento visita (gg lav.)'),
      select('normativa.oneri_bollini', 'Oneri / Bollini catasto regionale', [
        { value: 'esclusi', label: 'Esclusi dal canone (a carico Committente)' },
        { value: 'inclusi', label: 'Inclusi nel canone annuo' },
      ]),
    ],
  },
  {
    id: 'clausole',
    tab: TAB_PIANO,
    title: 'Articoli opzionali, clausole e firme',
    fields: [
      check('clausole.requisiti_dm37', 'Art. Requisiti D.M. 37/08 & CCIAA'),
      check('clausole.rct_personale', 'Art. Polizza RCT & Regolarità Personale'),
      check('clausole.scheda_intervento', 'Rilascio Scheda Intervento a fine visita'),
      check('clausole.assistenza_extra', 'Art. Interventi di Assistenza Extra-Contratto'),
      check('clausole.mancato_accesso', 'Art. Spostamenti & Addebito Mancato Accesso'),
      check('clausole.risolutiva_espressa', 'Clausola Risolutiva Espressa (art. 1456 c.c.)'),
      check('clausole.adeguamento_tariffe', 'Adeguamento Tariffe al Rinnovo Annuale'),
      check('clausole.tariffe_extra', 'Art. Tariffe Extra & Diritto di Chiamata'),
      check('clausole.smaltimento_rifiuti', 'Art. Smaltimento Rifiuti (D.Lgs. 152/2006)'),
      check('clausole.riferimenti_libretto', 'Mostra Cod. Catasto Lazio & Rif. Libretto'),
      number('giorni_disdetta', 'Preavviso disdetta (giorni)'),
      text('foro_competente', 'Foro competente esclusivo'),
      area('note_particolari', 'Note e accordi particolari (opzionale)'),
      check('rinnovo_tacito', 'Rinnovo tacito annuale salvo disdetta'),
      check('include_clausola_1341', 'Doppia firma specifica (artt. 1341–1342 c.c.)'),
      check('duplice_copia', 'Dicitura duplice copia originale firmata su ogni pagina'),
      check('prodotti_pulizia_inclusi', 'Specifica prodotti di pulizia/igienizzazione inclusi'),
    ],
  },
];

export const contrattoSchema = defineSchema({
  id: 'contratti',
  title: 'Contratto di Manutenzione',
  defaults: () => createEmptyContratto(),
  print: { layout: ContrattoPrint },
  sections,
});
