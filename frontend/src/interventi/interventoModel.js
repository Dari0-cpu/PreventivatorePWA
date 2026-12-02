// frontend/src/interventi/interventoModel.js
import { supabase } from '../lib/supabase';
import { formatCurrency, formatDate, parseAmount, todayIso } from '../lib/format';
import { makeId } from '../quote/quoteModel';
import { GWP_MAP, computeTco2Eq, parseKw } from '../libretto/librettoModel';
import { OPERAZIONI_INCLUSE_PRESET, normalizeContratto } from '../contratti/contrattoModel';

const INTERVENTI_STORAGE_KEY = 'crima_rapporti_intervento_v1';
const TECH_SIGNATURE_KEY = 'crima_tech_signature_default_v1';

export { GWP_MAP, computeTco2Eq, parseKw, parseAmount };

export const TIPOLOGIE_INTERVENTO = [
  { id: 'riparazione_guasto', label: 'Riparazione / Ricerca guasto' },
  { id: 'manutenzione_ordinaria', label: 'Manutenzione ordinaria programmata' },
  { id: 'manutenzione_straordinaria', label: 'Manutenzione straordinaria' },
  { id: 'pronto_intervento', label: 'Pronto intervento / Emergenza' },
  { id: 'sopralluogo_tecnico', label: 'Sopralluogo / Diagnosi tecnica' },
  { id: 'avviamento_collaudo', label: 'Prima accensione / Collaudo' },
];

export const AMBITI_IMPIANTO = [
  { id: 'idrico', label: 'Idrico-Sanitario (Lett. D)', dm37: 'd' },
  { id: 'clima', label: 'Climatizzazione / PdC (Lett. C · F-Gas)', dm37: 'c' },
  { id: 'termico', label: 'Termico / Caldaia / Radiatori (Lett. C)', dm37: 'c' },
  {
    id: 'idrico_irrigazione',
    label: 'Sollevamento Idrico / Pozzo / Autoclave / Irrigazione (Lett. D)',
    dm37: 'd',
  },
  { id: 'gas', label: 'Adduzione Gas (Lett. E)', dm37: 'e' },
  { id: 'scarichi', label: 'Scarichi / Acque reflue', dm37: 'd' },
  { id: 'altro', label: 'Altro / Impianto misto', dm37: 'c, d' },
];

export const REGIMI_CONTRATTO = [
  { id: '', label: 'Fuori contratto / Singolo' },
  { id: 'in_contratto', label: 'Compreso in contratto' },
  { id: 'extra_contratto', label: 'Extra-contratto (su chiamata)' },
  { id: 'mancato_accesso', label: 'Mancato accesso (diritto chiamata)' },
];

export const ESITI_INTERVENTO = [
  { id: '', label: '____ (in loco)' },
  { id: 'risolto', label: 'Regolare / Risolto — Impianto funzionante e collaudato' },
  { id: 'risolto_con_anomalie', label: 'Eseguito — Rilevate anomalie / ricambi consigliati' },
  { id: 'provvisorio', label: 'Riparazione provvisoria — Necessario ulteriore intervento' },
  { id: 'in_attesa_ricambi', label: 'Sospeso — In attesa di ricambi / preventivo' },
  { id: 'messo_in_sicurezza', label: 'Impianto messo in sicurezza / fuori servizio' },
  { id: 'mancato_accesso', label: 'Mancato accesso — Impossibile accedere / Avviso lasciato' },
  { id: 'sopralluogo_eseguito', label: 'Sopralluogo e diagnosi eseguiti' },
];

export const STATI_PAGAMENTO = [
  { id: 'da_fatturare', label: 'Da fatturare' },
  { id: 'in_contratto', label: 'Compreso in contratto di manutenzione' },
  { id: 'in_garanzia', label: 'Intervento in garanzia' },
  { id: 'pagato_contanti', label: 'Saldato in contanti' },
  { id: 'pagato_pos', label: 'Saldato con POS / Carta' },
  { id: 'pagato_bonifico', label: 'Saldato con Bonifico' },
  { id: 'acconto', label: 'Acconto versato / Saldo a fine lavori' },
];

export const RIFIUTI_OPZIONI = [
  { id: 'nessuno', label: 'Nessun rifiuto speciale prodotto' },
  {
    id: 'impresa',
    label: 'Presi in carico dall’Impresa per smaltimento a norma (D.Lgs. 152/2006)',
  },
  { id: 'cliente', label: 'Lasciati in deposito temporaneo presso il Cliente' },
];

export const CAUSALI_FGAS = [
  'Rabbocco / Reintegro refrigerante',
  'Recupero gas per riparazione / sostituzione',
  'Prima carica / Carica aggiuntiva installazione',
  'Recupero per smantellamento apparecchiatura',
  'Solo controllo perdite (nessuna movimentazione)',
];

export const CONTROLLI_SICUREZZA = [
  { key: 'tenuta_idraulica', label: 'Tenuta idraulica e assenza perdite verificata' },
  { key: 'tenuta_gas', label: 'Tenuta linea gas e raccordi verificata' },
  { key: 'assenza_perdite_fgas', label: 'Assenza perdite circuito frigorifero (F-Gas)' },
  { key: 'scarico_condensa', label: 'Scarico condensa / deflusso scarichi regolare' },
  { key: 'sicurezza_elettrica', label: 'Collegamenti elettrici e protezioni idonei' },
  { key: 'prova_funzionale', label: 'Prova funzionale completa eseguita con esito positivo' },
  { key: 'pulizia_area', label: 'Area di lavoro lasciata pulita e in sicurezza' },
];

export function createEmptyChecklistItem(overrides = {}) {
  return {
    id: makeId('chk'),
    label: '',
    stato: '', // '' | 'eseguito' | 'anomalia' | 'na'
    nota: '',
    ...overrides,
  };
}

export const PRESET_INTERVENTI = [
  {
    id: 'manut_clima',
    label: 'Manut. ordinaria clima',
    ambito: 'clima',
    tipologia: 'manutenzione_ordinaria',
    titolo: 'Pulizia e manutenzione ordinaria impianti di climatizzazione',
    lavoro:
      'Pulizia accurata dei filtri dell’aria, applicazione prodotto igienizzante specifico, pulizia scocca esterna unità interne e verifica regolare funzionamento.',
    checklist: [
      'Pulizia accurata dei filtri dell’aria',
      'Applicazione di prodotto igienizzante specifico',
      'Pulizia della scocca esterna dell’unità',
      'Verifica scarico condensa e funzionamento generale',
    ],
    controlli: {
      scarico_condensa: 'si',
      sicurezza_elettrica: 'si',
      prova_funzionale: 'si',
      pulizia_area: 'si',
    },
    fgasAttivo: false,
  },
  {
    id: 'manut_clima_straordinaria',
    label: 'Manut. straordinaria clima',
    ambito: 'clima',
    tipologia: 'manutenzione_straordinaria',
    titolo: 'Pulizia profonda e manutenzione straordinaria climatizzatori',
    lavoro:
      'Posizionamento telo raccoglitore impermeabile a tutela delle pareti, lavaggio profondo batterie scambiatori e ventole con prodotti professionali dedicati, igienizzazione filtri e scocche, verifica scarico condensa e collaudo.',
    checklist: [
      'Pulizia filtri aria, igienizzazione e pulizia scocca esterna',
      'Posizionamento sacca/telo raccoglitore impermeabile di protezione',
      'Lavaggio profondo batterie (scambiatori di calore) con prodotti professionali',
      'Pulizia approfondita delle ventole e verifica scarico condensa',
    ],
    controlli: {
      assenza_perdite_fgas: 'si',
      scarico_condensa: 'si',
      sicurezza_elettrica: 'si',
      prova_funzionale: 'si',
      pulizia_area: 'si',
    },
    rifiuti_gestione: 'impresa',
    fgasAttivo: false,
  },
  {
    id: 'manut_idrico_irrigazione',
    label: 'Pompe / Autoclave / Irrigazione',
    ambito: 'idrico_irrigazione',
    tipologia: 'manutenzione_ordinaria',
    titolo: 'Manutenzione programmata impianti idrici, sollevamento e irrigazione',
    lavoro:
      'Verifica programmata semestrale su pompe sommerse pozzo artesiano, gruppo autoclave con pompe gemellari e impianto di irrigazione automatica come da checklist allegata.',
    checklist: [
      'Pozzo artesiano: controllo assorbimento elettrico, quadro comando, salvamotore e sonde/galleggianti',
      'Pozzo artesiano: verifica pressione/portata in uscita, valvole di ritegno e testa pozzo',
      'Autoclave gemellare: verifica alternanza pompe e tenuta valvole/raccordi/collettori',
      'Autoclave gemellare: controllo precarica vasi di espansione e taratura pressostati/inverter/manometri',
      'Irrigazione automatica: controllo centralina, programmazione stagionale e batteria tampone',
      'Irrigazione automatica: test elettrovalvole/settori, pulizia filtri di linea, pozzetti e regolazione irrigatori',
    ],
    controlli: {
      tenuta_idraulica: 'si',
      sicurezza_elettrica: 'si',
      prova_funzionale: 'si',
      pulizia_area: 'si',
    },
    fgasAttivo: false,
  },
  {
    id: 'perdita_idrica',
    label: 'Perdita idrica',
    ambito: 'idrico',
    tipologia: 'riparazione_guasto',
    titolo: 'Ricerca e riparazione perdita idrica',
    lavoro:
      'Individuazione del punto di perdita, intercettazione impianto idrico, sostituzione raccorderia/guarnizioni danneggiate, riapertura impianto e prova di tenuta idraulica alla pressione di esercizio.',
    controlli: { tenuta_idraulica: 'si', prova_funzionale: 'si', pulizia_area: 'si' },
    fgasAttivo: false,
  },
  {
    id: 'ricarica_fgas',
    label: 'Ricerca fughe / F-Gas',
    ambito: 'clima',
    tipologia: 'riparazione_guasto',
    titolo: 'Ricerca perdite circuito frigorifero e intervento F-Gas',
    lavoro:
      'Verifica tenuta circuito frigorifero con cercafughe elettronico / prova in pressione con azoto, ripristino cartelle/raccordi, vuoto impianto e ripristino carica refrigerante secondo specifiche del costruttore.',
    controlli: {
      assenza_perdite_fgas: 'si',
      sicurezza_elettrica: 'si',
      prova_funzionale: 'si',
      pulizia_area: 'si',
    },
    fgasAttivo: true,
  },
  {
    id: 'manut_caldaia',
    label: 'Manutenzione caldaia',
    ambito: 'termico',
    tipologia: 'manutenzione_ordinaria',
    titolo: 'Manutenzione ordinaria caldaia / gruppo termico',
    lavoro:
      'Pulizia scambiatore primario e bruciatore, pulizia sifone condensa, controllo pressione vaso di espansione, verifica tenuta linea gas, controllo dispositivi di sicurezza e regolazione, verifica regolare funzionamento in riscaldamento e ACS.',
    controlli: {
      tenuta_idraulica: 'si',
      tenuta_gas: 'si',
      scarico_condensa: 'si',
      prova_funzionale: 'si',
      pulizia_area: 'si',
    },
    fgasAttivo: false,
  },
  {
    id: 'rubinetteria_wc',
    label: 'Rubinetteria / Cassetta WC',
    ambito: 'idrico',
    tipologia: 'riparazione_guasto',
    titolo: 'Riparazione / sostituzione rubinetteria o cassetta WC',
    lavoro:
      'Chiusura acqua, smontaggio componente difettoso, installazione nuovo ricambio / guarnizioni, ripristino alimentazione idrica e verifica tenuta e corretto funzionamento.',
    controlli: { tenuta_idraulica: 'si', prova_funzionale: 'si', pulizia_area: 'si' },
    fgasAttivo: false,
  },
  {
    id: 'disotturazione',
    label: 'Disotturazione scarico',
    ambito: 'scarichi',
    tipologia: 'riparazione_guasto',
    titolo: 'Disotturazione e ripristino linea di scarico',
    lavoro:
      'Smontaggio e pulizia sifone, disotturazione meccanica della tubazione di scarico, rimontaggio con controllo guarnizioni e prova di deflusso a pieno carico.',
    controlli: {
      tenuta_idraulica: 'si',
      scarico_condensa: 'si',
      prova_funzionale: 'si',
      pulizia_area: 'si',
    },
    fgasAttivo: false,
  },
  {
    id: 'mancato_accesso',
    label: 'Mancato accesso / Avviso',
    ambito: 'altro',
    tipologia: 'manutenzione_ordinaria',
    titolo: 'Mancato accesso — Visita programmata non eseguibile',
    lavoro:
      'Il tecnico si è recato presso l’immobile nella data concordata ma non è stato possibile accedere ai locali o agli impianti per assenza del referente / impedimento di accesso. Lasciato avviso in loco; seguirà nuova programmazione.',
    esito: 'mancato_accesso',
    regime_contratto: 'mancato_accesso',
    controlli: {},
    fgasAttivo: false,
  },
];

export function createEmptyRicambio(overrides = {}) {
  return {
    id: makeId('ric'),
    codice: '',
    descrizione: '',
    unita: 'pz',
    quantita: '1',
    prezzo_unitario: '',
    ...overrides,
  };
}

export function createEmptyIntervento(numero = '1') {
  const now = new Date().toISOString();
  const savedTechSig = loadSavedTechSignature();

  return {
    id: makeId('int'),
    rapporto_number: String(numero || '1'),
    date: todayIso(),
    ora_arrivo: '',
    ora_partenza: '',
    pausa_minuti: '0',
    ore_lavorate_manuali: '',
    num_tecnici: '1',
    tecnico_nome: 'Mario Pimpini',
    secondo_tecnico: '',

    tipologia: 'riparazione_guasto',
    ambito: 'idrico',
    titolo_intervento: '',

    // Collegamento Libretto / Catasto
    source_libretto_id: '',
    source_libretto_number: '',
    codice_catasto: '',

    // Collegamento Contratto di Manutenzione
    source_contratto_id: '',
    source_contratto_number: '',
    regime_contratto: '', // '' | 'in_contratto' | 'extra_contratto' | 'mancato_accesso'
    contratto_voce_label: '',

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
      comune: '',
      provincia: 'RM',
    },
    referente_loco: '',
    telefono_loco: '',

    // Parco macchine multi-unità (es. 20/20 condizionatori) + singolo apparecchio
    parco_macchine: '',
    apparecchio: {
      tipo: '',
      marca: '',
      modello: '',
      matricola: '',
      anno: '',
      potenza_kw: '',
    },

    // Descrizione tecnica + Checklist spuntabile di manutenzione
    difetto_segnalato: '',
    lavoro_eseguito: '',
    checklist_operazioni: [],
    materiali: [],
    stampa_righe_materiali_vuote: false,

    // Controlli di sicurezza ('' | 'si' | 'no' | 'nc')
    controlli: {
      tenuta_idraulica: '',
      tenuta_gas: '',
      assenza_perdite_fgas: '',
      scarico_condensa: '',
      sicurezza_elettrica: '',
      prova_funzionale: '',
      pulizia_area: '',
    },

    // Gestione rifiuti (Art. 12 / D.Lgs. 152/2006)
    rifiuti_gestione: 'nessuno', // 'nessuno' | 'impresa' | 'cliente'
    rifiuti_note: '',

    // Movimentazione F-Gas (sezione espandibile)
    fgas: {
      attivo: false,
      causale: CAUSALI_FGAS[0],
      fluido: 'R32',
      gwp: '675',
      kg_aggiunti: '',
      kg_recuperati: '',
      carica_totale_kg: '',
      fornito_da_terzi: false,
      patentino_fgas: '',
      trasmesso_banca_dati: false,
    },

    // Esito, anomalie, raccomandazioni e norma Lazio
    esito: '',
    allegato_a_libretto: false,
    raccomandazioni: '',
    prescrizioni_sicurezza: '',
    data_prossima_manutenzione: '',

    // Riepilogo economico (opzionale in stampa)
    economico: {
      mostra_in_stampa: false,
      stato_pagamento: 'da_fatturare',
      diritto_chiamata: '',
      tariffa_oraria: '',
      iva_percentuale: '10',
      note_economiche: '',
    },

    // Foto Prima / Durante / Dopo
    photos: [],

    // Firme su schermo
    firma_tecnico: savedTechSig || '',
    firma_cliente: '',
    nome_firmatario_cliente: '',
    cliente_assente: false,
    data_firma_digitale: '',

    created_at: now,
    updated_at: now,
  };
}

/** Normalizza rapporti salvati in versioni precedenti garantendo retrocompatibilità. */
export function normalizeIntervento(raw) {
  const base = createEmptyIntervento(raw?.rapporto_number || '1');
  if (!raw || typeof raw !== 'object') return base;

  return {
    ...base,
    ...raw,
    committente: { ...base.committente, ...(raw.committente || {}) },
    ubicazione: { ...base.ubicazione, ...(raw.ubicazione || {}) },
    apparecchio: { ...base.apparecchio, ...(raw.apparecchio || {}) },
    controlli: { ...base.controlli, ...(raw.controlli || {}) },
    fgas: { ...base.fgas, ...(raw.fgas || {}) },
    economico: { ...base.economico, ...(raw.economico || {}) },
    checklist_operazioni: Array.isArray(raw.checklist_operazioni) ? raw.checklist_operazioni : [],
    materiali: Array.isArray(raw.materiali) ? raw.materiali : [],
    photos: Array.isArray(raw.photos) ? raw.photos : [],
  };
}

/** Estrae un numero pulito da stringhe tipo "€ 50,00 + IVA". */
function extractNumericString(val) {
  const clean = String(val || '').match(/\d+(?:[.,]\d+)?/);
  return clean ? clean[0] : '';
}

/**
 * Genera una Scheda Intervento precompilata da un Contratto di Manutenzione.
 * @param {object} rawContratto - Contratto sorgente
 * @param {string} nextNumber - Numero progressivo del rapporto
 * @param {string} modeOrVoceId - ID di una voce di `voci_servizio`, '' (auto), '__extra__' o '__mancato_accesso__'
 */
export function createInterventoFromContratto(
  rawContratto,
  nextNumber = '1',
  modeOrVoceId = '',
) {
  const contratto = normalizeContratto(rawContratto);
  const base = createEmptyIntervento(nextNumber);
  const comm = contratto.committente;
  const ub = contratto.ubicazione;

  const fullRepName = [comm.nome, comm.cognome].filter(Boolean).join(' ');
  const clientName = comm.ragione_sociale || fullRepName || '';
  const hasSeparateUb = Boolean(ub.indirizzo && ub.indirizzo !== comm.indirizzo);

  const isVat22 = String(contratto.regime_iva || '').includes('22');
  const defaultChiamata =
    contratto.modalita_tariffe_extra === 'fasce'
      ? contratto.tariffe_extra?.chiamata_lavorativo || '30,00'
      : extractNumericString(contratto.diritto_chiamata_extra);
  const defaultManodopera =
    contratto.modalita_tariffe_extra === 'fasce'
      ? contratto.tariffe_extra?.manodopera_lavorativo || '40,00'
      : extractNumericString(contratto.tariffa_oraria_extra);

  const shared = {
    ...base,
    source_contratto_id: contratto.id || '',
    source_contratto_number: contratto.contratto_number || '',
    source_libretto_id: contratto.source_libretto_id || '',
    source_libretto_number: contratto.source_libretto_number || '',
    codice_catasto: contratto.codice_catasto || '',
    allegato_a_libretto: Boolean(contratto.source_libretto_number || contratto.codice_catasto),
    committente: {
      nome: clientName,
      p_iva_cf: comm.p_iva || comm.codice_fiscale || '',
      indirizzo: comm.indirizzo || '',
      cap: comm.cap || '',
      comune: comm.comune || '',
      provincia: comm.provincia || 'RM',
      telefono: comm.telefono || '',
      email: comm.email || '',
    },
    same_ubicazione: !hasSeparateUb,
    ubicazione: {
      indirizzo: ub.indirizzo || '',
      civico: ub.civico || '',
      scala: ub.scala || '',
      piano: ub.piano || '',
      interno: ub.interno || '',
      comune: ub.comune || '',
      provincia: ub.provincia || 'RM',
    },
    referente_loco: contratto.referente_loco || '',
    telefono_loco: contratto.telefono_loco || '',
    nome_firmatario_cliente: fullRepName || clientName,
    economico: {
      ...base.economico,
      iva_percentuale: isVat22 ? '22' : '10',
      diritto_chiamata: defaultChiamata,
      tariffa_oraria: defaultManodopera,
    },
  };

  // Caso 1: Mancato accesso (Art. Spostamenti)
  if (modeOrVoceId === '__mancato_accesso__') {
    return {
      ...shared,
      tipologia: 'manutenzione_ordinaria',
      ambito: 'altro',
      regime_contratto: 'mancato_accesso',
      contratto_voce_label: 'Visita programmata — Mancato accesso',
      titolo_intervento: `Mancato accesso (Rif. Contratto N° ${contratto.contratto_number || '—'})`,
      lavoro_eseguito:
        'Il tecnico si è recato presso l’impianto nella data concordata ma la visita non ha potuto avere luogo per assenza del Cliente o impossibilità di accesso ai locali/apparecchi. Lasciato avviso in loco; si procederà a concordare un nuovo appuntamento con addebito del diritto fisso di chiamata come da contratto.',
      esito: 'mancato_accesso',
      cliente_assente: true,
      economico: {
        ...shared.economico,
        mostra_in_stampa: true,
        stato_pagamento: 'da_fatturare',
        tariffa_oraria: '',
        note_economiche: `Addebito diritto fisso di chiamata per mancato accesso (Contratto N° ${
          contratto.contratto_number || '—'
        }).`,
      },
    };
  }

  // Caso 2: Intervento Extra-contratto su chiamata
  if (modeOrVoceId === '__extra__') {
    return {
      ...shared,
      tipologia: 'riparazione_guasto',
      ambito: 'clima',
      regime_contratto: 'extra_contratto',
      contratto_voce_label: 'Assistenza tecnica extra-contratto',
      titolo_intervento: `Intervento extra-contratto (Rif. Contratto N° ${
        contratto.contratto_number || '—'
      })`,
      economico: {
        ...shared.economico,
        mostra_in_stampa: true,
        stato_pagamento: 'da_fatturare',
        note_economiche: `Tariffe extra-contratto come da Contratto N° ${
          contratto.contratto_number || '—'
        } (pagamento a fine lavori / emissione fattura).`,
      },
    };
  }

  // Caso 3: Visita programmata da specifica voce della tabella servizi
  const voci = Array.isArray(contratto.voci_servizio) ? contratto.voci_servizio : [];
  const selectedVoce =
    voci.find((v) => v.id === modeOrVoceId) || (voci.length > 0 ? voci[0] : null);

  if (selectedVoce) {
    const titleLower = String(selectedVoce.titolo || '').toLowerCase();
    const isStraord = titleLower.includes('straordinari');
    const isIdrico =
      titleLower.includes('pomp') ||
      titleLower.includes('idric') ||
      titleLower.includes('irrig') ||
      titleLower.includes('autoclave') ||
      titleLower.includes('pozzo');
    const isCaldaia = titleLower.includes('caldai') || titleLower.includes('termic');

    const checklistLines = String(selectedVoce.operazioni_testo || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((label) => createEmptyChecklistItem({ label, stato: 'eseguito' }));

    return {
      ...shared,
      tipologia: isStraord ? 'manutenzione_straordinaria' : 'manutenzione_ordinaria',
      ambito: isIdrico ? 'idrico_irrigazione' : isCaldaia ? 'termico' : 'clima',
      regime_contratto: 'in_contratto',
      contratto_voce_label: [
        selectedVoce.titolo,
        selectedVoce.cadenza_label ? `(${selectedVoce.cadenza_label})` : '',
      ]
        .filter(Boolean)
        .join(' '),
      titolo_intervento: selectedVoce.titolo || 'Visita di manutenzione programmata',
      parco_macchine: selectedVoce.impianti_label || '',
      lavoro_eseguito: `Eseguita visita programmata prevista dal Contratto N° ${
        contratto.contratto_number || '—'
      } (${selectedVoce.titolo || 'manutenzione programmata'}) sugli impianti indicati, come dettagliato nella checklist operativa seguente.`,
      checklist_operazioni: checklistLines,
      controlli: {
        ...shared.controlli,
        ...(isIdrico
          ? { tenuta_idraulica: 'si', sicurezza_elettrica: 'si' }
          : { scarico_condensa: 'si', sicurezza_elettrica: 'si' }),
        prova_funzionale: 'si',
        pulizia_area: 'si',
      },
      rifiuti_gestione: isStraord ? 'impresa' : 'nessuno',
      esito: 'risolto',
      economico: {
        ...shared.economico,
        mostra_in_stampa: false,
        stato_pagamento: 'in_contratto',
      },
    };
  }

  // Caso 4: Contratto forfait (senza voci tabella)
  const opsFromPreset = OPERAZIONI_INCLUSE_PRESET.filter((op) =>
    (contratto.operazioni_incluse || []).includes(op.id),
  ).map((op) => createEmptyChecklistItem({ label: op.label, stato: 'eseguito' }));

  const extraOps = String(contratto.operazioni_extra || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((label) => createEmptyChecklistItem({ label, stato: 'eseguito' }));

  const parcoLabel =
    contratto.apparecchi.length > 0
      ? `${contratto.apparecchi.length} apparecchi come da Contratto N° ${
          contratto.contratto_number || '—'
        }`
      : contratto.oggetto_sintetico || '';

  return {
    ...shared,
    tipologia: 'manutenzione_ordinaria',
    ambito: 'clima',
    regime_contratto: 'in_contratto',
    contratto_voce_label: 'Manutenzione programmata da contratto',
    titolo_intervento: `Manutenzione programmata (Rif. Contratto N° ${
      contratto.contratto_number || '—'
    })`,
    parco_macchine: parcoLabel,
    lavoro_eseguito: `Eseguita visita di manutenzione ordinaria programmata come da Contratto N° ${
      contratto.contratto_number || '—'
    }.`,
    checklist_operazioni: [...opsFromPreset, ...extraOps],
    controlli: {
      ...shared.controlli,
      prova_funzionale: 'si',
      pulizia_area: 'si',
    },
    esito: 'risolto',
    economico: {
      ...shared.economico,
      mostra_in_stampa: false,
      stato_pagamento: 'in_contratto',
    },
  };
}

/** Genera un Rapporto di Intervento precompilato da un Libretto Impianto. */
export function createInterventoFromLibretto(libretto, nextNumber = '1') {
  const base = createEmptyIntervento(nextNumber);
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const macchine = Array.isArray(libretto?.macchine_frigo) ? libretto.macchine_frigo : [];
  const caldaie = Array.isArray(libretto?.caldaie) ? libretto.caldaie : [];

  const fullResp = [resp.cognome, resp.nome].filter(Boolean).join(' ');
  const clientName = libretto?.committente_nome || resp.ragione_sociale || fullResp || '';

  const primaryMachine = macchine[0] || null;
  const primaryCaldaia = !primaryMachine && caldaie[0] ? caldaie[0] : null;

  const apparecchio = primaryMachine
    ? {
        tipo: primaryMachine.note || 'Pompa di calore / Unità esterna',
        marca: primaryMachine.fabbricante || '',
        modello: primaryMachine.modello || '',
        matricola: primaryMachine.matricola || '',
        anno: primaryMachine.anno_fabbricazione || '',
        potenza_kw:
          primaryMachine.potenza_termica_kw || primaryMachine.potenza_frigorifera_kw || '',
      }
    : primaryCaldaia
      ? {
          tipo: `Caldaia (${primaryCaldaia.combustibile || 'Gas'})`,
          marca: primaryCaldaia.fabbricante || '',
          modello: primaryCaldaia.modello || '',
          matricola: primaryCaldaia.matricola || '',
          anno: primaryCaldaia.anno_fabbricazione || '',
          potenza_kw: primaryCaldaia.potenza_termica_utile_kw || '',
        }
      : base.apparecchio;

  const fullUbVia = [ub.indirizzo, ub.civico].filter(Boolean).join(' ');

  return {
    ...base,
    tipologia: 'manutenzione_ordinaria',
    ambito: primaryMachine ? 'clima' : primaryCaldaia ? 'termico' : 'idrico',
    titolo_intervento: `Intervento su impianto (Rif. Libretto N° ${
      libretto?.libretto_number || '—'
    })`,
    source_libretto_id: libretto?.id || '',
    source_libretto_number: libretto?.libretto_number || '',
    codice_catasto: libretto?.codice_catasto || '',
    allegato_a_libretto: true,
    committente: {
      nome: clientName,
      p_iva_cf: resp.p_iva || resp.codice_fiscale || '',
      indirizzo: resp.indirizzo || fullUbVia,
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
      comune: ub.comune || '',
      provincia: ub.provincia || 'RM',
    },
    apparecchio,
    fgas: primaryMachine
      ? {
          ...base.fgas,
          fluido: primaryMachine.fluido_frigorigeno || 'R32',
          gwp: primaryMachine.gwp || String(GWP_MAP[primaryMachine.fluido_frigorigeno] || '675'),
          carica_totale_kg: primaryMachine.carica_refrigerante_kg || '',
        }
      : base.fgas,
  };
}

/** Calcola le ore lavorate da ora arrivo/partenza meno eventuale pausa. */
export function computeWorkedHours(oraArrivo, oraPartenza, pausaMinuti = 0) {
  const parseTime = (str) => {
    const m = String(str || '').trim().match(/^(\d{1,2})[:.](\d{2})$/);
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  };

  const start = parseTime(oraArrivo);
  const end = parseTime(oraPartenza);
  if (start === null || end === null) return 0;

  let diff = end - start;
  if (diff < 0) diff += 24 * 60;
  const netMin = Math.max(0, diff - (parseInt(pausaMinuti, 10) || 0));
  return Math.round((netMin / 60) * 100) / 100;
}

/** Calcola ore effettive, totali materiali, manodopera, IVA e totale ivato. */
export function computeInterventoTotals(intervento) {
  const autoHours = computeWorkedHours(
    intervento?.ora_arrivo,
    intervento?.ora_partenza,
    intervento?.pausa_minuti,
  );
  const manualHours = parseAmount(intervento?.ore_lavorate_manuali);
  const oreSingoloTecnico = manualHours > 0 ? manualHours : autoHours;
  const numTecnici = Math.max(1, parseInt(intervento?.num_tecnici, 10) || 1);
  const oreTotaliUomo = Math.round(oreSingoloTecnico * numTecnici * 100) / 100;

  const econ = intervento?.economico || {};
  const chiamata = parseAmount(econ.diritto_chiamata);
  const tariffaOraria = parseAmount(econ.tariffa_oraria);
  const totManodopera = Math.round(oreTotaliUomo * tariffaOraria * 100) / 100;

  const materiali = Array.isArray(intervento?.materiali) ? intervento.materiali : [];
  const totMateriali = materiali.reduce((sum, item) => {
    const q = parseAmount(item.quantita) || 0;
    const pu = parseAmount(item.prezzo_unitario) || 0;
    return sum + q * pu;
  }, 0);

  const imponibile = Math.round((chiamata + totManodopera + totMateriali) * 100) / 100;
  const ivaPerc = parseAmount(econ.iva_percentuale);
  const importoIva = Math.round(((imponibile * ivaPerc) / 100) * 100) / 100;
  const totaleIvato = Math.round((imponibile + importoIva) * 100) / 100;

  return {
    autoHours,
    oreSingoloTecnico,
    numTecnici,
    oreTotaliUomo,
    chiamata,
    totManodopera,
    totMateriali: Math.round(totMateriali * 100) / 100,
    imponibile,
    ivaPerc,
    importoIva,
    totaleIvato,
  };
}

/** Restituisce l'indirizzo formattato del luogo di intervento. */
export function getInterventoLocationString(intervento) {
  if (intervento?.same_ubicazione) {
    const c = intervento?.committente || {};
    return [c.indirizzo, c.cap, c.comune, c.provincia ? `(${c.provincia})` : '']
      .filter(Boolean)
      .join(' ');
  }
  const u = intervento?.ubicazione || {};
  const civ = u.civico
    ? /^(s\.?n\.?c|n°|n\.|km)/i.test(u.civico)
      ? u.civico
      : `n° ${u.civico}`
    : '';
  return [u.indirizzo, civ, u.comune, u.provincia ? `(${u.provincia})` : '']
    .filter(Boolean)
    .join(' ');
}

/** Genera un messaggio di riepilogo pulito da incollare su WhatsApp insieme al PDF. */
export function buildWhatsappSummary(rawIntervento, issuer) {
  const intervento = normalizeIntervento(rawIntervento);
  const company = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const totals = computeInterventoTotals(intervento);
  const esitoLabel =
    ESITI_INTERVENTO.find((e) => e.id === intervento.esito)?.label || 'Completato';
  const regimeLabel =
    REGIMI_CONTRATTO.find((r) => r.id === intervento.regime_contratto)?.label || '';
  const loc = getInterventoLocationString(intervento);

  const checklist = intervento.checklist_operazioni || [];
  const eseguite = checklist.filter((c) => c.stato === 'eseguito').length;
  const anomalie = checklist.filter((c) => c.stato === 'anomalia').length;

  const lines = [
    `*${company}*`,
    `Scheda / Rapporto di Intervento N° ${intervento.rapporto_number || '—'} del ${
      formatDate(intervento.date) || '—'
    }`,
    intervento.source_contratto_number
      ? `Rif. Contratto N° ${intervento.source_contratto_number}${
          regimeLabel ? ` (${regimeLabel})` : ''
        }`
      : '',
    intervento.committente?.nome ? `Cliente: ${intervento.committente.nome}` : '',
    loc ? `Luogo: ${loc}` : '',
    intervento.parco_macchine ? `Impianti / Unità: ${intervento.parco_macchine}` : '',
    intervento.titolo_intervento ? `Oggetto: ${intervento.titolo_intervento}` : '',
    checklist.length > 0
      ? `Checklist manutenzione: ${eseguite}/${checklist.length} eseguite${
          anomalie > 0 ? ` · ${anomalie} anomalia/e` : ''
        }`
      : '',
    intervento.lavoro_eseguito ? `Lavoro eseguito: ${intervento.lavoro_eseguito}` : '',
    `Esito: ${esitoLabel}`,
    intervento.raccomandazioni?.trim()
      ? `Anomalie / Consigli: ${intervento.raccomandazioni.trim()}`
      : '',
    intervento.economico?.mostra_in_stampa && totals.imponibile > 0
      ? `Totale: € ${formatCurrency(totals.totaleIvato)} (IVA ${totals.ivaPerc}% incl.)`
      : '',
    'In allegato la scheda tecnica di intervento in formato PDF.',
  ];

  return lines.filter(Boolean).join('\n');
}

/** Comprime una foto scattata in cantiere per salvarla in modo leggero. */
export function compressWorkPhoto(file, maxDim = 1100, quality = 0.74) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Impossibile leggere ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Immagine non valida: ${file.name}`));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          id: makeId('wph'),
          src: canvas.toDataURL('image/jpeg', quality),
          fase: 'Dopo',
          caption: '',
        });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/* ---------------- Firma predefinita del Tecnico ---------------- */
export function loadSavedTechSignature() {
  try {
    return window.localStorage.getItem(TECH_SIGNATURE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveTechSignature(dataUrl) {
  try {
    if (dataUrl) window.localStorage.setItem(TECH_SIGNATURE_KEY, dataUrl);
    else window.localStorage.removeItem(TECH_SIGNATURE_KEY);
  } catch {
    /* ignore */
  }
}

/* ---------------- Archivio Supabase + fallback localStorage ---------------- */
let lastInterventoSyncError = '';

export function getLastInterventoSyncError() {
  return lastInterventoSyncError;
}

function readLocalInterventi() {
  try {
    const raw = window.localStorage.getItem(INTERVENTI_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeIntervento) : [];
  } catch {
    return [];
  }
}

function writeLocalInterventi(list) {
  try {
    window.localStorage.setItem(INTERVENTI_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function computeNextInterventoNumber(list = []) {
  let max = 0;
  list.forEach((item) => {
    const match = String(item?.rapporto_number || '').trim().match(/^(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  });
  return String(max + 1);
}

export async function getSavedInterventi() {
  const localList = readLocalInterventi();
  const localOnly = localList.filter((item) => item?._localOnly);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('rapporti_intervento')
        .select('data, created_at, updated_at')
        .order('updated_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const remoteList = data
          .filter((row) => row && row.data)
          .map((row) =>
            normalizeIntervento({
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

        writeLocalInterventi(merged);
        return merged;
      }

      if (error) {
        lastInterventoSyncError = error.message || 'Errore lettura Supabase';
      }
    } catch (err) {
      lastInterventoSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return localList;
}

export async function saveInterventoToArchive(intervento) {
  const now = new Date().toISOString();
  lastInterventoSyncError = '';

  const entry = normalizeIntervento({
    ...intervento,
    id: intervento.id || makeId('int'),
    created_at: intervento.created_at || now,
    updated_at: now,
  });

  let cloudOk = false;

  if (supabase) {
    try {
      const loc = getInterventoLocationString(entry);
      const totals = computeInterventoTotals(entry);
      const { _localOnly, ...cleanEntry } = entry;

      const { error } = await supabase.from('rapporti_intervento').upsert(
        {
          id: cleanEntry.id,
          rapporto_number: String(cleanEntry.rapporto_number || '').trim(),
          intervention_date: String(cleanEntry.date || ''),
          client_name: String(cleanEntry.committente?.nome || '').trim(),
          location: loc,
          outcome: String(cleanEntry.esito || ''),
          total_amount: cleanEntry.economico?.mostra_in_stampa ? totals.totaleIvato : 0,
          data: cleanEntry,
          created_at: cleanEntry.created_at,
          updated_at: cleanEntry.updated_at,
        },
        { onConflict: 'id' },
      );

      if (error) {
        lastInterventoSyncError = error.message || 'Salvataggio locale (tabella cloud non attiva)';
      } else {
        cloudOk = true;
      }
    } catch (err) {
      lastInterventoSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  const localEntry = { ...entry, _localOnly: !cloudOk };
  const currentLocal = readLocalInterventi();
  const idx = currentLocal.findIndex((item) => item.id === localEntry.id);
  if (idx >= 0) currentLocal[idx] = localEntry;
  else currentLocal.unshift(localEntry);

  const sortedLocal = [...currentLocal].sort((a, b) =>
    String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
  );
  writeLocalInterventi(sortedLocal);

  if (cloudOk) {
    return await getSavedInterventi();
  }
  return sortedLocal;
}

export async function deleteInterventoFromArchive(interventoId) {
  lastInterventoSyncError = '';
  const nextLocal = readLocalInterventi().filter((item) => item.id !== interventoId);
  writeLocalInterventi(nextLocal);

  if (supabase) {
    try {
      const { error } = await supabase
        .from('rapporti_intervento')
        .delete()
        .eq('id', interventoId);
      if (!error) return await getSavedInterventi();
      lastInterventoSyncError = error.message || 'Errore eliminazione Supabase';
    } catch (err) {
      lastInterventoSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return nextLocal;
}