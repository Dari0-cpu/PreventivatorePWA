import { getRepository } from '../../core/data';
import { RAEE_TABLE, raeeDefaultsFrom, saveRaeeDefaults } from './model';

/** A ogni salvataggio i dati aziendali (D6, RENTRI, targa, CdR) diventano i predefiniti. */
export function withRaeeDefaults(repository) {
  return {
    ...repository,
    save: (raee) => {
      saveRaeeDefaults(raeeDefaultsFrom(raee));
      return repository.save(raee);
    },
  };
}

let shared = null;

/** Archivio delle pratiche RAEE. Il numero DDT si assegna al primo salvataggio. */
export function getRaeeRepository() {
  const base = getRepository(RAEE_TABLE, { numbering: { field: 'ddt_number' } });
  if (shared?.base !== base) shared = { base, repository: withRaeeDefaults(base) };
  return shared.repository;
}
