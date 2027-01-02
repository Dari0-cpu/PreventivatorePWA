// Scheda Banca Dati F-Gas: dati e regole. Campi e stampa stanno in schema.js e print.jsx;
// l'archivio è il repository condiviso (core/data).
import { GWP_MAP, TERZO_RESPONSABILE_CRIMA, parseKw } from '../libretto/model';
import { formatDate, todayIso } from '../../lib/format';
import { makeId } from '../../core/id';

export const FGAS_TABLE = 'schede_fgas';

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
  { id: 'manutenzione_riparazione', label: 'Manutenzione' },
  { id: 'riparazione', label: 'Riparazione' },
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

/** Codici del portale (gli stessi del libretto: E.1, E.2…). */
export const DESTINAZIONI_USO_PORTALE = [
  { value: 'E.1', label: 'E.1 Residenza' },
  { value: 'E.2', label: 'E.2 Uffici' },
  { value: 'E.3', label: 'E.3 Ospedali e cliniche' },
  { value: 'E.4', label: 'E.4 Attività ricreative e di culto' },
  { value: 'E.5', label: 'E.5 Attività commerciali' },
  { value: 'E.6', label: 'E.6 Attività sportive' },
  { value: 'E.7', label: 'E.7 Scuole' },
  { value: 'E.8', label: 'E.8 Industria e artigianato' },
  { value: 'A', label: 'Altro' },
];

export const PROFILI_OPERATORE = [
  { value: '1', label: 'Privato' },
  { value: '2', label: 'Ente pubblico' },
  { value: '3', label: 'Impresa' },
  { value: '4', label: 'Altro (condominio, studio, associazione)' },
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
  tecnico_cf: TERZO_RESPONSABILE_CRIMA.codice_fiscale,
};

export function loadFgasCertDefaults() {
  try {
    const raw = window.localStorage.getItem(FGAS_CERT_DEFAULTS_KEY);
    if (!raw) return { ...DEFAULT_FGAS_CERTS };
    const parsed = JSON.parse(raw) || {};
    const tecnico_nome = parsed.tecnico_nome || DEFAULT_FGAS_CERTS.tecnico_nome;
    return {
      certificato_impresa: parsed.certificato_impresa || '',
      patentino_tecnico: parsed.patentino_tecnico || '',
      tecnico_nome,
      tecnico_cf: parsed.tecnico_cf || (tecnico_nome === DEFAULT_FGAS_CERTS.tecnico_nome ? DEFAULT_FGAS_CERTS.tecnico_cf : ''),
    };
  } catch {
    return { ...DEFAULT_FGAS_CERTS };
  }
}

/** Numeri di prova ("PR-DEMO-0001", "FGAS-IMP-DEMO-01"): il portale li cerca nel Registro e li rifiuta. */
export const certificatoFinto = (v) => /demo|esempio|prova|test|xxx|\.\.\./i.test(String(v ?? '')) || (String(v ?? '').trim() !== '' && !/\d/.test(v));
const certVero = (v) => (v && !certificatoFinto(v) ? v : '');

/** Un dato vuoto o finto non cancella il predefinito: le schede vecchie non hanno tutti i campi. */
export function saveFgasCertDefaults(certs) {
  const old = loadFgasCertDefaults();
  const tecnico_nome = certs?.tecnico_nome || old.tecnico_nome;
  const same = tecnico_nome === old.tecnico_nome;
  try {
    window.localStorage.setItem(
      FGAS_CERT_DEFAULTS_KEY,
      JSON.stringify({
        certificato_impresa: certVero(certs?.certificato_impresa) || old.certificato_impresa,
        patentino_tecnico: certVero(certs?.patentino_tecnico) || (same ? old.patentino_tecnico : ''),
        tecnico_nome,
        tecnico_cf: certs?.tecnico_cf || (same ? old.tecnico_cf : ''),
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
    data_installazione: '',
    num_circuiti: '1',
    circuito_numero: '',
    ermeticamente_sigillata: false,
    sistema_rilevamento_perdite: false,

    fluido_frigorigeno: 'R32',
    gwp: '675',
    kg_presenti: '',
    carico_massimo_kg: '',
    kg_aggiunti: '',
    origine_gas_aggiunto: ORIGINI_GAS_AGGIUNTO[0],
    gas_impianto_nome: '',
    gas_impianto_comune: '',
    fornito_da_terzi: false,
    kg_recuperati: '',
    destinazione_gas_recuperato: DESTINAZIONI_GAS_RECUPERATO[0],

    esito_controllo_perdite: '',
    causa_perdita: '',
    note_apparecchio: '',
    ...overrides,
  };
}

/** Scheda nuova, senza id né numero: li assegna il primo salvataggio. */
export function createEmptyFgas() {
  const certs = loadFgasCertDefaults();

  return {
    scheda_number: '',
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
    venduta_da_noi: false,

    // Operatore (Proprietario / Gestore impianto)
    operatore: {
      profilo: '',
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
    destinazione_uso: '',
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
    tecnico_cf: certs.tecnico_cf,

    // Stato trasmissione Banca Dati F-Gas
    esportata_il: '', // giorno in cui è finita in un file per il portale
    trasmessa: false,
    data_trasmissione: '',
    numero_pratica_banca_dati: '',
    note_generali: '',
  };
}

/** Genera una Scheda F-Gas precompilata da un Libretto Impianto (importa tutte le macchine frigo/PdC). */
export function createFgasFromLibretto(libretto) {
  const base = createEmptyFgas();
  const ub = libretto?.ubicazione || {};
  // Con il Terzo Responsabile (noi) l'operatore resta il committente, non la nostra impresa
  const resp = libretto?.responsabile?.qualifica === 'terzo_responsabile' ? {} : libretto?.responsabile || {};
  const isNuova = ['nuova_installazione', 'sostituzione_generatore'].includes(libretto?.tipologia_intervento);
  const macchine = Array.isArray(libretto?.macchine_frigo) ? libretto.macchine_frigo : [];

  const apparecchi =
    macchine.length > 0
      ? macchine.flatMap((m, idx) => {
          const gasKey = String(m.fluido_frigorigeno || '')
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
          const gwp = m.gwp || (GWP_FGAS_MAP[gasKey] ? String(GWP_FGAS_MAP[gasKey]) : '');
          const isWaterHeater = /scaldacqua|acs|boil/i.test(`${m.note || ''} ${m.modello || ''}`);
          const isPdc =
            String(m.fluido_utenze || '').toLowerCase() === 'acqua' ||
            Boolean(m.potenza_termica_kw);

          const circuiti = Math.min(9, Math.max(1, Number.parseInt(m.num_circuiti, 10) || 1));
          const dati = {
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
            // Uguale alla data del libretto = valore proposto dall'app, non la vera data dell'impianto esistente
            data_installazione: !isNuova && m.data_installazione !== libretto.date ? formatDate(m.data_installazione) : '',
            num_circuiti: String(circuiti),
            ermeticamente_sigillata: isWaterHeater,
            fluido_frigorigeno: m.fluido_frigorigeno || 'R32',
            gwp,
            kg_presenti: m.carica_refrigerante_kg || '',
            esito_controllo_perdite: 'non_applicabile',
            note_apparecchio: m.note || '',
          };
          if (circuiti === 1) return [createEmptyFgasApparecchio(idx + 1, dati)];
          // Il portale vuole una riga per circuito: i kg di ciascuno il libretto non li ha
          return Array.from({ length: circuiti }, (_, c) =>
            createEmptyFgasApparecchio(idx + 1, {
              ...dati,
              sigla: `${dati.sigla} · circuito ${c + 1}`,
              circuito_numero: String(c + 1),
              kg_presenti: '',
              note_apparecchio: [`Carica totale macchina: ${dati.kg_presenti || '—'} kg`, dati.note_apparecchio].filter(Boolean).join(' · '),
            }),
          );
        })
      : [createEmptyFgasApparecchio(1)];

  const respFallback =
    !resp.ragione_sociale && !resp.cognome && !resp.nome
      ? libretto?.committente_nome || ''
      : '';

  return {
    ...base,
    tipo_intervento: isNuova ? 'installazione' : 'manutenzione_riparazione',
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
    destinazione_uso: String(ub.destinazione_uso || '').match(/^E\.\d/)?.[0] || '',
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
export function createFgasFromIntervento(intervento) {
  const base = createEmptyFgas();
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

/** Genera una Scheda F-Gas (smantellamento) dai RAEE ritirati con gas. */
export function createFgasFromRaee(sourceRaee) {
  const fresh = createEmptyFgas();
  return {
    ...fresh,
    tipo_intervento: 'smantellamento',
    data_intervento: sourceRaee.date || todayIso(),
    operatore: {
      ...fresh.operatore,
      ragione_sociale: sourceRaee.cliente?.nome || '',
      p_iva: sourceRaee.cliente?.p_iva_cf || '',
      indirizzo: sourceRaee.cliente?.indirizzo || '',
      cap: sourceRaee.cliente?.cap || '',
      comune: sourceRaee.cliente?.comune || '',
      provincia: sourceRaee.cliente?.provincia || 'RM',
      telefono: sourceRaee.cliente?.telefono || '',
    },
    note_generali: `Smantellamento collegato a DDT RAEE N° ${sourceRaee.ddt_number || '—'}`,
  };
}

/** Colonne "denormalizzate" della tabella `schede_fgas`. */
export function fgasToRow(scheda) {
  const text = (v) => String(v ?? '').trim();
  return {
    scheda_number: text(scheda.scheda_number),
    intervention_type: text(scheda.tipo_intervento),
    intervention_date: text(scheda.data_intervento),
    deadline_date: computeFgasDeadlineInfo(scheda.data_intervento, scheda.trasmessa).deadlineIso,
    operator_name: getFgasOperatorDisplay(scheda.operatore || {}).trim(),
    location: getFgasLocationDisplay(scheda),
    transmitted: Boolean(scheda.trasmessa),
    portal_code: text(scheda.numero_pratica_banca_dati),
  };
}

/** Testo su cui cerca la ricerca dell'archivio. */
export function fgasSearchText(s) {
  return [
    s.scheda_number,
    s.numero_pratica_banca_dati,
    s.operatore?.ragione_sociale,
    s.operatore?.cognome,
    s.luogo?.indirizzo,
    s.luogo?.comune,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/** Scheda senza dati inseriti: non vale una bozza. */
export function isFgasBlank(s) {
  const op = s?.operatore || {};
  return !(
    op.ragione_sociale ||
    op.cognome ||
    op.nome ||
    s?.luogo?.indirizzo ||
    s?.source_libretto_id ||
    s?.source_intervento_id ||
    (s?.apparecchi || []).some((a) => a.fabbricante || a.modello || a.matricola || a.kg_presenti)
  );
}
