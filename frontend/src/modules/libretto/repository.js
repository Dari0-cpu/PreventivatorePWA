import { getRepository } from '../../core/data';
import { LIBRETTO_TABLE, normalizeLibretto } from './model';

/** I libretti salvati da versioni precedenti si completano in lettura, senza riscriverli. */
export function withNormalizedLibretti(repository) {
  return {
    ...repository,
    list: async (...args) => (await repository.list(...args)).map(normalizeLibretto),
  };
}

let shared = null;

/** Archivio dei libretti. Il numero si assegna al primo salvataggio. */
export function getLibrettoRepository() {
  const base = getRepository(LIBRETTO_TABLE, { numbering: { field: 'libretto_number' } });
  if (shared?.base !== base) shared = { base, repository: withNormalizedLibretti(base) };
  return shared.repository;
}
