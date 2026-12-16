import { defineSchema } from '../../core/forms/schema';
import { BLANK, date, number, sezioniAnagrafica, text, triState, yesNo } from '../rceeShared/form';
import {
  CHECKLIST_T2_SEZ_F,
  CONTROLLI_T2_SEZ_B,
  CONTROLLI_T2_SEZ_D,
  MODALITA_PROVA_T2,
  TIPI_CONTROLLO_T2,
  createEmptyRcee2,
} from './model';
import { Rcee2Print } from './print';

/**
 * RCEE Tipo 2 — gruppi frigo / pompe di calore (Allegato III, D.M. 10/02/2014 · R.R. Lazio 30/2020).
 * I percorsi seguono il formato già salvato: i rapporti esistenti si aprono senza conversioni.
 * Un campo lasciato vuoto in stampa diventa uno spazio da compilare a penna.
 */

const TAB_AC = '1. Sez. A–C (Impianto)';
const TAB_D = '2. Sez. D (Controlli)';
const TAB_EF = '3. Sez. E–F (Misure & Esito)';

const measure = (id, label, unit) => number(id, label, { unit, placeholder: BLANK });

const sections = [
  {
    id: 'estremi',
    tab: TAB_AC,
    title: 'Sezione A · Estremi rapporto e impianto',
    fields: [
      text('rcee_number', 'N° Rapporto RCEE Tipo 2', { placeholder: 'Si assegna al salvataggio' }),
      text('source_libretto_number', 'Rif. Libretto Impianto N°'),
      text('codice_catasto', 'Codice Catasto Impianto (Lazio)', { placeholder: BLANK }),
      text('ubicazione.indirizzo', 'Indirizzo impianto'),
      text('ubicazione.civico', 'Civico'),
      text('ubicazione.comune', 'Comune'),
      number('potenza_frigo_tot_kw', 'Potenza frigorifera nom. tot. (kW)', { unit: 'kW' }),
      number('potenza_termica_tot_kw', 'Potenza termica nom. tot. (kW)', { unit: 'kW' }),
      text('ubicazione.pdr', 'Codice PDR', { placeholder: BLANK }),
      { id: 'tipo_controllo', type: 'select', display: 'chips', label: 'Tipo controllo', allowBlank: false, wide: true, options: TIPI_CONTROLLO_T2 },
    ],
  },

  ...sezioniAnagrafica(TAB_AC),

  {
    id: 'documentazione',
    tab: TAB_AC,
    title: 'Sezione B · Documentazione tecnica a corredo',
    fields: CONTROLLI_T2_SEZ_B.map((item) => triState(`doc_check.${item.key}`, item.label)),
  },
  {
    id: 'acqua',
    tab: TAB_AC,
    title: 'Sezione C · Trattamento dell’acqua',
    fields: [
      number('trattamento_acqua.durezza_f', 'Durezza totale acqua (°f)', { unit: '°f', placeholder: BLANK }),
      text('trattamento_acqua.trattamento_raffr', 'Trattamento in raffrescamento', { placeholder: '____ (es. Non pertinente)' }),
      text('trattamento_acqua.trattamento_risc', 'Trattamento in riscaldamento', { placeholder: BLANK }),
      text('trattamento_acqua.trattamento_acs', 'Trattamento in ACS', { placeholder: '____ (es. Assente / Dosatore)' }),
      text('trattamento_acqua.note_acqua', 'Note trattamento acqua', { wide: true }),
    ],
  },
  {
    id: 'controlli',
    tab: TAB_D,
    title: 'Sezione D · Controllo dell’impianto (verifica in campo)',
    fields: CONTROLLI_T2_SEZ_D.map((item) => triState(`controlli_impianto.${item.key}`, item.label)),
  },
  {
    id: 'gruppi',
    tab: TAB_EF,
    title: 'Sezione E · Misure strumentali sul posto (gruppi frigo / pompe di calore)',
    fields: [
      {
        id: 'gruppi_frigo',
        type: 'repeater',
        label: 'Gruppi frigo / PdC',
        itemLabel: (row, index) => `${row.sigla || `GF ${index + 1}`} · ${row.fabbricante || '—'} ${row.modello || ''}`.trim(),
        addLabel: '+ Aggiungi GF',
        emptyText: 'Nessun gruppo frigo.',
        min: 1,
        fields: [
          text('sigla', 'Sigla', { default: (_row, root) => `GF ${(root.gruppi_frigo || []).length + 1}` }),
          text('fabbricante', 'Fabbricante'),
          text('modello', 'Modello'),
          text('matricola', 'Matricola'),
          number('anno_fabbricazione', 'Anno fabbricazione'),
          text('tipologia_ciclo', 'Tipologia ciclo', { default: 'Compressione di vapore a motore elettrico' }),
          text('fluido_frigorigeno', 'Fluido refrigerante'),
          number('carica_refrigerante_kg', 'Carica refrigerante (kg)', { unit: 'kg' }),
          number('potenza_frigorifera_kw', 'Potenza frigo nom. (kW)', { unit: 'kW' }),
          number('potenza_termica_kw', 'Potenza termica nom. (kW)', { unit: 'kW' }),
          number('potenza_assorbita_frigo_kw', 'Potenza assorbita nom. frigo (kW)', { unit: 'kW' }),
          number('potenza_assorbita_risc_kw', 'Potenza assorbita nom. risc. (kW)', { unit: 'kW' }),
          number('num_circuiti', 'N° circuiti', { default: '1' }),
          number('circuito_controllato', 'Circuito controllato n°'),
          { id: 'modalita_prova', type: 'select', label: 'Modalità di prova', options: MODALITA_PROVA_T2 },
          yesNo('assenza_perdite_gas', 'Assenza perdite gas'),
          triState('filtri_puliti', 'Filtri puliti'),
          triState('scambiatori_puliti', 'Scambiatori puliti'),
          triState('leak_detector', 'Rilevatore fughe (leak detector)'),
          measure('t_surriscaldamento', 'Surriscaldamento (K / °C)', 'K / °C'),
          measure('t_sottoraffreddamento', 'Sottoraffreddamento (K / °C)', 'K / °C'),
          measure('t_condensazione', 'T condensazione (°C)', '°C'),
          measure('t_evaporazione', 'T evaporazione (°C)', '°C'),
          measure('t_ing_esterno', 'T ing. lato esterno (°C)', '°C'),
          measure('t_usc_esterno', 'T usc. lato esterno (°C)', '°C'),
          measure('t_ing_utenze', 'T ing. lato utenze (°C)', '°C'),
          measure('t_usc_utenze', 'T usc. lato utenze (°C)', '°C'),
          measure('potenza_assorbita_misurata_kw', 'Potenza assorbita misurata (kW)', 'kW'),
          measure('corrente_misurata_a', 'Corrente assorbita misurata (A)', 'A'),
        ],
      },
    ],
  },
  {
    id: 'esito',
    tab: TAB_EF,
    title: 'Sezione F · Check-list, esito e tecnico',
    fields: [
      ...CHECKLIST_T2_SEZ_F.map((item) => ({ id: `checklist.${item.key}`, type: 'checkbox', label: item.label, wide: true })),
      date('data_controllo', 'Data controllo (vuota = ____)'),
      text('ora_arrivo', 'Ora arrivo (vuota = ____)', { placeholder: 'Es. 09:30' }),
      text('ora_partenza', 'Ora partenza (vuota = ____)', { placeholder: 'Es. 10:45' }),
      text('tecnico_nome', 'Tecnico controllore'),
      text('patentino_fgas', 'N° Patentino F-Gas (opzionale)', { placeholder: BLANK }),
      date('data_prossimo_controllo', 'Prossimo controllo entro'),
      yesNo('impianto_puo_funzionare', 'Esito: l’impianto può funzionare', { wide: true }),
      { id: 'osservazioni', type: 'textarea', label: 'Osservazioni (vuoto = righe a penna)', rows: 2 },
      { id: 'raccomandazioni', type: 'textarea', label: 'Raccomandazioni (vuoto = righe a penna)', rows: 2 },
      { id: 'prescrizioni', type: 'textarea', label: 'Prescrizioni (vuoto = righe a penna)', rows: 2 },
    ],
  },
];

export const rcee2Schema = defineSchema({
  id: 'rcee2',
  title: 'RCEE Tipo 2',
  defaults: () => createEmptyRcee2(),
  print: { layout: Rcee2Print },
  sections,
});
