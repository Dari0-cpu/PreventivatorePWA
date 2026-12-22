import { formatDate, todayIso } from '../../lib/format';

/** Ciclo di vita del preventivo. I documenti senza stato (versioni vecchie) valgono come bozze. */
export const QUOTE_STATUSES = [
  { id: 'bozza', label: 'Bozza', plural: 'Bozze', tone: 'neutral' },
  { id: 'inviato', label: 'Inviato', plural: 'Inviati', tone: 'info' },
  { id: 'accettato', label: 'Accettato', plural: 'Accettati', tone: 'ok' },
  { id: 'rifiutato', label: 'Rifiutato', plural: 'Rifiutati', tone: 'danger' },
];

export const FOLLOW_UP_DAYS = 7;

export const emptyStatusFields = () => ({ status: 'bozza', sent_at: '', reminded_at: '', outcome_at: '' });

export function quoteStatus(doc) {
  return QUOTE_STATUSES.find((s) => s.id === doc?.status) || QUOTE_STATUSES[0];
}

/** Giorni interi tra due date ISO (null se una manca o non è valida). */
export function daysBetween(fromIso, toIso) {
  if (!fromIso || !toIso) return null;
  const from = Date.parse(`${String(fromIso).slice(0, 10)}T12:00:00Z`);
  const to = Date.parse(`${String(toIso).slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(from) || Number.isNaN(to) ? null : Math.round((to - from) / 86400000);
}

/** Campi da aggiornare quando il preventivo passa a `status`. */
export function statusPatch(doc, status, today = todayIso()) {
  if (status === 'bozza') return emptyStatusFields();
  if (status === 'inviato') {
    return { status, sent_at: doc?.sent_at || today, reminded_at: doc?.reminded_at || '', outcome_at: '' };
  }
  return { status, sent_at: doc?.sent_at || '', reminded_at: doc?.reminded_at || '', outcome_at: today };
}

/** Giorni dall'ultimo contatto (invio o sollecito) di un preventivo in attesa di risposta. */
export function waitingDays(doc, today = todayIso()) {
  if (quoteStatus(doc).id !== 'inviato') return null;
  return daysBetween(doc.reminded_at || doc.sent_at, today);
}

export function needsFollowUp(doc, today = todayIso()) {
  const days = waitingDays(doc, today);
  return days !== null && days >= FOLLOW_UP_DAYS;
}

const ago = (days) => (days <= 0 ? 'oggi' : days === 1 ? 'ieri' : `${days} giorni fa`);

/** "Inviato 10 giorni fa", "Accettato il 12/12/2026"… */
export function statusDetail(doc, today = todayIso()) {
  const { id, label } = quoteStatus(doc);
  if (id === 'inviato') {
    if (doc.reminded_at) return `Sollecitato ${ago(daysBetween(doc.reminded_at, today) ?? 0)}`;
    const days = daysBetween(doc.sent_at, today);
    return days === null ? label : `${label} ${ago(days)}`;
  }
  if (id !== 'bozza' && doc.outcome_at) return `${label} il ${formatDate(doc.outcome_at)}`;
  return label;
}
