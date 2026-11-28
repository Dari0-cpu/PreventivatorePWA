// frontend/src/rcee1/rcee1Model.js
import { supabase } from '../lib/supabase';
import { makeId } from '../quote/quoteModel';
import { QUALIFICHE_RESPONSABILE } from '../libretto/librettoModel';

const RCEE1_STORAGE_KEY = 'crima_rcee_tipo1_archive_v1';

export { QUALIFICHE_RESPONSABILE };

export const COMBUSTIBILI_T1 = [
  'Gas naturale (Metano)',
  'GPL',
  'Gasolio',
  'Biomassa / Pellet',
  'Altro',
];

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

    // --- Rilievi strumentali sul posto (vuoti = ________ in stampa) ---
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
    ...overrides,
  };
}

export function createEmptyRcee1(rceeNumber = '1') {
  const now = new Date().toISOString();
  return {
    id: makeId('rcee1'),
    rcee_number: String(rceeNumber || '1'),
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
    controlli_impianto: {
      locale_idoneo: '',
      aperture_ventilazione_adeguate: '',
      aperture_libere: '',
      canale_fumo_idoneo: '',
      regolazione_ambiente_ok: '',
      assenza_perdite_liquido: '',
      tenuta_impianto_gas: '',
      dispositivi_comando_ok: '',
      dispositivi_sicurezza_ok: '',
      valvola_sicurezza_libera: '',
      scambiatore_pulito: '',
      assenza_riflusso_fumi: '',
      scarico_condensa_ok: '',
    },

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

    created_at: now,
    updated_at: now,
  };
}

/** Genera un RCEE Tipo 1 precompilato dal Libretto Impianto (importa Caldaie da Sez. 4.1). */
export function createRcee1FromLibretto(libretto, nextNumber = '1') {
  const base = createEmptyRcee1(nextNumber);
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const caldaie = Array.isArray(libretto?.caldaie) ? libretto.caldaie : [];

  const parseNum = (v) => {
    const n = Number.parseFloat(String(v || '').replace(',', '.').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };

  const totKw = caldaie.reduce((s, c) => s + parseNum(c.potenza_termica_utile_kw), 0);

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
    !resp.ragione_sociale && !resp.cognome && !resp.nome
      ? libretto?.committente_nome || ''
      : '';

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
  const emptyD = {};
  CONTROLLI_T1_SEZ_D.forEach((c) => {
    emptyD[c.key] = '';
  });

  return {
    ...rcee1,
    data_controllo: '',
    ora_arrivo: '',
    ora_partenza: '',
    controlli_impianto: emptyD,
    impianto_puo_funzionare: '',
    gruppi_termici: (rcee1.gruppi_termici || []).map((g) => ({
      ...g,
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
      rispetto_bacharach: '',
      co_conforme: '',
      rendimento_conforme: '',
    })),
  };
}

/* ---------------- Archivio Supabase + fallback localStorage ---------------- */
let lastRcee1SyncError = '';

export function getLastRcee1SyncError() {
  return lastRcee1SyncError;
}

function readLocalRcee1s() {
  try {
    const raw = window.localStorage.getItem(RCEE1_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalRcee1s(list) {
  try {
    window.localStorage.setItem(RCEE1_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function computeNextRcee1Number(list = []) {
  let max = 0;
  list.forEach((item) => {
    const match = String(item?.rcee_number || '').trim().match(/^(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  });
  return String(max + 1);
}

export async function getSavedRcee1s() {
  const localList = readLocalRcee1s();
  const localOnly = localList.filter((item) => item?._localOnly);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('rcee_tipo1')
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

        writeLocalRcee1s(merged);
        return merged;
      }

      if (error) {
        lastRcee1SyncError = error.message || 'Errore lettura Supabase';
      }
    } catch (err) {
      lastRcee1SyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return localList;
}

export async function saveRcee1ToArchive(rcee1) {
  const now = new Date().toISOString();
  lastRcee1SyncError = '';

  const entry = {
    ...rcee1,
    id: rcee1.id || makeId('rcee1'),
    created_at: rcee1.created_at || now,
    updated_at: now,
  };

  let cloudOk = false;

  if (supabase) {
    try {
      const loc = [entry.ubicazione?.indirizzo, entry.ubicazione?.comune]
        .filter(Boolean)
        .join(', ');
      const clientName =
        entry.responsabile?.ragione_sociale ||
        [entry.responsabile?.cognome, entry.responsabile?.nome].filter(Boolean).join(' ') ||
        '';
      const { _localOnly, ...cleanEntry } = entry;

      const { error } = await supabase.from('rcee_tipo1').upsert(
        {
          id: cleanEntry.id,
          rcee_number: String(cleanEntry.rcee_number || '').trim(),
          codice_catasto: String(cleanEntry.codice_catasto || '').trim(),
          control_date: String(cleanEntry.data_controllo || ''),
          client_name: clientName.trim(),
          location: loc,
          data: cleanEntry,
          created_at: cleanEntry.created_at,
          updated_at: cleanEntry.updated_at,
        },
        { onConflict: 'id' },
      );

      if (error) {
        lastRcee1SyncError = error.message || 'Salvataggio locale (tabella cloud non attiva)';
      } else {
        cloudOk = true;
      }
    } catch (err) {
      lastRcee1SyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  const localEntry = { ...entry, _localOnly: !cloudOk };
  const currentLocal = readLocalRcee1s();
  const idx = currentLocal.findIndex((item) => item.id === localEntry.id);
  if (idx >= 0) currentLocal[idx] = localEntry;
  else currentLocal.unshift(localEntry);

  const sortedLocal = [...currentLocal].sort((a, b) =>
    String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
  );
  writeLocalRcee1s(sortedLocal);

  if (cloudOk) {
    return await getSavedRcee1s();
  }
  return sortedLocal;
}

export async function deleteRcee1FromArchive(rcee1Id) {
  lastRcee1SyncError = '';
  const nextLocal = readLocalRcee1s().filter((item) => item.id !== rcee1Id);
  writeLocalRcee1s(nextLocal);

  if (supabase) {
    try {
      const { error } = await supabase.from('rcee_tipo1').delete().eq('id', rcee1Id);
      if (!error) return await getSavedRcee1s();
      lastRcee1SyncError = error.message || 'Errore eliminazione Supabase';
    } catch (err) {
      lastRcee1SyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return nextLocal;
}