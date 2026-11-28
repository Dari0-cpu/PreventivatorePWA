// frontend/src/rcee/rceeModel.js
import { supabase } from '../lib/supabase';
import { makeId } from '../quote/quoteModel';
import { QUALIFICHE_RESPONSABILE } from '../libretto/librettoModel';

const RCEE_STORAGE_KEY = 'crima_rcee_tipo2_archive_v1';

export { QUALIFICHE_RESPONSABILE };

export const CONTROLLI_SEZ_B = [
  { key: 'libretto_presente', label: 'Libretto di impianto presente' },
  { key: 'libretto_compilato', label: 'Libretto compilato in tutte le sue parti' },
  { key: 'dico_presente', label: 'Dichiarazione di Conformità (D.M. 37/08) presente' },
  { key: 'libretti_uso_presenti', label: 'Libretti di uso e manutenzione apparecchi presenti' },
];

export const CONTROLLI_SEZ_D = [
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

export const CHECKLIST_SEZ_F = [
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

export function createEmptyRceeGruppoFrigo(index = 1, overrides = {}) {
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

    // --- Campi misurati sul posto (vuoti = ____ in stampa) ---
    modalita_prova: '', // '' | 'raffrescamento' | 'riscaldamento'
    circuito_controllato: '',
    assenza_perdite_gas: '', // '' | 'si' | 'no'
    filtri_puliti: '', // '' | 'si' | 'no' | 'nc'
    leak_detector: '', // '' | 'si' | 'no' | 'nc'
    scambiatori_puliti: '', // '' | 'si' | 'no' | 'nc'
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
    ...overrides,
  };
}

export function createEmptyRcee(rceeNumber = '1') {
  const now = new Date().toISOString();
  return {
    id: makeId('rcee'),
    rcee_number: String(rceeNumber || '1'),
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
    gruppi_frigo: [createEmptyRceeGruppoFrigo(1)],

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

    created_at: now,
    updated_at: now,
  };
}

/** Genera un RCEE Tipo 2 precompilato dal Libretto Impianto con misure vuote (____) per il sopralluogo. */
export function createRceeFromLibretto(libretto, nextRceeNumber = '1') {
  const base = createEmptyRcee(nextRceeNumber);
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const macchine = Array.isArray(libretto?.macchine_frigo) ? libretto.macchine_frigo : [];

  const parseNum = (v) => {
    const n = Number.parseFloat(String(v || '').replace(',', '.').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };

  const totFrigo = macchine.reduce((s, m) => s + parseNum(m.potenza_frigorifera_kw), 0);
  const totRisc = macchine.reduce((s, m) => s + parseNum(m.potenza_termica_kw), 0);

  const gruppiFrigo =
    macchine.length > 0
      ? macchine.map((m, idx) =>
          createEmptyRceeGruppoFrigo(idx + 1, {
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
      : [createEmptyRceeGruppoFrigo(1)];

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

/** Svuota tutte le misure strumentali e i controlli sul campo per stampare un modulo compilabile a penna. */
export function clearFieldMeasurements(rcee) {
  const emptyD = {};
  CONTROLLI_SEZ_D.forEach((c) => {
    emptyD[c.key] = '';
  });

  return {
    ...rcee,
    data_controllo: '',
    ora_arrivo: '',
    ora_partenza: '',
    controlli_impianto: emptyD,
    impianto_puo_funzionare: '',
    gruppi_frigo: (rcee.gruppi_frigo || []).map((g) => ({
      ...g,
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
    })),
  };
}

/* ---------------- Archivio Supabase + fallback localStorage ---------------- */
let lastRceeSyncError = '';

export function getLastRceeSyncError() {
  return lastRceeSyncError;
}

function readLocalRcees() {
  try {
    const raw = window.localStorage.getItem(RCEE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalRcees(list) {
  try {
    window.localStorage.setItem(RCEE_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function computeNextRceeNumber(list = []) {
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

export async function getSavedRcees() {
  const localList = readLocalRcees();
  const localOnly = localList.filter((item) => item?._localOnly);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('rcee_tipo2')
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

        writeLocalRcees(merged);
        return merged;
      }

      if (error) {
        lastRceeSyncError = error.message || 'Errore lettura Supabase';
      }
    } catch (err) {
      lastRceeSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return localList;
}

export async function saveRceeToArchive(rcee) {
  const now = new Date().toISOString();
  lastRceeSyncError = '';

  const entry = {
    ...rcee,
    id: rcee.id || makeId('rcee'),
    created_at: rcee.created_at || now,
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

      const { error } = await supabase.from('rcee_tipo2').upsert(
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
        lastRceeSyncError = error.message || 'Salvataggio locale (tabella cloud non attiva)';
      } else {
        cloudOk = true;
      }
    } catch (err) {
      lastRceeSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  const localEntry = { ...entry, _localOnly: !cloudOk };
  const currentLocal = readLocalRcees();
  const idx = currentLocal.findIndex((item) => item.id === localEntry.id);
  if (idx >= 0) currentLocal[idx] = localEntry;
  else currentLocal.unshift(localEntry);

  const sortedLocal = [...currentLocal].sort((a, b) =>
    String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
  );
  writeLocalRcees(sortedLocal);

  if (cloudOk) {
    return await getSavedRcees();
  }
  return sortedLocal;
}

export async function deleteRceeFromArchive(rceeId) {
  lastRceeSyncError = '';
  const nextLocal = readLocalRcees().filter((item) => item.id !== rceeId);
  writeLocalRcees(nextLocal);

  if (supabase) {
    try {
      const { error } = await supabase.from('rcee_tipo2').delete().eq('id', rceeId);
      if (!error) return await getSavedRcees();
      lastRceeSyncError = error.message || 'Errore eliminazione Supabase';
    } catch (err) {
      lastRceeSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return nextLocal;
}