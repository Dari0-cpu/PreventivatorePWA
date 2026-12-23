import { createEmptyClient } from '../../core/clients';
import { makeId } from '../../core/id';
import { formatEuro, lineTotal, parseAmount, round2, sum } from '../../core/money';
import { sanitizeQuoteDoc } from '../../core/sanitize';
import { formatDate, todayIso } from '../../lib/format';
import { noteBodyToQuoteHtml } from '../../notes/noteModel';
import { emptyStatusFields, needsFollowUp, quoteStatus, statusDetail } from './status';

/** Anagrafica emittente di partenza (modificabile e persistita). */
export const DEFAULT_ISSUER = {
  name: 'CRI.MA. IMPIANTI S.R.L.',
  address: 'Via Gabrio Casati 15, 00012 Guidonia (RM)',
  vat: '17953441007',
  email: 'info.crimaimpianti@gmail.com',
  phone: '+39 348 3352372',
  logo_text: 'CM',
};

const ISSUER_KEY = 'pv:issuer:v1';

export const DEFAULT_AMOUNT_NOTE = '+ IVA';

export const AMOUNT_NOTE_PRESETS = [
  '+ IVA',
  'IVA inclusa',
  '+ IVA cadauno',
  '+ IVA al metro lineare',
  '+ IVA al 10%',
  'fuori campo IVA',
  'prezzo a corpo',
];

/**
 * Prezzo unitario di una sezione (al metro, cadauno…): vale per unità, quindi resta fuori dal totale.
 * key '' = prezzo a corpo, entra nel totale.
 */
export const PRICE_BASIS = {
  ml: { label: 'Prezzo al metro lineare', short: 'al metro lineare', suffix: '/ml' },
  mq: { label: 'Prezzo al metro quadro', short: 'al metro quadro', suffix: '/mq' },
  cad: { label: 'Prezzo cadauno', short: 'cadauno', suffix: ' cad.' },
  ora: { label: 'Prezzo orario', short: "all'ora", suffix: '/ora' },
};

/** Come conta la sezione: 'total' (nel totale), 'optional' (alternativa) o 'unit' (prezzo unitario). */
export function sectionPricing(section = {}) {
  const basis = PRICE_BASIS[section.price_basis];
  if (basis) return { kind: 'unit', key: section.price_basis, ...basis };
  if (section.is_optional) return { kind: 'optional', label: 'Opzione alternativa', suffix: '' };
  return { kind: 'total', label: '', suffix: '' };
}

export const UNIT_PRESETS = ['a corpo', 'pz', 'cad.', 'ml', 'mq', 'mc', 'kg', 'h'];

export const INTRO_PRESETS = [
  {
    label: 'Richiesta e sopralluogo',
    value:
      'A seguito della Vs. cortese richiesta e dal sopralluogo effettuato Vi rimettiamo la nostra migliore offerta.',
  },
  {
    label: 'Richiesta offerta',
    value:
      'A seguito della Vs. cortese richiesta, Vi rimettiamo la nostra migliore offerta per quanto di seguito descritto.',
  },
];

export const PAYMENT_PRESETS = [
  { label: '30% acconto', value: '30% all’ordine\nSaldo fine lavori' },
  { label: 'A SAL', value: '30% inizio lavori\n30% schemature ultimate\n20% montaggi\nSaldo al collaudo' },
  { label: 'Bonifico 30 gg', value: 'Bonifico bancario a 30 giorni data fattura' },
];

export const NOTE_PRESETS = [
  { label: 'Tutto il non specificato', value: 'Tutto quello non espressamente specificato.' },
  { label: 'Opere murarie', value: 'Opere murarie' },
  {
    label: 'Area libera',
    value:
      'L’area di lavoro deve essere lasciata completamente libera da cose e persone per tutta la durata dell’intervento.',
  },
  { label: 'Soggetto a revisione', value: 'Il presente preventivo è da ritenersi indicativo e soggetto a revisione.' },
  { label: 'Opere edili escluse', value: 'Sono escluse dal presente preventivo tutte le opere edili e murarie.' },
];

export const SECTION_TITLE_PRESETS = [
  'IMPIANTO IDRAULICO',
  'CLIMATIZZAZIONE',
  'FORNITURA E INSTALLAZIONE CLIMATIZZATORI',
  'OPERE MURARIE',
  'LAVORAZIONI AL METRO',
  'OPZIONE 1',
];

/* ------------------------------ emittente ----------------------------- */

export function loadIssuer() {
  try {
    return JSON.parse(window.localStorage.getItem(ISSUER_KEY) || 'null') || { ...DEFAULT_ISSUER };
  } catch {
    return { ...DEFAULT_ISSUER };
  }
}

export function saveIssuer(issuer) {
  try {
    window.localStorage.setItem(ISSUER_KEY, JSON.stringify(issuer));
  } catch {
    /* storage non disponibile: nessun danno */
  }
}

/* ------------------------------ documento ----------------------------- */

export function createEmptyLine() {
  return { id: makeId(), code: '', description: '', unit: 'a corpo', quantity: 1, unit_price: '' };
}

export function createEmptySection(title = '', type = 'textual') {
  return {
    id: makeId(),
    type, // 'textual' | 'boq'
    pricing_mode: 'total', // 'total' | 'single' (usato per type === 'textual')
    boq_mode: 'metric', // 'metric' (computo metrico) | 'unit_prices' (elenco prezzi)
    title: title || (type === 'boq' ? 'COMPUTO METRICO ESTIMATIVO' : ''),
    is_optional: false,
    price_basis: '', // '' | 'ml' | 'mq' | 'cad' | 'ora' (fuori dal totale)
    body: '',
    section_notes: '',
    notes_position: 'above',
    amount: '',
    amount_note: DEFAULT_AMOUNT_NOTE,
    lines: [createEmptyLine()],
  };
}

/** Documento nuovo. Il numero si assegna al primo salvataggio. */
export function createEmptyQuote() {
  return {
    quote_number: '',
    date: todayIso(),
    object_title: '',
    doc_title: '',
    intro_text: '',
    payment_terms: '',
    notes: '',
    show_total: false,
    show_signatures: true,
    ...emptyStatusFields(),
    issuer: loadIssuer(),
    client: createEmptyClient(),
    sections: [createEmptySection('Preventivo di spesa')],
  };
}

/** Rende coerente un preventivo parziale o di una versione precedente (archivio, bozza, .json). */
export function hydrateQuote(raw) {
  const base = createEmptyQuote();
  const draft = sanitizeQuoteDoc(raw);
  if (!draft) return base;

  const sections =
    Array.isArray(draft.sections) && draft.sections.length > 0
      ? draft.sections.map((section) => ({
          type: 'textual',
          pricing_mode: 'total',
          boq_mode: 'metric',
          ...section,
          lines:
            Array.isArray(section.lines) && section.lines.length > 0
              ? section.lines.map((line) => ({
                  code: '',
                  unit: 'a corpo',
                  quantity: 1,
                  unit_price: '',
                  description: '',
                  ...line,
                }))
              : [createEmptyLine()],
        }))
      : base.sections;

  return {
    ...base,
    ...draft,
    doc_title: draft.doc_title ?? '',
    show_signatures: draft.show_signatures ?? true, // i preventivi vecchi avevano già le firme
    intro_text: draft.intro_text ?? '',
    issuer: draft.issuer || base.issuer,
    client: { ...base.client, ...(draft.client || {}) },
    sections,
  };
}

const filled = (value) => String(value ?? '').trim() !== '';

/** Niente di scritto: non vale la pena salvarlo come bozza né chiedere conferma. */
export function isQuoteBlank(doc) {
  if (!doc) return true;
  const header = [doc.client?.name, doc.object_title, doc.doc_title, doc.intro_text, doc.payment_terms, doc.notes];
  if (header.some(filled)) return false;
  return (doc.sections || []).every(
    (section) =>
      !filled(section.body) &&
      !filled(section.amount) &&
      !filled(section.section_notes) &&
      (section.lines || []).every((line) => !filled(line.description) && !filled(line.unit_price)),
  );
}

export function duplicateQuote(doc) {
  const copy = { ...doc, ...emptyStatusFields(), quote_number: '', date: todayIso() };
  delete copy.id;
  delete copy.created_at;
  delete copy.updated_at;
  delete copy.sign_marks; // timbro e firma valgono per l'originale
  return copy;
}

/* -------------------------------- importi ----------------------------- */

/** Importo di una riga in base al tipo di sezione (gli sconti sono negativi). */
export function computeLineAmount(line, section) {
  if (!line) return 0;
  if (section?.type === 'boq') {
    if (section.boq_mode === 'unit_prices') return 0;
    return lineTotal(line.quantity, line.unit_price);
  }
  return round2(line.unit_price);
}

export function computeSectionAmount(section) {
  if (!section) return 0;
  if (section.type === 'boq' || section.pricing_mode === 'single') {
    return sum((section.lines || []).map((line) => computeLineAmount(line, section)));
  }
  return round2(section.amount);
}

/** Totali: le opzioni alternative restano fuori dal totale generale. */
export function computeQuoteTotals(sections = []) {
  const bySection = {};
  const totalParts = [];
  const optionParts = [];
  let unitPriced = 0;
  (sections || []).forEach((section) => {
    const amount = computeSectionAmount(section);
    bySection[section.id] = { amount };
    const kind = sectionPricing(section).kind;
    if (kind === 'unit') unitPriced += 1;
    else (kind === 'optional' ? optionParts : totalParts).push(amount);
  });
  return { total: sum(totalParts), optionsTotal: sum(optionParts), unitPriced, bySection };
}

/** Righe che meritano di essere stampate. */
export function filledLines(section) {
  return (section.lines || []).filter(
    (line) => filled(line.description) || parseAmount(line.unit_price) !== 0 || filled(line.code),
  );
}

/* ------------------------------ sezioni e righe ----------------------- */

const mapSection = (doc, sectionId, change) => ({
  ...doc,
  sections: doc.sections.map((section) => (section.id === sectionId ? change(section) : section)),
});

export const addSection = (doc, type) => ({
  ...doc,
  sections: [...doc.sections, createEmptySection('', type === 'boq' ? 'boq' : 'textual')],
});

/** key: nome del campo, oppure un oggetto con più campi da cambiare insieme. */
export const updateSection = (doc, sectionId, key, value) =>
  mapSection(doc, sectionId, (section) =>
    typeof key === 'object' ? { ...section, ...key } : { ...section, [key]: value },
  );

export const removeSection = (doc, sectionId) =>
  doc.sections.length <= 1 ? doc : { ...doc, sections: doc.sections.filter((s) => s.id !== sectionId) };

export function moveSection(doc, sectionId, direction) {
  const index = doc.sections.findIndex((section) => section.id === sectionId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= doc.sections.length) return doc;
  const sections = [...doc.sections];
  const [moved] = sections.splice(index, 1);
  sections.splice(target, 0, moved);
  return { ...doc, sections };
}

export const addLine = (doc, sectionId) =>
  mapSection(doc, sectionId, (section) => ({ ...section, lines: [...(section.lines || []), createEmptyLine()] }));

export const updateLine = (doc, sectionId, lineId, key, value) =>
  mapSection(doc, sectionId, (section) => ({
    ...section,
    lines: (section.lines || []).map((line) => (line.id === lineId ? { ...line, [key]: value } : line)),
  }));

export const duplicateLine = (doc, sectionId, lineId) =>
  mapSection(doc, sectionId, (section) => {
    const lines = [...(section.lines || [])];
    const index = lines.findIndex((line) => line.id === lineId);
    if (index < 0) return section;
    lines.splice(index + 1, 0, { ...lines[index], id: makeId() });
    return { ...section, lines };
  });

export const removeLine = (doc, sectionId, lineId) =>
  mapSection(doc, sectionId, (section) => {
    const remaining = (section.lines || []).filter((line) => line.id !== lineId);
    return { ...section, lines: remaining.length > 0 ? remaining : [createEmptyLine()] };
  });

/** Accoda un testo preimpostato (pagamento, esclusioni). */
export function appendText(doc, key, text) {
  const current = doc[key] ? doc[key].trimEnd() : '';
  return { ...doc, [key]: current ? `${current}\n${text}` : text };
}

/* ------------------------------ crea da… ------------------------------ */

const withFirstSection = (doc, title, body) =>
  body?.trim()
    ? { ...doc, sections: [{ ...createEmptySection(title || 'Preventivo di spesa'), body: noteBodyToQuoteHtml(body) }] }
    : doc;

export function createQuoteFromNote(note) {
  const base = createEmptyQuote();
  const title = note.title?.trim() || '';
  return withFirstSection(
    { ...base, client: { ...base.client, ...(note.client || {}) }, object_title: title },
    title,
    note.body,
  );
}

export function createQuoteFromIntervento(item) {
  const base = createEmptyQuote();
  const c = item.committente || {};
  const lines = [
    item.difetto_segnalato ? `Riscontro sopralluogo: ${item.difetto_segnalato}` : '',
    item.raccomandazioni ? `Intervento proposto: ${item.raccomandazioni}` : '',
    ...(item.materiali || [])
      .filter((m) => m.descrizione)
      .map((m) => `- ${m.descrizione} (${m.quantita || 1} ${m.unita || 'pz'})`),
  ].filter(Boolean);

  return withFirstSection(
    {
      ...base,
      client: {
        ...base.client,
        name: c.nome || '',
        tax_id: c.p_iva_cf || '',
        address: c.indirizzo || '',
        cap: c.cap || '',
        city: c.comune || '',
        province: c.provincia || 'RM',
        phone: c.telefono || '',
        email: c.email || '',
      },
      object_title:
        item.titolo_intervento || `Preventivo lavori (Rif. Rapporto Intervento N° ${item.rapporto_number || '—'})`,
    },
    item.titolo_intervento,
    lines.join('\n'),
  );
}

/* ---------------------------- archivio e file ------------------------- */

const text = (value) => String(value ?? '').trim();

export function quoteToRow(doc) {
  return {
    quote_number: text(doc.quote_number),
    date: text(doc.date),
    client_name: text(doc.client?.name),
    object_title: text(doc.object_title),
    total: computeQuoteTotals(doc.sections).total,
  };
}

export function quoteSearchText(item) {
  return [item.quote_number, item.client?.name, item.object_title].join(' ').toLowerCase();
}

export function describeQuote(item) {
  return {
    title: `Preventivo N° ${item.quote_number || '—'}`,
    subtitle: [item.client?.name || 'Cliente senza nome', item.object_title].filter(Boolean).join(' · '),
    meta: formatDate(item.date) || '—',
    amount: formatEuro(computeQuoteTotals(item.sections).total),
    badge: { label: statusDetail(item), tone: needsFollowUp(item) ? 'warn' : quoteStatus(item).tone },
  };
}

/** Legge un preventivo esportato; lancia un errore se non lo è. */
export function parseQuoteFile(content) {
  const parsed = JSON.parse(content);
  if (!parsed || !Array.isArray(parsed.sections)) throw new Error('File non valido.');
  return hydrateQuote(parsed);
}

/** Scarica il preventivo come file .json. */
export function exportQuoteToFile(quote) {
  const safe = (value, fallback) => (text(value) || fallback).replace(/[^a-zA-Z0-9_-]/g, '_');
  const blob = new Blob([JSON.stringify(quote, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Preventivo_${safe(quote.quote_number, 'bozza')}_${safe(quote.client?.name, 'cliente')}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
