import { defineSchema } from '../../core/forms/schema';
import { GIORNI, dataEstesa, noteOperative, problemaData, spostaVisite, totaleVisite } from './calendario';
import { CalendarioPrint } from './calendarioPrint';

/** Anno o giorno cambiati: si spostano le visite, e la nota sul giorno se è ancora quella di serie. */
const riprogramma = (next, prev) => ({
  ...next,
  visite: spostaVisite(next),
  note: prev.note === noteOperative(prev) ? noteOperative(next) : next.note,
});

/** Il totale segue le righe finché non lo si scrive a mano. */
const aggiornaTotale = (next, prev) =>
  prev.totale_visite === totaleVisite(prev.visite) ? { ...next, totale_visite: totaleVisite(next.visite) } : next;

function controlloData({ data }, doc) {
  const problema = problemaData(data);
  if (problema) return `Attenzione: ${problema}`;
  if (data.slice(0, 4) !== String(doc.anno)) return `Attenzione: non è nel ${doc.anno}`;
  const giorno = new Date(`${data}T12:00:00`).getDay();
  return giorno === doc.giorno ? dataEstesa(data) : `${dataEstesa(data)} — attenzione: giorno diverso dagli altri`;
}

export const calendarioSchema = defineSchema({
  id: 'calendario_manutenzione',
  title: 'Calendario manutenzione',
  print: { layout: CalendarioPrint },
  sections: [
    {
      id: 'dati',
      title: 'Anno e dati del contratto',
      fields: [
        {
          id: 'anno',
          type: 'select',
          label: 'Anno',
          allowBlank: false,
          options: ({ anno }) => [-1, 0, 1, 2].map((n) => anno + n),
          onChange: riprogramma,
          hint: 'Cambiando anno o giorno le date si spostano al giorno utile più vicino',
        },
        { id: 'giorno', type: 'select', label: 'Giorno delle visite', allowBlank: false, options: GIORNI, onChange: riprogramma },
        { id: 'committente', type: 'text', label: 'Committente', wide: true },
        { id: 'ubicazione', type: 'text', label: 'Ubicazione impianto', wide: true },
        { id: 'impianti', type: 'text', label: 'Impianti in contratto', wide: true },
        { id: 'totale_visite', type: 'text', label: 'Totale visite annue', wide: true },
      ],
    },
    {
      id: 'visite',
      title: 'Visite',
      fields: [
        {
          id: 'visite',
          type: 'repeater',
          label: 'Nel PDF le visite escono in ordine di data',
          itemLabel: (row) => [dataEstesa(row.data) || 'Data da scegliere', row.titolo].filter(Boolean).join(' · '),
          addLabel: '+ Aggiungi visita',
          emptyText: 'Nessuna visita: aggiungine una.',
          onChange: aggiornaTotale,
          fields: [
            { id: 'data', type: 'date', label: 'Data proposta', now: false, default: '' },
            { id: 'controllo', type: 'computed', label: 'Controllo data', compute: controlloData },
            { id: 'titolo', type: 'text', label: 'Tipologia di intervento', default: '' },
            { id: 'impianti', type: 'text', label: 'Impianti interessati', default: '' },
            { id: 'descrizione', type: 'textarea', label: 'Descrizione breve', rows: 2, default: '' },
            { id: 'riferimento', type: 'textarea', label: 'Riferimento', rows: 2, default: '' },
          ],
        },
      ],
    },
    {
      id: 'note',
      title: 'Note operative',
      fields: [
        { id: 'note_titolo', type: 'text', label: 'Titolo delle note', wide: true },
        { id: 'note', type: 'textarea', label: 'Note (una per riga)', rows: 7 },
      ],
    },
  ],
});
