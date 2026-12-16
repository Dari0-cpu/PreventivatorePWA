import { getRepository } from '../../core/data';
import { CONTRATTI_TABLE, normalizeContratto } from './model';

/** I contratti salvati da versioni precedenti si completano in lettura, senza riscriverli. */
export function withNormalizedContratti(repository) {
  return {
    ...repository,
    list: async (...args) => (await repository.list(...args)).map(normalizeContratto),
  };
}

let shared = null;

/** Archivio dei contratti. Il numero si assegna al primo salvataggio. */
export function getContrattiRepository() {
  const base = getRepository(CONTRATTI_TABLE, { numbering: { field: 'contratto_number' } });
  if (shared?.base !== base) shared = { base, repository: withNormalizedContratti(base) };
  return shared.repository;
}
