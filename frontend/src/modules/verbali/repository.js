import { getRepository } from '../../core/data';
import { VERBALI_TABLE } from './model';

/** Archivio dei verbali (uno solo per tutta l'app). Il numero si assegna al primo salvataggio. */
export function getVerbaliRepository() {
  return getRepository(VERBALI_TABLE, { numbering: { field: 'verbale_number' } });
}
