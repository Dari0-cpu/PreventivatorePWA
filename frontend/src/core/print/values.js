import { formatComputed } from '../forms/fields/ComputedField';
import { formatDateIt, formatDateTimeIt } from '../forms/datetime';
import { fieldPath, getPath, optionLabel } from '../forms/schema';
import { formatEuro } from '../money';



const SI_NO_NC = { si: 'Sì', no: 'No', nc: 'NC' };

/** Cliente (oggetto) -> righe leggibili: nome, indirizzo, P.IVA / CF. */
export function formatClient(client) {
  if (!client || typeof client !== 'object') return String(client || '');
  const vat = client.vat || client.piva;
  return [
    client.name,
    client.address,
    [client.zip, client.city].filter(Boolean).join(' '),
    vat ? `P.IVA ${vat}` : '',
    client.fiscal_code ? `C.F. ${client.fiscal_code}` : '',
  ]
    .filter((line) => line && String(line).trim())
    .join('\n');
}

/**
 * Valore di un campo come testo da stampare ('' se vuoto: la stampa lascerà una
 * riga da compilare a mano). `field.print.format(value, doc)` ha la precedenza.
 */
export function formatFieldValue(field, value, doc, rootDoc = doc) {
  if (typeof field.print?.format === 'function') return field.print.format(value, doc);

  switch (field.type) {
    case 'amount':
      return value === undefined || value === null || String(value).trim() === ''
        ? ''
        : formatEuro(value);
    case 'number':
      return value === undefined || value === null || String(value).trim() === ''
        ? ''
        : `${String(value).trim()}${field.unit ? ` ${field.unit}` : ''}`;
    case 'date':
      return formatDateIt(value);
    case 'datetime':
      return formatDateTimeIt(value);
    case 'select':
      return value === undefined || value === null || value === '' ? '' : String(optionLabel(field, value, doc));
    case 'si_no_nc':
      return SI_NO_NC[value] || '';
    case 'cliente':
      return formatClient(value);
    case 'computed': {
      let result = '';
      try {
        result = field.compute(doc, rootDoc);
      } catch {
        result = '';
      }
      const text = formatComputed(field, result);
      return text && field.unit ? `${text} ${field.unit}` : text;
    }
    case 'checkbox':
      return value === true ? 'Sì' : '';
    case 'checkbox_group':
      return Array.isArray(value) ? value.map((v) => optionLabel(field, v, doc)).join(', ') : '';
    default:
      return value === undefined || value === null ? '' : String(value);
  }
}

/** Valore di un campo preso dal documento (i `computed` non hanno un percorso). */
export function readFieldValue(field, doc) {
  return field.type === 'computed' ? undefined : getPath(doc, fieldPath(field));
}

/** Nome file sicuro per il PDF: "Preventivo 12/2026 - Rossi" -> "Preventivo_12-2026_-_Rossi". */
export function sanitizeFileName(name) {
  return (
    String(name || '')
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^[-_.]+|[-_.]+$/g, '')
      .slice(0, 120) || 'Documento'
  );
}
