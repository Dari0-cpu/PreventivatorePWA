/** Cliente: forma, formattazione e rubrica (salvata sul dispositivo). */

export const SALUTATIONS = ['SPETT.LE', 'SPETT.LE DITTA', 'GENT.MO', 'Egr. Sig.', 'Egr. Dott.'];

const DIRECTORY_KEY = 'pv:clients:v1';

export function createEmptyClient() {
  return {
    salutation: 'SPETT.LE',
    name: '',
    address: '',
    cap: '',
    city: '',
    province: '',
    email: '',
    phone: '',
    tax_id: '',
  };
}

export function formatClientAddress(client) {
  if (!client) return '';
  const parts = [
    client.address,
    [client.cap, client.city].filter(Boolean).join(' '),
    client.province ? `(${client.province})` : '',
  ];
  return parts.filter((part) => part && String(part).trim()).join(', ').replace(', (', ' (');
}

export function clientLabel(client) {
  return (client?.name || '').trim() || 'Cliente senza nome';
}

export function clientSubLabel(client) {
  return formatClientAddress(client) || client?.tax_id || '';
}

export function loadClients() {
  try {
    const list = JSON.parse(window.localStorage.getItem(DIRECTORY_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Aggiunge o aggiorna (per nome) un cliente in rubrica; restituisce la rubrica. */
export function saveClientToDirectory(client) {
  const name = (client?.name || '').trim();
  if (!name) return loadClients();
  const key = name.toLowerCase();
  const others = loadClients().filter((item) => (item.name || '').trim().toLowerCase() !== key);
  const next = [{ ...client, name }, ...others].slice(0, 50);
  try {
    window.localStorage.setItem(DIRECTORY_KEY, JSON.stringify(next));
  } catch {
    /* storage non disponibile: la rubrica resta quella di prima */
  }
  return next;
}
