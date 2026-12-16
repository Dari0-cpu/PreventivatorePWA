import Decimal from 'decimal.js';

/**
 * Soldi: unico punto di lettura e calcolo degli importi.
 * Input e output sono `number` (per restare compatibili con il resto del
 * codice); i calcoli intermedi usano Decimal per evitare errori binari.
 */

const D = Decimal.clone({ rounding: Decimal.ROUND_HALF_UP });

const NUMBER_TOKEN = /-?(?:\d[\d.,]*|[.,]\d+)/;
const THOUSANDS_ONLY = /^-?[1-9]\d{0,2}(?:\.\d{3})+$/;

/** Testo utente -> stringa numerica con punto decimale, oppure null. */
function normalizeAmount(raw) {
  const match = NUMBER_TOKEN.exec(String(raw));
  if (!match) return null;
  let token = match[0].replace(/[.,]+$/, '');
  if (!token) return null;

  const lastDot = token.lastIndexOf('.');
  const lastComma = token.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    // Entrambi presenti: l'ultimo è il separatore decimale
    token =
      lastComma > lastDot
        ? token.replace(/\./g, '').replace(',', '.')
        : token.replace(/,/g, '');
  } else if (lastComma !== -1) {
    // Solo virgole: decimale all'italiana ("280,50"); più virgole = migliaia
    token =
      token.indexOf(',') === lastComma ? token.replace(',', '.') : token.replace(/,/g, '');
  } else if (THOUSANDS_ONLY.test(token)) {
    // Solo punti a gruppi di 3 cifre: "1.250" -> 1250
    token = token.replace(/\./g, '');
  }
  return token;
}

/** Converte un valore qualsiasi in Decimal (0 se non leggibile). */
function toDecimal(value) {
  if (value instanceof Decimal) return new D(value);
  if (typeof value === 'number') return Number.isFinite(value) ? new D(value) : new D(0);
  if (value === null || value === undefined || typeof value === 'object') return new D(0);
  const normalized = normalizeAmount(value);
  if (normalized === null) return new D(0);
  try {
    const parsed = new D(normalized);
    return parsed.isFinite() ? parsed : new D(0);
  } catch {
    return new D(0);
  }
}

/**
 * Legge un importo scritto a mano:
 * "1.250" -> 1250, "1.250,50" -> 1250.5, "€ 50" -> 50, "280.50" -> 280.5.
 * Restituisce 0 se il valore non è leggibile.
 */
export function parseAmount(value) {
  return toDecimal(value).toNumber();
}

/** Arrotondamento commerciale (HALF_UP) a 2 decimali. */
export function round2(value) {
  return toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

/** Importo di una riga: quantità x prezzo unitario, arrotondato. */
export function lineTotal(quantity, unitPrice) {
  return round2(toDecimal(quantity).times(toDecimal(unitPrice)));
}

/** Somma esatta di più importi, arrotondata a 2 decimali. */
export function sum(values) {
  const total = (values || []).reduce((acc, v) => acc.plus(toDecimal(v)), new D(0));
  return round2(total);
}

/** IVA su un imponibile: `rate` in percentuale (22 = 22%). */
export function vat(base, rate) {
  return round2(toDecimal(base).times(toDecimal(rate)).div(100));
}

const EURO = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  // La locale it non raggruppa i numeri a 4 cifre ("1250,00"): in un documento
  // si scrive sempre "1.250,00 €".
  useGrouping: 'always',
});

/** Importo formattato all'italiana: 1250.5 -> "1.250,50 €". Accetta anche testo ("1.250,5"). */
export function formatEuro(value) {
  return EURO.format(toDecimal(value).toNumber());
}
