/** Contratto nel formato già salvato su Supabase / localStorage (prima della migrazione). */
export const contrattoLegacy = () => ({
  id: 'cnt_mf1_old1',
  contratto_number: '12',
  date: '2026-03-10',
  profilo: 'completo',
  include_copertina: true,
  titolo_copertina: 'CONTRATTO CONDOMINIO AURORA',
  data_inizio: '2026-04-01',
  data_scadenza: '2027-03-31',
  durata_anni: '1',
  source_libretto_number: '4',
  committente: { qualifica: 'amministratore', ragione_sociale: 'Condominio Aurora', nome: 'Ada', cognome: 'Neri', p_iva: '01234567890', comune: 'Tivoli', provincia: 'RM' },
  ubicazione: { indirizzo: 'Via Roma', civico: '3', comune: 'Tivoli', provincia: 'RM' },
  apparecchi: [{ id: 'app_1', sigla: 'GF 1', categoria: 'Pompa di calore', fabbricante: 'Daikin', modello: 'X1', matricola: 'S1' }],
  modalita_corrispettivo: 'tabella',
  voci_servizio: [
    { id: 'svc_1', titolo: 'Pulizia condizionatori', modalita_calcolo: 'quantita', moltiplicatore: '10', prezzo_unitario: '30,00', interventi_anno: '5', operazioni_testo: 'Filtri\nScocche' },
  ],
  canone_annuo: '',
  clausole: { requisiti_dm37: true, scheda_intervento: true },
  created_at: '2026-03-10T08:00:00.000Z',
  updated_at: '2026-03-10T09:00:00.000Z',
});
