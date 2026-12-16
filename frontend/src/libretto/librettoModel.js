// frontend/src/libretto/librettoModel.js
import { supabase } from '../lib/supabase';
import { todayIso } from '../lib/format';
import { makeId } from '../quote/quoteModel';

const LIBRETTO_STORAGE_KEY = 'crima_libretti_archive_v1';
export const PHOTO_BATCH_SIZE = 3;

export function createEmptyResponsabile(qualifica = 'proprietario', overrides = {}) {
  return {
    qualifica,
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
    ...overrides,
  };
}

export const TERZO_RESPONSABILE_CRIMA = {
  qualifica: 'terzo_responsabile',
  cognome: 'Pimpini',
  nome: 'Mario',
  codice_fiscale: 'PMPMRA69R30L182U',
  ragione_sociale: 'CRI.MA. IMPIANTI S.R.L.',
  p_iva: '17953441007',
  indirizzo: 'Via Gabrio Casati 15',
  comune: 'Guidonia Montecelio',
  provincia: 'RM',
  cap: '00012',
  telefono: '+39 348 3352372',
  email: 'info.crimaimpianti@gmail.com',
};

export const DEFAULT_RESPONSABILE = createEmptyResponsabile();

export const QUALIFICHE_RESPONSABILE = [
  { id: 'proprietario', label: 'Proprietario' },
  { id: 'occupante', label: 'Occupante / Conduttore' },
  { id: 'amministratore', label: 'Amministratore di condominio' },
  { id: 'terzo_responsabile', label: 'Terzo Responsabile' },
];

export const TIPOLOGIE_INTERVENTO_LIBRETTO = [
  { id: 'nuova_installazione', label: 'Nuova installazione' },
  { id: 'ristrutturazione', label: 'Ristrutturazione impianto termico' },
  { id: 'sostituzione_generatore', label: 'Sostituzione generatore' },
  { id: 'compilazione_esistente', label: 'Compilazione impianto esistente' },
];

export const DESTINAZIONI_USO_LAZIO = [
  'E.1 (1) Abitazioni adibite a residenza con carattere continuativo',
  'E.1 (2) Abitazioni adibite a residenza con occupazione saltuaria',
  'E.2 Edifici adibiti a uffici e assimilabili',
  'E.5 Edifici adibiti ad attività commerciali e assimilabili',
  'E.8 Edifici adibiti ad attività industriali ed artigianali',
];

export const TIPOLOGIE_UNITA_INTERNA = [
  'Split a parete',
  'Canalizzato',
  'Cassetta a soffitto',
  'Console / Pavimento',
  'Soffitto / Pavimento',
  'Ventilconvettore (Fancoil)',
  'Unità interna VRF / VRV',
];

export const TIPOLOGIE_CICLO_PDC = [
  'Compressione di vapore a motore elettrico',
  'Compressione di vapore a motore endotermico',
  'Ad assorbimento a fiamma diretta',
  'Ad assorbimento a recupero di calore',
];

export const SORGENTI_ESTERNE_PDC = [
  'Aria',
  'Acqua di falda',
  'Acqua superficiale',
  'Terreno (geotermica)',
];

export const FLUIDI_UTENZE_PDC = [
  'Aria',
  'Acqua',
  'Espansione diretta (Refrigerante)',
];

export const UTILIZZI_ACCUMULO = [
  'Acqua calda sanitaria (ACS)',
  'Riscaldamento (Puffer)',
  'Combinato (Riscaldamento + ACS)',
  'Raffrescamento (Inerziale)',
];

export function createEmptyAccumulo(index = 1, overrides = {}) {
  return {
    id: makeId('ac'),
    sigla: `AC ${index}`,
    data_installazione: todayIso(),
    fabbricante: '',
    modello: '',
    matricola: '',
    capacita_litri: '',
    utilizzo: 'Acqua calda sanitaria (ACS)',
    coibentazione: 'Presente',
    note: '',
    ...overrides,
  };
}

export const GWP_MAP = {
  R32: 675,
  R410A: 2088,
  R407C: 1774,
  R134A: 1430,
  R290: 3,
  R454B: 466,
  R452B: 698,
};

export function createEmptyMacchinaFrigo(index = 1, overrides = {}) {
  return {
    id: makeId('gf'),
    sigla: `GF ${index}`,
    data_installazione: todayIso(),
    fabbricante: '',
    modello: '',
    matricola: '',
    anno_fabbricazione: '',
    tipologia_ciclo: 'Compressione di vapore a motore elettrico',
    sorgente_esterna: 'Aria',
    fluido_utenze: 'Aria',
    potenza_frigorifera_kw: '',
    potenza_termica_kw: '',
    potenza_assorbita_frigo_kw: '',
    potenza_assorbita_risc_kw: '',
    fluido_frigorigeno: 'R32',
    carica_refrigerante_kg: '',
    gwp: '675',
    num_circuiti: '1',
    alimentazione: '230V ~ 50Hz',
    note: '',
    ...overrides,
  };
}

export function createEmptyUnitaInterna(index = 1, overrides = {}) {
  return {
    id: makeId('ui'),
    sigla: `UI ${index}`,
    locale: '',
    tipologia: 'Split a parete',
    fabbricante: '',
    modello: '',
    matricola: '',
    potenza_frigo_kw: '',
    potenza_termica_kw: '',
    ...overrides,
  };
}

export function createEmptyCaldaia(index = 1, overrides = {}) {
  return {
    id: makeId('gt'),
    sigla: `GT ${index}`,
    data_installazione: todayIso(),
    fabbricante: '',
    modello: '',
    matricola: '',
    anno_fabbricazione: '',
    combustibile: 'Gas naturale',
    potenza_termica_utile_kw: '',
    fluido_termovettore: 'Acqua calda',
    ...overrides,
  };
}

export function createEmptyControllo(overrides = {}) {
  return {
    id: makeId('chk'),
    data: todayIso(),
    tipo_intervento: 'Prima messa in esercizio / Verifica iniziale',
    assenza_perdite_fgas: true,
    pulizia_filtri: true,
    verifica_scarico_condensa: true,
    esito: 'Positivo — Impianto idoneo al funzionamento',
    tecnico: 'Mario Pimpini',
    note: '',
    ...overrides,
  };
}

export function createEmptyLibretto(librettoNumber = '1') {
  const now = new Date().toISOString();
  return {
    id: makeId('lib'),
    libretto_number: String(librettoNumber || '1'),
    codice_catasto: '',
    date: todayIso(),
    tipologia_intervento: 'nuova_installazione',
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
      destinazione_uso: DESTINAZIONI_USO_LAZIO[0],
      volume_lordo_m3: '',
      pod: '',
      pdr: '',
      fornitore_energia: '',
    },
    servizi: {
      climatizzazione_estiva: true,
      climatizzazione_invernale: true,
      produzione_acs: false,
    },
    committente_nome: '',
    responsabile: { ...DEFAULT_RESPONSABILE },
    macchine_frigo: [],
    unita_interne: [],
    caldaie: [],
    sottosistemi: {
      regolazione: 'Controllo elettronico modulante (Inverter) con telecomando / termostato ambiente',
      distribuzione: 'Espansione diretta con tubazioni frigorifere in rame isolato UNI EN 12735-1',
      emissione: 'Unità interne a parete / cassetta / canalizzate (Split)',
      trattamento_acqua: 'Non pertinente (impianto ad espansione diretta)',
    },
    controlli: [createEmptyControllo()],
    cover_options: {
      include_cover: true,
      include_scheda_567: true,
      include_scheda_11_12: true,
      cover_tagline: 'Fornito, redatto e certificato a cura di',
      cover_note:
        'Conservare con cura presso l’impianto unitamente alla Dichiarazione di Conformità D.M. 37/08 e ai rapporti di controllo periodici.',
    },
    note_generali: '',
    created_at: now,
    updated_at: now,
  };
}

export function parseKw(val) {
  const n = Number.parseFloat(String(val || '').replace(',', '.').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export function computeLibrettoTotals(libretto) {
  const macchine = Array.isArray(libretto?.macchine_frigo) ? libretto.macchine_frigo : [];
  const caldaie = Array.isArray(libretto?.caldaie) ? libretto.caldaie : [];

  const totFrigoKw = macchine.reduce((sum, m) => sum + parseKw(m.potenza_frigorifera_kw), 0);
  const totRiscPdcKw = macchine.reduce((sum, m) => sum + parseKw(m.potenza_termica_kw), 0);
  const totCaldaieKw = caldaie.reduce((sum, c) => sum + parseKw(c.potenza_termica_utile_kw), 0);
  const totGasKg = macchine.reduce((sum, m) => sum + parseKw(m.carica_refrigerante_kg), 0);

  return {
    countFrigo: macchine.length,
    countUnitaInterne: Array.isArray(libretto?.unita_interne) ? libretto.unita_interne.length : 0,
    countCaldaie: caldaie.length,
    totFrigoKw: Math.round(totFrigoKw * 100) / 100,
    totRiscKw: Math.round((totRiscPdcKw + totCaldaieKw) * 100) / 100,
    totGasKg: Math.round(totGasKg * 1000) / 1000,
  };
}

export function computeTco2Eq(kgRaw, gasRaw, gwpRaw) {
  const kg = parseKw(kgRaw);
  if (!kg) return '';
  const gasKey = String(gasRaw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const gwp = parseKw(gwpRaw) || GWP_MAP[gasKey] || 0;
  if (!gwp) return '';
  return ((kg * gwp) / 1000).toFixed(2).replace('.', ',');
}

/** Comprime un File immagine per inviarlo in sicurezza a Vercel + Gemini Vision. */
export function compressNameplateImage(file, maxDim = 1280, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Impossibile leggere ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Formato immagine non valido: ${file.name}`));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({
          id: makeId('plate'),
          name: file.name,
          mimeType: 'image/jpeg',
          previewUrl: dataUrl,
          base64,
          status: 'pending', // 'pending' | 'processing' | 'done' | 'error'
          error: '',
        });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/** Invia un batch di foto (max PHOTO_BATCH_SIZE) alla Vercel Function /api/extract-libretto. */
export async function analyzePhotoBatchWithGemini(batchPhotos) {
  const { data: sessionData } = supabase
    ? await supabase.auth.getSession()
    : { data: { session: null } };
  const token = sessionData?.session?.access_token;
  if (!token) {
    throw new Error('Sessione scaduta: effettua di nuovo il login.');
  }

  const res = await fetch('/api/extract-libretto', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      images: batchPhotos.map((p) => ({
        mimeType: p.mimeType || 'image/jpeg',
        base64: p.base64,
      })),
    }),
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Risposta non valida dal server (HTTP ${res.status}).`);
  }

  if (!res.ok) {
    throw new Error(data?.error || `Errore HTTP ${res.status} durante analisi AI.`);
  }

  return data;
}

/** Unisce i dati estratti da Gemini nel libretto evitando duplicati sulla stessa matricola. */
export function mergeExtractedIntoLibretto(libretto, extracted) {
  const nextFrigo = [...(libretto.macchine_frigo || [])];
  const nextInterne = [...(libretto.unita_interne || [])];
  const nextCaldaie = [...(libretto.caldaie || [])];

  const existingFrigoSerials = new Set(
    nextFrigo.map((m) => (m.matricola || '').trim().toLowerCase()).filter(Boolean),
  );
  const existingUiSerials = new Set(
    nextInterne.map((u) => (u.matricola || '').trim().toLowerCase()).filter(Boolean),
  );
  const existingCaldaieSerials = new Set(
    nextCaldaie.map((c) => (c.matricola || '').trim().toLowerCase()).filter(Boolean),
  );

  (extracted?.macchine_frigo || []).forEach((item) => {
    const serialKey = String(item.matricola || '').trim().toLowerCase();
    if (serialKey && existingFrigoSerials.has(serialKey)) return;
    if (serialKey) existingFrigoSerials.add(serialKey);

    const gasKey = String(item.fluido_frigorigeno || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const gwp = item.gwp || (GWP_MAP[gasKey] ? String(GWP_MAP[gasKey]) : '');

    nextFrigo.push(
      createEmptyMacchinaFrigo(nextFrigo.length + 1, {
        ...item,
        gwp,
      }),
    );
  });

  (extracted?.unita_interne || []).forEach((item) => {
    const serialKey = String(item.matricola || '').trim().toLowerCase();
    if (serialKey && existingUiSerials.has(serialKey)) return;
    if (serialKey) existingUiSerials.add(serialKey);

    nextInterne.push(createEmptyUnitaInterna(nextInterne.length + 1, item));
  });

  (extracted?.caldaie || []).forEach((item) => {
    const serialKey = String(item.matricola || '').trim().toLowerCase();
    if (serialKey && existingCaldaieSerials.has(serialKey)) return;
    if (serialKey) existingCaldaieSerials.add(serialKey);

    nextCaldaie.push(createEmptyCaldaia(nextCaldaie.length + 1, item));
  });

  return {
    ...libretto,
    macchine_frigo: nextFrigo,
    unita_interne: nextInterne,
    caldaie: nextCaldaie,
  };
}

/* ---------------- Archivio Supabase + fallback localStorage ---------------- */
let lastSyncError = '';

export function getLastLibrettoSyncError() {
  return lastSyncError;
}

function readLocalLibretti() {
  try {
    const raw = window.localStorage.getItem(LIBRETTO_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalLibretti(list) {
  try {
    window.localStorage.setItem(LIBRETTO_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function computeNextLibrettoNumber(list = []) {
  let max = 0;
  list.forEach((item) => {
    const match = String(item?.libretto_number || '').trim().match(/^(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  });
  return String(max + 1);
}

export async function getSavedLibretti() {
  const localList = readLocalLibretti();
  const localOnly = localList.filter((item) => item?._localOnly);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('libretti_impianto')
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

        writeLocalLibretti(merged);
        return merged;
      }

      if (error) {
        lastSyncError = error.message || 'Errore lettura Supabase';
        console.error('Errore lettura libretti Supabase:', error);
      }
    } catch (err) {
      lastSyncError = err?.message || 'Errore connessione Supabase';
      console.error('Errore lettura libretti Supabase:', err);
    }
  }

  return localList;
}

export async function saveLibrettoToArchive(libretto) {
  const now = new Date().toISOString();
  lastSyncError = '';

  const entry = {
    ...libretto,
    id: libretto.id || makeId('lib'),
    created_at: libretto.created_at || now,
    updated_at: now,
  };

  let cloudOk = false;

  if (supabase) {
    try {
      const loc = [entry.ubicazione?.indirizzo, entry.ubicazione?.comune]
        .filter(Boolean)
        .join(', ');
      const { _localOnly, ...cleanEntry } = entry;

      const { error } = await supabase.from('libretti_impianto').upsert(
        {
          id: cleanEntry.id,
          libretto_number: String(cleanEntry.libretto_number || '').trim(),
          codice_catasto: String(cleanEntry.codice_catasto || '').trim(),
          libretto_date: String(cleanEntry.date || ''),
          client_name: String(
            cleanEntry.committente_nome || cleanEntry.responsabile?.ragione_sociale || '',
          ).trim(),
          location: loc,
          data: cleanEntry,
          created_at: cleanEntry.created_at,
          updated_at: cleanEntry.updated_at,
        },
        { onConflict: 'id' },
      );

      if (error) {
        lastSyncError = error.message || 'Salvataggio cloud bloccato';
        console.error('Errore salvataggio libretto Supabase:', error);
      } else {
        cloudOk = true;
      }
    } catch (err) {
      lastSyncError = err?.message || 'Errore connessione Supabase';
      console.error('Errore salvataggio libretto Supabase:', err);
    }
  }

  const localEntry = { ...entry, _localOnly: !cloudOk };
  const currentLocal = readLocalLibretti();
  const idx = currentLocal.findIndex((item) => item.id === localEntry.id);
  if (idx >= 0) currentLocal[idx] = localEntry;
  else currentLocal.unshift(localEntry);

  const sortedLocal = [...currentLocal].sort((a, b) =>
    String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
  );
  writeLocalLibretti(sortedLocal);

  if (cloudOk) {
    return await getSavedLibretti();
  }

  return sortedLocal;
}

export async function deleteLibrettoFromArchive(librettoId) {
  lastSyncError = '';
  const nextLocal = readLocalLibretti().filter((item) => item.id !== librettoId);
  writeLocalLibretti(nextLocal);

  if (supabase) {
    try {
      const { error } = await supabase.from('libretti_impianto').delete().eq('id', librettoId);
      if (error) {
        lastSyncError = error.message || 'Errore eliminazione Supabase';
        console.error('Errore eliminazione libretto Supabase:', error);
        return nextLocal;
      }
      return await getSavedLibretti();
    } catch (err) {
      lastSyncError = err?.message || 'Errore connessione Supabase';
      console.error('Errore eliminazione libretto Supabase:', err);
      return nextLocal;
    }
  }

  return nextLocal;
}