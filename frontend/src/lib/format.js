const EUR = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formatta un importo in euro con separatore italiano: 1234.5 -> "1.234,50" */
export function formatCurrency(value) {
  const numeric = Number(value);
  return EUR.format(Number.isFinite(numeric) ? numeric : 0);
}

// parseAmount vive in core/money.js; qui resta per compatibilità con gli import esistenti.
export { parseAmount } from '../core/money';

/** Data ISO (YYYY-MM-DD) -> gg/mm/aaaa. Accetta già formati italiani. */
export function formatDate(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
  }
  return String(isoDate);
}

/** Data di oggi in formato YYYY-MM-DD (per <input type="date">). */
export function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Quantità leggibile: 2 -> "2", 2.5 -> "2,5" */
export function formatQty(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '0';
  return numeric.toLocaleString('it-IT', { maximumFractionDigits: 3 });
}
