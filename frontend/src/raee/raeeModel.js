// frontend/src/raee/raeeModel.js
import { supabase } from '../lib/supabase';
import { formatDate, todayIso } from '../lib/format';
import { makeId } from '../quote/quoteModel';

const RAEE_STORAGE_KEY = 'crima_pratiche_raee_v1';
const RAEE_DEFAULTS_KEY = 'crima_raee_defaults_v1';

export const REGIMI_RAEE = [
  {
    id: 'semplificato_1c1',
    label: 'Semplificato "1 contro 1" (DDT — Esonero RENTRI)',
    short: '1c1 Semplificato (DDT)',
    desc: 'Art. 11 D.Lgs. 49/2014 (L. 166/2024 & L. 147/2025) — Ritiro vecchio a fronte di vendita/installazione nuovo. Richiede iscrizione CdC RAEE (D6).',
  },
  {
    id: 'ordinario_rentri',
    label: 'Ordinario / RENTRI (xFIR Digitale)',
    short: 'Ordinario RENTRI (xFIR)',
    desc: 'D.Lgs. 152/2006 & D.M. 59/2023 — Smantellamento senza fornitura del nuovo o gestione fuori semplificata. Richiede xFIR e registro RENTRI.',
  },
];

export const ORIGINI_RAEE = [
  {
    id: 'domestico',
    label: 'RAEE Domestico (privato / assimilabile)',
    destHint: 'Conferibile a Centro di Raccolta comunale (CdR) o impianto autorizzato.',
  },
  {
    id: 'professionale',
    label: 'RAEE Professionale (azienda / ufficio / negozio)',
    destHint: 'NON conferibile al CdR comunale: conferire solo a impianto autorizzato / Sistema Collettivo.',
  },
];

export const FASI_TRASPORTO_RAEE = [
  {
    id: 'cliente_to_d6',
    label: 'Fase 1: Domicilio Cliente → Deposito Preliminare (D6)',
    short: 'Cliente → Deposito D6',
  },
  {
    id: 'cliente_to_cdr',
    label: 'Fase 2: Domicilio Cliente → CdR / Impianto Autorizzato (diretto)',
    short: 'Cliente → CdR / Impianto',
  },
  {
    id: 'd6_to_cdr',
    label: 'Fase 3: Deposito Preliminare (D6) → CdR / Impianto Autorizzato',
    short: 'Deposito D6 → CdR / Impianto',
  },
];

export const STATI_PRATICA_RAEE = [
  { id: 'in_deposito_d6', label: 'In Deposito Preliminare (D6)' },
  { id: 'conferito', label: 'Conferito a CdR / Impianto ✓' },
  { id: 'rentri_aperto', label: 'RENTRI xFIR emesso (in attesa 4ª copia)' },
  { id: 'rentri_chiuso', label: 'RENTRI chiuso (4ª copia ricevuta ✓)' },
];

export const RAGGRUPPAMENTI_RAEE = {
  R1: {
    code: 'R1',
    name: 'R1 — Freddo e Clima (scambio temperatura con fluidi)',
    eerDomestico: '20 01 23*',
    eerProfessionale: '16 02 11*',
    hp: 'HP14',
    pericoloso: true,
    hasFgas: true,
  },
  R2: {
    code: 'R2',
    name: 'R2 — Altri Grandi Bianchi (es. scaldacqua elettrici)',
    eerDomestico: '20 01 36',
    eerProfessionale: '16 02 14',
    hp: '',
    pericoloso: false,
    hasFgas: false,
  },
  R4: {
    code: 'R4',
    name: 'R4 — PED / Caldaie, Stufe, Pompe, Termostati, Elettronica',
    eerDomestico: '20 01 36',
    eerProfessionale: '16 02 14',
    hp: '',
    pericoloso: false,
    hasFgas: false,
  },
};

export const PRESET_APPARECCHI_RAEE = [
  {
    label: 'Climatizzatore Split (UE + UI)',
    raggruppamento: 'R1',
    descrizione: 'Climatizzatore fisso (Unità esterna + Unità interna)',
    peso_kg: '38',
  },
  {
    label: 'Solo Unità Esterna Clima / PdC',
    raggruppamento: 'R1',
    descrizione: 'Unità esterna climatizzatore / pompa di calore',
    peso_kg: '32',
  },
  {
    label: 'Pompa di Calore / Chiller / VRF',
    raggruppamento: 'R1',
    descrizione: 'Gruppo pompa di calore aria-acqua / unità esterna VRF',
    peso_kg: '85',
  },
  {
    label: 'Scaldacqua a Pompa di Calore',
    raggruppamento: 'R1',
    descrizione: 'Scaldacqua a pompa di calore (con circuito frigorifero)',
    peso_kg: '75',
  },
  {
    label: 'Scaldacqua Elettrico (Boiler)',
    raggruppamento: 'R2',
    descrizione: 'Scaldacqua elettrico ad accumulo',
    peso_kg: '25',
  },
  {
    label: 'Caldaia Murale a Gas',
    raggruppamento: 'R4',
    descrizione: 'Caldaia murale a gas fuori uso (con scheda elettronica)',
    peso_kg: '32',
  },
  {
    label: 'Caldaia a Basamento',
    raggruppamento: 'R4',
    descrizione: 'Caldaia a basamento fuori uso',
    peso_kg: '95',
  },
  {
    label: 'Circolatore / Centralina / Termostato',
    raggruppamento: 'R4',
    descrizione: 'Componenti elettrici / circolatore / termostato ambiente',
    peso_kg: '3',
  },
];

export const DEFAULT_RAEE_CONFIG = {
  codice_cdc_d6: '',
  deposito_d6_indirizzo: 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)',
  codice_rentri: '',
  targa_automezzo: '',
  conducente_nome: 'Mario Pimpini',
  cdr_nome_abituale: '',
  cdr_indirizzo_abituale: '',
  cdr_autorizzazione_abituale: '',
};

export function loadRaeeDefaults() {
  try {
    const raw = window.localStorage.getItem(RAEE_DEFAULTS_KEY);
    if (!raw) return { ...DEFAULT_RAEE_CONFIG };
    return { ...DEFAULT_RAEE_CONFIG, ...(JSON.parse(raw) || {}) };
  } catch {
    return { ...DEFAULT_RAEE_CONFIG };
  }
}

export function saveRaeeDefaults(cfg) {
  try {
    const clean = {
      codice_cdc_d6: cfg?.codice_cdc_d6 || '',
      deposito_d6_indirizzo: cfg?.deposito_d6_indirizzo || DEFAULT_RAEE_CONFIG.deposito_d6_indirizzo,
      codice_rentri: cfg?.codice_rentri || '',
      targa_automezzo: cfg?.targa_automezzo || '',
      conducente_nome: cfg?.conducente_nome || DEFAULT_RAEE_CONFIG.conducente_nome,
      cdr_nome_abituale: cfg?.cdr_nome_abituale || '',
      cdr_indirizzo_abituale: cfg?.cdr_indirizzo_abituale || '',
      cdr_autorizzazione_abituale: cfg?.cdr_autorizzazione_abituale || '',
    };
    window.localStorage.setItem(RAEE_DEFAULTS_KEY, JSON.stringify(clean));
  } catch {
    /* ignore */
  }
}

export function parseRaeeNum(val) {
  const n = Number.parseFloat(String(val ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function getAutoEerCode(raggruppamento = 'R1', origine = 'domestico', pericolosoExtra = false) {
  const info = RAGGRUPPAMENTI_RAEE[raggruppamento] || RAGGRUPPAMENTI_RAEE.R1;
  if (raggruppamento === 'R4' && pericolosoExtra) {
    return origine === 'professionale' ? '16 02 13*' : '20 01 35*';
  }
  return origine === 'professionale' ? info.eerProfessionale : info.eerDomestico;
}

export function getAutoHp(raggruppamento = 'R1', eerCode = '') {
  if (raggruppamento === 'R1' || String(eerCode).includes('23*') || String(eerCode).includes('11*')) {
    return 'HP14';
  }
  if (String(eerCode).includes('*')) return 'HP14';
  return '';
}

export function createEmptyRaeeItem(index = 1, origine = 'domestico', overrides = {}) {
  const ragg = overrides.raggruppamento || 'R1';
  const eer = overrides.codice_eer || getAutoEerCode(ragg, origine);
  return {
    id: makeId('rit'),
    raggruppamento: ragg,
    codice_eer: eer,
    caratteristica_hp: overrides.caratteristica_hp ?? getAutoHp(ragg, eer),
    descrizione: '',
    marca_modello: '',
    matricola: '',
    quantita: '1',
    peso_kg: '',
    integro: true,
    gas_recuperato: ragg === 'R1',
    apparecchio_nuovo_rif: '',
    ...overrides,
  };
}

export function createEmptyRaee(ddtNumber = '1') {
  const now = new Date().toISOString();
  const defs = loadRaeeDefaults();

  return {
    id: makeId('raee'),
    ddt_number: String(ddtNumber || '1'),
    date: todayIso(),
    ora_inizio_trasporto: '',

    // Normativa & stato
    regime: 'semplificato_1c1', // 'semplificato_1c1' | 'ordinario_rentri'
    origine: 'domestico', // 'domestico' | 'professionale'
    fase_trasporto: 'cliente_to_d6', // 'cliente_to_d6' | 'cliente_to_cdr' | 'd6_to_cdr'
    stato: 'in_deposito_d6', // 'in_deposito_d6' | 'conferito' | 'rentri_aperto' | 'rentri_chiuso'
    data_conferimento_finale: '',

    // Riferimenti interni
    source_libretto_id: '',
    source_libretto_number: '',
    source_intervento_id: '',
    source_intervento_number: '',
    rif_scheda_fgas: '',
    rif_fattura_nuovo: '',

    // Dati aziendali / deposito D6 / RENTRI (precompilati)
    codice_cdc_d6: defs.codice_cdc_d6,
    deposito_d6_indirizzo: defs.deposito_d6_indirizzo,
    codice_rentri: defs.codice_rentri,

    // Luogo di produzione / Cliente (dove viene ritirato il RAEE)
    cliente: {
      nome: '',
      p_iva_cf: '',
      indirizzo: '',
      cap: '',
      comune: '',
      provincia: 'RM',
      telefono: '',
      email: '',
    },
    same_luogo_ritiro: true,
    luogo_ritiro: {
      indirizzo: '',
      civico: '',
      comune: '',
      provincia: 'RM',
      cap: '',
    },

    // Destinatario finale (CdR comunale / Impianto autorizzato / Sistema Collettivo)
    destinatario: {
      nome: defs.cdr_nome_abituale,
      indirizzo: defs.cdr_indirizzo_abituale,
      autorizzazione: defs.cdr_autorizzazione_abituale,
      codice_identificativo: '',
    },

    // Trasporto
    trasporto: {
      eseguito_da: 'proprio', // 'proprio' | 'terzi'
      trasportatore_terzo: '',
      targa_automezzo: defs.targa_automezzo,
      conducente: defs.conducente_nome,
      portata_entro_3500: true,
    },

    // Tracciamento RENTRI (usato se regime === 'ordinario_rentri')
    rentri: {
      numero_xfir: '',
      numero_registro_cronologico: '',
      data_emissione_xfir: '',
      quarta_copia_ricevuta: false,
      data_quarta_copia: '',
      note_rentri: '',
    },

    // Elenco apparecchi ritirati
    items: [createEmptyRaeeItem(1, 'domestico')],

    // Note operative / stato integrità
    note: '',
    created_at: now,
    updated_at: now,
  };
}

/** Genera una pratica RAEE precompilata dal Libretto Impianto. */
export function createRaeeFromLibretto(libretto, nextNumber = '1') {
  const base = createEmptyRaee(nextNumber);
  const ub = libretto?.ubicazione || {};
  const resp = libretto?.responsabile || {};
  const fullResp = [resp.cognome, resp.nome].filter(Boolean).join(' ');
  const isCompany = Boolean(resp.ragione_sociale || resp.p_iva);
  const origine = isCompany ? 'professionale' : 'domestico';
  const clientName = libretto?.committente_nome || resp.ragione_sociale || fullResp || '';

  const hasFrigo = (libretto?.macchine_frigo || []).length > 0;
  const hasCaldaia = (libretto?.caldaie || []).length > 0;
  const items = [];

  if (hasFrigo) {
    const first = libretto.macchine_frigo[0];
    items.push(
      createEmptyRaeeItem(1, origine, {
        raggruppamento: 'R1',
        descrizione: 'Vecchio climatizzatore / pompa di calore ritirato in sostituzione (1 contro 1)',
        apparecchio_nuovo_rif: [first?.fabbricante, first?.modello].filter(Boolean).join(' '),
        peso_kg: '38',
      }),
    );
  }
  if (hasCaldaia) {
    const firstC = libretto.caldaie[0];
    items.push(
      createEmptyRaeeItem(items.length + 1, origine, {
        raggruppamento: 'R4',
        descrizione: 'Vecchia caldaia ritirata in sostituzione (1 contro 1)',
        apparecchio_nuovo_rif: [firstC?.fabbricante, firstC?.modello].filter(Boolean).join(' '),
        peso_kg: '32',
      }),
    );
  }

  return {
    ...base,
    origine,
    source_libretto_id: libretto?.id || '',
    source_libretto_number: libretto?.libretto_number || '',
    cliente: {
      nome: clientName,
      p_iva_cf: resp.p_iva || resp.codice_fiscale || '',
      indirizzo: resp.indirizzo || [ub.indirizzo, ub.civico].filter(Boolean).join(' '),
      cap: resp.cap || ub.cap || '',
      comune: resp.comune || ub.comune || '',
      provincia: resp.provincia || ub.provincia || 'RM',
      telefono: resp.telefono || '',
      email: resp.email || '',
    },
    same_luogo_ritiro: false,
    luogo_ritiro: {
      indirizzo: ub.indirizzo || '',
      civico: ub.civico || '',
      comune: ub.comune || '',
      provincia: ub.provincia || 'RM',
      cap: ub.cap || '',
    },
    items: items.length > 0 ? items : [createEmptyRaeeItem(1, origine)],
  };
}

/** Genera una pratica RAEE precompilata da un Rapporto di Intervento. */
export function createRaeeFromIntervento(intervento, nextNumber = '1') {
  const base = createEmptyRaee(nextNumber);
  const comm = intervento?.committente || {};
  const ub = intervento?.ubicazione || {};
  const app = intervento?.apparecchio || {};
  const isCompany = /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|condominio|studio|impresa|ditta|immobiliare)\b/i.test(
    comm.nome || '',
  );
  const origine = isCompany ? 'professionale' : 'domestico';
  const isCaldaia = /caldaia|bruciatore/i.test(`${app.tipo || ''} ${intervento?.titolo_intervento || ''}`);
  const ragg = isCaldaia ? 'R4' : 'R1';

  return {
    ...base,
    origine,
    date: intervento?.date || todayIso(),
    source_libretto_id: intervento?.source_libretto_id || '',
    source_libretto_number: intervento?.source_libretto_number || '',
    source_intervento_id: intervento?.id || '',
    source_intervento_number: intervento?.rapporto_number || '',
    cliente: {
      nome: comm.nome || '',
      p_iva_cf: comm.p_iva_cf || '',
      indirizzo: comm.indirizzo || '',
      cap: comm.cap || '',
      comune: comm.comune || '',
      provincia: comm.provincia || 'RM',
      telefono: comm.telefono || '',
      email: comm.email || '',
    },
    same_luogo_ritiro: Boolean(intervento?.same_ubicazione),
    luogo_ritiro: {
      indirizzo: ub.indirizzo || comm.indirizzo || '',
      civico: ub.civico || '',
      comune: ub.comune || comm.comune || '',
      provincia: ub.provincia || comm.provincia || 'RM',
      cap: comm.cap || '',
    },
    items: [
      createEmptyRaeeItem(1, origine, {
        raggruppamento: ragg,
        descrizione:
          app.tipo || (ragg === 'R4' ? 'Caldaia ritirata fuori uso' : 'Climatizzatore / PdC ritirato fuori uso'),
        marca_modello: [app.marca, app.modello].filter(Boolean).join(' '),
        matricola: app.matricola || '',
        peso_kg: ragg === 'R4' ? '32' : '38',
      }),
    ],
    note: intervento?.titolo_intervento || '',
  };
}

export function getRaeeOriginLocation(raee) {
  if (raee?.fase_trasporto === 'd6_to_cdr') {
    return raee?.deposito_d6_indirizzo || DEFAULT_RAEE_CONFIG.deposito_d6_indirizzo;
  }
  if (raee?.same_luogo_ritiro) {
    const c = raee?.cliente || {};
    return [c.indirizzo, c.cap, c.comune, c.provincia ? `(${c.provincia})` : '']
      .filter(Boolean)
      .join(' ');
  }
  const l = raee?.luogo_ritiro || {};
  const civ = l.civico ? (/^(s\.?n\.?c|n°)/i.test(l.civico) ? l.civico : `n° ${l.civico}`) : '';
  return [l.indirizzo, civ, l.cap, l.comune, l.provincia ? `(${l.provincia})` : '']
    .filter(Boolean)
    .join(' ');
}

export function getRaeeDestinationLocation(raee) {
  if (raee?.fase_trasporto === 'cliente_to_d6') {
    return `Deposito Preliminare D6 — ${
      raee?.deposito_d6_indirizzo || DEFAULT_RAEE_CONFIG.deposito_d6_indirizzo
    }`;
  }
  const d = raee?.destinatario || {};
  return [d.nome, d.indirizzo].filter(Boolean).join(' — ');
}

export function computeRaeeTotals(raee) {
  const items = Array.isArray(raee?.items) ? raee.items : [];
  let totalQty = 0;
  let totalKg = 0;
  let hasR1 = false;
  const byGroup = { R1: 0, R2: 0, R4: 0 };

  items.forEach((it) => {
    const q = parseRaeeNum(it.quantita) || 0;
    const kg = parseRaeeNum(it.peso_kg) || 0;
    totalQty += q;
    totalKg += kg;
    if (it.raggruppamento === 'R1') hasR1 = true;
    if (byGroup[it.raggruppamento] !== undefined) {
      byGroup[it.raggruppamento] += kg;
    }
  });

  return {
    totalQty,
    totalKg: Math.round(totalKg * 10) / 10,
    hasR1,
    byGroup,
  };
}

/** Calcola lo stato della giacenza in Deposito D6 (soglie 3 mesi / 1 anno e 3.500 kg per raggruppamento). */
export function computeDepositStatus(raee) {
  if (!raee) return { status: 'neutral', label: '' };
  if (raee.regime === 'ordinario_rentri') {
    if (raee.stato === 'rentri_chiuso' || raee.rentri?.quarta_copia_ricevuta) {
      return { status: 'done', label: 'RENTRI chiuso (4ª copia ricevuta ✓)', daysInDeposit: 0 };
    }
    return {
      status: 'pending',
      label: raee.rentri?.numero_xfir
        ? `RENTRI xFIR ${raee.rentri.numero_xfir} — in attesa 4ª copia`
        : 'Regime RENTRI — emettere xFIR digitale sul portale',
      daysInDeposit: 0,
    };
  }

  if (raee.stato === 'conferito' || raee.data_conferimento_finale) {
    return {
      status: 'done',
      label: raee.data_conferimento_finale
        ? `Conferito il ${formatDate(raee.data_conferimento_finale)} ✓`
        : 'Conferito a CdR / Impianto ✓',
      daysInDeposit: 0,
    };
  }

  const today = new Date(`${todayIso()}T12:00:00`);
  const dRitiro = new Date(`${raee.date || todayIso()}T12:00:00`);
  const days = Number.isNaN(dRitiro.getTime())
    ? 0
    : Math.max(0, Math.round((today.getTime() - dRitiro.getTime()) / (1000 * 60 * 60 * 24)));

  if (days >= 330) {
    return {
      status: 'overdue',
      daysInDeposit: days,
      label: `URGENTE D6: in deposito da ${days} gg (limite massimo assoluto 1 anno!)`,
    };
  }
  if (days >= 80) {
    return {
      status: 'urgent',
      daysInDeposit: days,
      label: `In deposito D6 da ${days} gg (programmare conferimento trimestrale)`,
    };
  }
  return {
    status: 'pending',
    daysInDeposit: days,
    label: `In deposito D6 da ${days} gg (cadenza 3 mesi o 3.500 kg · max 1 anno)`,
  };
}

/** Calcola giacenza totale in Deposito D6 su tutto l'archivio (per controllo 3.500 kg/raggruppamento). */
export function computeArchiveDepositSummary(raees = []) {
  const inDeposit = { R1: 0, R2: 0, R4: 0, count: 0 };
  const yearTotals = { R1: 0, R2: 0, R4: 0, totalKg: 0, totalPieces: 0 };
  const currentYear = todayIso().slice(0, 4);

  (raees || []).forEach((r) => {
    const t = computeRaeeTotals(r);
    const isDeposito =
      r.regime !== 'ordinario_rentri' && r.stato === 'in_deposito_d6' && !r.data_conferimento_finale;

    if (isDeposito) {
      inDeposit.count += 1;
      inDeposit.R1 += t.byGroup.R1;
      inDeposit.R2 += t.byGroup.R2;
      inDeposit.R4 += t.byGroup.R4;
    }

    if (String(r.date || '').startsWith(currentYear)) {
      yearTotals.R1 += t.byGroup.R1;
      yearTotals.R2 += t.byGroup.R2;
      yearTotals.R4 += t.byGroup.R4;
      yearTotals.totalKg += t.totalKg;
      yearTotals.totalPieces += t.totalQty;
    }
  });

  return {
    inDeposit: {
      ...inDeposit,
      R1: Math.round(inDeposit.R1 * 10) / 10,
      R2: Math.round(inDeposit.R2 * 10) / 10,
      R4: Math.round(inDeposit.R4 * 10) / 10,
    },
    yearTotals: {
      ...yearTotals,
      R1: Math.round(yearTotals.R1 * 10) / 10,
      R2: Math.round(yearTotals.R2 * 10) / 10,
      R4: Math.round(yearTotals.R4 * 10) / 10,
      totalKg: Math.round(yearTotals.totalKg * 10) / 10,
    },
    currentYear,
  };
}

/** Genera riepilogo testuale pronto da copiare per portale CdC RAEE o RENTRI. */
export function buildRaeeClipboardText(raee) {
  const regLabel = REGIMI_RAEE.find((r) => r.id === raee.regime)?.short || raee.regime;
  const faseLabel =
    FASI_TRASPORTO_RAEE.find((f) => f.id === raee.fase_trasporto)?.short || raee.fase_trasporto;
  const totals = computeRaeeTotals(raee);

  const lines = [
    `=== PRATICA RAEE / DDT N° ${raee.ddt_number || '—'} (${formatDate(raee.date) || '—'}) ===`,
    `Regime: ${regLabel} | Origine: ${raee.origine === 'professionale' ? 'Professionale' : 'Domestico'}`,
    `Tratta: ${faseLabel}`,
    `Codice CdC RAEE (D6): ${raee.codice_cdc_d6 || '—'}${
      raee.codice_rentri ? ` | Cod. RENTRI: ${raee.codice_rentri}` : ''
    }`,
    `Luogo produzione/ritiro: ${getRaeeOriginLocation(raee) || '—'} (${raee.cliente?.nome || '—'})`,
    `Destinazione: ${getRaeeDestinationLocation(raee) || '—'}`,
    `Trasporto: Targa ${raee.trasporto?.targa_automezzo || '—'} · Conducente ${
      raee.trasporto?.conducente || '—'
    }`,
  ];

  if (raee.regime === 'ordinario_rentri') {
    lines.push(
      `RENTRI xFIR: ${raee.rentri?.numero_xfir || '—'} | Reg. Cronologico: ${
        raee.rentri?.numero_registro_cronologico || '—'
      } | 4ª copia: ${raee.rentri?.quarta_copia_ricevuta ? 'Ricevuta ✓' : 'In attesa'}`,
    );
  }

  lines.push('', `APPARECCHI RITIRATI (${totals.totalQty} pz · ${totals.totalKg} kg totali):`);
  (raee.items || []).forEach((it, idx) => {
    lines.push(
      `${idx + 1}. [${it.raggruppamento} · EER ${it.codice_eer}${
        it.caratteristica_hp ? ` ${it.caratteristica_hp}` : ''
      }] ${it.descrizione || 'RAEE'} ${it.marca_modello ? `(${it.marca_modello})` : ''} — ${
        it.quantita || 1
      } pz, ${it.peso_kg || '0'} kg`,
    );
  });

  return lines.join('\n');
}

/* ---------------- Archivio Supabase + fallback localStorage ---------------- */
let lastRaeeSyncError = '';

export function getLastRaeeSyncError() {
  return lastRaeeSyncError;
}

function readLocalRaees() {
  try {
    const raw = window.localStorage.getItem(RAEE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalRaees(list) {
  try {
    window.localStorage.setItem(RAEE_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function computeNextRaeeNumber(list = []) {
  let max = 0;
  list.forEach((item) => {
    const match = String(item?.ddt_number || '').trim().match(/^(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  });
  return String(max + 1);
}

export async function getSavedRaees() {
  const localList = readLocalRaees();
  const localOnly = localList.filter((item) => item?._localOnly);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('pratiche_raee')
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

        writeLocalRaees(merged);
        return merged;
      }

      if (error) {
        lastRaeeSyncError = error.message || 'Errore lettura Supabase';
      }
    } catch (err) {
      lastRaeeSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return localList;
}

export async function saveRaeeToArchive(raee) {
  const now = new Date().toISOString();
  lastRaeeSyncError = '';

  const entry = {
    ...raee,
    id: raee.id || makeId('raee'),
    created_at: raee.created_at || now,
    updated_at: now,
  };

  // Aggiorna automaticamente i predefiniti aziendali (CdC D6, RENTRI, targa, CdR)
  saveRaeeDefaults({
    codice_cdc_d6: entry.codice_cdc_d6,
    deposito_d6_indirizzo: entry.deposito_d6_indirizzo,
    codice_rentri: entry.codice_rentri,
    targa_automezzo: entry.trasporto?.targa_automezzo,
    conducente_nome: entry.trasporto?.conducente,
    cdr_nome_abituale: entry.destinatario?.nome,
    cdr_indirizzo_abituale: entry.destinatario?.indirizzo,
    cdr_autorizzazione_abituale: entry.destinatario?.autorizzazione,
  });

  let cloudOk = false;

  if (supabase) {
    try {
      const totals = computeRaeeTotals(entry);
      const originLoc = getRaeeOriginLocation(entry);
      const { _localOnly, ...cleanEntry } = entry;

      const { error } = await supabase.from('pratiche_raee').upsert(
        {
          id: cleanEntry.id,
          ddt_number: String(cleanEntry.ddt_number || '').trim(),
          regime: String(cleanEntry.regime || 'semplificato_1c1'),
          origin_type: String(cleanEntry.origine || 'domestico'),
          status: String(cleanEntry.stato || 'in_deposito_d6'),
          pickup_date: String(cleanEntry.date || ''),
          client_name: String(cleanEntry.cliente?.nome || '').trim(),
          location: originLoc,
          total_kg: totals.totalKg,
          xfir_code: String(cleanEntry.rentri?.numero_xfir || '').trim(),
          data: cleanEntry,
          created_at: cleanEntry.created_at,
          updated_at: cleanEntry.updated_at,
        },
        { onConflict: 'id' },
      );

      if (error) {
        lastRaeeSyncError = error.message || 'Salvataggio locale (tabella cloud non attiva)';
      } else {
        cloudOk = true;
      }
    } catch (err) {
      lastRaeeSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  const localEntry = { ...entry, _localOnly: !cloudOk };
  const currentLocal = readLocalRaees();
  const idx = currentLocal.findIndex((item) => item.id === localEntry.id);
  if (idx >= 0) currentLocal[idx] = localEntry;
  else currentLocal.unshift(localEntry);

  const sortedLocal = [...currentLocal].sort((a, b) =>
    String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
  );
  writeLocalRaees(sortedLocal);

  if (cloudOk) {
    return await getSavedRaees();
  }
  return sortedLocal;
}

export async function deleteRaeeFromArchive(raeeId) {
  lastRaeeSyncError = '';
  const nextLocal = readLocalRaees().filter((item) => item.id !== raeeId);
  writeLocalRaees(nextLocal);

  if (supabase) {
    try {
      const { error } = await supabase.from('pratiche_raee').delete().eq('id', raeeId);
      if (!error) return await getSavedRaees();
      lastRaeeSyncError = error.message || 'Errore eliminazione Supabase';
    } catch (err) {
      lastRaeeSyncError = err?.message || 'Errore connessione Supabase';
    }
  }

  return nextLocal;
}