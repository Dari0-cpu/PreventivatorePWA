// Pezzi di schema comuni ai due RCEE (Tipo 1 e Tipo 2): costruttori di campo e le sezioni
// "immobile" e "responsabile" della Sezione A.
import { QUALIFICHE_RESPONSABILE } from '../../libretto/librettoModel';

export const text = (id, label, extra = {}) => ({ id, type: 'text', label, ...extra });
export const number = (id, label, extra = {}) => ({ id, type: 'number', label, ...extra });
export const date = (id, label, extra = {}) => ({ id, type: 'date', label, now: false, ...extra });
export const triState = (id, label, extra = {}) => ({ id, type: 'si_no_nc', label, wide: true, ...extra });
export const yesNo = (id, label, extra = {}) => triState(id, label, { includeNc: false, wide: false, ...extra });

export const BLANK = '____ (in loco)';

const CLIENT_KEYS = ['indirizzo', 'comune', 'cap', 'telefono', 'email', 'p_iva'];
const COMPANY_PATTERN = /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|immobiliare|condominio|soc\.|studio|impresa|ditta)\b/i;

/**
 * Cliente scelto dalla rubrica -> Responsabile dell'impianto. Un'azienda va in "Ragione sociale";
 * una persona si divide in nome e cognome (prima parola = nome, il resto = cognome).
 */
function responsabileFromClient(item, current = {}) {
  const rawName = String(item.name || '').trim();
  const isCompany = Boolean(item.vat || item.p_iva) || COMPANY_PATTERN.test(rawName);
  const parts = rawName.split(/\s+/).filter(Boolean);
  return {
    ...current,
    ragione_sociale: isCompany ? rawName : '',
    nome: !isCompany && parts.length >= 2 ? parts[0] : '',
    cognome: !isCompany ? (parts.length >= 2 ? parts.slice(1).join(' ') : rawName) : '',
    p_iva: item.vat || item.tax_id || '',
    codice_fiscale: item.cf || item.tax_id || '',
    indirizzo: item.address || '',
    cap: item.cap || '',
    comune: item.city || '',
    provincia: item.province || 'RM',
    telefono: item.phone || '',
    email: item.email || '',
  };
}

/** Scelto un cliente dalla rubrica, i dati mancanti dell'ubicazione si completano con i suoi. */
function fillUbicazioneFromResponsabile(next, prev) {
  const before = prev.responsabile || {};
  const after = next.responsabile || {};
  const picked = CLIENT_KEYS.some((key) => (before[key] || '') !== (after[key] || ''));
  if (!picked) return next;
  const ub = next.ubicazione || {};
  return {
    ...next,
    ubicazione: {
      ...ub,
      indirizzo: ub.indirizzo || after.indirizzo || '',
      cap: ub.cap || after.cap || '',
      comune: ub.comune || after.comune || '',
      provincia: ub.provincia || after.provincia || 'RM',
    },
  };
}

export function sezioniAnagrafica(tab) {
  return [
  {
    id: 'immobile',
    tab,
    title: 'Altre informazioni immobile (Scala, Interno, Catasto, CAP, POD)',
    collapsible: true,
    collapsed: true,
    summary: (doc) => (doc.ubicazione?.foglio ? `Fg. ${doc.ubicazione.foglio}` : 'Opzionale'),
    fields: [
      text('ubicazione.scala', 'Scala'),
      text('ubicazione.piano', 'Piano'),
      text('ubicazione.interno', 'Interno'),
      text('ubicazione.foglio', 'Foglio'),
      text('ubicazione.particella', 'Particella'),
      text('ubicazione.subalterno', 'Subalterno'),
      text('ubicazione.cap', 'CAP'),
      text('ubicazione.provincia', 'Provincia', { uppercase: true }),
      text('ubicazione.pod', 'Codice POD (opzionale)'),
    ],
  },
  {
    id: 'responsabile',
    tab,
    title: 'Sezione A · Responsabile dell’impianto',
    fields: [
      {
        id: 'responsabile.qualifica',
        type: 'select',
        display: 'chips',
        label: 'Qualifica',
        allowBlank: false,
        wide: true,
        options: QUALIFICHE_RESPONSABILE.map((q) => ({ value: q.id, label: q.label })),
      },
      {
        id: 'responsabile',
        type: 'cliente',
        label: 'Ragione Sociale / Cliente (rubrica)',
        placeholder: 'Cerca in rubrica o scrivi…',
        map: { name: 'ragione_sociale' },
        fromClient: responsabileFromClient,
        onChange: fillUbicazioneFromResponsabile,
      },
      text('responsabile.cognome', 'Cognome (o Legale Rapp.)', { placeholder: BLANK }),
      text('responsabile.nome', 'Nome', { placeholder: BLANK }),
      text('responsabile.p_iva', 'P.IVA'),
      text('responsabile.codice_fiscale', 'Codice Fiscale', { uppercase: true }),
      text('responsabile.telefono', 'Telefono', { placeholder: BLANK }),
      text('responsabile.email', 'Email / PEC'),
    ],
  },
  ];
}
