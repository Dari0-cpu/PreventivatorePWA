import { getRepository } from '../../core/data';
import { RCEE1_TABLE } from './model';

/** Archivio degli RCEE Tipo 1. Il numero si assegna al primo salvataggio. */
export function getRcee1Repository() {
  return getRepository(RCEE1_TABLE, { numbering: { field: 'rcee_number' } });
}
