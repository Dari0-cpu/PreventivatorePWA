// Verbali tecnici: dati e regole del modulo. Campi e stampa stanno in schema.js e print.jsx;
// l'archivio è il repository condiviso (core/data), non c'è più codice di salvataggio qui.
import { todayIso } from '../../lib/format';
import { parseMeasure } from '../../core/measure';
import { loadSavedRtDefaults } from '../../dico/dicoModel';

export const VERBALI_TABLE = 'verbali_tecnici';

export const TIPI_VERBALE = [
  {
    id: 'prova_gas',
    label: 'Prova di Tenuta Gas',
    short: 'Tenuta Gas',
    norma: 'UNI 7129:2015 / UNI 11137:2019',
  },
  {
    id: 'allegato_i40',
    label: 'Allegato I/40 (ARERA 40/14)',
    short: 'Allegato I/40',
    norma: 'Delibera ARERA 40/2014/R/gas',
  },
  {
    id: 'collaudo',
    label: 'Collaudo e Fine Lavori',
    short: 'Collaudo',
    norma: 'Consegna impianto e svincolo saldo',
  },
];

export const FLUIDI_PROVA_GAS = [
  'Aria',
  'Azoto (gas inerte)',
  'Gas di esercizio (Metano — solo UNI 11137)',
  'Gas di esercizio (GPL — solo UNI 11137)',
];

export const PROVE_COLLAUDO_CHECKLIST = [
  { key: 'tenuta_idraulica', label: 'Prova di tenuta idraulica alla pressione di esercizio' },
  { key: 'scarichi_deflusso', label: 'Verifica regolare deflusso scarichi e linea condensa' },
  { key: 'funzionamento_caldo_freddo', label: 'Prova funzionale apparecchi (riscaldamento / raffrescamento / ACS)' },
  { key: 'regolazione_comandi', label: 'Verifica termostati, cronotermostati e telecomandi' },
  { key: 'sicurezza_elettrica', label: 'Verifica protezioni, collegamenti elettrici e valvole di sicurezza' },
  { key: 'integrita_pulizia', label: 'Integrità estetica apparecchi e pulizia area di lavoro' },
];

export const DOCUMENTI_CONSEGNATI_CHECKLIST = [
  { key: 'dico_3708', label: 'Dichiarazione di Conformità (D.M. 37/08) e allegati obbligatori' },
  { key: 'libretto_lazio', label: 'Libretto di Impianto per la Climatizzazione (R.R. Lazio 30/2020)' },
  { key: 'rcee', label: 'Rapporto di Controllo Efficienza Energetica (RCEE Tipo 1 / Tipo 2)' },
  { key: 'manuali_garanzie', label: 'Libretti d’uso e manutenzione e certificati di garanzia costruttori' },
  { key: 'istruzioni_cliente', label: 'Istruzioni operative impartite al Committente / Utente' },
];

/**
 * Verbale nuovo. `id` e `verbale_number` restano vuoti: li assegna il primo salvataggio
 * (repository + numerazione), così un verbale aperto e mai salvato non consuma numeri.
 */
export function createEmptyVerbale(tipo = 'prova_gas') {
  const rt = loadSavedRtDefaults();

  return {
    verbale_number: '',
    tipo, // 'prova_gas' | 'allegato_i40' | 'collaudo'
    date: todayIso(),

    // Anagrafica comune
    committente: {
      nome: '',
      p_iva_cf: '',
      indirizzo: '',
      cap: '',
      comune: '',
      provincia: 'RM',
      telefono: '',
      email: '',
    },
    same_ubicazione: true,
    ubicazione: {
      indirizzo: '',
      civico: '',
      scala: '',
      piano: '',
      interno: '',
      cap: '',
      comune: '',
      provincia: 'RM',
    },

    // Dati impresa / tecnico (precompilati da RT CRI.MA.)
    titolare: rt.titolare || 'Cristina Giacomozzi',
    tecnico_nome: rt.responsabile_tecnico || 'Mario Pimpini',
    cciaa_provincia: rt.cciaa_provincia || 'Roma (RM)',
    cciaa_numero: rt.cciaa_numero || '1752188',

    // Riferimenti incrociati
    rif_preventivo: '',
    rif_dico: '',
    rif_libretto: '',

    // 1. Dati specifici PROVA DI TENUTA GAS
    prova_gas: {
      norma: 'uni_7129', // 'uni_7129' (nuovo) | 'uni_11137' (esistente)
      tipo_gas: 'Gas naturale (Metano)',
      pdr: '',
      volume_impianto_dm3: '',
      fluido_prova: 'Aria',
      metodo_uni11137: 'diretto', // 'diretto' | 'indiretto'
      pressione_prova: '100 mbar',
      durata_stabilizzazione_min: '15',
      durata_prova_min: '15',
      pressione_iniziale: '',
      pressione_finale: '',
      caduta_pressione: '',
      dispersione_dm3h: '',
      strumento_marca_modello: '',
      strumento_matricola: '',
      strumento_taratura: '',
      esito: '', // '' | 'idoneo' | 'idoneo_temporaneo' | 'non_idoneo'
      note: '',
    },

    // 2. Dati specifici ALLEGATO I/40 (Delibera ARERA 40/2014/R/gas)
    i40: {
      venditore_nome: '',
      codice_pratica: '',
      pdr: '',
      tipo_intervento: 'nuovo', // 'nuovo' | 'modificato' | 'trasformato'
      portata_termica_kw: '',
      opzione_esecuzione: 'A', // 'A' (eseguito in proprio) | 'B' (da terzi / preesistente)
      norme_seguite: 'UNI 7129:2015',
      attesa_gas_prove_finali: true,
      dico_gia_emessa: false,
      dico_data: '',
      allegati: {
        progetto: false,
        relazione_materiali: true,
        schema_impianto: true,
        visura_camerale: true,
        dico_precedenti: false,
        dichiarazione_rispondenza: false,
      },
      note: '',
    },

    // 3. Dati specifici COLLAUDO E FINE LAVORI
    collaudo: {
      oggetto_lavori: '',
      direzione_lavori: '',
      data_inizio_lavori: '',
      data_fine_lavori: todayIso(),
      prove: {
        tenuta_idraulica: '',
        scarichi_deflusso: '',
        funzionamento_caldo_freddo: '',
        regolazione_comandi: '',
        sicurezza_elettrica: '',
        integrita_pulizia: '',
      },
      documenti: {
        dico_3708: true,
        libretto_lazio: false,
        rcee: false,
        manuali_garanzie: true,
        istruzioni_cliente: true,
      },
      accettazione: '', // '' | 'senza_riserve' | 'con_riserve'
      riserve_note: '',
      svincolo_saldo: true,
      importo_saldo: '',
      note_finali: '',
    },
  };
}

/** Restituisce l'indirizzo formattato del sito oggetto del verbale. */
export function getVerbaleLocationString(verbale) {
  if (verbale?.same_ubicazione) {
    const c = verbale?.committente || {};
    return [c.indirizzo, c.cap, c.comune, c.provincia ? `(${c.provincia})` : '']
      .filter(Boolean)
      .join(' ');
  }
  const u = verbale?.ubicazione || {};
  const civ = u.civico ? (/^(s\.?n\.?c|n°)/i.test(u.civico) ? u.civico : `n° ${u.civico}`) : '';
  return [u.indirizzo, civ, u.cap, u.comune, u.provincia ? `(${u.provincia})` : '']
    .filter(Boolean)
    .join(' ');
}

/** Applica i dati anagrafici/impianto di un Libretto sul verbale corrente. */
export function patchVerbaleFromLibretto(verbale, libretto) {
  if (!libretto) return verbale;
  const ub = libretto.ubicazione || {};
  const resp = libretto.responsabile || {};
  const caldaie = Array.isArray(libretto.caldaie) ? libretto.caldaie : [];
  const fullResp = [resp.cognome, resp.nome].filter(Boolean).join(' ');
  const clientName = libretto.committente_nome || resp.ragione_sociale || fullResp || '';

  const totCaldaieKw = caldaie.reduce((sum, c) => sum + parseMeasure(c.potenza_termica_utile_kw), 0);

  return {
    ...verbale,
    rif_libretto: libretto.libretto_number || verbale.rif_libretto,
    committente: {
      nome: clientName,
      p_iva_cf: resp.p_iva || resp.codice_fiscale || '',
      indirizzo: resp.indirizzo || [ub.indirizzo, ub.civico].filter(Boolean).join(' '),
      cap: resp.cap || ub.cap || '',
      comune: resp.comune || ub.comune || '',
      provincia: resp.provincia || ub.provincia || 'RM',
      telefono: resp.telefono || '',
      email: resp.email || '',
    },
    same_ubicazione: false,
    ubicazione: {
      indirizzo: ub.indirizzo || '',
      civico: ub.civico || '',
      scala: ub.scala || '',
      piano: ub.piano || '',
      interno: ub.interno || '',
      cap: ub.cap || '',
      comune: ub.comune || '',
      provincia: ub.provincia || 'RM',
    },
    prova_gas: {
      ...verbale.prova_gas,
      pdr: ub.pdr || verbale.prova_gas?.pdr || '',
    },
    i40: {
      ...verbale.i40,
      pdr: ub.pdr || verbale.i40?.pdr || '',
      portata_termica_kw: totCaldaieKw > 0 ? String(totCaldaieKw) : verbale.i40?.portata_termica_kw || '',
    },
    collaudo: {
      ...verbale.collaudo,
      documenti: {
        ...(verbale.collaudo?.documenti || {}),
        libretto_lazio: true,
      },
    },
  };
}

/** Applica i dati di una Di.Co. sul verbale corrente. */
export function patchVerbaleFromDico(verbale, dico) {
  if (!dico) return verbale;
  const loc = dico.location || {};
  const cli = dico.client || {};
  const rel = dico.relazione_schematica || {};

  return {
    ...verbale,
    rif_dico: dico.dico_number || verbale.rif_dico,
    committente: {
      nome: cli.name || '',
      p_iva_cf: cli.tax_id || '',
      indirizzo: cli.address || '',
      cap: cli.cap || '',
      comune: cli.city || '',
      provincia: cli.province || 'RM',
      telefono: cli.phone || '',
      email: cli.email || '',
    },
    same_ubicazione: false,
    ubicazione: {
      indirizzo: loc.address || '',
      civico: loc.civico || '',
      scala: loc.scala || '',
      piano: loc.piano || '',
      interno: loc.interno || '',
      cap: loc.cap || '',
      comune: loc.city || '',
      provincia: loc.province || 'RM',
    },
    prova_gas: {
      ...verbale.prova_gas,
      pdr: rel.pdr || verbale.prova_gas?.pdr || '',
    },
    i40: {
      ...verbale.i40,
      pdr: rel.pdr || verbale.i40?.pdr || '',
      portata_termica_kw: rel.potenza_kw || verbale.i40?.portata_termica_kw || '',
      norme_seguite: (dico.norms || '').replace(/\n+/g, '; ') || verbale.i40?.norme_seguite,
      dico_gia_emessa: true,
      dico_data: dico.date || '',
    },
    collaudo: {
      ...verbale.collaudo,
      oggetto_lavori: dico.impianto_descrizione || verbale.collaudo?.oggetto_lavori || '',
      documenti: {
        ...(verbale.collaudo?.documenti || {}),
        dico_3708: true,
      },
    },
  };
}

/** Colonne "denormalizzate" della tabella `verbali_tecnici` (usate dal sync e dalle ricerche del server). */
export function verbaleToRow(verbale) {
  const text = (v) => String(v ?? '').trim();
  return {
    verbale_number: text(verbale.verbale_number),
    verbale_type: text(verbale.tipo || 'prova_gas'),
    verbale_date: text(verbale.date),
    client_name: text(verbale.committente?.nome),
    location: getVerbaleLocationString(verbale),
  };
}

/** Testo su cui cerca la ricerca dell'archivio. */
export function verbaleSearchText(v) {
  return [
    v.verbale_number,
    v.tipo,
    v.committente?.nome,
    v.ubicazione?.indirizzo,
    v.ubicazione?.comune,
    v.i40?.pdr,
    v.prova_gas?.pdr,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/** Un verbale senza nessun dato inserito dall'utente (non vale la pena di salvarlo come bozza). */
export function isVerbaleBlank(v) {
  return !(v?.committente?.nome || v?.prova_gas?.pdr || v?.i40?.pdr || v?.collaudo?.oggetto_lavori);
}
