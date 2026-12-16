import { computeQuoteTotals } from '../../lib/totals';
import { verbaleToRow } from '../../modules/verbali/model';

/**
 * Registro delle 12 tabelle Supabase gestite dal nucleo dati.
 *
 * - `legacyKey`: chiave localStorage dell'archivio attuale (per la migrazione)
 * - `numberField`: campo del documento che contiene il numero progressivo
 * - `toRow(doc)`: colonne "denormalizzate" della tabella (oltre a id/data/date).
 *   Sono best-effort: i campi calcolati (ubicazione, totali) li raffinerà la
 *   migrazione di ogni modulo (Fase 3) passando il proprio `toRow`.
 */

const text = (v) => String(v ?? '').trim();

function personName(p) {
  if (!p) return '';
  return text(p.ragione_sociale) || [p.cognome, p.nome].filter(Boolean).join(' ').trim();
}

export const TABLES = {
  quotes: {
    table: 'quotes',
    legacyKey: 'crima_quotes_archive',
    numberField: 'quote_number',
    toRow: (d) => ({
      quote_number: text(d.quote_number),
      date: text(d.date),
      client_name: text(d.client?.name),
      object_title: text(d.object_title),
      total: computeQuoteTotals(d.sections).total,
    }),
  },
  dico_documents: {
    table: 'dico_documents',
    legacyKey: 'crima_dico_archive',
    numberField: 'dico_number',
    toRow: (d) => ({
      dico_number: text(d.dico_number),
      dico_date: text(d.date),
      client_name: text(d.client?.name),
    }),
  },
  libretti_impianto: {
    table: 'libretti_impianto',
    legacyKey: 'crima_libretti_archive_v1',
    numberField: 'libretto_number',
    toRow: (d) => ({
      libretto_number: text(d.libretto_number),
      codice_catasto: text(d.codice_catasto),
      libretto_date: text(d.date),
      client_name: text(d.committente_nome || d.responsabile?.ragione_sociale),
    }),
  },
  rcee_tipo1: {
    table: 'rcee_tipo1',
    legacyKey: 'crima_rcee_tipo1_archive_v1',
    numberField: 'rcee_number',
    toRow: (d) => ({
      rcee_number: text(d.rcee_number),
      codice_catasto: text(d.codice_catasto),
      control_date: text(d.data_controllo),
      client_name: personName(d.responsabile),
    }),
  },
  rcee_tipo2: {
    table: 'rcee_tipo2',
    legacyKey: 'crima_rcee_tipo2_archive_v1',
    numberField: 'rcee_number',
    toRow: (d) => ({
      rcee_number: text(d.rcee_number),
      codice_catasto: text(d.codice_catasto),
      control_date: text(d.data_controllo),
      client_name: personName(d.responsabile),
    }),
  },
  contratti_manutenzione: {
    table: 'contratti_manutenzione',
    legacyKey: 'crima_contratti_manutenzione_v1',
    numberField: 'contratto_number',
    toRow: (d) => ({
      contratto_number: text(d.contratto_number),
      contract_date: text(d.date),
      client_name: personName(d.committente),
    }),
  },
  rapporti_intervento: {
    table: 'rapporti_intervento',
    legacyKey: 'crima_rapporti_intervento_v1',
    numberField: 'rapporto_number',
    toRow: (d) => ({
      rapporto_number: text(d.rapporto_number),
      intervention_date: text(d.date),
      client_name: text(d.committente?.nome),
      outcome: text(d.esito),
    }),
  },
  schede_fgas: {
    table: 'schede_fgas',
    legacyKey: 'crima_schede_fgas_v1',
    numberField: 'scheda_number',
    toRow: (d) => ({
      scheda_number: text(d.scheda_number),
      intervention_type: text(d.tipo_intervento),
      intervention_date: text(d.data_intervento),
      transmitted: Boolean(d.trasmessa),
      portal_code: text(d.numero_pratica_banca_dati),
    }),
  },
  verbali_tecnici: {
    table: 'verbali_tecnici',
    legacyKey: 'crima_verbali_tecnici_v1',
    numberField: 'verbale_number',
    toRow: verbaleToRow,
  },
  pratiche_raee: {
    table: 'pratiche_raee',
    legacyKey: 'crima_pratiche_raee_v1',
    numberField: 'ddt_number',
    toRow: (d) => ({
      ddt_number: text(d.ddt_number),
      regime: text(d.regime || 'semplificato_1c1'),
      origin_type: text(d.origine || 'domestico'),
      status: text(d.stato || 'in_deposito_d6'),
      pickup_date: text(d.date),
      client_name: text(d.cliente?.nome),
      xfir_code: text(d.rentri?.numero_xfir),
    }),
  },
  notes: {
    table: 'notes',
    legacyKey: 'crima_notes_archive',
    numberField: null,
    toRow: (d) => ({
      client_name: text(d.client?.name),
      title: text(d.title),
    }),
  },
  calendar_events: {
    table: 'calendar_events',
    legacyKey: 'crima_calendar_events',
    numberField: null,
    toRow: (d) => ({
      event_date: text(d.date),
      event_time: text(d.time),
      client_name: text(d.client_name),
      done: Boolean(d.done),
    }),
  },
};

export const TABLE_NAMES = Object.keys(TABLES);

/**
 * Tabelle già migrate al nucleo dati (Fase 3): solo per queste si importa il vecchio
 * localStorage e parte la sincronizzazione. Le altre usano ancora il loro codice, che
 * continua a leggere e scrivere le proprie chiavi: il nucleo non deve toccarle.
 * Ogni modulo migrato aggiunge qui la sua tabella.
 */
export const MIGRATED_TABLES = ['verbali_tecnici'];

export function migratedTables(names = MIGRATED_TABLES) {
  return Object.fromEntries(names.filter((name) => TABLES[name]).map((name) => [name, TABLES[name]]));
}

/**
 * Colonne indicizzate in IndexedDB per tabella, oltre a `id`, `updated_at`,
 * `_dirty` e `_deleted` (sempre presenti). Il campo numero è sempre indicizzato.
 */
export function indexColumnsFor(entry) {
  const cols = new Set(entry.indexColumns || []);
  if (entry.numberField) cols.add(entry.numberField);
  return [...cols];
}
