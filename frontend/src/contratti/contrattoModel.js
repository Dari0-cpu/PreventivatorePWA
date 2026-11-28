// frontend/src/contratti/contrattoModel.js
import { supabase } from '../lib/supabase';
import { todayIso } from '../lib/format';
import { makeId } from '../quote/quoteModel';
import {
  QUALIFICHE_RESPONSABILE,
  computeTco2Eq,
  parseKw,
} from '../libretto/librettoModel';

const CONTRATTI_STORAGE_KEY = 'crima_contratti_manutenzione_v1';

export { QUALIFICHE_RESPONSABILE, parseKw };

export const TIPOLOGIE_CONTRATTO = [
  { id: 'ordinaria', label: 'Manutenzione Ordinaria Programmata' },
  { id: 'ordinaria_rcee', label: 'Manutenzione + Controllo Efficienza Energetica (RCEE)' },
  { id: 'full_risk', label: 'Manutenzione Completa (con ricambi ordinari)' },
  { id: 'terzo_responsabile', label: 'Manutenzione + Assunzione Terzo Responsabile (D.P.R. 74/2013)' },
];

export const PERIODICITA_VISITE = [
  { id: 'annuale', label: 'Annuale (1 visita/anno)', visiteAnno: 1 },
  { id: 'semestrale', label: 'Semestrale (2 visite/anno — estiva + invernale)', visiteAnno: 2 },
  { id: 'quadrimestrale', label: 'Quadrimestrale (3 visite/anno)', visiteAnno: 3 },
  { id: 'trimestrale', label: 'Trimestrale (4 visite/anno)', visiteAnno: 4 },
];

export const REGIMI_IVA_CONTRATTO = [
  '+ IVA 10% (manutenzione ordinaria residenziale)',
  '+ IVA 22%',
  'IVA inclusa',
];

export const MODALITA_PAGAMENTO_CONTRATTO = [
  'Bonifico bancario a 30 giorni data fattura',
  'Rimessa diretta al termine della visita di manutenzione',
  '50% alla sottoscrizione, 50% al termine della visita annuale',
  'Bonifico bancario anticipato annuale',
];

export const OPERAZIONI_INCLUSE_PRESET = [
  {
    id: 'pulizia_filtri_split',
    label: 'Pulizia e sanificazione filtri aria, bacinelle condensa e batterie unità interne',
    group: 'clima',
  },
  {
    id: 'pulizia_ue',
    label: 'Controllo e pulizia batteria scambiatore unità esterna / pompa di calore',
    group: 'clima',
  },
  {
    id: 'scarico_condensa',
    label: 'Verifica efficienza e deflusso linea scarico condensa ed eventuale pompa',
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
  {
    id: 'manutenzione_caldaia',
    label: 'Pulizia scambiatore, bruciatore, sifone condensa e verifica sicurezza caldaia / gruppo termico',
    group: 'caldaia',
  },
  {
    id: 'controllo_acs_accumulo',
    label: 'Controllo scaldacqua a PdC / bollitore ACS, valvola di sicurezza, anodo e vaso espansione',
    group: 'acs',
  },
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

export const DEFAULT_ESCLUSIONI = [
  'Fornitura di pezzi di ricambio, componenti elettronici, compressori o parti soggette ad usura (salvo diverso accordo scritto).',
  'Rabbocchi o ricariche di gas refrigerante F-Gas e ricerca/riparazione perdite sul circuito frigorifero.',
  'Riparazioni derivanti da manomissioni di terzi, sbalzi di tensione, gelo, calcare, incuria o uso improprio.',
  'Opere edili, murarie, elettriche a monte dell’impianto, ponteggi o noleggio piattaforme aeree.',
].join('\n');

export function addYearsIso(isoDate, years = 1) {
  const base = isoDate ? new Date(`${isoDate}T12:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return todayIso();
  base.setFullYear(base.getFullYear() + Number(years || 1));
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

export function createEmptyContratto(contrattoNumber = '1') {
  const now = new Date().toISOString();
  const today = todayIso();
  return {
    id: makeId('cnt'),
    contratto_number: String(contrattoNumber || '1'),
    date: today,
    source_libretto_id: '',
    source_libretto_number: '',
    codice_catasto: '',

    tipologia_contratto: 'ordinaria_rcee',
    periodicita: 'annuale',
    periodo_visite: 'Primavera / Autunno (da concordare con il cliente)',
    durata_anni: '1',
    data_inizio: today,
    data_scadenza: addYearsIso(today, 1),
    prossimo_controllo: addYearsIso(today, 1),

    committente: {
      qualifica: 'proprietario',
      ragione_sociale: '',
      cognome: '',
      nome: '',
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

    // Extra anagrafici / operativi (sezione espandibile)
    referente_loco: '',
    telefono_loco: '',
    note_accesso: '',

    // Apparecchi coperti dal contratto
    apparecchi: [],

    // Obblighi normativi Regione Lazio / F-Gas
    normativa: {
      include_rcee_tipo2: false,
      cadenza_rcee_tipo2: 'Quadriennale (12–100 kW) / Biennale (> 100 kW)',
      include_rcee_tipo1: false,
      cadenza_rcee_tipo1: 'Biennale / Quadriennale secondo potenza e combustibile',
      include_fgas: true,
      obbligo_controllo_perdite_5t: false,
      oneri_bollini: 'esclusi', // 'inclusi' | 'esclusi'
    },

    // Operazioni incluse (array di ID da OPERAZIONI_INCLUSE_PRESET)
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

    // Condizioni economiche
    canone_annuo: '',
    regime_iva: REGIMI_IVA_CONTRATTO[0],
    modalita_pagamento: MODALITA_PAGAMENTO_CONTRATTO[0],
    iban_pagamento: '',

    // Extra SLA & Tariffe fuori canone (sezione espandibile)
    sla_ore_intervento: '48 ore lavorative dalla chiamata',
    diritto_chiamata_extra: '€ 50,00 + IVA',
    tariffa_oraria_extra: '€ 45,00/ora + IVA',
    sconto_ricambi_pct: '10',

    // Clausole legali avanzate (sezione espandibile)
    rinnovo_tacito: true,
    giorni_disdetta: '30',
    foro_competente: 'Tivoli (RM)',
    include_clausola_1341: true,
    note_particolari: '',

    created_at: now,
    updated_at: now,
  };
}

/** Genera un Contratto di Manutenzione Programmata precompilato da un Libretto Impianto. */
export function createContrattoFromLibretto(libretto, nextNumber = '1') {
  const base = createEmptyContratto(nextNumber);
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
    data_scadenza: addYearsIso(startDate, 1),
    prossimo_controllo: addYearsIso(startDate, 1),
    committente: {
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
    return Array.isArray(parsed) ? parsed : [];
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

  const entry = {
    ...contratto,
    id: contratto.id || makeId('cnt'),
    created_at: contratto.created_at || now,
    updated_at: now,
  };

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
          annual_fee: parseKw(cleanEntry.canone_annuo),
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