import React from 'react';
import { defineSchema } from '../../core/forms/schema';
import { useFormServices } from '../../core/forms/services';
import { isDataUrl } from '../../core/data/attachments';
import { formatEuro } from '../../core/money';
import { makeId } from '../../quote/quoteModel';
import {
  AMBITI_IMPIANTO,
  CAUSALI_FGAS,
  CONTROLLI_SICUREZZA,
  ESITI_INTERVENTO,
  GWP_MAP,
  REGIMI_CONTRATTO,
  RIFIUTI_OPZIONI,
  STATI_PAGAMENTO,
  TIPOLOGIE_INTERVENTO,
  computeInterventoTotals,
  computeTco2Eq,
  createEmptyIntervento,
  saveTechSignature,
} from './model';
import { InterventoPrint } from './print';

/**
 * Rapporto di intervento. I percorsi seguono il formato già salvato:
 * i rapporti esistenti si aprono senza conversioni.
 */

const TAB_LAVORO = '1. Cliente & Lavoro';
const TAB_DETTAGLI = '2. Checklist, Ricambi & Esito';
const TAB_FIRME = '3. Foto & Firme';

const text = (path, label, extra = {}) => ({ id: path, type: 'text', label, ...extra });
const area = (path, label, extra = {}) => ({ id: path, type: 'textarea', label, rows: 2, ...extra });
const number = (path, label, extra = {}) => ({ id: path, type: 'number', label, ...extra });
const amount = (path, label, extra = {}) => ({ id: path, type: 'amount', label, ...extra });
const date = (path, label, extra = {}) => ({ id: path, type: 'date', label, now: false, ...extra });
const time = (path, label) => ({ id: path, type: 'time', label });
const check = (path, label, extra = {}) => ({ id: path, type: 'checkbox', label, ...extra });
const select = (path, label, options, extra = {}) => ({ id: path, type: 'select', label, options, allowBlank: false, ...extra });
const chips = (path, label, options, extra = {}) => select(path, label, options, { display: 'chips', wide: true, ...extra });
const byId = (list) => list.map((o) => ({ value: o.id, label: o.label }));

/** Ogni riga deve avere un id (la stampa lo usa come chiave). */
const withIds = (key, prefix) => (next) => ({
  ...next,
  [key]: next[key].map((row) => (row.id ? row : { ...row, id: makeId(prefix) })),
});

const applyRegime = (next) => {
  if (next.regime_contratto === 'in_contratto') {
    return { ...next, economico: { ...next.economico, stato_pagamento: 'in_contratto' } };
  }
  if (next.regime_contratto === 'mancato_accesso') return { ...next, esito: 'mancato_accesso' };
  return next;
};

const applyFluido = (next) => {
  const mapped = GWP_MAP[String(next.fgas.fluido || '').toUpperCase().replace(/[^A-Z0-9]/g, '')];
  return mapped ? { ...next, fgas: { ...next.fgas, gwp: String(mapped) } } : next;
};

/** Il cliente scelto è anche chi firma, finché non si scrive un altro nome. */
const fillFirmatario = (next, prev) =>
  next.nome_firmatario_cliente && next.nome_firmatario_cliente !== prev.committente?.nome
    ? next
    : { ...next, nome_firmatario_cliente: next.committente?.nome || '' };

const stampSignature = (next) => ({
  ...next,
  data_firma_digitale: next.firma_cliente
    ? new Date().toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '',
});

function ChecklistAllDone({ doc, onDocChange }) {
  const rows = doc.checklist_operazioni || [];
  if (rows.length === 0) return null;
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={() => onDocChange({ ...doc, checklist_operazioni: rows.map((row) => ({ ...row, stato: 'eseguito' })) })}
    >
      Tutte Eseguite ✓
    </button>
  );
}

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** La firma predefinita resta un data URL in locale: vale anche per i rapporti nuovi offline. */
function DefaultSignatureButton({ doc }) {
  const { getAttachments } = useFormServices();
  const save = async () => {
    const value = doc.firma_tecnico;
    if (isDataUrl(value)) return saveTechSignature(value);
    const blob = await getAttachments().getBlob(value);
    if (blob) saveTechSignature(await blobToDataUrl(blob));
  };
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      disabled={!doc.firma_tecnico}
      title="Usa automaticamente questa firma sui prossimi rapporti"
      onClick={save}
    >
      Salva firma tecnico come predefinita
    </button>
  );
}

const sections = [
  {
    id: 'estremi',
    tab: TAB_LAVORO,
    title: 'Cliente, Luogo e Orario Intervento',
    fields: [
      text('rapporto_number', 'N° Scheda / Rapporto', { placeholder: 'Si assegna al salvataggio' }),
      date('date', 'Data intervento'),
      text('tecnico_nome', 'Tecnico esecutore'),
      time('ora_arrivo', 'Ora arrivo'),
      time('ora_partenza', 'Ora partenza'),
      number('ore_lavorate_manuali', 'Ore lavorate (vuoto = dagli orari)', { placeholder: 'Es. 1.5' }),
      chips('regime_contratto', 'Inquadramento contrattuale', byId(REGIMI_CONTRATTO), { onChange: applyRegime }),
      text('source_contratto_number', 'Rif. Contratto N°'),
      text('contratto_voce_label', 'Visita / Voce di contratto'),
      text('parco_macchine', 'Impianti / N° unità verificate', { placeholder: 'Es. 20/20 condizionatori' }),
      {
        id: 'committente',
        type: 'cliente',
        label: 'Cliente / Ragione Sociale (rubrica)',
        placeholder: 'Cerca in rubrica o scrivi…',
        map: { name: 'nome', tax_id: 'p_iva_cf', address: 'indirizzo', cap: 'cap', city: 'comune', province: 'provincia', phone: 'telefono', email: 'email' },
        clientDefaults: { provincia: 'RM' },
        onChange: fillFirmatario,
      },
      text('committente.telefono', 'Telefono cliente'),
      text('committente.indirizzo', 'Indirizzo cliente'),
      text('committente.comune', 'Comune'),
      text('committente.p_iva_cf', 'P.IVA / Codice Fiscale', { uppercase: true }),
      text('committente.email', 'Email / PEC'),
      check('same_ubicazione', 'Il luogo di intervento coincide con l’indirizzo del cliente', { wide: true }),
      ...[
        text('ubicazione.indirizzo', 'Via / Piazza intervento'),
        text('ubicazione.civico', 'Civico / Km'),
        text('ubicazione.comune', 'Comune intervento'),
        text('ubicazione.scala', 'Scala'),
        text('ubicazione.piano', 'Piano'),
        text('ubicazione.interno', 'Interno'),
      ].map((field) => ({ ...field, when: (doc) => !doc.same_ubicazione })),
    ],
  },
  {
    id: 'impianto',
    tab: TAB_LAVORO,
    title: 'Altre informazioni (Apparecchio singolo, Catasto Lazio, 2° Tecnico, Referente)',
    collapsible: true,
    collapsed: true,
    summary: (doc) =>
      [doc.apparecchio?.marca, doc.codice_catasto ? `Catasto ${doc.codice_catasto}` : ''].filter(Boolean).join(' · ') || 'Opzionale',
    fields: [
      text('codice_catasto', 'Codice Catasto Impianto (Lazio)'),
      text('source_libretto_number', 'Rif. Libretto Impianto N°'),
      number('num_tecnici', 'N° Tecnici presenti'),
      text('secondo_tecnico', 'Eventuale 2° Tecnico / Aiutante'),
      text('referente_loco', 'Referente in loco'),
      text('telefono_loco', 'Telefono referente in loco'),
      text('apparecchio.tipo', 'Apparecchio singolo (tipo)', { placeholder: 'Es. Caldaia murale / Clima Dual Split' }),
      text('apparecchio.marca', 'Marca apparecchio'),
      text('apparecchio.modello', 'Modello apparecchio'),
      text('apparecchio.matricola', 'Matricola (S/N)'),
      text('apparecchio.anno', 'Anno'),
      number('apparecchio.potenza_kw', 'Potenza (kW)'),
      check('allegato_a_libretto', 'Stampa dicitura «Allegato al Libretto di Impianto (Regione Lazio R.R. 30/2020)»', { wide: true }),
    ],
  },
  {
    id: 'lavoro',
    tab: TAB_LAVORO,
    title: 'Tipologia, Difetto e Lavoro Eseguito',
    fields: [
      select('tipologia', 'Tipologia intervento', byId(TIPOLOGIE_INTERVENTO)),
      select('ambito', 'Ambito impianto (D.M. 37/08)', byId(AMBITI_IMPIANTO)),
      text('titolo_intervento', 'Oggetto breve intervento', { wide: true }),
      area('difetto_segnalato', 'Anomalia / Difetto segnalato (opzionale)'),
      area('lavoro_eseguito', 'Descrizione sintetica del lavoro eseguito (vuoto = righe a penna in stampa)', { rows: 3 }),
    ],
  },
  {
    id: 'checklist',
    tab: TAB_DETTAGLI,
    title: 'Operazioni di Manutenzione',
    fields: [
      { id: 'checklist_all', type: 'custom', component: ChecklistAllDone },
      {
        id: 'checklist_operazioni',
        type: 'repeater',
        label: 'Checklist (se vuota non viene stampata)',
        itemLabel: 'Voce',
        addLabel: '+ Aggiungi voce',
        onChange: withIds('checklist_operazioni', 'chk'),
        fields: [
          chips('stato', 'Esito', [
            { value: 'eseguito', label: '✓ Eseguito' },
            { value: 'anomalia', label: '! Anomalia' },
            { value: 'na', label: 'N/A' },
            { value: '', label: '____' },
          ], { default: 'eseguito' }),
          text('label', 'Operazione / Controllo'),
          text('nota', 'Nota / Rilievo (opzionale)'),
        ],
      },
    ],
  },
  {
    id: 'materiali',
    tab: TAB_DETTAGLI,
    title: 'Materiali Impiegati',
    fields: [
      {
        id: 'materiali',
        type: 'repeater',
        label: 'Ricambi e materiali',
        itemLabel: 'Materiale',
        addLabel: '+ Aggiungi materiale',
        onChange: withIds('materiali', 'ric'),
        fields: [
          text('descrizione', 'Descrizione materiale / ricambio'),
          text('codice', 'Codice / Marca (opzionale)'),
          number('quantita', 'Q.tà', { default: '1' }),
          text('unita', 'U.M.', { default: 'pz' }),
          amount('prezzo_unitario', '€ Unit.', { placeholder: 'Opz.' }),
        ],
      },
      check('stampa_righe_materiali_vuote', 'Stampa comunque una tabella con 3 righe vuote da compilare a penna sul posto', {
        wide: true,
        when: (doc) => !(doc.materiali || []).length,
      }),
    ],
  },
  {
    id: 'collaudo',
    tab: TAB_DETTAGLI,
    title: 'Verifiche Eseguite, Anomalie & Esito Finale',
    fields: [
      ...CONTROLLI_SICUREZZA.map((c) => ({ id: `controlli.${c.key}`, type: 'si_no_nc', label: c.label, blankLabel: '____' })),
      chips('rifiuti_gestione', 'Gestione rifiuti speciali / filtri (D.Lgs. 152/2006)', byId(RIFIUTI_OPZIONI)),
      text('rifiuti_note', 'Dettaglio rifiuti smaltiti (opzionale)', { wide: true, when: (doc) => doc.rifiuti_gestione !== 'nessuno' }),
      chips('esito', 'Esito finale dell’intervento', byId(ESITI_INTERVENTO)),
      area('raccomandazioni', 'Anomalie riscontrate / Sostituzioni consigliate'),
      area('prescrizioni_sicurezza', 'Prescrizioni di sicurezza (carenze gravi / diffida d’uso)'),
      date('data_prossima_manutenzione', 'Data prossimo controllo / visita'),
    ],
  },
  {
    id: 'fgas',
    tab: TAB_DETTAGLI,
    title: 'Sezione F-Gas (Rabbocchi, Recupero gas e Banca Dati D.P.R. 146/2018)',
    collapsible: true,
    collapsed: true,
    summary: (doc) => {
      if (!doc.fgas?.attivo) return 'Non attiva';
      const tco2 = computeTco2Eq(doc.fgas.kg_aggiunti, doc.fgas.fluido, doc.fgas.gwp);
      return `ATTIVA · ${doc.fgas.fluido || 'Gas'}${tco2 ? ` (${tco2} tCO₂eq)` : ''}`;
    },
    fields: [
      check('fgas.attivo', 'Includi riquadro Movimentazione F-Gas nel Rapporto PDF', { wide: true }),
      select('fgas.causale', 'Causale intervento F-Gas', CAUSALI_FGAS),
      text('fgas.fluido', 'Refrigerante (es. R32, R410A)', { onChange: applyFluido }),
      number('fgas.gwp', 'GWP (auto)'),
      number('fgas.kg_aggiunti', 'Kg aggiunti / rabboccati', { placeholder: 'Es. 0.45' }),
      number('fgas.kg_recuperati', 'Kg recuperati'),
      number('fgas.carica_totale_kg', 'Carica totale macchina (kg)'),
      text('fgas.patentino_fgas', 'N° Patentino F-Gas Tecnico'),
      check('fgas.fornito_da_terzi', 'Gas fornito dal cliente / terzi'),
      check('fgas.trasmesso_banca_dati', 'Già caricato su Banca Dati F-Gas (entro 30 gg)'),
    ],
  },
  {
    id: 'economico',
    tab: TAB_DETTAGLI,
    title: 'Riepilogo economico & Pagamento (opzionale — nascondibile in stampa)',
    collapsible: true,
    collapsed: true,
    summary: (doc) => {
      if (!doc.economico?.mostra_in_stampa) return 'Nascosto in stampa';
      const totals = computeInterventoTotals(doc);
      return totals.imponibile > 0 ? `Visibile in PDF · Tot. ${formatEuro(totals.totaleIvato)}` : 'Visibile in PDF (importi ____)';
    },
    fields: [
      check('economico.mostra_in_stampa', 'Mostra importi e riepilogo economico nel PDF (lascia spento per visite comprese nel canone)', { wide: true }),
      select('economico.stato_pagamento', 'Stato / Modalità pagamento', byId(STATI_PAGAMENTO)),
      amount('economico.diritto_chiamata', 'Diritto fisso di chiamata (€)', { placeholder: 'Es. 30' }),
      amount('economico.tariffa_oraria', 'Tariffa oraria manodopera (€/h)', { placeholder: 'Es. 40' }),
      select('economico.iva_percentuale', 'Aliquota IVA (%)', [
        { value: '10', label: '10% (Manutenzione residenziale)' },
        { value: '22', label: '22% (Ordinaria / Commerciale / Enti)' },
        { value: '0', label: '0% (Esente / Reverse Charge)' },
      ]),
      text('economico.note_economiche', 'Note economiche', { placeholder: 'Es. Seguirà fattura elettronica' }),
    ],
  },
  {
    id: 'firme',
    tab: TAB_FIRME,
    title: 'Firma su Schermo (Telefono / Tablet / PC)',
    fields: [
      text('nome_firmatario_cliente', 'Nome e Cognome di chi firma per il Cliente'),
      check('cliente_assente', 'Cliente assente al termine dell’intervento (firma differita)'),
      {
        id: 'firma_cliente',
        type: 'firma',
        label: 'Firma del Cliente / Responsabile',
        hint: 'Lascia vuoto se preferisci la firma a penna su carta',
        when: (doc) => !doc.cliente_assente,
        onChange: stampSignature,
      },
      { id: 'firma_tecnico', type: 'firma', label: 'Firma del Tecnico Esecutore' },
      { id: 'firma_default', type: 'custom', component: DefaultSignatureButton },
    ],
  },
  {
    id: 'foto',
    tab: TAB_FIRME,
    title: 'Foto Cantiere — Prima / Durante / Dopo',
    fields: [
      {
        id: 'photos',
        type: 'foto',
        label: 'Foto',
        addLabel: '+ Carica / Scatta foto',
        emptyText: 'Nessuna foto allegata a questo intervento.',
        maxSize: 1100,
        tags: ['Prima', 'Durante', 'Dopo'],
        tagKey: 'fase',
        defaultTag: 'Dopo',
      },
    ],
  },
];

export const interventoSchema = defineSchema({
  id: 'rapporti_intervento',
  title: 'Rapporto di Intervento',
  numbering: { series: 'rapporti_intervento' },
  defaults: createEmptyIntervento,
  sections,
  print: { layout: InterventoPrint },
});
