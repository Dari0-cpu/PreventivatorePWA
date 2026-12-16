/** Data/ora locali nei formati che usano gli <input> HTML (mai UTC: l'ora è quella del tecnico). */

const pad = (n) => String(n).padStart(2, '0');

export function nowDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function nowTime(d = new Date()) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function nowDateTime(d = new Date()) {
  return `${nowDate(d)}T${nowTime(d)}`;
}

/** "2026-03-07" -> "07/03/2026"; altri valori restano invariati. */
export function formatDateIt(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(value || '');
}

/** "2026-03-07T14:30" -> "07/03/2026 14:30". */
export function formatDateTimeIt(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(String(value || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : formatDateIt(value);
}
