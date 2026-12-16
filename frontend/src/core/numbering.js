/**
 * Numerazione progressiva dei documenti.
 *
 * Il numero si assegna al primo salvataggio (non all'apertura). Online lo
 * decide il server con `next_doc_number` (atomico, vedi migrazione 0002);
 * offline si usa "massimo locale + 1" e un eventuale doppione viene segnalato
 * dal sync (indice unico sul server).
 *
 * Formato (`format`):
 *   '{n}'            -> 1, 2, 3 ...
 *   '{n:3}/{yyyy}'   -> 007/2026   (zeri iniziali + anno, il contatore riparte ogni anno)
 *   non indicato     -> come l'ultimo numero esistente (zeri iniziali e suffisso
 *                       conservati: "009A" -> "010A"), come il vecchio codice.
 */

const TOKEN = /\{(n|yyyy|yy)(?::(\d+))?\}/g;

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasYear(format) {
  return Boolean(format) && /\{yy(yy)?\}/.test(format);
}

/** Legge "009A" -> { n: 9, width: 3, suffix: 'A' }. */
export function parseNumber(value) {
  const match = String(value ?? '')
    .trim()
    .match(/^(\d+)(.*)$/);
  if (!match) return null;
  return { n: parseInt(match[1], 10), width: match[1].length, suffix: match[2] || '' };
}

/** Compila un formato esplicito con il numero e l'anno dati. */
export function formatNumber(format, n, year = new Date().getFullYear()) {
  return format.replace(TOKEN, (_, token, width) => {
    if (token === 'n') return String(n).padStart(Number(width) || 0, '0');
    const full = String(year).padStart(4, '0');
    return token === 'yyyy' ? full : full.slice(-2);
  });
}

/** Legge un numero secondo `format`: { n, year|null } oppure null se non combacia. */
export function parseWithFormat(format, value) {
  const groups = [];
  let source = '';
  let last = 0;
  for (const m of format.matchAll(TOKEN)) {
    source += escapeRegex(format.slice(last, m.index));
    groups.push(m[1]);
    source += m[1] === 'n' ? '(\\d+)' : m[1] === 'yyyy' ? '(\\d{4})' : '(\\d{2})';
    last = m.index + m[0].length;
  }
  source += escapeRegex(format.slice(last));
  const match = new RegExp(`^${source}$`).exec(String(value ?? '').trim());
  if (!match) return null;
  let n = null;
  let year = null;
  groups.forEach((token, i) => {
    const raw = match[i + 1];
    if (token === 'n') n = parseInt(raw, 10);
    else year = token === 'yyyy' ? parseInt(raw, 10) : 2000 + parseInt(raw, 10);
  });
  return n === null ? null : { n, year };
}

/**
 * Numero più alto tra i record (inclusi quelli cancellati, così un numero non
 * si riusa mai). Restituisce { n, sample } con `sample` = testo del massimo.
 */
export function maxNumber(records, field, { format, year } = {}) {
  let best = { n: 0, sample: '' };
  (records || []).forEach((record) => {
    const raw = String(record?.[field] ?? '').trim();
    if (!raw) return;
    let n = null;
    if (format) {
      const parsed = parseWithFormat(format, raw);
      if (!parsed) return;
      if (hasYear(format) && parsed.year !== null && parsed.year !== year) return;
      n = parsed.n;
    } else {
      const parsed = parseNumber(raw);
      if (!parsed) return;
      n = parsed.n;
    }
    if (n > best.n) best = { n, sample: raw };
  });
  return best;
}

/** Compone il numero `n` copiando lo stile (zeri, suffisso) di `sample`. */
function formatLikeSample(n, sample) {
  const parsed = parseNumber(sample);
  if (!parsed) return String(n);
  return `${String(n).padStart(parsed.width, '0')}${parsed.suffix}`;
}

/** Prossimo numero calcolato solo in locale: massimo + 1. */
export function nextLocalNumber(records, field, { format, year = new Date().getFullYear() } = {}) {
  const { n, sample } = maxNumber(records, field, { format, year });
  return format ? formatNumber(format, n + 1, year) : formatLikeSample(n + 1, sample);
}

/** Numeri usati da più documenti attivi: [{ number, ids: [...] }]. */
export function findDuplicateNumbers(records, field) {
  const seen = new Map();
  (records || []).forEach((record) => {
    if (record?._deleted) return;
    const number = String(record?.[field] ?? '').trim();
    if (!number) return;
    if (!seen.has(number)) seen.set(number, []);
    seen.get(number).push(record.id);
  });
  return [...seen.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([number, ids]) => ({ number, ids }));
}

/**
 * Assegna il prossimo numero.
 * @param {object} p
 * @param {object|null} p.supabase  client Supabase (null = solo locale)
 * @param {string} p.series         serie del contatore (di norma il nome tabella)
 * @param {Array}  p.records        documenti locali (anche cancellati)
 * @param {string} p.field          campo che contiene il numero
 * @param {string} [p.format]       vedi intestazione del file
 * @param {number} [p.year]
 * @returns {Promise<{ number: string, source: 'server'|'local' }>}
 */
export async function nextNumber({
  supabase,
  series,
  records,
  field,
  format,
  year = new Date().getFullYear(),
}) {
  const local = maxNumber(records, field, { format, year });
  const counterYear = hasYear(format) ? year : 0;

  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('next_doc_number', {
        p_series: series,
        p_year: counterYear,
        p_floor: local.n,
      });
      const n = Number(data);
      if (!error && Number.isInteger(n) && n > 0) {
        return {
          number: format ? formatNumber(format, n, year) : formatLikeSample(n, local.sample),
          source: 'server',
        };
      }
    } catch {
      /* offline o server non raggiungibile: si prosegue in locale */
    }
  }

  return {
    number: format
      ? formatNumber(format, local.n + 1, year)
      : formatLikeSample(local.n + 1, local.sample),
    source: 'local',
  };
}
