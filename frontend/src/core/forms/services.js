import { createContext, useContext, useMemo } from 'react';
import { getAttachments } from '../data';
import { loadClients } from '../clients';
import { compressImage } from './image';

/**
 * Servizi esterni usati dai campi avanzati (allegati, rubrica clienti,
 * compressione foto). Di serie sono quelli veri; i test e i moduli possono
 * sostituirli con `<FormServicesProvider value={{ ... }}>`.
 */
export const FormServicesContext = createContext(null);

const defaults = {
  getAttachments,
  loadClients,
  compressImage,
  quotes: [], // preventivi in archivio, da cui si ricavano le voci già usate
};

export function useFormServices() {
  const override = useContext(FormServicesContext);
  return useMemo(() => ({ ...defaults, ...(override || {}) }), [override]);
}
