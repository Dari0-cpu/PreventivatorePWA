/** Preventivo salvato dalla prima versione dell'app: niente type/boq_mode/doc_title. */
export const preventivoVecchio = () => ({
  id: 'quote-old-1',
  quote_number: '20',
  date: '2025-03-02',
  object_title: 'Rifacimento bagno',
  payment_terms: '30% all’ordine',
  notes: 'Opere murarie',
  show_total: true,
  updated_at: '2025-03-02T10:00:00.000Z',
  client: { name: 'Rossi Mario', address: 'Via Roma 1', cap: '00012', city: 'Guidonia', province: 'RM' },
  sections: [
    { id: 's1', title: 'IMPIANTO IDRAULICO', body: '<ul><li>Posa tubazioni</li></ul>', amount: '1.250', amount_note: '+ IVA' },
    { id: 's2', title: 'LAVORI AGGIUNTIVI', pricing_mode: 'single', amount_note: '+ IVA', lines: [{ id: 'l1', description: 'Sifone', unit_price: '80' }] },
  ],
});
