import { SALUTATIONS } from '../../core/clients';
import { defineSchema } from '../../core/forms/schema';
import { PresetsField, SectionsField } from './fields';
import { createEmptyQuote, INTRO_PRESETS, NOTE_PRESETS, PAYMENT_PRESETS } from './model';
import { QuotePrint } from './print';

const text = (id, path, label, extra = {}) => ({ id, type: 'text', path, label, ...extra });

const presets = (id, target, list, append = true) => ({
  id,
  type: 'custom',
  component: PresetsField,
  target,
  presets: list,
  append,
});

/** Un campo nuovo = una riga qui (e, se va stampato, in print.jsx: il preventivo ha un layout suo). */
export const preventivoSchema = defineSchema({
  id: 'preventivo',
  title: 'Preventivo',
  defaults: createEmptyQuote,
  sections: [
    {
      id: 'emittente',
      title: 'La tua azienda',
      collapsible: true,
      collapsed: true,
      summary: (doc) => `${doc.issuer?.name || ''} · ${doc.issuer?.vat || 'P.IVA da compilare'}`,
      fields: [
        text('issuer_name', 'issuer.name', 'Ragione sociale'),
        text('issuer_logo', 'issuer.logo_text', 'Sigla logo', { hint: 'Due lettere usate come marchio testuale.' }),
        text('issuer_address', 'issuer.address', 'Sede'),
        text('issuer_vat', 'issuer.vat', 'P.IVA azienda'),
        text('issuer_email', 'issuer.email', 'Email azienda'),
        text('issuer_phone', 'issuer.phone', 'Telefono azienda'),
      ],
    },
    {
      id: 'intestatario',
      title: 'Intestatario',
      fields: [
        { id: 'client', type: 'cliente', label: 'Nome o ragione sociale' },
        text('salutation', 'client.salutation', 'Intestazione di cortesia', { suggestions: SALUTATIONS }),
        text('address', 'client.address', 'Indirizzo', { placeholder: 'Via, numero civico' }),
        text('cap', 'client.cap', 'CAP'),
        text('city', 'client.city', 'Città'),
        text('province', 'client.province', 'Provincia'),
        text('phone', 'client.phone', 'Telefono'),
        text('email', 'client.email', 'Email'),
        text('tax_id', 'client.tax_id', 'P.IVA / C.F.'),
      ],
    },
    {
      id: 'testata',
      title: 'Testata',
      fields: [
        text('quote_number', 'quote_number', 'Numero preventivo', { placeholder: 'Assegnato al salvataggio' }),
        { id: 'date', type: 'date', label: 'Data' },
        {
          id: 'object_title',
          type: 'textarea',
          label: 'Oggetto',
          rows: 2,
          hint: 'Compare come “OGGETTO:” sotto l’intestazione aziendale.',
        },
        text('doc_title', 'doc_title', 'Titolo (opzionale)'),
        { id: 'intro_text', type: 'textarea', label: 'Intestazione (opzionale)', rows: 2 },
        presets('intro_presets', 'intro_text', INTRO_PRESETS, false),
      ],
    },
    {
      id: 'voci',
      title: 'Voci del preventivo',
      fields: [{ id: 'sections', type: 'custom', component: SectionsField }],
    },
    {
      id: 'condizioni',
      title: 'Pagamento ed esclusioni',
      fields: [
        { id: 'show_total', type: 'checkbox', label: 'Mostra il TOTALE complessivo nel preventivo PDF' },
        { id: 'show_signatures', type: 'checkbox', label: 'Mostra il blocco firme per accettazione nel PDF' },
        { id: 'payment_terms', type: 'textarea', label: 'Modalità di pagamento', rows: 3 },
        presets('payment_presets', 'payment_terms', PAYMENT_PRESETS),
        { id: 'notes', type: 'textarea', label: 'Esclusioni', rows: 4 },
        presets('note_presets', 'notes', NOTE_PRESETS),
      ],
    },
  ],
  print: { layout: QuotePrint },
});
