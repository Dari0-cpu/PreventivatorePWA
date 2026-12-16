import { defineSchema } from '../../core/forms/schema';
import {
  CHECKLIST_T1_SEZ_F,
  COMBUSTIBILI_T1,
  CONTROLLI_T1_SEZ_B,
  CONTROLLI_T1_SEZ_D,
  QUALIFICHE_RESPONSABILE,
  TIPI_CONTROLLO_T1,
  TIPOLOGIE_GENERATORE_T1,
  TRATTAMENTI_ACQUA_T1,
  createEmptyRcee1,
} from './model';
import { Rcee1Print } from './print';

/**
 * RCEE Tipo 1 — Rapporto di controllo di efficienza energetica, gruppi termici (Allegato II,
 * D.M. 10/02/2014 · R.R. Lazio 30/2020). Un solo schema; le tre schede del modulo sono le sezioni
 * A–C, D, E–F del rapporto.
 *
 * I percorsi dei campi seguono il formato già salvato (ubicazione.indirizzo, doc_check.xxx,
 * gruppi_termici[].co_ppm...): i rapporti esistenti si aprono senza conversioni.
 * Un campo lasciato vuoto non è un errore: in stampa diventa uno spazio da compilare a penna.
 */

const BLANK = '____ (in loco)';
const TAB_AC = '1. Sez. A–C (Impianto)';
const TAB_D = '2. Sez. D (Controlli)';
const TAB_EF = '3. Sez. E–F (Fumi & Esito)';

const text = (id, label, extra = {}) => ({ id, type: 'text', label, ...extra });
const number = (id, label, extra = {}) => ({ id, type: 'number', label, ...extra });
const date = (id, label, extra = {}) => ({ id, type: 'date', label, now: false, ...extra });
const triState = (id, label, extra = {}) => ({ id, type: 'si_no_nc', label, wide: true, ...extra });
const yesNo = (id, label, extra = {}) => triState(id, label, { includeNc: false, wide: false, ...extra });

const CLIENT_KEYS = ['indirizzo', 'comune', 'cap', 'telefono', 'email', 'p_iva'];
const COMPANY_PATTERN = /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|immobiliare|condominio|soc\.|studio|impresa|ditta)\b/i;

/**
 * Cliente scelto dalla rubrica -> Responsabile dell'impianto. Un'azienda va in "Ragione sociale";
 * una persona si divide in nome e cognome (prima parola = nome, il resto = cognome).
 */
function responsabileFromClient(item, current = {}) {
  const rawName = String(item.name || '').trim();
  const isCompany = Boolean(item.vat || item.p_iva) || COMPANY_PATTERN.test(rawName);
  const parts = rawName.split(/\s+/).filter(Boolean);
  return {
    ...current,
    ragione_sociale: isCompany ? rawName : '',
    nome: !isCompany && parts.length >= 2 ? parts[0] : '',
    cognome: !isCompany ? (parts.length >= 2 ? parts.slice(1).join(' ') : rawName) : '',
    p_iva: item.vat || item.tax_id || '',
    codice_fiscale: item.cf || item.tax_id || '',
    indirizzo: item.address || '',
    cap: item.cap || '',
    comune: item.city || '',
    provincia: item.province || 'RM',
    telefono: item.phone || '',
    email: item.email || '',
  };
}

/** Scelto un cliente dalla rubrica, i dati mancanti dell'ubicazione si completano con i suoi. */
function fillUbicazioneFromResponsabile(next, prev) {
  const before = prev.responsabile || {};
  const after = next.responsabile || {};
  const picked = CLIENT_KEYS.some((key) => (before[key] || '') !== (after[key] || ''));
  if (!picked) return next;
  const ub = next.ubicazione || {};
  return {
    ...next,
    ubicazione: {
      ...ub,
      indirizzo: ub.indirizzo || after.indirizzo || '',
      cap: ub.cap || after.cap || '',
      comune: ub.comune || after.comune || '',
      provincia: ub.provincia || after.provincia || 'RM',
    },
  };
}

const sections = [
  /* ------------------------------ Sez. A ------------------------------ */
  {
    id: 'estremi',
    tab: TAB_AC,
    title: 'Sezione A · Estremi rapporto e impianto termico',
    fields: [
      text('rcee_number', 'N° Rapporto RCEE Tipo 1', { placeholder: 'Si assegna al salvataggio' }),
      text('source_libretto_number', 'Rif. Libretto Impianto N°'),
      text('codice_catasto', 'Codice Catasto Impianto (Lazio)', { placeholder: BLANK }),
      text('ubicazione.indirizzo', 'Indirizzo impianto'),
      text('ubicazione.civico', 'Civico'),
      text('ubicazione.comune', 'Comune'),
      number('potenza_termica_tot_kw', 'Potenza termica nom. tot. max (kW)', { unit: 'kW', placeholder: 'Es. 24' }),
      text('ubicazione.pdr', 'Codice PDR (Gas)', { placeholder: BLANK }),
      {
        id: 'tipo_controllo',
        type: 'select',
        display: 'chips',
        label: 'Tipo controllo',
        allowBlank: false,
        wide: true,
        options: TIPI_CONTROLLO_T1,
      },
    ],
  },
  {
    id: 'immobile',
    tab: TAB_AC,
    title: 'Altre informazioni immobile (Scala, Interno, Catasto, CAP, POD)',
    collapsible: true,
    collapsed: true,
    summary: (doc) => (doc.ubicazione?.foglio ? `Fg. ${doc.ubicazione.foglio}` : 'Opzionale'),
    fields: [
      text('ubicazione.scala', 'Scala'),
      text('ubicazione.piano', 'Piano'),
      text('ubicazione.interno', 'Interno'),
      text('ubicazione.foglio', 'Foglio'),
      text('ubicazione.particella', 'Particella'),
      text('ubicazione.subalterno', 'Subalterno'),
      text('ubicazione.cap', 'CAP'),
      text('ubicazione.provincia', 'Provincia', { uppercase: true }),
      text('ubicazione.pod', 'Codice POD (opzionale)'),
    ],
  },
  {
    id: 'responsabile',
    tab: TAB_AC,
    title: 'Sezione A · Responsabile dell’impianto',
    fields: [
      {
        id: 'responsabile.qualifica',
        type: 'select',
        display: 'chips',
        label: 'Qualifica',
        allowBlank: false,
        wide: true,
        options: QUALIFICHE_RESPONSABILE.map((q) => ({ value: q.id, label: q.label })),
      },
      {
        id: 'responsabile',
        type: 'cliente',
        label: 'Ragione Sociale / Cliente (rubrica)',
        placeholder: 'Cerca in rubrica o scrivi…',
        map: { name: 'ragione_sociale' },
        fromClient: responsabileFromClient,
        onChange: fillUbicazioneFromResponsabile,
      },
      text('responsabile.cognome', 'Cognome (o Legale Rapp.)', { placeholder: BLANK }),
      text('responsabile.nome', 'Nome', { placeholder: BLANK }),
      text('responsabile.p_iva', 'P.IVA'),
      text('responsabile.codice_fiscale', 'Codice Fiscale', { uppercase: true }),
      text('responsabile.telefono', 'Telefono', { placeholder: BLANK }),
      text('responsabile.email', 'Email / PEC'),
    ],
  },

  /* ------------------------------ Sez. B, C ------------------------------ */
  {
    id: 'documentazione',
    tab: TAB_AC,
    title: 'Sezione B · Documentazione tecnica a corredo',
    fields: CONTROLLI_T1_SEZ_B.map((item) => triState(`doc_check.${item.key}`, item.label)),
  },
  {
    id: 'acqua',
    tab: TAB_AC,
    title: 'Sezione C · Trattamento dell’acqua',
    fields: [
      number('trattamento_acqua.durezza_f', 'Durezza totale acqua (°f)', { unit: '°f', placeholder: BLANK }),
      text('trattamento_acqua.trattamento_risc', 'Trattamento in riscaldamento', {
        placeholder: BLANK,
        suggestions: TRATTAMENTI_ACQUA_T1,
      }),
      text('trattamento_acqua.trattamento_acs', 'Trattamento in ACS', {
        placeholder: BLANK,
        suggestions: TRATTAMENTI_ACQUA_T1,
      }),
      text('trattamento_acqua.note_acqua', 'Note trattamento acqua', { wide: true }),
    ],
  },

  /* ------------------------------ Sez. D ------------------------------ */
  {
    id: 'controlli',
    tab: TAB_D,
    title: 'Sezione D · Controllo dell’impianto (caldaie / gruppi termici)',
    fields: CONTROLLI_T1_SEZ_D.map((item) => triState(`controlli_impianto.${item.key}`, item.label)),
  },

  /* ------------------------------ Sez. E ------------------------------ */
  {
    id: 'gruppi',
    tab: TAB_EF,
    title: 'Sezione E · Analisi di combustione sul posto (gruppi termici)',
    fields: [
      {
        id: 'gruppi_termici',
        type: 'repeater',
        label: 'Gruppi termici / caldaie',
        itemLabel: (row, index) => `${row.sigla || `GT ${index + 1}`} · ${row.fabbricante || '—'} ${row.modello || ''}`.trim(),
        addLabel: '+ Aggiungi GT',
        emptyText: 'Nessun gruppo termico.',
        min: 1,
        fields: [
          text('sigla', 'Sigla', { default: (_row, root) => `GT ${(root.gruppi_termici || []).length + 1}` }),
          text('fabbricante', 'Fabbricante'),
          text('modello', 'Modello'),
          text('matricola', 'Matricola'),
          { id: 'tipologia_generatore', type: 'select', label: 'Tipologia generatore', allowBlank: false, options: TIPOLOGIE_GENERATORE_T1, default: TIPOLOGIE_GENERATORE_T1[0] },
          { id: 'combustibile', type: 'select', label: 'Combustibile', allowBlank: false, options: COMBUSTIBILI_T1, default: COMBUSTIBILI_T1[0] },
          number('potenza_termica_utile_kw', 'Potenza termica utile (kW)', { unit: 'kW' }),
          number('temp_fumi_c', 'Temp. fumi (°C)', { unit: '°C', placeholder: BLANK }),
          number('temp_aria_comb_c', 'Temp. aria comburente (°C)', { unit: '°C', placeholder: BLANK }),
          number('o2_pct', 'O₂ (%)', { unit: '%', placeholder: BLANK }),
          number('co2_pct', 'CO₂ (%)', { unit: '%', placeholder: BLANK }),
          number('co_ppm', 'CO fumi secchi (ppm)', { unit: 'ppm', placeholder: '____ (≤ 1000 ppm)' }),
          number('rendimento_misurato_pct', 'Rendimento misurato (%)', { unit: '%', placeholder: BLANK }),
          yesNo('co_conforme', 'CO ≤ 1000 ppm'),
          yesNo('rendimento_conforme', 'Rendimento ≥ minimo di legge'),
          number('potenza_focolare_kw', 'Potenza al focolare (kW)', { unit: 'kW' }),
          number('anno_fabbricazione', 'Anno fabbricazione'),
          { id: 'evacuazione_fumi', type: 'select', label: 'Evacuazione fumi', allowBlank: false, options: ['Forzata', 'Naturale'], default: 'Forzata' },
          number('rendimento_minimo_pct', 'Rendimento minimo di legge (%)', { unit: '%', placeholder: '____ (es. 90,0)' }),
          number('portata_combustibile', 'Portata combustibile (m³/h o kg/h)', { placeholder: BLANK }),
          number('tiraggio_pa', 'Tiraggio (Pa, solo tipo B)', { unit: 'Pa', placeholder: BLANK }),
          text('bacharach_1', 'Bacharach 1 (gasolio)'),
          text('bacharach_2', 'Bacharach 2 (gasolio)'),
          text('bacharach_3', 'Bacharach 3 (gasolio)'),
          triState('rispetto_bacharach', 'Rispetto indice Bacharach'),
          text('fluido_termovettore', 'Fluido termovettore', { default: 'Acqua calda' }),
        ],
      },
    ],
  },

  /* ------------------------------ Sez. F ------------------------------ */
  {
    id: 'esito',
    tab: TAB_EF,
    title: 'Sezione F · Check-list, esito e tecnico',
    fields: [
      ...CHECKLIST_T1_SEZ_F.map((item) => ({ id: `checklist.${item.key}`, type: 'checkbox', label: item.label, wide: true })),
      date('data_controllo', 'Data controllo (vuota = ____)'),
      text('ora_arrivo', 'Ora arrivo (vuota = ____)', { placeholder: 'Es. 09:30' }),
      text('ora_partenza', 'Ora partenza (vuota = ____)', { placeholder: 'Es. 10:45' }),
      text('tecnico_nome', 'Tecnico controllore'),
      date('data_prossimo_controllo', 'Prossimo controllo entro'),
      yesNo('impianto_puo_funzionare', 'Esito: l’impianto può funzionare', { wide: true }),
      { id: 'osservazioni', type: 'textarea', label: 'Osservazioni (vuoto = righe a penna)', rows: 2 },
      { id: 'raccomandazioni', type: 'textarea', label: 'Raccomandazioni (vuoto = righe a penna)', rows: 2 },
      { id: 'prescrizioni', type: 'textarea', label: 'Prescrizioni (vuoto = righe a penna)', rows: 2 },
    ],
  },
  {
    id: 'bollino',
    tab: TAB_EF,
    title: 'Altre informazioni (analizzatore fumi, taratura, bollino regionale Lazio)',
    collapsible: true,
    collapsed: true,
    summary: (doc) =>
      [doc.strumento_analizzatore, doc.codice_bollino ? `Bollino ${doc.codice_bollino}` : ''].filter(Boolean).join(' · ') || 'Opzionale',
    fields: [
      text('strumento_analizzatore', 'Analizzatore di combustione (Marca / Modello / S/N)', { placeholder: 'Es. Testo 300 S/N ...' }),
      date('scadenza_taratura', 'Scadenza taratura analizzatore'),
      text('codice_bollino', 'Codice Bollino / Trasmissione Catasto Lazio', { placeholder: BLANK }),
      number('importo_bollino', 'Importo bollino (€, opzionale)', { unit: '€' }),
      { id: 'trasmesso_catasto', type: 'checkbox', label: 'Rapporto già trasmesso al Catasto Impianti Termici Regione Lazio', wide: true },
    ],
  },
];

export const rcee1Schema = defineSchema({
  id: 'rcee1',
  title: 'RCEE Tipo 1',
  defaults: () => createEmptyRcee1(),
  print: { layout: Rcee1Print },
  sections,
});
