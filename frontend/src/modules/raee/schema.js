import { defineSchema } from '../../core/forms/schema';
import { todayIso } from '../../lib/format';
import { makeId } from '../../quote/quoteModel';
import {
  FASI_TRASPORTO_RAEE,
  ORIGINI_RAEE,
  RAGGRUPPAMENTI_RAEE,
  REGIMI_RAEE,
  STATI_PRATICA_RAEE,
  computeRaeeTotals,
  createEmptyRaee,
  getAutoEerCode,
  getAutoHp,
} from './model';
import { RaeePresets } from './RaeePresets';
import { RaeePrint } from './print';

/**
 * Pratica RAEE / DDT "1 contro 1" (Art. 11 D.Lgs. 49/2014 · D.M. 59/2023 RENTRI).
 * I percorsi seguono il formato già salvato: le pratiche esistenti si aprono senza conversioni.
 */

const TAB_PRATICA = '1. Regime, Cliente & Tratta';
const TAB_APP = '2. Apparecchi RAEE & Trasporto';

const text = (id, label, extra = {}) => ({ id, type: 'text', label, ...extra });
const number = (id, label, extra = {}) => ({ id, type: 'number', label, ...extra });
const date = (id, label, extra = {}) => ({ id, type: 'date', label, now: false, ...extra });
const check = (id, label, extra = {}) => ({ id, type: 'checkbox', label, ...extra });
const chips = (id, label, options, extra = {}) => ({ id, type: 'select', display: 'chips', label, options, allowBlank: false, wide: true, ...extra });
const byId = (list, labelKey = 'label') => list.map((item) => ({ value: item.id, label: item[labelKey] }));

const isRentri = (doc) => doc.regime === 'ordinario_rentri';
const otherSite = (doc) => !doc.same_luogo_ritiro;
const luogo = (id, label, extra = {}) => text(`luogo_ritiro.${id}`, label, { when: otherSite, ...extra });

const COMPANY_PATTERN = /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|condominio|studio|impresa|ditta|immobiliare)\b/i;

/** Codici EER e HP riallineati a un'origine (domestico / professionale). */
function itemsForOrigin(items, origine) {
  return (items || []).map((item) => {
    const eer = getAutoEerCode(item.raggruppamento, origine);
    return { ...item, codice_eer: eer, caratteristica_hp: getAutoHp(item.raggruppamento, eer) };
  });
}

function onRegime(next) {
  const stato = isRentri(next)
    ? next.rentri?.quarta_copia_ricevuta ? 'rentri_chiuso' : 'rentri_aperto'
    : next.data_conferimento_finale ? 'conferito' : 'in_deposito_d6';
  return { ...next, stato };
}

/** Scelto un cliente dalla rubrica: azienda = RAEE professionale, privato = domestico. */
function onClientPicked(next, prev) {
  const picked = ['p_iva_cf', 'indirizzo', 'comune', 'telefono'].some((k) => (prev.cliente?.[k] || '') !== (next.cliente?.[k] || ''));
  if (!picked) return next;
  const company = COMPANY_PATTERN.test(next.cliente?.nome || '') || /^\d{11}$/.test(next.cliente?.p_iva_cf || '');
  const origine = company ? 'professionale' : 'domestico';
  return { ...next, origine, items: itemsForOrigin(next.items, origine) };
}

/** Righe nuove: ricevono un id; cambiando raggruppamento si aggiornano EER, HP e gas. */
function onItems(next, prev) {
  const before = new Map((prev.items || []).map((item) => [item.id, item]));
  const items = (next.items || []).map((item) => {
    if (!item.id) return { ...item, id: makeId('rit') };
    const old = before.get(item.id);
    if (!old || old.raggruppamento === item.raggruppamento) return item;
    const eer = getAutoEerCode(item.raggruppamento, next.origine);
    return {
      ...item,
      codice_eer: eer,
      caratteristica_hp: getAutoHp(item.raggruppamento, eer),
      gas_recuperato: item.raggruppamento === 'R1',
    };
  });
  return { ...next, items };
}

const sections = [
  {
    id: 'regime',
    tab: TAB_PRATICA,
    title: 'Regime normativo, origine e fase di trasporto',
    fields: [
      chips('regime', 'Regime gestione rifiuti', byId(REGIMI_RAEE, 'short'), { onChange: onRegime }),
      chips('origine', 'Origine RAEE (aggiorna i codici EER)', byId(ORIGINI_RAEE), {
        onChange: (next) => ({ ...next, items: itemsForOrigin(next.items, next.origine) }),
      }),
      chips('fase_trasporto', 'Fase di trasporto coperta da questo DDT', byId(FASI_TRASPORTO_RAEE)),
      text('ddt_number', 'N° DDT RAEE', { placeholder: 'Si assegna al salvataggio' }),
      date('date', 'Data ritiro / trasporto'),
      {
        id: 'stato',
        type: 'select',
        label: 'Stato pratica',
        allowBlank: false,
        options: byId(STATI_PRATICA_RAEE),
        onChange: (next) =>
          next.stato === 'conferito' ? { ...next, data_conferimento_finale: next.data_conferimento_finale || todayIso() } : next,
      },
    ],
  },
  {
    id: 'rentri',
    tab: TAB_PRATICA,
    title: 'Tracciabilità RENTRI — formulario digitale xFIR',
    when: isRentri,
    fields: [
      text('rentri.numero_xfir', 'Codice xFIR Digitale', { placeholder: 'Es. XFIR-2026-...' }),
      text('rentri.numero_registro_cronologico', 'N° Registro Cronologico RENTRI'),
      date('rentri.data_emissione_xfir', 'Data emissione xFIR'),
      date('rentri.data_quarta_copia', 'Data ricezione 4ª copia'),
      check('rentri.quarta_copia_ricevuta', '4ª copia digitale ricevuta dall’impianto (movimento RENTRI chiuso)', {
        wide: true,
        onChange: (next) => {
          const done = Boolean(next.rentri?.quarta_copia_ricevuta);
          return {
            ...next,
            stato: done ? 'rentri_chiuso' : 'rentri_aperto',
            rentri: { ...next.rentri, data_quarta_copia: done ? next.rentri?.data_quarta_copia || todayIso() : '' },
          };
        },
      }),
      text('rentri.note_rentri', 'Note RENTRI', { wide: true }),
    ],
  },
  {
    id: 'azienda',
    tab: TAB_PRATICA,
    title: 'Dati aziendali CdC RAEE (Deposito D6) e RENTRI (salvati come predefiniti)',
    collapsible: true,
    collapsed: true,
    summary: (doc) => (doc.codice_cdc_d6 ? `Cod. D6: ${doc.codice_cdc_d6}` : 'Inserisci codice iscrizione D6'),
    fields: [
      text('codice_cdc_d6', 'Codice Iscrizione CdC RAEE (Servizio D6)', { placeholder: 'Es. D6-RM-...' }),
      text('codice_rentri', 'Codice Iscrizione RENTRI (opz.)', { placeholder: 'Es. RENTRI-...' }),
      { id: 'ora_inizio_trasporto', type: 'time', label: 'Ora inizio trasporto (vuoto = ____)', now: false },
      text('deposito_d6_indirizzo', 'Indirizzo Deposito Preliminare D6', { wide: true }),
    ],
  },
  {
    id: 'cliente',
    tab: TAB_PRATICA,
    title: 'Cliente / produttore e indirizzo di ritiro',
    fields: [
      {
        id: 'cliente',
        type: 'cliente',
        label: 'Cliente / Ragione Sociale (rubrica)',
        placeholder: 'Cerca in rubrica o scrivi…',
        map: { name: 'nome', tax_id: 'p_iva_cf', address: 'indirizzo', cap: 'cap', city: 'comune', province: 'provincia', phone: 'telefono', email: 'email' },
        clientDefaults: { provincia: 'RM' },
        onChange: onClientPicked,
      },
      text('cliente.p_iva_cf', 'C.F. / P.IVA', { uppercase: true }),
      text('cliente.telefono', 'Telefono'),
      text('cliente.email', 'Email / PEC'),
      text('cliente.indirizzo', 'Indirizzo'),
      text('cliente.comune', 'Comune'),
      text('cliente.cap', 'CAP'),
      text('cliente.provincia', 'Provincia', { uppercase: true }),
      check('same_luogo_ritiro', 'Il luogo di ritiro del RAEE coincide con l’indirizzo del Cliente', { wide: true }),
      luogo('indirizzo', 'Via / Piazza luogo ritiro'),
      luogo('civico', 'Civico'),
      luogo('comune', 'Comune luogo ritiro'),
      luogo('cap', 'CAP luogo ritiro'),
      luogo('provincia', 'Provincia luogo ritiro', { uppercase: true }),
    ],
  },
  {
    id: 'riferimenti',
    tab: TAB_PRATICA,
    title: 'Riferimenti fattura nuovo AEE, Libretto, Rapporto e Scheda F-Gas',
    collapsible: true,
    collapsed: true,
    summary: (doc) => doc.rif_fattura_nuovo || 'Opzionale',
    fields: [
      text('rif_fattura_nuovo', 'Rif. Fattura / DDT vendita nuovo AEE', { placeholder: 'Es. Fatt. 124/2026' }),
      text('source_libretto_number', 'Rif. Libretto Impianto N°'),
      text('source_intervento_number', 'Rif. Rapporto Intervento N°'),
      text('rif_scheda_fgas', 'Rif. Scheda F-Gas N° (se R1)'),
    ],
  },
  {
    id: 'apparecchi',
    tab: TAB_APP,
    title: 'Apparecchiature RAEE ritirate',
    summary: (doc) => {
      const t = computeRaeeTotals(doc);
      return `${t.totalQty} pz · ${t.totalKg} kg`;
    },
    fields: [
      {
        id: 'totale',
        type: 'computed',
        label: 'Totale ritirato',
        wide: true,
        compute: (doc) => {
          const t = computeRaeeTotals(doc);
          return `${t.totalQty} pz · ${t.totalKg} kg`;
        },
      },
      { id: 'preset', type: 'custom', component: RaeePresets, wide: true },
      {
        id: 'items',
        type: 'repeater',
        label: 'Apparecchi',
        itemLabel: (row, index) => `RAEE ${index + 1} · ${row.raggruppamento || ''} · EER ${row.codice_eer || ''}${row.caratteristica_hp ? ` (${row.caratteristica_hp})` : ''}`,
        addLabel: '+ Aggiungi Riga',
        emptyText: 'Nessun apparecchio.',
        min: 1,
        onChange: onItems,
        fields: [
          {
            id: 'raggruppamento',
            type: 'select',
            label: 'Raggruppamento RAEE',
            allowBlank: false,
            options: Object.values(RAGGRUPPAMENTI_RAEE).map((r) => ({ value: r.code, label: r.name })),
            default: 'R1',
          },
          text('codice_eer', 'Codice EER (automatico)', { default: (_row, root) => getAutoEerCode('R1', root.origine) }),
          text('caratteristica_hp', 'Caratteristica HP', { default: 'HP14' }),
          text('descrizione', 'Descrizione apparecchio vecchio', { placeholder: 'Es. Climatizzatore split 12000 BTU' }),
          text('marca_modello', 'Marca / Modello vecchio (opz.)', { placeholder: 'Es. Daikin / Riello' }),
          text('matricola', 'Matricola'),
          number('quantita', 'Quantità (pezzi)', { default: '1' }),
          number('peso_kg', 'Peso per pezzo (kg)', { placeholder: 'Es. 38' }),
          text('apparecchio_nuovo_rif', 'Apparecchio nuovo fornito (1 contro 1)', { placeholder: 'Es. LG Dualcool 12000 BTU R32' }),
          check('integro', 'Apparecchio integro (non manomesso)', { default: true }),
          check('gas_recuperato', 'Gas refrigerante recuperato', { default: true }),
        ],
      },
    ],
  },
  {
    id: 'trasporto',
    tab: TAB_APP,
    title: 'Destinazione finale (CdR / impianto) e trasporto',
    fields: [
      text('trasporto.targa_automezzo', 'Targa automezzo', { placeholder: 'Es. FR 123 AB', uppercase: true }),
      text('trasporto.conducente', 'Conducente'),
      date('data_conferimento_finale', 'Data conferimento a CdR / Impianto', {
        onChange: (next) => (next.data_conferimento_finale && !isRentri(next) ? { ...next, stato: 'conferito' } : next),
      }),
      text('destinatario.nome', 'Destinatario (CdR / Impianto autorizzato)', {
        placeholder: 'Professionale: solo impianto autorizzato, NON il CdR comunale',
      }),
      text('destinatario.indirizzo', 'Indirizzo CdR / Impianto'),
      text('destinatario.autorizzazione', 'N° Autorizzazione impianto (opz.)'),
      chips('trasporto.eseguito_da', 'Trasporto eseguito da', [
        { value: 'proprio', label: 'Mezzo proprio' },
        { value: 'terzi', label: 'Trasportatore terzo incaricato' },
      ]),
      text('trasporto.trasportatore_terzo', 'Ragione Sociale Trasportatore Terzo', { when: (doc) => doc.trasporto?.eseguito_da === 'terzi' }),
      check('trasporto.portata_entro_3500', 'Automezzo con portata entro 3.500 kg'),
      { id: 'note', type: 'textarea', label: 'Note (es. gas recuperato in bombola, integrità apparecchio)', rows: 2 },
    ],
  },
];

export const raeeSchema = defineSchema({
  id: 'raee',
  title: 'DDT RAEE',
  defaults: () => createEmptyRaee(),
  print: { layout: RaeePrint },
  sections,
});
