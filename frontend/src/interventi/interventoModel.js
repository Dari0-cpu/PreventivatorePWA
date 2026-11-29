// frontend/src/interventi/interventoModel.js
import { supabase } from '../lib/supabase';
import { formatCurrency, formatDate, todayIso } from '../lib/format';
import { makeId } from '../quote/quoteModel';
import { GWP_MAP, computeTco2Eq, parseKw } from '../libretto/librettoModel';

const INTERVENTI_STORAGE_KEY = 'crima_rapporti_intervento_v1';
const TECH_SIGNATURE_KEY = 'crima_tech_signature_default_v1';

export { GWP_MAP, computeTco2Eq, parseKw };

export const TIPOLOGIE_INTERVENTO = [
  { id: 'riparazione_guasto', label: 'Riparazione / Ricerca guasto' },
  { id: 'manutenzione_ordinaria', label: 'Manutenzione ordinaria' },
  { id: 'manutenzione_straordinaria', label: 'Manutenzione straordinaria' },
  { id: 'pronto_intervento', label: 'Pronto intervento / Emergenza' },
  { id: 'sopralluogo_tecnico', label: 'Sopralluogo / Diagnosi tecnica' },
  { id: 'avviamento_collaudo', label: 'Prima accensione / Collaudo' },
];

export const AMBITI_IMPIANTO = [
  { id: 'idrico', label: 'Idrico-Sanitario (Lett. D)', dm37: 'd' },
  { id: 'clima', label: 'Climatizzazione / PdC (Lett. C · F-Gas)', dm37: 'c' },
  { id: 'termico', label: 'Termico / Caldaia / Radiatori (Lett. C)', dm37: 'c' },
  { id: 'gas', label: 'Adduzione Gas (Lett. E)', dm37: 'e' },
  { id: 'scarichi', label: 'Scarichi / Acque reflue', dm37: 'd' },
  { id: 'altro', label: 'Altro / Impianto misto', dm37: 'c, d' },
];

export const ESITI_INTERVENTO = [
  { id: '', label: '____ (in loco)' },
  { id: 'risolto', label: 'Risolto — Impianto funzionante e collaudato' },
  { id: 'provvisorio', label: 'Riparazione provvisoria — Necessario ulteriore intervento' },
  { id: 'in_attesa_ricambi', label: 'Sospeso — In attesa di ricambi / preventivo' },
  { id: 'messo_in_sicurezza', label: 'Impianto messo in sicurezza / fuori servizio' },
  { id: 'sopralluogo_eseguito', label: 'Sopralluogo e diagnosi eseguiti' },
];

export const STATI_PAGAMENTO = [
  { id: 'da_fatturare', label: 'Da fatturare' },
  { id: 'in_contratto', label: 'Compreso in contratto manutenzione' },
  { id: 'in_garanzia', label: 'Intervento in garanzia' },
  { id: 'pagato_contanti', label: 'Saldato in contanti' },
  { id: 'pagato_pos', label: 'Saldato con POS / Carta' },
  { id: 'pagato_bonifico', label: 'Saldato con Bonifico' },
  { id: 'acconto', label: 'Acconto versato / Saldo a fine lavori' },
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

export const PRESET_INTERVENTI = [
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
    id: 'manut_clima',
    label: 'Manutenzione clima',
    ambito: 'clima',
    tipologia: 'manutenzione_ordinaria',
    titolo: 'Manutenzione ordinaria e sanificazione impianto climatizzazione',
    lavoro:
      'Pulizia e sanificazione filtri aria e batteria evaporante unità interne, pulizia batteria unità esterna, verifica scarico condensa, controllo assorbimenti elettrici, temperature di mandata e verifica assenza perdite refrigerante.',
    controlli: {
      assenza_perdite_fgas: 'si',
      scarico_condensa: 'si',
      sicurezza_elettrica: 'si',
      prova_funzionale: 'si',
      pulizia_area: 'si',
    },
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
    id: 'radiatori_valvole',
    label: 'Radiatori / Valvole',
    ambito: 'termico',
    tipologia: 'manutenzione_straordinaria',
    titolo: 'Intervento su radiatori, valvole e detentori',
    lavoro:
      'Svuotamento parziale impianto termico, sostituzione valvole/detentori o sfiatatoio, ricarica e spurgo aria circuito, bilanciamento e verifica tenuta a caldo.',
    controlli: { tenuta_idraulica: 'si', prova_funzionale: 'si', pulizia_area: 'si' },
    fgasAttivo: false,
  },
  {
    id: 'sopralluogo',
    label: 'Sopralluogo tecnico',
    ambito: 'altro',
    tipologia: 'sopralluogo_tecnico',
    titolo: 'Sopralluogo tecnico e rilievo misure per preventivo',
    lavoro:
      'Sopralluogo presso l’immobile, verifica fattibilità tecnica, rilievo passaggi tubazioni/scarichi e raccolta dati per elaborazione preventivo di spesa.',
    controlli: { pulizia_area: 'si' },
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

    source_libretto_id: '',
    source_libretto_number: '',
    codice_catasto: '',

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

    // Dati apparecchio interessato (sezione espandibile)
    apparecchio: {
      tipo: '',
      marca: '',
      modello: '',
      matricola: '',
      anno: '',
      potenza_kw: '',
    },

    // Descrizione tecnica
    difetto_segnalato: '',
    lavoro_eseguito: '',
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

    // Esito, raccomandazioni e norma Lazio
    esito: '',
    allegato_a_libretto: false,
    raccomandazioni: '',
    prescrizioni_sicurezza: '',
    data_prossima_manutenzione: '',

    // Riepilogo economico (opzionale in stampa!)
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

/** Genera un Rapporto di Intervento precompilato da un Libretto Impianto. */
export function createInterventoFromLibretto(libretto, nextNumber = '1') {
  const base = createEmptyIntervento(nextNumber);
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const macchine = Array.isArray(libretto?.macchine_frigo) ? libretto.macchine_frigo : [];
  const caldaie = Array.isArray(libretto?.caldaie) ? libretto.caldaie : [];

  const fullResp = [resp.cognome, resp.nome].filter(Boolean).join(' ');
  const clientName =
    libretto?.committente_nome ||
    resp.ragione_sociale ||
    fullResp ||
    '';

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
  if (diff < 0) diff += 24 * 60; // gestione turno notturno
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
  const manualHours = parseKw(intervento?.ore_lavorate_manuali);
  const oreSingoloTecnico = manualHours > 0 ? manualHours : autoHours;
  const numTecnici = Math.max(1, parseInt(intervento?.num_tecnici, 10) || 1);
  const oreTotaliUomo = Math.round(oreSingoloTecnico * numTecnici * 100) / 100;

  const econ = intervento?.economico || {};
  const chiamata = parseKw(econ.diritto_chiamata);
  const tariffaOraria = parseKw(econ.tariffa_oraria);
  const totManodopera = Math.round(oreTotaliUomo * tariffaOraria * 100) / 100;

  const materiali = Array.isArray(intervento?.materiali) ? intervento.materiali : [];
  const totMateriali = materiali.reduce((sum, item) => {
    const q = parseKw(item.quantita) || 0;
    const pu = parseKw(item.prezzo_unitario) || 0;
    return sum + q * pu;
  }, 0);

  const imponibile = Math.round((chiamata + totManodopera + totMateriali) * 100) / 100;
  const ivaPerc = parseKw(econ.iva_percentuale);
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
  const civ = u.civico ? (/^(s\.?n\.?c|n°)/i.test(u.civico) ? u.civico : `n° ${u.civico}`) : '';
  return [u.indirizzo, civ, u.comune, u.provincia ? `(${u.provincia})` : '']
    .filter(Boolean)
    .join(' ');
}

/** Genera un messaggio di riepilogo pulito da incollare su WhatsApp insieme al PDF. */
export function buildWhatsappSummary(intervento, issuer) {
  const company = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const totals = computeInterventoTotals(intervento);
  const esitoLabel =
    ESITI_INTERVENTO.find((e) => e.id === intervento?.esito)?.label || 'Completato';
  const loc = getInterventoLocationString(intervento);

  const lines = [
    `*${company}*`,
    `Rapporto di Intervento N° ${intervento?.rapporto_number || '—'} del ${
      formatDate(intervento?.date) || '—'
    }`,
    intervento?.committente?.nome ? `Cliente: ${intervento.committente.nome}` : '',
    loc ? `Luogo: ${loc}` : '',
    intervento?.titolo_intervento ? `Oggetto: ${intervento.titolo_intervento}` : '',
    intervento?.lavoro_eseguito ? `Lavoro eseguito: ${intervento.lavoro_eseguito}` : '',
    `Esito: ${esitoLabel}`,
    intervento?.economico?.mostra_in_stampa && totals.imponibile > 0
      ? `Totale: € ${formatCurrency(totals.totaleIvato)} (IVA ${totals.ivaPerc}% incl.)`
      : '',
    'In allegato il rapporto tecnico in formato PDF.',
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
          fase: 'Dopo', // 'Prima' | 'Durante' | 'Dopo'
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
    return Array.isArray(parsed) ? parsed : [];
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
          .map((row) => ({
            ...row.data,
            _localOnly: false,
            created_at: row.created_at || row.data.created_at,
            updated_at: row.updated_at || row.data.updated_at,
          }));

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

  const entry = {
    ...intervento,
    id: intervento.id || makeId('int'),
    created_at: intervento.created_at || now,
    updated_at: now,
  };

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