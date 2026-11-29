// frontend/src/fgas/fgasModel.js
import { supabase } from '../lib/supabase';
import { formatDate, todayIso } from '../lib/format';
import { makeId } from '../quote/quoteModel';
import { GWP_MAP, parseKw } from '../libretto/librettoModel';

const FGAS_STORAGE_KEY = 'crima_schede_fgas_v1';
const FGAS_CERT_DEFAULTS_KEY = 'crima_fgas_cert_defaults_v1';

export { parseKw };

export const GWP_FGAS_MAP = {
  ...GWP_MAP,
  R448A: 1387,
  R449A: 1397,
  R404A: 3922,
  R507A: 3985,
  R422D: 2729,
  R513A: 631,
  R1234YF: 4,
  R1234ZE: 7,
  R744: 1,
};

export const TIPI_INTERVENTO_FGAS = [
  { id: 'installazione', label: 'Installazione' },
  { id: 'controllo_perdite', label: 'Controllo perdite' },
  { id: 'manutenzione_riparazione', label: 'Manutenzione / Riparazione' },
  { id: 'smantellamento', label: 'Smantellamento' },
];

export const TIPOLOGIE_APPARECCHIATURA_FGAS = [
  'Apparecchiatura fissa di condizionamento d’aria',
  'Pompa di calore fissa',
  'Apparecchiatura fissa di refrigerazione',
  'Scaldacqua a pompa di calore',
  'Chiller / Gruppo frigorifero',
  'Cella frigorifera / Banco frigo',
];

export const ORIGINI_GAS_AGGIUNTO = [
  'Gas vergine',
  'Gas riciclato',
  'Gas rigenerato',
];

export const DESTINAZIONI_GAS_RECUPERATO = [
  'Riciclo (riutilizzo stesso impianto)',
  'Rigenerazione presso centro autorizzato',
  'Distruzione / Smaltimento (rifiuto pericoloso)',
];

export const ESITI_CONTROLLO_PERDITE = [
  { id: '', label: '____ (in loco)' },
  { id: 'nessuna_perdita', label: 'Nessuna perdita rilevata' },
  { id: 'perdita_riparata', label: 'Perdita rilevata e riparata (verifica entro 30 gg)' },
  { id: 'perdita_da_riparare', label: 'Perdita rilevata — Riparazione da programmare' },
  { id: 'non_applicabile', label: 'Non applicabile (prima installazione)' },
];

export const CAUSE_PERDITA_FGAS = [
  'Cartella / Raccordo filettato',
  'Valvola di servizio / Spillo Schrader',
  'Saldatura / Tubazione danneggiata',
  'Scambiatore evaporatore / condensatore',
  'Compressore / Guarnizioni',
  'Altro / Non individuabile',
];

export const DEFAULT_FGAS_CERTS = {
  certificato_impresa: '',
  patentino_tecnico: '',
  tecnico_nome: 'Mario Pimpini',
};

export function loadFgasCertDefaults() {
  try {
    const raw = window.localStorage.getItem(FGAS_CERT_DEFAULTS_KEY);
    if (!raw) return { ...DEFAULT_FGAS_CERTS };
    const parsed = JSON.parse(raw) || {};
    return {
      certificato_impresa: parsed.certificato_impresa || '',
      patentino_tecnico: parsed.patentino_tecnico || '',
      tecnico_nome: parsed.tecnico_nome || DEFAULT_FGAS_CERTS.tecnico_nome,
    };
  } catch {
    return { ...DEFAULT_FGAS_CERTS };
  }
}

export function saveFgasCertDefaults(certs) {
  try {
    window.localStorage.setItem(
      FGAS_CERT_DEFAULTS_KEY,
      JSON.stringify({
        certificato_impresa: certs?.certificato_impresa || '',
        patentino_tecnico: certs?.patentino_tecnico || '',
        tecnico_nome: certs?.tecnico_nome || DEFAULT_FGAS_CERTS.tecnico_nome,
      }),
    );
  } catch {
    /* ignore */
  }
}

export function addDaysIso(isoDate, days = 30) {
  if (!isoDate) return '';
  const dt = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return '';
  dt.setDate(dt.getDate() + Number(days || 0));
  return dt.toISOString().slice(0, 10);
}

/** Calcola scadenza 30 giorni D.P.R. 146/2018 e stato urgenza. */
export function computeFgasDeadlineInfo(dataIntervento, trasmessa = false) {
  if (trasmessa) {
    return {
      deadlineIso: addDaysIso(dataIntervento, 30),
      reminderIso: addDaysIso(dataIntervento, 20),
      daysLeft: null,
      status: 'done',
      label: 'Trasmessa su Banca Dati ✓',
    };
  }

  const deadlineIso = addDaysIso(dataIntervento, 30);
  if (!deadlineIso) {
    return {
      deadlineIso: '',
      reminderIso: '',
      daysLeft: null,
      status: 'neutral',
      label: 'Inserisci data intervento per calcolo 30 gg',
    };
  }

  const today = new Date(`${todayIso()}T12:00:00`);
  const deadline = new Date(`${deadlineIso}T12:00:00`);
  const diffDays = Math.round((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const reminderIso = addDaysIso(dataIntervento, 20);

  if (diffDays < 0) {
    return {
      deadlineIso,
      reminderIso,
      daysLeft: diffDays,
      status: 'overdue',
      label: `SCADUTA da ${Math.abs(diffDays)} gg (limite ${formatDate(deadlineIso)})`,
    };
  }
  if (diffDays <= 7) {
    return {
      deadlineIso,
      reminderIso,
      daysLeft: diffDays,
      status: 'urgent',
      label: `URGENTE: scade tra ${diffDays} gg (${formatDate(deadlineIso)})`,
    };
  }
  return {
    deadlineIso,
    reminderIso,
    daysLeft: diffDays,
    status: 'pending',
    label: `Da trasmettere entro ${formatDate(deadlineIso)} (${diffDays} gg rimasti)`,
  };
}

/** Calcola tCO2eq numerico e formattato per gas + kg. */
export function calcFgasTco2(kgRaw, gasRaw, gwpRaw) {
  const kg = parseKw(kgRaw);
  if (!kg) return { num: 0, text: '' };
  const key = String(gasRaw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const gwp = parseKw(gwpRaw) || GWP_FGAS_MAP[key] || 0;
  if (!gwp) return { num: 0, text: '' };
  const val = (kg * gwp) / 1000;
  return {
    num: Math.round(val * 1000) / 1000,
    text: val.toFixed(2).replace('.', ','),
  };
}

/** Determina la frequenza obbligatoria di controllo perdite secondo Reg. UE 2024/573. */
export function computeLeakCheckRule(tco2Num, ermetica = false, leakDetector = false) {
  if (!tco2Num || tco2Num <= 0) {
    return { required: false, label: 'Inserisci carica e gas per verificare obbligo controlli' };
  }
  const minThreshold = ermetica ? 10 : 5;
  if (tco2Num < minThreshold) {
    return {
      required: false,
      label: `Esente da controllo perdite periodico obbligatorio (< ${minThreshold} tCO₂eq${
        ermetica ? ' ermetica' : ''
      })`,
    };
  }
  if (tco2Num < 50) {
    return {
      required: true,
      months: leakDetector ? 24 : 12,
      label: leakDetector
        ? 'Obbligo controllo perdite ogni 24 mesi (5–50 tCO₂eq con leak detector)'
        : 'Obbligo controllo perdite ogni 12 mesi (5–50 tCO₂eq)',
    };
  }
  if (tco2Num < 500) {
    return {
      required: true,
      months: leakDetector ? 12 : 6,
      label: leakDetector
        ? 'Obbligo controllo perdite ogni 12 mesi (50–500 tCO₂eq con leak detector)'
        : 'Obbligo controllo perdite ogni 6 mesi (50–500 tCO₂eq)',
    };
  }
  return {
    required: true,
    months: leakDetector ? 6 : 3,
    label: 'Obbligo controllo perdite ogni 6 mesi + sistema rilevamento fughe obbligatorio (≥ 500 tCO₂eq)',
  };
}

export function createEmptyFgasApparecchio(index = 1, overrides = {}) {
  return {
    id: makeId('fgapp'),
    sigla: `APP ${index}`,
    codice_univoco_banca_dati: '',
    tipologia_apparecchiatura: TIPOLOGIE_APPARECCHIATURA_FGAS[0],
    fabbricante: '',
    modello: '',
    matricola: '',
    anno_costruzione: '',
    ermeticamente_sigillata: false,
    sistema_rilevamento_perdite: false,

    fluido_frigorigeno: 'R32',
    gwp: '675',
    kg_presenti: '',
    kg_aggiunti: '',
    origine_gas_aggiunto: ORIGINI_GAS_AGGIUNTO[0],
    fornito_da_terzi: false,
    kg_recuperati: '',
    destinazione_gas_recuperato: DESTINAZIONI_GAS_RECUPERATO[0],

    esito_controllo_perdite: '',
    causa_perdita: '',
    note_apparecchio: '',
    ...overrides,
  };
}

export function createEmptyFgas(schedaNumber = '1') {
  const now = new Date().toISOString();
  const certs = loadFgasCertDefaults();

  return {
    id: makeId('fgas'),
    scheda_number: String(schedaNumber || '1'),
    tipo_intervento: 'installazione',
    data_intervento: todayIso(),

    // Riferimenti interni
    source_libretto_id: '',
    source_libretto_number: '',
    source_intervento_id: '',
    source_intervento_number: '',
    codice_catasto: '',

    // Estremi documento di vendita / intervento (richiesti da bancadati.fgas.it)
    documento_tipo: 'Fattura',
    documento_numero: '',
    documento_data: '',

    // Operatore (Proprietario / Gestore impianto)
    operatore: {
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

    // Luogo di installazione
    same_luogo: true,
    luogo: {
      indirizzo: '',
      civico: '',
      scala: '',
      piano: '',
      interno: '',
      cap: '',
      comune: '',
      provincia: 'RM',
    },

    // Apparecchiature coperte dalla comunicazione
    apparecchi: [createEmptyFgasApparecchio(1)],

    // Impresa e Tecnico certificati F-Gas
    certificato_impresa: certs.certificato_impresa,
    patentino_tecnico: certs.patentino_tecnico,
    tecnico_nome: certs.tecnico_nome,

    // Stato trasmissione Banca Dati F-Gas
    trasmessa: false,
    data_trasmissione: '',
    numero_pratica_banca_dati: '',
    note_generali: '',

    created_at: now,
    updated_at: now,
  };
}

/** Genera una Scheda F-Gas precompilata da un Libretto Impianto (importa tutte le macchine frigo/PdC). */
export function createFgasFromLibretto(libretto, nextNumber = '1') {
  const base = createEmptyFgas(nextNumber);
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const macchine = Array.isArray(libretto?.macchine_frigo) ? libretto.macchine_frigo : [];

  const apparecchi =
    macchine.length > 0
      ? macchine.map((m, idx) => {
          const gasKey = String(m.fluido_frigorigeno || '')
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
          const gwp = m.gwp || (GWP_FGAS_MAP[gasKey] ? String(GWP_FGAS_MAP[gasKey]) : '');
          const isWaterHeater = /scaldacqua|acs|boil/i.test(`${m.note || ''} ${m.modello || ''}`);
          const isPdc =
            String(m.fluido_utenze || '').toLowerCase() === 'acqua' ||
            Boolean(m.potenza_termica_kw);

          return createEmptyFgasApparecchio(idx + 1, {
            sigla: m.sigla || `GF ${idx + 1}`,
            tipologia_apparecchiatura: isWaterHeater
              ? 'Scaldacqua a pompa di calore'
              : isPdc
                ? 'Pompa di calore fissa'
                : 'Apparecchiatura fissa di condizionamento d’aria',
            fabbricante: m.fabbricante || '',
            modello: m.modello || '',
            matricola: m.matricola || '',
            anno_costruzione: m.anno_fabbricazione || '',
            ermeticamente_sigillata: isWaterHeater,
            fluido_frigorigeno: m.fluido_frigorigeno || 'R32',
            gwp,
            kg_presenti: m.carica_refrigerante_kg || '',
            esito_controllo_perdite: 'non_applicabile',
            note_apparecchio: m.note || '',
          });
        })
      : [createEmptyFgasApparecchio(1)];

  const respFallback =
    !resp.ragione_sociale && !resp.cognome && !resp.nome
      ? libretto?.committente_nome || ''
      : '';

  return {
    ...base,
    tipo_intervento:
      libretto?.tipologia_intervento === 'nuova_installazione' ||
      libretto?.tipologia_intervento === 'sostituzione_generatore'
        ? 'installazione'
        : 'manutenzione_riparazione',
    data_intervento: libretto?.date || todayIso(),
    source_libretto_id: libretto?.id || '',
    source_libretto_number: libretto?.libretto_number || '',
    codice_catasto: libretto?.codice_catasto || '',
    operatore: {
      ragione_sociale: resp.ragione_sociale || respFallback,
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
    same_luogo: false,
    luogo: {
      indirizzo: ub.indirizzo || '',
      civico: ub.civico || '',
      scala: ub.scala || '',
      piano: ub.piano || '',
      interno: ub.interno || '',
      cap: ub.cap || '',
      comune: ub.comune || '',
      provincia: ub.provincia || 'RM',
    },
    apparecchi,
  };
}

/** Genera una Scheda F-Gas precompilata da un Rapporto di Intervento. */
export function createFgasFromIntervento(intervento, nextNumber = '1') {
  const base = createEmptyFgas(nextNumber);
  const comm = intervento?.committente || {};
  const ub = intervento?.ubicazione || {};
  const app = intervento?.apparecchio || {};
  const fg = intervento?.fgas || {};

  const isCompany = /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|condominio|studio|impresa|ditta|immobiliare)\b/i.test(
    comm.nome || '',
  );
  const parts = String(comm.nome || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const causaleLow = String(fg.causale || '').toLowerCase();
  const tipoIntervento = causaleLow.includes('smantellamento')
    ? 'smantellamento'
    : causaleLow.includes('solo controllo')
      ? 'controllo_perdite'
      : causaleLow.includes('prima carica')
        ? 'installazione'
        : 'manutenzione_riparazione';

  const gasKey = String(fg.fluido || 'R32')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  return {
    ...base,
    tipo_intervento: tipoIntervento,
    data_intervento: intervento?.date || todayIso(),
    source_libretto_id: intervento?.source_libretto_id || '',
    source_libretto_number: intervento?.source_libretto_number || '',
    source_intervento_id: intervento?.id || '',
    source_intervento_number: intervento?.rapporto_number || '',
    codice_catasto: intervento?.codice_catasto || '',
    tecnico_nome: intervento?.tecnico_nome || base.tecnico_nome,
    patentino_tecnico: fg.patentino_fgas || base.patentino_tecnico,
    trasmessa: Boolean(fg.trasmesso_banca_dati),
    operatore: {
      ragione_sociale: isCompany ? comm.nome || '' : '',
      nome: !isCompany && parts.length >= 2 ? parts[0] : '',
      cognome: !isCompany ? (parts.length >= 2 ? parts.slice(1).join(' ') : comm.nome || '') : '',
      codice_fiscale: comm.p_iva_cf || '',
      p_iva: comm.p_iva_cf || '',
      indirizzo: comm.indirizzo || '',
      cap: comm.cap || '',
      comune: comm.comune || '',
      provincia: comm.provincia || 'RM',
      telefono: comm.telefono || '',
      email: comm.email || '',
    },
    same_luogo: Boolean(intervento?.same_ubicazione),
    luogo: {
      indirizzo: ub.indirizzo || comm.indirizzo || '',
      civico: ub.civico || '',
      scala: ub.scala || '',
      piano: ub.piano || '',
      interno: ub.interno || '',
      cap: comm.cap || '',
      comune: ub.comune || comm.comune || '',
      provincia: ub.provincia || comm.provincia || 'RM',
    },
    apparecchi: [
      createEmptyFgasApparecchio(1, {
        sigla: 'APP 1',
        tipologia_apparecchiatura: /pompa di calore/i.test(app.tipo || '')
          ? 'Pompa di calore fissa'
          : 'Apparecchiatura fissa di condizionamento d’aria',
        fabbricante: app.marca || '',
        modello: app.modello || '',
        matricola: app.matricola || '',
        anno_costruzione: app.anno || '',
        fluido_frigorigeno: fg.fluido || 'R32',
        gwp: fg.gwp || String(GWP_FGAS_MAP[gasKey] || '675'),
        kg_presenti: fg.carica_totale_kg || '',
        kg_aggiunti: fg.kg_aggiunti || '',
        fornito_da_terzi: Boolean(fg.fornito_da_terzi),
        kg_recuperati: fg.kg_recuperati || '',
        esito_controllo_perdite:
          intervento?.controlli?.assenza_perdite_fgas === 'si' ? 'nessuna_perdita' : '',
        note_apparecchio: intervento?.titolo_intervento || '',
      }),
    ],
    note_generali: intervento?.lavoro_eseguito || '',
  };
}

export function getFgasOperatorDisplay(op = {}) {
  const fullName = [op.cognome, op.nome].filter(Boolean).join(' ');
  if (op.ragione_sociale && fullName) return `${op.ragione_sociale} (${fullName})`;
  return op.ragione_sociale || fullName || '';
}

export function getFgasLocationDisplay(scheda) {
  if (scheda?.same_luogo) {
    const o = scheda?.operatore || {};
    return [o.indirizzo, o.cap, o.comune, o.provincia ? `(${o.provincia})` : '']
      .filter(Boolean)
      .join(' ');
  }
  const l = scheda?.luogo || {};
  const civ = l.civico ? (/^(s\.?n\.?c|n°)/i.test(l.civico) ? l.civico : `n° ${l.civico}`) : '';
  return [l.indirizzo, civ, l.cap, l.comune, l.provincia ? `(${l.provincia})` : '']
    .filter(Boolean)
    .join(' ');
}

/** Genera un riepilogo testuale ordinato pronto da trascrivere su bancadati.fgas.it. */
export function buildFgasPortalClipboardText(scheda) {
  const tipoLabel =
    TIPI_INTERVENTO_FGAS.find((t) => t.id === scheda.tipo_intervento)?.label ||
    scheda.tipo_intervento;
  const deadline = computeFgasDeadlineInfo(scheda.data_intervento, scheda.trasmessa);
  const op = scheda.operatore || {};

  const lines = [
    `=== SCHEDA BANCA DATI F-GAS (N° ${scheda.scheda_number || '—'}) ===`,
    `Tipo intervento: ${tipoLabel}`,
    `Data intervento: ${formatDate(scheda.data_intervento) || '—'} (Scadenza 30gg: ${
      formatDate(deadline.deadlineIso) || '—'
    })`,
    `Documento fiscale: ${scheda.documento_tipo || 'Fattura'} n° ${
      scheda.documento_numero || '—'
    } del ${formatDate(scheda.documento_data) || '—'}`,
    '',
    `OPERATORE: ${getFgasOperatorDisplay(op) || '—'}`,
    `CF / P.IVA: ${op.p_iva || op.codice_fiscale || '—'}`,
    `Sito installazione: ${getFgasLocationDisplay(scheda) || '—'}`,
    `Contatti: ${[op.telefono, op.email].filter(Boolean).join(' · ') || '—'}`,
    '',
    `IMPRESA / TECNICO: Cert. Impresa ${scheda.certificato_impresa || '—'} | Patentino ${
      scheda.patentino_tecnico || '—'
    } (${scheda.tecnico_nome || '—'})`,
  ];

  (scheda.apparecchi || []).forEach((a, idx) => {
    const tco2Pres = calcFgasTco2(a.kg_presenti, a.fluido_frigorigeno, a.gwp);
    const tco2Add = calcFgasTco2(a.kg_aggiunti, a.fluido_frigorigeno, a.gwp);
    lines.push(
      '',
      `--- APPARECCHIO ${idx + 1} (${a.sigla || `APP ${idx + 1}`}) ---`,
      `Tipologia: ${a.tipologia_apparecchiatura}`,
      `Marca / Modello / Matricola: ${a.fabbricante || '—'} / ${a.modello || '—'} / ${
        a.matricola || '—'
      }`,
      `Anno: ${a.anno_costruzione || '—'} | Ermetica: ${
        a.ermeticamente_sigillata ? 'Sì' : 'No'
      } | Leak Detector: ${a.sistema_rilevamento_perdite ? 'Sì' : 'No'}`,
      `Gas: ${a.fluido_frigorigeno || '—'} (GWP ${a.gwp || '—'})`,
      `Carica presente: ${a.kg_presenti || '0'} kg${tco2Pres.text ? ` (${tco2Pres.text} tCO2eq)` : ''}`,
      `Gas aggiunto: ${a.kg_aggiunti || '0'} kg${tco2Add.text ? ` (${tco2Add.text} tCO2eq)` : ''} [${
        a.origine_gas_aggiunto || 'Vergine'
      }${a.fornito_da_terzi ? ' - FORNITO DA TERZI' : ''}]`,
      `Gas recuperato: ${a.kg_recuperati || '0'} kg [${a.destinazione_gas_recuperato || '—'}]`,
    );
  });

  return lines.join('\n');
}

/* ---------------- Archivio Supabase + fallback localStorage ---------------- */
let lastFgasSyncError = '';

export function getLastFgasSyncError() {
  return lastFgasSyncError;
}

function readLocalFgas() {
  try {
    const raw = window.localStorage.getItem(FGAS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalFgas(list) {
  try {
    window.localStorage.setItem(FGAS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function computeNextFgasNumber(list = []) {
  let max = 0;
  list.forEach((item) => {
    const match = String(item?.scheda_number || '').trim().match(/^(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  });
  return String(max + 1);
}

export async function getSavedFgasList() {
  const localList = readLocalFgas();
  const localOnly = localList.filter((item) => item?._localOnly);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('schede_fgas')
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

        writeLocalFgas(merged);
        return merged;
      }

      if (error) {
        lastFgasSyncError = error.message || 'Errore lettura Supabase';
      }
    } catch (err) {
      lastFgasSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return localList;
}

export async function saveFgasToArchive(scheda) {
  const now = new Date().toISOString();
  lastFgasSyncError = '';

  const entry = {
    ...scheda,
    id: scheda.id || makeId('fgas'),
    created_at: scheda.created_at || now,
    updated_at: now,
  };

  if (entry.certificato_impresa || entry.patentino_tecnico || entry.tecnico_nome) {
    saveFgasCertDefaults({
      certificato_impresa: entry.certificato_impresa,
      patentino_tecnico: entry.patentino_tecnico,
      tecnico_nome: entry.tecnico_nome,
    });
  }

  let cloudOk = false;

  if (supabase) {
    try {
      const loc = getFgasLocationDisplay(entry);
      const opName = getFgasOperatorDisplay(entry.operatore);
      const deadline = computeFgasDeadlineInfo(entry.data_intervento, entry.trasmessa);
      const { _localOnly, ...cleanEntry } = entry;

      const { error } = await supabase.from('schede_fgas').upsert(
        {
          id: cleanEntry.id,
          scheda_number: String(cleanEntry.scheda_number || '').trim(),
          intervention_type: String(cleanEntry.tipo_intervento || ''),
          intervention_date: String(cleanEntry.data_intervento || ''),
          deadline_date: String(deadline.deadlineIso || ''),
          operator_name: opName.trim(),
          location: loc,
          transmitted: Boolean(cleanEntry.trasmessa),
          portal_code: String(cleanEntry.numero_pratica_banca_dati || '').trim(),
          data: cleanEntry,
          created_at: cleanEntry.created_at,
          updated_at: cleanEntry.updated_at,
        },
        { onConflict: 'id' },
      );

      if (error) {
        lastFgasSyncError = error.message || 'Salvataggio locale (tabella cloud non attiva)';
      } else {
        cloudOk = true;
      }
    } catch (err) {
      lastFgasSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  const localEntry = { ...entry, _localOnly: !cloudOk };
  const currentLocal = readLocalFgas();
  const idx = currentLocal.findIndex((item) => item.id === localEntry.id);
  if (idx >= 0) currentLocal[idx] = localEntry;
  else currentLocal.unshift(localEntry);

  const sortedLocal = [...currentLocal].sort((a, b) =>
    String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
  );
  writeLocalFgas(sortedLocal);

  if (cloudOk) {
    return await getSavedFgasList();
  }
  return sortedLocal;
}

export async function deleteFgasFromArchive(fgasId) {
  lastFgasSyncError = '';
  const nextLocal = readLocalFgas().filter((item) => item.id !== fgasId);
  writeLocalFgas(nextLocal);

  if (supabase) {
    try {
      const { error } = await supabase.from('schede_fgas').delete().eq('id', fgasId);
      if (!error) return await getSavedFgasList();
      lastFgasSyncError = error.message || 'Errore eliminazione Supabase';
    } catch (err) {
      lastFgasSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return nextLocal;
}