import { getRepository } from '../../core/data';

/** Archivio dei preventivi (tabella `quotes`). Il numero si assegna al primo salvataggio. */
export function getPreventiviRepository() {
  return getRepository('quotes', { numbering: { field: 'quote_number' } });
}
