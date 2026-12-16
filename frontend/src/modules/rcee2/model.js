// RCEE Tipo 2 (gruppi frigo / pompe di calore): dati e regole del modulo. Campi e stampa
// stanno in schema.js e print.jsx; l'archivio è il repository condiviso (core/data).
import { parseMeasure } from '../../core/measure';
import { QUALIFICHE_RESPONSABILE } from '../../libretto/librettoModel';
import { makeId } from '../../quote/quoteModel';
import { isRceeBlank } from '../rceeShared/model';

export const RCEE2_TABLE = 'rcee_tipo2';

export { QUALIFICHE_RESPONSABILE };

export const TIPI_CONTROLLO_T2 = [
  { value: 'prima_messa_in_esercizio', label: 'Prima messa in esercizio' },
  { value: 'periodico', label: 'Controllo periodico' },
  { value: 'straordinario', label: 'Straordinario / Sostituzione' },
];

export const MODALITA_PROVA_T2 = [
  { value: 'raffrescamento', label: 'Raffrescamento' },
  { value: 'riscaldamento', label: 'Riscaldamento' },
];

export const CONTROLLI_T2_SEZ_B = [
  { key: 'libretto_presente', label: 'Libretto di impianto presente' },
  { key: 'libretto_compilato', label: 'Libretto compilato in tutte le sue parti' },
  { key: 'dico_presente', label: 'Dichiarazione di Conformità (D.M. 37/08) presente' },
  { key: 'libretti_uso_presenti', label: 'Libretti di uso e manutenzione apparecchi presenti' },
];

export const CONTROLLI_T2_SEZ_D = [
  { key: 'locale_idoneo', label: 'Locale / luogo di installazione idoneo' },
  { key: 'aperture_ventilazione_adeguate', label: 'Dimensioni aperture di ventilazione adeguate' },
  { key: 'aperture_libere', label: 'Aperture di ventilazione libere da ostruzioni' },
  { key: 'linee_elettriche_idonee', label: 'Linee elettriche e protezioni idonee' },
  { key: 'coibentazioni_integre', label: 'Coibentazione tubazioni / canali integra' },
  { key: 'scarico_condensa_ok', label: 'Scarico condensa efficiente' },
  { key: 'regolazione_funzionante', label: 'Sistemi di regolazione e controllo funzionanti' },
  { key: 'assenza_perdite_fgas', label: 'Assenza di perdite di gas refrigerante (F-Gas)' },
  { key: 'filtri_scambiatori_puliti', label: 'Filtri e batterie scambiatori puliti' },
  {
    key: 'leak_detector_diretto',
    label: 'Apparecchiatura automatica rilevazione diretta fughe (leak detector)',
  },
  {
    key: 'leak_detector_indiretto',
    label: 'Apparecchiatura automatica rilevazione indiretta fughe (parametri termodinamici)',
  },
];

export const CHECKLIST_T2_SEZ_F = [
  {
    key: 'isolamento_canali',
    label: 'Isolamento dei canali di distribuzione aria fredda/calda nei locali non climatizzati',
  },
  {
    key: 'isolamento_tubazioni',
    label: 'Isolamento della rete di distribuzione acqua refrigerata/calda nei locali non climatizzati',
  },
  {
    key: 'regolazione_programmabile',
    label: 'Sostituzione sistemi di regolazione on/off con sistemi programmabili su più livelli',
  },
  {
    key: 'sostituzione_on_off',
    label: 'Sostituzione generatori a regolazione on/off con altri a più gradini o modulanti (Inverter)',
  },
];

/** Misure e verifiche da rilevare sul posto: vuote = spazio da compilare a penna in stampa. */
const MISURE_GRUPPO_FRIGO = {
  modalita_prova: '',
  circuito_controllato: '',
  assenza_perdite_gas: '',
  filtri_puliti: '',
  leak_detector: '',
  scambiatori_puliti: '',
  t_surriscaldamento: '',
  t_sottoraffreddamento: '',
  t_condensazione: '',
  t_evaporazione: '',
  t_ing_esterno: '',
  t_usc_esterno: '',
  t_ing_utenze: '',
  t_usc_utenze: '',
  potenza_assorbita_misurata_kw: '',
  corrente_misurata_a: '',
};

export function createEmptyRcee2GruppoFrigo(index = 1, overrides = {}) {
  return {
    id: makeId('rcee_gf'),
    sigla: `GF ${index}`,
    fabbricante: '',
    modello: '',
    matricola: '',
    anno_fabbricazione: '',
    tipologia_ciclo: 'Compressione di vapore a motore elettrico',
    fluido_frigorigeno: '',
    carica_refrigerante_kg: '',
    potenza_frigorifera_kw: '',
    potenza_termica_kw: '',
    potenza_assorbita_frigo_kw: '',
    potenza_assorbita_risc_kw: '',
    num_circuiti: '1',

    ...MISURE_GRUPPO_FRIGO,
    ...overrides,
  };
}

/** RCEE Tipo 2 nuovo, senza id né numero: li assegna il primo salvataggio. */
export function createEmptyRcee2() {
  return {
    rcee_number: '',
    source_libretto_id: '',
    source_libretto_number: '',
    codice_catasto: '',
    data_controllo: '', // Vuoto di default -> ____ / ____ / ________ per compilazione sul posto
    ora_arrivo: '',
    ora_partenza: '',
    tipo_controllo: 'prima_messa_in_esercizio', // 'prima_messa_in_esercizio' | 'periodico' | 'straordinario'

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

    potenza_frigo_tot_kw: '',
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
      libretto_presente: '',
      libretto_compilato: '',
      dico_presente: '',
      libretti_uso_presenti: '',
    },

    // Sezione C: Trattamento acqua
    trattamento_acqua: {
      durezza_f: '',
      trattamento_risc: '',
      trattamento_acs: '',
      trattamento_raffr: '',
      note_acqua: '',
    },

    // Sezione D: Controlli impianto (tutti '' di default -> caselle vuote per la penna)
    controlli_impianto: {
      locale_idoneo: '',
      aperture_ventilazione_adeguate: '',
      aperture_libere: '',
      linee_elettriche_idonee: '',
      coibentazioni_integre: '',
      scarico_condensa_ok: '',
      regolazione_funzionante: '',
      assenza_perdite_fgas: '',
      filtri_scambiatori_puliti: '',
      leak_detector_diretto: '',
      leak_detector_indiretto: '',
    },

    // Sezione E: Gruppi Frigo / PdC
    gruppi_frigo: [createEmptyRcee2GruppoFrigo(1)],

    // Sezione F: Check-list, esito e firme
    checklist: {
      isolamento_canali: false,
      isolamento_tubazioni: false,
      regolazione_programmabile: false,
      sostituzione_on_off: false,
    },
    osservazioni: '',
    raccomandazioni: '',
    prescrizioni: '',
    impianto_puo_funzionare: '', // '' | 'si' | 'no' (vuoto = caselle da barrare sul posto)
    data_prossimo_controllo: '',
    tecnico_nome: 'Mario Pimpini',
    patentino_fgas: '',

  };
}

/** Genera un RCEE Tipo 2 precompilato dal Libretto Impianto con misure vuote (____) per il sopralluogo. */
export function createRcee2FromLibretto(libretto) {
  const base = createEmptyRcee2();
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const macchine = Array.isArray(libretto?.macchine_frigo) ? libretto.macchine_frigo : [];

  const totFrigo = macchine.reduce((s, m) => s + parseMeasure(m.potenza_frigorifera_kw), 0);
  const totRisc = macchine.reduce((s, m) => s + parseMeasure(m.potenza_termica_kw), 0);

  const gruppiFrigo =
    macchine.length > 0
      ? macchine.map((m, idx) =>
          createEmptyRcee2GruppoFrigo(idx + 1, {
            sigla: m.sigla || `GF ${idx + 1}`,
            fabbricante: m.fabbricante || '',
            modello: m.modello || '',
            matricola: m.matricola || '',
            anno_fabbricazione: m.anno_fabbricazione || '',
            tipologia_ciclo:
              m.tipologia_ciclo || 'Compressione di vapore a motore elettrico',
            fluido_frigorigeno: m.fluido_frigorigeno || '',
            carica_refrigerante_kg: m.carica_refrigerante_kg || '',
            potenza_frigorifera_kw: m.potenza_frigorifera_kw || '',
            potenza_termica_kw: m.potenza_termica_kw || '',
            potenza_assorbita_frigo_kw: m.potenza_assorbita_frigo_kw || '',
            potenza_assorbita_risc_kw: m.potenza_assorbita_risc_kw || '',
            num_circuiti: m.num_circuiti || '1',
          }),
        )
      : [createEmptyRcee2GruppoFrigo(1)];

  const respNameFallback =
    !resp.ragione_sociale && !resp.cognome && !resp.nome
      ? libretto?.committente_nome || ''
      : '';

  return {
    ...base,
    source_libretto_id: libretto?.id || '',
    source_libretto_number: libretto?.libretto_number || '',
    codice_catasto: libretto?.codice_catasto || '',
    tipo_controllo:
      libretto?.tipologia_intervento === 'nuova_installazione'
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
      pod: ub.pod || '',
      pdr: ub.pdr || '',
    },
    potenza_frigo_tot_kw: totFrigo > 0 ? String(Math.round(totFrigo * 100) / 100) : '',
    potenza_termica_tot_kw: totRisc > 0 ? String(Math.round(totRisc * 100) / 100) : '',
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
      libretto_presente: 'si',
      libretto_compilato: '',
      dico_presente: '',
      libretti_uso_presenti: '',
    },
    trattamento_acqua: {
      ...base.trattamento_acqua,
      note_acqua: libretto?.sottosistemi?.trattamento_acqua || '',
    },
    gruppi_frigo: gruppiFrigo,
  };
}

/** Svuota data, orari, controlli, esito e misure per stampare un modulo a penna. */
export function clearRcee2FieldMeasurements(rcee) {
  return {
    ...rcee,
    data_controllo: '',
    ora_arrivo: '',
    ora_partenza: '',
    controlli_impianto: Object.fromEntries(CONTROLLI_T2_SEZ_D.map((c) => [c.key, ''])),
    impianto_puo_funzionare: '',
    gruppi_frigo: (rcee.gruppi_frigo || []).map((g) => ({ ...g, ...MISURE_GRUPPO_FRIGO })),
  };
}

export {
  rceeSearchText as rcee2SearchText,
  rceeToRow as rcee2ToRow,
  rceeResponsabileName as rcee2ResponsabileName,
} from '../rceeShared/model';

export const isRcee2Blank = (r) => isRceeBlank(r, r?.gruppi_frigo);
