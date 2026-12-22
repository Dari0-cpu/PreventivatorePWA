/**
 * Clienti ricavati da tutti i documenti (che si sincronizzano) più la rubrica del dispositivo:
 * chi ha almeno un documento compare quindi su ogni dispositivo.
 */

const text = (value) => String(value ?? '').trim();

/** "ROSSI Mario" e "Mario Rossi", "Verdi S.r.l." e "Verdi srl" sono lo stesso cliente. */
export function clientKey(name) {
  return text(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f.'’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .sort()
    .join(' ');
}

const fromPerson = (p = {}) => ({
  name: text(p?.ragione_sociale) || [p?.cognome, p?.nome].map(text).filter(Boolean).join(' '),
  address: [p?.indirizzo, p?.civico].map(text).filter(Boolean).join(' '),
  cap: text(p?.cap),
  city: text(p?.comune),
  // "RM" è il valore di partenza dei moduli: senza comune non dice nulla
  province: text(p?.comune) ? text(p?.provincia) : '',
  phone: text(p?.telefono),
  email: text(p?.email),
  tax_id: text(p?.p_iva_cf) || text(p?.p_iva) || text(p?.codice_fiscale),
});

const fromClient = (c = {}) => ({
  name: text(c?.name),
  address: text(c?.address),
  cap: text(c?.cap),
  city: text(c?.city),
  province: text(c?.province),
  phone: text(c?.phone),
  email: text(c?.email),
  tax_id: text(c?.tax_id),
  ...(text(c?.salutation) ? { salutation: text(c.salutation) } : {}),
});

const CONTACT = {
  quote: (d) => fromClient(d.client),
  dico: (d) => fromClient(d.client),
  notes: (d) => fromClient(d.client),
  interventi: (d) => fromPerson(d.committente),
  contratti: (d) => fromPerson(d.committente),
  verbali: (d) => fromPerson(d.committente),
  raee: (d) => fromPerson(d.cliente),
  fgas: (d) => fromPerson(d.operatore),
  rcee1: (d) => fromPerson(d.responsabile),
  rcee: (d) => fromPerson(d.responsabile),
  libretto: (d) => {
    const person = fromPerson(d.responsabile);
    const name = text(d.committente_nome);
    // I recapiti del responsabile valgono solo se è la stessa persona del committente
    return !name || clientKey(name) === clientKey(person.name) ? { ...person, name: name || person.name } : fromClient({ name });
  },
};

export function documentContact(item) {
  return CONTACT[item.module]?.(item.raw || {}) || null;
}

/**
 * @param {object[]} items  elenco unico dei documenti (buildDashboardData().allItems), dal più recente
 * @param {object[]} saved  rubrica del dispositivo: i suoi dati hanno la precedenza
 * @returns {{ key, client, items }[]} in ordine alfabetico
 */
export function buildClientDirectory(items = [], saved = []) {
  const map = new Map();
  const add = (contact, item) => {
    const key = clientKey(contact?.name);
    if (!key) return;
    const entry = map.get(key) || { key, client: { ...contact }, items: [] };
    Object.entries(contact).forEach(([field, value]) => {
      if (value && !entry.client[field]) entry.client[field] = value;
    });
    if (item) entry.items.push(item);
    map.set(key, entry);
  };
  saved.forEach((client) => add(fromClient(client)));
  items.forEach((item) => add(documentContact(item), item));
  return [...map.values()].sort((a, b) => a.client.name.localeCompare(b.client.name, 'it', { sensitivity: 'base' }));
}

/** Dati del cliente nei nomi usati dai moduli tecnici (committente). */
export function clientToCommittente(client) {
  return {
    nome: client.name || '',
    p_iva_cf: client.tax_id || '',
    indirizzo: client.address || '',
    cap: client.cap || '',
    comune: client.city || '',
    provincia: client.province || 'RM',
    telefono: client.phone || '',
    email: client.email || '',
  };
}
