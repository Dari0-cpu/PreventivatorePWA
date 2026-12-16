import { defineSchema } from '../../core/forms/schema';
import {
  DOCUMENTI_CONSEGNATI_CHECKLIST,
  FLUIDI_PROVA_GAS,
  PROVE_COLLAUDO_CHECKLIST,
  TIPI_VERBALE,
  createEmptyVerbale,
  getVerbaleLocationString,
} from './model';
import { VerbaliPrint } from './print';

/**
 * Verbali tecnici: Prova di tenuta gas, Allegato I/40 e Collaudo/Fine lavori.
 * Un solo schema, tre gruppi di sezioni scelti da `tipo`.
 * Per aggiungere un campo: una riga in `fields` (e, se serve in stampa, il suo posto in print.jsx).
 *
 * I percorsi dei campi seguono il formato già salvato (committente.nome, prova_gas.pdr,
 * i40.allegati.progetto, collaudo.prove.xxx...): i verbali esistenti si aprono senza conversioni.
 */

const BLANK = '____ (in loco)';

const isTipo = (tipo) => (doc) => doc.tipo === tipo;

const CLIENT_MAP = {
  name: 'nome',
  tax_id: 'p_iva_cf',
  address: 'indirizzo',
  cap: 'cap',
  city: 'comune',
  province: 'provincia',
  phone: 'telefono',
  email: 'email',
};

const text = (id, label, extra = {}) => ({ id, type: 'text', label, ...extra });
const number = (id, label, extra = {}) => ({ id, type: 'number', label, ...extra });
const date = (id, label, extra = {}) => ({ id, type: 'date', label, now: false, ...extra });
const check = (id, label, extra = {}) => ({ id, type: 'checkbox', label, ...extra });

/* ---- Prova di tenuta gas ---- */

const NORMA_PROVA_GAS = [
  { value: 'uni_7129', label: 'UNI 7129:2015 (Nuovo impianto / Rifacimento)' },
  { value: 'uni_11137', label: 'UNI 11137:2019 (Impianto esistente in esercizio)' },
];

/** Cambiando norma si reimpostano fluido e pressione tipici della norma scelta. */
function applyNormaProvaGas(next) {
  const pg = next.prova_gas || {};
  if (pg.norma === 'uni_11137') {
    return {
      ...next,
      prova_gas: {
        ...pg,
        fluido_prova: 'Gas di esercizio (Metano — solo UNI 11137)',
        pressione_prova: '20 mbar (pressione esercizio)',
      },
    };
  }
  return {
    ...next,
    prova_gas: {
      ...pg,
      fluido_prova: 'Aria',
      pressione_prova: '100 mbar',
      durata_stabilizzazione_min: '15',
      durata_prova_min: '15',
    },
  };
}

const provaGasSections = [
  {
    id: 'prova_gas',
    title: 'Parametri e rilievi — Prova di tenuta gas (UNI 7129:2015 · UNI 11137:2019)',
    when: isTipo('prova_gas'),
    fields: [
      {
        id: 'prova_gas.norma',
        type: 'select',
        display: 'chips',
        label: 'Norma di riferimento',
        options: NORMA_PROVA_GAS,
        onChange: applyNormaProvaGas,
      },
      text('prova_gas.pdr', 'Codice PDR (14 cifre)', { placeholder: BLANK }),
      {
        id: 'prova_gas.tipo_gas',
        type: 'select',
        label: 'Gas distribuito',
        allowBlank: false,
        options: ['Gas naturale (Metano)', 'GPL'],
      },
      {
        id: 'prova_gas.fluido_prova',
        type: 'select',
        label: 'Fluido di prova',
        allowBlank: false,
        options: FLUIDI_PROVA_GAS,
      },
      text('prova_gas.pressione_prova', 'Pressione di prova', { placeholder: '100 mbar' }),
      text('prova_gas.pressione_iniziale', 'Pressione iniziale (vuoto = ____)', { placeholder: BLANK }),
      text('prova_gas.pressione_finale', 'Pressione finale (vuoto = ____)', { placeholder: BLANK }),
      text('prova_gas.caduta_pressione', 'Caduta di pressione ΔP', { placeholder: '____ (0 mbar per UNI 7129)' }),
      number('prova_gas.dispersione_dm3h', 'Dispersione (dm³/h — UNI 11137)', {
        unit: 'dm³/h',
        placeholder: '____ (≤ 1,0 idoneo)',
      }),
      number('prova_gas.volume_impianto_dm3', 'Volume interno impianto (dm³)', { unit: 'dm³', placeholder: '____' }),
      {
        id: 'prova_gas.esito',
        type: 'select',
        display: 'chips',
        label: 'Esito verifica tenuta',
        blankLabel: BLANK,
        wide: true,
        options: (doc) => [
          { value: 'idoneo', label: 'Positivo — Idoneo' },
          ...(doc.prova_gas?.norma === 'uni_11137'
            ? [{ value: 'idoneo_temporaneo', label: 'Idoneo temporaneamente (30 gg)' }]
            : []),
          { value: 'non_idoneo', label: 'Negativo — Non idoneo' },
        ],
      },
    ],
  },
  {
    id: 'prova_gas_extra',
    title: 'Altre informazioni prova (strumento, taratura, durate, note)',
    when: isTipo('prova_gas'),
    collapsible: true,
    collapsed: true,
    summary: (doc) => doc.prova_gas?.strumento_marca_modello || 'Manometro / Cercafughe',
    fields: [
      text('prova_gas.strumento_marca_modello', 'Strumento (Marca / Modello)', { placeholder: 'Es. Testo 324 / Manometro U' }),
      text('prova_gas.strumento_matricola', 'Matricola strumento'),
      date('prova_gas.strumento_taratura', 'Scadenza taratura'),
      number('prova_gas.durata_stabilizzazione_min', 'Durata stabilizzazione (min)', { unit: 'min' }),
      number('prova_gas.durata_prova_min', 'Durata prova (min)', { unit: 'min' }),
      { id: 'prova_gas.note', type: 'textarea', label: 'Note tecniche (vuoto = righe a penna)', rows: 2 },
    ],
  },
];

/* ---- Allegato I/40 ---- */

const I40_ALLEGATI = [
  ['relazione_materiali', 'Relazione tipologie materiali'],
  ['schema_impianto', 'Schema dell’impianto gas realizzato'],
  ['visura_camerale', 'Copia visura / requisiti tecnico-professionali'],
  ['progetto', 'Progetto professionista (> 50 kW)'],
  ['dico_precedenti', 'Riferimento a Di.Co. precedenti'],
  ['dichiarazione_rispondenza', 'Dichiarazione di Rispondenza (Di.Ri.)'],
];

const i40Sections = [
  {
    id: 'i40',
    title: 'Attestazione corretta esecuzione — Allegato I/40 (Delibera ARERA 40/2014/R/gas)',
    when: isTipo('allegato_i40'),
    fields: [
      text('i40.pdr', 'Codice PDR (14 cifre)', { placeholder: '0161...' }),
      text('i40.venditore_nome', 'Società di Vendita Gas', { placeholder: 'Es. Eni Plenitude / Enel / Acea' }),
      text('i40.codice_pratica', 'Codice Pratica / Rintracciabilità'),
      number('i40.portata_termica_kw', 'Portata termica complessiva (kW)', {
        unit: 'kW',
        placeholder: 'Es. 24 (se > 50 kW serve progetto)',
      }),
      text('i40.norme_seguite', 'Norme tecniche seguite'),
      {
        id: 'i40.tipo_intervento',
        type: 'select',
        display: 'chips',
        label: 'Tipologia impianto gas',
        options: [
          { value: 'nuovo', label: 'Nuovo impianto' },
          { value: 'modificato', label: 'Modificato' },
          { value: 'trasformato', label: 'Trasformato' },
        ],
      },
      {
        id: 'i40.opzione_esecuzione',
        type: 'select',
        display: 'chips',
        label: 'Esecuzione lavori',
        options: [
          { value: 'A', label: 'Opzione A — Eseguito in proprio' },
          { value: 'B', label: 'Opzione B — Eseguito da terzi / verifica' },
        ],
      },
      check('i40.attesa_gas_prove_finali', 'Prove finali di funzionamento rinviate all’attivazione della fornitura gas', {
        hint: 'Standard Delibera 40/14',
      }),
    ],
  },
  {
    id: 'i40_extra',
    title: 'Allegati tecnici Delibera 40/14, Di.Co. già emessa e note',
    when: isTipo('allegato_i40'),
    collapsible: true,
    collapsed: true,
    summary: () => 'Materiali, Schema, Visura camerale',
    fields: [
      ...I40_ALLEGATI.map(([key, label]) => check(`i40.allegati.${key}`, label)),
      check('i40.dico_gia_emessa', 'Cita Di.Co. già emessa'),
      date('i40.dico_data', 'Data Di.Co.', { when: (doc) => Boolean(doc.i40?.dico_gia_emessa) }),
      text('i40.note', 'Note aggiuntive', { wide: true }),
    ],
  },
];

/* ---- Collaudo e fine lavori ---- */

const collaudoSections = [
  {
    id: 'collaudo',
    title: 'Verbale di collaudo e fine lavori',
    when: isTipo('collaudo'),
    fields: [
      text('collaudo.oggetto_lavori', 'Oggetto delle opere realizzate', {
        placeholder: 'Es. Fornitura e posa impianto idrico-sanitario e climatizzazione',
        wide: true,
      }),
      text('collaudo.direzione_lavori', 'Direzione Lavori (opzionale)', { placeholder: 'Es. Arch. / Geom. …' }),
      date('collaudo.data_inizio_lavori', 'Data inizio lavori'),
      date('collaudo.data_fine_lavori', 'Data fine lavori'),
    ],
  },
  {
    id: 'collaudo_prove',
    title: 'Prove funzionali eseguite (lascia ____ per barrare sul posto)',
    when: isTipo('collaudo'),
    fields: PROVE_COLLAUDO_CHECKLIST.map((prova) => ({
      id: `collaudo.prove.${prova.key}`,
      type: 'si_no_nc',
      label: prova.label,
      blankLabel: '____',
      wide: true,
    })),
  },
  {
    id: 'collaudo_accettazione',
    title: 'Accettazione lavori',
    when: isTipo('collaudo'),
    fields: [
      {
        id: 'collaudo.accettazione',
        type: 'select',
        display: 'chips',
        label: 'Esito accettazione lavori',
        blankLabel: BLANK,
        wide: true,
        options: [
          { value: 'senza_riserve', label: 'Accettato senza riserve' },
          { value: 'con_riserve', label: 'Accettato con riserve' },
        ],
      },
    ],
  },
  {
    id: 'collaudo_extra',
    title: 'Documenti consegnati, svincolo saldo finale e riserve',
    when: isTipo('collaudo'),
    collapsible: true,
    collapsed: true,
    summary: (doc) => (doc.collaudo?.svincolo_saldo ? 'Clausola svincolo saldo attiva' : 'Opzionale'),
    fields: [
      ...DOCUMENTI_CONSEGNATI_CHECKLIST.map((d) =>
        check(`collaudo.documenti.${d.key}`, d.label),
      ),
      check('collaudo.svincolo_saldo', 'Includi autorizzazione svincolo saldo finale lavori'),
      {
        id: 'collaudo.importo_saldo',
        type: 'amount',
        label: 'Importo saldo (€, opzionale)',
        placeholder: 'Es. 2.400,00',
        when: (doc) => Boolean(doc.collaudo?.svincolo_saldo),
      },
      { id: 'collaudo.riserve_note', type: 'textarea', label: 'Eventuali riserve / prescrizioni (vuoto = righe a penna)', rows: 2 },
      { id: 'collaudo.note_finali', type: 'textarea', label: 'Note finali', rows: 2 },
    ],
  },
];

/* ---- Sezioni comuni ---- */

const commonSections = [
  {
    id: 'tipo',
    title: 'Tipo di verbale',
    fields: [
      {
        id: 'tipo',
        type: 'select',
        display: 'chips',
        label: 'Tipo verbale',
        options: TIPI_VERBALE.map((t) => ({ value: t.id, label: t.label })),
        wide: true,
      },
    ],
  },
  {
    id: 'generali',
    title: 'Estremi verbale e committente',
    fields: [
      text('verbale_number', 'N° Verbale', { placeholder: 'Si assegna al salvataggio' }),
      date('date', 'Data verbale', { now: false }),
      text('tecnico_nome', 'Tecnico / Resp. Tecnico'),
      {
        id: 'committente',
        type: 'cliente',
        label: 'Committente / Cliente Finale (rubrica)',
        placeholder: 'Cerca in rubrica o scrivi…',
        map: CLIENT_MAP,
        clientDefaults: { provincia: 'RM' },
      },
      text('committente.p_iva_cf', 'C.F. / P.IVA', { uppercase: true }),
      text('committente.indirizzo', 'Indirizzo'),
      text('committente.comune', 'Comune'),
      text('committente.telefono', 'Telefono'),
      text('rif_dico', 'Rif. Di.Co. N° (opz.)'),
    ],
  },
  {
    id: 'altro',
    title: 'Altre info (ubicazione diversa dal cliente, rif. preventivo / libretto, titolare)',
    collapsible: true,
    collapsed: true,
    summary: (doc) => (doc.same_ubicazione ? 'Stesso indirizzo cliente' : 'Indirizzo cantiere distinto'),
    fields: [
      check('same_ubicazione', 'L’ubicazione dell’impianto coincide con l’indirizzo del Committente', { wide: true }),
      text('ubicazione.indirizzo', 'Via / Piazza impianto', { when: (doc) => !doc.same_ubicazione }),
      text('ubicazione.civico', 'Civico', { when: (doc) => !doc.same_ubicazione }),
      text('ubicazione.comune', 'Comune impianto', { when: (doc) => !doc.same_ubicazione }),
      text('ubicazione.scala', 'Scala', { when: (doc) => !doc.same_ubicazione }),
      text('ubicazione.piano', 'Piano', { when: (doc) => !doc.same_ubicazione }),
      text('ubicazione.interno', 'Interno', { when: (doc) => !doc.same_ubicazione }),
      text('rif_preventivo', 'Rif. Preventivo N°'),
      text('rif_libretto', 'Rif. Libretto N°'),
      text('titolare', 'Titolare / Dichiarante'),
    ],
  },
];

export const verbaliSchema = defineSchema({
  id: 'verbali',
  title: 'Verbale',
  defaults: () => createEmptyVerbale(),
  print: { layout: VerbaliPrint },
  sections: [...commonSections, ...provaGasSections, ...i40Sections, ...collaudoSections],
});

export { getVerbaleLocationString };
