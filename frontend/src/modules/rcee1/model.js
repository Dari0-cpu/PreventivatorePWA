// RCEE Tipo 1 (gruppi termici / caldaie): dati e regole del modulo. Campi e stampa stanno in
// schema.js e print.jsx; l'archivio è il repository condiviso (core/data), non c'è più
// codice di salvataggio qui.
import { parseMeasure } from '../../core/measure';
import { QUALIFICHE_RESPONSABILE } from '../../libretto/librettoModel';
import { makeId } from '../../quote/quoteModel';

export const RCEE1_TABLE = 'rcee_tipo1';

export { QUALIFICHE_RESPONSABILE };

export const TIPI_CONTROLLO_T1 = [
  { value: 'prima_messa_in_esercizio', label: '1ª messa in esercizio / sostituzione' },
  { value: 'periodico', label: 'Controllo periodico' },
  { value: 'straordinario', label: 'Straordinario' },
];

export const COMBUSTIBILI_T1 = ['Gas naturale (Metano)', 'GPL', 'Gasolio', 'Biomassa / Pellet', 'Altro'];

export const TIPOLOGIE_GENERATORE_T1 = [
  'A condensazione',
  'Camera stagna (Tipo C)',
  'Camera aperta (Tipo B)',
  'Generatore aria calda',
  'Altro',
];

export const TRATTAMENTI_ACQUA_T1 = [
  'Non richiesto',
  'Assente',
  'Filtrazione',
  'Addolcimento',
  'Condizionamento chimico',
  'Dosatore polifosfati',
];

export const CONTROLLI_T1_SEZ_B = [
  { key: 'dico_presente', label: 'Dichiarazione di Conformità (D.M. 37/08) presente' },
  { key: 'libretto_presente', label: 'Libretto di impianto presente' },
  { key: 'libretto_compilato', label: 'Libretto di impianto compilato in tutte le sue parti' },
  { key: 'libretti_uso_presenti', label: 'Libretti di uso e manutenzione apparecchi presenti' },
  {
    key: 'istruzioni_manutenzione',
    label: 'Dichiarazione frequenze ed elenco operazioni di manutenzione presente',
  },
];

export const CONTROLLI_T1_SEZ_D = [
  {
    key: 'locale_idoneo',
    label: 'Installazione interna in locale idoneo / esterna con generatori idonei',
  },
  {
    key: 'aperture_ventilazione_adeguate',
    label: 'Adeguate dimensioni aperture di ventilazione / aerazione',
  },
  {
    key: 'aperture_libere',
    label: 'Aperture di ventilazione / aerazione libere da ostruzioni',
  },
  {
    key: 'canale_fumo_idoneo',
    label: 'Canale da fumo o condotti di scarico idonei (esame visivo)',
  },
  {
    key: 'regolazione_ambiente_ok',
    label: 'Sistema di regolazione temperatura ambiente funzionante',
  },
  {
    key: 'assenza_perdite_liquido',
    label: 'Assenza di perdite di combustibile liquido (se presente)',
  },
  {
    key: 'tenuta_impianto_gas',
    label: 'Idonea tenuta dell’impianto interno gas e raccordi con il generatore',
  },
  {
    key: 'dispositivi_comando_ok',
    label: 'Dispositivi di comando e regolazione funzionanti correttamente',
  },
  {
    key: 'dispositivi_sicurezza_ok',
    label: 'Dispositivi di sicurezza non manomessi e/o cortocircuitati',
  },
  {
    key: 'valvola_sicurezza_libera',
    label: 'Valvola di sicurezza alla sovrapressione a scarico libero',
  },
  {
    key: 'scambiatore_pulito',
    label: 'Controllato e pulito lo scambiatore lato fumi e bruciatore',
  },
  {
    key: 'assenza_riflusso_fumi',
    label: 'Assenza di riflusso dei prodotti della combustione',
  },
  {
    key: 'scarico_condensa_ok',
    label: 'Scarico condensa e sifone puliti ed efficienti (caldaie a condensazione)',
  },
];

export const CHECKLIST_T1_SEZ_F = [
  {
    key: 'valvole_termostatiche',
    label: 'Adozione di valvole termostatiche sui corpi scaldanti',
  },
  {
    key: 'isolamento_rete',
    label: 'Isolamento della rete di distribuzione nei locali non riscaldati',
  },
  {
    key: 'trattamento_acqua',
    label: 'Introduzione di un sistema di trattamento dell’acqua sanitaria e per riscaldamento, ove assente',
  },
  {
    key: 'regolazione_programmabile',
    label: 'Sostituzione di un sistema di regolazione on/off con sistema programmabile su più livelli di temperatura',
  },
  {
    key: 'sostituzione_generatore',
    label: 'Sostituzione del generatore con caldaia a condensazione o pompa di calore ad alta efficienza',
  },
];

/** Misure e verifiche da rilevare sul posto: vuote = spazio da compilare a penna in stampa. */
const MISURE_GRUPPO_TERMICO = {
  temp_fumi_c: '',
  temp_aria_comb_c: '',
  o2_pct: '',
  co2_pct: '',
  bacharach_1: '',
  bacharach_2: '',
  bacharach_3: '',
  co_ppm: '',
  portata_combustibile: '',
  tiraggio_pa: '',
  rendimento_misurato_pct: '',
  rendimento_minimo_pct: '',
  rispetto_bacharach: '', // '' | 'si' | 'no' | 'nc'
  co_conforme: '', // '' | 'si' | 'no'
  rendimento_conforme: '', // '' | 'si' | 'no'
};

export function createEmptyRcee1GruppoTermico(index = 1, overrides = {}) {
  return {
    id: makeId('rcee1_gt'),
    sigla: `GT ${index}`,
    data_installazione: '',
    fabbricante: '',
    modello: '',
    matricola: '',
    anno_fabbricazione: '',
    tipologia_generatore: 'A condensazione',
    combustibile: 'Gas naturale (Metano)',
    fluido_termovettore: 'Acqua calda',
    evacuazione_fumi: 'Forzata', // 'Forzata' | 'Naturale'
    potenza_termica_utile_kw: '',
    potenza_focolare_kw: '',
    ...MISURE_GRUPPO_TERMICO,
    ...overrides,
  };
}

/**
 * RCEE Tipo 1 nuovo. Non ha id né numero: li assegna il primo salvataggio
 * (repository + numerazione), così un rapporto aperto e mai salvato non consuma numeri.
 */
export function createEmptyRcee1() {
  return {
    rcee_number: '',
    source_libretto_id: '',
    source_libretto_number: '',
    codice_catasto: '',
    data_controllo: '', // Vuoto di default -> ____ / ____ / ________
    ora_arrivo: '',
    ora_partenza: '',
    tipo_controllo: 'periodico', // 'prima_messa_in_esercizio' | 'periodico' | 'straordinario'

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
      pdr: '',
      pod: '',
    },

    potenza_termica_tot_kw: '',

    responsabile: {
      qualifica: 'proprietario',
      cognome: '',
      nome: '',
      codice_fiscale: '',
      ragione_sociale: '',
      p_iva: '',
      indirizzo: '',
      comune: '',
      provincia: 'RM',
      cap: '',
      telefono: '',
      email: '',
    },

    // Sezione B: Documentazione ('' | 'si' | 'no' | 'nc')
    doc_check: {
      dico_presente: '',
      libretto_presente: '',
      libretto_compilato: '',
      libretti_uso_presenti: '',
      istruzioni_manutenzione: '',
    },

    // Sezione C: Trattamento acqua
    trattamento_acqua: {
      durezza_f: '',
      trattamento_risc: '',
      trattamento_acs: '',
      note_acqua: '',
    },

    // Sezione D: Controllo impianto (vuoti = caselle da barrare a penna)
    controlli_impianto: Object.fromEntries(CONTROLLI_T1_SEZ_D.map((c) => [c.key, ''])),

    // Sezione E: Gruppi Termici
    gruppi_termici: [createEmptyRcee1GruppoTermico(1)],

    // Sezione F: Check-list, esito, strumento e Bollino Lazio
    checklist: {
      valvole_termostatiche: false,
      isolamento_rete: false,
      trattamento_acqua: false,
      regolazione_programmabile: false,
      sostituzione_generatore: false,
    },
    osservazioni: '',
    raccomandazioni: '',
    prescrizioni: '',
    impianto_puo_funzionare: '', // '' | 'si' | 'no'
    data_prossimo_controllo: '',
    tecnico_nome: 'Mario Pimpini',

    // Dati extra (sezione espandibile)
    strumento_analizzatore: '',
    scadenza_taratura: '',
    codice_bollino: '',
    importo_bollino: '',
    trasmesso_catasto: false,
  };
}

/** Genera un RCEE Tipo 1 precompilato dal Libretto Impianto (importa Caldaie da Sez. 4.1). */
export function createRcee1FromLibretto(libretto) {
  const base = createEmptyRcee1();
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const caldaie = Array.isArray(libretto?.caldaie) ? libretto.caldaie : [];

  const totKw = caldaie.reduce((s, c) => s + parseMeasure(c.potenza_termica_utile_kw), 0);

  const gruppiTermici =
    caldaie.length > 0
      ? caldaie.map((c, idx) =>
          createEmptyRcee1GruppoTermico(idx + 1, {
            sigla: c.sigla || `GT ${idx + 1}`,
            data_installazione: c.data_installazione || '',
            fabbricante: c.fabbricante || '',
            modello: c.modello || '',
            matricola: c.matricola || '',
            anno_fabbricazione: c.anno_fabbricazione || '',
            combustibile: c.combustibile || 'Gas naturale (Metano)',
            fluido_termovettore: c.fluido_termovettore || 'Acqua calda',
            potenza_termica_utile_kw: c.potenza_termica_utile_kw || '',
          }),
        )
      : [createEmptyRcee1GruppoTermico(1)];

  const respNameFallback =
    !resp.ragione_sociale && !resp.cognome && !resp.nome ? libretto?.committente_nome || '' : '';

  return {
    ...base,
    source_libretto_id: libretto?.id || '',
    source_libretto_number: libretto?.libretto_number || '',
    codice_catasto: libretto?.codice_catasto || '',
    tipo_controllo:
      libretto?.tipologia_intervento === 'nuova_installazione' ||
      libretto?.tipologia_intervento === 'sostituzione_generatore'
        ? 'prima_messa_in_esercizio'
        : 'periodico',
    ubicazione: {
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
      pdr: ub.pdr || '',
      pod: ub.pod || '',
    },
    potenza_termica_tot_kw: totKw > 0 ? String(Math.round(totKw * 100) / 100) : '',
    responsabile: {
      qualifica: resp.qualifica || 'proprietario',
      cognome: resp.cognome || '',
      nome: resp.nome || '',
      codice_fiscale: resp.codice_fiscale || '',
      ragione_sociale: resp.ragione_sociale || respNameFallback,
      p_iva: resp.p_iva || '',
      indirizzo: resp.indirizzo || '',
      comune: resp.comune || '',
      provincia: resp.provincia || 'RM',
      cap: resp.cap || '',
      telefono: resp.telefono || '',
      email: resp.email || '',
    },
    doc_check: {
      ...base.doc_check,
      libretto_presente: 'si',
    },
    trattamento_acqua: {
      ...base.trattamento_acqua,
      note_acqua: libretto?.sottosistemi?.trattamento_acqua || '',
    },
    gruppi_termici: gruppiTermici,
  };
}

/** Svuota tutte le misure di combustione e i controlli sul campo per stampare un modulo a penna. */
export function clearRcee1FieldMeasurements(rcee1) {
  return {
    ...rcee1,
    data_controllo: '',
    ora_arrivo: '',
    ora_partenza: '',
    controlli_impianto: Object.fromEntries(CONTROLLI_T1_SEZ_D.map((c) => [c.key, ''])),
    impianto_puo_funzionare: '',
    gruppi_termici: (rcee1.gruppi_termici || []).map((g) => ({ ...g, ...MISURE_GRUPPO_TERMICO })),
  };
}

/** Nome del responsabile: la ragione sociale, altrimenti "Cognome Nome". */
export function rcee1ResponsabileName(rcee1) {
  const r = rcee1?.responsabile || {};
  return String(r.ragione_sociale || '').trim() || [r.cognome, r.nome].filter(Boolean).join(' ').trim();
}

/** Indirizzo dell'impianto in una riga ("Via Roma 1, Tivoli"). */
export function rcee1LocationString(rcee1) {
  const u = rcee1?.ubicazione || {};
  return [u.indirizzo, u.comune].filter(Boolean).join(', ');
}

/** Colonne "denormalizzate" della tabella `rcee_tipo1` (usate dal sync e dalle ricerche del server). */
export function rcee1ToRow(rcee1) {
  const text = (v) => String(v ?? '').trim();
  return {
    rcee_number: text(rcee1.rcee_number),
    codice_catasto: text(rcee1.codice_catasto),
    control_date: text(rcee1.data_controllo),
    client_name: rcee1ResponsabileName(rcee1),
    location: rcee1LocationString(rcee1),
  };
}

/** Testo su cui cerca la ricerca dell'archivio. */
export function rcee1SearchText(r) {
  return [
    r.rcee_number,
    r.codice_catasto,
    r.responsabile?.ragione_sociale,
    r.responsabile?.cognome,
    r.responsabile?.nome,
    r.ubicazione?.indirizzo,
    r.ubicazione?.comune,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/** Un rapporto senza nessun dato inserito dall'utente (non vale la pena di salvarlo come bozza). */
export function isRcee1Blank(r) {
  const resp = r?.responsabile || {};
  const ub = r?.ubicazione || {};
  const gt = Array.isArray(r?.gruppi_termici) ? r.gruppi_termici : [];
  return !(
    resp.ragione_sociale ||
    resp.cognome ||
    resp.nome ||
    ub.indirizzo ||
    ub.comune ||
    r?.codice_catasto ||
    r?.source_libretto_id ||
    gt.some((g) => g.fabbricante || g.modello || g.matricola)
  );
}
