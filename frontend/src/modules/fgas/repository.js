import { getRepository } from '../../core/data';
import { FGAS_TABLE, saveFgasCertDefaults } from './model';

/**
 * Certificato, patentino e tecnico diventano i predefiniti quando cambiano: risalvare una scheda
 * vecchia (es. per segnarla trasmessa) non deve riportare indietro i numeri nuovi.
 */
export function withCertDefaults(repository) {
  return {
    ...repository,
    save: async (scheda) => {
      const prima = scheda.id ? await repository.get(scheda.id) : null;
      const { certificato_impresa, patentino_tecnico, tecnico_nome, tecnico_cf } = scheda;
      const cambiato = (campo) => scheda[campo] && scheda[campo] !== prima?.[campo];
      const tecnico = ['patentino_tecnico', 'tecnico_nome', 'tecnico_cf'].some(cambiato);
      if (tecnico || cambiato('certificato_impresa')) {
        saveFgasCertDefaults({
          ...(cambiato('certificato_impresa') && { certificato_impresa }),
          ...(tecnico && { patentino_tecnico, tecnico_nome, tecnico_cf }),
        });
      }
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
