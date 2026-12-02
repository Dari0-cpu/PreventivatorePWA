// frontend/src/contratti/contrattoModel.js
import { supabase } from '../lib/supabase';
import { parseAmount, todayIso } from '../lib/format';
import { roundMoney } from '../lib/totals';
import { makeId } from '../quote/quoteModel';
import {
  QUALIFICHE_RESPONSABILE,
  computeTco2Eq,
  parseKw,
} from '../libretto/librettoModel';

const CONTRATTI_STORAGE_KEY = 'crima_contratti_manutenzione_v1';

export { QUALIFICHE_RESPONSABILE, parseKw, parseAmount };

export const PROFILI_CONTRATTO = [
  {
    id: 'standard',
    label: 'Standard (Residenziale / Libretto)',
    desc: 'Snello (8–10 art.), ideale per privati, split e impianti con Libretto Lazio.',
  },
  {
    id: 'completo',
    label: 'Completo (Aziende, Enti & Condomini)',
    desc: 'Fascicolo completo fino a 14 art., copertina, tabella multi-servizio, RCT e 3 fasce extra.',
  },
];

export const TIPOLOGIE_CONTRATTO = [
  { id: 'ordinaria', label: 'Manutenzione Ordinaria Programmata' },
  { id: 'ordinaria_rcee', label: 'Manutenzione + Controllo Efficienza Energetica (RCEE)' },
  { id: 'multi_impianto', label: 'Manutenzione Programmata Multi-Impianto (Clima / Idrico / Tecnologico)' },
  { id: 'full_risk', label: 'Manutenzione Completa (con ricambi ordinari)' },
  { id: 'terzo_responsabile', label: 'Manutenzione + Assunzione Terzo Responsabile (D.P.R. 74/2013)' },
];

export const PERIODICITA_VISITE = [
  { id: 'annuale', label: 'Annuale (1 visita/anno)', visiteAnno: 1 },
  { id: 'semestrale', label: 'Semestrale (2 visite/anno — primavera + autunno)', visiteAnno: 2 },
  { id: 'quadrimestrale', label: 'Quadrimestrale (3 visite/anno)', visiteAnno: 3 },
  { id: 'trimestrale', label: 'Trimestrale (4 visite/anno)', visiteAnno: 4 },
  { id: 'bimestrale', label: 'Bimestrale (6 visite/anno — un mese sì e uno no)', visiteAnno: 6 },
];

export const REGIMI_IVA_CONTRATTO = [
  '+ IVA 22% (al netto d’IVA)',
  '+ IVA 10% (manutenzione ordinaria residenziale)',
  'IVA inclusa',
];

export const CADENZE_FATTURAZIONE = [
  'Annuale',
  'Bimestrale',
  'Trimestrale',
  'Semestrale',
  'Al termine di ciascuna visita di manutenzione',
];

export const MODALITA_PAGAMENTO_CONTRATTO = [
  'Bonifico bancario a 30 giorni d.f.f.m.',
  'Bonifico bancario a 30 giorni data fattura',
  'Rimessa diretta al termine della visita di manutenzione',
  '50% alla sottoscrizione, 50% al termine della visita annuale',
  'Bonifico bancario anticipato annuale',
];

export const OPERAZIONI_INCLUSE_PRESET = [
  // Clima & PdC
  {
    id: 'pulizia_filtri_split',
    label: 'Pulizia accurata e igienizzazione filtri aria, scocche, bacinelle condensa e unità interne',
    group: 'clima',
  },
  {
    id: 'lavaggio_batterie_straordinario',
    label: 'Lavaggio profondo batterie/scambiatori e ventole con telo raccoglitore impermeabile e prodotti professionali',
    group: 'clima',
  },
  {
    id: 'pulizia_ue',
    label: 'Controllo e pulizia batteria scambiatore unità esterna / pompa di calore',
    group: 'clima',
  },
  {
    id: 'scarico_condensa',
    label: 'Verifica efficienza e deflusso linea scarico condensa ed eventuale pompa di scarico',
    group: 'clima',
  },
  {
    id: 'parametri_termodinamici',
    label: 'Verifica pressioni/temperature di esercizio, assorbimenti elettrici e serraggio morsetti',
    group: 'clima',
  },
  {
    id: 'controllo_perdite_fgas',
    label: 'Verifica assenza perdite refrigerante (F-Gas) con aggiornamento registro / Banca Dati',
    group: 'clima',
  },
  // Caldaia & ACS
  {
    id: 'manutenzione_caldaia',
    label: 'Pulizia scambiatore, bruciatore, sifone condensa e verifica dispositivi di sicurezza caldaia / gruppo termico',
    group: 'caldaia',
  },
  {
    id: 'controllo_acs_accumulo',
    label: 'Controllo scaldacqua a PdC / bollitore ACS, valvola di sicurezza, anodo e vaso di espansione',
    group: 'caldaia',
  },
  // Idrico, Sollevamento & Irrigazione
  {
    id: 'pompe_sommerse_pozzo',
    label: 'Pompe sommerse pozzo artesiano: controllo assorbimenti elettrici, quadro/protezioni salvamotore, sonde livello, pressione/portata e valvole di ritegno esterne',
    group: 'idrico',
  },
  {
    id: 'autoclave_gemellari',
    label: 'Autoclave e gruppi di pressurizzazione: verifica alternanza pompe, precarica vasi di espansione, taratura pressostati/inverter/manometri e tenute valvole',
    group: 'idrico',
  },
  {
    id: 'irrigazione_automatica',
    label: 'Impianto di irrigazione automatica: controllo centralina e batteria tampone, test elettrovalvole/settori, pulizia filtri di linea/pozzetti e regolazione irrigatori',
    group: 'idrico',
  },
  // Normativa
  {
    id: 'aggiornamento_libretto',
    label: 'Compilazione e aggiornamento del Libretto di Impianto (Regione Lazio R.R. 30/2020)',
    group: 'normativa',
  },
  {
    id: 'redazione_rcee',
    label: 'Redazione Rapporto di Controllo di Efficienza Energetica (RCEE) ove previsto per legge',
    group: 'normativa',
  },
];

export const DEFAULT_ESCLUSIONI_CLIMA = [
  'Fornitura di pezzi di ricambio, componenti elettronici, compressori o parti soggette ad usura (salvo diverso accordo scritto).',
  'Rabbocchi o ricariche di gas refrigerante F-Gas e ricerca/riparazione perdite sul circuito frigorifero.',
  'Riparazioni derivanti da manomissioni di terzi, sbalzi di tensione, gelo, calcare, incuria o uso improprio.',
  'Opere edili, murarie, elettriche a monte dell’impianto, trabattelli, ponteggi, gru o noleggio piattaforme aeree.',
].join('\n');

export const DEFAULT_ESCLUSIONI_IDRICO = [
  'Estrazione e successiva reinstallazione delle pompe sommerse dal pozzo artesiano, spurgo o rigenerazione del pozzo.',
  'Scavi e riparazione di tubazioni interrate nonché fornitura e sostituzione di componenti guasti o usurati (pompe, membrane, vasi di espansione, elettrovalvole, centraline, irrigatori, pressostati e raccorderia).',
].join('\n');

export const DEFAULT_ESCLUSIONI = DEFAULT_ESCLUSIONI_CLIMA;

export const DEFAULT_IMPRESA_EXTRA = {
  pec: 'crimaimpianti@pec.it',
  rea: '1752188',
  cciaa_prov: 'RM',
  legale_rapp_ruolo: 'Legale Rappresentante / Amministratore Unico',
  legale_rapp_nome: 'Cristina Giacomozzi',
  legale_rapp_nascita: 'nata a Roma il 11/07/1968',
  legale_rapp_cf: 'GCMCST68L51H501Q',
  abilitazioni_dm37: 'art. 1, comma 2, lettere c) e d) del D.M. n. 37 del 22/01/2008',
  banca: 'Intesa Sanpaolo',
  intestatario_iban: 'CRI.MA. IMPIANTI S.R.L.',
  iban_default: 'IT98E0306939155100000004836',
};

/** Aggiunge N anni esatti (mantenuta per compatibilità). */
export function addYearsIso(isoDate, years = 1) {
  const base = isoDate ? new Date(`${isoDate}T12:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return todayIso();
  base.setFullYear(base.getFullYear() + Number(years || 1));
  return base.toISOString().slice(0, 10);
}

/** Scadenza contrattuale standard: +N anni meno 1 giorno (es. 01/01/2027 -> 31/12/2027). */
export function addYearsMinusOneDayIso(isoDate, years = 1) {
  const base = isoDate ? new Date(`${isoDate}T12:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return todayIso();
  base.setFullYear(base.getFullYear() + Number(years || 1));
  base.setDate(base.getDate() - 1);
  return base.toISOString().slice(0, 10);
}

export function createEmptyApparecchioContratto(overrides = {}) {
  return {
    id: makeId('app'),
    sigla: '',
    categoria: 'Pompa di calore / Unità esterna',
    ubicazione_locale: '',
    fabbricante: '',
    modello: '',
    matricola: '',
    potenza_kw: '',
    gas_info: '',
    ...overrides,
  };
}

export function createEmptyVoceServizio(overrides = {}) {
  return {
    id: makeId('svc'),
    titolo: '',
    cadenza_label: 'Annuale',
    periodo_consigliato: '',
    impianti_label: '',
    modalita_calcolo: 'quantita', // 'quantita' | 'a_corpo'
    moltiplicatore: '1',
    prezzo_unitario: '',
    interventi_anno: '1',
    operazioni_testo: '',
    ...overrides,
  };
}

export function computeVoceServizioTotals(voce) {
  if (!voce) {
    return { unitPrice: 0, multiplier: 1, costPerVisit: 0, visitsPerYear: 0, annualTotal: 0 };
  }
  const unitPrice = parseAmount(voce.prezzo_unitario);
  const multiplier =
    voce.modalita_calcolo === 'a_corpo' ? 1 : Math.max(0, parseAmount(voce.moltiplicatore || 1));
  const visitsPerYear = Math.max(0, parseAmount(voce.interventi_anno || 0));
  const costPerVisit = roundMoney(unitPrice * multiplier);
  const annualTotal = roundMoney(costPerVisit * visitsPerYear);
  return { unitPrice, multiplier, costPerVisit, visitsPerYear, annualTotal };
}

export function computeContrattoAnnualFee(contratto) {
  if (!contratto) return 0;
  if (
    contratto.modalita_corrispettivo === 'tabella' &&
    Array.isArray(contratto.voci_servizio) &&
    contratto.voci_servizio.length > 0
  ) {
    const sum = contratto.voci_servizio.reduce(
      (acc, voce) => acc + computeVoceServizioTotals(voce).annualTotal,
      0,
    );
    return roundMoney(sum);
  }
  return roundMoney(parseAmount(contratto.canone_annuo));
}

export function createDefaultClausole(profilo = 'standard') {
  const isFull = profilo === 'completo';
  return {
    requisiti_dm37: isFull,
    rct_personale: isFull,
    scheda_intervento: true,
    assistenza_extra: true,
    mancato_accesso: isFull,
    risolutiva_espressa: isFull,
    adeguamento_tariffe: isFull,
    tariffe_extra: true,
    smaltimento_rifiuti: isFull,
    riferimenti_libretto: !isFull,
  };
}

export function createEmptyContratto(contrattoNumber = '1', profilo = 'standard') {
  const now = new Date().toISOString();
  const today = todayIso();
  const isFull = profilo === 'completo';

  return {
    id: makeId('cnt'),
    contratto_number: String(contrattoNumber || '1'),
    date: today,
    profilo, // 'standard' | 'completo'

    // Copertina personalizzabile
    include_copertina: isFull,
    occhiello_copertina: 'FASCICOLO CONTRATTUALE DI MANUTENZIONE IMPIANTI',
    titolo_copertina: isFull
      ? 'CONTRATTO DI MANUTENZIONE E PULIZIA PROGRAMMATA DEGLI IMPIANTI'
      : 'CONTRATTO DI MANUTENZIONE PROGRAMMATA',
    sottotitolo_copertina: isFull
      ? 'Impianti di climatizzazione, idrici e tecnologici'
      : 'Servizio periodico programmato · D.P.R. 74/2013 · D.M. 37/08',

    source_libretto_id: '',
    source_libretto_number: '',
    codice_catasto: '',

    tipologia_contratto: isFull ? 'multi_impianto' : 'ordinaria_rcee',
    oggetto_sintetico: '',
    periodicita: 'annuale',
    periodo_visite: 'Primavera / Autunno (da concordare con il cliente)',
    durata_anni: '1',
    data_inizio: today,
    data_scadenza: addYearsMinusOneDayIso(today, 1),
    prossimo_controllo: addYearsIso(today, 1),

    impresa_extra: { ...DEFAULT_IMPRESA_EXTRA },

    committente: {
      qualifica: 'proprietario',
      ragione_sociale: '',
      rea: '',
      legale_rapp_ruolo: 'Legale Rappresentante',
      cognome: '',
      nome: '',
      legale_rapp_nascita: '',
      codice_fiscale: '',
      p_iva: '',
      indirizzo: '',
      cap: '',
      comune: '',
      provincia: 'RM',
      telefono: '',
      email: '',
    },

    ubicazione: {
      indirizzo: '',
      civico: '',
      scala: '',
      piano: '',
      interno: '',
      cap: '',
      comune: '',
      provincia: 'RM',
      foglio: '',
      particella: '',
      subalterno: '',
      pod: '',
      pdr: '',
    },

    referente_loco: '',
    telefono_loco: '',
    note_accesso: '',

    // Apparecchi coperti dal contratto
    apparecchi: [],

    // Modalità piano & corrispettivo
    modalita_corrispettivo: isFull ? 'tabella' : 'forfait', // 'forfait' | 'tabella'
    voci_servizio: isFull
      ? [
          createEmptyVoceServizio({
            titolo: 'Pulizia e manutenzione ordinaria condizionatori',
            cadenza_label: 'Bimestrale',
            periodo_consigliato: 'Durante l’anno',
            impianti_label: '10 condizionatori',
            modalita_calcolo: 'quantita',
            moltiplicatore: '10',
            prezzo_unitario: '30,00',
            interventi_anno: '5',
            operazioni_testo:
              'Pulizia accurata dei filtri dell’aria\nApplicazione di prodotto igienizzante specifico\nPulizia della scocca esterna dell’unità',
          }),
        ]
      : [],

    // Obblighi normativi Regione Lazio / F-Gas
    normativa: {
      include_rcee_tipo2: false,
      cadenza_rcee_tipo2: 'Quadriennale (12–100 kW) / Biennale (> 100 kW)',
      include_rcee_tipo1: false,
      cadenza_rcee_tipo1: 'Biennale / Quadriennale secondo potenza e combustibile',
      include_fgas: true,
      obbligo_controllo_perdite_5t: false,
      oneri_bollini: 'esclusi',
    },

    // Operazioni incluse (usate in modalità forfait o come aggiunta)
    operazioni_incluse: [
      'pulizia_filtri_split',
      'pulizia_ue',
      'scarico_condensa',
      'parametri_termodinamici',
      'controllo_perdite_fgas',
      'aggiornamento_libretto',
    ],
    operazioni_extra: '',
    esclusioni: DEFAULT_ESCLUSIONI,
    prodotti_pulizia_inclusi: true,

    // Condizioni economiche
    canone_annuo: '',
    regime_iva: isFull ? REGIMI_IVA_CONTRATTO[0] : REGIMI_IVA_CONTRATTO[1],
    cadenza_fatturazione: isFull ? 'Bimestrale' : 'Annuale',
    modalita_pagamento: isFull
      ? MODALITA_PAGAMENTO_CONTRATTO[0]
      : MODALITA_PAGAMENTO_CONTRATTO[1],
    banca_pagamento: DEFAULT_IMPRESA_EXTRA.banca,
    intestatario_iban: DEFAULT_IMPRESA_EXTRA.intestatario_iban,
    iban_pagamento: isFull ? DEFAULT_IMPRESA_EXTRA.iban_default : '',

    // SLA & Tariffe fuori canone
    sla_ore_intervento: '48 ore lavorative dalla chiamata',
    modalita_tariffe_extra: isFull ? 'fasce' : 'unica', // 'unica' | 'fasce'
    diritto_chiamata_extra: '€ 50,00 + IVA',
    tariffa_oraria_extra: '€ 45,00/ora + IVA',
    tariffe_extra: {
      chiamata_lavorativo: '30,00',
      chiamata_prenotturno: '65,00',
      chiamata_festivo: '150,00',
      manodopera_lavorativo: '40,00',
      manodopera_prenotturno: '60,00',
      manodopera_festivo: '80,00',
      fascia_lavorativo: 'dal lunedì al venerdì, dalle ore 07:30 alle ore 17:30',
      fascia_prenotturno: 'dal lunedì al venerdì, dalle ore 17:30 alle ore 21:00',
      fascia_festivo: 'in orario notturno e nei giorni festivi',
    },
    sconto_ricambi_pct: isFull ? '' : '10',
    giorni_spostamento_visita: '2',

    // Clausole legali e articoli opzionali
    clausole: createDefaultClausole(profilo),
    rinnovo_tacito: true,
    giorni_disdetta: '30',
    foro_competente: isFull ? 'Roma' : 'Tivoli (RM)',
    include_clausola_1341: true,
    duplice_copia: isFull,
    note_particolari: '',

    created_at: now,
    updated_at: now,
  };
}

/** Normalizza contratti salvati in versioni precedenti garantendo tutti i nuovi campi. */
export function normalizeContratto(raw) {
  const profilo = raw?.profilo === 'completo' ? 'completo' : 'standard';
  const base = createEmptyContratto(raw?.contratto_number || '1', profilo);
  if (!raw || typeof raw !== 'object') return base;

  return {
    ...base,
    ...raw,
    profilo,
    include_copertina:
      typeof raw.include_copertina === 'boolean' ? raw.include_copertina : false,
    impresa_extra: {
      ...base.impresa_extra,
      ...(raw.impresa_extra || {}),
    },
    committente: {
      ...base.committente,
      ...(raw.committente || {}),
    },
    ubicazione: {
      ...base.ubicazione,
      ...(raw.ubicazione || {}),
    },
    normativa: {
      ...base.normativa,
      ...(raw.normativa || {}),
    },
    tariffe_extra: {
      ...base.tariffe_extra,
      ...(raw.tariffe_extra || {}),
    },
    clausole: {
      ...createDefaultClausole(profilo),
      ...(raw.clausole || {}),
    },
    apparecchi: Array.isArray(raw.apparecchi) ? raw.apparecchi : [],
    voci_servizio: Array.isArray(raw.voci_servizio) ? raw.voci_servizio : [],
    operazioni_incluse: Array.isArray(raw.operazioni_incluse)
      ? raw.operazioni_incluse
      : base.operazioni_incluse,
  };
}

/** Applica il profilo scelto senza perdere anagrafica, apparecchi o note già compilate. */
export function applyProfiloContratto(contratto, nextProfilo) {
  const current = normalizeContratto(contratto);
  const isFull = nextProfilo === 'completo';
  const next = {
    ...current,
    profilo: nextProfilo,
    include_copertina: isFull,
    clausole: createDefaultClausole(nextProfilo),
    modalita_tariffe_extra: isFull ? 'fasce' : 'unica',
    modalita_corrispettivo:
      isFull && current.voci_servizio.length > 0
        ? 'tabella'
        : isFull
          ? 'tabella'
          : 'forfait',
    duplice_copia: isFull,
  };

  if (isFull && (!current.iban_pagamento || !current.iban_pagamento.trim())) {
    next.iban_pagamento = DEFAULT_IMPRESA_EXTRA.iban_default;
    next.banca_pagamento = current.banca_pagamento || DEFAULT_IMPRESA_EXTRA.banca;
    next.intestatario_iban =
      current.intestatario_iban || DEFAULT_IMPRESA_EXTRA.intestatario_iban;
  }

  if (isFull && next.voci_servizio.length === 0) {
    next.voci_servizio = [
      createEmptyVoceServizio({
        titolo: 'Pulizia e manutenzione ordinaria impianti',
        cadenza_label: 'Annuale',
        impianti_label:
          current.apparecchi.length > 0
            ? `${current.apparecchi.length} apparecchi`
            : 'A corpo',
        modalita_calcolo: current.apparecchi.length > 0 ? 'quantita' : 'a_corpo',
        moltiplicatore: current.apparecchi.length > 0 ? String(current.apparecchi.length) : '1',
        prezzo_unitario: current.canone_annuo || '',
        interventi_anno: '1',
      }),
    ];
  }

  return next;
}

/** Genera un Contratto di Manutenzione Programmata precompilato da un Libretto Impianto. */
export function createContrattoFromLibretto(libretto, nextNumber = '1') {
  const base = createEmptyContratto(nextNumber, 'standard');
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const srv = libretto?.servizi || {};
  const macchine = Array.isArray(libretto?.macchine_frigo) ? libretto.macchine_frigo : [];
  const interne = Array.isArray(libretto?.unita_interne) ? libretto.unita_interne : [];
  const caldaie = Array.isArray(libretto?.caldaie) ? libretto.caldaie : [];
  const accumuli = Array.isArray(libretto?.accumuli) ? libretto.accumuli : [];

  const totFrigo = macchine.reduce((s, m) => s + parseKw(m.potenza_frigorifera_kw), 0);
  const totRiscPdc = macchine.reduce((s, m) => s + parseKw(m.potenza_termica_kw), 0);
  const hasRcee2 = Math.max(totFrigo, totRiscPdc) > 12;
  const hasCaldaie = caldaie.length > 0;
  const hasAcs = Boolean(srv.produzione_acs) || accumuli.length > 0;

  let hasOver5Tco2 = false;
  const apparecchi = [];

  macchine.forEach((m, idx) => {
    const tco2Str = computeTco2Eq(m.carica_refrigerante_kg, m.fluido_frigorigeno, m.gwp);
    const tco2Num = parseKw(tco2Str);
    if (tco2Num >= 5) hasOver5Tco2 = true;

    const potParts = [
      m.potenza_frigorifera_kw ? `F: ${m.potenza_frigorifera_kw} kW` : '',
      m.potenza_termica_kw ? `C: ${m.potenza_termica_kw} kW` : '',
    ]
      .filter(Boolean)
      .join(' / ');

    const gasInfo = [
      m.fluido_frigorigeno || '',
      m.carica_refrigerante_kg ? `${m.carica_refrigerante_kg} kg` : '',
      tco2Str ? `(${tco2Str} tCO₂eq)` : '',
    ]
      .filter(Boolean)
      .join(' ');

    apparecchi.push(
      createEmptyApparecchioContratto({
        sigla: m.sigla || `GF ${idx + 1}`,
        categoria: m.note || 'Pompa di calore / Unità esterna',
        ubicazione_locale: 'Esterno / Locale tecnico',
        fabbricante: m.fabbricante || '',
        modello: m.modello || '',
        matricola: m.matricola || '',
        potenza_kw: potParts,
        gas_info: gasInfo,
      }),
    );
  });

  interne.forEach((u, idx) => {
    const potParts = [
      u.potenza_frigo_kw ? `F: ${u.potenza_frigo_kw} kW` : '',
      u.potenza_termica_kw ? `C: ${u.potenza_termica_kw} kW` : '',
    ]
      .filter(Boolean)
      .join(' / ');

    apparecchi.push(
      createEmptyApparecchioContratto({
        sigla: u.sigla || `UI ${idx + 1}`,
        categoria: u.tipologia || 'Unità interna / Split',
        ubicazione_locale: u.locale || 'Interno',
        fabbricante: u.fabbricante || '',
        modello: u.modello || '',
        matricola: u.matricola || '',
        potenza_kw: potParts,
        gas_info: '',
      }),
    );
  });

  caldaie.forEach((c, idx) => {
    apparecchi.push(
      createEmptyApparecchioContratto({
        sigla: c.sigla || `GT ${idx + 1}`,
        categoria: `Caldaia (${c.combustibile || 'Gas'})`,
        ubicazione_locale: 'Centrale / Cucina',
        fabbricante: c.fabbricante || '',
        modello: c.modello || '',
        matricola: c.matricola || '',
        potenza_kw: c.potenza_termica_utile_kw ? `${c.potenza_termica_utile_kw} kW` : '',
        gas_info: '',
      }),
    );
  });

  accumuli.forEach((ac, idx) => {
    apparecchi.push(
      createEmptyApparecchioContratto({
        sigla: ac.sigla || `AC ${idx + 1}`,
        categoria: `Accumulo ${ac.utilizzo || 'ACS'}`,
        ubicazione_locale: 'Locale tecnico',
        fabbricante: ac.fabbricante || '',
        modello: ac.modello || '',
        matricola: ac.matricola || '',
        potenza_kw: ac.capacita_litri ? `${ac.capacita_litri} L` : '',
        gas_info: '',
      }),
    );
  });

  const ops = [];
  if (macchine.length > 0 || interne.length > 0) {
    ops.push(
      'pulizia_filtri_split',
      'pulizia_ue',
      'scarico_condensa',
      'parametri_termodinamici',
      'controllo_perdite_fgas',
    );
  }
  if (hasCaldaie) ops.push('manutenzione_caldaia');
  if (hasAcs) ops.push('controllo_acs_accumulo');
  ops.push('aggiornamento_libretto');
  if (hasRcee2 || hasCaldaie) ops.push('redazione_rcee');

  const respNameFallback =
    !resp.ragione_sociale && !resp.cognome && !resp.nome
      ? libretto?.committente_nome || ''
      : '';

  const startDate = libretto?.date || todayIso();

  return {
    ...base,
    date: todayIso(),
    source_libretto_id: libretto?.id || '',
    source_libretto_number: libretto?.libretto_number || '',
    codice_catasto: libretto?.codice_catasto || '',
    tipologia_contratto: hasRcee2 || hasCaldaie ? 'ordinaria_rcee' : 'ordinaria',
    data_inizio: startDate,
    data_scadenza: addYearsMinusOneDayIso(startDate, 1),
    prossimo_controllo: addYearsIso(startDate, 1),
    committente: {
      ...base.committente,
      qualifica: resp.qualifica || 'proprietario',
      ragione_sociale: resp.ragione_sociale || respNameFallback,
      cognome: resp.cognome || '',
      nome: resp.nome || '',
      codice_fiscale: resp.codice_fiscale || '',
      p_iva: resp.p_iva || '',
      indirizzo: resp.indirizzo || '',
      cap: resp.cap || '',
      comune: resp.comune || '',
      provincia: resp.provincia || 'RM',
      telefono: resp.telefono || '',
      email: resp.email || '',
    },
    ubicazione: {
      ...base.ubicazione,
      indirizzo: ub.indirizzo || '',
      civico: ub.civico || '',
      scala: ub.scala || '',
      piano: ub.piano || '',
      interno: ub.interno || '',
      cap: ub.cap || '',
      comune: ub.comune || '',
      provincia: ub.provincia || 'RM',
      foglio: ub.foglio || '',
      particella: ub.particella || '',
      subalterno: ub.subalterno || '',
      pod: ub.pod || '',
      pdr: ub.pdr || '',
    },
    apparecchi,
    normativa: {
      ...base.normativa,
      include_rcee_tipo2: hasRcee2,
      include_rcee_tipo1: hasCaldaie,
      include_fgas: macchine.length > 0,
      obbligo_controllo_perdite_5t: hasOver5Tco2,
    },
    operazioni_incluse: ops,
  };
}

/* ---------------- Archivio Supabase + fallback localStorage ---------------- */
let lastContrattoSyncError = '';

export function getLastContrattoSyncError() {
  return lastContrattoSyncError;
}

function readLocalContratti() {
  try {
    const raw = window.localStorage.getItem(CONTRATTI_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeContratto) : [];
  } catch {
    return [];
  }
}

function writeLocalContratti(list) {
  try {
    window.localStorage.setItem(CONTRATTI_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function computeNextContrattoNumber(list = []) {
  let max = 0;
  list.forEach((item) => {
    const match = String(item?.contratto_number || '').trim().match(/^(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  });
  return String(max + 1);
}

export async function getSavedContratti() {
  const localList = readLocalContratti();
  const localOnly = localList.filter((item) => item?._localOnly);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('contratti_manutenzione')
        .select('data, created_at, updated_at')
        .order('updated_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const remoteList = data
          .filter((row) => row && row.data)
          .map((row) =>
            normalizeContratto({
              ...row.data,
              _localOnly: false,
              created_at: row.created_at || row.data.created_at,
              updated_at: row.updated_at || row.data.updated_at,
            }),
          );

        const remoteIds = new Set(remoteList.map((item) => item.id));
        const merged = [
          ...localOnly.filter((item) => !remoteIds.has(item.id)),
          ...remoteList,
        ].sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));

        writeLocalContratti(merged);
        return merged;
      }

      if (error) {
        lastContrattoSyncError = error.message || 'Errore lettura Supabase';
      }
    } catch (err) {
      lastContrattoSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return localList;
}

export async function saveContrattoToArchive(contratto) {
  const now = new Date().toISOString();
  lastContrattoSyncError = '';

  const entry = normalizeContratto({
    ...contratto,
    id: contratto.id || makeId('cnt'),
    created_at: contratto.created_at || now,
    updated_at: now,
  });

  const annualFee = computeContrattoAnnualFee(entry);
  let cloudOk = false;

  if (supabase) {
    try {
      const loc = [entry.ubicazione?.indirizzo, entry.ubicazione?.comune]
        .filter(Boolean)
        .join(', ');
      const clientName =
        entry.committente?.ragione_sociale ||
        [entry.committente?.cognome, entry.committente?.nome].filter(Boolean).join(' ') ||
        '';
      const { _localOnly, ...cleanEntry } = entry;

      const { error } = await supabase.from('contratti_manutenzione').upsert(
        {
          id: cleanEntry.id,
          contratto_number: String(cleanEntry.contratto_number || '').trim(),
          contract_date: String(cleanEntry.date || ''),
          client_name: clientName.trim(),
          location: loc,
          annual_fee: annualFee,
          data: cleanEntry,
          created_at: cleanEntry.created_at,
          updated_at: cleanEntry.updated_at,
        },
        { onConflict: 'id' },
      );

      if (error) {
        lastContrattoSyncError = error.message || 'Salvataggio locale (tabella cloud non attiva)';
      } else {
        cloudOk = true;
      }
    } catch (err) {
      lastContrattoSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  const localEntry = { ...entry, _localOnly: !cloudOk };
  const currentLocal = readLocalContratti();
  const idx = currentLocal.findIndex((item) => item.id === localEntry.id);
  if (idx >= 0) currentLocal[idx] = localEntry;
  else currentLocal.unshift(localEntry);

  const sortedLocal = [...currentLocal].sort((a, b) =>
    String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
  );
  writeLocalContratti(sortedLocal);

  if (cloudOk) {
    return await getSavedContratti();
  }
  return sortedLocal;
}

export async function deleteContrattoFromArchive(contrattoId) {
  lastContrattoSyncError = '';
  const nextLocal = readLocalContratti().filter((item) => item.id !== contrattoId);
  writeLocalContratti(nextLocal);

  if (supabase) {
    try {
      const { error } = await supabase
        .from('contratti_manutenzione')
        .delete()
        .eq('id', contrattoId);
      if (!error) return await getSavedContratti();
      lastContrattoSyncError = error.message || 'Errore eliminazione Supabase';
    } catch (err) {
      lastContrattoSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return nextLocal;
}