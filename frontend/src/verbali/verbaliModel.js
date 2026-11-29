// frontend/src/verbali/verbaliModel.js
import { supabase } from '../lib/supabase';
import { todayIso } from '../lib/format';
import { makeId } from '../quote/quoteModel';
import { loadSavedRtDefaults } from '../dico/dicoModel';

const VERBALI_STORAGE_KEY = 'crima_verbali_tecnici_v1';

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

export function createEmptyVerbale(verbaleNumber = '1', tipo = 'prova_gas') {
  const now = new Date().toISOString();
  const rt = loadSavedRtDefaults();

  return {
    id: makeId('vrb'),
    verbale_number: String(verbaleNumber || '1'),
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

    created_at: now,
    updated_at: now,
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

  const totCaldaieKw = caldaie.reduce((sum, c) => {
    const n = Number.parseFloat(String(c.potenza_termica_utile_kw || '').replace(',', '.'));
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);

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

/* ---------------- Archivio Supabase + fallback localStorage ---------------- */
let lastVerbaleSyncError = '';

export function getLastVerbaleSyncError() {
  return lastVerbaleSyncError;
}

function readLocalVerbali() {
  try {
    const raw = window.localStorage.getItem(VERBALI_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalVerbali(list) {
  try {
    window.localStorage.setItem(VERBALI_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function computeNextVerbaleNumber(list = []) {
  let max = 0;
  list.forEach((item) => {
    const match = String(item?.verbale_number || '').trim().match(/^(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  });
  return String(max + 1);
}

export async function getSavedVerbali() {
  const localList = readLocalVerbali();
  const localOnly = localList.filter((item) => item?._localOnly);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('verbali_tecnici')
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

        writeLocalVerbali(merged);
        return merged;
      }

      if (error) {
        lastVerbaleSyncError = error.message || 'Errore lettura Supabase';
      }
    } catch (err) {
      lastVerbaleSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return localList;
}

export async function saveVerbaleToArchive(verbale) {
  const now = new Date().toISOString();
  lastVerbaleSyncError = '';

  const entry = {
    ...verbale,
    id: verbale.id || makeId('vrb'),
    created_at: verbale.created_at || now,
    updated_at: now,
  };

  let cloudOk = false;

  if (supabase) {
    try {
      const loc = getVerbaleLocationString(entry);
      const { _localOnly, ...cleanEntry } = entry;

      const { error } = await supabase.from('verbali_tecnici').upsert(
        {
          id: cleanEntry.id,
          verbale_number: String(cleanEntry.verbale_number || '').trim(),
          verbale_type: String(cleanEntry.tipo || 'prova_gas'),
          verbale_date: String(cleanEntry.date || ''),
          client_name: String(cleanEntry.committente?.nome || '').trim(),
          location: loc,
          data: cleanEntry,
          created_at: cleanEntry.created_at,
          updated_at: cleanEntry.updated_at,
        },
        { onConflict: 'id' },
      );

      if (error) {
        lastVerbaleSyncError = error.message || 'Salvataggio locale (tabella cloud non attiva)';
      } else {
        cloudOk = true;
      }
    } catch (err) {
      lastVerbaleSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  const localEntry = { ...entry, _localOnly: !cloudOk };
  const currentLocal = readLocalVerbali();
  const idx = currentLocal.findIndex((item) => item.id === localEntry.id);
  if (idx >= 0) currentLocal[idx] = localEntry;
  else currentLocal.unshift(localEntry);

  const sortedLocal = [...currentLocal].sort((a, b) =>
    String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
  );
  writeLocalVerbali(sortedLocal);

  if (cloudOk) {
    return await getSavedVerbali();
  }
  return sortedLocal;
}

export async function deleteVerbaleFromArchive(verbaleId) {
  lastVerbaleSyncError = '';
  const nextLocal = readLocalVerbali().filter((item) => item.id !== verbaleId);
  writeLocalVerbali(nextLocal);

  if (supabase) {
    try {
      const { error } = await supabase.from('verbali_tecnici').delete().eq('id', verbaleId);
      if (!error) return await getSavedVerbali();
      lastVerbaleSyncError = error.message || 'Errore eliminazione Supabase';
    } catch (err) {
      lastVerbaleSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return nextLocal;
}