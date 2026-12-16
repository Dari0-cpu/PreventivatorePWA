import { getRepository } from '../../core/data';
import { INTERVENTI_TABLE, normalizeIntervento } from './model';

/** I rapporti salvati da versioni precedenti si completano in lettura, senza riscriverli. */
export function withNormalizedInterventi(repository) {
  return {
    ...repository,
    list: async (...args) => (await repository.list(...args)).map(normalizeIntervento),
  };
}

let shared = null;

/** Archivio dei rapporti di intervento. Il numero si assegna al primo salvataggio. */
export function getInterventiRepository() {
  const base = getRepository(INTERVENTI_TABLE, { numbering: { field: 'rapporto_number' } });
  if (shared?.base !== base) shared = { base, repository: withNormalizedInterventi(base) };
  return shared.repository;
}
