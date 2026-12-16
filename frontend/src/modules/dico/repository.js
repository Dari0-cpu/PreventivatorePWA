import { getRepository } from '../../core/data';
import { DICO_TABLE, normalizeDico, saveRtDefaults } from './model';

/**
 * Le DiCo vecchie si completano in lettura, senza riscriverle. Al salvataggio
 * i dati del Responsabile Tecnico diventano quelli proposti alla DiCo successiva.
 */
export function withDicoRules(repository) {
  return {
    ...repository,
    list: async (...args) => (await repository.list(...args)).map(normalizeDico),
    save: async (doc) => {
      const saved = await repository.save(doc);
      if (saved.rt) saveRtDefaults(saved.rt);
      return saved;
    },
  };
}

let shared = null;

/** Archivio delle DiCo. Il numero si assegna al primo salvataggio. */
export function getDicoRepository() {
  const base = getRepository(DICO_TABLE, { numbering: { field: 'dico_number' } });
  if (shared?.base !== base) shared = { base, repository: withDicoRules(base) };
  return shared.repository;
}
