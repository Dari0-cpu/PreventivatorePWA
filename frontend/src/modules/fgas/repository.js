import { getRepository } from '../../core/data';
import { FGAS_TABLE, saveFgasCertDefaults } from './model';

/** A ogni salvataggio certificato, patentino e tecnico diventano i predefiniti. */
export function withCertDefaults(repository) {
  return {
    ...repository,
    save: (scheda) => {
      if (scheda.certificato_impresa || scheda.patentino_tecnico || scheda.tecnico_nome) saveFgasCertDefaults(scheda);
      return repository.save(scheda);
    },
  };
}

let shared = null;

/** Archivio delle schede F-Gas. Il numero si assegna al primo salvataggio. */
export function getFgasRepository() {
  const base = getRepository(FGAS_TABLE, { numbering: { field: 'scheda_number' } });
  if (shared?.base !== base) shared = { base, repository: withCertDefaults(base) };
  return shared.repository;
}
