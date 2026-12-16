import { getRepository } from '../../core/data';
import { RCEE2_TABLE } from './model';

/** Archivio degli RCEE Tipo 2. Il numero si assegna al primo salvataggio. */
export function getRcee2Repository() {
  return getRepository(RCEE2_TABLE, { numbering: { field: 'rcee_number' } });
}
